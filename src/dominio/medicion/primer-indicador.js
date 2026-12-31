// Del borrador de la guía "Estudio nuevo" a un estudio con su primer indicador, su pregunta y la fecha de cada registro. Funciones puras.
import { CONTINUO, conIndicador, enFormulario } from "./estandar.js";
import { columnaPara, condicionNueva, indicadorNuevo } from "./editar.js";
import { aSerie } from "./fechas.js";
import { calcular } from "./indicador.js";
import { ordenar } from "./ordenar.js";
import { clave, limpio } from "../util.js";

/** Las cuentas con que se puede empezar. Las demás están en Indicadores. */
export const CUENTAS = [
  { id: "conteo", nombre: "Cantidad", de: (varios) => `El número de ${varios}` },
  { id: "porcentaje", nombre: "Porcentaje", de: () => "Qué parte cumple una condición" },
  { id: "suma", nombre: "Suma", de: () => "El total de un número que se pregunta" },
  { id: "promedio", nombre: "Promedio", de: () => "El valor medio de un número que se pregunta" },
];
export const borradorNuevo = () => ({ estudio: "", uno: "", varios: null, cuenta: "conteo", nombre: "", pregunta: "", opciones: [{ rotulo: "Sí", suma: true }, { rotulo: "No", suma: false }], unidad: null, minimo: 0, maximo: 100, meta: null });

const deUna = (p) => (/ón$/i.test(p) ? p.replace(/ón$/i, "ones") : /z$/i.test(p) ? p.replace(/z$/i, "ces") : /[aeiouáéó]$/i.test(p) ? `${p}s` : /s$/i.test(p) ? p : `${p}es`);
/** Plural que se propone y se puede corregir. Lo que sigue a "de" no cambia: "visita de campo" pasa a "visitas de campo". */
export function plural(uno) { const l = limpio(uno).split(" "), k = l.findIndex((p) => /^(de|del|a|al|en|con|por|para|sin)$/i.test(p)); return limpio(uno) ? l.map((p, j) => (k < 0 || j < k ? deUna(p) : p)).join(" ") : ""; }
export const variosDe = (b) => limpio(b.varios ?? plural(b.uno));

const mayuscula = (t) => t.replace(/^./, (x) => x.toUpperCase()), VACIAS = new Set("a al con cual cuales cuando cuanta cuantas cuanto cuantos de del donde e el en es esta este fue fueron ha han hay la las le les lo los o para por que quien se si su sus un una uno y".split(" "));
/** Nombre corto de una variable: hasta tres palabras de su pregunta. */
export const nombreDesdePregunta = (t) => mayuscula(limpio(t).replace(/[¿?¡!.,;:()"]/g, " ").split(/\s+/).filter((p) => p && !VACIAS.has(clave(p))).slice(0, 3).join(" "));
/** La unidad que se propone: lo que sigue a "cuántas" en la pregunta. "¿Cuántos kilos cosechó?" da "kilos". */
export const unidadDicha = (t) => (/^[¿\s]*cu[aá]nt[oa]s\s+([\p{L}]+)/iu.exec(limpio(t))?.[1] ?? "").toLowerCase();
export const unidadDe = (b) => limpio(b.unidad ?? unidadDicha(b.pregunta));
/** Nombre del indicador si la persona no escribe otro. */
export function nombrePropuesto(b) {
  const v = variosDe(b) || "registros", cantidad = unidadDe(b) || "la cantidad";
  return b.cuenta === "conteo" ? `Número de ${v}` : b.cuenta === "porcentaje" ? `Porcentaje de ${v} que cumplen` : b.cuenta === "suma" ? `Total de ${cantidad}` : `Promedio de ${cantidad} por ${limpio(b.uno) || "registro"}`;
}

/** Lo primero que falta para crear el estudio, o "". */
export function faltaEnBorrador(b) {
  if (!limpio(b.uno)) return "Falta decir qué se registra";
  if (!variosDe(b)) return "Falta el plural de lo que se registra";
  if (b.cuenta === "conteo") return "";
  if (!limpio(b.pregunta)) return "Falta la pregunta";
  if (b.cuenta === "porcentaje") {
    const l = b.opciones.filter((o) => limpio(o.rotulo));
    return l.length < 2 ? "Faltan dos respuestas o más" : new Set(l.map((o) => clave(o.rotulo))).size < l.length ? "Hay dos respuestas iguales" : !l.some((o) => o.suma) ? "Falta marcar qué respuesta cumple" : "";
  }
  const entero = (x) => Number.isInteger(x) && x >= 0;
  return !entero(b.minimo) || !entero(b.maximo) || b.minimo >= b.maximo ? "El mínimo debe ser un entero menor que el máximo" : "";
}

/** @param base un estudio recién creado, con su código. hoy: "AAAA-MM-DD" @returns el estudio completo, o null si falta algo */
export function conPrimerIndicador(base, b, hoy) {
  if (faltaEnBorrador(b)) return null;
  const anio = Number(hoy.slice(0, 4)), fecha = { id: "fecha", clase: "entero", fecha: true, nombre: "Fecha", pregunta: "Fecha", ayuda: "", minimo: aSerie(`${anio - 5}-01-01`), maximo: aSerie(`${anio + 1}-12-31`) };
  const e = { ...base, nombre: limpio(b.estudio) || base.nombre, uno: limpio(b.uno), varios: variosDe(b), fecha: "fecha", variables: [base.variables.find((v) => v.clase === "codigo"), fecha], indicadores: [] };
  const i = { ...indicadorNuevo(e), nombre: limpio(b.nombre) || nombrePropuesto(b), tipo: b.cuenta, meta: b.meta };
  if (b.cuenta === "conteo") return { ...e, indicadores: [i] };
  const nombre = nombreDesdePregunta(b.pregunta), comun = { id: columnaPara(e, nombre || "respuesta"), nombre, pregunta: limpio(b.pregunta), ayuda: "" };
  if (b.cuenta !== "porcentaje") { const v = { ...comun, clase: "entero", minimo: b.minimo, maximo: b.maximo, unidad: unidadDe(b), tramos: [b.minimo] }; return { ...e, variables: [...e.variables, v], indicadores: [{ ...i, num: v.id }] }; }
  const l = b.opciones.filter((o) => limpio(o.rotulo)), v = { ...comun, clase: "opciones", opciones: [] };
  for (const o of l) v.opciones.push({ valor: columnaPara({ variables: v.opciones.map((x) => ({ id: x.valor })), indicadores: [] }, o.rotulo), rotulo: limpio(o.rotulo) });
  return { ...e, variables: [...e.variables, v], indicadores: [{ ...i, cond: [{ ...condicionNueva(v), vals: v.opciones.filter((_, k) => l[k].suma).map((o) => o.valor) }] }] };
}

/** La cifra con registros de prueba, con el mismo cálculo que tendrán los verdaderos. filas: [{ variable: valor }] */
export function cifraDePrueba(e, filas, hoy) {
  const ids = enFormulario(e).filter((v) => v.clase !== "calculada").map((v) => v.id), iguales = Object.fromEntries(ids.map((id) => [id, "igual"]));
  const con = { ...e, fuentes: [{ id: "prueba", nombre: "Prueba", archivo: "", cargada: hoy, medicion: CONTINUO, preguntas: iguales, sinOpciones: {}, columnas: Object.fromEntries(ids.map((id) => [id, id])), filas: filas.map((f, k) => ({ ...Object.fromEntries(ids.map((id) => [id, f[id] ?? ""])), codigo: `prueba-${k + 1}` })) }] };
  const w = conIndicador(con, con.indicadores[0].id); return { vista: w, cuenta: calcular(w, ordenar(con), CONTINUO) };
}
