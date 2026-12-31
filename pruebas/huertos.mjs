// Estudio inventado de siete familias, con una sección que se abre según un número y una pregunta de varias opciones.
const opciones = (...r) => r.map((rotulo) => ({ valor: rotulo.toLowerCase().replace(/ /g, "_"), rotulo }));
/** Siete familias con huerto. La sección "Riego" se abre con 2 parcelas o más. */
export const FILAS = [["001", 3, "goteo zanja", 40], ["002", 1, "", ""], ["003", 2, "Zanja; Goteo", 20], ["004", 4, "ninguna", 10], ["005", "", "", ""], ["006", 5, "zanja", 30], ["007", 2, "asprsion", 50]];
export function huertos(indicador = {}) {
  const variables = [
    { id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "Código", ayuda: "", prefijo: "", cifras: 3 },
    { id: "parcelas", clase: "entero", nombre: "Parcelas", pregunta: "¿Cuántas parcelas?", ayuda: "", minimo: 1, maximo: 9 },
    { id: "riego", clase: "multiple", seccion: "s1", nombre: "Riego", pregunta: "¿Cómo riegan?", ayuda: "", opciones: [...opciones("Goteo", "Zanja", "Aspersión"), { valor: "ninguna", rotulo: "Ninguna", sola: true }].map((o) => (o.rotulo === "Aspersión" ? { ...o, valor: "aspersion" } : o)) },
    { id: "minutos", clase: "entero", seccion: "s1", nombre: "Minutos", pregunta: "¿Cuántos minutos?", ayuda: "", minimo: 1, maximo: 60 },
  ];
  const ids = variables.map((v) => v.id), base = { id: "i_1", nombre: "Riegan por goteo", origen: "Equipo técnico", meta: null, tipo: "porcentaje", une: "todas", cond: [{ id: "a", v: "riego", vals: ["goteo"] }], base: [], num: null, den: null };
  return { nombre: "Huertos", revisor: "", uno: "familia", varios: "familias", secciones: [{ id: "s1", nombre: "Riego", si: { v: "parcelas", op: ">=", n: 2 } }], indicadores: [{ ...base, ...indicador }], variables, fijada: null, padron: [], valores: {}, repetidos: {},
    fuentes: [{ id: "f", nombre: "Lista", archivo: "l.csv", cargada: "2026-12-31", medicion: "base", preguntas: {}, sinOpciones: {}, columnas: Object.fromEntries(ids.map((x) => [x, x])), filas: FILAS.map((f) => Object.fromEntries(ids.map((x, k) => [x, f[k]]))) }] };
}
