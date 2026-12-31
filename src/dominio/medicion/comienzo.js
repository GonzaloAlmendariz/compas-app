// Del borrador de la guía "Estudio nuevo" a un estudio: primero las preguntas y después, si se quiere, los indicadores que salen de ellas. Funciones puras.
//
// borrador = { estudio, uno, varios: null | texto, preguntas: [{ id, texto, tipo, opciones: [texto], unidad: null | texto, minimo, maximo }],
//   indicadores: [{ id, tipo: "porcentaje" | "promedio" | "suma" | "conteo", de: id de pregunta, con: [id de otras escalas], valen: [posición de las respuestas que cuentan], nombre, meta }] }
import { CONTINUO, conIndicador, enFormulario, enLista, sinUsar } from "./estandar.js";
import { columnaPara, condicionNueva, indicadorNuevo } from "./editar.js";
import { aSerie } from "./fechas.js";
import { calcular } from "./indicador.js";
import { ordenar } from "./ordenar.js";
import { tabular } from "./tabulados.js";
import { clave, limpio } from "../util.js";

export const TIPOS = [{ id: "sino", nombre: "Sí o no" }, { id: "una", nombre: "Una respuesta" }, { id: "varias", nombre: "Varias respuestas" }, { id: "escala", nombre: "Escala" }, { id: "numero", nombre: "Número" }, { id: "texto", nombre: "Texto libre" }];
export const CUENTAS = [{ id: "porcentaje", nombre: "Porcentaje" }, { id: "promedio", nombre: "Promedio" }, { id: "suma", nombre: "Suma" }, { id: "conteo", nombre: "Número de registros" }];
const DE_INICIO = { sino: ["Sí", "No"], una: ["", ""], varias: ["", ""], escala: ["Muy malo", "Malo", "Regular", "Bueno", "Muy bueno"] };

const siguiente = (l) => Math.max(0, ...l.map((x) => x.id)) + 1, con = (l, id, c) => l.map((x) => (x.id === id ? { ...x, ...c } : x));
export const preguntaNueva = (preguntas = [], tipo = "una") => ({ id: siguiente(preguntas), texto: "", tipo, opciones: DE_INICIO[tipo] ?? [], unidad: null, minimo: 0, maximo: 100 });
export const borradorNuevo = () => ({ estudio: "", uno: "", varios: null, preguntas: [preguntaNueva()], indicadores: [] });

const deUna = (p) => (/ón$/i.test(p) ? p.replace(/ón$/i, "ones") : /z$/i.test(p) ? p.replace(/z$/i, "ces") : /[aeiouáéó]$/i.test(p) ? `${p}s` : /s$/i.test(p) ? p : `${p}es`);
/** Plural que se propone y se puede corregir. Lo que sigue a "de" no cambia: "visita de campo" pasa a "visitas de campo". */
export function plural(uno) { const l = limpio(uno).split(" "), k = l.findIndex((p) => /^(de|del|a|al|en|con|por|para|sin)$/i.test(p)); return limpio(uno) ? l.map((p, j) => (k < 0 || j < k ? deUna(p) : p)).join(" ") : ""; }
/** Lo que ocupa una fila. Mientras no se diga, un registro. */
export const unoDe = (b) => limpio(b.uno) || "registro";
export const variosDe = (b) => (limpio(b.uno) ? limpio(b.varios ?? "") || plural(b.uno) : "registros");

const mayuscula = (t) => t.replace(/^./, (x) => x.toUpperCase()), VACIAS = new Set("a al califica calificaria como con cual cuales cuando cuanta cuantas cuanto cuantos de del donde e el en es esta este fue fueron ha han hay la las le les lo los me o para por que quien recibe recibio se si su sus tan te tu un una uno usted y".split(" "));
/** Nombre corto de una variable: de la primera a la tercera palabra de su pregunta que dice algo, con las que van entre ellas. */
export function nombreDesdePregunta(t) { const l = limpio(limpio(t).replace(/[¿?¡!.,;:()"]/g, " ")).split(" "), dicen = l.flatMap((p, k) => (p && !VACIAS.has(clave(p)) ? [k] : [])).slice(0, 3); return dicen.length ? mayuscula(l.slice(dicen[0], dicen.at(-1) + 1).join(" ")) : ""; }
/** La unidad que se propone: lo que sigue a "cuántas" en la pregunta. "¿Cuántos kilos cosechó?" da "kilos". */
export const unidadDicha = (t) => (/^[¿\s]*cu[aá]nt[oa]s\s+([\p{L}]+)/iu.exec(limpio(t))?.[1] ?? "").toLowerCase();
const unidadDe = (p) => limpio(p.unidad ?? unidadDicha(p.texto)), conRespuestas = (p) => Boolean(DE_INICIO[p.tipo]), escritas = (p) => p.opciones.filter(limpio);

// ---------- Cambios del borrador ----------
export const cambiarPregunta = (b, id, c) => ({ ...b, preguntas: con(b.preguntas, id, c) });
/** Una escala nueva repite las respuestas de la anterior, así se pueden promediar juntas. Lo escrito se conserva al pasar entre tipos con respuestas. */
export function cambiarTipo(b, id, tipo) {
  const p = b.preguntas.find((x) => x.id === id), otra = b.preguntas.findLast((x) => x.id !== id && x.tipo === "escala"), propias = JSON.stringify(p.opciones) !== JSON.stringify(DE_INICIO[p.tipo]) && escritas(p).length > 0;
  const opciones = tipo === "sino" ? DE_INICIO.sino : tipo === "escala" && otra && !propias ? otra.opciones : !DE_INICIO[tipo] ? p.opciones : propias && p.tipo !== "sino" ? p.opciones : DE_INICIO[tipo];
  return sinSueltos({ ...b, preguntas: con(b.preguntas, id, { tipo, opciones }) }, id);
}
export function agregarPregunta(b, tras) { const k = b.preguntas.findIndex((p) => p.id === tras) + 1 || b.preguntas.length, nueva = preguntaNueva(b.preguntas); return { b: { ...b, preguntas: b.preguntas.toSpliced(k, 0, nueva) }, id: nueva.id }; }
export const quitarPregunta = (b, id) => sinSueltos({ ...b, preguntas: b.preguntas.filter((p) => p.id !== id) }, id);
export const quitarOpcion = (b, id, k) => { const p = b.preguntas.find((x) => x.id === id); return { ...b, preguntas: con(b.preguntas, id, { opciones: p.opciones.toSpliced(k, 1) }), indicadores: b.indicadores.map((i) => (i.de === id ? { ...i, valen: i.valen.filter((x) => x !== k).map((x) => (x > k ? x - 1 : x)) } : i)) }; };
/** Un indicador no se queda con una pregunta que ya no está o que cambió de tipo. */
const sinSueltos = (b, id) => ({ ...b, indicadores: b.indicadores.filter((i) => i.de !== id).map((i) => (i.con.includes(id) ? { ...i, con: i.con.filter((x) => x !== id) } : i)) });

// ---------- Indicadores que se pueden calcular ----------
const SIRVEN = { porcentaje: ["sino", "una", "varias", "escala"], promedio: ["escala", "numero"], suma: ["numero"], conteo: [] };
export const sirvenPara = (b, tipo) => b.preguntas.filter((p) => limpio(p.texto) && SIRVEN[tipo].includes(p.tipo));
/** Las otras escalas con la misma cantidad de respuestas: solo esas se promedian juntas. */
export const juntoCon = (b, i) => { const p = b.preguntas.find((x) => x.id === i.de); return i.tipo !== "promedio" || p?.tipo !== "escala" ? [] : sirvenPara(b, "promedio").filter((x) => x !== p && x.tipo === "escala" && escritas(x).length === escritas(p).length); };
/** Las respuestas que se proponen contar: "Sí", o las dos últimas de una escala de cuatro o más. En lo demás decide la persona. */
const proponerValen = (p) => (p?.tipo === "sino" ? [0] : p?.tipo === "escala" ? (p.opciones.length > 3 ? [p.opciones.length - 2, p.opciones.length - 1] : [p.opciones.length - 1]) : []);
/** Un indicador con ese cálculo y esa pregunta. Sin pregunta, la primera que sirve. */
export function indicadorDe(b, tipo, de) { const p = b.preguntas.find((x) => x.id === de && SIRVEN[tipo].includes(x.tipo)) ?? sirvenPara(b, tipo)[0], i = { tipo, de: tipo === "conteo" ? null : p?.id ?? null, con: [], valen: tipo === "porcentaje" ? proponerValen(p) : [], nombre: "", meta: null }; return { ...i, con: juntoCon(b, i).map((x) => x.id) }; }
/** El siguiente que se propone: las escalas juntas, después una pregunta que ningún indicador use, y al final el número de registros. */
export function agregarIndicador(b) {
  const usa = new Set(b.indicadores.flatMap((i) => [i.de, ...i.con])), libre = b.preguntas.filter((p) => limpio(p.texto) && !usa.has(p.id) && p.tipo !== "texto"), p = libre.find((x) => x.tipo === "escala") ?? libre[0];
  return { ...b, indicadores: [...b.indicadores, { id: siguiente(b.indicadores), ...indicadorDe(b, !p ? "conteo" : conRespuestas(p) && p.tipo !== "escala" ? "porcentaje" : "promedio", p?.id) }] };
}
export const cambiarIndicador = (b, id, c) => ({ ...b, indicadores: con(b.indicadores, id, c) });
/** Nombre del indicador si la persona no escribe otro. */
export function nombrePropuesto(b, i) {
  const v = variosDe(b), p = b.preguntas.find((x) => x.id === i.de), de = p ? nombreDesdePregunta(p.texto) : "";
  if (i.tipo === "conteo" || !p) return `Número de ${v}`;
  if (i.tipo === "porcentaje") return `${de}: porcentaje de ${v} con ${enLista(i.valen.map((k) => `"${limpio(p.opciones[k])}"`), "o") || "la respuesta"}`;
  return `${de}${i.con.length ? ` y ${i.con.length} más` : ""}: ${i.tipo === "suma" ? "total" : "promedio"}`;
}

// ---------- Del borrador al estudio ----------
/** Lo primero que falta para crear el estudio, o "". */
export function faltaEnBorrador(b) {
  if (!b.preguntas.length && !b.indicadores.length) return "Falta una pregunta";
  for (const [k, p] of b.preguntas.entries()) {
    const n = `la pregunta ${k + 1}`, l = escritas(p), entero = (x) => Number.isInteger(x) && x >= 0;
    if (!limpio(p.texto)) return `Falta el texto de ${n}`;
    if (conRespuestas(p) && l.length < 2) return `Faltan respuestas en ${n}`;
    if (conRespuestas(p) && new Set(l.map(clave)).size < l.length) return `Hay dos respuestas iguales en ${n}`;
    if (p.tipo === "numero" && (!entero(p.minimo) || !entero(p.maximo) || p.minimo >= p.maximo)) return `En ${n}, el mínimo debe ser un entero menor que el máximo`;
  }
  for (const i of b.indicadores) {
    const p = b.preguntas.find((x) => x.id === i.de);
    if (i.tipo !== "conteo" && !p) return "Falta la pregunta de un indicador";
    if (i.tipo === "porcentaje" && !i.valen.some((k) => limpio(p.opciones[k]))) return `Falta marcar qué respuesta cuenta en "${nombreDesdePregunta(p.texto) || limpio(p.texto)}"`;
  }
  return "";
}

/** @param base un estudio recién creado, con su código. hoy: "AAAA-MM-DD" @returns el estudio completo, o null si falta algo */
export function estudioDesde(base, b, hoy) {
  if (faltaEnBorrador(b)) return null;
  const anio = Number(hoy.slice(0, 4)), fecha = { id: "fecha", clase: "entero", fecha: true, nombre: "Fecha", pregunta: "Fecha", ayuda: "", minimo: aSerie(`${anio - 5}-01-01`), maximo: aSerie(`${anio + 1}-12-31`) };
  const e = { ...base, nombre: limpio(b.estudio) || base.nombre, uno: unoDe(b), varios: variosDe(b), fecha: "fecha", variables: [base.variables.find((v) => v.clase === "codigo"), fecha], indicadores: [] }, cual = {}, control = [];
  const libre = (nombre) => columnaPara({ variables: [...e.variables, ...control], indicadores: e.indicadores }, nombre);
  for (const p of b.preguntas) {
    const nombre = nombreDesdePregunta(p.texto), comun = { id: libre(nombre || "respuesta"), nombre, pregunta: limpio(p.texto), ayuda: "" };
    if (p.tipo === "texto") { control.push({ id: comun.id, clase: "texto", pregunta: comun.pregunta, ayuda: "", al: "tras", de: e.variables.at(-1).id, obligatorio: false }); continue; }
    const v = p.tipo === "numero" ? { ...comun, clase: "entero", minimo: p.minimo, maximo: p.maximo, unidad: unidadDe(p), tramos: [p.minimo] } : { ...comun, clase: p.tipo === "varias" ? "multiple" : "opciones", opciones: [] };
    if (v.opciones) for (const t of escritas(p)) v.opciones.push({ valor: columnaPara({ variables: v.opciones.map((x) => ({ id: x.valor })), indicadores: [] }, t), rotulo: limpio(t), ...(p.tipo === "escala" && { puntos: v.opciones.length + 1 }) });
    cual[p.id] = v; e.variables.push(v);
  }
  if (control.length) e.control = control;
  for (const x of b.indicadores) {
    const p = b.preguntas.find((y) => y.id === x.de), v = cual[x.de], i = { ...indicadorNuevo(e), nombre: limpio(x.nombre) || nombrePropuesto(b, x), tipo: x.tipo, meta: x.meta };
    if (x.tipo === "porcentaje") i.cond = [{ ...condicionNueva(v), vals: v.opciones.filter((o) => x.valen.some((k) => clave(p.opciones[k]) === clave(o.rotulo))).map((o) => o.valor) }];
    if (x.tipo === "suma" || (x.tipo === "promedio" && p.tipo === "numero")) i.num = v.id;
    if (x.tipo === "promedio" && p.tipo === "escala") { // los puntos de cada respuesta se promedian dentro de cada registro
      const puntaje = { id: libre(`Puntaje ${v.nombre}`), clase: "calculada", nombre: `Puntaje de ${(v.nombre || "la escala").toLowerCase()}${x.con.length ? ` y ${x.con.length} más` : ""}`, pregunta: "", ayuda: "", op: "total", suman: [v.id, ...x.con.map((id) => cual[id].id)], media: true, unidad: "puntos" };
      e.variables.push(puntaje); i.num = puntaje.id;
    }
    e.indicadores.push(i);
  }
  const sueltas = new Set(sinUsar(e).map((v) => v.id)); return { ...e, variables: e.variables.map((v) => (sueltas.has(v.id) ? { ...v, conserva: true } : v)) };
}

/** Los resultados con registros de prueba, con el mismo cálculo que tendrán los verdaderos: la cifra de cada indicador y cómo se reparten las respuestas de las demás preguntas. filas: [{ variable: valor }] */
export function resultadosDePrueba(e, filas, hoy) {
  const ids = enFormulario(e).filter((v) => v.clase !== "calculada").map((v) => v.id), iguales = Object.fromEntries(ids.map((id) => [id, "igual"]));
  const x = { ...e, fuentes: [{ id: "prueba", nombre: "Prueba", archivo: "", cargada: hoy, medicion: CONTINUO, preguntas: iguales, sinOpciones: {}, columnas: Object.fromEntries(ids.map((id) => [id, id])), filas: filas.map((f, k) => ({ ...Object.fromEntries(ids.map((id) => [id, f[id] ?? ""])), codigo: `prueba-${k + 1}` })) }] }, orden = ordenar(x), sueltas = new Set(e.variables.filter((v) => v.conserva).map((v) => v.id));
  return { indicadores: e.indicadores.map((i) => { const vista = conIndicador(x, i.id); return { vista, cuenta: calcular(vista, orden, CONTINUO) }; }), preguntas: tabular(conIndicador(x), orden, CONTINUO)?.preguntas.filter((q) => sueltas.has(q.id)) ?? [] };
}
