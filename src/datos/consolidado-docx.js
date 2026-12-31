// Informe consolidado de una evaluación con ficha, en Word. Las evaluaciones van por código, sin nombres.
import { redondear } from "../dominio/util.js";
import { fecha } from "../textos/formatos.js";
import { ANCHO, documento, h1, h2, lienzo, logo, nuevaPagina, p, r, salto, tabla, bloqueDeCifras, textoDelEquipo } from "./docx.js";
import { COLOR as C, graficoBarras, graficoRespuestas } from "./ooxml.js";

export const TONO = { critico: "7D8296", incompleto: C.no }; // el gris oscuro distingue el criterio crítico
const POR_GRAFICO = 12, d1 = (x) => redondear(x, 1).toFixed(1), negrita = (t) => p(r(String(t), { b: 1, s: 9.5 }), { despues: 0 });
const nota = (t) => p(r(t, { c: C.tinta3, s: 8.5 }));

/** @param m objeto de consolidado() @param hoy fecha AAAA-MM-DD @returns Uint8Array */
export function escribirConsolidado(m, hoy) {
  const { graficos, grafico } = lienzo(), g = m.general, ids = g.partes, k = Math.floor(5600 / ids.length);
  const barras = (lista, primera) => { const dist = lista.map((x) => ({ ...x, partes: x.partes.map((y) => ({ ...y, tono: TONO[y.id] })) })); const out = []; for (let i = 0; i < dist.length; i += POR_GRAFICO) { const l = dist.slice(i, i + POR_GRAFICO); out.push(grafico(graficoRespuestas(l, 9, primera), 1.5 + l.length * 0.75, l.map((x) => `${x.nombre}: ${x.partes.map((y) => `${y.rotulo}, ${d1(y.pct)} %`).join("; ")}`).join(". "))); } return out.join(""); };
  const cuadro = (titulo, filas) => tabla([ANCHO - k * ids.length - 1650, ...ids.map(() => k), 700, 950], [[titulo, ...ids.map((x) => x.rotulo), "Total", "Mediana"], ...filas.map((f) => [f.nombre, ...f.partes.map((x) => x.n), f.total, f.mediana === null ? "" : d1(f.mediana)]), ["Total", ...ids.map((x) => x.n), g.total, g.mediana === null ? "" : d1(g.mediana)].map(negrita)], { cabeza: 1 });
  const cruce = (titulo, columna, filas) => [titulo && h2(titulo), barras(filas, columna), nota(`Porcentaje de evaluaciones. Base: ${filas.map((f) => `${f.nombre}, ${f.total}`).join("; ")}.`), cuadro(columna, filas)];
  const conFecha = m.desde ? (m.desde === m.hasta ? `el ${fecha(m.desde)}` : `entre el ${fecha(m.desde)} y el ${fecha(m.hasta)}`) : "";
  const [alto] = ids, critico = ids.find((x) => x.id === "critico"), incompleto = ids.find((x) => x.id === "incompleto"), de = (x) => `${x.n} de ${g.total}`;
  const cuerpo = [
    logo(m, 7, 2.4, 0), p(r(m.tipo, { c: C.marca, b: 1, s: 12 }), { antes: m.aspecto.logo ? 2600 : 3600, despues: 120 }), p(r(m.estudio), { estilo: "Ttulo" }), p(r(`Ficha, versión ${m.version}${m.filtros ? `. ${m.filtros}` : ""}`, { c: C.tinta2, s: 14 }), { despues: 900 }), p(r(fecha(hoy), { c: C.tinta2, s: 11 })), ...(m.ejemplo ? [p(r("Datos inventados", { c: C.tinta2, s: 11 }))] : []), salto,
    h1("Resumen ejecutivo"), bloqueDeCifras([[alto.rotulo, `${d1(alto.pct)}\u00a0%`, de(alto)], ["Mediana del puntaje", g.mediana === null ? "Sin puntaje" : d1(g.mediana), `${g.conPuntaje} con puntaje`], ["Criterio crítico", `${d1(critico.pct)}\u00a0%`, `${de(critico)}, incumplido`], ["Incompletas", `${d1(incompleto.pct)}\u00a0%`, de(incompleto)]]),
    p(m.oraciones.join(" "), { antes: 200 }), textoDelEquipo(m.textos.resumen, "resumen ejecutivo"),
    ...(m.tipos.length > 1 ? cruce("Resultados por tipo de producción", "Tipo", m.tipos) : []), nuevaPagina("Resultados por región"), ...cruce("", "Región", m.regiones),
    h1("Criterios críticos incumplidos"), m.criticos.length ? tabla([ANCHO - 3000, 1500, 1500], [["Criterio", "Incumplen", "Respondieron"], ...m.criticos.map((x) => [x.texto, `${x.n} (${d1((100 * x.n) / x.base)}\u00a0%)`, x.base])], { cabeza: 1 }) : p("Ninguna evaluación incumple un criterio crítico."),
    ...(m.bajos.length ? [h1("Criterios con menor puntaje"), grafico(graficoBarras(m.bajos.map((x) => [x.criterio.texto, x.promedio]), "Criterio", ["Promedio"]), 1 + m.bajos.length * 1.05, m.bajos.map((x) => `${x.criterio.texto}: ${d1(x.promedio)}`).join("; ")), nota(`Promedio de 0 a 100 puntos entre quienes respondieron. Base, en el mismo orden: ${m.bajos.map((x) => x.base).join(", ")}.`)] : []),
    h1("Conclusiones"), textoDelEquipo(m.textos.conclusiones, "conclusiones"), h1("Recomendaciones"), textoDelEquipo(m.textos.recomendaciones, "recomendaciones"),
    h1("Alcance y limitaciones"), ...(conFecha ? [p(`Las evaluaciones se hicieron ${conFecha}.`)] : []), ...m.limitaciones.map((x) => p(x, { lista: 1 })),
    nuevaPagina("Anexo. Ficha de evaluación"), tabla([4238, 1300, 1300, 2800], [["Parte y sección", "Peso", "Criterios", "Tipo de producción"], ...m.ficha.partes.flatMap((x) => [[x.nombre, `${x.peso}\u00a0%`, "", ""].map(negrita), ...x.secciones.map((s) => [s.nombre, `${s.peso}\u00a0%`, s.criterios, s.tipos])])], { cabeza: 1 }),
    p(r("El peso de cada sección es dentro de su parte y de su tipo de producción. Lo que no aplica sale del cálculo y su peso se reparte.", { c: C.tinta2, s: 9.5 }), { antes: 120 }), h2("Niveles"), tabla([4238, 5400], [["Nivel", "Puntaje"], ...m.ficha.niveles], { cabeza: 1 }), p(r("Un criterio crítico incumplido define el resultado, sin importar el puntaje.", { c: C.tinta2, s: 9.5 }), { antes: 120 }),
    nuevaPagina("Anexo. Resultado por código"), tabla([1400, 1500, 1700, 1400, 1438, 2200], [["Código", "Región", "Tipo", "Fecha", "Puntaje", "Resultado"], ...m.casos.map((x) => [x.codigo, x.region, x.tipo, fecha(x.fecha) || "Sin fecha", x.puntaje !== null ? d1(x.puntaje) : x.minimo === null ? "Sin puntaje" : `${d1(x.minimo)} a ${d1(x.maximo)}`, x.resultado])], { cabeza: 1, alto: 50 }),
  ].join("");
  return documento(m, cuerpo, graficos, true);
}
