// Matriz de indicadores: a qué objetivo o resultado responde cada uno, con su línea base, meta, medio de verificación, frecuencia, responsable y supuestos. Funciones puras.
//
// estudio.informe.matriz = { [indicador]: { resultado, frecuencia, supuestos } }. Lo escribe el equipo. No cambia ninguna cifra ni la definición
import { cifraEnTexto, conIndicador, enLista, MEDICIONES, metaEnTexto, nombreIndicador, nombreMedicion } from "./estandar.js";
import { calcular } from "./indicador.js";
import { pedidosDe } from "./pedidos.js";
import { limpio } from "../util.js";

export const CAMPOS_MATRIZ = [{ id: "resultado", nombre: "Objetivo o resultado" }, { id: "frecuencia", nombre: "Frecuencia" }, { id: "supuestos", nombre: "Supuestos y riesgos" }];
export const matrizDe = (e, id) => Object.fromEntries(CAMPOS_MATRIZ.map((c) => [c.id, String(e.informe?.matriz?.[id]?.[c.id] ?? "").trim()]));
/** Los resultados ya escritos, para repetirlos igual en otro indicador. */
export const resultadosEscritos = (e) => [...new Set(e.indicadores.map((i) => matrizDe(e, i.id).resultado).filter(Boolean))];
/** Los indicadores del mismo resultado van juntos, en el orden en que aparece cada uno. Los que no lo tienen van al final. */
export function porResultado(l, de) { const orden = [...new Set(l.map(de).filter(Boolean)), ""]; return orden.flatMap((r) => l.filter((x) => (de(x) || "") === r)); }

/** Mediciones previstas o ya cargadas, en una frase: "Línea base y cierre". */
export function momentos(e) {
  const usa = MEDICIONES.filter((m) => [...e.fuentes, ...(e.pedidos ?? [])].some((x) => x.medicion === m.id)), t = enLista(usa.map((m) => m.nombre.toLowerCase()));
  return t && t[0].toUpperCase() + t.slice(1);
}

/**
 * @param P objeto de planDeMedicion(), de donde salen la unidad, los cruces y las fuentes @param orden de ordenar(), o null
 * @returns [{ id, resultado, indicador, cuenta, unidad, cruces, base, meta, medio, frecuencia, responsable, supuestos }]
 */
export function matriz(e, P, orden = null) {
  const pedidos = pedidosDe(e), fuentes = [...new Set(P.fuentes.map((f) => f.nombre))], responsables = [...new Set(pedidos.map((p) => limpio(p.responsable)).filter(Boolean))], cuando = momentos(e);
  const filas = P.indicadores.map((x) => {
    const i = e.indicadores.find((y) => y.id === x.id), m = matrizDe(e, i.id), ficha = Object.fromEntries(x.ficha), b = orden && e.fuentes.some((f) => f.medicion === "base") ? calcular(conIndicador(e, i.id), orden, "base") : null;
    return { id: i.id, resultado: m.resultado, indicador: nombreIndicador(i), cuenta: ficha.Cuenta, unidad: x.unidad, cruces: ficha["Resultados por"], base: b && b.cifra !== null ? `${cifraEnTexto(i, b.cifra)}\n${b.conDato} ${b.conDato === 1 ? e.uno : e.varios} con dato` : "Sin dato",
      meta: metaEnTexto(e, i) || "Sin meta", medio: fuentes.join("\n") || "Sin fuentes previstas", frecuencia: m.frecuencia || cuando || "Sin definir", responsable: responsables.join("\n") || "Sin responsable", supuestos: m.supuestos };
  });
  return filas;
}
/** Libro de Excel, para imprimir a lo ancho. */
export function hojasDeMatriz(P, filas) {
  const con = (k) => filas.some((x) => x[k]), cols = [["resultado", "Objetivo o resultado", 30], ["indicador", "Indicador", 30], ["cuenta", "Cuenta", 44], ["unidad", "Unidad", 20], ["base", nombreMedicion("base"), 16], ["meta", "Meta", 14], ["cruces", "Resultados por", 20], ["medio", "Medio de verificación", 30], ["frecuencia", "Frecuencia", 18], ["responsable", "Responsable", 20], ["supuestos", "Supuestos y riesgos", 34]].filter(([k]) => !["supuestos"].includes(k) || con(k));
  return [{ nombre: "matriz", horizontal: true, columnas: 2, anchos: cols.map((c) => c[2]), filas: [cols.map((c) => ({ v: c[1], estilo: "cabeza" })), ...filas.map((x) => cols.map(([k]) => ({ v: k === "resultado" ? x[k] || "Sin indicar" : x[k], estilo: k === "indicador" ? "fuerte" : "texto" })))] },
    ...(P.evaluacion ? [{ nombre: "evaluacion", horizontal: true, anchos: P.evaluacion[0].length > 3 ? [18, 48, 40, 56] : [48, 40, 56], filas: [P.evaluacion[0].map((v) => ({ v, estilo: "cabeza" })), ...P.evaluacion.slice(1).map((f) => f.map((v) => ({ v, estilo: "texto" })))] }] : []),
    { nombre: "notas", anchos: [28, 90], filas: [["Estudio", P.estudio], ["Línea base", "Cifra calculada con los registros cargados. Puede cambiar mientras haya datos por revisar."], ["Medio de verificación", "Fuentes previstas y recibidas del estudio. Todas alimentan los mismos indicadores."], ["Responsable", "Personas a cargo de las fuentes previstas."], ...(P.ejemplo ? [["Datos", "Inventados"]] : [])] }];
}
