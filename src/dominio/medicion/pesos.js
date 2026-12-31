// Pesos de muestreo: a cuántos casos de la población representa cada registro. Funciones puras.
//
// Cada fuente guarda su columna aparte de las variables: el encabezado en fuente.pesos y el valor de cada fila en fila["#peso"], como llegó o en número.
// estudio.ponderar: true si las cifras los usan. Es parte de la definición y lo decide una persona.
// Con pesos, un porcentaje es la suma de pesos de los que cumplen entre la suma de pesos de los que tienen dato. Un promedio, la suma de peso por valor entre la suma de pesos.
// En una medición sin ninguna fuente con pesos, cada registro pesa 1. Si alguna los trae, un registro sin peso no entra en la cifra y se informa cuántos son: no pesa cero ni uno.
import { limpio } from "../util.js";

export const PESO = "#peso", SIN_PESO = "Sin peso";
const MILES = { ",": /^\d{1,3}(\.\d{3})*(,\d+)?$/, ".": /^\d{1,3}(,\d{3})*(\.\d+)?$/ };
/** Lector de una columna de pesos. "1.250" se lee según el resto de la columna: todos los valores siguen la misma escritura. */
export function lectorDePesos(valores) {
  const t = valores.filter((x) => typeof x !== "number").map((x) => limpio(x).replace(/\s/g, "")).filter((x) => /\d/.test(x)), sirve = (d) => t.filter((x) => MILES[d].test(x) || (d === "." ? /^\d*\.?\d+$/ : /^\d*,?\d+$/).test(x)).length;
  const [punto, coma] = [sirve("."), sirve(",")], grandes = t.some((x) => /^\d{3,}$/.test(x)), miles = (s) => t.some((x) => x.includes(s)) && t.every((x) => !x.includes(s) || new RegExp(`^\\d{1,3}(\\${s}\\d{3})+$`).test(x));
  const d = punto !== coma ? (punto > coma ? "." : ",") : grandes && miles(".") ? "," : grandes && miles(",") ? "." : t.some((x) => x.includes(",")) ? "," : ".";
  return (x) => {
    if (typeof x === "number") return Number.isFinite(x) && x >= 0 ? x : null;
    const y = limpio(x).replace(/\s/g, ""), n = y.replaceAll(d === "." ? "," : ".", "").replace(d, ".");
    return /^(\d+\.?\d*|\.\d+)$/.test(n) ? Number(n) : null;
  };
}
/** Si la fuente guardó un peso por fila. Las cargadas antes solo guardaron el encabezado. */
export const tienePesos = (f) => Boolean(f.pesos) && f.filas.some((x) => typeof x[PESO] === "number");
/** Si la cifra de una medición lleva pesos. */
export const ponderada = (e, m) => Boolean(e.ponderar) && e.fuentes.some((f) => f.medicion === m && tienePesos(f));
/** Peso de un registro: un número, o null si le falta y su medición los usa. */
export function pesador(e) {
  const con = new Set(!e.ponderar ? [] : e.fuentes.filter(tienePesos).map((f) => f.medicion));
  return (r) => (!con.has(r.medicion) ? 1 : r.peso ?? null);
}
/** Suma y cantidad de pesos de una fuente. */
export const sumaDePesos = (f) => { const l = f.filas.map((x) => x[PESO]).filter((x) => typeof x === "number"); return { n: l.length, suma: l.reduce((a, b) => a + b, 0) }; };

/** Lo que hay que saber de los pesos de una fuente al leer una cifra, o "". */
export function avisoDePesos(e, f) {
  if (!e.ponderar) return f.pesos ? `"${f.nombre}" trae pesos de muestreo en la columna "${f.pesos}" y esta cifra no los usa: cada registro pesa lo mismo. Si la muestra no es proporcional, puede no representar a la población` : "";
  if (f.pesos && !tienePesos(f)) return `"${f.nombre}" se cargó sin guardar sus pesos de muestreo. Actualízala con el mismo archivo para usarlos`;
  if (!tienePesos(f)) return ponderada(e, f.medicion) ? `"${f.nombre}" no trae pesos de muestreo, así que sus registros no entran en esta cifra` : "";
  const media = (x) => { const s = sumaDePesos(x); return s.suma / s.n; }, a = media(f), otras = e.fuentes.filter((x) => x !== f && x.medicion === f.medicion && tienePesos(x)).map(media);
  return otras.some((b) => a > b * 10) ? `Los pesos de "${f.nombre}" son en promedio más de diez veces los de otra fuente de la misma medición. Si no están en la misma escala, la cifra queda dominada por ella` : "";
}
/** Aviso si solo una de las dos mediciones lleva pesos, o "". */
export function pesosDistintos(e, a, b) {
  const [x, y] = [ponderada(e, a), ponderada(e, b)]; return x === y ? "" : "Solo una de las dos mediciones trae pesos de muestreo. En la otra cada registro pesa lo mismo";
}
/** Suma de pesos de unos registros ordenados y el valor del medio: el primero que reúne la mitad del peso. */
export function medianaPonderada(pares) {
  const l = pares.filter(([, w]) => w > 0).sort((a, b) => a[0] - b[0]), total = l.reduce((s, x) => s + x[1], 0); let s = 0;
  for (let k = 0; k < l.length; k++) { s += l[k][1]; if (Math.abs(s - total / 2) <= total * 1e-12 && k + 1 < l.length) return (l[k][0] + l[k + 1][0]) / 2; if (s > total / 2) return l[k][0]; }
  return null;
}
