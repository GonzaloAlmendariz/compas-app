// Indicadores modelo: una forma de cálculo de uso común, con sus variables y sus preguntas ya escritas. Se añaden al estudio y se editan como cualquier otro.
// Los textos son propios. No reproducen la definición de ninguna institución: quien los usa ajusta la pregunta y la meta a su estudio.
import { clave, idDesde } from "../util.js";
import { proponerPuntos } from "./puntos.js";
import { TIEMPOS, aSerie } from "./fechas.js";
import { conFijo, conSaltos, esTotal, variableDe } from "./estandar.js";
import { columnaLibre, condicionNueva, seccionNueva } from "./editar.js";

const SN = ["Sí", "No"], opcion = (rotulos) => { const u = []; return rotulos.map((rotulo) => { const valor = idDesde(rotulo, u); u.push(valor); return { valor, rotulo, ...(rotulo.startsWith("Otr") && { especifica: true }) }; }); };
const una = (id, nombre, pregunta, rotulos = SN, ayuda = "") => ({ id, clase: "opciones", nombre, pregunta, ayuda, opciones: opcion(rotulos) });
const numero = (id, nombre, pregunta, minimo, maximo, unidad, ayuda = "") => ({ id, clase: "entero", nombre, pregunta, ayuda, minimo, maximo, unidad, tramos: [minimo] });
const fecha = (id, nombre, pregunta, ayuda = "") => { const a = new Date().getFullYear(); return { id, clase: "entero", fecha: true, nombre, pregunta, ayuda, minimo: aSerie(`${a - 5}-01-01`), maximo: aSerie(`${a}-12-31`) }; }; // los últimos cinco años y el actual
const divide = (id, nombre, a, b, unidad) => ({ id, clase: "calculada", nombre, pregunta: "", ayuda: "", a, op: "div", b, unidad });
const resumen = (id, nombre, si, maximo) => ({ ...numero(id, nombre, "", 0, maximo, "niños"), resume: { que: "cumplen", si } });
const PRACTICAS = [["compost", "Compost", "¿Prepara compost o abono orgánico?"], ["rotacion", "Rotación de cultivos", "¿Rota sus cultivos de un año a otro?"], ["cobertura", "Cobertura del suelo", "¿Cubre el suelo con rastrojo o plantas?"], ["riego_eficiente", "Riego por goteo o aspersión", "¿Riega por goteo o por aspersión?"], ["registro_gastos", "Registro de gastos", "¿Anota los gastos de su producción?"]];

const total = (id, nombre, suman, unidad, media) => ({ id, clase: "calculada", nombre, pregunta: "", ayuda: "", op: "total", suman, ...(media && { media }), unidad });
const VIVIENDA = [["agua_dentro", "Agua dentro de la vivienda", "¿Llega agua por tubería al interior de la vivienda?", 30], ["bano_propio", "Baño de uso propio", "¿El hogar tiene un baño que no comparte con otros hogares?", 30], ["piso_firme", "Piso firme", "¿El piso de la vivienda es de cemento, loseta o madera?", 20], ["luz", "Electricidad", "¿La vivienda tiene electricidad?", 20]];
const GASTOS = [["gasto_alimentos", "Gasto en alimentos", "¿Cuánto gastó el hogar en alimentos el mes pasado?"], ["gasto_servicios", "Gasto en vivienda y servicios", "¿Cuánto gastó en alquiler, agua, luz, gas y teléfono el mes pasado?"], ["gasto_salud", "Gasto en salud", "¿Cuánto gastó en consultas y medicinas el mes pasado?"], ["gasto_educacion", "Gasto en educación", "¿Cuánto gastó en matrículas, pensiones y útiles el mes pasado?"], ["gasto_transporte", "Gasto en transporte", "¿Cuánto gastó en transporte el mes pasado?"]];
const ACUERDO = ["Muy en desacuerdo", "En desacuerdo", "De acuerdo", "Muy de acuerdo"], AFIRMACIONES = [["informan", "Informan las decisiones", "La organización informa a tiempo lo que decide."], ["escuchan", "Escuchan opiniones", "En las reuniones se escucha la opinión de todos."], ["cumplen", "Cumplen acuerdos", "La organización cumple lo que acuerda."], ["cuentas", "Rinden cuentas", "La organización explica en qué gasta el dinero."]];

/** nombre y detalle se muestran al elegir. hacer(registros en plural, con mayúscula) → { indicador: { nombre, tipo, ... }, variables }. Una condición es [variable, respuestas] o [variable, signo, número]. */
export const MODELOS = [
  { id: "contar", nombre: "Número de registros", detalle: "Talleres realizados, visitas hechas", hacer: (V) => ({ indicador: { nombre: `Número de ${V.toLowerCase()}`, tipo: "conteo", cond: [] },
    variables: [fecha("fecha", "Fecha", "¿Qué día fue?")] }) },
  { id: "contar_si", nombre: "Número de registros que cumplen", detalle: "Solicitudes atendidas", hacer: (V) => ({ indicador: { nombre: `${V} con atención completa`, tipo: "conteo", cond: [["atencion", ["Completa"]]] },
    variables: [una("atencion", "Atención", "¿Cómo quedó la atención?", ["Completa", "En curso", "Sin atender"])] }) },
  { id: "suma", nombre: "Suma de una cantidad", detalle: "Personas que asistieron a todos los talleres", hacer: () => ({ indicador: { nombre: "Personas que asistieron", tipo: "suma", num: "asistentes" },
    variables: [numero("asistentes", "Asistentes", "¿Cuántas personas asistieron?", 0, 500, "personas")] }) },
  { id: "condicion", nombre: "Cumple una condición", detalle: "Personas satisfechas con un servicio", hacer: (V) => ({ indicador: { nombre: `${V} donde el servicio satisface`, tipo: "porcentaje", cond: [["satisfaccion", ["Muy satisfecho", "Satisfecho"]]] },
    variables: [una("satisfaccion", "Satisfacción", "¿Qué tan satisfecho está con el servicio?", ["Muy satisfecho", "Satisfecho", "Ni satisfecho ni insatisfecho", "Insatisfecho", "Muy insatisfecho"])] }) },
  { id: "varias", nombre: "Cumple varias a la vez", detalle: "Agua de fuente mejorada y a 30 minutos o menos", hacer: (V) => ({ indicador: { nombre: `${V} con agua mejorada a 30 minutos o menos`, tipo: "porcentaje", cond: [["fuente_agua", ["Red pública", "Pozo protegido", "Manantial protegido"]], ["minutos_agua", "<=", 30]] },
    variables: [una("fuente_agua", "Fuente de agua", "¿De dónde viene el agua que beben?", ["Red pública", "Pozo protegido", "Manantial protegido", "Pozo sin protección", "Río, acequia o laguna", "Camión cisterna", "Otra fuente"]), numero("minutos_agua", "Minutos para traer agua", "¿Cuántos minutos toma ir, recoger el agua y volver?", 0, 600, "minutos", "Escribe 0 si el agua llega a la vivienda.")] }) },
  { id: "minimo", nombre: "Al menos un número de condiciones", detalle: "Productores que aplican 3 de 5 prácticas", hacer: (V) => ({ indicador: { nombre: `${V} que aplican tres prácticas o más`, tipo: "porcentaje", une: "minimo", cuantas: 3, cond: PRACTICAS.map(([id]) => [id, ["Sí"]]) }, variables: PRACTICAS.map(([id, n, p]) => una(id, n, p)) }) },
  { id: "entre", nombre: "Solo entre algunos registros", detalle: "Asistencia escolar, entre hogares con niños", hacer: (V) => ({ indicador: { nombre: `${V} donde todos los niños asisten a la escuela`, tipo: "porcentaje", cond: [["asisten", ["Todos"]]], base: [["ninos", ">=", 1]] },
    variables: [numero("ninos", "Niños de 6 a 16 años", "¿Cuántos niños y adolescentes de 6 a 16 años viven en el hogar?", 0, 15, "niños"), { ...una("asisten", "Asistencia a la escuela", "¿Cuántos de ellos asisten a la escuela este año?", ["Todos", "Algunos", "Ninguno"]), si: ["ninos", ">=", 1] }] }) },
  { id: "promedio", nombre: "Promedio", detalle: "Ingreso de las personas que trabajan", hacer: () => ({ indicador: { nombre: "Ingreso mensual de quienes trabajan", tipo: "promedio", num: "ingreso" },
    variables: [una("trabaja", "Trabajo", "¿Trabajó la semana pasada, al menos una hora, a cambio de un ingreso?"), { ...numero("ingreso", "Ingreso mensual", "¿Cuánto ganó el mes pasado por su trabajo?", 0, 50000, "soles", "Suma todos sus trabajos."), si: ["trabaja", ["Sí"]] }] }) },
  { id: "persona", nombre: "Una cantidad entre otra, en cada registro", detalle: "Hogares con 3 personas o más por dormitorio", hacer: (V) => ({ indicador: { nombre: `${V} con 3 personas o más por dormitorio`, tipo: "porcentaje", sentido: "baja", cond: [["personas_dormitorio", ">=", 3]] },
    variables: [numero("personas", "Personas en el hogar", "¿Cuántas personas viven en el hogar?", 1, 25, "personas"), numero("dormitorios", "Dormitorios", "¿Cuántos ambientes usan solo para dormir?", 1, 15, "dormitorios"), divide("personas_dormitorio", "Personas por dormitorio", "personas", "dormitorios", "personas")] }) },
  { id: "plazo", nombre: "Plazo entre dos fechas", detalle: "Solicitudes atendidas en 7 días o menos", hacer: (V) => ({ indicador: { nombre: `${V} con atención en 7 días o menos`, tipo: "porcentaje", cond: [["dias_atencion", "<=", 7]] },
    variables: [fecha("fecha_solicitud", "Fecha de solicitud", "¿Qué día presentó la solicitud?"), fecha("fecha_atencion", "Fecha de atención", "¿Qué día recibió la atención?"), { id: "dias_atencion", clase: "calculada", nombre: "Días hasta la atención", pregunta: "", ayuda: "", op: "dias", a: "fecha_solicitud", b: "fecha_atencion", unidad: TIEMPOS.dias }] }) },
  { id: "gasto", nombre: "Varias cantidades sumadas", detalle: "Gasto mensual por persona del hogar", hacer: () => ({ indicador: { nombre: "Gasto mensual por persona", tipo: "promedio", num: "gasto_persona" },
    variables: [numero("personas", "Personas en el hogar", "¿Cuántas personas viven en el hogar?", 1, 25, "personas"), ...GASTOS.map(([id, n, p]) => numero(id, n, p, 0, 20000, "soles", "Escribe 0 si no gastó.")), total("gasto_total", "Gasto mensual del hogar", GASTOS.map(([id]) => id), "soles"), divide("gasto_persona", "Gasto por persona", "gasto_total", "personas", "soles")] }) },
  { id: "escala", nombre: "Escala de varias preguntas", detalle: "Confianza en una organización, de 1 a 4 puntos", hacer: () => ({ indicador: { nombre: "Confianza en la organización", tipo: "promedio", num: "confianza" },
    variables: [...AFIRMACIONES.map(([id, n, p]) => una(id, n, p, ACUERDO, "Lee la frase y pregunta qué tan de acuerdo está.")), total("confianza", "Puntaje de confianza", AFIRMACIONES.map(([id]) => id), "puntos", true)], seccion: { nombre: "Confianza en la organización", pantalla: true, tabla: true } }) },
  { id: "indice", nombre: "Índice con pesos", detalle: "Condiciones de la vivienda, de 0 a 100 puntos", hacer: () => ({ indicador: { nombre: "Condiciones de la vivienda", tipo: "promedio", num: "indice_vivienda" },
    variables: [...VIVIENDA.map(([id, n, p]) => una(id, n, p)), { ...total("indice_vivienda", "Índice de la vivienda", VIVIENDA.map(([id]) => id), "puntos"), pesos: Object.fromEntries(VIVIENDA.map(([id, , , w]) => [id, w])) }], seccion: { nombre: "Condiciones de la vivienda" } }) },
  { id: "razon", nombre: "Un total entre otro total", detalle: "Rendimiento: kilos cosechados por hectárea", hacer: () => ({ indicador: { nombre: "Rendimiento por hectárea", tipo: "razon", num: "cosecha", den: "hectareas" },
    variables: [numero("cosecha", "Cosecha", "¿Cuántos kilos obtuvo en la última cosecha?", 0, 200000, "kilos"), { ...numero("hectareas", "Superficie sembrada", "¿Cuántas hectáreas sembró para esa cosecha?", 0, 500, "hectáreas"), decimales: true }] }) },
  { id: "integrantes", nombre: "Porcentaje de personas", detalle: "Niños que asisten a la escuela, de todos los hogares", hacer: () => ({ indicador: { nombre: "Niños de 6 a 16 años que asisten a la escuela", tipo: "razon", pct: true, num: "ninos_asisten", den: "ninos_edad" },
    variables: [numero("integrantes_hogar", "Integrantes del hogar", "¿Cuántas personas viven en el hogar?", 1, 25, "personas"), resumen("ninos_edad", "Niños de 6 a 16 años", [["edad", ">=", 6], ["edad", "<=", 16]], 25), resumen("ninos_asisten", "Niños que asisten", [["edad", ">=", 6], ["edad", "<=", 16], ["asiste", ["Sí"]]], 25)],
    repeticion: { id: "integrantes", uno: "integrante", varios: "integrantes", veces: "integrantes_hogar", preguntas: [numero("edad", "Edad", "¿Qué edad tiene, en años cumplidos?", 0, 110, "años"), { ...una("asiste", "Asiste a la escuela", "¿Asiste a la escuela este año?"), solo: [["edad", ">=", 6], ["edad", "<=", 16]] }] } }) },
];

/** Añade un modelo. Si el estudio ya tiene una variable igual, se usa esa. { cambio: { variables, indicadores }, id, nuevas } */
export function conModelo(e, modelo) {
  const m = MODELOS.find((x) => x.id === modelo).hacer(e.varios.replace(/^./, (x) => x.toUpperCase()) || "Registros"), usados = [...e.variables, ...e.indicadores, ...(e.control ?? []), ...(e.repeticiones ?? []).flatMap((r) => [r, ...r.preguntas])].map((x) => x.id), cual = {}, nuevas = [], p = m.repeticion, repite = p && { ...p, id: idDesde(p.id, usados), preguntas: p.preguntas.map(({ tramos: _, ...q }) => ({ ...q, id: idDesde(q.id, usados) })) };
  if (repite) { usados.push(repite.id, ...repite.preguntas.map((q) => q.id)); p.preguntas.forEach((q, k) => { cual[q.id] = repite.preguntas[k]; }); repite.preguntas = repite.preguntas.map(({ solo, ...q }) => (solo ? conSaltos(q, solo.map((c) => { const { id: _, ...y } = condicion(cual, c); return y; })) : q)); }
  const seccion = m.seccion && { ...seccionNueva(e), ...m.seccion };
  const rotulos = (v) => v.opciones?.map((o) => o.rotulo).join("|");
  for (const v of m.variables) {
    const ya = variableDe(e, v.id) ?? (v.pregunta && e.variables.find((x) => x.clase === v.clase && clave(x.pregunta) === clave(v.pregunta))); // la misma pregunta con otro nombre tampoco se repite
    if (ya && ya.clase === v.clase && Boolean(ya.fecha) === Boolean(v.fecha) && rotulos(ya) === rotulos(v) && clave(ya.pregunta) === clave(v.pregunta) && v.clase !== "calculada" && !v.resume) { cual[v.id] = ya; continue; }
    const id = usados.includes(v.id) ? idDesde(v.id, usados) : v.id; usados.push(id);
    cual[v.id] = { ...v, id, ...(v.clase === "calculada" && (esTotal(v) ? { suman: v.suman.map((x) => cual[x].id), ...(v.pesos && { pesos: Object.fromEntries(Object.entries(v.pesos).map(([x, w]) => [cual[x].id, w])) }) } : { a: cual[v.a].id, b: conFijo(v) ? v.b : cual[v.b].id })) };
    if (v.si) { const { id: _, ...c } = condicion(cual, v.si); cual[v.id].si = c; }
    if (v.resume) cual[v.id].maximo = cual[p.veces].maximo;
    if (v.resume) cual[v.id].resume = { grupo: repite.id, que: v.resume.que, si: v.resume.si.map((c) => condicion(cual, c)) };
    if (seccion) cual[v.id].seccion = seccion.id;
    nuevas.push(cual[v.id]);
  }
  const conPuntos = new Set(nuevas.filter(esTotal).flatMap((v) => v.suman));
  const i = m.indicador, id = columnaLibre(usados), de = (x) => (x ? cual[x].id : null);
  return { id, nuevas: nuevas.length, cambio: { ...(seccion && nuevas.length && { secciones: [...(e.secciones ?? []), seccion] }), ...(repite && { repeticiones: [...(e.repeticiones ?? []), { ...repite, veces: cual[p.veces].id }] }), variables: [...e.variables, ...nuevas].map((v) => (conPuntos.has(v.id) ? proponerPuntos(v) : v)), indicadores: [...e.indicadores, { origen: "Equipo técnico", meta: null, une: "todas", ...i, id, cond: (i.cond ?? []).map((c) => condicion(cual, c)), base: (i.base ?? []).map((c) => condicion(cual, c)), num: de(i.num), den: de(i.den) }] } };
}
function condicion(cual, [id, x, n]) {
  const v = cual[id], c = condicionNueva(v);
  return Array.isArray(x) ? { ...c, vals: v.opciones.filter((o) => x.includes(o.rotulo)).map((o) => o.valor) } : { ...c, op: x, n };
}
