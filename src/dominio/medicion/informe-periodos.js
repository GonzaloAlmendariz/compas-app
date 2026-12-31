// Cifras por periodo de los informes de un registro continuo: las mismas del tablero, listas para un gráfico y una tabla. Funciones puras.
//
// 1. Lo que se acumula (conteo o suma) lleva, en cada periodo, lo nuevo y lo que ya había. La meta es del total.
//    En un conteo sin repetir, lo nuevo es quien aparece por primera vez: la cifra del periodo incluye a quien ya estuvo en otro.
// 2. Lo demás lleva la cifra de cada periodo, que no se suma con la de los otros.
import { mayuscula } from "../util.js";
import { fechaEnTexto } from "./fechas.js";
import { sinRepetir } from "./estandar.js";
import { inicioDe, PASOS, porPeriodo } from "./tablero.js";

const DEL_PASO = { semana: ["la semana", "La última semana"], mes: ["el mes", "El último mes"], trimestre: ["el trimestre", "El último trimestre"], anio: ["el año", "El último año"] };
/** Los periodos que dejan más de una columna con esas fechas. */
export const pasosPosibles = (alcance) => (alcance ? PASOS.filter((p) => inicioDe(p.id, alcance.desde) !== inicioDe(p.id, alcance.hasta)) : []);
/** El periodo que eligió el equipo, si con las fechas de hoy todavía deja más de una columna. "" si es automático. */
export const pasoElegido = (e, alcance) => (pasosPosibles(alcance).some((p) => p.id === e.informe?.periodo) ? e.informe.periodo : "");
export const alcanceEnTexto = (alcance) => (alcance ? `Registros del ${fechaEnTexto(alcance.desde)} al ${fechaEnTexto(alcance.hasta)}.` : "");

/**
 * @param registros los de la medición continua @param i indicador, que es también el de e @param alcance { desde, hasta }
 * @returns { paso, nombre: "Mes", enPaso: "En el mes", acumula, apila, sinFecha, serie: [{ corto, nombre, v: resultado del periodo, antes, nuevo, total }] } o null si no hay dos periodos.
 * apila: false si algún periodo resta, porque una parte negativa no se puede apilar
 */
export function evolucionDe(e, registros, i, alcance) {
  const p = porPeriodo(e, registros, i, pasoElegido(e, alcance)); if (!p || p.periodos.length < 2) return null;
  const anio = (x) => x.nombre.slice(-4), varios = anio(p.periodos[0]) !== anio(p.periodos.at(-1)), acumula = p.periodos[0].acumulada !== null;
  const serie = p.periodos.map((x, k) => ({ corto: varios && p.paso !== "anio" && (!k || anio(x) !== anio(p.periodos[k - 1])) ? `${x.corto} ${anio(x)}` : x.corto, nombre: x.nombre, v: x.propia, antes: acumula ? p.periodos[k - 1]?.acumulada.cifra ?? 0 : null, total: acumula ? x.acumulada.cifra : null })).map((x) => ({ ...x, nuevo: !acumula ? null : sinRepetir(i) ? (x.total ?? 0) - x.antes : x.v.cifra ?? 0 }));
  return { paso: p.paso, nombre: PASOS.find((x) => x.id === p.paso).nombre, enPaso: sinRepetir(i) ? "Por primera vez" : `En ${DEL_PASO[p.paso][0]}`, sinRepetir: sinRepetir(i), acumula, apila: acumula && serie.every((x) => !(x.v.cifra < 0)), sinFecha: p.sinFecha, serie };
}

/**
 * Todos los indicadores del informe por periodo, con la forma de una tabla del panorama: una fila por periodo y el total al final.
 * @param l resultados de los indicadores @returns null si ninguno tiene periodos
 */
export function tablaPorPeriodo(l, alcance, uno, varios) {
  const van = l.filter((m) => m.periodos), p = van[0]?.periodos; if (!p) return null;
  const hay = (f) => van.some((m) => f(m.periodos)), n = p.sinFecha, plural = { semana: "cada semana", mes: "cada mes", trimestre: "cada trimestre", anio: "cada año" }[p.paso];
  return {
    id: "periodos", cruce: p.nombre, medicion: "", indicadores: van, pocos: false, niveles: false, periodos: true,
    filas: p.serie.map((x, k) => ({ nombre: mayuscula(x.nombre).replace(/ (?=\d{4}$)/, "\u00a0"), celdas: van.map((m) => { const { v } = m.periodos.serie[k]; return v.cifra === null ? null : { v, pocos: false, nivel: null }; }) })),
    nota: [alcanceEnTexto(alcance), inicioDe(p.paso, alcance.hasta) === inicioDe(p.paso, alcance.hasta + 1) && `${DEL_PASO[p.paso][1]} puede estar incompleto.`.replace(/(semana puede estar incomplet)o/, "$1a"),
      hay((x) => x.acumula && !x.sinRepetir) && `Un conteo o una suma lleva lo nuevo de ${plural}.`, hay((x) => !x.acumula) && `Un porcentaje, un promedio o una razón es el de ${plural} y no se suma.`,
      hay((x) => x.sinRepetir) && "Un conteo sin repetir incluye en cada periodo a quien ya estuvo en otro, y no se suma.",
      n > 0 && `${n} ${n === 1 ? `${uno} sin fecha entra solo en el total.` : `${varios} sin fecha entran solo en el total.`}`].filter(Boolean).join(" "),
  };
}
