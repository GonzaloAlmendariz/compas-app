// Tabla de resultados para Excel. Tres hojas: resultados, cálculo por criterio y datos por revisar.
import { resultadosPosibles } from "../dominio/resumen.js";
import { redondear } from "../dominio/util.js";
import { RESPUESTA } from "../textos/estados.js";
import { textoProblema } from "../textos/problemas.js";

export function hojasDeResultados(lista, ficha) {
  const nombre = Object.fromEntries(resultadosPosibles(ficha).map((r) => [r.id, r.nombre]));
  const partes = ficha.partes.map((p) => p.nombre);
  return [
    { nombre: "Resultados", anchos: [12, 30, 14, 16, 14, 14, 12, 12, 12, 28, 60, 16, 16], filas: [
      ["Código", "Nombre", "Región", "Tipo", "Fecha", "Evaluó", "Puntaje", "Mínimo posible", "Máximo posible", "Resultado", "Criterios críticos incumplidos", "Datos por revisar", ...partes.map((p) => `Aporte: ${p}`)],
      ...lista.map((p) => { const e = p.evaluacion; return [p.codigo, p.nombre, p.region, p.tipo, p.fecha, p.evaluador, e.puntaje, e.minimo, e.maximo, nombre[p.resultado], e.alertas.map((a) => `${a.criterio.texto} ${a.respuesta}`).join(" | "), p.problemas.length, ...e.partes.map((x) => redondear(x.aporte, 2))]; }),
    ] },
    { nombre: "Cálculo", anchos: [12, 30, 26, 26, 52, 22, 10, 14, 10, 14], filas: [
      ["Código", "Nombre", "Parte", "Sección", "Criterio", "Respuesta", "Puntos", "Peso efectivo (%)", "Aporte", "Corregido"],
      ...lista.flatMap((p) => p.evaluacion.partes.flatMap((x) => x.secciones.flatMap((s) => s.criterios.map((c) => [
        p.codigo, p.nombre, x.parte.nombre, s.seccion.nombre, c.criterio.texto,
        c.estado === "ok" || c.estado === "noAplica" ? c.respuesta : `${RESPUESTA[c.estado]}${c.crudo ? `: ${c.crudo}` : ""}`,
        c.estado === "ok" ? c.puntos : null, redondear(c.peso, 4), c.aporte === null ? null : redondear(c.aporte, 4), p.correcciones.some((k) => k.columna === c.criterio.columna) ? "Sí" : "",
      ])))),
    ] },
    { nombre: "Por revisar", anchos: [12, 30, 70], filas: [["Código", "Nombre", "Dato por revisar"], ...lista.flatMap((p) => p.problemas.map((x) => [p.codigo, p.nombre, textoProblema(x)]))] },
  ];
}
