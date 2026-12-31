// Estudio inventado: hogares que tratan el agua que beben, con tres fuentes de línea base y una de cierre.
import { registrarCifras } from "../dominio/medicion/informadas.js";
import { ordenar } from "../dominio/medicion/ordenar.js";
const opciones = (...r) => r.map((rotulo) => ({ valor: rotulo.toLowerCase().replace(/ /g, "_"), rotulo }));
const SECCIONES = [{ id: "s_hogar", nombre: "Datos del hogar", si: null }, { id: "s_agua", nombre: "Agua para beber", si: null }];
const VARIABLES = [
  { id: "h_codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "¿Cuál es el código del hogar?", ayuda: "Está en la lista de hogares previstos.", prefijo: "H", cifras: 3 },
  { id: "h_region", seccion: "s_hogar", clase: "opciones", cruce: true, nombre: "Región", pregunta: "¿En qué región está el hogar?", ayuda: "Donde está la vivienda, no donde trabajan.", opciones: opciones("Cumbre", "Ladera", "Laguna", "Meseta", "Quebrada", "Ribera") },
  { id: "h_integrantes", seccion: "s_hogar", clase: "entero", cruce: true, unidad: "personas", nombre: "Tamaño del hogar", pregunta: "¿Cuántas personas viven en el hogar?", ayuda: "Cuenta a quienes duermen ahí la mayor parte de la semana.", minimo: 1, maximo: 20, tramos: [1, 4, 6] },
  { id: "h_tratamiento", seccion: "s_agua", clase: "opciones", nombre: "Tratamiento del agua", pregunta: "¿Qué hacen con el agua antes de beberla?", ayuda: "Marca lo que hacen casi siempre. Si usan dos formas, elige la principal.", opciones: opciones("Hierve", "Clora", "Filtra", "No trata") },
  { id: "h_minutos", seccion: "s_agua", clase: "entero", nombre: "Minutos de hervor", pregunta: "¿Cuántos minutos la dejan hervir?", ayuda: "Desde que empieza a burbujear.", minimo: 1, maximo: 60, unidad: "minutos", tramos: [1], si: { v: "h_tratamiento", vals: ["hierve"] } },
  { id: "h_recipiente", seccion: "s_agua", clase: "opciones", nombre: "Recipiente", pregunta: "¿Dónde guardan el agua para beber?", ayuda: "Pide ver el recipiente.", opciones: opciones("Con tapa", "Sin tapa") },
  { id: "h_litros", seccion: "s_agua", clase: "entero", nombre: "Litros al día", pregunta: "¿Cuántos litros de agua usa el hogar en un día?", ayuda: "", minimo: 5, maximo: 300, unidad: "litros", tramos: [5] },
  { id: "h_litros_persona", seccion: "s_agua", clase: "calculada", nombre: "Litros por persona", pregunta: "", ayuda: "", a: "h_litros", op: "div", b: "h_integrantes", unidad: "litros" },
];
const indicador = (id, nombre, tipo, x) => ({ id, nombre, origen: "Equipo técnico", meta: null, tipo, une: "todas", cond: [], base: [], num: null, den: null, ...x }), TRATA = ["hierve", "clora", "filtra"];
const INDICADORES = [
  indicador("i_trata", "Hogares que tratan el agua que beben", "porcentaje", { meta: 80, cond: [{ id: "c1", v: "h_tratamiento", vals: TRATA }] }),
  indicador("i_segura", "Hogares que tratan el agua y la guardan con tapa", "porcentaje", { meta: 60, cond: [{ id: "c2", v: "h_tratamiento", vals: TRATA }, { id: "c3", v: "h_recipiente", vals: ["con_tapa"] }] }),
  indicador("i_hervor", "Hogares que hierven el agua 3 minutos o más", "porcentaje", { cond: [{ id: "c4", v: "h_minutos", op: ">=", n: 3 }], base: [{ id: "c5", v: "h_tratamiento", vals: ["hierve"] }] }),
  indicador("i_litros", "Litros de agua por persona al día", "promedio", { num: "h_litros_persona" }),
];
const ids = ["h_codigo", "h_tratamiento", "h_region", "h_integrantes"], todas = [...ids, "h_minutos", "h_recipiente", "h_litros"];
const fuente = (id, nombre, archivo, cargada, medicion, cab, filas, cuales = ids) => ({ id, nombre, archivo, cargada, medicion, preguntas: Object.fromEntries(cuales.map((v) => [v, "igual"])), sinOpciones: {}, columnas: Object.fromEntries(cuales.map((v, i) => [v, cab[i]])), filas: filas.map((f) => Object.fromEntries(cuales.map((v, i) => [v, f[i]]))) });
const FUENTES = [
  fuente("kobo", "Levantamiento en Kobo", "levantamiento.xlsx", "2026-03-16", "base", todas, [["H-001", "Hierve", "Ribera", 5, 5, "Con tapa", 60], ["H-002", "Clora", "Ladera", 3, "", "Con tapa", 45], ["H-003", "No trata", "Ribera", 4, "", "Sin tapa", 40], ["H-004", "Hierve", "Cumbre", 6, 2, "Con tapa", 72], ["H-005", "Filtra", "Laguna", 2, "", "Con tapa", 30], ["H-006", "No trata", "Meseta", 7, "", "Sin tapa", 56]], todas),
  fuente("zonal", "Hoja de la oficina zonal", "hogares-zonal.xlsx", "2026-03-18", "base", ["HOGAR", "agua_trat", "ZONA", "miembros"], [["h3", "hervida", "ribera", "4"], ["h7", "hervida", "ribera", "5 pers."], ["h8", "cloro", "Lad.", "4"], ["h9", "ninguno", "laguna", "6"], ["h10", "a veces", "meseta", "3"], ["h11", "filtro", "quebrada", "2"]]),
  fuente("encuesta", "Encuesta de otra oficina", "encuesta-anterior.csv", "2026-03-18", "base", ["ID", "P14", "REG", "P03"], [["012", "1", "CUMBRE", "4"], ["013", "4", "CUMBRE", "5"], ["014", "2", "QUEBRADA", "3"], ["015", "4", "LADERA", "8"], ["016", "9", "MESETA", "2"], ["017", "1", "LAGUNA", "5"]]),
  fuente("cierre", "Levantamiento de cierre", "cierre.xlsx", "2026-11-23", "cierre", todas, [
    ["H-001", "Hierve", "Ribera", 5, 5, "Con tapa", 70], ["H-002", "Clora", "Ladera", 3, "", "Con tapa", 45], ["H-003", "Hierve", "Ribera", 4, 4, "Con tapa", 48], ["H-004", "Hierve", "Cumbre", 6, 3, "Con tapa", 78], ["H-005", "Filtra", "Laguna", 2, "", "Con tapa", 32], ["H-006", "No trata", "Meseta", 6, "", "Sin tapa", 48],
    ["H-007", "Hierve", "Ribera", 5, 10, "Con tapa", 80], ["H-008", "Clora", "Ladera", 4, "", "Sin tapa", 52], ["H-009", "Clora", "Laguna", 6, "", "Con tapa", 66], ["H-010", "No trata", "Meseta", 3, "", "Sin tapa", 33], ["H-011", "Filtra", "Quebrada", 2, "", "Con tapa", 28], ["H-012", "Hierve", "Cumbre", 4, 1, "Sin tapa", 44],
    ["H-013", "Hierve", "Cumbre", 5, 3, "Con tapa", 55], ["H-014", "", "Quebrada", 3, "", "Sin tapa", 36], ["H-015", "Clora", "Ladera", 7, "", "Con tapa", 84], ["H-016", "No trata", "Meseta", 2, "", "Sin tapa", 24], ["H-017", "Hierve", "Laguna", 5, 4, "Con tapa", 70], ["H-018", "Hierve", "Ribera", 3, 5, "Con tapa", ""], ["H-019", "Filtra", "Quebrada", 4, "", "Con tapa", 48]], todas),
];
const CON = new Set([1, 3, 4, 5, 8, 9, 10, 15, 19, 20]);
const firma = { autor: "Equipo técnico", fecha: "2026-03-19" };
const codigo = (n, valor) => [`h_tratamiento|encuesta|=${n}`, { valor, ...firma, motivo: `Código ${n} en el cuestionario de esa encuesta` }];

const EJEMPLO = {
  nombre: "Agua en seis regiones", revisor: "", semilla: "ejemplo", ejemplo: true,
  uno: "hogar", varios: "hogares", indicadores: INDICADORES,
  secciones: SECCIONES, variables: VARIABLES,
  reglas: [{ id: "regla_1", tipo: "comparar", a: "h_litros", op: ">=", b: "h_integrantes", mensaje: "El hogar usa menos de un litro por persona. Revisa los dos números." }],
  fijada: { fecha: "2026-03-02", autor: "Equipo técnico", conDatos: false, indicadores: structuredClone(INDICADORES), variables: structuredClone(VARIABLES), secciones: structuredClone(SECCIONES) },
  padron: Array.from({ length: 20 }, (_, i) => ({ codigo: `H-${String(i + 1).padStart(3, "0")}`, grupo: CON.has(i + 1) ? "Con intervención" : "De comparación" })),
  fuentes: FUENTES,
  valores: Object.fromEntries([codigo(1, "hierve"), codigo(2, "clora"), codigo(4, "no_trata")]),
  repetidos: {},
  pedidos: [
    { id: "zonal_base", nombre: "Hoja de la oficina zonal", responsable: "Rosa Inga", medicion: "base", limite: "2026-03-20", fuente: "zonal" },
    { id: "encuesta_base", nombre: "Encuesta de otra oficina", responsable: "Tomás Aliaga", medicion: "base", limite: "2026-03-20", fuente: "encuesta" },
    { id: "promotores_seguimiento", nombre: "Registro de promotores", responsable: "Elsa Yupanqui", medicion: "seguimiento", limite: "2027-01-29", fuente: null },
  ],
};

/** Las cifras de la línea base se informaron cuando todavía faltaba una de sus tres fuentes. */
const alInformar = { ...EJEMPLO, fuentes: EJEMPLO.fuentes.filter((f) => f.medicion === "base" && f.id !== "encuesta"), valores: {} };
export const ESTUDIO_EJEMPLO = { ...EJEMPLO, ...registrarCifras(alInformar, ordenar(alInformar), { documento: "Reporte preliminar", autor: "Equipo técnico", fecha: "2026-03-18" }) };

/** Como empieza un estudio nuevo: con su código y un indicador por definir. */
export const estudioInicial = (semilla) => { const e = estudioVacio(semilla); return { ...e, variables: e.variables.slice(0, 1), indicadores: [{ ...e.indicadores[0], cond: [] }] }; };
export const estudioVacio = (semilla) => ({
  nombre: "Estudio nuevo", revisor: "", semilla, ejemplo: false,
  uno: "hogar", varios: "hogares",
  indicadores: [indicador("i_1", "", "porcentaje", { cond: [{ id: "c1", v: "respuesta", vals: [] }] })],
  variables: [{ id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "¿Cuál es el código del registro?", ayuda: "", prefijo: "", cifras: 3 },
    { id: "respuesta", clase: "opciones", nombre: "Respuesta", pregunta: "", ayuda: "", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] }],
  fijada: null, padron: [], fuentes: [], valores: {}, repetidos: {},
});
