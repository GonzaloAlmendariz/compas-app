// Lo que dicen los datos cargados de una variable: cuántos registros dan cada respuesta. Función pura.
import { esFecha, conOpciones, trae } from "./estandar.js";
import { valorDe } from "./evaluar.js";
import { deMedicion } from "./indicador.js";
import { aSerie, deSerie, fechaEnTexto } from "./fechas.js";

const DISTINTOS = 10, TRAMOS = 7;
/** En qué tramo de ancho d cae y. Lo sumado evita que 0.3 / 0.1 dé 2.9999. */
const casilla = (y, d) => Math.floor(y / d + 1e-9);
const cuantil = (l, q) => { const p = (l.length - 1) * q, k = Math.floor(p); return l[k] + (l[Math.min(k + 1, l.length - 1)] - l[k]) * (p - k); };
/** El paso más pequeño de la serie 1, 2, 5, 10, 20… que cubre el rango en siete tramos o menos. */
function paso(de, a) { for (let d = 10 ** Math.floor(Math.log10((a - de) / TRAMOS || 1)); ; d *= 10) for (const k of [1, 2, 5]) if (casilla(a, d * k) - casilla(de, d * k) < TRAMOS) return d * k; }

/**
 * Respuestas de una variable en una medición. Solo cuentan los registros cuya fuente la trae, sin los repetidos.
 * @returns { con, falta, no, filas: [{ rotulo, n, pct, valor }], numero: { minimo, maximo, mediana, promedio } | null }
 *   con: tienen dato. falta: en blanco o por revisar. no: no les correspondía. Con varias opciones, los porcentajes suman más de 100.
 */
export function enDatos(e, orden, m, v) {
  const l = deMedicion(orden, m).filter((r) => !r.apartado && (v.clase === "calculada" || v.resume || trae(r.fuente, v.id))).map((r) => valorDe(e, r, v.id)), x = l.filter((d) => d.estado === "dato").map((d) => d.x), con = x.length;
  const fila = (rotulo, n, valor) => ({ rotulo, n, pct: con ? (n / con) * 100 : null, valor }), base = { con, falta: l.filter((d) => d.estado === "falta").length, no: l.filter((d) => d.estado === "no").length, filas: [], numero: null };
  if (conOpciones(v)) return { ...base, filas: v.opciones.map((o) => fila(o.rotulo, x.filter((y) => (v.clase === "multiple" ? y.split(" ").includes(o.valor) : y === o.valor)).length, o.valor)) };
  if (!con || typeof x[0] !== "number") return base;
  if (esFecha(v)) { // por año, o por mes si todas son del mismo año
    const f = x.toSorted((a, b) => a - b), iso = f.map(deSerie), n = iso[0].slice(0, 4) === iso.at(-1).slice(0, 4) ? 7 : 4, t = [...new Set(iso.map((y) => y.slice(0, n)))];
    return { ...base, fechas: { minimo: f[0], maximo: f.at(-1) }, filas: t.map((y) => fila(n === 4 ? y : fechaEnTexto(aSerie(`${y}-01`)).replace(/^\d+ /, ""), iso.filter((z) => z.startsWith(y)).length, y)) };
  }
  const s = x.toSorted((a, b) => a - b), distintos = [...new Set(s)], numero = { minimo: s[0], maximo: s.at(-1), mediana: cuantil(s, 0.5), promedio: s.reduce((a, b) => a + b, 0) / con };
  if (distintos.length <= DISTINTOS) return { ...base, numero, filas: distintos.map((n) => fila(n, s.filter((y) => y === n).length, n)) };
  const d = paso(s[0], s.at(-1)), enteros = d >= 1 && s.every(Number.isInteger), k0 = casilla(s[0], d), k1 = casilla(s.at(-1), d), en = (k) => Number((k * d).toFixed(6));
  return { ...base, numero, filas: Array.from({ length: k1 - k0 + 1 }, (_, j) => k0 + j).map((k) => fila({ de: en(k), a: enteros ? en(k + 1) - 1 : en(k + 1), menos: !enteros }, s.filter((y) => casilla(y, d) === k).length, en(k))) };
}
