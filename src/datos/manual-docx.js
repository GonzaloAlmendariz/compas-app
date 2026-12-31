// Manual de aplicación en Word. La vista previa y la impresión usan estas mismas tablas.
import { fecha } from "../textos/formatos.js";
import { ANCHO, documento, h1, h2, lienzo, logo, nuevaPagina, p, r, tabla, textoDelEquipo } from "./docx.js";
import { COLOR as C } from "./ooxml.js";

/** Una fila por pregunta: su número, el texto con su condición y su ayuda, cómo se registra y dónde se usa. */
export const cabezaDelManual = (P) => (P.deFicha ? ["Criterio", "Registro"] : ["N.º", "Pregunta", "Registro", "Uso"]);
export const tituloDePreguntas = (P) => (P.deFicha ? "Criterios" : "Preguntas");
export const controlEnTabla = (P) => [["Dato", "Momento", "Indicación"], ...P.control.map((c) => [c.texto, c.momento, c.ayuda || ""])];

/** @param P objeto de manualDeAplicacion() @param hoy fecha AAAA-MM-DD @returns Uint8Array */
export function escribirManual(P, hoy) {
  const { graficos } = lienzo(), lista = (l) => l.map((x) => p(x, { lista: 1 }));
  const fila = (q) => [...(P.deFicha ? [] : [p(r(String(q.n), { b: 1, c: C.marca, s: 11 }), { despues: 0 })]), (q.cuando ? p(r(`${q.cuando}.`, { i: 1, c: C.tinta2, s: 9 }), { despues: 20 }) : "") + p(r(q.texto, { b: 1, s: 10 }), { despues: q.ayuda ? 40 : 0 }) + (q.ayuda ? p(r(q.ayuda, { s: 9.5 }), { despues: 0 }) : ""), q.registro, ...(P.deFicha ? [] : [q.uso])];
  const cuerpo = [
    logo(P, 4.5, 1.3, 160), p(r(P.tipo, { c: C.marca, b: 1, s: 12 }), { despues: 60 }), p(r(P.estudio), { estilo: "Ttulo" }), p(r([P.autor, fecha(hoy), P.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". "), { c: C.tinta2, s: 11 }), { despues: 240 }),
    ...P.apartados.flatMap((a) => [h1(a.titulo), ...(a.lista ? lista(a.lista) : [textoDelEquipo(a.texto, a.titulo.toLowerCase())])]), ...(P.control.length ? [h1("Datos de control"), tabla([3800, 1400, ANCHO - 5200], controlEnTabla(P), { cabeza: 1 })] : []),
    nuevaPagina(tituloDePreguntas(P)), ...P.secciones.flatMap((s) => [s.nombre ? h2(s.nombre) : "", ...(s.cuando ? [p(r(`${s.cuando}.`, { i: 1, c: C.tinta2, s: 10 }), { junto: 1 })] : []), tabla(P.deFicha ? [5638, 4000] : [560, 3900, 3078, 2100], [cabezaDelManual(P), ...s.preguntas.map(fila)], { cabeza: 1 })]),
    ...(P.comprobaciones.length ? [h1("Comprobaciones antes de terminar"), ...lista(P.comprobaciones)] : []),
  ].join("");
  return documento(P, cuerpo, graficos, false);
}
