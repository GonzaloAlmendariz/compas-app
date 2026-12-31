// Estudio inventado: los talleres de huertos de una municipalidad. Los registros siguen llegando durante el año, sin línea base ni cierre.
// Dos fuentes: los envíos del formulario de Kobo y la hoja que una oficina llena por su cuenta, con los errores de siempre.
import { codigoAuto } from "../datos/fuentes.js";

const opciones = (...r) => r.map((rotulo) => ({ valor: rotulo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ /g, "_"), rotulo }));
const VARIABLES = [
  { id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "", ayuda: "", prefijo: "", cifras: 0, auto: true },
  { id: "fecha", seccion: "s_taller", clase: "entero", fecha: true, nombre: "Fecha del taller", pregunta: "¿Qué día fue el taller?", ayuda: "", minimo: 46023, maximo: 46387 },
  { id: "distrito", seccion: "s_taller", clase: "opciones", cruce: true, nombre: "Distrito", pregunta: "¿En qué distrito fue?", ayuda: "", opciones: opciones("Los Molles", "Quilla", "Río Claro", "Vista Baja") },
  { id: "tema", seccion: "s_taller", clase: "opciones", cruce: true, nombre: "Tema", pregunta: "¿Qué tema se trató?", ayuda: "Si hubo varios, elige el principal.", opciones: opciones("Siembra", "Riego", "Compost", "Cosecha") },
  { id: "asistentes", seccion: "s_asistencia", clase: "entero", nombre: "Asistentes", pregunta: "¿Cuántas personas asistieron?", ayuda: "Cuenta las firmas de la lista.", minimo: 1, maximo: 60, unidad: "personas", tramos: [1] },
  { id: "mujeres", seccion: "s_asistencia", clase: "entero", nombre: "Mujeres", pregunta: "¿Cuántas eran mujeres?", ayuda: "", minimo: 0, maximo: 60, unidad: "personas", tramos: [0] },
  { id: "acta", seccion: "s_asistencia", clase: "opciones", nombre: "Lista de asistencia", pregunta: "¿Se entregó la lista de asistencia firmada?", ayuda: "", opciones: opciones("Sí", "No") },
];
const indicador = (id, nombre, tipo, x) => ({ id, nombre, origen: "Equipo técnico", meta: null, tipo, une: "todas", cond: [], base: [], num: null, den: null, ...x });
const INDICADORES = [
  indicador("i_talleres", "Talleres realizados", "conteo", { meta: 80 }),
  indicador("i_personas", "Asistencias a los talleres", "suma", { meta: 1500, num: "asistentes" }),
  indicador("i_mujeres", "Mujeres entre quienes asisten", "razon", { pct: true, meta: 50, num: "mujeres", den: "asistentes" }),
  indicador("i_acta", "Talleres con lista de asistencia firmada", "porcentaje", { meta: 95, cond: [{ id: "c1", v: "acta", vals: ["si"] }] }),
  indicador("i_promedio", "Asistentes por taller", "promedio", { num: "asistentes" }),
];

// [fecha, distrito, tema, asistentes, mujeres, lista]. L, Q, R, V: Los Molles, Quilla, Río Claro, Vista Baja. s, r, c, h: siembra, riego, compost, cosecha
const D = { L: "Los Molles", Q: "Quilla", R: "Río Claro", V: "Vista Baja" }, T = { s: "Siembra", r: "Riego", c: "Compost", h: "Cosecha" };
const ENVIOS = `07-03 L s 18 9|07-08 R s 22 12|07-10 V s 15 6|07-15 L c 20 11|07-22 R s 17 8|07-24 L s 24 13|07-30 V c 14 5
08-05 L r 21 10|08-07 R r 19 11|08-12 V r 16 7|08-14 L r 25 14|08-19 R c 18 9|08-21 V r 13 5 n|08-26 L c 22 12|08-28 R r 20 11
09-02 V c 17 8|09-04 L r 23 13|09-09 R r 21 12|09-11 L c 19 10|09-16 V r 15 7|09-18 R c 24 14|09-23 L r 20 11|09-25 V c 18 8 n|09-30 R r 22 13
10-02 L h 26 15|10-07 R h 21 12|10-09 V h 16 8|10-14 L h 24 14|10-16 R h 19 10|10-21 V h 17 9|10-23 L c 22 13|10-28 R h 25 15|10-30 V h 14 6 n
11-04 L h 23 13|11-06 R h 20 12|11-11 V c 18 9|11-13 L h 27 16|11-18 R h 22 13|11-20 V h 15 8|11-25 L s 21 12
12-02 R s 19 11|12-04 L s 24 14|12-09 V s 16 8|12-11 R s 23 13|12-16 L s 25 15|12-18 V s 17 9 n`.split(/[|\n]/).map((t) => { const [f, d, tema, a, m, n] = t.split(" "); return [`2026-${f}`, D[d], T[tema], Number(a), Number(m), n ? "No" : "Sí"]; });
// La hoja de Quilla: fechas escritas de otra forma, cantidades con palabras, un tema fuera de la lista y una celda en blanco
const HOJA = [["09/07/2026", "siembra", "16", "9", "si"], ["23/07/2026", "Siembra", "19", "10", "si"], ["06/08/2026", "riego", "21", "12", "si"], ["20/08/2026", "Riego por goteo", "18", "9", "si"], ["03/09/2026", "compost", "17 aprox.", "8", "no"], ["17/09/2026", "RIEGO", "22", "13", "si"], ["01/10/2026", "cosecha", "20", "11", "si"], ["15/10/2026", "Cosecha", "s/d", "", "no"], ["29/10/2026", "cosecha", "23", "14", "si"], ["12/11/2026", "abono", "19", "10", "si"], ["26/11/2026", "siembra", "14", "17", "si"], ["10/12/2026", "Siembra", "21", "12", ""]];

const COLUMNAS = ["fecha", "distrito", "tema", "asistentes", "mujeres", "acta"], iguales = Object.fromEntries(COLUMNAS.map((v) => [v, "igual"]));
const filaDe = (f, codigo) => ({ codigo, ...Object.fromEntries(COLUMNAS.map((v, i) => [v, f[i]])) });
const FUENTES = [
  { id: "kobo", nombre: "Formulario de Kobo", archivo: "talleres-kobo.xlsx", cargada: "2026-12-21", medicion: "registro", preguntas: { ...iguales, codigo: "igual" }, sinOpciones: {}, columnas: { codigo: "_uuid", ...Object.fromEntries(COLUMNAS.map((v) => [v, v])) }, filas: ENVIOS.map((f, n) => filaDe(f, `envio-${String(n + 1).padStart(3, "0")}`)) },
  { id: "hoja_de_quilla", nombre: "Hoja de Quilla", archivo: "talleres-quilla.xlsx", cargada: "2026-12-18", medicion: "registro", preguntas: iguales, sinOpciones: {}, fijos: { distrito: "quilla" }, columnas: { fecha: "FECHA", tema: "TEMA DEL TALLER", asistentes: "N° DE PERSONAS", mujeres: "MUJERES", acta: "LISTA" }, filas: HOJA.map(([fecha, tema, asistentes, mujeres, acta], n) => ({ codigo: codigoAuto("hoja_de_quilla", n + 1), fecha, tema, asistentes, mujeres, acta })) },
];

export const ESTUDIO_TALLERES = {
  nombre: "Talleres de huertos", revisor: "", semilla: "talleres", ejemplo: true, continuo: true, fecha: "fecha",
  uno: "taller", varios: "talleres", indicadores: INDICADORES,
  secciones: [{ id: "s_taller", nombre: "Taller", si: null }, { id: "s_asistencia", nombre: "Asistencia", si: null }], variables: VARIABLES,
  reglas: [{ id: "regla_1", tipo: "comparar", a: "mujeres", op: "<=", b: "asistentes", mensaje: "Hay más mujeres que asistentes. Revisa los dos números." }],
  fijada: null, padron: [], fuentes: FUENTES, valores: {}, repetidos: {}, pedidos: [],
};
