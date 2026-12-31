// Panorama del informe: todos los indicadores por categoría de un cruce, en la última medición. Función pura.
export const POCOS = 5; // base mínima de una categoría sin advertencia

/**
 * Usa las cifras de resultado(), las mismas de la página de cada indicador.
 * @param l resultados de varios indicadores @param medicion { id, nombre }
 * @returns [{ id, cruce, medicion, indicadores, filas: [{ nombre, celdas: [{ v, pocos, nivel }|null] }], pocos, niveles }]
 * nivel: 0 a 2, el tercio de la distancia entre la categoría más baja y la más alta del indicador. null si no se compara.
 */
export function panorama(l, medicion) {
  const cruces = [...new Map(l.flatMap((m) => m.porCruce.map((c) => [c.id, c.nombre])))];
  return cruces.map(([id, cruce]) => {
    const van = l.map((m) => ({ m, k: m.mediciones.findIndex((x) => x.id === medicion.id), c: m.porCruce.find((c) => c.id === id) })).filter((x) => x.k >= 0 && x.c);
    const columnas = van.map(({ k, c }) => {
      const celdas = new Map(c.filas.map((f) => [f.nombre, f.todos[k]]).filter(([, v]) => v.cifra !== null).map(([n, v]) => [n, { v, pocos: v.conDato < POCOS, nivel: null }]));
      const entran = [...celdas.values()].filter((x) => !x.pocos), cifras = entran.map((x) => x.v.cifra), a = Math.min(...cifras), z = Math.max(...cifras);
      // Con dos categorías el tono solo exagera: la más alta saldría oscura aunque la diferencia fuera mínima
      if (entran.length > 2 && z > a) for (const x of entran) x.nivel = Math.min(2, Math.floor(((x.v.cifra - a) / (z - a)) * 3));
      return celdas;
    });
    // El orden de las categorías es el del catálogo. Un indicador puede no traerlas todas
    const nombres = van.reduce((n, { c }) => { let p = 0; for (const { nombre } of c.filas) { const i = n.indexOf(nombre); if (i >= 0) p = i + 1; else n.splice(p++, 0, nombre); } return n; }, []);
    const filas = nombres.map((nombre) => ({ nombre, celdas: columnas.map((c) => c.get(nombre) ?? null) })).filter((f) => f.celdas.some(Boolean)), todas = filas.flatMap((f) => f.celdas).filter(Boolean);
    return { id, cruce, medicion: medicion.nombre, indicadores: van.map(({ m }) => m), filas, pocos: todas.some((x) => x.pocos), niveles: todas.some((x) => x.nivel !== null) };
  }).filter((x) => x.indicadores.length > 1 && x.filas.length > 1);
}
