// Tablas del panorama de indicadores. El Word, la presentación, la impresión y la página de resultados usan las mismas.
import { POCOS } from "../dominio/medicion/informe-panorama.js";
import { COLOR as C } from "./ooxml.js";

const EN_FILA = 5; // indicadores que caben como columnas
const TONOS = ["", C.fondoMarca, "D0D7FE"]; // el color de la organización los cambia, como a los demás
export const tituloDePanorama = (P) => `Indicadores por ${P.cruce.toLowerCase()}, ${P.medicion.toLowerCase()}`;
export const notaDePanorama = (P) => [P.niveles && "En cada indicador, un tono más oscuro es una cifra más alta.", P.pocos && `Con un asterisco, categorías con menos de ${POCOS} casos con dato${P.niveles ? ", que no llevan tono" : ""}.`, "La meta se fijó para el total. Las diferencias no llevan prueba de significancia."].filter(Boolean).join(" ");

/** @param alto categorías por tabla @returns [{ filas: textos, la primera es la cabecera y la última el total, fondo(fila, columna), parte }] */
export function tablasDePanorama(P, alto = Infinity) {
  const n = Math.ceil(P.indicadores.length / EN_FILA), de = Math.ceil(P.indicadores.length / n), q = Math.ceil(P.filas.length / alto) || 1, por = Math.ceil(P.filas.length / q), total = n * q;
  return Array.from({ length: total }, (_, t) => {
    const k = Math.floor(t / q), j = t % q, van = (l) => l.slice(k * de, (k + 1) * de), grupo = P.filas.slice(j * por, (j + 1) * por), ms = van(P.indicadores), id = P.medicion;
    return {
      filas: [[P.cruce, ...ms.map((m) => m.indicador + (m.clase === "promedio" && m.unidad ? `\n${m.unidad}` : ""))],
        ...grupo.map((f) => [f.nombre, ...van(f.celdas).map((x, i) => (x ? `${ms[i].pc(x.v.cifra)}${x.pocos ? " *" : ""}\n${ms[i].base(x.v)}` : "Sin dato"))]),
        ["Total", ...ms.map((m) => { const v = m.mediciones.find((x) => x.nombre === id); return `${m.pc(v.cifra)}\n${m.base(v)}`; })]],
      fondo: (i, c) => TONOS[(c && grupo[i - 1] && van(grupo[i - 1].celdas)[c - 1]?.nivel) || 0],
      parte: total > 1 ? `, ${t + 1} de ${total}` : "",
    };
  });
}
