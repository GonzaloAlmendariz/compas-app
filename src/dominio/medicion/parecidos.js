// Códigos que parecen del mismo caso y están escritos de otra forma: "SAN MARTÍN" y "San Martin", "LM 14" y "LM-014".
// Solo hace falta cuando el código no tiene un formato fijo. Con prefijo y cifras, ordenar.js ya los lleva a una sola forma. Funciones puras.
//
// 1. Se parecen dos códigos con las mismas letras y números, sin tildes, espacios, signos ni ceros a la izquierda.
// 2. También los que difieren en una letra, si son largos, tienen los mismos números y nunca están en la misma medición.
// 3. No se juntan solos. Una persona dice que son el mismo, y queda como corrección del código, o que son distintos.
//
// estudio.distintos = [clave]   pares que una persona revisó y son casos distintos
import { clave } from "../util.js";
import { MEDICIONES, identificacion } from "./estandar.js";
import { claveCorreccion } from "./ordenar.js";

const junto = (c) => clave(c).replace(/[^\p{L}\d]+/gu, " ").replace(/\d+/g, (n) => n.replace(/^0+(?=\d)/, "")).replace(/ /g, ""), numeros = (c) => (junto(c).match(/\d+/g) ?? []).join(" ");
/** Se pasa de uno a otro cambiando, quitando o poniendo una letra, o con dos letras vecinas al revés. */
export function difierenEnUna(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
  return (x.length <= 1 && y.length <= 1) || (x.length === 2 && y.length === 2 && x[0] === y[1] && x[1] === y[0]);
}
export const claveDeParecidos = (codigos) => [...codigos].sort().join(" = ");
const LARGO = 7, TOPE = 1500; // con más casos, comparar letra por letra tardaría

/** @returns [{ clave, exacto: solo cambian signos, tildes o ceros, queda: código que se conserva, otros: [código], casos: [{ codigo, registros }] }] */
export function codigosParecidos(e, orden) {
  const id = identificacion(e); if (!orden || !id || id.cifras) return [];
  const de = new Map(); for (const r of orden.registros) if (r.codigo) { if (de.has(r.codigo)) de.get(r.codigo).push(r); else de.set(r.codigo, [r]); }
  const padron = new Set(e.padron.map((x) => x.codigo)), lugar = (c) => (padron.has(c) ? -1 : Math.min(...de.get(c).map((r) => MEDICIONES.findIndex((m) => m.id === r.medicion))));
  const grupos = new Map(); for (const c of de.keys()) { const k = junto(c); if (k) grupos.set(k, [...(grupos.get(k) ?? []), c]); }
  // Una letra de diferencia: se une solo si cada uno se parece a un único código
  const largos = [...grupos.keys()].filter((k) => k.replace(/\d/g, "").length >= LARGO), une = new Map();
  if (largos.length <= TOPE) for (let i = 0; i < largos.length; i++) for (let j = i + 1; j < largos.length; j++) {
    const [a, b] = [largos[i], largos[j]]; if (!difierenEnUna(a, b) || numeros(a) !== numeros(b)) continue;
    const m = (k) => new Set(grupos.get(k).flatMap((c) => de.get(c).map((r) => r.medicion))), x = m(b); if ([...m(a)].some((y) => x.has(y))) continue;
    une.set(a, [...(une.get(a) ?? []), b]); une.set(b, [...(une.get(b) ?? []), a]);
  }
  for (const [a, l] of une) if (l.length === 1 && une.get(l[0]).length === 1 && grupos.has(a) && grupos.has(l[0])) { grupos.set(a, [...grupos.get(a), ...grupos.get(l[0])]); grupos.delete(l[0]); }
  const vistos = new Set(e.distintos ?? []);
  return [...grupos.values()].filter((l) => l.length > 1).map((l) => {
    const [queda, ...otros] = [...l].sort((a, b) => lugar(a) - lugar(b) || de.get(b).length - de.get(a).length || a.localeCompare(b));
    return { clave: claveDeParecidos(l), exacto: new Set(l.map(junto)).size === 1, queda, otros, casos: [queda, ...otros].map((codigo) => ({ codigo, registros: de.get(codigo) })) };
  }).filter((g) => !vistos.has(g.clave));
}
/** Las correcciones que dejan un solo código. firma: { autor, fecha } */
export function unirCodigos(e, grupos, firma) {
  const id = identificacion(e);
  return { valores: { ...e.valores, ...Object.fromEntries(grupos.flatMap((g) => g.casos.slice(1).flatMap(({ codigo, registros }) => registros.map((r) => [claveCorreccion(id, r.fuente.id, r.fila), { valor: g.queda, ...firma, motivo: `"${codigo}" es el mismo caso que "${g.queda}"` }])))) } };
}
