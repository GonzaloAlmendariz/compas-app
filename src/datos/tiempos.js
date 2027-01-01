// El tiempo entre dos fechas de un XLSForm ajeno, como "int((today() - ${nacimiento}) div 365.25)".
import { V, partesDeSi, pelar, separar } from "./expresiones.js";
import { calculoX } from "../dominio/medicion/xlsform.js";
import { aSerie } from "../dominio/medicion/fechas.js";

const HOY = "today()", junto = (t) => t.replace(/\s+/g, ""), UNA = new RegExp(`^${V}$`);
/** "${x}", "date(${x})", "decimal-date-time(${x})" o "today()": la fecha que nombra, o null. */
function fecha(t, esHoy) {
  const s = pelar(t), m = /^(?:date|int|floor)\s*(\(.*\))$/is.exec(s); if (m && pelar(m[1]) !== m[1]) return fecha(m[1], esHoy);
  if (/^(today|now)\(\s*\)$/i.test(s)) return HOY; const x = UNA.exec(s); return x ? (esHoy(x[1]) ? HOY : x[1]) : null;
}
/** Lo que está dentro de int(...) o round(..., 0). */
const entero = (t) => { const s = pelar(t), m = /^(int|floor|round)\s*(\(.*\))$/is.exec(s); if (!m || pelar(m[2]) === m[2]) return null; const p = separar(pelar(m[2]), ","); return m[1].toLowerCase() === "round" ? (p.length === 2 && pelar(p[1]) === "0" ? { t: p[0], cerca: true } : null) : p.length === 1 ? { t: p[0] } : null; };

/** @returns { a, b, op, avisos } con los nombres del archivo ("today()" si es la fecha del día), o null */
export function leerTiempo(t, esHoy) {
  const si = partesDeSi(t), dentro = si && /^(''|"")$/.test(pelar(si[2])) ? si[1] : t, nombres = [...new Set([...t.matchAll(new RegExp(V, "g"))].map((m) => m[1]))];
  // Como lo escribe Compás
  if (nombres.length === 2) for (const [a, b] of [nombres, nombres.toReversed()]) for (const op of ["dias", "semanas", "meses", "anos"]) if (junto(t) === junto(calculoX({ variables: [a, b].map((id) => ({ id, clase: "entero", fecha: true })) }, { clase: "calculada", op, a, b }))) return { a, b, op, avisos: [] };
  const e = entero(dentro.replace(/decimal-date(-time)?/gi, "date")), cuerpo = pelar(e ? e.t : dentro.replace(/decimal-date(-time)?/gi, "date")), partida = separar(cuerpo, "/").length === 1 && /^(.*\S)\s*div\s*(\d+(?:\.\d+)?)$/is.exec(cuerpo), resta = separar(pelar(partida ? partida[1] : cuerpo), "-").filter((x) => x.trim());
  if (resta.length !== 2) return null;
  const [b, a] = resta.map((x) => fecha(x, esHoy)), entre = partida ? Number(partida[2]) : 1; if (!a || !b || a === b || a === HOY) return null;
  const op = entre === 1 ? "dias" : entre === 7 ? "semanas" : entre >= 28 && entre <= 31 ? "meses" : entre >= 360 && entre <= 366 ? "anos" : null; if (!op) return null;
  return { a, b, op, avisos: op === "dias" || (op === "semanas" && e && !e.cerca) ? [] : op === "semanas" ? ["El archivo daba semanas con fracción o redondeadas. Aquí se cuentan las cumplidas"] : [e && !e.cerca ? `El archivo dividía los días entre ${partida[2]}. Aquí se cuentan ${op === "anos" ? "años" : "meses"} cumplidos, y puede variar en uno cerca de la fecha` : `El archivo daba ${op === "anos" ? "años" : "meses"} con fracción o redondeados. Aquí se cuentan los cumplidos`] };
}
const LIMITE = /^\(*\s*\.\s*(>=|<=|>|<)\s*(?:date\(\s*['"](\d{4}-\d{2}-\d{2})['"]\s*\)|today\(\s*\))\s*\)*$/i;
export const esLimiteDeFecha = (t) => LIMITE.test(t.trim());
/** Primera y última fecha que admite una pregunta: "date('2020-01-01')", o hoy, que es el fin de este año. */
export function limitesDeFecha(t) {
  const fin = aSerie(`${new Date().getUTCFullYear()}-12-31`), out = { minimo: aSerie("1920-01-01"), maximo: fin, propuestos: ["primera", "última"] };
  for (const p of (t ?? "").trim() ? t.split(/\s+and\s+/i) : []) {
    const m = LIMITE.exec(p.trim()); if (!m) continue;
    const n = m[2] ? aSerie(m[2]) : fin; if (m[1][0] === ">") { out.minimo = m[1] === ">" ? n + 1 : n; out.propuestos = out.propuestos.filter((x) => x !== "primera"); } else if (!m[2] && m[1] === "<=") out.hastaHoy = true; else { out.maximo = m[2] && m[1] === "<" ? n - 1 : n; if (m[2]) out.propuestos = out.propuestos.filter((x) => x !== "última"); }
  }
  return out;
}
export { HOY };
