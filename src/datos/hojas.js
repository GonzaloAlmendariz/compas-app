// Encuentra dónde empieza la tabla en una hoja con títulos encima, celdas de encabezado vacías y filas de totales.
import { clave, limpio } from "../dominio/util.js";

const letra = (i) => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const llenas = (f) => f.filter((x) => limpio(x)).length;
const TOTAL = /^(sub)?total(es)?\b|^(suma|promedio)( total| general)?:?$/;

/** Fila que hace de encabezado: la que nombra más variables del estándar. Si ninguna, la primera tan ancha como la tabla. */
export function filaDeEncabezado(e, filas) {
  const primeras = filas.slice(0, 20), nombres = new Set(e.variables.flatMap((v) => [v.id, v.nombre, v.pregunta]).map(clave).filter(Boolean));
  const hallados = (f) => f.filter((x) => { const k = clave(x); return k && (nombres.has(k) || nombres.has(k.split("/").at(-1))); }).length;
  const mejor = primeras.map((f, i) => ({ i, n: hallados(f) })).sort((a, b) => b.n - a.n || a.i - b.i)[0];
  if (mejor?.n >= 2) return mejor.i;
  // El ancho usual de la tabla: la mediana de celdas llenas. Un título ocupa una o dos
  const anchos = filas.slice(0, 200).map(llenas).filter(Boolean).sort((a, b) => a - b), ancho = anchos[Math.floor(anchos.length / 2)] ?? 0;
  const i = primeras.findIndex((f) => llenas(f) >= Math.max(1, ancho * 0.7) && f.filter((x) => typeof x === "string" && limpio(x)).length >= llenas(f) * 0.6);
  return i < 0 ? Math.max(0, primeras.findIndex((f) => llenas(f))) : i;
}

/** Tabla desde su encabezado. Las columnas sin nombre toman su letra. */
export function tablaDesde(hoja, fila, { sinTotales = true } = {}) {
  const cuerpo = hoja.filas.slice(fila + 1).filter((f) => f.some((x) => limpio(x))), n = Math.max(hoja.filas[fila]?.length ?? 0, ...cuerpo.slice(0, 500).map((f) => f.length));
  const conDatos = (j) => cuerpo.some((f) => limpio(f[j]));
  const vistos = new Map(), cab = Array.from({ length: n }, (_, j) => {
    const t = limpio(hoja.filas[fila]?.[j]) || (conDatos(j) ? `Columna ${letra(j)}` : "");
    const veces = (vistos.get(t) ?? 0) + 1; vistos.set(t, veces);
    return t && veces > 1 ? `${t} (columna ${letra(j)})` : t; // dos encabezados iguales se distinguen por su columna
  });
  const esTotal = (f) => TOTAL.test(clave(f.find((x) => limpio(x)))), totales = cuerpo.filter(esTotal).length;
  return { nombre: hoja.nombre, filas: [cab, ...(sinTotales && totales ? cuerpo.filter((f) => !esTotal(f)) : cuerpo)], totales };
}
/** Hojas con al menos dos filas llenas. */
export const hojasConDatos = (hojas) => hojas.filter((h) => h.filas.filter((f) => f.some((x) => limpio(x))).length > 1);
