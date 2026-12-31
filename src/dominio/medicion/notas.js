// Notas junto a la cifra de un indicador: lo que dijo una persona, un grupo o un documento y ayuda a leerla. Funciones puras.
//
// estudio.notas = [{ id, indicador, medicion, relacion, texto, fuente, autor, fecha }]
// Una nota no cambia la cifra. Lleva siempre su fuente, y dice si coincide con la cifra, la explica o la contradice.
import { idDesde, limpio } from "../util.js";
import { nombreIndicador, nombreMedicion } from "./estandar.js";

export const RELACION = { explica: "Explica la cifra", coincide: "Coincide con la cifra", contradice: "Contradice la cifra" };
export const notasDe = (e, indicador, medicion) => (e.notas ?? []).filter((n) => n.indicador === indicador && (!medicion || n.medicion === medicion));
export const faltaEnNota = (n) => (!limpio(n.texto) ? "Falta el texto de la nota" : !limpio(n.fuente) ? "Falta la fuente de la nota" : !limpio(n.autor) ? "Falta la persona que la registra" : "");
const limpia = (n) => ({ indicador: n.indicador, medicion: n.medicion, relacion: RELACION[n.relacion] ? n.relacion : "explica", texto: String(n.texto ?? "").trim(), fuente: limpio(n.fuente), autor: limpio(n.autor), fecha: n.fecha });
/** Agrega una nota, o cambia la que tiene ese id. */
export function guardarNota(e, n) {
  const l = e.notas ?? [], x = limpia(n);
  return { notas: n.id ? l.map((y) => (y.id === n.id ? { id: n.id, ...x } : y)) : [...l, { id: idDesde("nota", l.map((y) => y.id)), ...x }] };
}
export const quitarNota = (e, id) => ({ notas: (e.notas ?? []).filter((n) => n.id !== id) });

const huella = (n) => JSON.stringify([n.indicador, n.medicion, n.relacion, n.texto, n.fuente]);
/** Las notas de otra copia del estudio que aquí no están. Una nota corregida allá entra como otra nota: ninguna se pierde. */
export function unirNotas(e, otra) {
  const hay = new Set((e.notas ?? []).map(huella)), nuevas = (otra.notas ?? []).filter((n) => !hay.has(huella(n)) && e.indicadores.some((i) => i.id === n.indicador));
  return { n: nuevas.length, notas: nuevas.reduce((l, n) => guardarNota({ notas: l }, { ...n, id: undefined }).notas, e.notas ?? []) };
}
/** Hoja del expediente. T retira los datos personales de un texto. */
export function hojaDeNotas(e, T = (x) => x) {
  const l = e.indicadores.flatMap((i) => notasDe(e, i.id).map((n) => [nombreIndicador(i), nombreMedicion(n.medicion), RELACION[n.relacion], T(n.texto), T(n.fuente), n.autor, n.fecha]));
  return l.length ? { nombre: "notas", ajustar: true, anchos: [40, 14, 24, 80, 44, 22, 14], filas: [["Indicador", "Medición", "Relación", "Nota", "Fuente", "Registró", "Fecha"], ...l] } : null;
}
