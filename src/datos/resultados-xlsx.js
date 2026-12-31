// Tabla de resultados para Excel. Tres hojas: resultados, cálculo por criterio y datos por revisar.
import { resultadosPosibles } from "../dominio/resumen.js";
import { cambioDe } from "../dominio/periodos.js";
import { ESTADO_MEJORA } from "../dominio/mejoras.js";
import { redondear } from "../dominio/util.js";
import { RESPUESTA } from "../textos/estados.js";
import { textoProblema } from "../textos/problemas.js";
import { nombresDe } from "../dominio/ficha.js";

/** @param periodos si los hay, se añaden el periodo, el puntaje anterior y el cambio */
export function hojasDeResultados(lista, ficha, periodos = []) {
  const hay = periodos.length > 0, periodo = (p) => periodos.find((x) => x.id === p.periodo)?.nombre ?? "";
  const nombre = Object.fromEntries(resultadosPosibles(ficha).map((r) => [r.id, r.nombre]));
  const partes = ficha.partes.map((p) => p.nombre);
  return [
    { nombre: "Resultados", anchos: [12, 30, 14, 16, 14, 14, 12, 12, 12, 28, 60, 16, 16, 16], filas: [
      ["Código", "Nombre", nombresDe(ficha).region, nombresDe(ficha).tipo, "Fecha", "Evaluó", "Puntaje", "Mínimo posible", "Máximo posible", "Resultado", "Criterios críticos incumplidos", "Datos por revisar", "Origen", ...partes.map((p) => `Aporte: ${p}`), ...(hay ? ["Periodo", "Puntaje anterior", "Cambio del puntaje"] : [])],
      ...lista.map((p) => { const e = p.evaluacion; return [p.codigo, p.nombre, p.region, p.tipo, p.fecha, p.evaluador, e.puntaje, e.minimo, e.maximo, nombre[p.resultado], e.alertas.map((a) => `${a.criterio.texto} ${a.respuesta}`).join(" | "), p.problemas.length, p.manual ? "Registro a mano" : "Archivo", ...ficha.partes.map((_, i) => (e.partes[i] ? redondear(e.partes[i].aporte, 2) : null)), ...(hay ? [periodo(p), p.anterior?.evaluacion.puntaje ?? null, p.anterior ? cambioDe(p.anterior, p).puntaje : null] : [])]; }),
    ] },
    { nombre: "Cálculo", anchos: [12, 30, 26, 26, 52, 22, 10, 14, 10, 14, 26], filas: [
      ["Código", "Nombre", "Parte", "Sección", "Criterio", "Respuesta", "Puntos", "Peso efectivo (%)", "Aporte", "Corregido", "Escrito en el archivo"],
      ...lista.flatMap((p) => p.evaluacion.partes.flatMap((x) => x.secciones.flatMap((s) => s.criterios.map((c) => [
        p.codigo, p.nombre, x.parte.nombre, s.seccion.nombre, c.criterio.texto,
        c.estado === "ok" || c.estado === "noAplica" ? c.respuesta : `${RESPUESTA[c.estado]}${c.crudo ? `: ${c.crudo}` : ""}`,
        c.estado === "ok" ? c.puntos : null, redondear(c.peso, 4), c.aporte === null ? null : redondear(c.aporte, 4), p.correcciones.some((k) => k.columna === c.criterio.columna) ? "Sí" : "", p.escritos?.[c.criterio.columna] ?? "",
      ])))),
    ] },
    { nombre: "Por revisar", anchos: [12, 30, 70], filas: [["Código", "Nombre", "Dato por revisar"], ...lista.flatMap((p) => p.problemas.map((x) => [p.codigo, p.nombre, textoProblema(x)]))] },
    ...(lista.some((p) => p.plan?.length) ? [{ nombre: "Plan de mejora", anchos: [12, 30, 14, 52, 20, 52, 24, 14, 14, 16, ...(hay ? [14] : [])], filas: [["Código", "Nombre", nombresDe(ficha).region, "Criterio", "Respuesta", "Acción", "Responsable", "Plazo", "Estado", "Puntos que suma", ...(hay ? ["Periodo"] : [])],
      ...lista.flatMap((p) => (p.plan ?? []).map((m) => [p.codigo, p.nombre, p.region, m.texto, m.respuesta, m.accion, m.responsable, m.plazo, ESTADO_MEJORA[m.estado], m.suma, ...(hay ? [periodo(p)] : [])]))] }] : []),
  ];
}
