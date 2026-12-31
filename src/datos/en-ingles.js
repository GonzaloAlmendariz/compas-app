// Pasa al inglés un archivo ya armado: solo cambian sus textos. Las cifras, las fórmulas y el formato quedan iguales.
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

const leer = (t) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
const poner = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const TEXTO = /(<(w:t|a:t|c:v|t|dc:title)(?: [^>]*)?>)([^<]*)(<\/\2>)/g, ATRIBUTO = /( (?:descr|title)=")([^"]*)(")/g;

/** @param archivo .docx, .pptx o .xlsx @param traducir texto → texto */
export function archivoEnIngles(archivo, traducir) {
  const T = (t) => poner(traducir(leer(t)));
  return zipSync(Object.fromEntries(Object.entries(unzipSync(archivo)).map(([ruta, x]) => {
    if (ruta.endsWith(".xlsx")) return [ruta, archivoEnIngles(x, traducir)];
    if (!ruta.endsWith(".xml")) return [ruta, x];
    return [ruta, strToU8(strFromU8(x).replace(TEXTO, (_, a, __, t, z) => a + T(t) + z).replace(ATRIBUTO, (_, a, t, z) => a + T(t) + z).replace(/(lang="|<dc:language>|w:val=")es-PE/g, "$1en-US"))];
  })));
}
/** Las hojas de un Excel antes de escribirlas: también sus nombres y los textos que calcula una fórmula. */
export const hojasEnIngles = (hojas, traducir) => hojas.map((h) => ({ ...h, nombre: traducir(h.nombre), filas: h.filas.map((f) => f.map((c) => (typeof c === "string" ? traducir(c) : c && typeof c === "object" && typeof c.v === "string" ? { ...c, v: traducir(c.v) } : c))) }));

const VISIBLES = "title|alt|aria-label|data-r|placeholder", EN_VISTA = [...VISIBLES.split("|"), "data-n"];
/** Una página .html completa. Sus estilos no cambian, y de su guion solo los textos que muestra. */
export function paginaEnIngles(html, traducir) {
  const T = (t) => poner(traducir(leer(t))), partes = html.split(/(<style[\s>].*?<\/style>|<script[\s>].*?<\/script>)/s);
  return partes.map((p) => (p.startsWith("<style") ? p : p.startsWith("<script") ? p.replace(/setAttribute\("aria-label","([^"]+)"\)/g, (_, t) => `setAttribute("aria-label",${JSON.stringify(traducir(t))})`)
    : p.replace(/(^|>)([^<>]+)(?=<|$)/g, (_, a, t) => a + T(t)).replace(new RegExp(`( (?:${VISIBLES})=")([^"]*)(")`, "g"), (_, a, t, z) => a + T(t) + z).replace('<html lang="es"', '<html lang="en"'))).join("");
}
/** Los textos de una vista previa que ya está en la pantalla. Se llama después de cada cambio: hechos recuerda el original de cada texto, para volver a traducirlo si cambia una traducción. */
export function vistaEnIngles(raiz, traducir, hechos = new WeakMap()) {
  const pasar = (dueno, campo, actual, poner) => { const h = hechos.get(dueno) ?? {}; hechos.set(dueno, h); const de = h[campo]?.a === actual ? h[campo].de : actual, a = traducir(de); h[campo] = { de, a }; if (a !== actual) poner(a); };
  const w = raiz.ownerDocument.createTreeWalker(raiz, 4 /* textos */); let n;
  while ((n = w.nextNode())) if (n.parentNode.localName !== "style") pasar(n, "texto", n.nodeValue, (t) => { n.nodeValue = t; });
  for (const x of raiz.querySelectorAll(EN_VISTA.map((a) => `[${a}]`).join())) for (const a of EN_VISTA) if (x.hasAttribute(a)) pasar(x, a, x.getAttribute(a), (t) => x.setAttribute(a, t));
}
