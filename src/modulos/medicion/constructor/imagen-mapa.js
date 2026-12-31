// El mapa como PNG, a doble resolución. Los colores y la letra salen de los tokens de la app.
import { dibujoDelMapa } from "../../../dominio/medicion/dibujo-mapa.js";

/** @returns Promise<Blob> */
export function imagenDelMapa(e) {
  const estilo = getComputedStyle(document.documentElement), color = (n) => estilo.getPropertyValue(`--${n}`).trim(), letra = estilo.getPropertyValue("--letra").trim() || "sans-serif";
  const lienzo = document.createElement("canvas"), c = lienzo.getContext("2d"), fuente = (tam, peso) => { c.font = `${peso} ${tam}px ${letra}`; }, medir = (t, tam, peso) => { fuente(tam, peso); return c.measureText(t).width; };
  const { ancho, alto, piezas } = dibujoDelMapa(e, medir), escala = Math.min(2, 16000 / alto, Math.sqrt(16e6 / (ancho * alto))); // un lienzo más grande no se dibuja en algunos navegadores
  lienzo.width = Math.round(ancho * escala); lienzo.height = Math.round(alto * escala); c.scale(escala, escala); c.fillStyle = color("superficie"); c.fillRect(0, 0, ancho, alto);
  for (const p of piezas) {
    if (p.tipo === "texto") { fuente(p.tam, p.peso); c.fillStyle = color({ tinta: "tinta", apagada: "tinta-3", marca: "marca" }[p.tono]); c.fillText(p.t, p.x, p.y); continue; }
    if (p.tipo === "caja") { c.beginPath(); c.roundRect(p.x, p.y, p.w, p.h, 10); c.fillStyle = color("superficie"); c.fill(); c.lineWidth = 1; c.setLineDash([]); c.strokeStyle = color("linea-control"); c.stroke(); continue; }
    c.lineWidth = 1.5; c.setLineDash(p.clase === "base" ? [5, 4] : []); c.strokeStyle = color(p.clase === "interna" ? "linea-control" : "marca"); c.stroke(new Path2D(p.d));
  }
  return new Promise((listo, falla) => lienzo.toBlob((b) => (b ? listo(b) : falla(new Error("No se pudo crear la imagen"))), "image/png"));
}
