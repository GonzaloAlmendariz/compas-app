// Los tableros: el automático, que se arma solo con lo que tenga el estudio, y los propios. Los dos son la misma lista de secciones con cuadros. Funciones puras.
//
// 1. El automático no se guarda: se vuelve a armar cada vez, así que una pregunta o un indicador nuevos aparecen sin hacer nada.
// 2. Un tablero propio es del estudio y puede empezar como copia del automático. Cambiarlo no toca el automático ni las definiciones.
// 3. Una sección reparte sus cuadros en columnas del mismo ancho. Una fila incompleta deja libre su lugar: ningún cuadro se estira.
import { limpio } from "../util.js";
import { calculables } from "./crear-indicador.js";
import { MEDICION, REPARTO, TIEMPO, cuadro, cuadroCon } from "./cuadros.js";
import { conOpciones, esNumero, fechaDelRegistro, nombreVariable, seAcumula, usos, variableDe } from "./estandar.js";
import { medidaDe } from "./evolucion.js";
import { categoriasDe, crucesDe } from "./indicador.js";
import { conPuntos } from "./puntos.js";
import { PASOS, tablero } from "./tablero.js";

/** Un cuestionario largo no cabe en el tablero: las demás se ven en Resultados. */
export const TOPE = 12;
const POCOS = 3;

/** La cifra que resume una pregunta, si tiene una: su promedio o el porcentaje de "Sí". */
export function resumenDe(e, v) {
  const m = medidaDe(v); if (!m) return null;
  return cuadroCon(e, { clase: "pregunta", de: v.id, cuenta: m.medida === "porcentaje" ? "porcentaje" : m.medida, ...(m.medida === "porcentaje" && { vals: [v.opciones[0].valor] }) });
}
/** Todas las preguntas con resultados que se pueden contar, salvo la fecha con que se ordenan. */
const contables = (e) => calculables(e).filter((v) => conOpciones(v) || (esNumero(v) && v.clase !== "calculada") || v.conserva || v.resume);

/**
 * El tablero que se arma solo: lo principal, que son los indicadores o lo que resume la encuesta, y las respuestas de cada pregunta.
 * @param op medicion, filtro. ver: id de un cruce. paso: un periodo. Los dos vacíos: lo elige la app
 * @returns { principal: [cuadro], respuestas: [cuadro], preguntas: cuántas hay, t: el de tablero.js }
 */
export function automatico(e, orden, op = {}) {
  const t = tablero(e, orden, op), ver = op.ver ?? "", vista = { medicion: t.medicion, filtro: op.filtro }, tiempo = Boolean(t.fechas) && !ver, paso = tiempo && op.paso ? { paso: op.paso } : {}, pasa = (b) => !cuadro(e, orden, b, vista).falta;
  const preguntas = contables(e).filter((v) => v.id !== ver && v !== fechaDelRegistro(e) && pasa({ clase: "pregunta", de: v.id, cuenta: REPARTO })), cambia = (b) => { const y = { ...b, por: ver || (tiempo ? TIEMPO : ""), ...paso }, x = y.por && cuadro(e, orden, y, vista); return x && !x.falta && x.eje.length > 1 ? y : b; };
  const indicadores = t.tarjetas.map(({ indicador: i, forma, grupo }) => ({ clase: "indicador", de: i.id, cuenta: "", por: forma === "periodos" ? TIEMPO : forma === "mediciones" ? MEDICION : forma === "grupos" ? grupo : "", ...(forma === "periodos" && paso) })), usadas = indicadores.length ? usos(e, false) : new Map();
  const escala = (v) => medidaDe(v)?.medida !== "porcentaje" && medidaDe(v)?.limites && !v.unidad; // una satisfacción o una puntuación dicen más que cuántos respondieron
  const deLaEncuesta = () => { const registros = { ...cambia({ clase: "registros", de: "", cuenta: "registros", por: "" }), acumula: false }, lista = preguntas.filter((v) => !usadas.get(v.id)?.some((u) => u.tipo === "indicador")).map((v) => ({ v, b: resumenDe(e, v) })).filter(({ b }) => b && pasa(b)).sort((x, y) => (y.b.cuenta === "puntos") - (x.b.cuenta === "puntos") || Boolean(escala(y.v)) - Boolean(escala(x.v))).slice(0, 5), l = lista.map(({ b }) => cambia(b)); return lista.length && escala(lista[0].v) ? [l[0], registros, ...l.slice(1)] : [registros, ...l]; };
  const principal = indicadores.length < POCOS ? [...indicadores, ...deLaEncuesta()].slice(0, 6) : indicadores; // con uno o dos indicadores, los acompaña lo que resume las demás preguntas
  const respuestas = preguntas.slice(0, TOPE).map((v) => ({ clase: "pregunta", de: v.id, cuenta: ver && esNumero(v) ? "promedio" : REPARTO, por: ver }));
  return { principal, respuestas, preguntas: preguntas.length, t };
}

const A_UN_LADO = 4; // cifras que acompañan a la principal
/** Una copia del automático, para empezar un tablero propio: lo principal con sus cifras al lado, cómo cambia cada una y las respuestas. id(): un identificador nuevo. */
export function desdeAutomatico({ principal: [uno, ...otros], respuestas }, id) {
  const seccion = (titulo, columnas, cuadros, mas) => ({ id: id(), titulo, columnas, ...mas, cuadros: cuadros.map((b) => ({ ...b, id: id() })) }), cambian = otros.filter((b) => b.por);
  return [uno && seccion("", 3, [uno, ...otros.slice(0, A_UN_LADO).map(({ paso, ...b }) => ({ ...b, por: "" }))], otros.length > 0 && { destaca: true }), cambian.length && seccion("Evolución y grupos", [1, 2, 4].includes(cambian.length) ? 2 : 3, cambian), respuestas.length && seccion("Respuestas por pregunta", 3, respuestas)].filter(Boolean);
}
export const copiaDe = (secciones, id) => secciones.map((s) => ({ ...s, id: id(), cuadros: s.cuadros.map((b) => ({ ...b, id: id() })) }));
export const nombreDeTablero = (t) => limpio(t.nombre) || "Tablero sin nombre";
/** Nombre que no repite el de otro tablero: "Tablero 2". */
export function nombreLibre(e, base = "Mi tablero") { const ya = new Set((e.tableros ?? []).map((t) => limpio(t.nombre).toLowerCase())); let n = 1, x = base; while (ya.has(x.toLowerCase())) x = `${base} ${++n}`; return x; }

/* Cambios de un tablero. Cada uno devuelve la lista nueva de secciones. */
export const enCuadro = (secciones, id, f) => secciones.map((s) => (s.cuadros.some((b) => b.id === id) ? { ...s, cuadros: s.cuadros.map((b) => (b.id === id ? f(b) : b)) } : s));
export const sinCuadro = (secciones, id) => secciones.map((s) => ({ ...s, cuadros: s.cuadros.filter((b) => b.id !== id) }));
export const conCuadro = (secciones, seccion, b, tras = null) => secciones.map((s) => { if (s.id !== seccion) return s; const k = s.cuadros.findIndex((x) => x.id === tras); return { ...s, cuadros: k < 0 ? [...s.cuadros, b] : s.cuadros.toSpliced(k + 1, 0, b) }; });
/** Lleva un cuadro al lugar de otro, o al final de una sección si ante es null. */
export function llevar(secciones, id, seccion, ante = null) {
  const b = secciones.flatMap((s) => s.cuadros).find((x) => x.id === id); if (!b || id === ante) return secciones;
  const de = secciones.find((s) => s.id === seccion), adelante = ante && de.cuadros.findIndex((x) => x.id === id) >= 0 && de.cuadros.findIndex((x) => x.id === id) < de.cuadros.findIndex((x) => x.id === ante);
  return sinCuadro(secciones, id).map((s) => { if (s.id !== seccion) return s; const k = ante ? s.cuadros.findIndex((x) => x.id === ante) : -1; return { ...s, cuadros: k < 0 ? [...s.cuadros, b] : s.cuadros.toSpliced(k + (adelante ? 1 : 0), 0, b) }; });
}
/** Un lugar antes o después. En el extremo de una sección pasa a la vecina. null si no hay a dónde. */
export function mover(secciones, id, d) {
  const n = secciones.findIndex((s) => s.cuadros.some((b) => b.id === id)), s = secciones[n], k = s.cuadros.findIndex((b) => b.id === id), otro = s.cuadros[k + d];
  if (otro) return llevar(secciones, id, s.id, otro.id); const vecina = secciones[n + d]; if (!vecina) return null;
  return llevar(secciones, id, vecina.id, d < 0 ? null : vecina.cuadros[0]?.id ?? null);
}
export const moverSeccion = (secciones, id, d) => { const k = secciones.findIndex((s) => s.id === id), l = [...secciones]; if (!l[k + d]) return null; [l[k], l[k + d]] = [l[k + d], l[k]]; return l; };

/** Cruces con que se ofrece separar un dato: los del estudio o, si no marcó ninguno, las primeras preguntas con pocas respuestas. */
function separan(e, menos) { const l = crucesDe(e).filter((c) => c.id !== menos); return (l.length ? l : e.variables.filter((v) => v.clase === "opciones" && v.id !== menos && categoriasDe(e, v.id).length <= 6).map((v) => ({ id: v.id, nombre: nombreVariable(v) }))).slice(0, 3); }
/** Las vistas que se ofrecen para un dato, cada una con una frase que entiende cualquiera. Solo las que dan un resultado. @returns [{ frase, cuadro }] */
export function sugerencias(e, orden, { clase, de = "" }, op = {}) {
  const v = clase === "pregunta" ? variableDe(e, de) : null, i = clase === "indicador" ? e.indicadores.find((x) => x.id === de) : null, l = [], va = (frase, b) => l.push({ frase, cuadro: b });
  const resumen = v ? resumenDe(e, v) ?? (esNumero(v) ? cuadroCon(e, { clase, de, cuenta: "promedio" }) : conPuntos(v) && v.clase === "opciones" ? cuadroCon(e, { clase, de, cuenta: "puntos" }) : null) : cuadroCon(e, { clase, de }), grupos = separan(e, de), periodo = (b) => `Por ${PASOS.find((p) => p.id === cuadro(e, orden, b, op).paso)?.nombre.toLowerCase() ?? "periodo"}`;
  if (v) { va(conOpciones(v) ? "Cuántos dieron cada respuesta" : "Cómo se reparten los valores", cuadroCon(e, { clase, de })); if (conOpciones(v) && v.clase === "opciones") va("En una sola barra", { ...cuadroCon(e, { clase, de }), forma: "apiladas" }); }
  if (resumen) {
    va(i || !v ? "Solo la cifra" : resumen.cuenta === "porcentaje" ? "Solo el porcentaje" : "Solo el promedio", resumen); const t = { ...resumen, por: TIEMPO };
    const suma = i ? seAcumula(i) : !v, junto = `Acumulado ${periodo(t).toLowerCase()}`;
    va(periodo(t), suma ? { ...t, acumula: false } : t); if (suma) { va(junto, t); va(`${junto}, en una línea`, { ...t, forma: "linea" }); } va("Por medición", { ...resumen, por: MEDICION });
  }
  for (const c of grupos) if (v && conOpciones(v)) va(`Por ${c.nombre.toLowerCase()}`, { ...cuadroCon(e, { clase, de }), por: c.id }); else if (resumen) va(`Por ${c.nombre.toLowerCase()}`, { ...resumen, por: c.id });
  const c = grupos[0]; if (resumen && c && categoriasDe(e, c.id).length <= 4) { const t = { ...resumen, por: TIEMPO, serie: c.id, forma: "linea", ...(!v && { acumula: false }) }; va(`${periodo(t)}, cada ${c.nombre.toLowerCase()} aparte`, t); }
  return l.filter(({ cuadro: b }) => { const x = cuadro(e, orden, b, op); return !x.falta && (!b.por || x.eje.length > 1) && (!b.forma || x.forma === b.forma); });
}
