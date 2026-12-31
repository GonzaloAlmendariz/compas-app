// Fichas por categoría en Word: una hoja por cada una. La vista previa y la impresión usan estas mismas tablas.
import { barrasDeFicha } from "../dominio/medicion/fichas.js";
import { intervaloEnTexto } from "../dominio/medicion/informe.js";
import { idDesde, redondear } from "../dominio/util.js";
import { fecha } from "../textos/formatos.js";
import { POCOS } from "../dominio/medicion/informe-panorama.js";
import { ANCHO, NOTA_RANGOS, TITULO_RANGOS, detalladas, documento, h1, h2, lienzo, logo, nuevaPagina, p, r, tabla } from "./docx.js";
import { COLOR as C, graficoBarras } from "./ooxml.js";

const signo = (x) => `${x > 0.049 ? "+" : x < -0.049 ? "\u2212" : ""}${redondear(Math.abs(x), 1).toFixed(1)}`;
const conError = (m, v) => par(m, v) + (v?.intervalo ? `\n${intervaloEnTexto(m, v).replaceAll("\u00a0%", "")}` : "");
const par = (m, v) => (v ? `${m.pc(v.cifra)}\n${m.base(v)}` : "Sin dato"), nombreDe = (m) => m.indicador + (m.clase === "promedio" && m.unidad ? `\n${m.unidad}` : "");
const EN_FILA = 5; // indicadores que caben como columnas

/** Tabla de una ficha. La primera fila es la cabecera. */
export const filasDeFicha = (F, x) => [["Indicador", ...F.mediciones, ...(F.dos ? ["Cambio"] : []), `Total${F.dos ? `, ${F.mediciones.at(-1).toLowerCase()}` : ""}`, "Diferencia con el total", "Meta"],
  ...x.filas.map((f) => [nombreDe(f.m), ...f.valores.map((v) => conError(f.m, v)), ...(F.dos ? [f.cambio === null ? (f.valores.every(Boolean) ? "No comparable" : "Sin dato") : signo(f.cambio)] : []), conError(f.m, f.total), f.diferencia === null ? "Sin dato" : signo(f.diferencia), f.m.metaTexto + (f.meta ? `\n${f.meta}` : "")])];
const pocos = (v) => Boolean(v) && v.conDato < POCOS;
export const notaComparativo = (F) => (F.fichas.some((x) => x.filas.some((f) => pocos(f.valores.at(-1)))) ? `Con un asterisco, cifras con menos de ${POCOS} casos con dato.` : "");
/** Una fila por categoría y una columna por indicador, en la última medición. Con más de cinco indicadores salen varias tablas. */
export function comparativo(F) {
  // Con más indicadores que columnas y pocas categorías, cada indicador va en una fila de una sola tabla
  const cifra = (f) => { const v = f.valores.at(-1); return pocos(v) ? par(f.m, v).replace("\n", " *\n") : par(f.m, v); };
  if (F.indicadores.length > EN_FILA && F.fichas.length <= EN_FILA + 1) return [[["Indicador", ...F.fichas.map((x) => x.nombre), "Total del estudio"], ...F.indicadores.map((m, i) => [nombreDe(m), ...F.fichas.map((x) => cifra(x.filas[i])), par(m, F.fichas[0].filas[i].total)])]];
  const n = Math.ceil(F.indicadores.length / EN_FILA), de = Math.ceil(F.indicadores.length / n);
  return Array.from({ length: n }, (_, k) => { const van = (l) => l.slice(k * de, (k + 1) * de); return [[F.cruce, ...van(F.indicadores).map(nombreDe)], ...F.fichas.map((x) => [x.nombre, ...van(x.filas).map(cifra)]), ["Total del estudio", ...van(F.fichas[0].filas).map((f) => par(f.m, f.total))]]; });
}
export const NOTA_FICHA = (F) => `La diferencia es la cifra de la ficha menos la del total del estudio${F.dos ? `, en la medición de ${F.mediciones.at(-1).toLowerCase()}` : ""}. En porcentajes va en puntos porcentuales. La meta se fijó para el total.${F.muestreo ? ` La tercera línea de cada cifra es su intervalo. ${F.muestreo.cifras}` : ""}`;
export const altoDeBarras = (b) => 1.2 + b.filas.length * 1.4;
export const textoDeBarras = (b) => b.filas.map(([n, t, x]) => `${n}: ${x}\u00a0%, total ${t}\u00a0%`).join("; ");
const anchos = (n, primera, ultima = 0) => { const q = ultima ? n - 1 : n, k = Math.floor((ANCHO - primera - ultima) / q); return [ANCHO - k * q - ultima, ...Array(q).fill(k), ...(ultima ? [ultima] : [])]; };

function hoja(F, x, grafico, titulo) {
  const filas = filasDeFicha(F, x), b = barrasDeFicha(x);
  return [titulo, tabla(anchos(filas[0].length - 1, 2350, 1400), detalladas(filas), { cabeza: 1 }), p(r(NOTA_FICHA(F), { c: C.tinta2, s: 9 }), { antes: 120 }),
    ...(b ? [h2(`Indicadores en porcentaje${F.dos ? `, ${F.mediciones.at(-1).toLowerCase()}` : ""}`), grafico(graficoBarras(b.filas, "Indicador", b.series), altoDeBarras(b), textoDeBarras(b))] : []),
    ...(x.limites.length ? [h2("Límites de estas cifras"), ...x.limites.map((t) => p(t, { lista: 1 }))] : []),
    ...(x.rangos ? [h2(TITULO_RANGOS), tabla(anchos(x.rangos[0].length - 1, 4400), detalladas(x.rangos), { cabeza: 1 }), p(r(NOTA_RANGOS, { c: C.tinta2, s: 9 }), { antes: 120 })] : [])].join("");
}
const cabeza = (F, hoy, titulo) => [logo(F, 4.5, 1.3, 160), p(r(F.tipo, { c: C.marca, b: 1, s: 12 }), { despues: 60 }), p(r(titulo), { estilo: "Ttulo" }), p(r([titulo === F.estudio ? "" : F.estudio, F.autor, fecha(hoy), F.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". "), { c: C.tinta2, s: 11 }), { despues: 240 })];

const tablaDe = (t, titulo = h2) => [titulo(t.titulo), tabla(t.anchos.map((q) => Math.floor((ANCHO * q) / 100)), detalladas(t.filas), { cabeza: 1 }), ...(t.nota ? [p(r(t.nota, { c: C.tinta2, s: 9 }), { antes: 120 })] : [])];
const entrega = (x) => x.tablas.flatMap((t) => tablaDe(t)).join("");
/** Devolución a quien entregó la información: lo recibido de todos y una hoja para cada responsable. @param F objeto de devolucion() */
export const escribirDevolucion = (F, hoy) => documento(F, [...cabeza(F, hoy, F.estudio), ...tablaDe(F.resumen, h1), ...F.fichas.map((x) => nuevaPagina(x.nombre) + entrega(x))].join(""), [], false);
/** Un archivo por responsable, sin nada de los demás. */
export const devolucionesSueltas = (F, hoy) => { const usados = []; return F.fichas.map((x) => { usados.push(idDesde(x.nombre, usados)); return [`${usados.at(-1)}.docx`, documento({ ...F, tipo: `${F.tipo}: ${x.nombre}` }, [...cabeza(F, hoy, x.nombre), entrega(x)].join(""), [], false)]; }); };

/** Todas las categorías: una tabla que las compara y una hoja para cada una. @param F objeto de fichas() @returns Uint8Array */
export function escribirFichas(F, hoy) {
  const { graficos, grafico } = lienzo();
  const cuerpo = [...cabeza(F, hoy, F.estudio), h1(`Cifras por ${F.cruce.toLowerCase()}${F.dos ? `, ${F.mediciones.at(-1).toLowerCase()}` : ""}`), ...comparativo(F).flatMap((t, i) => [...(i ? [p("", { despues: 60 })] : []), tabla(anchos(t[0].length - 1, 2200), detalladas(t), { cabeza: 1 })]), ...(notaComparativo(F) ? [p(r(notaComparativo(F), { c: C.tinta2, s: 9 }), { antes: 120 })] : []),
    ...F.fichas.map((x) => hoja(F, x, grafico, nuevaPagina(x.nombre)))].join("");
  return documento(F, cuerpo, graficos, false);
}
/** Un archivo por categoría, para entregar a cada una solo sus cifras y las del total. @returns [[nombre, Uint8Array]] */
export const fichasSueltas = (F, hoy) => F.fichas.map((x) => { const { graficos, grafico } = lienzo(); return [`${idDesde(x.nombre)}.docx`, documento({ ...F, tipo: `${F.tipo}: ${x.nombre}` }, [...cabeza(F, hoy, x.nombre), hoja(F, x, grafico, "")].join(""), graficos, false)]; });
