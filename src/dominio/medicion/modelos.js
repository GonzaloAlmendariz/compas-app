// Indicadores modelo: una forma de cálculo de uso común, con sus variables y sus preguntas ya escritas. Se añaden al estudio y se editan como cualquier otro.
// Los textos son propios. No reproducen la definición de ninguna institución: quien los usa ajusta la pregunta y la meta a su estudio.
import { idDesde } from "../util.js";
import { variableDe } from "./estandar.js";
import { columnaLibre, condicionNueva } from "./editar.js";

const SN = ["Sí", "No"], opcion = (rotulos) => { const u = []; return rotulos.map((rotulo) => { const valor = idDesde(rotulo, u); u.push(valor); return { valor, rotulo }; }); };
const una = (id, nombre, pregunta, rotulos = SN, ayuda = "") => ({ id, clase: "opciones", nombre, pregunta, ayuda, opciones: opcion(rotulos) });
const numero = (id, nombre, pregunta, minimo, maximo, unidad, ayuda = "") => ({ id, clase: "entero", nombre, pregunta, ayuda, minimo, maximo, unidad, tramos: [minimo] });
const divide = (id, nombre, a, b, unidad) => ({ id, clase: "calculada", nombre, pregunta: "", ayuda: "", a, op: "div", b, unidad });
const PRACTICAS = [["compost", "Compost", "¿Prepara compost o abono orgánico?"], ["rotacion", "Rotación de cultivos", "¿Rota sus cultivos de una campaña a otra?"], ["cobertura", "Cobertura del suelo", "¿Cubre el suelo con rastrojo o plantas?"], ["riego_eficiente", "Riego por goteo o aspersión", "¿Riega por goteo o por aspersión?"], ["registro_gastos", "Registro de gastos", "¿Anota los gastos de su producción?"]];

/** nombre y detalle se muestran al elegir. hacer(registros en plural, con mayúscula) → { indicador: { nombre, tipo, ... }, variables }. Una condición es [variable, respuestas] o [variable, signo, número]. */
export const MODELOS = [
  { id: "condicion", nombre: "Cumple una condición", detalle: "Personas satisfechas con un servicio", hacer: (V) => ({ indicador: { nombre: `${V} donde el servicio satisface`, tipo: "porcentaje", cond: [["satisfaccion", ["Muy satisfecho", "Satisfecho"]]] },
    variables: [una("satisfaccion", "Satisfacción", "¿Qué tan satisfecho está con el servicio?", ["Muy satisfecho", "Satisfecho", "Ni satisfecho ni insatisfecho", "Insatisfecho", "Muy insatisfecho"])] }) },
  { id: "varias", nombre: "Cumple varias a la vez", detalle: "Agua de fuente mejorada y a 30 minutos o menos", hacer: (V) => ({ indicador: { nombre: `${V} con agua mejorada a 30 minutos o menos`, tipo: "porcentaje", cond: [["fuente_agua", ["Red pública", "Pozo protegido", "Manantial protegido"]], ["minutos_agua", "<=", 30]] },
    variables: [una("fuente_agua", "Fuente de agua", "¿De dónde viene el agua que beben?", ["Red pública", "Pozo protegido", "Manantial protegido", "Pozo sin protección", "Río, acequia o laguna", "Camión cisterna"]), numero("minutos_agua", "Minutos para traer agua", "¿Cuántos minutos toma ir, recoger el agua y volver?", 0, 600, "minutos", "Escribe 0 si el agua llega a la vivienda.")] }) },
  { id: "minimo", nombre: "Al menos un número de condiciones", detalle: "Productores que aplican 3 de 5 prácticas", hacer: (V) => ({ indicador: { nombre: `${V} que aplican tres prácticas o más`, tipo: "porcentaje", une: "minimo", cuantas: 3, cond: PRACTICAS.map(([id]) => [id, ["Sí"]]) }, variables: PRACTICAS.map(([id, n, p]) => una(id, n, p)) }) },
  { id: "entre", nombre: "Solo entre algunos registros", detalle: "Asistencia escolar, entre hogares con niños", hacer: (V) => ({ indicador: { nombre: `${V} donde todos los niños asisten a la escuela`, tipo: "porcentaje", cond: [["asisten", ["Todos"]]], base: [["ninos", ">=", 1]] },
    variables: [numero("ninos", "Niños de 6 a 16 años", "¿Cuántos niños y adolescentes de 6 a 16 años viven en el hogar?", 0, 15, "niños"), { ...una("asisten", "Asistencia a la escuela", "¿Cuántos de ellos asisten a la escuela este año?", ["Todos", "Algunos", "Ninguno"]), si: ["ninos", ">=", 1] }] }) },
  { id: "promedio", nombre: "Promedio", detalle: "Ingreso de las personas que trabajan", hacer: () => ({ indicador: { nombre: "Ingreso mensual de quienes trabajan", tipo: "promedio", num: "ingreso" },
    variables: [una("trabaja", "Trabajo", "¿Trabajó la semana pasada, al menos una hora, a cambio de un ingreso?"), { ...numero("ingreso", "Ingreso mensual", "¿Cuánto ganó el mes pasado por su trabajo?", 0, 50000, "soles", "Suma todos sus trabajos."), si: ["trabaja", ["Sí"]] }] }) },
  { id: "persona", nombre: "Una cantidad entre otra, en cada registro", detalle: "Hogares con 3 personas o más por dormitorio", hacer: (V) => ({ indicador: { nombre: `${V} con 3 personas o más por dormitorio`, tipo: "porcentaje", sentido: "baja", cond: [["personas_dormitorio", ">=", 3]] },
    variables: [numero("personas", "Personas en el hogar", "¿Cuántas personas viven en el hogar?", 1, 25, "personas"), numero("dormitorios", "Dormitorios", "¿Cuántos ambientes usan solo para dormir?", 1, 15, "dormitorios"), divide("personas_dormitorio", "Personas por dormitorio", "personas", "dormitorios", "personas")] }) },
  { id: "razon", nombre: "Un total entre otro total", detalle: "Rendimiento: kilos cosechados por hectárea", hacer: () => ({ indicador: { nombre: "Rendimiento por hectárea", tipo: "razon", num: "cosecha", den: "hectareas" },
    variables: [numero("cosecha", "Cosecha", "¿Cuántos kilos cosechó en la última campaña?", 0, 200000, "kilos"), { ...numero("hectareas", "Superficie sembrada", "¿Cuántas hectáreas sembró en esa campaña?", 0, 500, "hectáreas"), decimales: true }] }) },
];

/** Añade un modelo. Si el estudio ya tiene una variable igual, se usa esa. { cambio: { variables, indicadores }, id, nuevas } */
export function conModelo(e, modelo) {
  const m = MODELOS.find((x) => x.id === modelo).hacer(e.varios.replace(/^./, (x) => x.toUpperCase()) || "Registros"), usados = [...e.variables, ...e.indicadores, ...(e.control ?? [])].map((x) => x.id), cual = {}, nuevas = [];
  const rotulos = (v) => v.opciones?.map((o) => o.rotulo).join("|");
  for (const v of m.variables) {
    const ya = variableDe(e, v.id);
    if (ya && ya.clase === v.clase && rotulos(ya) === rotulos(v) && ya.pregunta === v.pregunta && v.clase !== "calculada") { cual[v.id] = ya; continue; }
    const id = usados.includes(v.id) ? idDesde(v.id, usados) : v.id; usados.push(id);
    cual[v.id] = { ...v, id, ...(v.clase === "calculada" && { a: cual[v.a].id, b: cual[v.b].id }) };
    if (v.si) { const { id: _, ...c } = condicion(cual, v.si); cual[v.id].si = c; }
    nuevas.push(cual[v.id]);
  }
  const i = m.indicador, id = columnaLibre(usados), de = (x) => (x ? cual[x].id : null);
  return { id, nuevas: nuevas.length, cambio: { variables: [...e.variables, ...nuevas], indicadores: [...e.indicadores, { origen: "Equipo técnico", meta: null, une: "todas", ...i, id, cond: (i.cond ?? []).map((c) => condicion(cual, c)), base: (i.base ?? []).map((c) => condicion(cual, c)), num: de(i.num), den: de(i.den) }] } };
}
function condicion(cual, [id, x, n]) {
  const v = cual[id], c = condicionNueva(v);
  return Array.isArray(x) ? { ...c, vals: v.opciones.filter((o) => x.includes(o.rotulo)).map((o) => o.valor) } : { ...c, op: x, n };
}
