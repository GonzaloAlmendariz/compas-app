// Estudio inventado: una escuela de huertos registra quién asiste a cada sesión. La lista de personas inscritas está en otro archivo.
// Muestra cómo se relacionan dos bases con preguntas distintas por el código de la persona.
import { codigoAuto } from "../datos/fuentes.js";

const opciones = (...r) => r.map((rotulo) => ({ valor: rotulo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ /g, "_"), rotulo }));
const VARIABLES = [
  { id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "", ayuda: "", prefijo: "", cifras: 0, auto: true },
  { id: "fecha", clase: "entero", fecha: true, nombre: "Fecha de la sesión", pregunta: "¿Qué día fue la sesión?", ayuda: "", minimo: 46023, maximo: 46387 },
  { id: "tema", clase: "opciones", cruce: true, nombre: "Tema", pregunta: "¿Qué tema se trató?", ayuda: "", opciones: opciones("Siembra", "Riego", "Compost", "Cosecha") },
  { id: "codigo_persona", clase: "codigo", enlaza: true, nombre: "Código de persona", pregunta: "¿Qué código tiene la persona que asistió?", ayuda: "Está en su carné.", prefijo: "P", cifras: 3 },
  { id: "sexo", base: "personas", clase: "opciones", cruce: true, nombre: "Sexo", pregunta: "SEXO", ayuda: "", opciones: opciones("Mujer", "Hombre") },
  { id: "edad", base: "personas", clase: "entero", nombre: "Edad", pregunta: "EDAD", ayuda: "", minimo: 15, maximo: 99, unidad: "años", tramos: [15, 30, 60] },
  { id: "comunidad", base: "personas", clase: "opciones", cruce: true, nombre: "Comunidad", pregunta: "COMUNIDAD", ayuda: "", opciones: opciones("Los Molles", "Quilla", "Río Claro", "Vista Baja") },
];
const indicador = (id, nombre, tipo, x) => ({ id, nombre, origen: "Equipo técnico", meta: null, tipo, une: "todas", cond: [], base: [], num: null, den: null, ...x });
const INDICADORES = [
  indicador("i_personas", "Personas que participaron", "conteo", { meta: 40, distintos: "codigo_persona" }),
  indicador("i_asistencias", "Asistencias registradas", "conteo", {}),
  indicador("i_mujeres", "Asistencias de mujeres", "porcentaje", { meta: 60, cond: [{ id: "c1", v: "sexo", vals: ["mujer"] }] }),
  indicador("i_edad", "Edad promedio en las sesiones", "promedio", { num: "edad" }),
];

// Cada línea es una sesión: fecha, tema (s, r, c, h: siembra, riego, compost, cosecha) y el número de cada persona que asistió
const T = { s: "Siembra", r: "Riego", c: "Compost", h: "Cosecha" };
const ENVIOS = `09-05 s 2 3 4 5 6 10 11 14 16 17 20 23 25 28
09-12 r 2 3 9 10 12 15 16 19 20 23 24 27 30
09-26 c 1 4 6 10 12 13 15 16 19 21 22 23 25 27 28 29
10-10 r 3 5 6 8 10 13 15 16 24 25 27 30
10-24 c 3 5 6 8 9 12 13 14 18 23 26 27 28 29 30
11-07 h 1 5 6 8 9 10 14 16 19 22 27 30
11-21 h 2 5 11 13 15 17 18 19 20 21 22 23 24 30 31
12-05 s 2 3 4 6 7 11 13 15 16 21 26 27 31 32
12-19 s 1 3 4 5 7 12 18 19 20 26 32`.split("\n").flatMap((l) => { const [f, t, ...n] = l.split(" "); return n.map((x) => [`2026-${f}`, T[t], `P-${x.padStart(3, "0")}`]); });
// Errores de escritura: sin guion, con dos cifras cambiadas de lugar, una persona sin inscribir y una sesión sin el código
ENVIOS[8][2] = "p004"; ENVIOS[30][2] = "P-103"; ENVIOS[52][2] = "P-087"; ENVIOS[70][2] = "P-087"; ENVIOS[85][2] = "";
const PERSONAS = [["P-001", "Mujer", 28, "Vista Baja"],
  ["P-002", "Mujer", 22, "Río Claro"],
  ["P-003", "Mujer", 53, "Quilla"],
  ["P-004", "Mujer", 56, "Los Molles"],
  ["P-005", "mujeres", 51, "Vista Baja"],
  ["P-006", "Mujer", 24, "Río Claro"],
  ["P-007", "Mujer", 23, "Quilla"],
  ["P-008", "Mujer", 54, "Los Molles"],
  ["P-009", "Mujer", 71, "Vista Baja"],
  ["P-010", "Mujer", 33, "Río Claro"],
  ["P-011", "Hombre", 56, "Quilla"],
  ["P-012", "Hombre", "", "Los Molles"],
  ["P-013", "Mujer", 22, "Vista Baja"],
  ["P-014", "Hombre", 21, "Río Claro"],
  ["P-015", "Mujer", 27, "Quilla"],
  ["P-016", "Mujer", 28, "Los Molles"],
  ["P-017", "Mujer", 55, "Vista Baja"],
  ["P-018", "Mujer", 71, "Río Claro"],
  ["P-019", "Hombre", 25, "Quilla"],
  ["P-020", "Mujer", 59, "Los Molles"],
  ["P-021", "M", 25, "Vista Baja"],
  ["P-022", "Mujer", 23, "Río Claro"],
  ["P-023", "Mujer", 58, "Quilla"],
  ["P-024", "Mujer", 62, "Los Molles"],
  ["P-025", "Mujer", 68, "Vista Baja"],
  ["P-026", "Mujer", 56, "Río Claro"],
  ["P-027", "Hombre", 42, "Quilla"],
  ["P-028", "Mujer", 69, "Los Molles"],
  ["P-029", "Mujer", 68, "Vista Baja"],
  ["P-030", "Mujer", 55, "Río Claro"],
  ["P-031", "Mujer", 50, "Quilla"],
  ["P-032", "Hombre", 65, "Los Molles"]];

const igual = (l) => Object.fromEntries(l.map((v) => [v, "igual"]));
const SESIONES = { id: "sesiones", nombre: "Formulario de sesiones", archivo: "sesiones-kobo.xlsx", cargada: "2026-12-21", medicion: "registro", preguntas: igual(["fecha", "tema", "codigo_persona"]), sinOpciones: {}, columnas: { fecha: "fecha", tema: "tema", codigo_persona: "codigo_persona" },
  filas: ENVIOS.map(([fecha, tema, codigo_persona], n) => ({ codigo: codigoAuto("sesiones", n + 1), fecha, tema, codigo_persona })) };
const LISTA = { id: "personas_inscritas", nombre: "Personas inscritas", archivo: "inscripciones.xlsx", cargada: "2026-12-18", medicion: "#personas", preguntas: igual(["personas_codigo", "sexo", "edad", "comunidad"]), sinOpciones: {}, columnas: { personas_codigo: "CÓDIGO", sexo: "SEXO", edad: "EDAD", comunidad: "COMUNIDAD" },
  filas: PERSONAS.map(([personas_codigo, sexo, edad, comunidad]) => ({ personas_codigo, sexo, edad, comunidad })) };

export const ESTUDIO_ASISTENCIAS = {
  nombre: "Escuela de huertos", revisor: "", semilla: "asistencias", ejemplo: true, continuo: true, fecha: "fecha", uno: "asistencia", varios: "asistencias", indicadores: INDICADORES, secciones: [], variables: VARIABLES, reglas: [],
  bases: [{ id: "personas", nombre: "Personas", uno: "persona", varios: "personas", liga: "codigo_persona", prefijo: "P", cifras: 3, fuentes: [LISTA] }],
  fijada: null, padron: [], fuentes: [SESIONES], valores: {}, repetidos: {}, pedidos: [],
};
