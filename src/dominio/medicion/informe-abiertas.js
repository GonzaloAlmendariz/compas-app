// Respuestas abiertas de los informes: las que el equipo elige, una por una, y un anexo opcional con todas. Funciones puras.
//
// 1. Ninguna entra sola. Un informe circula más que la app, y un texto libre puede decir de quién es aunque no lleve un nombre.
// 2. Se guarda una huella de cada respuesta elegida, no su texto. Si la fuente cambia y esa respuesta ya no está, deja de salir, y nunca sale otra en su lugar.
// 3. Van sin el código del caso ni los datos personales que se reconocen, y sin las palabras que el equipo mandó retirar.
// 4. No se cuentan: el informe dice cuántas personas respondieron y que las que muestra son una elección del equipo.
import { CIERRA, LISTO } from "../../textos/traductor.js";
import { limpio } from "../util.js";
import { escrito, escritasDe, respuestasEscritas } from "./escritas.js";
import { RETIRADO, retirador } from "./personales.js";

/** Huella de una respuesta tal como llegó, de 53 bits. */
export function huellaDeRespuesta(crudo) {
  let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of limpio(crudo)) { const x = c.codePointAt(0); a = Math.imul(a ^ x, 2654435761); b = Math.imul(b ^ x, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const elegida = (e, id) => ({ citas: [], todas: false, ...e.informe?.abiertas?.[id] });
/** Lo elegido, para saber si cambió desde que se hizo un archivo. Vacío si no hay nada. conAnexo: si el archivo lleva el anexo */
export const abiertasUsadas = (e, conAnexo) => { const l = escritasDe(e).map((c) => [c.id, elegida(e, c.id)]).filter(([, x]) => x.citas.length || (conAnexo && x.todas)).map(([id, x]) => [id, x.citas, conAnexo && x.todas]); return l.length ? JSON.stringify([l, e.retirados ?? [], e.conservados ?? []]) : ""; };
/** Pone o quita algo de lo elegido en una pregunta. Devuelve el cambio del estudio. */
const con = (e, id, x) => { const { [id]: _, ...otras } = e.informe?.abiertas ?? {}, y = { ...elegida(e, id), ...x }, { abiertas: __, ...resto } = e.informe ?? {}, l = y.citas.length || y.todas ? { ...otras, [id]: y } : otras; return { informe: { ...resto, ...(Object.keys(l).length && { abiertas: l }) } }; };
export const elegirRespuesta = (e, id, k, si) => con(e, id, { citas: [...elegida(e, id).citas.filter((x) => x !== k), ...(si ? [k] : [])] });
export const ponerTodas = (e, id, si) => con(e, id, { todas: si });

/**
 * Las respuestas que pueden ir en un informe, como saldrían. Dos iguales son una sola.
 * @returns [{ id, pregunta, textos: [{ k, medicion, texto, veces, retirado }], citas: [k] que siguen en los registros, perdidas: cuántas ya no están, todas }]
 */
export function respuestasPosibles(e, orden, ms) {
  const l = escritasDe(e); if (!l.length) return [];
  const quitar = retirador(e, orden, new Map());
  return l.map((c) => {
    const van = new Map(); for (const m of ms) for (const r of orden.registros) { if (r.medicion !== m.id || r.apartado) continue; const crudo = escrito(orden, r, c.id); if (!crudo) continue;
      const k = huellaDeRespuesta(crudo), y = van.get(`${m.id} ${k}`), texto = quitar(crudo); if (y) y.veces++; else if (/\p{L}/u.test(texto.replaceAll(RETIRADO, ""))) van.set(`${m.id} ${k}`, { k, medicion: m.id, texto, veces: 1, retirado: texto !== crudo }); }
    const x = elegida(e, c.id), textos = [...van.values()], hay = new Set(textos.map((t) => t.k)), citas = x.citas.filter((k) => hay.has(k));
    return { id: c.id, pregunta: limpio(c.pregunta) || "Respuesta abierta", textos, citas, perdidas: x.citas.length - citas.length, todas: x.todas };
  });
}

/**
 * Lo que lleva el informe. ms: mediciones con registros, [{ id, nombre }].
 * @returns [{ id, pregunta, respondieron: [oración por medición], nota, citas: [{ k, medicion: nombre o "", texto }], anexo: [{ medicion, textos }] }] Sin nada elegido, [].
 */
export function abiertasEnInforme(e, orden, ms) {
  const l = respuestasPosibles(e, orden, ms).filter((q) => q.citas.length || q.todas); if (!l.length) return [];
  const cuantos = ms.map((m) => [m, new Map(respuestasEscritas(e, orden, m.id).map((x) => [x.c.id, x]))]), dos = ms.length > 1, listo = (t) => (e.informe?.marcadas ? LISTO + t + CIERRA : t); // en el anexo cada respuesta queda en el idioma en que se escribió
  return l.map((q) => {
    const van = cuantos.map(([m, x]) => [m, x.get(q.id)]).filter(([, x]) => x?.registros), total = van.reduce((n, [, x]) => n + x.con, 0), nombre = (id) => (dos ? ms.find((m) => m.id === id).nombre : "");
    const citas = q.citas.flatMap((k) => q.textos.filter((t) => t.k === k)).map((t) => ({ k: t.k, medicion: nombre(t.medicion), texto: t.texto }));
    return { id: q.id, pregunta: q.pregunta, respondieron: van.map(([m, x]) => `${dos ? `${m.nombre}: r` : "R"}${x.con === 1 ? "espondió" : "espondieron"} ${x.con} de ${x.registros} ${x.registros === 1 ? e.uno : e.varios}.`),
      nota: citas.length ? `El equipo eligió ${citas.length === 1 ? "esta respuesta" : `estas ${citas.length} respuestas`} de ${total}. No ${citas.length === 1 ? "indica" : "indican"} cuántas personas opinan lo mismo.` : "", citas,
      anexo: q.todas ? ms.map((m) => ({ medicion: nombre(m.id), textos: q.textos.filter((t) => t.medicion === m.id).flatMap((t) => Array(t.veces).fill(t.texto)).sort((a, b) => a.localeCompare(b, "es")).map(listo) })).filter((x) => x.textos.length) : [] };
  });
}
/** Las respuestas elegidas con el texto que llevan en el idioma del informe. marcadas: { huella: texto }, solo en inglés */
export const conMarcadas = (l, e) => (e.informe?.marcadas ? l.map((q) => ({ ...q, citas: q.citas.map((c) => ({ ...c, texto: e.informe.marcadas[c.k] ?? c.texto })) })) : l);
