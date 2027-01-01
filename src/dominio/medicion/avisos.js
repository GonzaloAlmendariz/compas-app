// Avisos que Kobo muestra cuando una respuesta pasa sus límites. Son los mismos para todas las preguntas, así que se traducen una vez.
// estudio.avisos = { [aviso]: { idiomas } }. Lo que va entre corchetes lo pone la app en cada pregunta y la traducción lo conserva.
import { admite, enLista, esFecha, reglaDe } from "./estandar.js";
import { fechaEnTexto } from "./fechas.js";
import { limpio } from "../util.js";

export const AVISOS = { entero: "Escribe un número entero de [mínimo] a [máximo].", decimal: "Escribe un número de [mínimo] a [máximo].", fecha: "Elige una fecha del [mínimo] al [máximo].", hoy: "Elige una fecha del [mínimo] al [máximo] que no sea posterior a hoy.", tope: "Elige hasta [número] respuestas.", obligatoria: "Responde esta pregunta para seguir.", edad: "Revisa la fecha: deben resultar de [mínimo] a [máximo] [unidad].", orden: "[antes] no puede ser posterior a [después].", sola: "[respuesta] no se combina con otras respuestas.", parte: "[parte] no puede ser mayor que [total].", especifica: "[respuesta]: ¿cuál?", nosabe: "Si no se sabe, escribe [código].", noresponde: "Si no responde, escribe [código]." };
/** El aviso con sus datos: avisoDe(e, "entero", { mínimo: 1, máximo: 20 }). */
export const avisoDe = (e, k, datos) => Object.entries(datos).reduce((t, [n, x]) => t.replaceAll(`[${n}]`, x), e.avisos?.[k]?.texto || AVISOS[k]);
/** Lo que dice la ayuda de un número con códigos para "no sabe" y "no responde". */
export const avisoDeCodigos = (e, v) => [["nosabe", v.noSabe], ["noresponde", v.noResponde]].filter(([, n]) => n !== undefined && n !== null).map(([k, n]) => avisoDe(e, k, { código: n })).join(" ");
const solasDe = (v) => (v.clase === "multiple" ? v.opciones.filter((o) => o.sola) : []);
/** Lo que se lee si la respuesta no se admite, sin contar las reglas con otras preguntas. El mensaje escrito en la pregunta reemplaza al de la app. */
export function avisoDeLimite(e, v) {
  if (v.opciones) {
    const solas = solasDe(v), l = [...(solas.length ? [avisoDe(e, "sola", { respuesta: enLista(solas.map((x) => `"${limpio(x.rotulo)}"`)) })] : []), ...(v.clase === "multiple" && v.tope ? [avisoDe(e, "tope", { número: v.tope })] : [])];
    return l.length ? limpio(v.mensaje) || l.join(" ") : "";
  }
  return v.clase !== "entero" ? "" : limpio(v.mensaje) || (esFecha(v) ? avisoDe(e, v.hastaHoy ? "hoy" : "fecha", { mínimo: fechaEnTexto(v.minimo), máximo: fechaEnTexto(v.maximo) }) : avisoDe(e, v.decimales ? "decimal" : "entero", { mínimo: v.minimo, máximo: v.maximo }));
}
/** Si el formulario no dejaría seguir con esa respuesta. Una fecha que no pasa de hoy se mira al llenar: en los datos que ya llegaron valen sus límites fijos, para que el resultado se pueda repetir otro día. */
export const noSeAdmite = (v, x, hoy = Date.now()) => (v.clase === "multiple" ? Boolean(v.tope) && String(x ?? "").split(" ").filter(Boolean).length > v.tope : typeof x === "number" && (!admite(v, x) || (Boolean(v.hastaHoy) && x > HOY(hoy))));
const HOY = (t) => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) + 25569; };
/** Lo que se lee al querer seguir sin contestar. Dice también qué escribir si no se sabe, para que nadie invente un número. */
export const avisoObligatoria = (e, v) => [avisoDe(e, "obligatoria", {}), v?.clase === "entero" ? avisoDeCodigos(e, v) : ""].filter(Boolean).join(" ");
/** Partes entre corchetes que la traducción perdió. */
export const partesPerdidas = (de, texto) => (de.match(/\[[^\]]+\]/g) ?? []).filter((x) => !texto.includes(x));
/** Avisos que usa el formulario con estas preguntas. */
export const avisosEnUso = (preguntas) => ["entero", "decimal", "fecha", "hoy", "edad", "sola", "tope"].filter((k) => preguntas.some((v) => (v.mensaje ? false : k === "sola" ? solasDe(v).length > 0 : k === "tope" ? v.clase === "multiple" && Boolean(v.tope) : k === "fecha" || k === "hoy" ? esFecha(v) && Boolean(v.hastaHoy) === (k === "hoy") : k === "edad" ? Boolean(v.nace) : v.clase === "entero" && !v.nace && !esFecha(v) && Boolean(v.decimales) === (k === "decimal"))));
export const formatoDe = (v) => (v.clase === "codigo" && v.cifras ? limpio(v.formato) || `Formato: ${reglaDe(v)}.` : "");
