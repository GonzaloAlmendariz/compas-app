// Código QR de una encuesta y su cartel, como imagen SVG: se ve, se imprime y se descarga la misma. Funciones puras.
//
// 1. El código se dibuja aquí, sin conexión, y solo contiene el enlace escrito. No pasa por otro servicio ni vence.
// 2. Va siempre oscuro sobre blanco y con cuatro módulos libres alrededor, que es lo que pide una cámara. El color de la institución queda en el resto del cartel.
import qrcode from "qrcode-generator";
import { colorLegible, esColor, letraDe, temaDe, urlDeLogo } from "./aspecto.js";
import { COLOR, esc } from "./ooxml.js";

/** El enlace completo, o el motivo por el que no sirve: { url, error, aviso }. */
export function leerEnlace(texto) {
  const t = String(texto ?? "").trim(); if (!t) return { url: "", error: "", aviso: "" };
  const con = /^[a-z][a-z\d+.-]*:/i.test(t) && !/^[\w.-]+\.[a-z]{2,}:\d/i.test(t) ? t : `https://${t}`; let u = null; try { u = new URL(con); } catch { /* no es un enlace */ }
  if (!u || !/^https?:$/.test(u.protocol) || /\s/.test(t) || !/[^.]\.[^.]/.test(u.hostname)) return { url: "", error: "Falta un enlace completo, como https://ejemplo.org/encuesta", aviso: "" };
  const dentro = /^(kf|eu|kobo)\.(kobotoolbox|humanitarianresponse)\.(org|info)$/i.test(u.hostname);
  return { url: con, error: "", aviso: dentro ? 'Este enlace parece abrir el proyecto en Kobo y no la encuesta. El de la encuesta se copia en "Collect data".' : /^http:/i.test(con) ? "El enlace no es seguro (http). Algunos celulares muestran una advertencia al abrirlo." : "" };
}

/** Los módulos del código: [[oscuro]]. Con corrección media: se lee aunque se dañe cerca del 15 %. */
export function modulosDe(url) {
  const q = qrcode(0, "M"); q.addData(unescape(encodeURIComponent(url)), "Byte"); q.make(); const n = q.getModuleCount();
  return Array.from({ length: n }, (_, f) => Array.from({ length: n }, (_, c) => q.isDark(f, c)));
}
/** El código dentro de un cuadrado de lado a, con su margen. Cada tramo oscuro de una fila es un solo rectángulo. */
function dibujo(url, x, y, a) {
  const M = modulosDe(url), n = M.length, k = a / (n + 8); let d = "";
  M.forEach((fila, f) => { for (let c = 0; c < n; c++) if (fila[c]) { let z = c; while (z < n && fila[z]) z++; d += `M${c + 4} ${f + 4}h${z - c}v1h-${z - c}z`; c = z; } });
  return `<g transform="translate(${x} ${y}) scale(${k})" shape-rendering="crispEdges"><rect width="${n + 8}" height="${n + 8}" fill="#fff"/><path d="${d}" fill="#${COLOR.tinta}"/></g>`;
}
const svg = (w, h, dentro, letra = "Arial") => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${esc(letra)}, Arial, Helvetica, sans-serif">${dentro}</svg>`;
/** Solo el código, para ponerlo en un programa de mano o una pantalla. */
export const codigoQr = (url) => svg(600, 600, dibujo(url, 0, 0, 600));

/** Parte un texto en líneas que caben en un ancho, con el ancho medio de una letra. Una palabra más larga que la línea se corta. */
export function enRenglones(t, ancho, cuerpo, grueso) {
  const caben = Math.max(4, Math.floor(ancho / (cuerpo * (grueso ? 0.56 : 0.5)))), palabras = String(t).trim().split(/\s+/).filter(Boolean).flatMap((p) => p.match(new RegExp(`.{1,${caben}}`, "gu")));
  return palabras.reduce((l, p) => { const u = l.at(-1); return u !== undefined && `${u} ${p}`.length <= caben ? [...l.slice(0, -1), `${u} ${p}`] : [...l, p]; }, []);
}
export const ANCHO = 840, ALTO = 1188; // una hoja A4, a cuatro unidades por milímetro
/**
 * @param c { url, titulo, indicacion, duracion, aspecto } sin url, en lugar del código queda su espacio en blanco
 * @returns texto SVG
 */
export function cartel({ url, titulo, indicacion, duracion = "", aspecto = {} }) {
  const marca = esColor(aspecto.color) ? colorLegible(aspecto.color) : COLOR.marca, acento = temaDe(aspecto)[COLOR.acento], centro = ANCHO / 2;
  const s = [84, 72, 60, 50, 42, 34].find((x) => enRenglones(titulo, 712, x, 1).length * x * 1.16 <= 250) ?? 30, l = enRenglones(titulo, 712, s, 1).slice(0, 7), arriba = 190 - ((l.length - 1) * s * 1.16) / 2 + s * 0.34;
  const lineas = (t, y, cuerpo, color, b) => t.map((x, i) => `<text x="${centro}" y="${(y + i * cuerpo * 1.25).toFixed(1)}" text-anchor="middle" font-size="${cuerpo}" font-weight="${b ? 700 : 400}" fill="#${color}">${esc(x)}</text>`).join("");
  const dice = enRenglones(indicacion, 680, 34, 1).slice(0, 3), bajo = 972 + (dice.length - 1) * 42.5, logo = aspecto.logo?.datos && aspecto.logo, k = logo && Math.min(300 / logo.ancho, 76 / logo.alto), ver = url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  return svg(ANCHO, ALTO, `<rect width="${ANCHO}" height="${ALTO}" fill="#fff"/><rect width="${ANCHO}" height="380" fill="#${marca}"/>${acento ? `<rect y="380" width="${ANCHO}" height="12" fill="#${acento}"/>` : ""}
${l.map((x, i) => `<text x="${centro}" y="${(arriba + i * s * 1.16).toFixed(1)}" text-anchor="middle" font-size="${s}" font-weight="700" fill="#fff">${esc(x)}</text>`).join("")}
${url ? dibujo(url, centro - 240, 420, 480) : `<rect x="${centro - 200}" y="460" width="400" height="400" rx="12" fill="none" stroke="#${COLOR.base}" stroke-width="3" stroke-dasharray="12 10"/>${lineas(["El código aparece", "cuando hay un enlace"], 655, 28, COLOR.tinta2)}`}
${lineas(dice, 946, 34, COLOR.tinta, 1)}${duracion ? lineas([duracion], bajo + 22, 26, COLOR.tinta2) : ""}${ver && ver.length <= 60 ? lineas([ver], bajo + 62, 22, COLOR.tinta2) : ""}
${logo ? `<image x="${centro - (logo.ancho * k) / 2}" y="${ALTO - 104}" width="${logo.ancho * k}" height="${logo.alto * k}" href="${urlDeLogo(aspecto)}"/>` : aspecto.nombre?.trim() ? lineas(enRenglones(aspecto.nombre, 700, 26, 1).slice(0, 1), ALTO - 54, 26, COLOR.tinta2, 1) : ""}`, letraDe(aspecto));
}
