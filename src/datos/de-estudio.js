// El estándar de otro estudio, en la misma forma que un formulario leído: así dos estudios miden lo mismo con las mismas respuestas y códigos.
// Pasan también las equivalencias que ya se resolvieron, como "hervida" y "hierve", para proponerlas en las fuentes nuevas.
// No pasan sus datos, su padrón, sus decisiones ni sus metas. Funciones puras.
import { conOpciones, esNumero, faltaEn, identificacion, nombreIndicador, origenesDe } from "../dominio/medicion/estandar.js";
import { controlesDe } from "../dominio/medicion/control.js";
import { clave, limpio } from "../dominio/util.js";

/** Las equivalencias resueltas de un estudio: [{ v, crudo, valor, de: el estudio donde se resolvió }]. Un código numérico no, porque cada cuestionario usa los suyos. Un texto largo tampoco: es un comentario, no una respuesta. */
export function equivalenciasDe(e) {
  const l = new Map((e.equivalencias ?? []).map((x) => [`${x.v}|${x.crudo}`, x]));
  for (const [k, d] of Object.entries(e.valores ?? {})) {
    const [v, , ...resto] = k.split("|"), crudo = resto.join("|"); if (!crudo.startsWith("=") || typeof d?.valor !== "string" || !/[a-z]/.test(crudo) || crudo.length > 61) continue;
    if (conOpciones(e.variables.find((x) => x.id === v))) l.set(`${v}|${crudo.slice(1)}`, { v, crudo: crudo.slice(1), valor: d.valor, de: limpio(e.nombre) || "Sin nombre" });
  }
  return [...l.values()];
}
export function deEstudio(e) {
  const con = (v) => { const { enArchivo, ...x } = structuredClone(v); return x; }, id = identificacion(e), listos = e.indicadores.filter((i) => !faltaEn(e, i));
  return {
    nombre: "", idiomas: structuredClone(e.idiomas ?? []), avisos: structuredClone(e.avisos ?? {}), secciones: structuredClone(e.secciones ?? []), reglas: structuredClone(e.reglas ?? []), repeticiones: structuredClone(e.repeticiones ?? []),
    preguntas: e.variables.filter((v) => v !== id).map((v) => ({ variable: con(v), avisos: [] })),
    indicadores: listos.map((i) => ({ indicador: { ...structuredClone(i), meta: null }, avisos: i.meta == null ? [] : ["Su meta no se trae"] })),
    control: controlesDe(e).map((c) => ({ ...con(c), avisos: [] })), codigo: { ...con(id), original: id.id },
    equivalencias: equivalenciasDe(e),
    omitidas: e.indicadores.filter((i) => !listos.includes(i)).map((i) => ({ nombre: nombreIndicador(i), motivo: "Le falta una parte de su definición" })),
  };
}
/** Qué dice distinto una variable del mismo nombre de columna, o null. Cambian la cifra el tipo, las respuestas, la unidad y el cálculo. */
export function distinta(aqui, alla) {
  if (esNumero(aqui) !== esNumero(alla) || (!esNumero(aqui) && aqui.clase !== alla.clase)) return "otro tipo de respuesta";
  const cuenta = (v) => JSON.stringify([v.clase === "calculada" ? [v.op, v.a, v.b, v.suman?.map((x) => [x, v.pesos?.[x] ?? 1]), Boolean(v.media), v.cuentan?.map(({ id, ...c }) => c)] : null, v.resume ? [v.resume.grupo, v.resume.que, v.resume.de] : null, v.nace ?? null]);
  if (esNumero(aqui)) return cuenta(aqui) !== cuenta(alla) ? "otro cálculo" : clave(aqui.unidad ?? "") !== clave(alla.unidad ?? "") ? "otra unidad" : null;
  const l = (v) => (v.opciones ?? []).map((o) => o.valor).sort().join(); return l(aqui) === l(alla) ? null : "otras respuestas";
}
/** Lo leído que ya está en el estudio y dice otra cosa, con lo que depende de ello: { iguales: Map(id → en qué difiere), no: Set de variables que no se pueden traer }. */
export function choques(e, leido) {
  const iguales = new Map(), leidas = leido.preguntas.map((p) => p.variable), aqui = new Map(e.variables.map((v) => [v.id, v]));
  for (const v of leidas) { const que = aqui.has(v.id) && distinta(aqui.get(v.id), v); if (que) iguales.set(v.id, que); }
  const no = new Set(iguales.keys());
  for (let antes = -1; antes !== no.size;) { antes = no.size; for (const v of leidas) if (!aqui.has(v.id) && origenesDe(v).some((x) => no.has(x))) no.add(v.id); }
  return { iguales, no };
}
