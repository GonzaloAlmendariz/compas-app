// Recomendaciones en tabla: a quién van dirigidas, con qué prioridad, en qué plazo y qué cifras las sustentan. Funciones puras.
//
// estudio.informe.recomendaciones = [{ id, texto, dirigida, prioridad, plazo, indicadores: [id] }]. Las escribe el equipo.
// La app pone junto a cada una la cifra vigente de sus indicadores. No propone recomendaciones ni dice si una cifra basta para sustentarla.
import { idDesde, limpio } from "../util.js";

export const PRIORIDADES = ["Alta", "Media", "Baja"];
/** Las que tienen texto, por prioridad y en el orden en que se escribieron. */
export function recomendacionesDe(e) {
  const l = Array.isArray(e.informe?.recomendaciones) ? e.informe.recomendaciones : [], lugar = (x) => (PRIORIDADES.includes(x.prioridad) ? PRIORIDADES.indexOf(x.prioridad) : 9);
  return l.filter((x) => limpio(x?.texto)).map((x) => ({ id: String(x.id), texto: limpio(x.texto), dirigida: limpio(x.dirigida), prioridad: PRIORIDADES.includes(x.prioridad) ? x.prioridad : "", plazo: limpio(x.plazo), indicadores: Array.isArray(x.indicadores) ? x.indicadores : [] }))
    .sort((a, b) => lugar(a) - lugar(b));
}
export const nuevaRecomendacion = (l) => [...l, { id: idDesde("recomendacion", l.map((x) => x.id)), texto: "", dirigida: "", prioridad: "", plazo: "", indicadores: [] }];
/** Las mismas con la cifra vigente de cada indicador del informe que las sustenta. */
export const conSustento = (m, e, citar = (x) => x) => recomendacionesDe(e).map((x) => ({ ...x, texto: citar(x.texto), sustento: m.indicadores.filter((y) => x.indicadores.includes(y.id) && y.ultima.cifra !== null).map((y) => ({ indicador: y.indicador, cifra: y.pc(y.ultima.cifra), medicion: y.ultima.nombre.toLowerCase(), base: y.base(y.ultima) })) }));
const COLUMNAS = [["Recomendación", 0, (x) => x.texto], ["Dirigida a", 17, (x) => x.dirigida], ["Prioridad", 11, (x) => x.prioridad], ["Plazo", 13, (x) => x.plazo], ["Sustento", 27, (x) => x.sustento.map((y) => `${y.indicador}: ${y.cifra}, ${y.medicion}`).join("\n")]];
/** Tabla sin las columnas que nadie llenó. La primera fila es la cabecera. anchos: porcentaje de cada columna. null si no hay recomendaciones. */
export function tablaDeRecomendaciones(l) {
  if (!l?.length) return null;
  const van = COLUMNAS.filter(([, k, de]) => !k || l.some((x) => de(x))), otros = van.reduce((s, x) => s + x[1], 0);
  return { filas: [van.map((x) => x[0]), ...l.map((x) => van.map(([, , de]) => de(x)))], anchos: van.map((x) => x[1] || 100 - otros) };
}
