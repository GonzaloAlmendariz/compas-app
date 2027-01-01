// "Ribera" escrito solo en la primera fila de su grupo, con las siguientes en blanco. Vale para el lugar y la medición, no para una respuesta: ahí un blanco es un dato que falta.
import { medicionDe } from "../dominio/medicion/estandar.js";
import { clave, limpio } from "../dominio/util.js";
import { DE_TABLA } from "./al-lado.js";
import { DE_HOJA, LUGAR, TOTAL, ajenas, dentro, esEnvio, palabras } from "./hojas.js";
import { medicionDicha } from "./momentos.js";
import { hereda } from "./origen.js";

// Una nota ocupa una celda y un total no es un registro
const esRegistro = (f) => f.filter((x) => limpio(x)).length > 1 && !TOTAL.test(clave(f.find((x) => limpio(x))));
/** Las columnas cuyo valor está una sola vez al inicio de cada grupo. @returns [{ j, columna }] */
export function porRellenar(e, hoja, fila) {
  const cab = hoja.filas[fila] ?? [], sobran = ajenas(hoja.filas.slice(fila + 1)), cuerpo = hoja.filas.slice(fila + 1).filter((f) => esRegistro(f) && !sobran.has(f)), cruces = e.variables.filter((v) => v.cruce);
  if (esEnvio(cab)) return []; // un blanco es una pregunta sin responder o que no correspondía
  const deLugar = (t) => LUGAR.test(clave(t)) || cruces.some((v) => [v.id, v.nombre, v.pregunta].some((x) => clave(x) === clave(t)) || dentro(palabras(t), palabras(v.nombre)));
  // Al unir hojas o mediciones, cada parte vuelve a empezar: "Ribera" puede abrir un grupo en cada una
  const parte = cab.findIndex((t, j) => { const l = cuerpo.map((f) => limpio(f[j])); return l.length && l.every(Boolean) && ([DE_HOJA, DE_TABLA].includes(limpio(t)) || l.every(medicionDicha)); });
  return cab.flatMap((t, j) => {
    const columna = limpio(t), l = cuerpo.map((f) => limpio(f[j])).filter(Boolean), abren = cuerpo.filter((f) => limpio(f[j])).map((f) => `${parte < 0 ? "" : clave(f[parte])}|${clave(f[j])}`); if (!columna || l.length < 2 || l.length > cuerpo.length / 2 || !limpio(cuerpo[0][j]) || new Set(abren).size < l.length) return [];
    return deLugar(columna) || l.every(medicionDe) ? [{ j, columna }] : [];
  });
}
export function rellenar(hoja, fila, columnas) {
  if (!columnas.length) return hoja;
  const ultimo = {}, sobran = ajenas(hoja.filas.slice(fila + 1)); return { ...hoja, filas: hoja.filas.map((f, i) => { if (i <= fila || !esRegistro(f) || sobran.has(f)) return f; const g = hereda([...f], f); for (const { j } of columnas) { if (limpio(g[j])) ultimo[j] = g[j]; else g[j] = ultimo[j] ?? ""; } return g; }) };
}
