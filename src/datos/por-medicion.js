// Una fila por caso y una columna por medición: "Tratamiento, línea base" y "Tratamiento, cierre". Pasa a una fila por caso y medición.
import { clave, limpio } from "../dominio/util.js";
import { TOTAL, ajenas, nombraUna } from "./hojas.js";
import { esDelCodigo } from "./largas.js";
import { momentoEn } from "./momentos.js";
import { hereda } from "./origen.js";

export const POR_MEDICION = ", con una fila por medición", MOMENTO = "Medición";
/** "Peso inicial" y "Peso final" pueden ser dos variables de la misma medición: si el estándar las tiene, no se separan. */
const deUnaVariable = (e) => { const s = new Set(e.variables.flatMap((v) => [v.id, v.nombre, v.pregunta]).map(clave).filter(Boolean)), con = (x) => s.has(clave(x)); return (x) => con(x) && Boolean(momentoEn(x)); };
/** Las columnas de cada momento, si al menos una pregunta del estándar está en dos o más. */
function leer({ nombra, esId, propia }, filas) {
  for (let i = 0; i < Math.min(12, filas.length); i++) {
    const f = filas[i], arriba = filas[i - 1] ?? [], id = f.findIndex((x) => limpio(x) && esId(x)); if (id < 0) continue;
    let actual = null; const encima = f.map((_, j) => { if (limpio(arriba[j])) { const x = momentoEn(arriba[j]); actual = x && !x.resto ? x.momento : null; } return actual; });
    const columnas = f.map((x, j) => { if (!limpio(x) || j === id || propia(x)) return null; const propio = momentoEn(x); return encima[j] ? { j, momento: encima[j], resto: limpio(x) } : propio?.resto && nombra(propio.resto) ? { j, ...propio } : null; }).filter(Boolean);
    const por = new Map(); for (const c of columnas) por.set(clave(c.resto), new Set([...(por.get(clave(c.resto)) ?? []), c.momento]));
    if ([...por].some(([r, m]) => m.size > 1 && nombra(r))) return { i, id, columnas, momentos: [...new Set(columnas.map((c) => c.momento))] };
  }
  return null;
}
/** Añade delante la hoja con una fila por medición. Un caso sin ninguna respuesta en una medición no estuvo en ella. */
export function conColumnasPorMedicion(e, hojas, reconoce = { nombra: nombraUna(e), esId: esDelCodigo(e), propia: deUnaVariable(e) }) {
  return [...hojas.flatMap((h) => {
    const x = leer(reconoce, h.filas); if (!x) return [];
    const { i, id, columnas, momentos } = x, suyas = new Set(columnas.map((c) => c.j)), comunes = h.filas[i].map((t, j) => j).filter((j) => limpio(h.filas[i][j]) && !suyas.has(j)), restos = [...new Map(columnas.map((c) => [clave(c.resto), c.resto]))], con = new Map(columnas.map((c) => [`${c.momento} ${clave(c.resto)}`, c.j]));
    const cuerpo = h.filas.slice(i + 1), sobran = ajenas(cuerpo), suyos = cuerpo.filter((f) => !sobran.has(f) && !TOTAL.test(clave(f.find((y) => limpio(y)))));
    const filas = momentos.flatMap((m) => suyos.flatMap((f) => { const l = restos.map(([r]) => f[con.get(`${m} ${r}`)] ?? ""); return l.some((y) => limpio(y)) || !columnas.some((c) => limpio(f[c.j])) && m === momentos[0] && limpio(f[id]) ? [hereda([...comunes.map((j) => f[j] ?? ""), ...l, m], f)] : []; }));
    return [{ nombre: `${h.nombre}${POR_MEDICION}`, deHojas: h.deHojas ?? [h.nombre], filas: [...h.filas.slice(0, i).filter((f) => f.filter((y) => limpio(y)).length === 1 && !momentoEn(f.find((y) => limpio(y)))), [...comunes.map((j) => h.filas[i][j]), ...restos.map(([, t]) => t), MOMENTO], ...filas] }];
  }), ...hojas];
}
/** Para un estudio que recién se define: aún no hay variables que reconocer, así que basta un código y una pregunta que se repite por medición. Dos años pueden ser dos preguntas de la misma visita: no se separan. */
export const conColumnasPorMedicionSinEstandar = (hojas) => conColumnasPorMedicion(null, hojas, { nombra: (x) => limpio(x).length > 2, propia: (x) => /^\d+$/.test(momentoEn(x)?.momento ?? ""), esId: (x) => /^(codigo|cod|id|folio|n[°º]|numero)\b/.test(clave(x)) });
