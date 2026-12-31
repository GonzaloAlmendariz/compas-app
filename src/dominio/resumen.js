// Cifras del resumen por región. Cada una dice sobre cuántas evaluaciones se calculó.
import { ESTADOS } from "./evaluar.js";
import { redondear, suma } from "./util.js";

/** Resultados posibles, en el orden en que se muestran. */
export const resultadosPosibles = (ficha) => [
  ...ficha.niveles.map((n, i) => ({ id: n.id, nombre: n.nombre, tono: i === 0 ? "bien" : i === ficha.niveles.length - 1 ? "bajo" : "medio" })),
  { id: ESTADOS.CRITICO, nombre: "Criterio crítico incumplido", tono: "critico" },
  { id: ESTADOS.INCOMPLETO, nombre: "Incompleto", tono: "incompleto" },
];

const mediana = (xs) => {
  if (!xs.length) return null;
  const o = [...xs].sort((a, b) => a - b), m = o.length >> 1;
  return o.length % 2 ? o[m] : redondear((o[m - 1] + o[m]) / 2);
};

export function resumir(productores, ficha) {
  const cuenta = Object.fromEntries(resultadosPosibles(ficha).map((r) => [r.id, 0]));
  for (const p of productores) cuenta[p.resultado]++;
  const puntajes = productores.map((p) => p.evaluacion.puntaje).filter((x) => x !== null);
  return { total: productores.length, cuenta, conPuntaje: puntajes.length, mediana: mediana(puntajes) };
}

export function porRegion(productores, ficha) {
  const m = new Map();
  for (const p of productores) { const r = p.region || "Sin región"; m.set(r, [...(m.get(r) ?? []), p]); }
  return [...m].map(([region, lista]) => ({ region, ...resumir(lista, ficha) })).sort((a, b) => a.region.localeCompare(b.region, "es"));
}

/** Criterios con menor puntaje promedio entre quienes los respondieron. Los que solo alertan no cuentan. */
export function criteriosBajos(productores, cuantos = 5) {
  const m = new Map();
  for (const p of productores) for (const parte of p.evaluacion.partes) for (const s of parte.secciones) for (const x of s.criterios) {
    if (x.estado !== "ok" || !x.criterio.peso) continue;
    const a = m.get(x.criterio.id) ?? { criterio: x.criterio, seccion: s.seccion, puntos: [] };
    a.puntos.push(x.puntos);
    m.set(x.criterio.id, a);
  }
  return [...m.values()].map((a) => ({ ...a, base: a.puntos.length, promedio: redondear(suma(a.puntos) / a.puntos.length) }))
    .sort((a, b) => a.promedio - b.promedio || b.base - a.base || a.criterio.texto.localeCompare(b.criterio.texto, "es")).slice(0, cuantos);
}

/** Qué pasaría con los resultados al cambiar la ficha. */
export function impacto(antes, despues, fichaAntes, fichaDespues) {
  const nombre = (f, id) => resultadosPosibles(f).find((r) => r.id === id)?.nombre ?? id;
  const previo = new Map(antes.map((p) => [p.id, p]));
  const cambios = [];
  let puntaje = 0;
  for (const p of despues) {
    const a = previo.get(p.id);
    if (!a) continue;
    if (a.evaluacion.puntaje !== p.evaluacion.puntaje || a.evaluacion.minimo !== p.evaluacion.minimo) puntaje++;
    const [n1, n2] = [nombre(fichaAntes, a.resultado), nombre(fichaDespues, p.resultado)];
    if (n1 !== n2) cambios.push({ id: p.id, nombre: p.nombre, codigo: p.codigo, antes: n1, despues: n2, puntajeAntes: a.evaluacion.puntaje, puntajeDespues: p.evaluacion.puntaje });
  }
  return { total: despues.length, puntaje, cambios };
}
