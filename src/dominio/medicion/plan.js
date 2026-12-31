// Contenido del plan de medición: qué se va a medir, con qué preguntas y de dónde sale. Se puede entregar antes de tener datos. Funciones puras.
import { creditos } from "./portada.js";
import { esPct, cambiosDesdeFijada, conIndicador, cruces, cuenta, enFormulario, enLista, faltaEn, hayMeta, identificacion, MEDICIONES, metaEnTexto, nombreIndicador, nombreVariable, preguntasDelIndicador, reglaDe, unidadDe, usoDe, enunciado } from "./estandar.js";
import { completos } from "./evaluar.js";
import { matrizDeEvaluacion } from "./evaluacion.js";
import { gruposDe } from "./indicador.js";
import { incluidos, textosDe } from "./informe.js";
import { matrizDe, porResultado } from "./matriz.js";
import { muestraDe, seleccionEnTexto } from "./muestra.js";
import { cargoEnTexto, pedidosDe } from "./pedidos.js";
import { retirador } from "./personales.js";
import { enUso } from "./repeticiones.js";
import { reglaEnTexto, vigentes } from "./reglas.js";

const n1 = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const TEXTOS_PLAN = [{ id: "objetivos", nombre: "Objetivos y alcance" }, { id: "campo", nombre: "Muestra y trabajo de campo" }];

/** @param orden de ordenar(), o null si todavía no se puede calcular @returns null si ningún indicador está completo */
export function planDeMedicion(e, orden = null) {
  if (!completos(e).length) return null;
  const quitar = orden ? retirador(e, orden, new Map()) : (x) => x; // el nombre de una fuente puede traer un dato personal
  const van = porResultado(incluidos(e), (i) => matrizDe(e, i.id).resultado), grupos = gruposDe(e), porCruce = [...(grupos.length > 1 ? ["Grupo"] : []), ...cruces(e).map(nombreVariable)], f = e.fijada, id = identificacion(e), pedidos = pedidosDe(e), t = textosDe(e);
  const indicadores = van.map((i) => {
    const mz = matrizDe(e, i.id), w = conIndicador(e, i.id), preguntas = preguntasDelIndicador(e, i).map((v) => enunciado(e, v) || nombreVariable(v)), cambios = cambiosDesdeFijada(w), unidad = i.tipo === "porcentaje" ? `Porcentaje de ${e.varios}` : i.tipo === "conteo" ? `Número de ${e.varios}` : esPct(i) ? "Porcentaje de un total" : !unidadDe(e, i) ? "Sin unidad" : i.tipo === "promedio" ? `${i.mediana ? "Mediana" : "Promedio"}, en ${unidadDe(e, i)}` : i.tipo === "suma" ? `Suma, en ${unidadDe(e, i)}` : unidadDe(e, i);
    return { id: i.id, resultado: mz.resultado, nombre: nombreIndicador(i), unidad, meta: metaEnTexto(e, i) || "Sin meta", preguntas,
      ficha: [...(mz.resultado ? [["Objetivo o resultado", mz.resultado]] : []), ["Cuenta", `${cuenta(e, i)}.`], ["Unidad", unidad], ["Meta", metaEnTexto(e, i) || "Sin meta"], [preguntas.length > 1 ? "Preguntas" : "Pregunta", preguntas.join("\n")], ["Resultados por", porCruce.join(", ") || "Sin cruces"], ["Origen de la definición", i.origen || "Sin indicar"], ...(mz.frecuencia ? [["Frecuencia", mz.frecuencia]] : []), ...(mz.supuestos ? [["Supuestos y riesgos", mz.supuestos]] : []),
        ...(cambios.length ? [["Cambios desde que se fijó", cambios.join(", ")]] : [])] };
  });
  // Primero lo previsto y después lo que ya llegó sin estar previsto
  const fuentes = MEDICIONES.flatMap((m) => [...pedidos.filter((p) => p.medicion === m.id).map((p) => ({ nombre: quitar(p.nombre), parte: cargoEnTexto(e, p), medicion: m.nombre, responsable: p.responsable || "Sin responsable", limite: p.limite || "" })),
    ...e.fuentes.filter((x) => x.medicion === m.id && !pedidos.some((p) => p.fuente === x.id)).map((x) => ({ nombre: quitar(x.nombre), parte: "", medicion: m.nombre, responsable: "Sin responsable", limite: "", cargada: x.cargada }))]);
  const incompletos = e.indicadores.filter((i) => faltaEn(e, i)).map((i) => `"${nombreIndicador(i)}"`), sinMeta = van.filter((i) => !hayMeta(i)).length, sinResponsable = pedidos.filter((p) => !p.responsable).length, sinFecha = pedidos.filter((p) => !p.limite).length;
  const evaluacion = matrizDeEvaluacion(e, (id) => preguntasDelIndicador(e, e.indicadores.find((i) => i.id === id)).map((v) => enunciado(e, v) || nombreVariable(v))), sinIndicador = evaluacion ? evaluacion.slice(1).filter((f) => f.includes("Sin indicadores")).length : 0;
  return {
    evaluacion, estudio: e.nombre, autor: creditos(e).join(". "), tipo: "Plan de medición", ejemplo: Boolean(e.ejemplo), aspecto: e.informe?.aspecto ?? {}, uno: e.uno, varios: e.varios, textos: { objetivos: t.objetivos, campo: t.campo }, indicadores, fuentes,
    seleccion: [seleccionEnTexto(muestraDe(e), e.varios), e.ponderar ? "Las cifras usan los pesos de muestreo que trae cada fuente." : ""].filter(Boolean).join(" "), padron: e.padron.length ? { n: e.padron.length, grupos: grupos.map((g) => ({ nombre: g, n: e.padron.filter((x) => x.grupo === g).length })) } : null,
    variables: enFormulario(e).flatMap((v) => [{ v }, ...enUso(e).filter((r) => r.veces === v.id).flatMap((r) => r.preguntas.map((p) => ({ v: p, r })))]).map(({ v, r }) => ({ nombre: v === id ? "Código" : nombreVariable(v), pregunta: r ? `Por cada ${r.uno}: ${v.pregunta}` : v.resume ? enunciado(e, v) : v.pregunta || "Se calcula", valores: v.opciones ? v.opciones.map((o) => o.rotulo).join(", ") : reglaDe(v), uso: r ? `Resumen por ${r.uno}` : usoDe(e, v) })),
    reglas: vigentes(e).map((r) => `${reglaEnTexto(e, r)}.`), fijada: f ? { fecha: f.fecha, autor: f.autor, conDatos: f.conDatos } : null,
    pendientes: [...(f ? [] : ["La definición todavía no está fijada."]), ...(incompletos.length ? [`${enLista(incompletos)} ${incompletos.length === 1 ? "está incompleto y no aparece" : "están incompletos y no aparecen"} en el plan.`] : []), ...(sinMeta ? [`${n1(sinMeta, "indicador no tiene", "indicadores no tienen")} meta.`] : []),
      ...(!fuentes.length ? ["No hay fuentes previstas."] : []), ...(sinResponsable ? [`${n1(sinResponsable, "fuente prevista no tiene", "fuentes previstas no tienen")} responsable.`] : []), ...(sinFecha ? [`${n1(sinFecha, "fuente prevista no tiene", "fuentes previstas no tienen")} fecha límite.`] : []), ...(e.padron.length ? [] : ["No hay un padrón, así que no se podrá medir el avance."]), ...(sinIndicador ? [`${n1(sinIndicador, "pregunta de evaluación no tiene", "preguntas de evaluación no tienen")} indicadores.`] : []), ...(muestraDe(e).tipo ? [] : ["No se declaró cómo se eligen los casos."])],
  };
}
