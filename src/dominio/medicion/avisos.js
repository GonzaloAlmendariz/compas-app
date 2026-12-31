// Avisos que Kobo muestra cuando una respuesta pasa sus límites. Son los mismos para todas las preguntas, así que se traducen una vez.
// estudio.avisos = { [aviso]: { idiomas } }. Lo que va entre corchetes lo pone la app en cada pregunta y la traducción lo conserva.
import { esFecha, reglaDe } from "./estandar.js";
import { limpio } from "../util.js";

export const AVISOS = { entero: "Escribe un número entero de [mínimo] a [máximo].", decimal: "Escribe un número de [mínimo] a [máximo].", fecha: "Elige una fecha del [mínimo] al [máximo].", edad: "Revisa la fecha: deben resultar de [mínimo] a [máximo] [unidad].", orden: "[antes] no puede ser posterior a [después].", sola: "[respuesta] no se combina con otras respuestas.", parte: "[parte] no puede ser mayor que [total].", especifica: "[respuesta]: ¿cuál?", nosabe: "Si no se sabe, escribe [código].", noresponde: "Si no responde, escribe [código]." };
/** El aviso con sus datos: avisoDe(e, "entero", { mínimo: 1, máximo: 20 }). */
export const avisoDe = (e, k, datos) => Object.entries(datos).reduce((t, [n, x]) => t.replaceAll(`[${n}]`, x), e.avisos?.[k]?.texto || AVISOS[k]);
/** Lo que dice la ayuda de un número con códigos para "no sabe" y "no responde". */
export const avisoDeCodigos = (e, v) => [["nosabe", v.noSabe], ["noresponde", v.noResponde]].filter(([, n]) => n !== undefined && n !== null).map(([k, n]) => avisoDe(e, k, { código: n })).join(" ");
/** Partes entre corchetes que la traducción perdió. */
export const partesPerdidas = (de, texto) => (de.match(/\[[^\]]+\]/g) ?? []).filter((x) => !texto.includes(x));
/** Avisos que usa el formulario con estas preguntas. */
export const avisosEnUso = (preguntas) => ["entero", "decimal", "fecha", "edad", "sola"].filter((k) => preguntas.some((v) => (k === "sola" ? v.clase === "multiple" && v.opciones.some((o) => o.sola) : k === "fecha" ? esFecha(v) : k === "edad" ? Boolean(v.nace) : v.clase === "entero" && !v.nace && !esFecha(v) && Boolean(v.decimales) === (k === "decimal"))));
export const formatoDe = (v) => (v.clase === "codigo" && v.cifras ? limpio(v.formato) || `Formato: ${reglaDe(v)}.` : "");
