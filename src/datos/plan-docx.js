// Plan de medición en Word. La vista previa y la impresión usan estas mismas tablas.
import { fecha } from "../textos/formatos.js";
import { ANCHO, documento, h1, h2, lienzo, logo, nuevaPagina, p, r, tabla, textoDelEquipo } from "./docx.js";
import { COLOR as C } from "./ooxml.js";

/** Tablas del plan. La primera fila es la cabecera, salvo en las fichas. */
export const tablasDelPlan = (P) => ({
  indicadores: P.indicadores.some((i) => i.resultado) ? [["Objetivo o resultado", "Indicador", "Unidad", "Meta"], ...P.indicadores.map((i, k) => [P.indicadores[k - 1]?.resultado === i.resultado ? "" : i.resultado || "Sin indicar", i.nombre, i.unidad, i.meta])]
    : [["Indicador", "Unidad", "Meta"], ...P.indicadores.map((i) => [i.nombre, i.unidad, i.meta])],
  fuentes: P.fuentes.length ? [["Fuente", "Medición", "Responsable", "Fecha límite"], ...P.fuentes.map((f) => [[f.nombre, f.parte].filter(Boolean).join("\n"), f.medicion, f.responsable, f.limite ? fecha(f.limite) : f.cargada ? `Recibida\n${fecha(f.cargada)}` : "Sin fecha"])] : null,
  padron: P.padron?.grupos.length ? [["Grupo", `${P.varios[0].toUpperCase()}${P.varios.slice(1)}`], ...P.padron.grupos.map((g) => [g.nombre, g.n]), ["Total", P.padron.n]] : null,
  variables: [["Variable", "Pregunta", "Valores", "Uso"], ...P.variables.map((v) => [v.nombre, v.pregunta, v.valores, v.uso])],
});
export const definicionFijada = (P) => (P.fijada ? `La definición se fijó el ${fecha(P.fijada.fecha)}, ${P.fijada.conDatos ? "con datos ya cargados" : "antes de cargar datos"}.` : "");
export const padronEnTexto = (P) => (P.padron ? `El padrón tiene ${P.padron.n} ${P.padron.n === 1 ? P.uno : P.varios}.` : "");

/** @param P objeto de planDeMedicion() @param hoy fecha AAAA-MM-DD @returns Uint8Array */
export function escribirPlan(P, hoy) {
  const { graficos } = lienzo(), t = tablasDelPlan(P), par = ([k, v]) => [p(r(k, { b: 1, s: 9.5 }), { despues: 0 }), v];
  const cuerpo = [
    logo(P, 4.5, 1.3, 160), p(r(P.tipo, { c: C.marca, b: 1, s: 12 }), { despues: 60 }), p(r(P.estudio), { estilo: "Ttulo" }), p(r([P.autor, fecha(hoy), P.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". "), { c: C.tinta2, s: 11 }), { despues: 240 }),
    h1("Objetivos y alcance"), textoDelEquipo(P.textos.objetivos, "objetivos y alcance"),
    h1("Indicadores"), tabla(t.indicadores[0].length > 3 ? [2700, ANCHO - 6300, 2100, 1500] : [ANCHO - 4600, 2700, 1900], t.indicadores, { cabeza: 1 }), ...(P.fijada ? [p(r(definicionFijada(P), { c: C.tinta2, s: 9.5 }), { antes: 120 })] : []),
    ...(P.pendientes.length ? [h1("Por definir"), ...P.pendientes.map((x) => p(x, { lista: 1 }))] : []), // antes que el detalle, para que se vea al inicio
    ...(P.evaluacion ? [h1("Preguntas de evaluación"), tabla(P.evaluacion[0].length > 3 ? [1500, 3038, 2400, 2700] : [3838, 2800, 3000], P.evaluacion, { cabeza: 1 })] : []),
    h1("Fuentes"), t.fuentes ? tabla([3738, 1900, 2000, 2000], t.fuentes, { cabeza: 1 }) : p("No hay fuentes previstas."),
    h1("Muestra y trabajo de campo"), ...(P.seleccion ? [p(P.seleccion)] : []), ...(P.padron ? [p(padronEnTexto(P), { junto: t.padron ? 1 : 0 })] : []), ...(t.padron ? [tabla([ANCHO - 2000, 2000], t.padron, { cabeza: 1 }), p("", { despues: 60 })] : []), textoDelEquipo(P.textos.campo, "muestra y trabajo de campo"),
    nuevaPagina("Ficha de cada indicador"), ...P.indicadores.flatMap((i) => [h2(i.nombre), tabla([2600, ANCHO - 2600], i.ficha.map(par))]),
    nuevaPagina("Variables"), tabla([1700, 2800, 2400, 2738], t.variables, { cabeza: 1 }), ...(P.reglas.length ? [h2("Reglas de coherencia"), ...P.reglas.map((x) => p(x, { lista: 1 }))] : []),
  ].join("");
  return documento(P, cuerpo, graficos, false);
}
