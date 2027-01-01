// El formulario en el orden en que se llena, con sus secciones, sus datos de control y sus cálculos. Funciones puras.
import { enSuLugar } from "./control.js";
import { deOtraBase, esAuto, sinPreguntar, usos } from "./estandar.js";
import { bloques } from "./xlsform.js";

/** [{ c } | { v } | { s, dentro: [...] }], y n con el número de cada pregunta. @param conSitio las variables que tienen lugar en el formulario */
export function enOrden(e, conSitio) {
  const lugar = enSuLugar(e), suelta = (v) => [...lugar("antes", v.id).map((c) => ({ c })), { v }, ...lugar("tras", v.id).map((c) => ({ c }))], filas = [...lugar("inicio").map((c) => ({ c })), ...bloques(e, conSitio).flatMap((b) => (b.seccion ? [{ s: b.seccion, dentro: b.variables.flatMap(suelta) }] : b.variables.flatMap(suelta))), ...(e.secciones ?? []).filter((s) => !conSitio.some((v) => v.seccion === s.id)).map((s) => ({ s, dentro: [] })), ...lugar("final").map((c) => ({ c }))];
  const n = new Map(); for (const f of filas.flatMap((x) => x.dentro ?? [x])) if (f.v ? f.v.clase !== "calculada" && !f.v.resume && !sinPreguntar(f.v) : !["nota", "consentimiento"].includes(f.c.clase)) n.set((f.v ?? f.c).id, n.size + 1);
  return { filas, n };
}
/** El número que lleva cada pregunta en la pantalla Preguntas, para citarla igual en las demás. */
export function numerosDe(e) { const u = usos(e); return enOrden(e, e.variables.filter((v) => !deOtraBase(e, v) && !(v.clase === "codigo" && esAuto(v)) && (u.get(v.id).length || v.seccion))).n; }
