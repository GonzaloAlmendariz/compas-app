// De qué hoja y qué fila del archivo salió cada registro. La anotación va aparte de la fila, para no cambiar sus datos, y se pierde cuando una fila sale de varias, como al girar una hoja.
const DE = new WeakMap();
/** Anota cada fila recién leída. Las filas se numeran como en Excel, desde 1. */
export const anotar = (hojas) => { for (const h of hojas) h.filas.forEach((f, i) => DE.set(f, [h.nombre, i + 1 + (h.desde ?? 0)])); return hojas; };
/** Una fila rehecha a partir de otra conserva su lugar. */
export const hereda = (nueva, vieja) => { if (nueva !== vieja && DE.has(vieja)) DE.set(nueva, DE.get(vieja)); return nueva; };
export const lugarDeFila = (f) => DE.get(f) ?? null;
/** El lugar de muchas filas, por tramos seguidos: [[primera posición, hoja, fila]]. null si no se sabe el de alguna. */
export function tramosDeLugar(filas) {
  const out = []; for (const [k, f] of filas.entries()) { const x = DE.get(f); if (!x) return null; const u = out.at(-1); if (!u || u[1] !== x[0] || u[2] + k - u[0] !== x[1]) out.push([k, ...x]); }
  return out.length ? out : null;
}
/** Dónde está en su archivo el registro k de una fuente: { hoja, fila } o null. */
export function lugarEnArchivo(f, k) { const t = f.lugar?.findLast((x) => x[0] <= k); return t ? { hoja: t[1], fila: t[2] + k - t[0] } : null; }
