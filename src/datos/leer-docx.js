// Lee un documento de Word (.docx) como líneas y tablas. Un .docx es un ZIP con archivos XML.
import { strFromU8, unzipSync } from "fflate";

const W = "*", hijos = (n, nombre) => [...n.childNodes].filter((x) => x.localName === nombre), dentro = (n, nombre) => [...n.getElementsByTagNameNS(W, nombre)];
const texto = (p) => dentro(p, "r").filter((r) => !dentro(r, "delText").length).map((r) => [...r.childNodes].map((x) => (x.localName === "t" ? x.textContent : x.localName === "tab" ? " " : x.localName === "br" || x.localName === "cr" ? "\n" : x.localName === "sym" ? "☐" : "")).join("")).join("");

/** @param bytes Uint8Array @returns [{ t, titulo, lista } | { tabla: [[celda]] }]. Una celda es una lista de líneas */
export function leerDocx(bytes) {
  let zip; try { zip = unzipSync(bytes); } catch { zip = {}; }
  if (!zip["word/document.xml"]) throw new Error("El archivo no es un documento de Word .docx válido");
  const xml = (n) => new DOMParser().parseFromString(strFromU8(zip[n]), "application/xml"), cuerpo = dentro(xml("word/document.xml"), "body")[0];
  const titulos = new Set(zip["word/styles.xml"] ? dentro(xml("word/styles.xml"), "style").filter((s) => dentro(s, "outlineLvl").length || /^(heading|t[ií]tulo) \d/i.test(dentro(s, "name")[0]?.getAttributeNS("http://schemas.openxmlformats.org/wordprocessingml/2006/main", "val") ?? "")).map((s) => s.getAttributeNS("http://schemas.openxmlformats.org/wordprocessingml/2006/main", "styleId")) : []);
  const bloque = (n) => [...n.childNodes].flatMap((x) => {
    if (x.localName === "p") { const e = dentro(x, "pStyle")[0]?.getAttributeNS("http://schemas.openxmlformats.org/wordprocessingml/2006/main", "val"), lista = dentro(x, "numPr").length > 0; return texto(x).split("\n").map((t) => ({ t, ...(titulos.has(e) && t.trim() && { titulo: true }), ...(lista && { lista: true }) })); }
    if (x.localName === "tbl") return [{ tabla: hijos(x, "tr").map((f) => hijos(f, "tc").map((c) => bloque(c).flatMap((y) => (y.tabla ? y.tabla.flat(2) : [y])))) }];
    return x.localName === "sdt" ? hijos(x, "sdtContent").flatMap(bloque) : x.localName === "ins" ? bloque(x) : [];
  });
  return bloque(cuerpo);
}
