// Cantidades escritas de otra forma: "120 litros", "unos 120", "ciento veinte", "2 mil", "1,200". Se proponen con su motivo y una persona decide.
import { clave } from "../util.js";

const PALABRAS = Object.fromEntries([
  ["cero", 0], ["un", 1], ["uno", 1], ["una", 1], ["dos", 2], ["tres", 3], ["cuatro", 4], ["cinco", 5], ["seis", 6], ["siete", 7], ["ocho", 8], ["nueve", 9], ["diez", 10], ["once", 11], ["doce", 12], ["trece", 13], ["catorce", 14], ["quince", 15],
  ...["seis", "siete", "ocho", "nueve"].map((x, k) => [`dieci${x}`, 16 + k]), ["veinte", 20], ...["un", "uno", "una", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve"].map((x, k) => [`veinti${x}`, 21 + Math.max(0, k - 2)]),
  ...["treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"].map((x, k) => [x, 30 + 10 * k]), ["cien", 100], ["ciento", 100],
  ...["doscient", "trescient", "cuatrocient", "quinient", "seiscient", "setecient", "ochocient", "novecient"].flatMap((x, k) => ["os", "as"].map((y) => [`${x}${y}`, 200 + 100 * k])),
]);
/** "ciento veinte" es 120 y "dos mil quinientos", 2500. null si alguna palabra no es un número o el orden no corresponde. */
export function numeroEnPalabras(t) {
  const partes = clave(t).split(/\s+/).filter((x) => x && x !== "y"); if (!partes.length) return null;
  let total = 0, grupo = 0, tope = Infinity, conMil = false;
  for (const p of partes) {
    if (p === "mil") { if (conMil) return null; total = (grupo || 1) * 1000; grupo = 0; tope = Infinity; conMil = true; continue; }
    const n = PALABRAS[p]; if (n === undefined || n >= tope) return null; // "tres cuatro" son dos números
    grupo += n; tope = n >= 100 ? 100 : n >= 30 ? 10 : 0;
  }
  return total + grupo;
}

const APROXIMADO = /^(?:~|≈|±|aprox(?:imadamente)?\.?|mas o menos|unos|unas|alrededor de|cerca de|casi|como)\s*/, VECES = { mil: 1000, docena: 12, docenas: 12 };
/** @param v variable numérica @param t lo que llegó @returns { valor, motivo, duda } dentro del rango de la variable, o null */
export function proponerCantidad(v, t) {
  const k = clave(t), sin = k.replace(APROXIMADO, ""), cerca = sin !== k, dar = (valor, motivo) => (Number.isFinite(valor) && valor >= v.minimo && valor <= v.maximo ? { valor, motivo: cerca ? "Está escrito como aproximado" : motivo, ...(cerca && { duda: true }) } : null);
  if (/^(ningun[oa]?|nadie|nada)$/.test(k)) return dar(0, "Dice que no hay");
  const palabras = numeroEnPalabras(sin); if (palabras !== null) return dar(palabras, "Está escrito en palabras");
  if (/^\d*o\d+$|^\d+o$/.test(sin)) return dar(Number(sin.replaceAll("o", "0")), "Trae una letra O en lugar de un cero");
  if (!v.decimales && /^[1-9]\d{0,2}([.,]\d{3})+$/.test(sin)) return dar(Number(sin.replace(/[.,]/g, "")), "Trae separador de miles");
  const m = (v.decimales ? /^(\d+(?:[.,]\d+)?)(\D*)$/ : /^(\d+)(?:[.,]0+)?(\D*)$/).exec(sin); if (!m) return null;
  if (v.decimales && /^[1-9]\d{0,2}[.,]\d{3}$/.test(m[1])) return null; // mil quinientos o uno y medio
  const n = Number(m[1].replace(",", ".")), resto = m[2].trim(), por = VECES[resto.split(/\s+/)[0]];
  if (por) return dar(n * por, `Dice "${resto.split(/\s+/)[0]}"`);
  // "2 y medio", "3 o más" o "5 menos" no son el número con que empiezan
  return /(^|\s)(y|o|a|medi[oa]s?|cuartos?|mas|menos|millon(es)?|cient[oa]s?|decenas?|pares?)(\s|$)|^[-+/x*]\s*$|^[-+/x]/.test(resto) ? null : dar(n, resto ? "Número al inicio del texto" : "Es un número");
}
