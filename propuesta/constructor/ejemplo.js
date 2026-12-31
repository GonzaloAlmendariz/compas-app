// Caso inventado: agua en veinte hogares. Mismas regiones que el estudio de ejemplo de la app.
const op = (...r) => r.map((rotulo) => ({ valor: rotulo.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ /g, "_"), rotulo }));
const variables = [
  { id: "h_codigo", nombre: "Código", clase: "codigo", pregunta: "¿Cuál es el código del hogar?", ayuda: "Está en la lista de hogares previstos." },
  { id: "h_region", nombre: "Región", clase: "opciones", cruce: true, pregunta: "¿En qué región está el hogar?", ayuda: "", opciones: op("Cumbre", "Ladera", "Laguna", "Meseta", "Quebrada", "Ribera") },
  { id: "h_integrantes", nombre: "Integrantes", clase: "entero", pregunta: "¿Cuántas personas viven en el hogar?", ayuda: "Cuenta a quienes duermen ahí la mayor parte de la semana.", minimo: 1, maximo: 20, unidad: "personas" },
  { id: "h_fuente", nombre: "Fuente del agua", clase: "opciones", pregunta: "¿De dónde viene el agua que beben?", ayuda: "", opciones: op("Red", "Pozo", "Río") },
  { id: "h_tratamiento", nombre: "Tratamiento", clase: "opciones", pregunta: "¿Qué hacen con el agua antes de beberla?", ayuda: "Marca lo que hacen casi siempre.", opciones: op("Hierve", "Clora", "Filtra", "No trata") },
  { id: "h_minutos", nombre: "Minutos de hervor", clase: "entero", pregunta: "¿Cuántos minutos la dejan hervir?", ayuda: "", minimo: 1, maximo: 60, unidad: "minutos", si: { v: "h_tratamiento", vals: ["hierve"] } },
  { id: "h_recipiente", nombre: "Recipiente", clase: "opciones", pregunta: "¿Dónde guardan el agua para beber?", ayuda: "Pide ver el recipiente.", opciones: op("Con tapa", "Sin tapa") },
  { id: "h_litros", nombre: "Litros al día", clase: "entero", pregunta: "¿Cuántos litros de agua usa el hogar en un día?", ayuda: "", minimo: 5, maximo: 300, unidad: "litros" },
  { id: "h_litros_persona", nombre: "Litros por persona", clase: "calculada", pregunta: "", ayuda: "", a: "h_litros", op: "div", b: "h_integrantes", unidad: "litros" },
];
const indicadores = [
  { id: "i_trata", nombre: "Hogares que tratan el agua", tipo: "porcentaje", une: "todas", cond: [{ id: "c1", v: "h_tratamiento", vals: ["hierve", "clora", "filtra"] }], base: [], num: null, den: null },
  { id: "i_segura", nombre: "Hogares que tratan el agua y la guardan con tapa", tipo: "porcentaje", une: "todas", cond: [{ id: "c2", v: "h_tratamiento", vals: ["hierve", "clora", "filtra"] }, { id: "c3", v: "h_recipiente", vals: ["con_tapa"] }], base: [], num: null, den: null },
  { id: "i_hervor", nombre: "Hogares que hierven el agua 3 minutos o más", tipo: "porcentaje", une: "todas", cond: [{ id: "c4", v: "h_minutos", op: ">=", n: 3 }], base: [{ id: "c5", v: "h_tratamiento", vals: ["hierve"] }], num: null, den: null },
  { id: "i_litros", nombre: "Litros de agua por persona al día", tipo: "promedio", une: "todas", cond: [], base: [], num: "h_litros_persona", den: null },
];
const registros = `ribera 5 red hierve 5 con_tapa 60
ladera 3 pozo clora - con_tapa 45
ribera 4 rio no_trata - sin_tapa 40
cumbre 6 rio hierve 2 con_tapa 72
laguna 2 red filtra - con_tapa 30
meseta 5 pozo no_trata - sin_tapa 45
ribera 5 red hierve 10 con_tapa 80
ladera 4 pozo clora - sin_tapa 52
laguna 6 red hierve 3 con_tapa 66
meseta 3 rio - - sin_tapa 33
quebrada 2 pozo filtra - con_tapa 28
cumbre 4 rio hierve 1 sin_tapa 44
cumbre 5 rio no_trata - sin_tapa 40
quebrada 3 pozo clora - con_tapa -
ladera 8 pozo no_trata - - 88
meseta 2 red hierve - con_tapa 26
laguna 5 red hierve 4 con_tapa 70
ribera 3 red filtra - - 36
quebrada 4 rio no_trata - sin_tapa 44
ladera 4 pozo hierve 5 con_tapa 56`.split("\n").map((l, k) => {
  const [region, n, fuente, trata, min, rec, litros] = l.split(" ").map((x) => (x === "-" ? "" : /^\d+$/.test(x) ? Number(x) : x));
  return { h_codigo: `H-${String(k + 1).padStart(3, "0")}`, h_region: region, h_integrantes: n, h_fuente: fuente, h_tratamiento: trata, h_minutos: min, h_recipiente: rec, h_litros: litros };
});
export const EJEMPLO = { uno: "hogar", varios: "hogares", titulo: "Agua en seis regiones", variables, indicadores, registros };
