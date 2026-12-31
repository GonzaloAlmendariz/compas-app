// Estudio inventado: hogares que tratan el agua que beben, con tres fuentes de línea base y una de cierre.
const opciones = (...r) => r.map((rotulo) => ({ valor: rotulo.toLowerCase().replace(/ /g, "_"), rotulo }));
const VARIABLES = [
  { id: "h_codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "¿Cuál es el código del hogar?", ayuda: "Está en la lista de hogares previstos.", prefijo: "H", cifras: 3 },
  { id: "h_tratamiento", uso: "indicador", clase: "opciones", nombre: "Tratamiento del agua", pregunta: "¿Qué hacen con el agua antes de beberla?", ayuda: "Marca lo que hacen casi siempre. Si usan dos formas, elige la principal.", opciones: opciones("Hierve", "Clora", "Filtra", "No trata") },
  { id: "h_region", uso: "cruce", clase: "opciones", nombre: "Región", pregunta: "¿En qué región está el hogar?", ayuda: "Donde está la vivienda, no donde trabajan.", opciones: opciones("Cumbre", "Ladera", "Laguna", "Meseta", "Quebrada", "Ribera") },
  { id: "h_integrantes", uso: "cruce", clase: "entero", nombre: "Tamaño del hogar", pregunta: "¿Cuántas personas viven en el hogar?", ayuda: "Cuenta a quienes duermen ahí la mayor parte de la semana.", minimo: 1, maximo: 20, tramos: [1, 4, 6] },
];
const ids = VARIABLES.map((v) => v.id);
const fuente = (id, nombre, archivo, cargada, medicion, cab, filas) => ({ id, nombre, archivo, cargada, medicion, pregunta: "igual", sinOpciones: [], columnas: Object.fromEntries(ids.map((v, i) => [v, cab[i]])), filas: filas.map((f) => Object.fromEntries(ids.map((v, i) => [v, f[i]]))) });
const FUENTES = [
  fuente("kobo", "Levantamiento en Kobo", "levantamiento.xlsx", "2026-03-16", "base", ids, [["H-001", "Hierve", "Ribera", 5], ["H-002", "Clora", "Ladera", 3], ["H-003", "No trata", "Ribera", 4], ["H-004", "Hierve", "Cumbre", 6], ["H-005", "Filtra", "Laguna", 2], ["H-006", "No trata", "Meseta", 7]]),
  fuente("zonal", "Hoja de la oficina zonal", "hogares-zonal.xlsx", "2026-03-18", "base", ["HOGAR", "agua_trat", "ZONA", "miembros"], [["h3", "hervida", "ribera", "4"], ["h7", "hervida", "ribera", "5 pers."], ["h8", "cloro", "Lad.", "4"], ["h9", "ninguno", "laguna", "6"], ["h10", "a veces", "meseta", "3"], ["h11", "filtro", "quebrada", "2"]]),
  fuente("encuesta", "Encuesta de otra oficina", "encuesta-anterior.csv", "2026-03-18", "base", ["ID", "P14", "REG", "P03"], [["012", "1", "CUMBRE", "4"], ["013", "4", "CUMBRE", "5"], ["014", "2", "QUEBRADA", "3"], ["015", "4", "LADERA", "8"], ["016", "9", "MESETA", "2"], ["017", "1", "LAGUNA", "5"]]),
  fuente("cierre", "Levantamiento de cierre", "cierre.xlsx", "2026-11-23", "cierre", ids, [
    ["H-001", "Hierve", "Ribera", 5], ["H-002", "Clora", "Ladera", 3], ["H-003", "Hierve", "Ribera", 4], ["H-004", "Hierve", "Cumbre", 6], ["H-005", "Filtra", "Laguna", 2], ["H-006", "No trata", "Meseta", 6],
    ["H-007", "Hierve", "Ribera", 5], ["H-008", "Clora", "Ladera", 4], ["H-009", "Clora", "Laguna", 6], ["H-010", "No trata", "Meseta", 3], ["H-011", "Filtra", "Quebrada", 2], ["H-012", "Hierve", "Cumbre", 4],
    ["H-013", "Hierve", "Cumbre", 5], ["H-014", "", "Quebrada", 3], ["H-015", "Clora", "Ladera", 7], ["H-016", "No trata", "Meseta", 2], ["H-017", "Hierve", "Laguna", 5], ["H-018", "Hierve", "Ribera", 3], ["H-019", "Filtra", "Quebrada", 4]]),
];
const CON = new Set([1, 3, 4, 5, 8, 9, 10, 15, 19, 20]);
const firma = { autor: "Equipo técnico", fecha: "2026-03-19" };
const codigo = (n, valor) => [`h_tratamiento|encuesta|=${n}`, { valor, ...firma, motivo: `Código ${n} en el cuestionario de esa encuesta` }];

export const ESTUDIO_EJEMPLO = {
  nombre: "Agua en seis regiones", revisor: "", semilla: "ejemplo", ejemplo: true,
  indicador: { nombre: "Hogares que tratan el agua que beben", origen: "Equipo técnico", uno: "hogar", varios: "hogares", variable: "h_tratamiento", cuentan: ["hierve", "clora", "filtra"], meta: 80 },
  variables: VARIABLES,
  fijada: { fecha: "2026-03-02", autor: "Equipo técnico", conDatos: false, cuentan: ["hierve", "clora", "filtra"], rotulos: ["Hierve", "Clora", "Filtra"], pregunta: VARIABLES[1].pregunta, opciones: VARIABLES[1].opciones.map((o) => ({ ...o })) },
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

export const estudioVacio = (semilla) => ({
  nombre: "Estudio nuevo", revisor: "", semilla, ejemplo: false,
  indicador: { nombre: "", origen: "Equipo técnico", uno: "hogar", varios: "hogares", variable: "respuesta", cuentan: [], meta: null },
  variables: [{ id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "¿Cuál es el código del registro?", ayuda: "", prefijo: "", cifras: 3 },
    { id: "respuesta", uso: "indicador", clase: "opciones", nombre: "Respuesta", pregunta: "", ayuda: "", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] }],
  fijada: null, padron: [], fuentes: [], valores: {}, repetidos: {},
});
