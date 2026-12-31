// Color y logo de la organización en los informes. Los archivos se arman con la paleta de Compás y al final cada tono pasa al suyo.
import { COLOR } from "./ooxml.js";

const partes = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)), aHex = (c) => c.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("").toUpperCase();
const mezclar = (h, con, k) => { const a = partes(h), z = partes(con); return aHex(a.map((x, i) => x + (z[i] - x) * k)); };
const luz = (h) => partes(h).map((x) => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
/** Contraste entre dos colores, de 1 a 21. */
export const contraste = (a, z) => { const [x, y] = [luz(a), luz(z)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const esColor = (c) => /^#[0-9a-f]{6}$/i.test(c ?? "");

const MINIMO = 5.5; // el panel de color lleva texto blanco y también uno algo menos claro
/** El mismo color, oscurecido lo necesario para que se lea texto blanco encima. */
export function colorLegible(color) {
  const h = color.slice(1).toUpperCase(); let c = h;
  for (let k = 0.02; contraste(c, "FFFFFF") < MINIMO; k += 0.02) c = mezclar(h, "000000", k);
  return c;
}
/** @returns { tono de Compás: tono de la organización }. Vacío si no hay color propio */
export function temaDe(aspecto) {
  if (!esColor(aspecto?.color)) return {};
  const c = colorLegible(aspecto.color), b = (k) => mezclar(c, "FFFFFF", k);
  let k = 0; while (k < 0.4 && contraste(b(k + 0.02), "FFFFFF") >= 4.5) k += 0.02; // el tono medio más claro que aún admite texto blanco
  const medio = b(k); let q = 0.5; while (contraste(b(q), COLOR.tinta) < 4.5) q += 0.02; // y uno claro que admita texto oscuro
  return { [COLOR.marca]: c, [COLOR.fuerte]: mezclar(c, "000000", 0.38), [COLOR.marca2]: medio, [COLOR.marca3]: b(0.62), "7B84F0": b(q), D0D7FE: b(0.8), B4B6DF: b(0.6), [COLOR.fondoMarca]: b(0.88), [COLOR.sobreMarca]: b(0.92) };
}
/** Letras que ya traen Word y PowerPoint en Windows y en Mac. Los contratos suelen pedir una de ellas. */
export const LETRAS = ["Arial", "Calibri", "Cambria", "Georgia", "Times New Roman"];
export const letraDe = (aspecto) => (LETRAS.includes(aspecto?.letra) ? aspecto.letra : LETRAS[0]);
/** La letra elegida y, si el equipo no la tiene, una del mismo tipo. Para la vista previa y la página. */
export const familiaDe = (aspecto) => { const l = letraDe(aspecto); return `"${l}", ${{ Calibri: "Carlito, Arial, sans-serif", Arial: "Helvetica, sans-serif", Cambria: 'Caladea, Georgia, serif' }[l] ?? "serif"}`; };
/** Color y letra de un archivo de Word o PowerPoint. */
export const temaCompleto = (aspecto) => ({ ...temaDe(aspecto), ...(letraDe(aspecto) !== LETRAS[0] && { [LETRAS[0]]: letraDe(aspecto) }) });
/** Cambia los tonos en un XML ya armado. Solo toca atributos, no los textos. */
export function pintar(xml, tema) {
  const claves = Object.keys(tema);
  return claves.length ? xml.replace(new RegExp(`="(FF)?(${claves.join("|")})"`, "g"), (_, alfa = "", h) => `="${alfa}${tema[h]}"`) : xml;
}
/** Logo listo para el archivo: { bytes, ext, ancho, alto }, en la unidad de la caja donde debe caber. */
export function logoEn(aspecto, maxAncho, maxAlto) {
  const l = aspecto?.logo;
  if (!l?.datos || !(l.ancho > 0) || !(l.alto > 0)) return null;
  const k = Math.min(maxAncho / l.ancho, maxAlto / l.alto);
  return { bytes: Uint8Array.from(atob(l.datos), (x) => x.charCodeAt(0)), ancho: l.ancho * k, alto: l.alto * k };
}
/** Imagen del equipo: su dirección para la página y sus bytes para el archivo. */
export const urlDeImagen = (x) => `data:image/jpeg;base64,${x.datos}`, bytesDeImagen = (x) => Uint8Array.from(atob(x.datos), (y) => y.charCodeAt(0));
export const urlDeLogo = (aspecto) => (aspecto?.logo?.datos ? `data:image/png;base64,${aspecto.logo.datos}` : "");
