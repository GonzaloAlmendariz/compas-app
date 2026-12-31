// Tablas del panorama de indicadores. El Word, la presentación, la impresión y la página de resultados usan las mismas.
import { POCOS } from "../dominio/medicion/informe-panorama.js";
import { COLOR as C } from "./ooxml.js";

const EN_FILA = 5; // indicadores que caben como columnas
const TONOS = ["", C.fondoMarca, "D0D7FE"]; // el color de la organización los cambia, como a los demás
export const tituloDePanorama = (P) => `Indicadores por ${P.cruce.toLowerCase()}${P.medicion && P.medicion !== "Total" ? `, ${P.medicion.toLowerCase()}` : ""}`;
export const notaDePanorama = (P) => P.nota ?? [P.niveles && "En cada indicador, un tono más oscuro es una cifra más alta.", P.pocos && `Con un asterisco, categorías con menos de ${POCOS} casos con dato${P.niveles ? ", que no llevan tono" : ""}.`, "La meta se fijó para el total. Las diferencias no llevan prueba de significancia."].filter(Boolean).join(" ");

// Con más indicadores que columnas y pocas categorías, cada indicador va en una fila: así caben todos en la misma tabla
const enFilas = (P) => !P.periodos && P.indicadores.length > EN_FILA && P.filas.length <= EN_FILA + 1;
function traspuesta(P, alto) {
  const n = Math.ceil(P.indicadores.length / alto) || 1, por = Math.ceil(P.indicadores.length / n);
  return Array.from({ length: n }, (_, t) => {
    const de = t * por, ms = P.indicadores.slice(de, de + por), nivel = (i, c) => P.filas[c - 1]?.celdas[de + i - 1]?.nivel;
    return {
      filas: [["Indicador", ...P.filas.map((f) => f.nombre), "Total"], ...ms.map((m, i) => [conUnidad(m), ...P.filas.map((f) => enCelda(m, f.celdas[de + i])), delTotal(P, m)])],
      fondo: (i, c) => TONOS[(i && c && nivel(i, c)) || 0], fuerte: (i, c) => c === 0 || c > P.filas.length, parte: n > 1 ? `, ${t + 1} de ${n}` : "",
    };
  });
}
const conUnidad = (m) => m.indicador + (m.unidadAparte ? `\n${m.unidadAparte}` : ""), enCelda = (m, x) => (x ? `${m.pc(x.v.cifra)}${x.pocos ? " *" : ""}\n${m.base(x.v)}` : "Sin dato");
const delTotal = (P, m) => { const v = m.mediciones.find((x) => x.nombre === P.medicion) ?? m.ultima; return `${m.pc(v.cifra)}\n${m.base(v)}`; };

/** @param alto filas por tabla @returns [{ filas: textos, la primera es la cabecera, con el total en la última fila o columna, fondo(fila, columna), fuerte(fila, columna), parte }] */
export function tablasDePanorama(P, alto = Infinity) {
  if (enFilas(P)) return traspuesta(P, alto);
  const n = Math.ceil(P.indicadores.length / EN_FILA), de = Math.ceil(P.indicadores.length / n), q = Math.ceil(P.filas.length / alto) || 1, por = Math.ceil(P.filas.length / q), total = n * q;
  return Array.from({ length: total }, (_, t) => {
    const k = Math.floor(t / q), j = t % q, van = (l) => l.slice(k * de, (k + 1) * de), grupo = P.filas.slice(j * por, (j + 1) * por), ms = van(P.indicadores);
    return {
      filas: [[P.cruce, ...ms.map(conUnidad)],
        ...grupo.map((f) => [f.nombre, ...van(f.celdas).map((x, i) => enCelda(ms[i], x))]),
        ["Total", ...ms.map((m) => delTotal(P, m))]],
      fondo: (i, c) => TONOS[(c && grupo[i - 1] && van(grupo[i - 1].celdas)[c - 1]?.nivel) || 0],
      fuerte: (i, c) => c === 0 || i === grupo.length + 1, parte: total > 1 ? `, ${t + 1} de ${total}` : "",
    };
  });
}
