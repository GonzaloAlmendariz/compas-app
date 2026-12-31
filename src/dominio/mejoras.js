// Plan de mejora de cada persona en la evaluación con ficha. Funciones puras.
//
// mejora = { id, persona, fecha, criterio, accion, responsable, plazo }. fecha es la de la evaluación de la que sale: con ella se sabe su periodo aunque cambien los periodos.
// Si la persona se evalúa de nuevo, el resultado de cada mejora sale de su respuesta y no de lo que alguien declare.
import { evaluar, resultadoDe } from "./evaluar.js";
import { periodoDe } from "./periodos.js";
import { clave, limpio, redondear, suma } from "./util.js";

export const personaDe = (p) => `${p.codigo}|${clave(p.tipo)}`;
const criteriosDe = (p) => p.evaluacion.partes.flatMap((x) => x.secciones.flatMap((s) => s.criterios));

/** La respuesta que más puntos da sin incumplir: { valor, puntos }. null si no hay ninguna. */
function mejorRespuesta(c) {
  if (c.clase === "varias") { // todas las que suman, o la que no se combina si vale más
    const sirve = c.opciones.filter((o) => !o.noAplica && !(c.critico && o.falla)), juntas = sirve.filter((o) => !o.sola && o.puntos > 0), sola = sirve.filter((o) => o.sola).sort((a, b) => b.puntos - a.puntos)[0], x = { valor: juntas.map((o) => o.valor).join(" "), puntos: Math.min(100, suma(juntas, (o) => o.puntos)) };
    return sola && sola.puntos > x.puntos ? { valor: sola.valor, puntos: sola.puntos } : juntas.length ? x : null;
  }
  const l = c.clase === "numero" ? c.tramos.map((t) => ({ valor: Math.max(t.desde, c.minimo), puntos: t.puntos, falla: t.falla })) : c.opciones.filter((o) => !o.noAplica).map((o) => ({ valor: o.valor, puntos: o.puntos, falla: o.falla }));
  return l.filter((x) => !(c.critico && x.falla)).reduce((a, x) => (!a || x.puntos > a.puntos ? x : a), null);
}
/** Criterios que la persona puede mejorar: primero los críticos incumplidos y después los que más suman. suma: puntos del total que ganaría. */
export function mejorables(p) {
  return criteriosDe(p).filter((x) => x.estado === "ok").map((x) => ({ x, m: mejorRespuesta(x.criterio) })).filter(({ x, m }) => m && (x.falla || (x.peso > 0 && m.puntos > x.puntos)))
    .map(({ x, m }) => ({ criterio: x.criterio, respuesta: x.respuesta, critico: Boolean(x.falla), suma: redondear((x.peso * (m.puntos - x.puntos)) / 100) })).sort((a, b) => b.critico - a.critico || b.suma - a.suma);
}
/** Resultado que tendría la evaluación si esos criterios se cumplieran y lo demás siguiera igual. */
export function conMejoras(ficha, p, ids) {
  const valores = { ...p.valores }; for (const { criterio: c } of mejorables(p)) if (ids.includes(c.id)) valores[c.columna] = mejorRespuesta(c).valor;
  const evaluacion = evaluar(ficha, { tipo: p.tipo, respuestas: valores });
  return { evaluacion, resultado: resultadoDe(evaluacion) };
}

export const ESTADO_MEJORA = { cumplida: "Cumplida", avance: "Con avance", igual: "Sin avance", sinDato: "Sin dato", vencida: "Vencida", plazo: "En plazo", sinPlazo: "Sin plazo" };
/** @param despues la evaluación siguiente de la misma persona, o null */
function estadoDe(m, p, despues, hoy) {
  const antes = criteriosDe(p).find((x) => x.criterio.id === m.criterio), y = despues && criteriosDe(despues).find((x) => x.criterio.id === m.criterio), tope = antes && mejorRespuesta(antes.criterio)?.puntos;
  const cumple = (x) => x?.estado === "ok" && !x.falla && x.puntos >= tope;
  if (cumple(antes)) return "cumplida"; // la respuesta se corrigió después de acordar la mejora
  if (despues) return cumple(y) ? "cumplida" : y?.estado !== "ok" ? "sinDato" : antes?.estado === "ok" && (y.puntos > antes.puntos || (antes.falla && !y.falla)) ? "avance" : "igual";
  return !m.plazo ? "sinPlazo" : m.plazo < hoy ? "vencida" : "plazo";
}
/** Pone en cada evaluación su plan: [{ ...mejora, texto, respuesta, suma, critico, estado }]. Una mejora cuyo criterio ya no está en la ficha no se muestra. */
export function asignarPlanes(evaluaciones, mejoras, periodos, hoy) {
  const por = Map.groupBy(mejoras, (m) => m.persona), siguiente = new Map(evaluaciones.filter((p) => p.anterior).map((p) => [p.anterior, p]));
  for (const p of evaluaciones) {
    const suyas = p.codigo ? (por.get(personaDe(p)) ?? []).filter((m) => !periodos.length || (periodoDe(periodos, m.fecha)?.id ?? null) === p.periodo) : [], posibles = suyas.length ? mejorables(p) : [];
    p.plan = suyas.map((m) => { const c = criteriosDe(p).find((x) => x.criterio.id === m.criterio), q = posibles.find((x) => x.criterio.id === m.criterio); return c && { ...m, texto: c.criterio.texto, respuesta: c.respuesta, suma: q?.suma ?? 0, critico: Boolean(q?.critico), estado: estadoDe(m, p, siguiente.get(p) ?? null, hoy) }; }).filter(Boolean);
  }
}
/** Qué falta para guardar una mejora. "" si nada. */
export const faltaEnMejora = (m) => (!m.criterio ? "Falta elegir el criterio" : !limpio(m.accion) ? "Falta la acción" : "");

/** Resumen del plan de un conjunto, sin nombres. null si no hay mejoras. */
export function resumenDePlanes(lista) {
  const con = lista.filter((p) => p.plan?.length), todas = con.flatMap((p) => p.plan);
  if (!todas.length) return null;
  const n = (e) => todas.filter((m) => m.estado === e).length, m = new Map();
  for (const x of todas) { const f = m.get(x.criterio) ?? { texto: x.texto, n: 0, cumplidas: 0 }; f.n++; if (x.estado === "cumplida") f.cumplidas++; m.set(x.criterio, f); }
  return { total: todas.length, personas: new Set(con.map((p) => p.codigo)).size, estados: Object.keys(ESTADO_MEJORA).map((id) => ({ id, nombre: ESTADO_MEJORA[id], n: n(id) })).filter((x) => x.n), criterios: [...m.values()].sort((a, b) => b.n - a.n || a.texto.localeCompare(b.texto, "es")) };
}
