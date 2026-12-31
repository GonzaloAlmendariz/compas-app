// Los gráficos de una vista previa como imágenes PNG, cada uno con su título, su leyenda y su base. Se dibujan en el navegador.
import { idDesde } from "../dominio/util.js";

const texto = (n) => n?.textContent.replace(/\s+/g, " ").trim() ?? "";
/** El título más cercano antes de la figura, dentro de su sección. */
function tituloDe(figura, seccion) {
  for (let n = figura; n && n !== seccion; n = n.parentElement) for (let a = n.previousElementSibling; a; a = a.previousElementSibling) if (/^H[3-5]$/.test(a.tagName)) return texto(a);
  return "";
}
function notaDe(figura) { let n = figura.nextElementSibling; while (n?.tagName === "FIGURE") n = n.nextElementSibling; return n?.matches("p.nota") ? texto(n) : ""; }

/** Lo que lleva cada imagen: { nombre, titulo, de, leyenda: [[color, texto, si es la línea de la meta]], nota, svg }. de: el indicador o la parte a la que pertenece. */
export function figurasDe(raiz) {
  return [...raiz.querySelectorAll("figure svg")].map((svg, i) => {
    const figura = svg.closest("figure"), seccion = figura.closest("section"), h3 = texto(seccion?.querySelector("h3")), parte = h3 === "Resumen ejecutivo" ? texto(raiz.querySelector(".impreso__portada h2")) : h3, titulo = tituloDe(figura, seccion) || parte;
    const leyenda = figura.closest(".impreso__cruces") ? [...(seccion.querySelector(".impreso__leyenda")?.children ?? [])].map((x) => [x.querySelector("i")?.style.background ?? "", texto(x), Boolean(x.querySelector(".discontinua"))]) : [];
    return { nombre: `${String(i + 1).padStart(2, "0")}-${[titulo, parte === titulo ? "" : parte].filter(Boolean).map((t) => idDesde(t)).join("-")}.png`, titulo, de: parte === titulo ? "" : parte, leyenda, nota: notaDe(figura), svg };
  });
}

const NS = "http://www.w3.org/2000/svg", MARGEN = 20;
/** Copia con los colores ya resueltos: fuera de la página no existen las variables de estilo. */
function resuelta(svg) {
  const copia = svg.cloneNode(true), a = [svg, ...svg.querySelectorAll("*")], b = [copia, ...copia.querySelectorAll("*")];
  a.forEach((x, i) => { const s = getComputedStyle(x); for (const k of ["fill", "stroke"]) if (x.getAttribute(k) || x.style[k]) { b[i].style.removeProperty(k); b[i].setAttribute(k, s[k]); } });
  return copia;
}
function enLineas(ctx, t, letra, ancho) {
  ctx.font = letra; const out = [""];
  for (const p of t.split(" ")) { const x = out.at(-1) ? `${out.at(-1)} ${p}` : p; if (ctx.measureText(x).width > ancho && out.at(-1)) out.push(p); else out[out.length - 1] = x; }
  return out;
}

async function pintar({ titulo, de, leyenda, nota, svg }, escala) {
  const LETRA = getComputedStyle(svg).fontFamily || "Arial, Helvetica, sans-serif";
  const [, , w, h] = svg.getAttribute("viewBox").split(/\s+/).map(Number), ancho = w + 2 * MARGEN, lienzo = document.createElement("canvas"), ctx = lienzo.getContext("2d");
  const lineas = [...enLineas(ctx, titulo, `700 15px ${LETRA}`, w).map((t) => [t, `700 15px ${LETRA}`, "#161926", 20]), ...(de ? enLineas(ctx, de, `12px ${LETRA}`, w).map((t) => [t, `12px ${LETRA}`, "#46495b", 17]) : [])];
  const pie = nota ? enLineas(ctx, nota, `11px ${LETRA}`, w).map((t) => [t, `11px ${LETRA}`, "#46495b", 15]) : [], alto = (l) => l.reduce((t, x) => t + x[3], 0);
  const color = (c) => { const x = document.createElement("i"); x.style.color = c; svg.parentElement.append(x); const y = getComputedStyle(x).color; x.remove(); return y; };
  const filas = [[]]; let x = 0; ctx.font = `12px ${LETRA}`; // la leyenda sigue en otra línea si no cabe
  for (const [c, t, meta] of leyenda) { const n = ctx.measureText(t).width + 34; if (x + n > w && filas.at(-1).length) { filas.push([]); x = 0; } filas.at(-1).push([x, meta ? "" : color(c), t]); x += n; }
  const arriba = MARGEN + alto(lineas) + (leyenda.length ? filas.length * 20 : 0) + 8, total = arriba + h + (pie.length ? 10 + alto(pie) : 0) + MARGEN;
  lienzo.width = ancho * escala; lienzo.height = Math.round(total * escala); ctx.scale(escala, escala); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, ancho, total); ctx.textBaseline = "top";
  let y = MARGEN; const escribir = (l) => { for (const [t, letra, c, a] of l) { ctx.font = letra; ctx.fillStyle = c; ctx.fillText(t, MARGEN, y); y += a; } };
  escribir(lineas); y += 4; ctx.font = `12px ${LETRA}`;
  if (leyenda.length) for (const f of filas) { for (const [a, c, t] of f) {
    if (c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(MARGEN + a + 6, y + 6, 5, 0, 7); ctx.fill(); } else { ctx.strokeStyle = "#161926"; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(MARGEN + a, y + 6); ctx.lineTo(MARGEN + a + 14, y + 6); ctx.stroke(); ctx.setLineDash([]); }
    ctx.fillStyle = "#161926"; ctx.fillText(t, MARGEN + a + 18, y);
  } y += 20; }
  const copia = resuelta(svg); copia.setAttribute("xmlns", NS); copia.style.removeProperty("font-family"); copia.setAttribute("font-family", LETRA); copia.setAttribute("width", w * escala); copia.setAttribute("height", h * escala);
  const imagen = new Image(); imagen.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copia))}`; await imagen.decode();
  ctx.drawImage(imagen, MARGEN, arriba, w, h); y = arriba + h + 10; escribir(pie);
  const blob = await new Promise((si) => lienzo.toBlob(si, "image/png")); return new Uint8Array(await blob.arrayBuffer());
}
/** @param aviso va al pie de todas, como "Datos inventados." @returns [[nombre, Uint8Array]] de cada gráfico de la vista previa. escala 3: unos 2000 px de ancho. */
export async function imagenesDe(raiz, aviso = "", escala = 3) { const out = []; for (const f of figurasDe(raiz)) out.push([f.nombre, await pintar({ ...f, nota: [f.nota, aviso].filter(Boolean).join(" ") }, escala)]); return out; }
