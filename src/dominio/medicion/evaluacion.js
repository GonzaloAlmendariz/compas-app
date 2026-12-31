// Preguntas de evaluación: qué debe responder el estudio, con qué indicadores y qué respondió el equipo. Funciones puras.
//
// estudio.informe.evaluacion = [{ id, texto, criterio, indicadores: [id], respuesta }]. La app pone las cifras. La respuesta la escribe el equipo.
import { idDesde } from "../util.js";
import { nombreIndicador } from "./estandar.js";

/** Los seis criterios del Comité de Asistencia para el Desarrollo de la OCDE, en el orden en que se suelen presentar. */
export const CRITERIOS = ["Pertinencia", "Coherencia", "Eficacia", "Eficiencia", "Impacto", "Sostenibilidad"];
const limpio = (x) => String(x ?? "").trim();
/** Las escritas, por criterio y luego en el orden en que se añadieron. Un indicador que ya no existe no cuenta. */
export function preguntasDeEvaluacion(e) {
  const hay = new Set(e.indicadores.map((i) => i.id)), lista = Array.isArray(e.informe?.evaluacion) ? e.informe.evaluacion : [], lugar = (q) => (q.criterio ? CRITERIOS.indexOf(q.criterio) : CRITERIOS.length);
  return lista.filter((q) => limpio(q?.texto)).map((q) => ({ id: String(q.id), texto: limpio(q.texto), criterio: CRITERIOS.includes(q.criterio) ? q.criterio : "", indicadores: (Array.isArray(q.indicadores) ? q.indicadores : []).filter((i) => hay.has(i)), respuesta: limpio(q.respuesta) }))
    .sort((a, b) => lugar(a) - lugar(b)).map((q, k) => ({ ...q, numero: k + 1 }));
}
export const nuevaPregunta = (lista = []) => [...lista, { id: idDesde("pregunta", lista.map((q) => q.id)), texto: "", criterio: "", indicadores: [], respuesta: "" }];
export const conPregunta = (lista, id, x) => lista.map((q) => (q.id === id ? { ...q, ...x } : q));

/** Lo que el informe dice de las cifras de una pregunta. "" si no hace falta. van: indicadores del informe que la responden */
export function notaDePregunta(q, van) {
  if (!q.indicadores.length) return "No tiene indicadores del estudio. La respuesta se apoya en otra información.";
  if (!van.length) return "Sus indicadores no están en este informe.";
  return q.criterio === "Impacto" ? "Las cifras describen lo que cambió y no estiman el efecto causal." : "";
}
/** Matriz de evaluación, para el plan. La primera fila es la cabecera. null si no hay preguntas. preguntas(id): enunciados que usa un indicador */
export function matrizDeEvaluacion(e, preguntas) {
  const varias = (x) => (x.length > 1 ? x.map((t) => `\u2022 ${t}`) : x).join("\n"), l = preguntasDeEvaluacion(e), con = l.some((q) => q.criterio), nombre = (id) => nombreIndicador(e.indicadores.find((i) => i.id === id));
  return l.length ? [[...(con ? ["Criterio"] : []), "Pregunta de evaluación", "Indicadores", "Preguntas del formulario"], ...l.map((q) => [...(con ? [q.criterio || "Sin criterio"] : []), q.texto, varias(q.indicadores.map(nombre)) || "Sin indicadores", varias([...new Set(q.indicadores.flatMap(preguntas))])])] : null;
}
