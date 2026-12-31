// Puntos de las respuestas: con ellos una pregunta de opciones entra en un total o en un promedio, como en una escala.
// Cada opción lleva los suyos (opcion.puntos). Una opción que cuenta como sin dato no lleva puntos: deja el total sin dato.
import { conOpciones } from "./estandar.js";
import { clave } from "../util.js";

const cuentan = (v) => v.opciones.filter((o) => !o.sinDato), dados = (o) => typeof o.puntos === "number";
/** Si cada respuesta que cuenta tiene puntos. */
export const conPuntos = (v) => conOpciones(v) && cuentan(v).every(dados);
export const tienePuntos = (v) => conOpciones(v) && v.opciones.some(dados);
/** Los puntos de una respuesta, o undefined si a alguna opción le faltan. Con varias opciones marcadas se suman. */
export function puntosDe(v, respuesta) {
  const p = (v.clase === "multiple" ? respuesta.split(" ") : [respuesta]).map((x) => v.opciones.find((o) => o.valor === x)?.puntos);
  return p.every((x) => typeof x === "number") ? p.reduce((s, x) => s + x, 0) : undefined;
}
/** Entre qué puntos puede quedar una respuesta que falta. */
export function limitesPuntos(v) {
  const p = cuentan(v).map((o) => o.puntos); if (!p.length || !p.every((x) => typeof x === "number")) return [-Infinity, Infinity];
  if (v.clase !== "multiple") return [Math.min(...p), Math.max(...p)];
  const suma = (l) => l.reduce((s, x) => s + x, 0), menos = p.filter((x) => x < 0), mas = p.filter((x) => x > 0); return [menos.length ? suma(menos) : Math.min(...p), mas.length ? suma(mas) : Math.max(...p)]; // al menos una se marca
}
/** Puntos de partida: el código si es un número, 1 y 0 en un "sí o no", uno por opción marcada, o el orden de la lista. */
export function proponerPuntos(v) {
  if (!conOpciones(v) || tienePuntos(v)) return v;
  const l = cuentan(v), codigos = l.every((o) => /^-?\d+$/.test(o.valor)), sn = v.clase === "opciones" && l.length === 2 && l.map((o) => /^(si|no)([^a-z]|$)/.exec(clave(o.rotulo))?.[1]);
  const puntos = (o) => (v.clase === "multiple" ? (o.sola ? 0 : 1) : codigos ? Number(o.valor) : sn && sn[0] && sn[1] && sn[0] !== sn[1] ? (sn[l.indexOf(o)] === "si" ? 1 : 0) : l.indexOf(o) + 1);
  return { ...v, opciones: v.opciones.map((o) => (o.sinDato ? o : { ...o, puntos: puntos(o) })) };
}
