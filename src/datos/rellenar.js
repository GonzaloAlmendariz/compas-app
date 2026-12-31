// "Ribera" escrito solo en la primera fila de su grupo, con las siguientes en blanco. Vale para el lugar y la medición, no para una respuesta: ahí un blanco es un dato que falta.
import { medicionDe } from "../dominio/medicion/estandar.js";
import { clave, limpio } from "../dominio/util.js";
import { LUGAR, TOTAL, dentro, palabras } from "./hojas.js";

// En una exportación de Kobo cada fila es un envío completo: un blanco es una pregunta sin responder o que no correspondía
const esEnvio = (cab) => ["_uuid", "_submission_time"].some((c) => cab.some((t) => limpio(t) === c));
// Una nota ocupa una celda y un total no es un registro
const esRegistro = (f) => f.filter((x) => limpio(x)).length > 1 && !TOTAL.test(clave(f.find((x) => limpio(x))));
/** Las columnas cuyo valor está una sola vez al inicio de cada grupo. @returns [{ j, columna }] */
export function porRellenar(e, hoja, fila) {
  const cab = hoja.filas[fila] ?? [], cuerpo = hoja.filas.slice(fila + 1).filter(esRegistro), cruces = e.variables.filter((v) => v.cruce);
  if (esEnvio(cab)) return [];
  const deLugar = (t) => LUGAR.test(clave(t)) || cruces.some((v) => [v.id, v.nombre, v.pregunta].some((x) => clave(x) === clave(t)) || dentro(palabras(t), palabras(v.nombre)));
  return cab.flatMap((t, j) => {
    const columna = limpio(t), l = cuerpo.map((f) => limpio(f[j])).filter(Boolean); if (!columna || l.length < 2 || l.length > cuerpo.length / 2 || !limpio(cuerpo[0][j]) || new Set(l.map(clave)).size < l.length) return [];
    return deLugar(columna) || l.every(medicionDe) ? [{ j, columna }] : [];
  });
}
export function rellenar(hoja, fila, columnas) {
  if (!columnas.length) return hoja;
  const ultimo = {}; return { ...hoja, filas: hoja.filas.map((f, i) => { if (i <= fila || !esRegistro(f)) return f; const g = [...f]; for (const { j } of columnas) { if (limpio(g[j])) ultimo[j] = g[j]; else g[j] = ultimo[j] ?? ""; } return g; }) };
}
