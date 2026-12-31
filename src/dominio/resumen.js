// Cifras del resumen por región. Cada una dice sobre cuántas evaluaciones se calculó.
import { ESTADOS } from "./evaluar.js";
import { porNombre, redondear, suma } from "./util.js";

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
  for (const p of productores) { const r = p.region || "Sin dato"; m.set(r, [...(m.get(r) ?? []), p]); }
  return [...m].map(([region, lista]) => ({ region, ...resumir(lista, ficha) })).sort((a, b) => porNombre(a.region, b.region));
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

/** Promedio de cada sección, en el orden de la ficha, entre las evaluaciones que la tienen completa. abiertas: cuántas no entran porque les falta un dato. */
export function puntajePorSeccion(productores, ficha) {
  const m = new Map(ficha.secciones.map((s) => [s.id, { seccion: s, puntos: [], abiertas: 0 }])), rotulo = (t) => ficha.catalogos.tipo.find((x) => x.valor === t)?.rotulo ?? t;
  for (const p of productores) for (const parte of p.evaluacion.partes) for (const s of parte.secciones) { const a = m.get(s.seccion.id); if (s.puntaje !== null) a.puntos.push(s.puntaje); else if (s.pendiente) a.abiertas++; }
  const veces = (n) => ficha.secciones.filter((s) => s.nombre === n).length;
  return ficha.partes.flatMap((p) => [...m.values()].filter((a) => a.seccion.parte === p.id && a.puntos.length).map((a) => ({ id: a.seccion.id, parte: p.nombre, nombre: a.seccion.nombre + (veces(a.seccion.nombre) > 1 ? ` (${a.seccion.tipos?.length ? a.seccion.tipos.map(rotulo).join(", ") : p.nombre})` : ""), base: a.puntos.length, abiertas: a.abiertas, promedio: redondear(suma(a.puntos) / a.puntos.length) })));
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
