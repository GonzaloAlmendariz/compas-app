// Manual de aplicación: cómo se registra cada pregunta del formulario. Sale del estándar y lleva los mismos números que el cuestionario en papel. Funciones puras.
import { creditos } from "./portada.js";
import { limpio } from "../util.js";
import { cuestionario } from "./cuestionario.js";
import { completos } from "./evaluar.js";
import { esAuto, conOpciones, enFormulario, enLista, identificacion, usoDe } from "./estandar.js";
import { bloques } from "./xlsform.js";

/** Textos propios del manual. "Muestra y trabajo de campo" es el mismo del informe y del plan. */
export const TEXTOS_MANUAL = [{ id: "consentimiento", nombre: "Presentación y consentimiento" }, { id: "campo", nombre: "Muestra y trabajo de campo" }];
const GENERALES = [
  "Lee cada pregunta como está escrita. Si no se entiende, repítela antes de explicarla.",
  "Registra lo que responde la persona, sin completarlo ni interpretarlo.",
  "Si no hay respuesta, no escribas cero ni una respuesta parecida. Un dato que falta se informa como faltante.",
];
const formatoCodigo = (q) => (q.cifras ? `${q.prefijo ? `${q.prefijo}, guion y ` : ""}${q.cifras} ${q.cifras === 1 ? "cifra" : "cifras"}` : "Texto");
/** Cómo se anota la respuesta. */
export function comoSeRegistra(q, padron = 0) {
  if (q.clase === "codigo") return `${formatoCodigo(q)}.${padron ? " Se copia de la lista de casos previstos." : ""}`;
  const l = q.opciones?.map((o) => o.rotulo), solas = (q.opciones ?? []).filter((o) => o.sola).map((o) => `"${o.rotulo}"`);
  if (q.clase === "multiple") return `Todas las que correspondan: ${l.join(", ")}.${solas.length ? ` ${enLista(solas)} no se ${solas.length === 1 ? "combina" : "combinan"} con otras.` : ""}`;
  if (l) return `Una sola respuesta: ${l.join(", ")}.`;
  if (q.clase === "entero") return `${q.decimales ? "Número" : "Número entero"} ${q.regla.replace(/^De/, "de")}${q.unidad ? `, en ${q.unidad}` : ""}.`;
  return "";
}

/** Lo que comparten el manual de un estudio y el de una ficha: { estudio, tipo, apartados: [{ titulo, texto o lista }], control, secciones, comprobaciones, sinAyuda }.
    @returns null si ningún indicador está completo */
export function manualDeAplicacion(e) {
  if (!completos(e).length) return null;
  const c = cuestionario(e), orden = bloques(e, enFormulario(e).filter((v) => v.clase !== "calculada" && !v.resume && !esAuto(v))).flatMap((b) => b.variables), id = identificacion(e), n = e.padron.length, grupos = new Set(e.padron.map((x) => limpio(x.grupo)).filter(Boolean)).size;
  const deRepetidas = (q) => (q.repite ?? []).map((r) => `Por cada ${r.uno} se registra: ${r.columnas.map((x) => x.texto).join(" ")}`);
  const secciones = c.bloques.filter((b) => b.preguntas.length).map((b) => ({ nombre: b.seccion || (b.preguntas.every((q) => q.clase === "codigo") ? "Identificación" : ""), cuando: b.cuando, preguntas: b.preguntas.map((q) => { const v = orden[q.n - 1]; return { n: q.n, texto: q.texto, cuando: q.cuando, ayuda: q.ayuda, registro: [comoSeRegistra(q, n), ...deRepetidas(q)].filter(Boolean).join(" "), uso: v === id ? "Identificación" : usoDe(e, v) }; }) }));
  const t = e.informe?.textos ?? {}, preguntas = secciones.flatMap((s) => s.preguntas), hayCondicion = secciones.some((s) => s.cuando || s.preguntas.some((q) => q.cuando));
  return {
    estudio: e.nombre, autor: creditos(e).join(". "), tipo: "Manual de aplicación", ejemplo: Boolean(e.ejemplo), aspecto: e.informe?.aspecto ?? {}, apartados: [{ titulo: TEXTOS_MANUAL[0].nombre, texto: limpioLargo(t.consentimiento) }, { titulo: "Identificación del caso", lista: [`Cada ${e.uno} se identifica con su código: ${formatoCodigo(id)}.`, ...(n ? [`La lista de casos previstos tiene ${n} ${n === 1 ? e.uno : e.varios}${grupos > 1 ? ` en ${grupos} grupos` : ""}. Un código que no está en ella queda por revisar.`] : []), "Un código mal escrito separa los datos de un mismo caso. Compruébalo antes de terminar."] }, { titulo: "Indicaciones generales", lista: [...GENERALES, ...(hayCondicion ? ["Algunas preguntas solo se hacen según una respuesta anterior. En el teléfono aparecen solas. En papel, sigue la indicación de cada una."] : [])] }, { titulo: TEXTOS_MANUAL[1].nombre, texto: limpioLargo(t.campo) }],
    control: [...c.inicio.map((x) => [x, "Al inicio"]), ...c.final.map((x) => [x, "Al final"])].map(([x, momento]) => ({ texto: x.texto, momento, ayuda: x.ayuda })), secciones, comprobaciones: c.comprobaciones,
    sinAyuda: preguntas.filter((q) => !q.ayuda && q.uso !== "Identificación").map((q) => q.n),
  };
}
const limpioLargo = (x) => String(x ?? "").trim();
