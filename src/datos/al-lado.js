// Dos o más tablas iguales, una al costado de la otra, en la misma hoja.
import { clave, limpio } from "../dominio/util.js";
import { hereda } from "./origen.js";
import { filaDeEncabezado, nombraUna } from "./hojas.js";

export const AL_LADO = ", con las tablas una debajo de otra", DE_TABLA = "Título de cada tabla";

/** Añade delante la hoja con las tablas apiladas. El título de cada una queda como columna, porque suele decir la medición o el lugar. */
export function conTablasAlLado(e, hojas) {
  const nombra = nombraUna(e);
  return [...hojas.flatMap((h) => {
    const i = filaDeEncabezado(e, h.filas), cab = (h.filas[i] ?? []).map((x) => clave(x)), k0 = cab.findIndex((x) => x), inicios = cab.flatMap((x, j) => (x && x === cab[k0] ? [j] : [])); if (k0 < 0 || inicios.length < 2) return [];
    const tramo = (n) => { const l = cab.slice(inicios[n], inicios[n + 1]); while (l.length && !l.at(-1)) l.pop(); return l; }, uno = tramo(0);
    if (uno.length < 2 || uno.filter(nombra).length < 2 || inicios.some((_, n) => JSON.stringify(tramo(n)) !== JSON.stringify(uno))) return [];
    const titulos = inicios.map((a) => { for (let f = i - 1; f >= 0; f--) { const t = h.filas[f].slice(a, a + uno.length).map(limpio).find(Boolean); if (t) return t; } return ""; }), con = new Set(titulos.map(clave)).size > 1 && titulos.every(Boolean);
    const filas = inicios.flatMap((a, n) => h.filas.slice(i + 1).map((f) => hereda(Array.from({ length: uno.length }, (_, j) => f[a + j] ?? ""), f)).filter((f) => f.some((x) => limpio(x))).map((f) => (con ? hereda([...f, titulos[n]], f) : f)));
    return [{ nombre: `${h.nombre}${AL_LADO}`, deHojas: h.deHojas ?? [h.nombre], filas: [...h.filas.slice(0, i).filter((f) => f.filter((x) => limpio(x)).length === 1), [...Array.from({ length: uno.length }, (_, j) => h.filas[i][k0 + j] ?? ""), ...(con ? [DE_TABLA] : [])], ...filas] }];
  }), ...hojas];
}
