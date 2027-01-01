// Resultados por pregunta en los archivos: títulos, gráficos y tablas que comparten Word, PowerPoint, la página y la vista previa.
import { enPartes } from "./docx.js";
import { bases, demas, graficoBarras, graficoEvolucion, graficoRespuestas } from "./ooxml.js";

export const tituloDePreguntas = (M) => (M.indicadores.length ? "Preguntas sin indicador" : "Resultados por pregunta");
/** Respuestas abiertas que se ven en la página y en la presentación. El anexo con todas va solo en el informe. */
export const conCitas = (M) => M.abiertas.filter((q) => q.citas.length);
export const TITULO_ABIERTAS = "Respuestas abiertas", ANEXO_ABIERTAS = "Anexo. Respuestas abiertas", NOTA_ANEXO_ABIERTAS = "En orden alfabético y sin los datos personales que se reconocen.", EN_ANEXO = "Todas las respuestas están en el anexo.";
export const entreComillas = (t) => `"${t}"`;
export const CADA_REGISTRO = 12; // barras por gráfico en un documento
const valor = (x) => (x === null ? "Sin dato" : `${x.toFixed(1)}\u00a0%`);

/** Gráficos con las respuestas de una pregunta: uno, o varios si hay muchas opciones. [] si no hay nada que dibujar. cm y px: alto en el documento y en la vista previa. */
export function graficosDePregunta(q, por = CADA_REGISTRO, t = 9) {
  if (!q.respuestas.length) return [];
  const dos = q.series.length > 1;
  return enPartes({ nombre: "", filas: q.respuestas }, por).map(({ filas: l }) => {
    const n = l.length, x = demas(l.map((f) => f.rotulo));
    return { g: graficoBarras(l.map((f) => [f.rotulo, ...f.valores.map((v) => v.pct)]), ["numero", "fecha"].includes(q.clase) ? "Valor" : "Respuesta", q.series, t), n, cm: 1 + n * ((dos ? 1.1 : 0.72) + x), px: Math.round(38 + n * ((dos ? 42 : 27) + x * 38)), texto: l.map((f) => `${f.rotulo}: ${f.valores.map((v) => valor(v.pct)).join(" y ")}`).join("; ") };
  });
}
const DEL_PASO = { semana: "Semana", mes: "Mes", trimestre: "Trimestre", anio: "Año" };
/** La cifra de la pregunta en cada periodo: { titulo, g, cm, px, texto, nota }. null si no la lleva. */
export function evolucionDelInforme(q, t = 9) {
  const x = q.evolucion; if (!x) return null;
  const paso = DEL_PASO[x.paso], l = x.periodos;
  return { titulo: `${x.medida === "porcentaje" ? `"${x.respuesta}"` : "Promedio"} por ${paso.toLowerCase()}`, g: graficoEvolucion(l.map((p) => ({ nombre: p.corto, cifra: p.valor })), null, true, t, { minimo: x.minimo, maximo: x.maximo }, paso), cm: 4, px: 151,
    texto: l.map((p) => `${p.nombre}: ${p.valor === null ? "Sin dato" : x.medida === "porcentaje" ? valor(p.valor) : p.valor.toFixed(1)}`).join("; "), nota: `${x.medida === "porcentaje" ? "Porcentaje de quienes tienen dato. " : ""}Base por ${paso.toLowerCase()}: ${l.map((p) => p.n).join(", ")}.` };
}
/** La barra de 100 % de cada categoría de un cruce. */
export const graficoSeparado = (g, t = 9) => ({ g: graficoRespuestas(g.dist, t, g.cruce), cm: 1.5 + g.dist.length * 0.75, px: 57 + g.dist.length * 28, texto: g.dist.map((d) => `${d.nombre}: ${d.partes.map((x) => `${x.rotulo}, ${valor(x.pct)}`).join("; ")}`).join(". ") });
export const tituloSeparado = (g) => `Por ${g.cruce.toLowerCase()}${g.medicion && `, ${g.medicion.toLowerCase()}`}`;
/** Bajo un gráfico por cruce: la base de cada categoría y, en una escala, su promedio. */
export const notaSeparada = (g) => [`${bases(g.bases, "Base")}.`, g.promedios.length && `${bases(g.promedios, "Promedio de puntos")}.`, g.nota].filter(Boolean).join(" ");
/** Una tabla por cada cinco categorías. Todas repiten el total. */
export function tablasSeparadas(g, por = 5) {
  const n = g.filas[0].length - 2, k = Math.ceil(n / por), de = Math.ceil(n / k);
  return Array.from({ length: k }, (_, i) => g.filas.map((f) => [f[0], f[1], ...f.slice(2 + i * de, 2 + (i + 1) * de)]));
}
/** Qué es el porcentaje y sobre cuántos. */
export const baseDePregunta = (q, varios) => `${q.clase === "fecha" || (q.clase === "numero" && !q.respuestas.length) ? "" : `Porcentaje de ${varios} con dato. `}Base: ${q.mediciones.length > 1 ? q.mediciones.map((m) => `${m.nombre.toLowerCase()}, ${m.base}`).join("; ") : q.mediciones[0].base}.`;
/** Una fila por pregunta con su resultado principal. La primera es la cabecera. */
export function filasDePreguntas(M) {
  const ms = [...new Map(M.solas.flatMap((q) => q.mediciones.map((m) => [m.id, m.nombre])))]; if (ms.length < 2) return [["Pregunta", "Resultado principal", "Con dato"], ...M.solas.map((q) => [q.pregunta, q.mediciones[0].lineas.join("\n"), String(q.mediciones[0].base)])];
  const van = ms.length > 3 ? [ms[0], ...ms.slice(-2)] : ms;
  return [["Pregunta", ...van.map(([, n]) => n)], ...M.solas.map((q) => [q.pregunta, ...van.map(([id]) => { const m = q.mediciones.find((x) => x.id === id); return m ? [...m.lineas, `Base: ${m.base}`].join("\n") : "No se preguntó"; })])];
}
