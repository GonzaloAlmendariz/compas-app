// Lee un documento de Word (.docx) como líneas y tablas. Un .docx es un ZIP con archivos XML.
import { strFromU8, unzipSync } from "fflate";

const NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main", W = "*", hijos = (n, nombre) => [...n.childNodes].filter((x) => x.localName === nombre), dentro = (n, nombre) => [...n.getElementsByTagNameNS(W, nombre)];
const texto = (p) => dentro(p, "r").filter((r) => !dentro(r, "delText").length).map((r) => [...r.childNodes].map((x) => (x.localName === "t" ? x.textContent : x.localName === "tab" ? " " : x.localName === "br" || x.localName === "cr" ? "\n" : x.localName === "sym" ? "☐" : "")).join("")).join("");

const val = (n, nombre) => n && dentro(n, nombre)[0]?.getAttributeNS(NS, "val"), ROMANOS = [[10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
const COMO = { decimal: String, decimalZero: (n) => String(n).padStart(2, "0"), lowerLetter: (n) => String.fromCharCode(97 + ((n - 1) % 26)), upperLetter: (n) => String.fromCharCode(65 + ((n - 1) % 26)), lowerRoman: (n) => { let t = ""; for (const [v, r] of ROMANOS) while (n >= v) { t += r; n -= v; } return t; }, upperRoman: (n) => COMO.lowerRoman(n).toUpperCase() };
/** Word no escribe el número de una lista: lo cuenta al mostrarla. Devuelve la función que da el de cada párrafo, en orden. { numero, grupo } o null si lleva viñeta */
function numerador(xml, estilos) {
  const abstractos = new Map(dentro(xml, "abstractNum").map((a) => [a.getAttributeNS(NS, "abstractNumId"), new Map(hijos(a, "lvl").map((l) => [Number(l.getAttributeNS(NS, "ilvl")), { como: val(l, "numFmt") ?? "decimal", texto: val(l, "lvlText") ?? "", desde: Number(val(l, "start") ?? 1) }]))]));
  const listas = new Map(hijos(xml.documentElement, "num").map((n) => [n.getAttributeNS(NS, "numId"), { de: val(n, "abstractNumId"), otros: new Map(hijos(n, "lvlOverride").map((o) => [Number(o.getAttributeNS(NS, "ilvl")), val(o, "startOverride")]).filter(([, x]) => x !== undefined)) }])), cuentas = new Map(), usadas = new Set();
  return (p, estilo) => {
    const pone = dentro(p, "numPr")[0] ?? estilos.get(estilo), id = val(pone, "numId"), n = listas.get(id), niveles = n && abstractos.get(n.de), k = Number(val(pone, "ilvl") ?? 0), nivel = niveles?.get(k); if (!nivel) return null;
    const c = cuentas.get(n.de) ?? []; cuentas.set(n.de, c); if (!usadas.has(id)) { usadas.add(id); for (const [j, x] of n.otros) c[j] = Number(x) - 1; }
    c[k] = (c[k] ?? nivel.desde - 1) + 1; c.length = k + 1; if (!COMO[nivel.como]) return null;
    return { numero: nivel.texto.replace(/%(\d)/g, (_, j) => { const y = niveles.get(j - 1); return (COMO[y?.como] ?? String)(c[j - 1] ?? y?.desde ?? 1); }).trim(), grupo: `${n.de}/${k}` };
  };
}

/** @param bytes Uint8Array @returns [{ t, titulo, lista, numero, grupo } | { tabla: [[celda]] }]. Una celda es una lista de líneas */
export function leerDocx(bytes) {
  let zip; try { zip = unzipSync(bytes); } catch { zip = {}; }
  if (!zip["word/document.xml"]) throw new Error("El archivo no es un documento de Word .docx válido");
  const xml = (n) => new DOMParser().parseFromString(strFromU8(zip[n]), "application/xml"), cuerpo = dentro(xml("word/document.xml"), "body")[0];
  const titulos = new Set(zip["word/styles.xml"] ? dentro(xml("word/styles.xml"), "style").filter((s) => dentro(s, "outlineLvl").length || /^(heading|t[ií]tulo) \d/i.test(dentro(s, "name")[0]?.getAttributeNS(NS, "val") ?? "")).map((s) => s.getAttributeNS(NS, "styleId")) : []);
  const enEstilo = new Map(zip["word/styles.xml"] ? dentro(xml("word/styles.xml"), "style").filter((s) => dentro(s, "numPr").length).map((s) => [s.getAttributeNS(NS, "styleId"), dentro(s, "numPr")[0]]) : []), numerar = zip["word/numbering.xml"] ? numerador(xml("word/numbering.xml"), enEstilo) : () => null;
  const bloque = (n, enTabla = false) => [...n.childNodes].flatMap((x) => {
    if (x.localName === "p") { const e = dentro(x, "pStyle")[0]?.getAttributeNS(NS, "val"), lista = dentro(x, "numPr").length > 0, dice = texto(x), num = dice.trim() || enTabla ? numerar(x, e) : null; if (num && !dice.trim()) return [{ t: num.numero }]; return dice.split("\n").map((t, k) => ({ t, ...(!k && num), ...(titulos.has(e) && t.trim() && { titulo: true }), ...(lista && { lista: true }) })); }
    if (x.localName === "tbl") return [{ tabla: hijos(x, "tr").map((f) => hijos(f, "tc").map((c) => bloque(c, true).flatMap((y) => (y.tabla ? y.tabla.flat(2) : [y])))) }];
    return x.localName === "sdt" ? hijos(x, "sdtContent").flatMap((y) => bloque(y, enTabla)) : x.localName === "ins" ? bloque(x, enTabla) : [];
  });
  return bloque(cuerpo);
}
