// Informe de avance de una medición, en Word. La vista previa y la impresión usan estas mismas tablas.
import { NOTA_COMPLETITUD } from "../dominio/medicion/completitud.js";
import { redondear } from "../dominio/util.js";
import { fecha } from "../textos/formatos.js";
import { ANCHO, bloqueDeCifras, documento, h1, lienzo, p, pendiente, r, tabla } from "./docx.js";
import { COLOR as C, graficoRespuestas } from "./ooxml.js";

/** Cifras de la cabecera: rótulo, valor y nota. */
export const cifrasDeAvance = (A) => [A.casos ? ["Avance", `${redondear(A.casos.pct, 1).toFixed(1)}\u00a0%`, `${A.casos.recibidos} de ${A.casos.previstos} ${A.varios}`] : ["Registros recibidos", String(A.registros), A.registros === 1 ? A.uno : A.varios], ["Fuentes", `${A.recibidas} de ${A.fuentes.length}`, "recibidas"], ["Por revisar", String(A.porRevisar), A.porRevisar === 1 ? "registro" : "registros"]];
/** Tablas del informe. La primera fila es la cabecera. Lo que va después de un salto de línea es detalle de la celda. */
export const tablasDeAvance = (A) => ({
  grupos: A.partes.length > 1 ? [["Grupo", "Previstos", "Recibidos", "Por recibir"], ...[...A.partes, { nombre: "Total", previstos: A.casos.previstos, recibidos: A.casos.recibidos }].map((x) => [x.nombre, x.previstos, x.recibidos, x.previstos - x.recibidos])] : null,
  fuentes: [["Fuente", "Estado", "Fecha límite", "Registros", "Por revisar", "Repetidos"], ...A.fuentes.map((f) => [[f.nombre, f.parte, f.responsable].filter(Boolean).join("\n"), `${f.estado}${f.cargada ? `\n${fecha(f.cargada)}` : ""}`, f.limite ? fecha(f.limite) : "Sin fecha", ...(f.cargada ? [f.registros, f.porRevisar, f.repetidos] : ["", "", ""])])],
  revisar: A.revisar.length ? [["Variable", "Respuestas distintas", "Registros"], ...A.revisar.map((x) => [x.variable, x.respuestas, x.registros])] : null,
  faltantes: A.faltantes,
  codigos: A.conCodigos && A.partes.some((x) => x.faltan.length) ? [[A.partes.length > 1 ? "Grupo" : "Padrón", "Códigos"], ...A.partes.filter((x) => x.faltan.length).map((x) => [x.nombre, x.faltan.join(", ")])] : null,
});
/** Gráfico de lo recibido y lo que falta por grupo. null si no hay padrón. */
export function graficoDeAvance(A) {
  if (!A.partes.length) return null;
  const l = A.partes.slice(0, 12).filter((x) => x.previstos), pct = (n, x) => (100 * n) / x.previstos;
  return { g: graficoRespuestas(l.map((x) => ({ nombre: x.nombre, partes: [{ rotulo: "Recibidos", suma: true, tono: C.fuerte, pct: pct(x.recibidos, x) }, { rotulo: "Por recibir", suma: false, tono: C.no, pct: pct(x.previstos - x.recibidos, x) }] })), 9, "Grupo"), cm: 1.5 + l.length * 0.75, px: 57 + l.length * 28, texto: l.map((x) => `${x.nombre}: ${x.recibidos} de ${x.previstos}`).join("; ") };
}
export const PENDIENTE_AVANCE = "situación y próximos pasos";

/** @param A objeto de informeDeAvance() @param hoy fecha AAAA-MM-DD @returns Uint8Array */
export function escribirAvance(A, hoy) {
  const { graficos, grafico } = lienzo(), t = tablasDeAvance(A), g = graficoDeAvance(A), chico = (x) => p(r(x, { c: C.tinta3, s: 8.5 }));
  const cuerpo = [
    p(r(`${A.tipo}. ${A.medicion}`, { c: C.marca, b: 1, s: 12 }), { despues: 60 }), p(r(A.estudio), { estilo: "Ttulo" }), p(r([A.autor, fecha(hoy), A.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". "), { c: C.tinta2, s: 11 }), { despues: 240 }), bloqueDeCifras(cifrasDeAvance(A)),
    ...(g ? [h1("Registros recibidos"), grafico(g.g, g.cm, g.texto), chico(`Porcentaje de ${A.varios} del padrón.`), ...(t.grupos ? [tabla([ANCHO - 5100, 1700, 1700, 1700], t.grupos, { cabeza: 1 })] : [])] : []),
    h1("Fuentes"), tabla([3238, 1600, 1500, 1100, 1100, 1100], t.fuentes, { cabeza: 1 }),
    ...(t.revisar ? [h1("Datos por revisar"), tabla([ANCHO - 4000, 2200, 1800], t.revisar, { cabeza: 1 })] : []),
    ...(t.faltantes ? [h1("Datos que faltan por pregunta"), p(r(NOTA_COMPLETITUD), { junto: 1 }), tabla([ANCHO - 5200, 1300, 1300, 1300, 1300], t.faltantes, { cabeza: 1 })] : []),
    h1("Situación y próximos pasos"), A.texto ? A.texto.split(/\n+/).map((x) => p(r(x))).join("") : pendiente(PENDIENTE_AVANCE),
    h1("Alcance"), ...A.notas.map((x) => p(x, { lista: 1 })),
    ...(t.codigos ? [h1("Anexo. Códigos por recibir"), tabla([2600, ANCHO - 2600], t.codigos, { cabeza: 1 })] : []),
  ].join("");
  return documento(A, cuerpo, graficos, false);
}
