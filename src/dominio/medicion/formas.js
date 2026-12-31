// Cómo se presenta una pregunta en el formulario y si se debe contestar. No cambia el dato que resulta. Funciones puras.
//
// variable.obligatoria: true si el formulario no deja seguir sin contestarla
// variable.forma: sin ella, la de siempre. Las que Kobo muestra igual en el teléfono y en la versión web
import { codigosSinDato, esFecha } from "./estandar.js";

const DE_OPCIONES = [{ id: "", nombre: "Lista" }, { id: "fila", nombre: "En una fila", detalle: "Para escalas cortas" }, { id: "columnas", nombre: "En columnas" }, { id: "menu", nombre: "Menú desplegable" }];
const DE_NUMERO = [{ id: "", nombre: "Se escribe" }, { id: "barra", nombre: "Barra" }, { id: "estrellas", nombre: "Estrellas" }];
/** Las formas de una pregunta, cada una con el motivo si no se puede usar. Vacío si solo tiene una. */
export function formasDe(v) {
  if (v.clase === "opciones") return DE_OPCIONES.map((f) => ({ ...f, motivo: f.id === "fila" && v.opciones.length > 7 ? "Caben hasta siete opciones" : "" }));
  if (v.clase === "multiple") return DE_OPCIONES.filter((f) => f.id !== "fila").map((f) => ({ ...f, motivo: "" }));
  if (v.clase !== "entero" || esFecha(v) || v.resume) return [];
  const comun = v.decimales ? "Solo con números enteros" : codigosSinDato(v).length ? "No admite un código de \"no sabe\"" : !(v.maximo > v.minimo) ? "Falta el mínimo o el máximo" : "";
  return DE_NUMERO.map((f) => ({ ...f, motivo: !f.id ? "" : comun || (f.id === "barra" ? (v.maximo - v.minimo > 100 ? "Caben hasta 100 valores" : "") : v.minimo !== 1 || v.maximo > 10 ? "Van de 1 a 10 como máximo" : "") }));
}
/** La forma con que se muestra. Una que ya no se puede usar vuelve a la de siempre. */
export const formaDe = (v) => { const f = v.forma && formasDe(v).find((x) => x.id === v.forma); return f && !f.motivo ? f.id : ""; };
const APARIENCIA = { menu: "minimal", fila: "likert", columnas: "columns", estrellas: "rating" };
/** Lo que pide el XLSForm: { tipo, apariencia, parametros } */
export function formaX(v) { const f = formaDe(v), rango = f === "barra" || f === "estrellas"; return { apariencia: APARIENCIA[f] ?? "", ...(rango && { tipo: "range", parametros: `start=${v.minimo} end=${v.maximo} step=1` }) }; }
/** La forma que dice un XLSForm. */
export function leerForma(tipo, apariencia = "", v) {
  const a = apariencia.trim().toLowerCase().split(/\s+/), f = tipo === "range" ? (a.includes("rating") ? "estrellas" : "barra") : a.includes("likert") ? "fila" : a.includes("minimal") && !a.includes("autocomplete") ? "menu" : a.some((x) => /^(columns|horizontal)/.test(x)) ? "columnas" : "";
  return f && formaDe({ ...v, forma: f }) ? { forma: f } : {};
}
