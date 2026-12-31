// Identidad de la institución en los informes: { nombre, color, color2, color3, letra, logo }. Los archivos se arman con la paleta de Compás y al final cada tono pasa al suyo.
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
const CONTRA_BLANCO = 3, ENTRE_BARRAS = 1.8;
/** El color de la medición anterior, aclarado u oscurecido lo necesario para que se vea sobre blanco y se distinga del principal, también impreso en grises. principal: ya legible */
export function secundarioLegible(color, principal) {
  const h = color.slice(1).toUpperCase(), tope = contraste(principal, "FFFFFF") / ENTRE_BARRAS; let c = h;
  for (let k = 0.005; contraste(c, "FFFFFF") < CONTRA_BLANCO; k += 0.005) c = mezclar(h, "000000", k);
  const visible = c;
  for (let k = 0.005; contraste(c, "FFFFFF") > tope; k += 0.005) c = mezclar(visible, "FFFFFF", k);
  return c;
}
/** Qué lleva cada color de la paleta. El tercero es solo adorno: ninguna cifra ni texto depende de él. */
export const PALETA = [["color", "Color principal", "Portada, paneles y última medición"], ["color2", "Color secundario", "Medición anterior en los gráficos"], ["color3", "Color de acento", "Franja de la portada y de los títulos"]];
/** @returns { tono de Compás: tono de la institución }. Vacío si no hay colores propios */
export function temaDe(aspecto) {
  const otros = { ...(esColor(aspecto?.color2) && { [COLOR.base]: secundarioLegible(aspecto.color2, esColor(aspecto.color) ? colorLegible(aspecto.color) : COLOR.marca) }), ...(esColor(aspecto?.color3) && { [COLOR.acento]: aspecto.color3.slice(1).toUpperCase() }) };
  if (!esColor(aspecto?.color)) return otros;
  const c = colorLegible(aspecto.color), b = (k) => mezclar(c, "FFFFFF", k);
  let k = 0; while (k < 0.4 && contraste(b(k + 0.02), "FFFFFF") >= 4.5) k += 0.02; // el tono medio más claro que aún admite texto blanco
  const medio = b(k); let q = 0.5; while (contraste(b(q), COLOR.tinta) < 4.5) q += 0.02; // y uno claro que admita texto oscuro
  return { [COLOR.marca]: c, [COLOR.fuerte]: mezclar(c, "000000", 0.38), [COLOR.marca2]: medio, [COLOR.marca3]: b(0.62), "7B84F0": b(q), D0D7FE: b(0.8), B4B6DF: b(0.6), [COLOR.fondoMarca]: b(0.88), [COLOR.sobreMarca]: b(0.92), ...otros };
}
/** Letras que ya traen Word y PowerPoint en Windows y en Mac. Los contratos suelen pedir una de ellas. */
export const LETRAS = ["Arial", "Calibri", "Cambria", "Georgia", "Times New Roman"];
/** También se puede escribir otra, la de la institución. Quien no la tenga instalada ve una parecida. */
export const esLetra = (t) => /^[\p{L}\d][\p{L}\d -]{0,39}$/u.test(t ?? "");
export const letraDe = (aspecto) => (esLetra(aspecto?.letra) ? aspecto.letra.trim() : LETRAS[0]);
/** La letra elegida y, si el equipo no la tiene, una del mismo tipo. Para la vista previa y la página. */
export const familiaDe = (aspecto) => { const l = letraDe(aspecto); return `"${l}", ${{ Calibri: "Carlito, Arial, sans-serif", Arial: "Helvetica, sans-serif", Cambria: 'Caladea, Georgia, serif', Georgia: "serif", "Times New Roman": "serif" }[l] ?? "Arial, sans-serif"}`; };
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

const saturacion = ([r, g, b]) => { const x = Math.max(r, g, b); return x ? (x - Math.min(r, g, b)) / x : 0; }, distancia = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
/** Colores que más ocupan un logo, sin el blanco ni los bordes suavizados: hasta cuatro. @param rgba bytes de la imagen, cuatro por punto */
export function coloresDeImagen(rgba) {
  const m = new Map(); let total = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 200) continue; const c = [rgba[i], rgba[i + 1], rgba[i + 2]]; if (Math.min(...c) > 235) continue;
    total++; const k = c.map((x) => x >> 4).join(), y = m.get(k) ?? { n: 0, s: [0, 0, 0] }; y.n++; c.forEach((x, j) => { y.s[j] += x; }); m.set(k, y);
  }
  const grupos = [];
  for (const { n, s } of [...m.values()].sort((a, b) => b.n - a.n)) { const c = s.map((x) => x / n), g = grupos.find((x) => distancia(x.c, c) < 70); if (g) g.n += n; else grupos.push({ c, n }); }
  return grupos.filter((g) => g.n >= total * 0.02).sort((a, b) => b.n - a.n).slice(0, 4).map((g) => `#${aHex(g.c).toLowerCase()}`);
}
/** Reparte los colores de un logo en la paleta. El principal es el primero que admite texto blanco casi sin cambiarlo y no es gris; el acento, el más vivo de los demás. */
export function paletaDesde(colores) {
  const lee = (c) => contraste(c.slice(1), "FFFFFF") >= 4, vivo = (c) => saturacion(partes(c.slice(1))) > 0.25, color = colores.find((c) => lee(c) && vivo(c)) ?? colores.find(lee) ?? colores[0], resto = colores.filter((c) => c !== color), color3 = [...resto].sort((a, b) => saturacion(partes(b.slice(1))) - saturacion(partes(a.slice(1))))[0], color2 = resto.find((c) => c !== color3);
  return { color, color2, color3 };
}

const CLAVES = ["nombre", "color", "color2", "color3", "letra", "logo"];
/** Solo lo que define una identidad, sin claves vacías. */
export const identidadDe = (aspecto) => Object.fromEntries(CLAVES.filter((k) => aspecto?.[k]).map((k) => [k, aspecto[k]]));
export const tieneIdentidad = (aspecto) => Object.keys(identidadDe(aspecto)).length > 0;
/** Archivo para usar la misma identidad en otro estudio o en otro equipo. */
export const escribirIdentidad = (aspecto) => JSON.stringify({ formato: "identidad-compas", version: 1, ...identidadDe(aspecto) }, null, 1);
/** Si un texto en base64 es una imagen PNG completa: empieza con su firma y termina con su cierre. */
const esPng = (datos) => { if (!/^iVBOR[A-Za-z0-9+/=]*$/.test(datos ?? "")) return false; try { const t = atob(datos); return t.startsWith("\x89PNG\r\n\x1a\n") && t.slice(-8, -4) === "IEND"; } catch { return false; } };
/** Lee ese archivo y descarta lo que no tiene la forma esperada. Un logo dañado detiene la lectura, para que el estudio quede como estaba. */
export function leerIdentidad(texto) {
  let x; try { x = JSON.parse(texto); } catch { x = null; }
  if (x?.formato !== "identidad-compas") throw new Error("No es un archivo de identidad guardado desde Compás");
  const l = x.logo, bien = l && esPng(l.datos) && l.ancho > 0 && l.alto > 0; if (l && !bien) throw new Error("El logo de este archivo está dañado");
  return identidadDe({ nombre: typeof x.nombre === "string" ? x.nombre.slice(0, 120) : "", ...Object.fromEntries(PALETA.map(([k]) => [k, esColor(x[k]) ? x[k] : ""])), letra: esLetra(x.letra) ? x.letra : "", logo: bien && { datos: l.datos, ancho: l.ancho, alto: l.alto, ...(Array.isArray(l.colores) && { colores: l.colores.filter(esColor) }) } });
}
/** El logo, o el nombre si no hay logo. */
export const nombreEnPortada = (aspecto) => (aspecto?.logo?.datos ? "" : (aspecto?.nombre ?? "").trim());
export const textoDelLogo = (aspecto) => (aspecto?.nombre?.trim() ? `Logo de ${aspecto.nombre.trim()}` : "Logo de la organización");
