// Página de resultados de una evaluación con ficha: un archivo .html sin conexión, con cifras de conjunto. No lleva nombres, códigos ni planes de una persona.
import { fecha } from "../textos/formatos.js";
import { cifrasDelConsolidado, barrasDelConsolidado, NOTAS, piezasDelCambio, piezasDelPlan, tablasDelConsolidado } from "./consolidado-docx.js";
import { bloque, e, lista, pagina, parrafos } from "./lectura-html.js";
import { COLOR as C } from "./ooxml.js";
import { contraste } from "./aspecto.js";
import { redondear } from "../dominio/util.js";

const d1 = (x) => redondear(x, 1).toFixed(1), n1 = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const tabla = ([cab, ...filas]) => `<div class="tabla" tabindex="0" role="region" aria-label="Tabla"><table><thead><tr>${cab.map((x) => `<th>${e(x)}</th>`).join("")}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((x, i) => (i ? `<td>${e(x)}</td>` : `<th>${e(x)}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
/** Una barra apilada por categoría, con su base. El porcentaje va escrito donde cabe, y todos están en la tabla. */
function apiladas(filas, columna, de) {
  const tonos = barrasDelConsolidado(filas, columna)[0].g.tonos.map((h) => de(h)), tinta = (h) => (contraste(h.slice(1), "FFFFFF") >= 4.5 ? "#fff" : `#${C.tinta}`);
  return `${filas.map((f) => `<div class="apilada"><span>${e(f.nombre)}</span><span class="partes" aria-hidden="true">${f.partes.map((x, i) => (x.n ? `<i style="width:${x.pct.toFixed(3)}%;background:${tonos[i]};color:${tinta(tonos[i])}">${x.pct >= 9 ? d1(x.pct) : ""}</i>` : "")).join("")}</span><span class="apagado">${n1(f.total, "evaluación", "evaluaciones")}</span></div>`).join("")}
<ul class="leyenda">${filas[0].partes.map((x, i) => `<li><i class="muestra" style="background:${tonos[i]}"></i>${e(x.rotulo)}</li>`).join("")}</ul><p class="nota">Porcentaje de evaluaciones.</p>`;
}
const ESTILOS = `.apilada{display:grid;grid-template-columns:150px minmax(0,1fr) 120px;gap:12px;align-items:center;padding:4px 0}.partes{display:flex;height:26px;gap:2px}.partes i{display:flex;align-items:center;justify-content:center;min-width:2px;font-style:normal;font-size:13px;font-weight:600;border-radius:2px;overflow:hidden}.muestra{width:12px;height:12px;border-radius:2px}.criterio{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 48px 110px;gap:12px;align-items:center;padding:4px 0}.criterio strong{font-weight:600}.bloque details{margin-top:12px}.bloque .menor{margin-top:20px}.bloque .cruce .menor{margin-top:0}
@media(max-width:760px){.apilada{grid-template-columns:minmax(0,1fr) auto;gap:2px 10px}.apilada .partes{grid-area:2/1/3/3}.criterio{grid-template-columns:minmax(0,1fr) 48px;gap:2px 10px}.criterio>span:first-child{grid-area:1/1/2/3}.criterio .apagado{grid-area:3/1/4/3}}
@media print{.apilada,.criterio{break-inside:avoid}}`;

/** @param m objeto de consolidado() @param hoy fecha AAAA-MM-DD */
const barra = (nombre, x, base) => `<div class="criterio"><span>${e(nombre)}</span><span class="pista" aria-hidden="true"><i class="ultima" style="left:0;width:${x}%"></i></span><strong>${d1(x)}</strong><span class="apagado">${base}</span></div>`;
export function escribirLecturaFicha(m, hoy) {
  const T = tablasDelConsolidado(m), X = m.cambio && piezasDelCambio(m.cambio), P = piezasDelPlan(m), [alto, ...resto] = cifrasDelConsolidado(m);
  return pagina({ aspecto: m.aspecto, titulo: m.estudio, estilos: ESTILOS, lineas: [m.tipo.replace("Informe consolidado de", "Resultados de la"), [m.autor, m.periodo && `Periodo: ${m.periodo}`, m.filtros, fecha(hoy), m.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". ")], cuerpo: (de) => {
    const cruce = (nombre, filas) => (filas.length ? `<div class="cruce"><h4>${nombre}</h4>${apiladas(filas, nombre, de)}<details><summary>Tabla con cantidades y mediana</summary>${tabla(T.cruce(nombre, filas))}</details></div>` : "");
    return `${bloque("Resumen", `<div class="cifras">${[alto, ...resto].map(([n, v, nota], i) => `<div${i ? "" : ' class="es-ultima"'}><span>${e(n)}</span><strong>${e(v)}</strong><small>${e(nota)}</small></div>`).join("")}</div>${m.textos.resumen ? `<div class="texto">${parrafos(m.textos.resumen)}</div>` : ""}`)}
${bloque("Resultados", `<div class="cruces">${cruce(m.nombres.region, m.regiones)}${m.tipos.length > 1 ? cruce(m.nombres.tipo, m.tipos) : ""}</div>`)}
${X ? bloque(X.titulo, `<p>${e(X.base)}</p>${apiladas(X.partes.map((x) => ({ ...x, total: m.cambio.n })), "Periodo", de)}<p>${e(X.puntaje)}</p><details><summary>Paso de un resultado a otro</summary>${tabla(X.pasos)}<p class="nota">${e(X.notaPasos)}</p></details>${X.criterios ? `<h4>Criterios que más cambian</h4>${tabla(X.criterios)}<p class="nota">${e(X.notaCriterios)}</p>` : ""}`) : ""}
${m.secciones.length > 1 ? bloque("Puntaje por sección", `${m.secciones.map((x) => barra(x.nombre, x.promedio, n1(x.base, "evaluación", "evaluaciones"))).join("")}<p class="nota">Promedio de 0 a 100 puntos entre las evaluaciones con la sección completa.</p>`) : ""}
${bloque("Criterios con menor puntaje", m.bajos.length ? `${m.bajos.map((x) => barra(x.criterio.texto, x.promedio, n1(x.base, "respuesta", "respuestas"))).join("")}<p class="nota">Promedio de 0 a 100 puntos entre quienes respondieron.</p>` : "")}
${bloque("Criterios críticos incumplidos", T.criticos ? tabla(T.criticos) : `<p>${NOTAS.sinCriticos}</p>`)}
${P ? bloque("Plan de mejora", `${P.textos.map((x) => `<p>${e(x)}</p>`).join("")}${P.tabla ? tabla(P.tabla) : ""}`) : ""}
${bloque("Conclusiones", m.textos.conclusiones && parrafos(m.textos.conclusiones))}${bloque("Recomendaciones", m.textos.recomendaciones && parrafos(m.textos.recomendaciones))}
${bloque("Alcance y limitaciones", `${m.desde ? `<p>${e(NOTAS.fechas(m))}</p>` : ""}${lista(m.limitaciones)}<details><summary>Niveles y pesos de la ficha</summary>${tabla(T.niveles)}<p class="nota">${e(NOTAS.niveles)}</p>${tabla(T.ficha)}<p class="nota">${e(NOTAS.pesos)}</p></details>`)}`;
  } });
}
