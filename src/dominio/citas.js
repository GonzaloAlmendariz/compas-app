// Cifras dentro de los textos del equipo. "{Hogares que tratan el agua: cierre}" se reemplaza por la cifra de hoy en cada archivo.
// Lo escrito por el equipo no se toca: se guarda con su llave y se resuelve al armar el informe.
import { clave } from "./util.js";

const LLAVE = /\{([^{}\n]+)\}/g, PORCENTAJE = /(\d+(?:[.,]\d+)?)\s*(?:%|por ciento)/g;
export const comoCita = (nombre) => `{${nombre.replace(/[{}\n]/g, " ")}}`;

/** @param citas [{ grupo, nombre, valor }] @returns una función que pone las cifras en un texto. Una cita que no existe queda señalada como pendiente. */
export function citador(citas) {
  const m = new Map(citas.map((c) => [clave(comoCita(c.nombre)), c.valor]));
  return (t) => String(t ?? "").replace(LLAVE, (x, dentro) => m.get(clave(x)) ?? `[Cifra pendiente: ${dentro.trim()}]`);
}
/** Citas de un texto que no corresponden a ninguna cifra: el indicador cambió de nombre, salió del informe o está mal escrito. */
export function citasSinCifra(t, citas) { const hay = new Set(citas.map((c) => clave(comoCita(c.nombre)))); return [...new Set((String(t ?? "").match(LLAVE) ?? []).filter((x) => !hay.has(clave(x))))]; }

/** Porcentajes escritos a mano que no coinciden con ninguna cifra, con los decimales que se escribieron. Vale también el complemento: 16.7 % si la cifra es 83.3 %. */
export function porcentajesSueltos(t, cifras) {
  const son = (x, d) => { const n = Number(x); return n === 0 || n === 100 || cifras.some((c) => [c, 100 - c, -c].some((y) => y.toFixed(d) === n.toFixed(d))); };
  return [...new Set([...String(t ?? "").replace(LLAVE, " ").matchAll(PORCENTAJE)].filter(([, x]) => !son(x.replace(",", "."), x.split(/[.,]/)[1]?.length ?? 0)).map(([x]) => x.trim()))];
}
const CIFRA = new Set(["cifra", "minimo", "maximo", "pct", "meta", "cambio", "avance"]);
/** Todas las cifras de un informe: los números con decimales y los enteros guardados como cifra. */
export function cifrasDe(x, k = "", l = new Set()) {
  if (typeof x === "number") { if (Number.isFinite(x) && (!Number.isInteger(x) || CIFRA.has(k))) l.add(x); } else if (Array.isArray(x)) x.forEach((y) => cifrasDe(y, k, l));
  else if (x && typeof x === "object") for (const [j, y] of Object.entries(x)) if (j !== "aspecto" && j !== "textos" && j !== "escala") cifrasDe(y, j, l);
  return l;
}
/** Avisos de un texto: citas sin cifra y porcentajes que no están en el informe. */
export const avisosDeCifras = (t, citas, cifras) => [
  ...citasSinCifra(t, citas).map((x) => `${x} no corresponde a ninguna cifra del informe.`),
  ...porcentajesSueltos(t, cifras).map((x) => `${x} no está entre las cifras del informe.`),
];
