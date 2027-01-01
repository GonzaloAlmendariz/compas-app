// Cómo cambia una pregunta de un periodo a otro, sin necesidad de un indicador. Funciones puras.
//
// 1. Una escala con puntos y un número llevan su promedio. Un sí o no, el porcentaje que respondió "Sí". Las demás no tienen una sola cifra y no llevan evolución.
// 2. Cada registro cuenta en el periodo de su fecha, con las mismas reglas del tablero. Un periodo sin respuestas queda en blanco y no vale cero.
import { clave } from "../util.js";
import { esFecha, nombreVariable } from "./estandar.js";
import { valorDe } from "./evaluar.js";
import { pesador } from "./pesos.js";
import { conPuntos, puntosDe } from "./puntos.js";
import { enPeriodos } from "./tablero.js";

const redondo = (x) => { if (x <= 0) return 1; const p = 10 ** Math.floor(Math.log10(x)); return [1, 2, 2.5, 5, 10].find((k) => k * p >= x - 1e-9) * p; };
// Por lo que separa los resultados, como la función o la sede, no se muestra: describe quién respondió y no lo que opina.
/** Qué se mide de una pregunta: { medida: "puntos" | "promedio" | "porcentaje", de: función del dato a su número, limites: [minimo, maximo] | null }. null si no tiene una sola cifra. */
export function medidaDe(v) {
  if (v.cruce) return null;
  if (v.clase === "opciones" && conPuntos(v)) { const p = v.opciones.filter((o) => !o.sinDato && typeof o.puntos === "number").map((o) => o.puntos); return { medida: "puntos", de: (x) => puntosDe(v, x), limites: [Math.min(...p), Math.max(...p)] }; }
  if (v.clase === "opciones" && /^si\b/.test(clave(v.opciones[0]?.rotulo)) && v.opciones.filter((o) => !o.sinDato).length === 2) { const [a] = v.opciones; return { medida: "porcentaje", respuesta: a.rotulo, de: (x) => (x === a.valor ? 100 : 0), limites: [0, 100] }; }
  if ((v.clase === "entero" || v.clase === "calculada") && !esFecha(v)) return { medida: "promedio", de: (x) => (typeof x === "number" ? x : undefined), limites: ["barra", "estrellas"].includes(v.forma) ? [v.minimo, v.maximo] : null };
  return null;
}
/** Cuántos registros llegaron en cada periodo: { paso, sinFecha, periodos: [{ desde, corto, nombre, n }] }. null si no hay dos periodos. */
export function llegadaDe(e, registros, paso = "") { const p = enPeriodos(e, registros, paso); return p && p.periodos.length > 1 ? { paso: p.paso, sinFecha: p.sinFecha, periodos: p.periodos.map(({ registros: l, ...x }) => ({ ...x, n: l.length })) } : null; }
/**
 * La cifra de una pregunta en cada periodo.
 * @returns { paso, medida, respuesta, unidad, minimo, maximo, sinFecha, periodos: [{ desde, corto, nombre, n, valor }] }. valor null si nadie respondió en ese periodo. null si no hay dos periodos con dato
 */
export function evolucionDePregunta(e, registros, v, paso = "") {
  const m = medidaDe(v), p = m && enPeriodos(e, registros, paso), peso = pesador(e); if (!p) return null;
  const periodos = p.periodos.map(({ registros: l, ...x }) => {
    let suma = 0, pesan = 0, n = 0; for (const r of l) { const d = valorDe(e, r, v.id), y = d.estado === "dato" ? m.de(d.x) : undefined, w = peso(r); if (y === undefined) continue; n++; if (w === null) continue; suma += y * w; pesan += w; }
    return { ...x, n, valor: pesan ? suma / pesan : null };
  }), hay = periodos.filter((x) => x.valor !== null).map((x) => x.valor); if (hay.length < 2) return null;
  const [minimo, maximo] = m.limites ?? [-(Math.min(...hay) < 0 ? redondo(-Math.min(...hay)) : 0) || 0, Math.max(...hay) > 0 ? redondo(Math.max(...hay)) : 0];
  return { paso: p.paso, medida: m.medida, respuesta: m.respuesta ?? "", unidad: m.medida === "promedio" ? v.unidad ?? "" : "", nombre: nombreVariable(v), minimo, maximo: maximo === minimo ? minimo + 1 : maximo, sinFecha: p.sinFecha, periodos };
}
