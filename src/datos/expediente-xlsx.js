// Expediente en Excel: dibuja los gráficos del tablero sobre las celdas del libro y pone la identidad de la institución.
import { esLetra, logoEn, pintar, temaCompleto, textoDelLogo } from "./aspecto.js";
import { graficoEvolucion, graficoPeriodos } from "./ooxml.js";
import { escribirXlsx } from "./xlsx.js";

/** El gráfico de los informes lee una hoja propia. Aquí lee las celdas del libro, así que cambia con ellas. */
function enElLibro(g) {
  const { xml } = g.clase === "periodos" ? graficoPeriodos(g.periodos, g.meta, 9, g.escala) : graficoEvolucion(g.mediciones, g.meta, g.unir, 9, g.escala);
  const suyo = xml.replace(/datos!\$([A-Z])\$\d+(:\$[A-Z]\$\d+)?/g, (_, c, rango) => (rango ? g.celdas : g.nombres)[c]).replace(/<c:externalData.*?<\/c:externalData>/, "")
    .replace(/formatCode="(#,##0(?:\.0)?|0\.0)" sourceLinked="0"/g, (_, f) => `formatCode="${f};-${f};;" sourceLinked="0"`); // un periodo que no existe todavía no lleva "0"
  return g.pct && g.escala.maximo === 100 ? suyo : suyo.replace(/<c:max val="[^"]*"\/>/g, "").replace(/<c:majorUnit val="[^"]*"\/>/g, ""); // si la cifra crece, el eje crece con ella
}
/** @param hojas las de expediente() @returns Uint8Array */
export function escribirExpediente(hojas, aspecto) {
  const logo = logoEn(aspecto, 240, 44), tema = { ...temaCompleto(aspecto), ...(esLetra(aspecto?.letra) && { Calibri: aspecto.letra.trim() }) };
  return escribirXlsx(hojas.map((h) => (!h.graficos ? h : { ...h, dibujos: [...(logo && h.logo ? [{ bytes: logo.bytes, nombre: textoDelLogo(aspecto), col: 0, fila: 0, ancho: logo.ancho, alto: logo.alto }] : []), ...h.graficos.map((g) => ({ xml: enElLibro(g), nombre: g.nombre, col: g.col, fila: g.fila, ancho: g.ancho, alto: g.alto }))] })), (x) => pintar(x, tema));
}
