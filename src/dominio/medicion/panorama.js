// Todos los indicadores por categoría de un cruce: una fila por región o grupo y una columna por indicador. Funciones puras.
import { conIndicador, faltaEn } from "./estandar.js";
import { calcular, comparar, cruzar } from "./indicador.js";

/** Con menos casos con dato, una respuesta cambia mucho la cifra: se muestra, pero no entra en la escala de color ni en el orden. */
export const POCOS = 5;

/**
 * @param par null para una medición, o la anterior, para el cambio entre las dos
 * celda = { valor, c, antes, pocos, tono: 0 a 1 o null, motivo } . valor es la cifra o el cambio. motivo dice por qué no hay valor.
 */
export function mapa(e, orden, id, m, par = null) {
  const columnas = e.indicadores.map((i) => {
    if (faltaEn(e, i)) return { indicador: i, motivo: "Sin definir", celdas: new Map(), total: null };
    const w = conIndicador(e, i.id), celda = (c, antes, cambio, no) => ({ c, antes, valor: par ? cambio?.valor ?? null : c.cifra, pocos: c.conDato < POCOS || (par !== null && antes.conDato < POCOS), tono: null, motivo: no ? "No comparable" : "Sin dato" });
    if (!par) return { indicador: i, vista: w, celdas: new Map(cruzar(w, orden, m, id).map((c) => [c.nombre, celda(c)])), total: celda(calcular(w, orden, m)) };
    const x = comparar(w, orden, par, m, id), no = x.nivel === "no", de = (f) => celda(f.despues, f.antes, no ? null : f.cambio, no);
    return { indicador: i, vista: w, celdas: new Map(x.grupos.map((f) => [f.nombre, de(f)])), total: de(x.total) };
  });
  // Con dos categorías el tono solo exagera: la más alta saldría oscura aunque la diferencia fuera mínima
  for (const k of columnas) {
    const van = [...k.celdas].filter(([n, x]) => n !== null && x.valor !== null && !x.pocos).map(([, x]) => x), bajo = Math.min(...van.map((x) => x.valor)), alto = Math.max(...van.map((x) => x.valor));
    if (van.length > 2 && alto > bajo) for (const x of van) x.tono = (x.valor - bajo) / (alto - bajo);
  }
  // El orden de las categorías es el del catálogo. Un indicador puede no traerlas todas
  const nombres = columnas.reduce((l, k) => { let p = 0; for (const n of k.celdas.keys()) { const i = l.indexOf(n); if (i >= 0) p = i + 1; else l.splice(p++, 0, n); } return l; }, []);
  return { columnas, filas: [...nombres.filter((n) => n !== null), ...(columnas.some((k) => k.celdas.get(null)?.valor != null) ? [null] : [])].map((nombre) => ({ nombre, celdas: columnas.map((k) => k.celdas.get(nombre) ?? null) })) };
}

/** Ordena las categorías por un indicador. Las que no tienen dato suficiente van al final, y al último las que no tienen categoría. */
export function ordenarMapa(filas, k, sentido) {
  const peso = (f) => (f.nombre === null ? 3 : f.celdas[k]?.valor == null ? 2 : f.celdas[k].pocos ? 1 : 0);
  return filas.map((f, i) => ({ f, i })).sort((a, b) => peso(a.f) - peso(b.f) || (peso(a.f) > 1 ? 0 : sentido * (a.f.celdas[k].valor - b.f.celdas[k].valor)) || a.i - b.i).map((x) => x.f);
}
