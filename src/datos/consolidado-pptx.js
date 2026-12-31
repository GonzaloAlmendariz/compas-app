// Presentación del informe consolidado de una evaluación con ficha. Sin nombres ni códigos: solo resultados de conjunto.
import { redondear } from "../dominio/util.js";
import { NOTAS, piezasDelCambio, TONO, porTipo, porRegion, columnaTipo } from "./consolidado-docx.js";
import { COLOR as C, graficoBarras, graficoRespuestas } from "./ooxml.js";
import { AL, AN, archivoDe, mazo, repartir } from "./pptx.js";

const d1 = (x) => redondear(x, 1).toFixed(1), POR_LAMINA = 8, CRITERIOS = 6;

/** @param m objeto de consolidado() @param hoy fecha AAAA-MM-DD @returns láminas con sus piezas */
export function laminasDelConsolidado(m, hoy) {
  const { laminas, nueva, pie, titulo, inventados, portada, listas } = mazo(m, hoy), g = m.general, [alto] = g.partes, base = `Base: ${g.total} ${g.total === 1 ? "evaluación" : "evaluaciones"}${inventados}`;
  const partido = (lista, n) => { const k = Math.ceil(lista.length / n); return Array.from({ length: k }, (_, i) => [lista.slice(i * n, (i + 1) * n), k > 1 ? `, ${i + 1} de ${k}` : ""]); };
  portada([`Ficha, versión ${m.version}`, ...(m.periodo ? [`Periodo: ${m.periodo}`] : []), ...(m.filtros ? [m.filtros] : [])]);

  const l = nueva(); l.notas(...m.oraciones, NOTAS.niveles, NOTAS.pesos, ...m.limitaciones); l.caja(0, 0, 384, AL, C.marca); l.texto(48, 48, 292, 220, [[["Resultado de las evaluaciones", 34, "FFFFFF", 1]]], { titulo: 1 });
  l.texto(48, 300, 292, 180, [[[alto.rotulo, 19, C.sobreMarca]], [[d1(alto.pct), alto.pct === 100 ? 58 : 84, "FFFFFF", 1], [" %", 42, "FFFFFF", 1]], [[`${alto.n} de ${g.total}`, 19, C.sobreMarca]]]);
  if (g.mediana !== null) l.texto(48, 566, 292, 96, [[["Mediana del puntaje", 18, C.sobreMarca]], [[d1(g.mediana), 31, "FFFFFF", 1]], [[`${g.conPuntaje} con puntaje`, 17, C.sobreMarca]]]);
  l.texto(440, 46, 780, 28, [[["Porcentaje de evaluaciones por resultado", 23, C.tinta, 1]]], { ancla: "ctr" });
  l.grafico(436, 96, 792, Math.min(500, 60 + g.partes.length * 90), graficoBarras(g.partes.map((x) => [x.rotulo, x.pct]), "Resultado", ["Porcentaje"], 14), g.partes.map((x) => `${x.rotulo}: ${x.n}`).join("; "));
  l.texto(440, 610, 784, 50, [[[`Evaluaciones: ${g.partes.map((x) => `${x.rotulo.toLowerCase()}, ${x.n}`).join("; ")}.`, 14, C.tinta2]]]); pie(l, 440, base);

  for (const [nombre, columna, filas] of [[porTipo(m), columnaTipo(m), m.tipos], [porRegion(m), m.nombres.region, m.regiones]]) {
    if (filas.length < 2) continue;
    for (const [f, sigue] of partido(filas, POR_LAMINA)) {
      const s = nueva(), h = Math.min(460, 90 + f.length * 60); titulo(s, nombre + sigue); s.notas(NOTAS.cruce(f), NOTAS.niveles);
      s.grafico(56, 130, AN - 112, h, graficoRespuestas(f.map((x) => ({ ...x, partes: x.partes.map((y) => ({ ...y, tono: TONO[y.id] })) })), 14, columna), f.map((x) => `${x.nombre}: ${x.partes.map((y) => `${y.rotulo}, ${y.n}`).join("; ")}`).join(". "));
      s.texto(64, 144 + h, AN - 128, 660 - 144 - h, [[[`Porcentaje de evaluaciones. Base: ${f.map((x) => `${x.nombre}, ${x.total}`).join("; ")}.`, 16, C.tinta2]]]); pie(s, 64, base);
    }
  }
  for (const [f, sigue] of partido(m.criticos, CRITERIOS)) { const s = nueva(); titulo(s, `Criterios críticos incumplidos${sigue}`); s.notas(NOTAS.niveles, "El porcentaje se calcula entre quienes respondieron cada criterio."); s.tabla(64, 136, [AN - 128 - 400, 200, 200], [["Criterio", "Incumplen", "Respondieron"], ...f.map((x) => [x.texto, `${x.n}\n${d1((100 * x.n) / x.base)}\u00a0%`, x.base])], 72, { hasta: 640 }); pie(s, 64, base); }
  if (m.secciones.length > 1) for (const [f, sigue] of partido(m.secciones, 12)) { const s = nueva(), h = Math.min(440, 40 + f.length * 64); titulo(s, `Puntaje por sección${sigue}`); s.notas(NOTAS.secciones({ secciones: f }), NOTAS.pesos); s.grafico(56, 130, AN - 112, h, graficoBarras(f.map((x) => [x.nombre, x.promedio]), "Sección", ["Promedio"], 13), f.map((x) => `${x.nombre}: ${d1(x.promedio)}`).join("; ")); s.texto(64, 140 + h, AN - 128, 60, [[[NOTAS.secciones({ secciones: f }), 16, C.tinta2]]]); pie(s, 64, base); }
  if (m.bajos.length) { const s = nueva(), h = Math.min(480, 40 + m.bajos.length * 64); titulo(s, "Criterios con menor puntaje"); s.grafico(56, 130, AN - 112, h, graficoBarras(m.bajos.map((x) => [x.criterio.texto, x.promedio]), "Criterio", ["Promedio"], 13), m.bajos.map((x) => `${x.criterio.texto}: ${d1(x.promedio)}`).join("; ")); s.texto(64, 140 + h, AN - 128, 40, [[[`Promedio de 0 a 100 puntos entre quienes respondieron. Base, en el mismo orden: ${m.bajos.map((x) => x.base).join(", ")}.`, 16, C.tinta2]]]); pie(s, 64, base); }
  if (m.cambio) {
    const X = piezasDelCambio(m.cambio), s = nueva(); titulo(s, X.titulo);
    s.grafico(56, 130, AN - 112, 240, graficoRespuestas(X.partes.map((x) => ({ ...x, partes: x.partes.map((y) => ({ ...y, tono: TONO[y.id] })) })), 14, "Periodo"), X.partes.map((x) => `${x.nombre}: ${x.partes.map((y) => `${y.rotulo}, ${y.n}`).join("; ")}`).join(". "));
    s.texto(64, 400, AN - 128, 200, [[[X.puntaje, 20, C.tinta]], [["", 8, C.tinta]], [[X.base, 16, C.tinta2]]]); pie(s, 64, `Base en cada periodo: ${m.cambio.n} ${m.cambio.n === 1 ? "evaluación" : "evaluaciones"}${inventados}`);
    if (X.criterios) { const d = nueva(); titulo(d, "Criterios que más cambian"); d.tabla(64, 130, [AN - 128 - 520, 130, 130, 130, 130], X.criterios, 44, { hasta: 640 }); pie(d, 64, "Promedio de 0 a 100 puntos entre quienes respondieron en ambos periodos"); }
  }
  for (const [id, nombre] of [["conclusiones", "Conclusiones"], ["recomendaciones", "Recomendaciones"]]) if (m.textos[id]) listas(nombre, repartir(m.textos[id]), 0);
  listas("Alcance y limitaciones", repartir([NOTAS.fechas(m), ...m.limitaciones].filter(Boolean).join("\n")), 1);
  return laminas.map((x) => x.piezas);
}
export const escribirPresentacionConsolidada = (m, hoy) => archivoDe(laminasDelConsolidado(m, hoy), m);
