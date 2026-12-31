// Qué tan parecidos eran los grupos en la primera medición y cuántos casos pierde cada uno después. Funciones puras.
//
// Un porcentaje se trata como un promedio de ceros y unos. Solo entran los registros con dato.
// Si las cifras usan pesos de muestreo, aquí también: cada registro entra con el suyo.
// Diferencia estandarizada = diferencia entre grupos / raíz del promedio de las dos varianzas. Describe el tamaño de la
// Una mediana entra con el promedio de su variable: esta medida se define con promedios.
// diferencia y no es una prueba de significancia. Varianza: p(1 - p) en un porcentaje, con n - 1 en un número.
import { cruces, nombreIndicador, nombreVariable, unidadDe, variableDe } from "./estandar.js";
import { aportaRegistro, completos, papel, valorDe } from "./evaluar.js";
import { deMedicion, gruposDe } from "./indicador.js";
import { pesador } from "./pesos.js";

const validos = (orden, m) => deMedicion(orden, m).filter((r) => !r.apartado && r.codigo);
function resumen(x, pct) {
  const n = x.length, total = x.reduce((s, [, w]) => s + w, 0); if (!n || !total) return { n, cifra: null, varianza: null };
  const media = x.reduce((s, [y, w]) => s + y * w, 0) / total, varianza = pct ? media * (1 - media) : n > 1 ? (x.reduce((s, [y, w]) => s + w * (y - media) ** 2, 0) / total) * (n / (n - 1)) : null;
  return { n, cifra: pct ? media * 100 : media, varianza };
}

/** Lo que se compara: cada opción o número de un cruce y cada porcentaje o promedio. de(r) devuelve un número o null si no hay dato. */
function rasgos(e) {
  const dato = (r, id) => { const d = valorDe(e, r, id); return d.estado === "dato" ? d.x : null; };
  return [
    ...cruces(e).flatMap((v) => (v.opciones ? v.opciones.map((o) => ({ de: "variable", nombre: nombreVariable(v), categoria: o.rotulo, pct: true, valor: (r) => { const x = dato(r, v.id); return x === null ? null : (v.clase === "multiple" ? x.split(" ").includes(o.valor) : x === o.valor) ? 1 : 0; } }))
      : [{ de: "variable", nombre: nombreVariable(v), categoria: "", pct: false, unidad: v.unidad ?? "", valor: (r) => dato(r, v.id) }])),
    ...completos(e).filter((i) => i.tipo === "porcentaje" || i.tipo === "promedio").map((i) => ({ de: "indicador", nombre: i.mediana ? nombreVariable(variableDe(e, i.num)) : nombreIndicador(i), categoria: "", pct: i.tipo === "porcentaje", unidad: unidadDe(e, i), valor: (r) => {
      if (!aportaRegistro(e, r, i)) return null;
      const p = papel(e, r, i); return i.tipo === "porcentaje" ? { suma: 1, no: 0 }[p] ?? null : p === "valor" ? valorDe(e, r, i.num).x : null;
    } })),
  ];
}

/** @param solo Set de códigos: compara solo esos casos. @returns null si no hay dos grupos o más con registros */
export function parecido(e, orden, m, solo = null) {
  const filas = validos(orden, m).filter((r) => !solo || solo.has(r.codigo)), grupos = gruposDe(e).filter((g) => filas.some((r) => r.grupo === g));
  if (grupos.length < 2) return null;
  const peso = pesador(e), de = grupos.map((g) => filas.filter((r) => r.grupo === g));
  return { grupos: grupos.map((nombre, k) => ({ nombre, n: de[k].length })), filas: rasgos(e).map(({ valor, ...x }) => {
    const celdas = de.map((l) => resumen(l.map((r) => [valor(r), peso(r)]).filter(([y, w]) => y !== null && w !== null), x.pct)), [a, b] = celdas, hay = celdas.length === 2 && a.n && b.n, raiz = hay && a.varianza !== null && b.varianza !== null ? Math.sqrt((a.varianza + b.varianza) / 2) : 0;
    return { ...x, celdas, diferencia: hay ? a.cifra - b.cifra : null, estandarizada: raiz ? (a.cifra - b.cifra) / (x.pct ? 100 : 1) / raiz : null };
  }).filter((x) => x.celdas.some((c) => (x.categoria ? c.cifra : c.n))) }; // una opción que nadie eligió en ningún grupo no compara nada
}

/** Casos que estaban en la primera medición y no en la segunda, por grupo y en total. tasa: sobre los de la primera. */
export function perdidos(e, orden, a, b) {
  const x = validos(orden, a), y = new Set(validos(orden, b).map((r) => r.codigo)), fila = (nombre, l) => { const faltan = l.filter((r) => !y.has(r.codigo)).map((r) => r.codigo).sort(); return { nombre, antes: l.length, siguen: l.length - faltan.length, codigos: faltan, tasa: l.length ? (faltan.length / l.length) * 100 : null }; };
  const grupos = gruposDe(e).map((g) => fila(g, x.filter((r) => r.grupo === g))).filter((f) => f.antes);
  return { grupos: grupos.length > 1 ? grupos : [], total: fila("Total", x) };
}
export const quienesSiguen = (orden, a, b) => { const y = new Set(validos(orden, b).map((r) => r.codigo)); return new Set(validos(orden, a).map((r) => r.codigo).filter((c) => y.has(c))); };
