// Avisos que Kobo muestra cuando una respuesta pasa sus límites. Son los mismos para todas las preguntas, así que se traducen una vez.
// estudio.avisos = { [aviso]: { idiomas } }. Lo que va entre corchetes lo pone la app en cada pregunta y la traducción lo conserva.
import { esFecha, reglaDe } from "./estandar.js";
import { limpio } from "../util.js";

export const AVISOS = { entero: "Escribe un número entero de [mínimo] a [máximo].", decimal: "Escribe un número de [mínimo] a [máximo].", fecha: "Elige una fecha del [mínimo] al [máximo].", orden: "[antes] no puede ser posterior a [después].", sola: "[respuesta] no se combina con otras respuestas.", parte: "[parte] no puede ser mayor que [total].", especifica: "[respuesta]: ¿cuál?", nosabe: "Si no se sabe, escribe [código]." };
/** El aviso con sus datos: avisoDe(e, "entero", { mínimo: 1, máximo: 20 }). */
export const avisoDe = (e, k, datos) => Object.entries(datos).reduce((t, [n, x]) => t.replaceAll(`[${n}]`, x), e.avisos?.[k]?.texto || AVISOS[k]);
/** Partes entre corchetes que la traducción perdió. */
export const partesPerdidas = (de, texto) => (de.match(/\[[^\]]+\]/g) ?? []).filter((x) => !texto.includes(x));
/** Avisos que usa el formulario con estas preguntas. */
export const avisosEnUso = (preguntas) => ["entero", "decimal", "fecha", "sola"].filter((k) => preguntas.some((v) => (k === "sola" ? v.clase === "multiple" && v.opciones.some((o) => o.sola) : k === "fecha" ? esFecha(v) : v.clase === "entero" && !esFecha(v) && Boolean(v.decimales) === (k === "decimal"))));
export const formatoDe = (v) => (v.clase === "codigo" && v.cifras ? limpio(v.formato) || `Formato: ${reglaDe(v)}.` : "");
