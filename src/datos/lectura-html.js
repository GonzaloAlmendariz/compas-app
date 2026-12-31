// Página de resultados: un archivo .html para quien lee los resultados y no usa Compás. Se abre en cualquier navegador, sin conexión.
// Parte del objeto de informe(): solo lleva cifras de conjunto, sin códigos ni registros. Sin JavaScript se ve completa, una parte tras otra.
import { tablaDeRecomendaciones } from "../dominio/medicion/recomendaciones.js";
import { filasDeReferencias, NOTA_REFERENCIA } from "../dominio/medicion/referencias.js";
import { TITULO_CAMBIO, cambioPorGrupo, criterioDe, tituloDePregunta } from "./docx.js";
import { cambioPorRedondeo } from "../dominio/medicion/notas-de-informe.js";
import { intervaloDelCambioEnTexto, intervaloEnTexto } from "../dominio/medicion/informe.js";
import { decimal, fecha } from "../textos/formatos.js";
import { notaDePanorama, tablasDePanorama, tituloDePanorama } from "./panorama.js";
import { temaDe, urlDeLogo } from "./aspecto.js";
import { COLOR as C } from "./ooxml.js";

export const e = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const parrafos = (t) => t.split(/\n+/).filter((x) => x.trim()).map((x) => `<p>${e(x.trim())}</p>`).join("");
export const lista = (l) => `<ul>${l.map((x) => `<li>${e(x)}</li>`).join("")}</ul>`;
const celda = (x) => { const [a, ...b] = String(x).split("\n"); return e(a) + b.map((y) => `<small>${e(y)}</small>`).join(""); };
const tablaDePanorama = (t, de) => `<div class="tabla" tabindex="0" role="region" aria-label="Tabla"><table class="panorama"><thead><tr>${t.filas[0].map((x) => `<th>${celda(x)}</th>`).join("")}</tr></thead><tbody>${t.filas.slice(1).map((f, i) => `<tr>${f.map((x, j) => (j ? `<td${t.fondo(i + 1, j) ? ` style="background:${de(t.fondo(i + 1, j))}"` : ""}>${celda(x)}</td>` : `<th>${e(x)}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
const parte = (titulo, dentro, n = 3) => (dentro ? `<section class="parte"><h${n}>${e(titulo)}</h${n}>${dentro}</section>` : "");

/** Una barra desde cero, con el rango que dejan los datos por revisar y la línea de la meta. */
function barra(m, v, tono) {
  const { minimo: a, maximo: z } = m.escala, en = (x) => Math.max(0, Math.min(100, ((x - a) / (z - a)) * 100)), cero = en(0), x = en(v.cifra);
  const tramo = v.pendientes > 0 && v.minimo !== null && v.maximo !== null ? `<i class="rango" style="left:${en(v.minimo).toFixed(2)}%;width:${Math.max(0.6, en(v.maximo) - en(v.minimo)).toFixed(2)}%"></i>` : "";
  return `<span class="pista" aria-hidden="true"><i class="${tono}" style="left:${Math.min(cero, x).toFixed(2)}%;width:${Math.abs(x - cero).toFixed(2)}%"></i>${tramo}${m.meta === null ? "" : `<b style="left:${en(m.meta).toFixed(2)}%"></b>`}</span>`;
}
const tonoDe = (k, n) => (k === n - 1 ? "ultima" : k ? "media" : "primera");
const rango = (m, v) => (!v.pendientes ? "" : v.minimo === null || v.maximo === null ? "Rango sin acotar" : `Rango: ${m.pc(v.minimo)} a ${m.pc(v.maximo)}`);
/** Una fila por medición: nombre, barra, cifra y base. */
const filas = (m, valores, solas) => valores.map((v, k) => (v.cifra === null ? `<div class="fila"><span>${e(m.mediciones[k].nombre)}</span><span class="apagado">Sin dato</span></div>` : `<div class="fila"><span>${e(m.mediciones[k].nombre)}</span>${barra(m, v, tonoDe(k, valores.length))}${solas ? "" : `<strong>${e(m.pc(v.cifra))}</strong><span class="apagado">${e(m.base(v))}</span>`}</div>`)).join("");
const hayRango = (l) => l.some((v) => v.cifra !== null && v.pendientes > 0 && v.minimo !== null && v.maximo !== null);
const leyenda = (m, l) => { const x = [...(hayRango(l) ? ['<li><i class="rango"></i>Rango según los datos que faltan</li>'] : []), ...(m.meta === null ? [] : [`<li><b></b>Meta del total: ${e(m.metaTexto)}</li>`])]; return x.length ? `<ul class="leyenda">${x.join("")}</ul>` : ""; };

function deIndicador(m, k) {
  const cruces = m.cruces.map((c, j) => `<div class="cruce" data-cruce="${j}"><h4>${e(c.nombre)}</h4>${c.filas.map((f) => `<div class="categoria"><h5>${e(f.nombre)}</h5>${filas(m, f.todos)}</div>`).join("")}${leyenda(m, c.filas.flatMap((f) => f.todos))}</div>`).join("");
  const respuestas = m.preguntas.map((p) => `<div class="pregunta"><h4>${e(p.pregunta)}</h4><div class="tabla" tabindex="0" role="region" aria-label="Tabla"><table><thead><tr><th>Respuesta</th>${p.distribucion.map((d) => `<th>${e(d.nombre)}</th>`).join("")}</tr></thead><tbody>${p.distribucion[0].partes.map((x, j) => `<tr><th>${e(x.rotulo)}</th>${p.distribucion.map(({ partes: q }) => `<td>${q[j].pct === null ? "Sin dato" : `${decimal(q[j].pct)}\u00a0% <small>${q[j].n}</small>`}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="nota">Porcentaje y cantidad de ${e(m.varios)}.${p.varias ? " Se podía elegir más de una respuesta, por eso suman más de 100\u00a0%." : ""}</p></div>`).join("");
  const cambio = m.cambio === null ? "" : `<div><span>Cambio</span><strong>${m.cambio > 0.049 ? "+" : m.cambio < -0.049 ? "\u2212" : ""}${decimal(Math.abs(m.cambio))}</strong><small>${e(m.notaCambio)}</small>${cambioPorRedondeo(m) ? "<small>Con las cifras completas</small>" : ""}${m.intervaloCambio ? `<small>Intervalo: ${e(intervaloDelCambioEnTexto(m))}</small>` : ""}</div>`;
  return `<article class="indicador" id="i${k + 1}"><h2>${e(m.indicador)}</h2>
<div class="cifras">${m.mediciones.map((v, j) => `<div${j === m.mediciones.length - 1 ? ' class="es-ultima"' : ""}><span>${e(v.nombre)}</span><strong>${e(m.con(v.cifra))}</strong><small>${e(m.base(v, m.varios))}</small>${v.intervalo ? `<small>Intervalo: ${e(intervaloEnTexto(m, v))}</small>` : ""}${rango(m, v) ? `<small>${e(rango(m, v))}</small>` : ""}</div>`).join("")}${cambio}${m.meta === null ? "" : `<div><span>Meta</span><strong>${e(m.metaTexto)}</strong><small>${e(m.estadoMeta)}</small></div>`}</div>
<div class="total">${filas(m, m.mediciones, true)}${leyenda(m, m.mediciones)}</div>
${m.comentario ? parrafos(m.comentario) : ""}
${parte("Resultados por cruce", cruces && `<div class="cruces">${cruces}</div>`)}
${parte("Respuestas", respuestas)}
${parte("Notas cualitativas", m.notas.length ? m.notas.map((n) => `<blockquote><p>${e(n.texto)}</p><footer>${e(n.relacion)}. ${e(n.origen)}</footer></blockquote>`).join("") : "")}
${parte("Límites de esta cifra", m.limites.length ? lista(m.limites) : "")}
<details><summary>Definición del indicador</summary><dl>${m.definicion.map(([a, b]) => `<div><dt>${e(a)}</dt><dd>${e(b).replace(/\n/g, "<br>")}</dd></div>`).join("")}</dl></details></article>`;
}

const ESTILOS = `*{box-sizing:border-box}body{margin:0;background:var(--fondo);color:var(--tinta);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,Roboto,sans-serif;font-variant-numeric:tabular-nums}
main,.cabeza>div{max-width:1120px;margin:0 auto;padding:0 24px}.cabeza{background:var(--marca);color:#fff;padding:32px 0}.cabeza img{display:block;max-height:52px;max-width:220px;margin-bottom:16px;background:#fff;padding:6px;border-radius:6px}.cabeza p{margin:4px 0 0}h1{margin:0;font-size:28px;line-height:1.2;font-weight:600}
h2{margin:0;font-size:22px;line-height:1.3;font-weight:600}h3{margin:0 0 12px;font-size:17px;font-weight:600}h4{margin:0 0 12px;font-size:15px;font-weight:600}h5{margin:0 0 4px;font-size:15px;font-weight:500}p{margin:0 0 8px;max-width:72ch}small,.nota,.apagado{color:var(--tinta-2);font-size:13px;font-weight:400}
main{display:grid;grid-template-columns:minmax(0,1fr);gap:24px;padding-top:24px;padding-bottom:48px}.con-indice{display:grid;grid-template-columns:280px minmax(0,1fr);gap:24px;align-items:start}.indicador,.bloque{background:#fff;border-radius:14px;padding:24px}.indicador{display:grid;grid-template-columns:minmax(0,1fr);gap:24px}.indicador+.indicador{margin-top:24px}.parte{border-top:1px solid var(--linea);padding-top:20px}
nav{display:grid;gap:8px;position:sticky;top:16px}nav a{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;padding:12px 14px;border:1px solid transparent;border-radius:10px;background:#fff;color:inherit;text-decoration:none}nav a:hover{border-color:var(--marca)}nav a[aria-current]{background:var(--marca-fondo);border-color:var(--marca)}nav small{grid-column:1/-1}nav strong{font-weight:600}
.cifras{display:flex;flex-wrap:wrap;gap:20px 36px}.cifras>div{display:grid;align-content:start;max-width:240px}.cifras span{color:var(--tinta-2)}.cifras strong{font-size:22px;line-height:1.3;font-weight:600}.cifras .es-ultima strong{font-size:36px;line-height:1.15;color:var(--marca)}
.fila{display:grid;grid-template-columns:110px minmax(60px,1fr) 76px 150px;gap:12px;align-items:center;min-height:28px}.fila strong{font-weight:600}.total .fila{grid-template-columns:110px minmax(0,1fr)}.pista{position:relative;height:14px;background:var(--pista);border-radius:3px}.pista>*{position:absolute}.pista>i{top:0;bottom:0;border-radius:3px}.primera{background:var(--claro)}.media{background:var(--medio)}.ultima{background:var(--marca)}.pista>.rango{top:5px;bottom:5px;background:none;border:solid var(--tinta);border-width:0 1.5px;border-radius:0}.pista>.rango::before{content:"";position:absolute;left:0;right:0;top:50%;border-top:1.5px solid var(--tinta)}.pista>b{top:-4px;bottom:-4px;width:2px;margin-left:-1px;background:var(--tinta-2)}
.pista>.rango{top:2px;bottom:2px;box-shadow:0 0 0 1px rgb(255 255 255/.75)}.categoria{padding:8px 0}.categoria+.categoria{border-top:1px solid var(--linea)}.leyenda{display:flex;flex-wrap:wrap;gap:4px 20px;list-style:none;margin:12px 0 0;padding:0;font-size:13px;color:var(--tinta-2)}.leyenda li{display:flex;align-items:center;gap:8px}.leyenda b{width:2px;height:14px;background:var(--tinta-2)}.leyenda .rango{position:relative;width:20px;height:9px;border:solid var(--tinta);border-width:0 1.5px}.leyenda .rango::before{content:"";position:absolute;left:0;right:0;top:50%;border-top:1.5px solid var(--tinta)}
.cruce+.cruce,.pregunta+.pregunta{margin-top:24px}.elegir{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}button{font:inherit;min-height:36px;padding:4px 14px;border:1px solid var(--linea-control);border-radius:10px;background:#fff;color:inherit;cursor:pointer}button[aria-pressed=true]{background:var(--marca);border-color:var(--marca);color:#fff}:focus-visible{outline:2px solid var(--marca);outline-offset:2px}[hidden]{display:none!important}
.tabla{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{text-align:left;font-weight:400;padding:8px 12px 8px 0;border-bottom:1px solid var(--linea)}thead th{color:var(--tinta-2);font-size:13px}ul{margin:0;padding-left:20px}li+li{margin-top:4px}.leyenda li+li{margin:0}blockquote{margin:0}blockquote+blockquote{margin-top:16px}blockquote footer{color:var(--tinta-2);font-size:13px}
.panorama{min-width:560px;table-layout:fixed}.panorama :is(td,th+th){padding-left:10px}.panorama small{display:block}.panorama tr:last-child>*{font-weight:600}.bloque>:is(p,ul,.tabla)+h4{margin-top:24px}ul+.nota{margin-top:8px}.tabla+.tabla,.tabla+.nota{margin-top:12px}summary{cursor:pointer;font-weight:500;min-height:28px}dl{margin:12px 0 0}dl div{display:grid;grid-template-columns:120px minmax(0,1fr);gap:12px;padding:8px 0;border-top:1px solid var(--linea)}dt{color:var(--tinta-2)}dd{margin:0}
@media(max-width:900px){.con-indice{grid-template-columns:220px minmax(0,1fr)}}@media(max-width:760px){main,.cabeza>div{padding-left:16px;padding-right:16px}.con-indice{grid-template-columns:minmax(0,1fr)}nav{position:static}.indicador,.bloque{padding:16px}.fila{grid-template-columns:96px minmax(0,1fr) 68px;gap:2px 10px;padding:4px 0}.fila .pista{grid-area:2/1/3/3}.fila .apagado{grid-area:1/2/2/4;text-align:right}.fila strong{grid-area:2/3}.total .fila{grid-template-columns:96px minmax(0,1fr);gap:10px}.total .fila .pista{grid-area:auto}button{min-height:44px}summary{min-height:44px;line-height:44px}.cifras{gap:16px 28px}dl div{grid-template-columns:minmax(0,1fr);gap:0}}
.por-fila td{vertical-align:top}.por-fila td:first-child{font-weight:500}@media screen and (max-width:760px){.por-fila,.por-fila tbody,.por-fila tr{display:block}.por-fila thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.por-fila tr{padding:12px 0;border-bottom:1px solid var(--linea)}.por-fila td{display:grid;grid-template-columns:112px minmax(0,1fr);gap:10px;padding:3px 0;border:0}.por-fila td:first-child{display:block;padding-bottom:6px}.por-fila td[data-r]::before{content:attr(data-r);color:var(--tinta-2);font-size:13px}}
@media screen{.solo-impreso{display:none}}
@media print{body{background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}[hidden]{display:block!important}nav,.elegir{display:none!important}.con-indice{display:block}.indicador,.bloque{padding:0 0 24px}.categoria,.cifras,blockquote,tr{break-inside:avoid}h2,h3,h4,h5{break-after:avoid}}`;

// Muestra un indicador y un cruce por vez. El indicador elegido queda en la dirección, para poder enlazarlo
const GUION = `(function(){var A=[].slice.call(document.querySelectorAll(".indicador")),N=[].slice.call(document.querySelectorAll("nav a"));
function ver(id){var hay=A.some(function(a){return a.id===id});if(!hay)id=A[0].id;A.forEach(function(a){a.hidden=a.id!==id});N.forEach(function(n){if(n.getAttribute("href")==="#"+id)n.setAttribute("aria-current","true");else n.removeAttribute("aria-current")})}
if(!A.length)N=[];if(N.length){N.forEach(function(n){n.addEventListener("click",function(v){v.preventDefault();var id=n.getAttribute("href").slice(1);ver(id);try{history.replaceState(null,"","#"+id)}catch(x){}var a=document.getElementById(id);if(a.getBoundingClientRect().top<0||innerWidth<=760)a.scrollIntoView()})});ver(location.hash.slice(1))}
[].forEach.call(document.querySelectorAll(".cruces"),function(c){var L=[].slice.call(c.children);if(L.length<2)return;var g=document.createElement("div");g.className="elegir";g.setAttribute("role","group");g.setAttribute("aria-label","Cruce");
function poner(k){L.forEach(function(l,i){l.hidden=i!==k});[].forEach.call(g.children,function(b,i){b.setAttribute("aria-pressed",i===k)})}
L.forEach(function(l,i){l.querySelector("h4").className="solo-impreso";var b=document.createElement("button");b.type="button";b.textContent=l.querySelector("h4").textContent;b.addEventListener("click",function(){poner(i)});g.appendChild(b)});c.insertBefore(g,c.firstChild);poner(0)});
addEventListener("beforeprint",function(){[].forEach.call(document.querySelectorAll("details"),function(d){d.open=true})})})()`;

export const bloque = (titulo, dentro) => (dentro ? `<section class="bloque"><h3>${e(titulo)}</h3>${dentro}</section>` : "");
/** El archivo completo. de(tono de Compás) da el tono de la organización. @param x { aspecto, titulo, lineas: bajo el título, cuerpo(de), estilos } */
export function pagina({ aspecto, titulo, lineas, cuerpo, estilos = "" }) {
  const t = temaDe(aspecto), de = (h) => `#${t[h] ?? h}`, logo = urlDeLogo(aspecto);
  const colores = { marca: de(C.marca), medio: de(C.marca2), claro: de(C.marca3), "marca-fondo": de(C.fondoMarca), fondo: "#f2f2f6", pista: "#eceef4", linea: "#dfe1eb", "linea-control": "#7d8296", tinta: "#161926", "tinta-2": "#46495b" };
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:"><title>${e(`${titulo}. Resultados`)}</title>
<style>:root{${Object.entries(colores).map(([k, v]) => `--${k}:${v}`).join(";")}}${ESTILOS}${estilos}</style></head>
<body><header class="cabeza"><div>${logo ? `<img src="${logo}" alt="Logo de la organización">` : ""}<h1>${e(titulo)}</h1>${lineas.filter(Boolean).map((x) => `<p>${e(x)}</p>`).join("")}</div></header>
<main>${cuerpo(de)}</main>
<script>${GUION}</script></body></html>`;
}

const SALTO = /\n/g;
/** Tabla de textos. En un teléfono, cada fila pasa a ser un bloque con el nombre de la columna junto a cada dato. detalle: lo que va tras un salto acompaña al dato, en letra menor. La primera fila es la cabecera. */
const enFilas = ([cab, ...l], rotulo, detalle) => `<div class="tabla" tabindex="0" role="region" aria-label="${e(rotulo)}"><table class="por-fila"><thead><tr>${cab.map((x) => `<th scope="col">${e(x)}</th>`).join("")}</tr></thead><tbody>${l.map((f) => `<tr>${f.map((x, i) => `<td${i ? ` data-r="${e(cab[i])}"` : ""}><span>${detalle ? e(x).replace(/\n(.*)/s, "<br><small>$1</small>") : e(x).replace(SALTO, "<br>")}</span></td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
/** @param M objeto de informe() @param hoy fecha AAAA-MM-DD @returns el archivo completo */
export function escribirLectura(M, hoy) {
  const T = M.textos, porGrupo = cambioPorGrupo(M), indicadores = M.indicadores.map((m, k) => deIndicador(m, k)).join("\n");
  const indice = `<nav aria-label="Indicadores">${M.indicadores.map((m, k) => `<a href="#i${k + 1}"><span>${e(m.indicador)}</span><strong>${e(m.pc(m.ultima.cifra))}</strong>${m.estadoMeta ? `<small>Meta: ${e(m.metaTexto)}. ${e(m.estadoMeta)}</small>` : ""}</a>`).join("")}</nav>`;
  return pagina({ aspecto: M.aspecto, titulo: M.estudio, lineas: [M.tipo.replace(/^Informe de/, "Resultados de"), [M.autor, fecha(hoy), M.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". ")], cuerpo: (de) => `${bloque("Resumen", T.resumen && parrafos(T.resumen))}
${M.varias ? `<div class="con-indice">${indice}<div>${indicadores}</div></div>` : indicadores}
${bloque(M.panorama.length ? `Todos los indicadores, ${M.panorama[0].medicion.toLowerCase()}` : "", M.panorama.length && `<div class="cruces">${M.panorama.map((P) => `<div class="cruce"><h4>${e(P.cruce)}</h4>${tablasDePanorama(P).map((t) => tablaDePanorama(t, de)).join("")}<p class="nota">${e(notaDePanorama(P))}</p></div>`).join("")}</div>`)}
${bloque(TITULO_CAMBIO, porGrupo && `${enFilas(porGrupo.filas, TITULO_CAMBIO, 1)}<p class="nota">${e(porGrupo.nota)}</p>`)}
${bloque("Valores de referencia", M.referencias?.length && `${enFilas(filasDeReferencias(M.referencias), "Valores de referencia", 1)}<p class="nota">${e(NOTA_REFERENCIA)}</p>`)}${bloque("Preguntas de evaluación", (M.evaluacion ?? []).filter((q) => q.respuesta).map((q) => `<h4>${e(tituloDePregunta(q))}</h4>${q.criterio ? `<p class="nota">${e(criterioDe(q))}</p>` : ""}${parrafos(q.respuesta)}${q.van.length ? lista(M.indicadores.filter((m) => q.van.includes(m.id)).map((m) => `${m.indicador}: ${m.pc(m.ultima.cifra)}, ${m.ultima.nombre.toLowerCase()}`)) : ""}${q.nota ? `<p class="nota">${e(q.nota)}</p>` : ""}`).join(""))}${bloque("Conclusiones", T.conclusiones && parrafos(T.conclusiones))}${bloque("Recomendaciones", `${T.recomendaciones ? parrafos(T.recomendaciones) : ""}${tablaDeRecomendaciones(M.recomendaciones) ? enFilas(tablaDeRecomendaciones(M.recomendaciones).filas, "Recomendaciones") : ""}`)}
${bloque("Fuentes", `${M.fechas ? `<p>${e(M.fechas)}</p>` : ""}<div class="tabla" tabindex="0" role="region" aria-label="Tabla"><table><thead><tr><th>Fuente</th><th>Medición</th><th>Registros</th><th>Por revisar</th></tr></thead><tbody>${M.fuentes.map((f) => `<tr><td>${e(f.nombre)}</td><td>${e(f.medicion)}</td><td>${f.registros}</td><td>${f.porRevisar}</td></tr>`).join("")}</tbody></table></div>${M.uniones ? `<p class="nota">${e(M.uniones)}</p>` : ""}`)}
${bloque("Alcance y limitaciones", `${T.limitaciones ? parrafos(T.limitaciones) : ""}${lista(M.muestreo ? [M.muestreo.nota, ...M.generales] : M.generales)}`)}` });
}
