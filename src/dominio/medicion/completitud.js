// Cuántos registros tienen dato en cada pregunta, entre aquellos a los que correspondía. Funciones puras.
import { redondear } from "../util.js";
import { condicionesDe, enunciado, identificacion, nombreVariable, preguntasDe } from "./estandar.js";
import { traeRegistro, valorDe } from "./evaluar.js";
import { deMedicion } from "./indicador.js";

/** Un dato que falta está por revisar si todavía se puede decidir: el suyo o el de la pregunta que la abre. Los demás ya se dieron por perdidos. */
const abierta = (e, r, v) => !r.codigo || [v.id, ...condicionesDe(e, v).map((c) => c.v)].some((id) => r.abiertas?.has(id) || r.distinto?.includes(id));
/** Una fila por pregunta, sin la identificación. traen: registros de fuentes que la preguntan. aplica = conDato + porRevisar + sinDato. */
export function completitud(e, orden, medicion) {
  const l = deMedicion(orden, medicion).filter((r) => !r.apartado), id = identificacion(e);
  return preguntasDe(e).filter((v) => v !== id).map((v) => {
    const x = { id: v.id, nombre: nombreVariable(v), pregunta: enunciado(e, v), registros: l.length, traen: 0, aplica: 0, conDato: 0, porRevisar: 0, sinDato: 0 };
    for (const r of l) { if (!traeRegistro(r, v.id)) continue; x.traen++; const s = valorDe(e, r, v.id).estado; if (s === "no") continue; x.aplica++; x[s === "dato" ? "conDato" : abierta(e, r, v) ? "porRevisar" : "sinDato"]++; }
    return x;
  });
}
export const pctConDato = (x) => (x.aplica ? `${redondear((100 * x.conDato) / x.aplica, 1).toFixed(1)}\u00a0%` : "");
const ausente = (x) => (x.traen ? "No corresponde" : "No se preguntó");
export const NOTA_COMPLETITUD = "El porcentaje es de los registros a los que correspondía la pregunta, sin los repetidos. Una pregunta que se abre con otra cuenta los registros en los que se abrió y aquellos en los que falta saberlo.";
/** Tabla con una columna por medición. Con más de tres van la primera y las dos últimas. ms: [{ id, nombre }] @returns { filas, nota } o null si nada se preguntó */
export function tablaDeCompletitud(e, orden, ms) {
  const van = ms.length > 3 ? [ms[0], ...ms.slice(-2)] : ms, l = van.map((m) => completitud(e, orden, m.id)); if (!l.length || !l[0].length) return null;
  const parcial = l.some((q) => q.some((x) => x.traen && x.traen < x.registros)), celda = (x) => (x.aplica ? `${pctConDato(x)}\n${x.conDato} de ${x.aplica}${x.traen < x.registros ? " *" : ""}` : ausente(x));
  return { filas: [["Pregunta", ...van.map((m) => m.nombre)], ...l[0].map((q, k) => [q.pregunta && q.pregunta !== q.nombre ? `${q.nombre}\n${q.pregunta}` : q.nombre, ...l.map((c) => celda(c[k]))])], nota: `${NOTA_COMPLETITUD}${parcial ? " Con un asterisco, alguna fuente de esa medición no trae la pregunta." : ""}` };
}
/** Tabla de una medición con lo que falta en cada pregunta, primero las menos completas. null si no falta nada. */
export function tablaDeFaltantes(e, orden, medicion) {
  const l = completitud(e, orden, medicion).filter((x) => x.conDato < x.aplica).sort((a, b) => a.conDato / a.aplica - b.conDato / b.aplica);
  return l.length ? [["Pregunta", "Registros", "Con dato", "Por revisar", "Sin dato"], ...l.map((x) => [x.nombre, x.aplica, `${x.conDato}\n${pctConDato(x)}`, x.porRevisar, x.sinDato])] : null;
}
