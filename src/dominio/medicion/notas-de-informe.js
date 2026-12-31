// Notas y repeticiones de un informe con varios indicadores. Funciones puras sobre el objeto de informe().
import { redondear } from "../util.js";
import { enLista } from "./estandar.js";

const difiere = (a, b, cambio) => a !== null && b !== null && cambio !== null && Math.abs(redondear(redondear(b, 1) - redondear(a, 1), 1) - redondear(cambio, 1)) > 0.04;
/** Si el cambio que se muestra no es la resta de las dos cifras redondeadas. Quien haga la resta a mano lo notará. */
export const cambioPorRedondeo = (m) => Boolean(m.dos) && difiere(m.primera.cifra, m.ultima.cifra, m.cambio);
export const notaDeRedondeo = (M) => (M.indicadores.some((m) => cambioPorRedondeo(m)) ? "Los cambios se calculan con las cifras completas. Por eso pueden diferir en una décima de la resta de las cifras que se muestran." : "");

/** Con varios indicadores, qué tablas de uno van en su anexo. Vacío si el informe es de un solo indicador o no tiene ninguna. */
export function detalleEnAnexo(M, m) {
  const l = M.varias ? [m.grupos && "la comparación entre grupos", m.porFuente.length && "el efecto de cada fuente en la cifra", m.pasos && "los registros en cada paso de la cuenta", m.mismos && `los ${m.varios} en ambas mediciones`].filter(Boolean) : [], t = enLista(l);
  return l.length ? `${t[0].toUpperCase()}${t.slice(1)} ${l.length === 1 && /^(el|la) /.test(t) ? "está" : "están"} en "${tituloDeAnexo(m)}".` : "";
}
/** Los límites de un indicador sin los rangos, que ya están en el recuadro "Registros sin resolver" de su página. */
export const limitesAparte = (m) => m.limites.slice(m.porCompletar.filter(Boolean).length);
export const tituloDeAnexo = (m) => `Anexo. ${m.indicador}`;

/**
 * Las preguntas de un indicador, sin las que otro anterior ya mostró con las mismas respuestas y la misma base.
 * @returns { nuevas: [pregunta], nota } nota: dónde están las demás
 */
export function preguntasSinRepetir(M, m) {
  const antes = M.indicadores.slice(0, Math.max(0, M.indicadores.findIndex((x) => x.id === m.id))), donde = (q) => antes.find((x) => x.preguntas.some((y) => JSON.stringify(y) === JSON.stringify(q)));
  const nuevas = m.preguntas.filter((q) => !donde(q)), vistas = m.preguntas.filter(donde);
  return { nuevas, nota: vistas.map((q) => `Las respuestas a "${q.pregunta}" están en la parte de "${donde(q).indicador}".`).join(" ") };
}
