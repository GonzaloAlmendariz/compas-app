// Valores de referencia: cifras de otra fuente, como una encuesta nacional, que el equipo pone junto a las del estudio. Funciones puras.
//
// estudio.informe.referencias = [{ id, indicador, medicion, valor, fuente }]. medicion vacía: la última. El valor lo escribe el equipo.
// La app resta y no dice si las dos cifras se pueden comparar: no sabe cómo se obtuvo la otra.
import { idDesde, limpio, numero, redondear } from "../util.js";

const signo = (x) => { const r = redondear(x, 1); return `${r > 0 ? "+" : r < 0 ? "\u2212" : ""}${Math.abs(r).toFixed(1)}`; };
export const NOTA_REFERENCIA = "El equipo tomó estos valores de otra fuente. Antes de comparar, hay que ver si esa fuente cuenta lo mismo, en la misma población y en las mismas fechas.";
/** Las que tienen un número y un indicador que existe. */
export function referenciasDe(e) {
  const hay = new Set(e.indicadores.map((i) => i.id)), l = Array.isArray(e.informe?.referencias) ? e.informe.referencias : [];
  return l.filter((x) => hay.has(x?.indicador) && numero(x.valor) !== null).map((x) => ({ id: String(x.id), indicador: x.indicador, medicion: limpio(x.medicion), valor: numero(x.valor), fuente: limpio(x.fuente) }));
}
export const nuevaReferencia = (l, indicador) => [...l, { id: idDesde("referencia", l.map((x) => x.id)), indicador, medicion: "", valor: "", fuente: "" }];
/** Filas para el informe, en el orden de los indicadores. m.indicadores: los del informe */
export const conReferencias = (m, e) => m.indicadores.flatMap((x) => referenciasDe(e).filter((r) => r.indicador === x.id).flatMap((r) => {
  const v = r.medicion ? x.mediciones.find((y) => y.id === r.medicion) : x.ultima; if (!v || v.cifra === null) return [];
  return [{ indicador: x.indicador, medicion: v.nombre, cifra: x.pc(v.cifra), base: x.base(v), valor: x.pc(r.valor), diferencia: signo(v.cifra - r.valor), unidad: x.notaCambio, fuente: r.fuente || "Fuente sin indicar" }];
}));
/** La primera fila es la cabecera. */
export const filasDeReferencias = (l) => [["Indicador", "Estudio", "Referencia", "Diferencia", "Fuente de la referencia"], ...l.map((x) => [x.indicador, `${x.cifra}\n${x.medicion}, ${x.base}`, x.valor, `${x.diferencia}${x.unidad ? `\n${x.unidad}` : ""}`, x.fuente])];
