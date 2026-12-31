// Transcripción de documentos con el formulario del estudio: el resultado es una fuente más, con las mismas reglas. Funciones puras.
//
// fuente.transcripcion = [{ documento, persona, fecha }], una por fila.
// fuente.solo = [variable]: las preguntas a cargo de un responsable, si no son todas. fuente.fijos: lo que vale para todos sus documentos, como la región.
// Se guarda lo que dice el documento: una opción por su rótulo, un número, o el texto tal cual si no está en el estándar. Eso último va a Revisión.
// Una respuesta que falta en el papel se marca al transcribir, y queda como "sin dato" con la firma de quien lo vio.
// Dos personas pueden transcribir lo mismo en dos fuentes: lo que difiere aparece como repetido.
import { idDesde, limpio } from "../util.js";
import { actualizarFuente } from "./actualizar.js";
import { condicionesDe, identificacion, nombreVariable, preguntasDe } from "./estandar.js";
import { corresponde } from "./evaluar.js";
import { leer } from "./ordenar.js";
import { indicadoresDe, preguntasDelPedido } from "./pedidos.js";

export const EN_BLANCO = "En blanco en el documento";
const suyas = (e, f) => preguntasDe(e).filter((v) => f?.fijos?.[v.id] === undefined && (!f?.solo || f.solo.includes(v.id)));
const columnasDe = (e, f) => Object.fromEntries(suyas(e, f).map((v) => [v.id, nombreVariable(v)]));

export function crearTranscripcion(e, { nombre, medicion, fecha, pedido = null }) {
  const parte = pedido?.parte, limites = { ...(parte && { fijos: { [parte.variable]: parte.valor } }), ...(pedido && indicadoresDe(e, pedido) && { solo: preguntasDelPedido(e, pedido).map((v) => v.id) }) }, columnas = columnasDe(e, limites);
  return { id: idDesde(nombre, e.fuentes.map((f) => f.id)), nombre: limpio(nombre), archivo: "Transcripción", cargada: fecha, medicion, preguntas: Object.fromEntries(Object.keys(columnas).map((v) => [v, "igual"])), sinOpciones: {}, columnas, filas: [], transcripcion: [], ...limites };
}

/** Respuestas llevadas al estándar, para saber qué preguntas corresponden. */
export function registroDe(e, respuestas, f = null) {
  const valores = Object.fromEntries(preguntasDe(e).map((v) => [v.id, f?.fijos?.[v.id] ?? leer(v, respuestas[v.id] ?? "").valor ?? null]));
  return { codigo: valores[identificacion(e).id] ?? "-", valores };
}
/** Preguntas que toca hacer con lo respondido hasta ahora. */
export function porResponder(e, respuestas, f = null) {
  const r = registroDe(e, respuestas, f);
  return suyas(e, f).filter((v) => !condicionesDe(e, v).length || corresponde(e, r, v) === true);
}
/** "" si la respuesta está en el estándar o falta. Si no, el motivo por el que irá a Revisión. */
export function avisoDe(v, x) {
  if (limpio(x) === "") return "";
  const l = leer(v, x);
  return !l.falta ? "" : l.falta === "fueraDeRango" ? "Fuera de rango. Irá a Revisión" : "No está en el estándar. Irá a Revisión";
}

/**
 * Agrega un registro, o cambia el de la fila indicada.
 * @param enBlanco ids de las preguntas que el documento dejó sin respuesta
 * @returns { fuentes, valores, repetidos }
 */
export function guardarRegistro(e, f, { respuestas, enBlanco = [], documento = "", persona, fecha, fila = null }) {
  const tocan = porResponder(e, respuestas, f), nueva = Object.fromEntries(suyas(e, f).map((v) => [v.id, tocan.includes(v) ? (typeof respuestas[v.id] === "number" ? respuestas[v.id] : limpio(respuestas[v.id])) : ""]));
  const i = fila ?? f.filas.length, poner = (l, x) => (fila === null ? [...l, x] : l.map((y, k) => (k === fila ? x : y))), columnas = { ...f.columnas, ...columnasDe(e, f) };
  const datos = { ...f, columnas, filas: poner(f.filas, nueva), cargada: fecha };
  const base = fila === null ? { fuentes: e.fuentes.map((x) => (x.id === f.id ? datos : x)), valores: e.valores, repetidos: e.repetidos } : cambiar(e, f, datos);
  const preguntas = Object.fromEntries(Object.keys(columnas).map((v) => [v, f.preguntas[v] ?? "igual"])), transcripcion = poner(f.transcripcion ?? [], { documento: limpio(documento), persona: limpio(persona), fecha });
  const blancos = tocan.filter((v) => enBlanco.includes(v.id) && nueva[v.id] === "").map((v) => [`${v.id}|${f.id}|#${i}`, { valor: null, autor: limpio(persona), fecha, motivo: EN_BLANCO }]);
  const deAntes = Object.entries(base.valores).filter(([k, d]) => !(k.endsWith(`|${f.id}|#${i}`) && d.motivo === EN_BLANCO));
  return { ...base, fuentes: base.fuentes.map((x) => (x.id === f.id ? { ...x, preguntas, transcripcion } : x)), valores: Object.fromEntries([...deAntes, ...blancos]) };
}
/** Las decisiones sobre las demás filas se conservan. */
export function quitarRegistro(e, f, fila) {
  const sin = (l) => l.filter((_, k) => k !== fila), r = cambiar(e, f, { ...f, filas: sin(f.filas) });
  return { ...r, fuentes: r.fuentes.map((x) => (x.id === f.id ? { ...x, transcripcion: sin(f.transcripcion ?? []) } : x)) };
}
function cambiar(e, f, nueva) { const { fuentes, valores, repetidos } = actualizarFuente(e, f, nueva); return { fuentes, valores, repetidos }; }

/** Las preguntas que una fila tenía marcadas en blanco. */
export const blancosDe = (e, f, fila) => preguntasDe(e).filter((v) => e.valores[`${v.id}|${f.id}|#${fila}`]?.motivo === EN_BLANCO).map((v) => v.id);

/** De qué documento salió un registro, en palabras. Vacío si no se transcribió. */
export const documentoDe = (r) => { const m = r.fuente.transcripcion?.[r.fila]; return !m ? "" : m.documento ? `transcrito de ${m.documento} por ${m.persona}` : `transcrito por ${m.persona}`; };
