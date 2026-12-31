// Informe consolidado de una evaluación con ficha, en Word. Las evaluaciones van por código, sin nombres.
import { redondear } from "../dominio/util.js";
import { fecha } from "../textos/formatos.js";
import { ANCHO, documento, h1, h2, lienzo, logo, nuevaPagina, p, r, salto, tabla, bloqueDeCifras, textoDelEquipo } from "./docx.js";
import { COLOR as C, graficoBarras, graficoRespuestas } from "./ooxml.js";

export const TONO = { critico: "7D8296", incompleto: C.no }; // el gris oscuro distingue el criterio crítico
const POR_GRAFICO = 12, d1 = (x) => redondear(x, 1).toFixed(1), negrita = (t) => p(r(String(t), { b: 1, s: 9.5 }), { despues: 0 });
const nota = (t) => p(r(t, { c: C.tinta3, s: 8.5 }));

const pct = (x) => `${d1(x)}\u00a0%`, tonos = (l) => l.map((x) => ({ ...x, partes: x.partes.map((y) => ({ ...y, tono: TONO[y.id] })) }));
/** Cifras de la primera página: [rótulo, valor, nota]. */
export function cifrasDelConsolidado(m) {
  const g = m.general, [alto] = g.partes, de = (x) => `${x.n} de ${g.total}`, critico = g.partes.find((x) => x.id === "critico"), incompleto = g.partes.find((x) => x.id === "incompleto");
  return [[alto.rotulo, pct(alto.pct), de(alto)], ["Mediana del puntaje", g.mediana === null ? "Sin puntaje" : d1(g.mediana), `${g.conPuntaje} con puntaje`], ["Criterio crítico", pct(critico.pct), `${de(critico)}, incumplido`], ["Incompletas", pct(incompleto.pct), de(incompleto)]];
}
/** Tablas del informe. La primera fila es la cabecera. */
export function tablasDelConsolidado(m) {
  const g = m.general, fila = (f, nombre = f.nombre) => [nombre, ...f.partes.map((x) => x.n), f.total, f.mediana === null ? "" : d1(f.mediana)];
  return {
    cruce: (columna, filas) => [[columna, ...g.partes.map((x) => x.rotulo), "Total", "Mediana"], ...filas.map((f) => fila(f)), fila(g, "Total")],
    criticos: m.criticos.length ? [["Criterio", "Incumplen", "Respondieron"], ...m.criticos.map((x) => [x.texto, `${x.n} (${pct((100 * x.n) / x.base)})`, x.base])] : null,
    ficha: [["Parte y sección", "Peso", "Criterios", "Tipo de producción"], ...m.ficha.partes.flatMap((x) => [[x.nombre, `${x.peso}\u00a0%`, "", ""], ...x.secciones.map((s) => [s.nombre, `${s.peso}\u00a0%`, s.criterios, s.tipos])])], niveles: [["Nivel", "Puntaje"], ...m.ficha.niveles],
    casos: [["Código", "Región", "Tipo", "Fecha", "Puntaje", "Resultado"], ...m.casos.map((x) => [x.codigo, x.region, x.tipo, fecha(x.fecha) || "Sin fecha", x.puntaje !== null ? d1(x.puntaje) : x.minimo === null ? "Sin puntaje" : `${d1(x.minimo)} a ${d1(x.maximo)}`, x.resultado])],
  };
}
/** Barras de un cruce, partidas si tiene muchas categorías. cm y px: alto en el documento y en la vista previa. */
export function barrasDelConsolidado(filas, columna) {
  const l = tonos(filas); return Array.from({ length: Math.ceil(l.length / POR_GRAFICO) }, (_, i) => l.slice(i * POR_GRAFICO, (i + 1) * POR_GRAFICO)).map((x) => ({ g: graficoRespuestas(x, 9, columna), cm: 1.5 + x.length * 0.75, px: 75 + x.length * 28, texto: x.map((f) => `${f.nombre}: ${f.partes.map((y) => `${y.rotulo}, ${d1(y.pct)} %`).join("; ")}`).join(". ") }));
}
export const barrasDeCriterios = (m) => ({ g: graficoBarras(m.bajos.map((x) => [x.criterio.texto, x.promedio]), "Criterio", ["Promedio"]), cm: 1 + m.bajos.length * 0.85, px: 38 + m.bajos.length * 32, texto: m.bajos.map((x) => `${x.criterio.texto}: ${d1(x.promedio)}`).join("; ") });
export const NOTAS = {
  cruce: (filas) => `Porcentaje de evaluaciones. Base: ${filas.map((f) => `${f.nombre}, ${f.total}`).join("; ")}.`,
  bajos: (m) => `Promedio de 0 a 100 puntos entre quienes respondieron. Base, en el mismo orden: ${m.bajos.map((x) => x.base).join(", ")}.`,
  pesos: "El peso de cada sección es dentro de su parte y de su tipo de producción. Lo que no aplica sale del cálculo y su peso se reparte.",
  niveles: "Un criterio crítico incumplido define el resultado, sin importar el puntaje.", sinCriticos: "Ninguna evaluación incumple un criterio crítico.",
  fechas: (m) => (!m.desde ? "" : `Las evaluaciones se hicieron ${m.desde === m.hasta ? `el ${fecha(m.desde)}` : `entre el ${fecha(m.desde)} y el ${fecha(m.hasta)}`}.`),
};

/** @param m objeto de consolidado() @param hoy fecha AAAA-MM-DD @returns Uint8Array */
export function escribirConsolidado(m, hoy) {
  const { graficos, grafico } = lienzo(), T = tablasDelConsolidado(m), k = Math.floor(5600 / m.general.partes.length), chica = (t) => p(r(t, { c: C.tinta2, s: 9.5 }), { antes: 120 }), dibujo = (x) => grafico(x.g, x.cm, x.texto);
  const cuadro = (columna, filas) => { const f = T.cruce(columna, filas); return tabla([ANCHO - k * m.general.partes.length - 1650, ...m.general.partes.map(() => k), 700, 950], f.map((x, i) => (i === f.length - 1 ? x.map(negrita) : x)), { cabeza: 1 }); };
  const cruce = (titulo, columna, filas) => [titulo && h2(titulo), ...barrasDelConsolidado(filas, columna).map(dibujo), nota(NOTAS.cruce(filas)), cuadro(columna, filas)];
  const cuerpo = [
    logo(m, 7, 2.4, 0), p(r(m.tipo, { c: C.marca, b: 1, s: 12 }), { antes: m.aspecto.logo ? 2600 : 3600, despues: 120 }), p(r(m.estudio), { estilo: "Ttulo" }), p(r(`Ficha, versión ${m.version}${m.filtros ? `. ${m.filtros}` : ""}`, { c: C.tinta2, s: 14 }), { despues: 900 }), p(r(fecha(hoy), { c: C.tinta2, s: 11 })), ...(m.ejemplo ? [p(r("Datos inventados", { c: C.tinta2, s: 11 }))] : []), salto,
    h1("Resumen ejecutivo"), bloqueDeCifras(cifrasDelConsolidado(m)), p(m.oraciones.join(" "), { antes: 200 }), textoDelEquipo(m.textos.resumen, "resumen ejecutivo"),
    ...(m.tipos.length > 1 ? cruce("Resultados por tipo de producción", "Tipo", m.tipos) : []), nuevaPagina("Resultados por región"), ...cruce("", "Región", m.regiones),
    h1("Criterios críticos incumplidos"), T.criticos ? tabla([ANCHO - 3000, 1500, 1500], T.criticos, { cabeza: 1 }) : p(NOTAS.sinCriticos),
    ...(m.bajos.length ? [h1("Criterios con menor puntaje"), dibujo(barrasDeCriterios(m)), nota(NOTAS.bajos(m))] : []),
    h1("Conclusiones"), textoDelEquipo(m.textos.conclusiones, "conclusiones"), h1("Recomendaciones"), textoDelEquipo(m.textos.recomendaciones, "recomendaciones"),
    h1("Alcance y limitaciones"), ...(m.desde ? [p(NOTAS.fechas(m))] : []), ...m.limitaciones.map((x) => p(x, { lista: 1 })),
    nuevaPagina("Anexo. Ficha de evaluación"), tabla([4238, 1300, 1300, 2800], T.ficha.map((f) => (f[2] === "" ? f.map(negrita) : f)), { cabeza: 1 }), chica(NOTAS.pesos), h2("Niveles"), tabla([4238, 5400], T.niveles, { cabeza: 1 }), chica(NOTAS.niveles),
    nuevaPagina("Anexo. Resultado por código"), tabla([1250, 1350, 1550, 1350, 1438, 2700], T.casos, { cabeza: 1, alto: 50 }),
  ].join("");
  return documento(m, cuerpo, graficos, true);
}
