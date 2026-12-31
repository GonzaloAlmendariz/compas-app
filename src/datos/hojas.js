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
export function tablaDesde(hoja, fila, { sinTotales = true, corte = null } = {}) {
  const cuerpo = hoja.filas.slice(fila + 1).filter((f) => f.some((x) => limpio(x))), n = Math.max(hoja.filas[fila]?.length ?? 0, ...cuerpo.slice(0, 500).map((f) => f.length));
  const conDatos = (j) => cuerpo.some((f) => limpio(f[j]));
  const vistos = new Map(), cab = Array.from({ length: n }, (_, j) => {
    const t = limpio(hoja.filas[fila]?.[j]) || (conDatos(j) ? `Columna ${letra(j)}` : "");
    const veces = (vistos.get(t) ?? 0) + 1; vistos.set(t, veces);
    return t && veces > 1 ? `${t} (columna ${letra(j)})` : t; // dos encabezados iguales se distinguen por su columna
  });
  const esTotal = (f) => TOTAL.test(clave(f.find((x) => limpio(x)))) || (n > 2 && llenas(f) === 1 && /\S+ \S+ \S+/.test(limpio(f.find((x) => limpio(x))))), totales = cuerpo.filter(esTotal).length;
  const filas = sinTotales && totales ? cuerpo.filter((f) => !esTotal(f)) : cuerpo, k = corte ? cab.indexOf(corte.columna) : -1;
  return { nombre: hoja.nombre, filas: [cab, ...(k < 0 ? filas : filas.filter((f) => clave(f[k]) === clave(corte.valor)))], totales, partes: partesDe(cab, filas) };
}
/** Columnas que parten la tabla en pocos conjuntos, como la medición, el año o el distrito. */
function partesDe(cab, filas) {
  if (filas.length < 4) return [];
  return cab.flatMap((columna, j) => {
    if (!columna || columna.startsWith("_")) return [];
    const v = new Map(); for (const f of filas) { const t = limpio(f[j]); if (t && !v.has(clave(t))) v.set(clave(t), t); if (v.size > 12) return []; }
    return v.size > 1 && v.size <= filas.length / 2 ? [{ columna, valores: [...v.values()] }] : [];
  });
}
/** La parte que corresponde a una medición, si una columna nombra al menos dos: "Línea base", "Cierre". */
export function corteDeMedicion(partes, mediciones) {
  const nombre = (x) => mediciones.find((m) => clave(m.nombre) === clave(x) || m.id === clave(x))?.id, p = partes.find((x) => x.valores.every(nombre));
  return p ? { columna: p.columna, valor: [...p.valores].sort((a, b) => mediciones.findIndex((m) => m.id === nombre(a)) - mediciones.findIndex((m) => m.id === nombre(b)))[0] } : null;
}

/** Hojas visibles con al menos dos filas llenas. Las ocultas solo si no hay otras. */
export const hojasConDatos = (hojas) => { const l = hojas.filter((h) => h.filas.filter((f) => f.some((x) => limpio(x))).length > 1), v = l.filter((h) => !h.oculta); return v.length ? v : l; };

export const DE_HOJA = "Nombre de la hoja";
/** Si varias hojas tienen los mismos encabezados, como una por distrito, añade delante todas unidas, con el nombre de cada hoja en una columna. */
export function conHojasUnidas(e, hojas) {
  const grupos = new Map();
  for (const h of hojas) {
    const i = filaDeEncabezado(e, h.filas), t = tablaDesde(h, i), nombres = t.filas[0].filter(Boolean), k = nombres.map(clave).sort().join("|");
    if (nombres.length > 1 && t.filas.length > 1) grupos.set(k, [...(grupos.get(k) ?? []), { h, t }]);
  }
  const unidas = [...grupos.values()].filter((g) => g.length > 1).map((g) => {
    const cab = g[0].t.filas[0].filter(Boolean);
    return { nombre: g.length === 2 ? `${g[0].h.nombre} y ${g[1].h.nombre}, unidas` : `${g.length} hojas unidas`, filas: [[...cab, DE_HOJA], ...g.flatMap(({ h, t }) => { const lugar = cab.map((c) => t.filas[0].findIndex((x) => clave(x) === clave(c))); return t.filas.slice(1).map((f) => [...lugar.map((j) => f[j] ?? ""), h.nombre]); })] };
  });
  return [...unidas, ...hojas];
}
/** La hoja que más se parece al estándar. Si empatan, la que tiene más filas. */
export function hojaDelEstandar(e, hojas) {
  const nombres = new Set(e.variables.flatMap((v) => [v.id, v.nombre, v.pregunta]).map(clave).filter(Boolean));
  const n = (h) => (h.filas[filaDeEncabezado(e, h.filas)] ?? []).filter((x) => { const k = clave(x); return k && (nombres.has(k) || nombres.has(k.split("/").at(-1))); }).length;
  const l = hojas.map((h, i) => ({ i, n: n(h), filas: h.filas.length })).sort((a, b) => b.n - a.n || b.filas - a.filas || a.i - b.i);
  return l[0].i;
}
