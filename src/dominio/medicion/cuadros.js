// Un cuadro del tablero: qué se cuenta, por qué se separa y con qué forma se ve. Lo usan el tablero automático, los propios y su presentación. Funciones puras.
//
// 1. Un cuadro guarda solo lo que se eligió. Las cifras se calculan con los registros de ahora, así que nunca quedan atrás.
// 2. La cifra de una pregunta es la misma que daría un indicador: se arma uno con crear-indicador.js y se cuenta igual. No se guarda en el estudio.
// 3. Solo se ofrecen las formas que dicen la verdad con esos datos: no se apila lo que suma más de 100 % ni se une con una línea lo que no es tiempo.
// 4. Un cuadro cuya pregunta ya no existe lo dice. No muestra otra cosa en su lugar.
import { limpio } from "../util.js";
import { contar as contarN, corto } from "../../textos/formatos.js";
import { conPuntaje, cuentasPara, indicadorCon, respuestasAltas, TODOS } from "./crear-indicador.js";
import { enDatos } from "./en-datos.js";
import { MEDICIONES, cifraEnTexto, conIndicador, conOpciones, escalaDe, esNumero, esPct, faltaEn, hayMeta, nombreIndicador, nombreVariable, seAcumula, sinRepetir, tramosDe, trae, unidadDe, variableDe } from "./estandar.js";
import { valorDe } from "./evaluar.js";
import { casosEnTexto, categoriasDe, contar, crucesDe, loQueFalta } from "./indicador.js";
import { categoria } from "./ordenar.js";
import { pesador, ponderada } from "./pesos.js";
import { tramoEnTexto } from "./por-pregunta.js";
import { conPuntos, limitesPuntos } from "./puntos.js";
import { enPeriodos, PASOS } from "./tablero.js";

/** Formas en que se ve un cuadro. */
export const FORMAS = { cifra: "Cifra", barras: "Barras", columnas: "Columnas", linea: "Línea", apiladas: "Barra completa", tabla: "Tabla" };
/** Cuántas series distingue el color, y cuántos tonos de una escala. */
export const SERIES = 4, TONOS = 7;
export const TIEMPO = "#tiempo", MEDICION = "#medicion", REPARTO = "reparto";
const EN_LINEA = 24, EN_COLUMNAS = 12, EN_APILADAS = 12;

/** Las cuentas que admite el dato de un cuadro. Las que relacionan dos cantidades son de un indicador. */
export function cuentasDe(e, b) {
  if (b.clase === "registros") return cuentasPara(e, TODOS);
  const v = b.clase === "pregunta" && variableDe(e, b.de); if (!v) return [];
  return [{ id: REPARTO, nombre: conOpciones(v) ? "Todas las respuestas" : "Cómo se reparten los valores" }, ...cuentasPara(e, b.de).filter((c) => c.id !== "parte" && c.id !== "razon")];
}
/** Preguntas que separan los registros en grupos: las que ya son un cruce y las demás con una sola respuesta. */
export const gruposPara = (e) => { const ya = crucesDe(e), ids = new Set(ya.map((c) => c.id)); return [...ya, ...e.variables.filter((v) => !ids.has(v.id) && (v.clase === "opciones" || (v.clase === "entero" && esNumero(v) && tramosDe(v).length > 1))).map((v) => ({ id: v.id, nombre: nombreVariable(v) }))]; };
const esGrupo = (e, id) => id === "grupo" ? crucesDe(e).some((c) => c.id === id) : gruposPara(e).some((c) => c.id === id);
const nombreDeGrupo = (e, id) => gruposPara(e).find((c) => c.id === id)?.nombre ?? "";

/** Un cuadro nuevo con lo que mejor le va a su dato. */
export function cuadroCon(e, x) {
  const v = x.clase === "pregunta" ? variableDe(e, x.de) : null, cuenta = x.cuenta ?? (x.clase === "registros" ? "registros" : v ? REPARTO : ""), b = { clase: x.clase, de: x.de ?? "", cuenta, por: "", ...x };
  if (v && conOpciones(v) && (cuenta === "porcentaje" || cuenta === "conteo") && !b.vals) b.vals = respuestasAltas(v).length ? respuestasAltas(v) : v.opciones.slice(0, 1).map((o) => o.valor);
  if (v && esNumero(v) && cuenta === "porcentaje" && typeof b.n !== "number") { b.op = ">="; b.n = Math.round(((v.minimo ?? 0) + (v.maximo ?? 0)) / 2); }
  return b;
}

/** El estudio y el indicador con que se cuenta un cuadro de una sola cifra: { w, i } o { falta }. */
function indicadorDe(e, b) {
  if (b.clase === "indicador") { const i = e.indicadores.find((x) => x.id === b.de); if (!i) return { falta: "El indicador de este cuadro ya no está en el estudio." }; const t = faltaEn(e, i); return t ? { falta: `"${nombreIndicador(i)}" está por completar. ${t}.` } : { w: conIndicador(e, i.id) }; }
  const v = b.clase === "pregunta" ? b.de : TODOS, x = { v, cuenta: b.cuenta, vals: b.vals ?? [], op: b.op ?? ">=", n: b.n ?? null }, { e: con, calculo } = conPuntaje(e, x), i = { ...indicadorCon(con, { ...x, calculo }), id: "#cuadro" }, t = faltaEn(con, i);
  return t ? { falta: b.clase === "pregunta" && conOpciones(variableDe(e, v)) ? "Falta marcar qué respuestas cuentan." : `${t}.` } : { w: conIndicador({ ...con, indicadores: [i] }, i.id) };
}
/** Cuántos registros dan cada respuesta: { con, sinDato, no, partes: [{ n, pct }] } en el orden de las opciones. */
export function repartir(e, registros, v) {
  const peso = pesador(e), n = v.opciones.map(() => 0), w = v.opciones.map(() => 0); let con = 0, pesan = 0, sinDato = 0, no = 0;
  for (const r of registros) {
    if (r.apartado || !(v.clase === "calculada" || v.resume || v.base || trae(r.fuente, v.id) || r.aportes?.[v.id])) continue;
    const d = valorDe(e, r, v.id), p = peso(r); if (d.estado === "no") { no++; continue; } if (d.estado !== "dato") { sinDato++; continue; } if (p === null) continue;
    con++; pesan += p; const suyas = v.clase === "multiple" ? d.x.split(" ") : [d.x]; v.opciones.forEach((o, k) => { if (suyas.includes(o.valor)) { n[k]++; w[k] += p; } });
  }
  return { con, sinDato, no, partes: n.map((y, k) => ({ n: y, pct: pesan ? (100 * w[k]) / pesan : null })) };
}

/** Las partes en que se separan los registros: [{ nombre, corto, registros }]. Un grupo sin registros no aparece; un periodo vacío sí. */
function separar(e, { suyos, todos }, por, paso) {
  if (por === TIEMPO) { const p = enPeriodos(e, suyos, paso); return p ? { paso: p.paso, sinFecha: p.sinFecha, partes: p.periodos } : { falta: "Ningún registro tiene la fecha con que se separa." }; }
  if (por === MEDICION) return { partes: MEDICIONES.map((m) => ({ nombre: m.nombre, corto: m.nombre, registros: todos.filter((r) => r.medicion === m.id) })).filter((x) => x.registros.length) };
  return { partes: [...categoriasDe(e, por), null].map((n) => ({ nombre: n ?? "Sin dato", corto: n ?? "Sin dato", registros: suyos.filter((r) => categoria(e, r, por) === n) })).filter((x) => x.registros.length) };
}
const comparados = new WeakMap();
/** Con las mismas respuestas y el mismo cuadro, la cuenta no se repite al escribir un título. */
export function cuadro(e, orden, b, op = {}) {
  if (!comparados.has(orden)) comparados.set(orden, new Map()); const de = comparados.get(orden), { id, titulo, nota, texto, ...x } = b, k = JSON.stringify([x, op.medicion, op.filtro]);
  if (!de.has(k)) de.set(k, calcular(e, orden, x, op)); const y = de.get(k); return y.falta ? { ...y, titulo: limpio(titulo) || y.titulo } : { ...y, titulo: limpio(titulo) || y.titulo, propio: Boolean(limpio(titulo)), nota: limpio(nota) };
}
/**
 * @param b { clase: "indicador" | "pregunta" | "registros" | "texto", de, cuenta, vals, op, n, por: "" | TIEMPO | MEDICION | id, paso, serie: id, solo: { id, nombre }, forma, orden: "" | "mayor" | "menor", acumula }
 * @returns { falta, titulo } si no se puede calcular. Si no: { titulo, detalle, base, forma, formas, eje: [{ nombre, corto }], series: [nombre], valores: [[número o null por serie]], casos: [[n]],
 *   tonos: "serie" | "escala", escala, pct, total, indicador, w, notas, paso, serieDeTablero }
 */
function calcular(e, orden, b, { medicion, filtro = null } = {}) {
  if (b.clase === "texto") return { texto: true, titulo: "", formas: [], forma: "texto" };
  const v = b.clase === "pregunta" ? variableDe(e, b.de) : null, i0 = b.clase === "indicador" ? e.indicadores.find((i) => i.id === b.de) : null, titulo = i0 ? nombreIndicador(i0) : v ? nombreVariable(v) : (limpio(e.varios) || "registros").replace(/^./, (c) => c.toUpperCase());
  if (b.clase === "pregunta" && !v) return { titulo: "Sin pregunta", falta: "La pregunta de este cuadro ya no está en el estudio." };
  const mal = (falta) => ({ titulo, falta });
  if (b.por && b.por !== TIEMPO && b.por !== MEDICION && !esGrupo(e, b.por)) return mal("La pregunta que separa este cuadro ya no está en el estudio.");
  if (b.serie && !esGrupo(e, b.serie)) return mal("La pregunta que compara este cuadro ya no está en el estudio.");
  const m = medicion ?? MEDICIONES.filter((x) => orden.registros.some((r) => r.medicion === x.id)).at(-1)?.id, solo = b.solo && (b.solo.id === "grupo" || variableDe(e, b.solo.id)) ? b.solo : null;
  if (b.solo && !solo) return mal("La pregunta que filtra este cuadro ya no está en el estudio.");
  const todos = orden.registros.filter((r) => !r.apartado && [filtro, solo].every((f) => !f || categoria(e, r, f.id) === f.nombre)), suyos = todos.filter((r) => r.medicion === m);
  if (!suyos.length) return mal(solo ? `Ningún registro tiene "${solo.nombre}".` : "Sin registros.");
  const s = b.por ? separar(e, { suyos, todos }, b.por, b.paso ?? "") : { partes: [] }; if (s.falta) return mal(s.falta);
  const porTexto = !b.por ? "" : b.por === TIEMPO ? `por ${PASOS.find((p) => p.id === s.paso).nombre.toLowerCase()}` : b.por === MEDICION ? "por medición" : `por ${enFrase(nombreDeGrupo(e, b.por))}`, notas = [solo && `solo "${solo.nombre}"`, s.sinFecha > 0 && `${contarN(s.sinFecha, e.uno || "registro", e.varios || "registros")} sin fecha`].filter(Boolean);
  const comun = { titulo, notas, paso: s.paso ?? "", medicion: m };
  return v && b.cuenta === REPARTO ? deReparto(e, orden, b, v, { suyos, s, porTexto, comun, mal }) : deCifra(e, b, { parte: Boolean(filtro || solo), suyos, todos, s, porTexto, comun, mal });
}
const enFrase = (t) => t.replace(/^\p{Lu}(?=\p{Ll})/u, (l) => l.toLowerCase());
const elegir = (formas, pedida) => (formas.includes(pedida) ? pedida : formas[0]);
/** De mayor a menor, o al revés. Solo en lo que no tiene un orden propio. */
function conOrden(x, orden) {
  if (!orden) return x; const de = (k) => x.valores[k][0] ?? -Infinity, l = x.eje.map((_, k) => k).sort((a, b) => (orden === "mayor" ? de(b) - de(a) : de(a) - de(b)));
  return { ...x, eje: l.map((k) => x.eje[k]), valores: l.map((k) => x.valores[k]), casos: l.map((k) => x.casos[k]), ...(x.cuantos && { cuantos: l.map((k) => x.cuantos[k]) }) };
}

function deReparto(e, orden, b, v, { suyos, s, porTexto, comun, mal }) {
  const base = (n) => `${n} con dato`, cien = { minimo: 0, maximo: 100 };
  if (!conOpciones(v)) {
    if (!esNumero(v)) return mal("Una fecha o un texto no se reparte en barras.");
    if (b.por) return mal("Para separar un número, elige su promedio, su suma o su mediana.");
    if (ponderada(e, comun.medicion)) return mal("Con pesos de muestreo, un número se resume con su promedio o su mediana.");
    const d = enDatos(e, { ...orden, registros: suyos }, comun.medicion, v); if (!d.con) return mal("Nadie respondió esta pregunta todavía.");
    const r = d.filas.map((f) => ({ nombre: tramoEnTexto(f.rotulo), corto: tramoEnTexto(f.rotulo) })), formas = [...(r.length <= EN_COLUMNAS ? ["columnas"] : []), "barras", "tabla"];
    return { ...comun, detalle: "", notas: [...comun.notas, `promedio ${corto(d.numero.promedio, 1)}${v.unidad ? ` ${v.unidad}` : ""}, de ${corto(d.numero.minimo, 1)} a ${corto(d.numero.maximo, 1)}`], base: base(d.con), formas, forma: elegir(formas, b.forma), eje: r, primera: "Valor", series: ["Porcentaje"], valores: d.filas.map((f) => [f.pct]), casos: d.filas.map(() => [d.con]), cuantos: d.filas.map((f) => [f.n]), escala: cien, pct: true, tonos: "serie" };
  }
  const t = repartir(e, suyos, v), varias = v.clase === "multiple", escala = conPuntos(v) && !varias; if (!t.con) return mal("Nadie respondió esta pregunta todavía.");
  const notas = [...comun.notas, varias && "admite varias respuestas", t.sinDato > 0 && `${t.sinDato} sin dato o por revisar`, t.no > 0 && `no correspondía a ${t.no}`].filter(Boolean), sirven = v.opciones.map((o, k) => ({ o, k })).filter(({ o, k }) => !o.sinDato || t.partes[k].n), opciones = sirven.map(({ o }) => ({ nombre: o.rotulo, corto: o.rotulo })), tonos = escala ? "escala" : "serie";
  const x = { ...comun, notas, base: base(t.con), pct: true, escala: cien, tonos }, completa = !varias && opciones.length <= (escala ? TONOS : SERIES);
  if (!b.por) {
    const formas = ["barras", ...(opciones.length <= 7 ? ["columnas"] : []), ...(completa ? ["apiladas"] : []), "tabla"], forma = elegir(formas, b.forma);
    if (forma === "apiladas") return { ...x, detalle: "", formas, forma, primera: "", eje: [{ nombre: "Total", corto: "Total" }], series: opciones.map((o) => o.nombre), valores: [sirven.map(({ k }) => t.partes[k].pct)], casos: [[t.con]], cuantos: [sirven.map(({ k }) => t.partes[k].n)] };
    return conOrden({ ...x, tonos: "serie", detalle: "", formas, forma, primera: "Respuesta", ordenable: true, eje: opciones, series: ["Porcentaje"], valores: sirven.map(({ k }) => [t.partes[k].pct]), casos: sirven.map(() => [t.con]), cuantos: sirven.map(({ k }) => [t.partes[k].n]) }, b.orden);
  }
  const l = s.partes.map((p) => ({ ...p, r: repartir(e, p.registros, v) })).filter((p) => p.r.con || b.por === TIEMPO), pocos = l.length <= SERIES && b.por !== TIEMPO, lineal = b.por === TIEMPO && opciones.length <= SERIES && l.length > 1;
  const formas = [...(completa && l.length <= EN_APILADAS ? ["apiladas"] : []), ...(pocos ? ["barras", ...(opciones.length <= 7 ? ["columnas"] : [])] : []), ...(lineal ? ["linea"] : []), "tabla"], forma = elegir(formas, b.forma);
  const y = { ...x, detalle: porTexto.replace(/^./, (c) => c.toUpperCase()), formas, forma };
  if (forma === "barras" || forma === "columnas") return { ...y, tonos: "serie", primera: "Respuesta", eje: opciones, series: l.map((p) => p.nombre), valores: sirven.map(({ k }) => l.map((p) => p.r.partes[k].pct)), casos: sirven.map(() => l.map((p) => p.r.con)), cuantos: sirven.map(({ k }) => l.map((p) => p.r.partes[k].n)) };
  return { ...y, ...(forma === "linea" && { tonos: "serie" }), primera: b.por === TIEMPO ? "Periodo" : b.por === MEDICION ? "Medición" : nombreDeGrupo(e, b.por), conBase: true, eje: l.map((p) => ({ nombre: p.nombre, corto: p.corto, n: p.r.con })), series: opciones.map((o) => o.nombre), valores: l.map((p) => sirven.map(({ k }) => p.r.partes[k].pct)), casos: l.map((p) => sirven.map(() => p.r.con)), cuantos: l.map((p) => sirven.map(({ k }) => p.r.partes[k].n)) };
}

const CUENTAS = { promedio: "Promedio", mediana: "Mediana", suma: "Suma", puntos: "Promedio de puntos" };
function deCifra(e, b, { parte, suyos, s, porTexto, comun, mal }) {
  const { w, falta } = indicadorDe(e, b); if (falta) return mal(falta);
  const i = w.indicador, de = (l) => contar(w, l, i), total = de(suyos), v = b.clase === "pregunta" ? variableDe(e, b.de) : null, puntos = b.cuenta === "puntos", limites = puntos ? limitesPuntos(v) : ["barra", "estrellas"].includes(v?.forma) && ["promedio", "mediana"].includes(b.cuenta) ? [v.minimo, v.maximo] : null;
  if (total.cifra === null && !b.por) return mal("Sin dato todavía.");
  const respuestas = v && conOpciones(v) && b.vals ? v.opciones.filter((o) => b.vals.includes(o.valor)).map((o) => `"${o.rotulo}"`).join(" o ") : "", que = respuestas ? `${b.cuenta === "conteo" ? "Número" : "Porcentaje"} de ${respuestas}` : b.clase === "pregunta" && b.cuenta === "porcentaje" ? `${b.op === "<=" ? "Hasta" : "Desde"} ${b.n}` : CUENTAS[b.cuenta] ?? (b.cuenta?.startsWith("sin:") ? cuentasPara(e, TODOS).find((c) => c.id === b.cuenta)?.nombre ?? "" : "");
  const unidad = puntos || (limites && !v.unidad) ? `de ${limites[1]} puntos` : esPct(i) || i.tipo === "razon" ? "" : i.tipo === "conteo" ? (b.clase === "registros" ? "" : unidadDe(w, i)) : unidadDe(w, i), simple = i.tipo === "conteo" && !i.cond.length && !sinRepetir(i);
  const base = simple ? "" : (() => { const t = casosEnTexto(e, i, total); return t.includes(" de ") ? t : sinRepetir(i) ? `en ${t}` : `${total.conDato} con dato`; })();
  const x = { ...comun, total, indicador: i, w, unidad, limites, pct: esPct(i), base, detalle: [que, porTexto].filter(Boolean).join(" ").replace(/^./, (c) => c.toUpperCase()), notas: [...comun.notas, total.pendientes > 0 && loQueFalta(total), parte && b.clase === "indicador" && hayMeta(i) && "la meta es del total"].filter(Boolean), tonos: "serie", meta: b.clase === "indicador" && hayMeta(i) && !parte ? i.meta : null, primera: b.por === TIEMPO ? "Periodo" : b.por === MEDICION ? "Medición" : nombreDeGrupo(e, b.por || b.serie) };
  if (!b.por) return { ...x, formas: ["cifra"], forma: "cifra", eje: [], series: [], valores: [], casos: [], escala: null };
  let grupos = [null], nombres = [que || "Cifra"];
  if (b.serie && b.serie !== b.por) {
    nombres = categoriasDe(e, b.serie).filter((n) => s.partes.some((p) => p.registros.some((r) => categoria(e, r, b.serie) === n))); grupos = nombres;
    if (nombres.length > SERIES) return mal(`"${nombreDeGrupo(e, b.serie)}" tiene ${nombres.length} grupos y el color distingue ${SERIES}. Sepáralo o elige otra comparación.`);
    if (!nombres.length) return mal(`Ningún registro dice su "${nombreDeGrupo(e, b.serie)}".`);
  }
  const acumula = b.por === TIEMPO && seAcumula(i) && b.acumula !== false, una = grupos.length === 1 && grupos[0] === null, hasta = grupos.map(() => []), suya = (l, g) => (g === null ? l : l.filter((r) => categoria(e, r, b.serie) === g));
  const partes = s.partes.map((p) => ({ ...p, celdas: grupos.map((g, k) => { const l = suya(p.registros, g), propia = de(l); if (acumula) hasta[k].push(...l); return { propia, acumulada: acumula ? de(hasta[k]) : null }; }) })), ve = (c) => (c.acumulada ?? c.propia).cifra ?? (simple ? 0 : null), llenas = b.por === TIEMPO ? partes : partes.filter((p) => p.celdas.some((c) => c.propia.total));
  if (!llenas.some((p) => p.celdas.some((c) => ve(c) !== null))) return mal("Sin dato todavía.");
  const tiempo = b.por === TIEMPO || b.por === MEDICION, n = llenas.length, formas = [...(tiempo && n > 1 && n <= (una ? 60 : EN_LINEA) ? ["linea"] : []), ...(n * grupos.length <= (una && b.por === TIEMPO ? 60 : EN_COLUMNAS * 2) ? ["columnas"] : []), ...(b.por !== TIEMPO ? ["barras"] : []), "tabla"], propone = b.por === TIEMPO ? (seAcumula(i) ? "columnas" : "linea") : tiempo ? "columnas" : "barras", forma = elegir(formas, b.forma || propone);
  const valores = llenas.map((p) => p.celdas.map(ve)), planos = valores.flat(), escala = limites && (forma === "linea" || limites[0] === 0) ? { minimo: limites[0], maximo: limites[1] } : escalaDe(w, i, [...planos, ...(x.meta !== null && grupos.length === 1 && forma !== "barras" ? [x.meta] : [])]);
  const plana = una && acumula && !planos.some((y) => y < 0), nuevo = (k) => (sinRepetir(i) ? (valores[k][0] ?? 0) - (k ? valores[k - 1][0] ?? 0 : 0) : llenas[k].celdas[0].propia.cifra ?? 0);
  const out = { ...x, ...(acumula && { detalle: [que, `acumulado ${porTexto}`].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase()) }), formas, forma, acumula, puedeAcumular: b.por === TIEMPO && seAcumula(i), eje: llenas.map(({ nombre, corto: c }, k) => ({ nombre, corto: c, n: valores[k].length === 1 ? llenas[k].celdas[0].propia.conDato : undefined })), series: nombres, valores, casos: llenas.map((p) => p.celdas.map((c) => c.propia.conDato)), escala: { minimo: escala.minimo, maximo: escala.maximo, ...(planos.every((y) => y === null || !/[.%]/.test(cifraEnTexto(i, y))) && { entero: true }) }, ordenable: b.por !== TIEMPO && b.por !== MEDICION,
    ...(plana && forma === "columnas" && { nuevos: llenas.map((_, k) => nuevo(k)) }) };
  return out.ordenable ? conOrden(out, b.orden) : out;
}
/** Un valor del cuadro escrito como se lee: "75.0 %", "58" o "4.2". */
export const valorEnTexto = (x, y) => (y === null || y === undefined ? "Sin dato" : x.indicador ? cifraEnTexto(x.indicador, y) : `${Number(y).toFixed(1)}\u00a0%`);
/** De cuántos casos sale un cuadro y lo que hay que saber para leerlo, en una sola línea. */
export const baseDe = (x) => [x.base, ...x.notas ?? []].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase());
/** La cifra principal con su unidad aparte: { cifra, unidad }. */
export const cifraDe = (x) => ({ cifra: cifraEnTexto(x.indicador, x.total.cifra), unidad: x.total.cifra === null ? "" : x.unidad });
