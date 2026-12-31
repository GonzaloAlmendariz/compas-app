// Pasa al inglés los textos fijos de un informe. Lo que escribió el equipo llega entre marcas invisibles, así que nunca se confunde con un texto fijo. Funciones puras.
import { INGLES } from "./ingles.js";

/** Marcas alrededor de un texto del estudio: ABRE si está en español y hay que buscar su traducción, LISTO si ya está en inglés. */
export const ABRE = "\uE000", CIERRA = "\uE001", LISTO = "\uE002";
const TROZO = /([\uE000\uE002])([^\uE000-\uE002]*)\uE001?|([^\uE000-\uE002]*)\uE001/g, PRIMERA = 0xe100, PIEZA = "[\\uE100-\\uF8FF]", SOLO_PIEZAS = new RegExp(`^(?:${PIEZA}|[^\\p{L}])*$`, "u");
export const sinMarcas = (t) => String(t).replace(/[\uE000-\uE002]/g, "");
const MESES = { ene: "Jan", feb: "Feb", mar: "Mar", abr: "Apr", may: "May", jun: "Jun", jul: "Jul", ago: "Aug", set: "Sep", oct: "Oct", nov: "Nov", dic: "Dec" };
const NUMERO = "[+\\u2212-]?\\d[\\d,.]*(?: ?%)?", FECHA = `\\d{1,2} (?:${Object.keys(MESES).join("|")}) \\d{4}`, escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const UN_MES = Object.keys(MESES).join("|"), PERIODO = new RegExp(`^(semana del )?(?:(\\d{1,2}) )?(${UN_MES})(?: a (${UN_MES}))?(?: (\\d{4}))?$`, "i"); // "jul", "jul a set 2026" o "semana del 6 jul 2026"
const bajo = (t) => t.toLowerCase(), conInicial = (t, como) => (/^\p{Lu}/u.test(como) ? t.charAt(0).toUpperCase() + t.slice(1) : /^[A-Z][A-Z]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

const FIJOS = new Map(), PATRONES = [], ORACION = /(?<=[.?!\]]) /;
for (const [es, en] of INGLES) {
  if (!/[{<]/.test(es)) {
    const a = es.split(ORACION), b = en.split(ORACION); // cada oración de un texto largo también vale sola
    for (const [x, y] of [[es, en], ...(a.length > 1 && a.length === b.length ? a.map((z, i) => [z, b[i]]) : [])]) if (!FIJOS.has(bajo(x))) FIJOS.set(bajo(x), y);
    continue;
  }
  const partes = es.split(/(\{[nf]?\}|<[^>]+>)/).map((x) => (x === "{}" ? "(.+?)" : x === "{n}" ? `(${NUMERO}|${PIEZA})` : x === "{f}" ? `(${FECHA})` : x[0] === "<" ? `(?:${x.slice(1, -1).split("|").map(escapar).join("|")})` : escapar(x)));
  PATRONES.push({ re: new RegExp(`^${partes.join("")}$`, es[0] === "{" ? "su" : "isu"), trozos: es.toLowerCase().split(/\{[nf]?\}|<[^>]+>/).filter((x) => x.trim()), en, fijo: es.replace(/\{[nf]?\}|<[^>]+>/g, "").length });
}
PATRONES.sort((a, b) => b.fijo - a.fijo); // primero el que reconoce más texto
/** Formas de partir un texto: por todos los cortes que no estén entre paréntesis y, si hay varios, solo por el primero. */
const repartos = (t, corte) => {
  const l = t.split(corte).reduce((a, x) => { const u = a.at(-1); if (typeof corte === "string" && u !== undefined && u.split("(").length > u.split(")").length) a[a.length - 1] = u + corte + x; else a.push(x); return a; }, []);
  return l.length < 2 ? [] : l.length === 2 || typeof corte !== "string" ? [l] : [l, [l[0], l.slice(1).join(corte)]];
};
/** Comprobación rápida: si falta una parte fija, no hace falta probar el patrón. */
const puede = (p, t) => { let i = 0; for (const x of p.trozos) { i = t.indexOf(x, i); if (i < 0) return false; i += x.length; } return true; };
/** Traducción de un texto que coincide completo con uno de la lista, o undefined. */
export const fijoEnIngles = (t) => FIJOS.get(bajo(String(t).trim()));

// Dónde se parte un texto que no está en la lista, de la separación más fuerte a la más débil
const CORTES = [["\n", "\n"], [ORACION, " "], ["; ", "; "], [": ", ": "], [". ", ". "], [", ", ", "], [" y ", " and "], [" e ", " and "], [" o ", " or "], [" u ", " or "], ["    ", "    "], ["  ", "  "], [" ÷ ", " ÷ "], [" × ", " × "]];

/**
 * @param propios Map del español en minúsculas a su inglés: lo que el equipo tradujo
 * @returns función texto → texto en inglés. Su propiedad "pendientes" reúne lo que quedó en español: { fijos, propios }
 */
export function traductor(propios = new Map()) {
  const hechos = new Map(), pendientes = { fijos: new Set(), propios: new Set() };
  const deEquipo = (t) => { const limpio = t.trim(); if (!/\p{L}/u.test(limpio)) return t; const x = propios.get(bajo(limpio)) ?? FIJOS.get(bajo(limpio)); if (x === undefined) { pendientes.propios.add(limpio); return t; } return t.replace(limpio, () => (/^\p{Ll}/u.test(limpio) ? conInicial(x, limpio) : x.charAt(0).toUpperCase() + x.slice(1))); };
  /** null si queda algo en español */
  const vistos = new Map(), probar = (t) => { if (!vistos.has(t)) { vistos.set(t, null); vistos.set(t, buscar(t)); } return vistos.get(t); };
  const buscar = (t) => {
    if (SOLO_PIEZAS.test(t)) return t;
    const f = FIJOS.get(bajo(t)); if (f !== undefined) return conInicial(f, t);
    if (/^[A-Z\d-]{1,8}$/.test(t)) return t; // el prefijo de un código
    const dia = new RegExp(`^${FECHA}$`).test(t) && t.split(" "); if (dia) return `${dia[0]} ${MESES[dia[1]]} ${dia[2]}`;
    const periodo = PERIODO.exec(t); if (periodo) { const [, semana, dia, a, z, anio] = periodo; return `${semana ? (semana[0] === "S" ? "Week of " : "week of ") : ""}${dia ? `${dia} ` : ""}${MESES[bajo(a)]}${z ? ` to ${MESES[bajo(z)]}` : ""}${anio ? ` ${anio}` : ""}`; }
    const minusculas = bajo(t);
    for (const p of PATRONES) {
      if (!puede(p, minusculas)) continue;
      const m = p.re.exec(t); if (!m || (p.fijo < 6 && m.slice(1).some((x) => ORACION.test(x)))) continue; // "{} de {}" no une dos oraciones
      const l = m.slice(1).map((x) => probar(x)); if (l.includes(null)) continue;
      return conInicial(p.en.replace(/\{(\d)\}/g, (_, k) => l[k - 1]), m.index === 0 && new RegExp(`^${PIEZA}`, "u").test(t) ? "A" : t);
    }
    const cita = /^"([^"]+)"$/.exec(t); if (cita) return `"${probar(cita[1]) ?? cita[1]}"`; // un nombre suelto, como el de un archivo
    const parentesis = /^(.+?) \((.+)\)$/s.exec(t); if (parentesis) { const a = probar(parentesis[1]), b = a !== null && probar(parentesis[2]); if (a !== null && b) return `${a} (${b})`; }
    const fin = /^(.+)([.:,;])$/s.exec(t), sin = fin && probar(fin[1]); if (sin) return sin + fin[2];
    for (const [corte, une] of CORTES) for (const l of repartos(t, corte)) { const x = l.map((y) => probar(y)); if (!x.includes(null)) return x.join(une); }
    return null;
  };
  // Dentro de un texto que el equipo escribió en inglés, las cifras citadas llegan en español entre sus trozos: cada una se traduce aparte
  const sueltos = (t, listas) => { if (![...t].some((c) => listas.has(c))) return null; const l = t.split(new RegExp(`(${PIEZA})`)).map((x) => { const [, a, b, c] = /^([^\p{L}\d]*)(.*?)([\s.,;:)]*)$/su.exec(x), y = b ? probar(b) : ""; return y === null ? null : a + y + c; }); return l.includes(null) ? null : l.join(""); };
  const traducir = (crudo) => {
    const texto = String(crudo ?? ""); if (!texto || SOLO_PIEZAS.test(texto) && !/%/.test(texto)) return texto;
    if (hechos.has(texto)) return hechos.get(texto);
    const piezas = [], listas = new Set(), conPiezas = texto.replace(TROZO, (_, marca, a, b) => { const t = a ?? b; if (!t) return ""; piezas.push(marca === LISTO ? t : deEquipo(t)); if (marca === LISTO) listas.add(String.fromCharCode(PRIMERA + piezas.length - 1)); return String.fromCharCode(PRIMERA + piezas.length - 1); }).replace(/\[Cifra pendiente: ([^\]]*)\]/g, (_, t) => { piezas.push(`[Figure pending: ${ponerPiezas(t, piezas)}]`); return String.fromCharCode(PRIMERA + piezas.length - 1); }).replace(/\u00a0/g, " "); // la cita conserva el nombre con que se escribió
    const [, antes, dentro, despues] = /^(\s*(?:[.,;:\u25CF\u2022] )?\s*)(.*?)(\s*)$/s.exec(conPiezas);
    let r = probar(dentro); if (r === null) { r = dentro.split("\n").map((l) => l.split(/(?<=[.?!]) /).map((x) => probar(x) ?? sueltos(x, listas) ?? (pendientes.fijos.add(ponerPiezas(x, piezas)), x)).join(" ")).join("\n"); }
    r = (antes + r + despues).replace(/(\d) %/g, "$1%").replace(/^ %/, "%");
    // Una frase que empieza con la unidad en plural, "Hogares en ambas mediciones", lleva mayúscula
    const x = ponerPiezas(r, piezas); hechos.set(texto, x); return x;
  };
  return Object.assign(traducir, { pendientes });
}
const ponerPiezas = (t, piezas) => t.replace(/[\uE100-\uF8FF]/g, (c) => piezas[c.charCodeAt(0) - PRIMERA] ?? "");
