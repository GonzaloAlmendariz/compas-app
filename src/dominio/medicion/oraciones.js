// Oraciones con cifras que el equipo pone en sus textos con una llave. Salen de plantilla fija y se arman otra vez con los datos de hoy, así que no envejecen. Describen: no explican causas. Funciones puras.
import { enLista, enOracion } from "./estandar.js";
import { redondear } from "../util.js";

const POCOS = 5, r1 = (x) => redondear(x, 1);
const PROVISIONAL = " Con los datos que faltan, el orden podría cambiar.";
/** 'la de "Cumbre" (66.7 %, 4 de 6 hogares)'. Las que empatan van juntas, y si son más de tres solo se cuentan. */
const deQuien = (l, m, cifra) => (l.length > 3 ? `la de ${l.length} categorías (${cifra(l[0])})` : l.length > 1 ? `la de ${enLista(l.map((x) => `"${x.nombre}"`))} (${cifra(l[0])})` : `la de "${l[0].nombre}" (${cifra(l[0])}, ${m.base(l[0].v, m.varios)})`);
const fuera = (n, m) => (n ? ` ${n === 1 ? "No entra 1 categoría" : `No entran ${n} categorías`} con menos de ${POCOS} ${m.varios} con dato.` : "");
const puede = (v) => [v.minimo ?? (v.pendientes ? -Infinity : v.cifra), v.maximo ?? (v.pendientes ? Infinity : v.cifra)];

/** Categorías con la cifra más alta y la más baja en la última medición. "" si no hay dos que comparar. */
export function extremos(m, c, inicio = m.solo ? `Por ${c.nombre.toLowerCase()}, ` : `En ${enOracion(m.ultima.id)}, por ${c.nombre.toLowerCase()}, `) {
  const k = m.mediciones.length - 1, todas = c.filas.map((f) => ({ nombre: f.nombre, v: f.todos[k] })).filter((x) => x.v && x.v.cifra !== null), l = todas.filter((x) => x.v.conDato >= POCOS), cifra = (x) => m.pc(x.v.cifra);
  if (l.length < 2) return "";
  const alto = Math.max(...l.map((x) => r1(x.v.cifra))), bajo = Math.min(...l.map((x) => r1(x.v.cifra)));
  if (alto === bajo) return `${inicio}las ${l.length} categorías comparadas tienen la misma cifra: ${cifra(l[0])}.${fuera(todas.length - l.length, m)}`;
  const A = l.filter((x) => r1(x.v.cifra) === alto), B = l.filter((x) => r1(x.v.cifra) === bajo), cambia = l.some((x) => (!A.includes(x) && A.some((a) => puede(x.v)[1] > puede(a.v)[0])) || (!B.includes(x) && B.some((b) => puede(x.v)[0] < puede(b.v)[1])));
  return `${inicio}la cifra más alta es ${deQuien(A, m, cifra)} y la más baja, ${deQuien(B, m, cifra)}.${cambia ? PROVISIONAL : ""}${fuera(todas.length - l.length, m)}`;
}
/** Categorías que más aumentan y que más bajan entre la primera medición y la última. "" si no se comparan. */
export function mayorCambio(m, c) {
  if (m.cambio === null) return "";
  const k = m.mediciones.length - 1, todas = c.filas.map((f) => ({ nombre: f.nombre, a: f.todos[0], v: f.todos[k] })).filter((x) => x.a && x.v && x.a.cifra !== null && x.v.cifra !== null), l = todas.filter((x) => Math.min(x.a.conDato, x.v.conDato) >= POCOS).map((x) => ({ ...x, d: r1(x.v.cifra - x.a.cifra) }));
  if (l.length < 2) return "";
  const alto = Math.max(...l.map((x) => x.d)), bajo = Math.min(...l.map((x) => x.d)), u = m.pct ? " puntos porcentuales" : m.unidad ? ` ${m.unidad}` : "", de = (d) => { const s = l.filter((x) => x.d === d), n = `${Math.abs(d).toFixed(1)}${u}`; return s.length > 3 ? `el de ${s.length} categorías (${n})` : s.length > 1 ? `el de ${enLista(s.map((x) => `"${x.nombre}"`))} (${n})` : `el de "${s[0].nombre}" (${n}, de ${m.pc(s[0].a.cifra)} a ${m.pc(s[0].v.cifra)})`; };
  const partes = [...(alto > 0 ? [`el mayor aumento es ${de(alto)}`] : []), ...(bajo < 0 ? [`el mayor descenso es ${de(bajo)}`] : [])], abierto = l.some((x) => x.a.pendientes || x.v.pendientes);
  return `Entre ${enOracion(m.primera.id)} y ${enOracion(m.ultima.id)}, por ${c.nombre.toLowerCase()}, ${partes.join(" y ") || `las ${l.length} categorías comparadas no cambian`}.${abierto ? " Los datos que faltan podrían cambiar esta comparación." : ""}${fuera(todas.length - l.length, m)}`;
}
/** Cuánto falta para la meta o en cuánto se supera, en la última medición. */
export function distancia(m) {
  if (m.meta === null || m.ultima.cifra === null) return "";
  const d = r1(m.ultima.cifra - m.meta), u = m.pct ? " puntos porcentuales" : m.unidad ? ` ${m.unidad}` : "", n = `${m.acumula ? m.pc(Math.abs(d)) : Math.abs(d).toFixed(1)}${u}`, cumple = m.baja ? d <= 0 : d >= 0, inicio = m.solo ? "La cifra " : `En ${enOracion(m.ultima.id)}, la cifra `;
  return `${inicio}${!d ? "es igual a la meta" : cumple ? (m.baja ? `está ${n} por debajo de la meta de ${m.metaTexto}` : `supera en ${n} la meta de ${m.metaTexto}`) : `está a ${n} de la meta de ${m.metaTexto}`}.${/por confirmar/i.test(m.estadoMeta ?? "") ? " Con los datos que faltan, esto podría cambiar." : ""}`;
}
/** Las del informe consolidado de una evaluación con ficha. Una evaluación incompleta todavía puede llegar al primer resultado. */
export const oracionesDeFicha = (m) => {
  const alto = m.general.partes[0].rotulo, x = { mediciones: [0], varios: "evaluaciones", pc: (n) => `${r1(n).toFixed(1)}\u00a0%`, base: (v, n) => `${v.si} de ${v.conDato} ${n}` };
  const cruce = (nombre, l) => { const n = nombre.toLowerCase(); return [`más alta y más baja por ${n}`, `Más alta y más baja por ${n}`, extremos(x, { nombre, filas: l.map((f) => { const si = f.partes[0].n, abiertas = f.partes.find((p) => p.id === "incompleto")?.n ?? 0; return { nombre: f.nombre, todos: [{ si, conDato: f.total, cifra: f.partes[0].pct, pendientes: abiertas, minimo: f.partes[0].pct, maximo: (100 * (si + abiertas)) / f.total }] }; }) }, `En el resultado "${alto}", por ${n}, `)]; };
  const b = m.bajos.filter((c) => c.base >= POCOS).filter((c, _, l) => r1(c.promedio) === r1(l[0].promedio)), k = m.criticos.filter((c) => c.n === m.criticos[0].n), lista = (l, de) => enLista(l.map((c) => `"${de(c)[0]}" (${de(c)[1]})`));
  return [...(m.regiones.length > 1 ? [cruce(m.nombres.region, m.regiones)] : []), ...(m.tipos.length > 1 ? [cruce(m.nombres.tipo, m.tipos)] : []),
    ["criterio con menor puntaje", "Criterio con menor puntaje", b.length ? `${b.length > 1 ? "Los criterios con menor puntaje son" : "El criterio con menor puntaje es"} ${lista(b, (c) => [c.criterio.texto, `promedio de ${r1(c.promedio).toFixed(1)} de 100, ${c.base} evaluaciones`])}.` : ""],
    ["criterio crítico más incumplido", "Criterio crítico más incumplido", k.length ? `${k.length > 1 ? "Los criterios críticos más incumplidos son" : "El criterio crítico más incumplido es"} ${lista(k, (c) => [c.texto, `${c.n} de ${c.base} evaluaciones`])}.` : ""],
  ].filter(([, , valor]) => valor).map(([id, corto, valor]) => ({ grupo: "Oraciones", corto, nombre: `Evaluaciones: ${id}`, valor, oracion: true }));
};
/** Las de un indicador del informe, con la forma de una cita. */
export const oracionesDe = (m) => [
  ["distancia a la meta", "Distancia a la meta", distancia(m)],
  ...m.cruces.flatMap((c) => { const n = c.nombre.toLowerCase(); return [[`más alta y más baja por ${n}`, `Más alta y más baja por ${n}`, extremos(m, c)], [`mayor cambio por ${n}`, `Mayor cambio por ${n}`, mayorCambio(m, c)]]; }),
].filter(([, , valor]) => valor).map(([id, corto, valor]) => ({ grupo: `${m.indicador}: oraciones`, corto, nombre: `${m.indicador}: ${id}`, valor, oracion: true }));
