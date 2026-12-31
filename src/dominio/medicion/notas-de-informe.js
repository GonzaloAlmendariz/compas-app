// Notas y repeticiones de un informe con varios indicadores. Funciones puras sobre el objeto de informe().
import { redondear } from "../util.js";

const difiere = (a, b, cambio) => a !== null && b !== null && cambio !== null && Math.abs(redondear(redondear(b, 1) - redondear(a, 1), 1) - redondear(cambio, 1)) > 0.04;
/** Si el cambio que se muestra no es la resta de las dos cifras redondeadas. Quien haga la resta a mano lo notará. */
export const cambioPorRedondeo = (m) => Boolean(m.dos) && difiere(m.primera.cifra, m.ultima.cifra, m.cambio);
export const notaDeRedondeo = (M) => (M.indicadores.some((m) => cambioPorRedondeo(m)) ? "Los cambios se calculan con las cifras completas. Por eso pueden diferir en una décima de la resta de las cifras que se muestran." : "");

/**
 * Las preguntas de un indicador, sin las que otro anterior ya mostró con las mismas respuestas y la misma base.
 * @returns { nuevas: [pregunta], nota } nota: dónde están las demás
 */
export function preguntasSinRepetir(M, m) {
  const antes = M.indicadores.slice(0, Math.max(0, M.indicadores.findIndex((x) => x.id === m.id))), donde = (q) => antes.find((x) => x.preguntas.some((y) => JSON.stringify(y) === JSON.stringify(q)));
  const nuevas = m.preguntas.filter((q) => !donde(q)), vistas = m.preguntas.filter(donde);
  return { nuevas, nota: vistas.map((q) => `Las respuestas a "${q.pregunta}" están en la parte de "${donde(q).indicador}".`).join(" ") };
}
