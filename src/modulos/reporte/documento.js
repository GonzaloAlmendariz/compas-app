// Reporte individual. Es una función que devuelve HTML: la misma salida se ve en pantalla, se imprime y se descarga.
import { resultadosPosibles } from "../../dominio/resumen.js";
import { ESTADO_MEJORA } from "../../dominio/mejoras.js";
import { cambioDe } from "../../dominio/periodos.js";
import { RESPUESTA } from "../../textos/estados.js";
import { corto, decimal, fecha } from "../../textos/formatos.js";
import { textoProblema } from "../../textos/problemas.js";
import { COLOR as C } from "../../datos/ooxml.js";
import { nombreEnPortada, temaDe, textoDelLogo, urlDeLogo } from "../../datos/aspecto.js";
import estilos from "./reporte.css";
import { nombresDe } from "../../dominio/ficha.js";

const e = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const respuesta = (x) => (x.estado === "ok" ? e(x.respuesta) : e(RESPUESTA[x.estado]) + (x.crudo && x.estado !== "noAplica" ? `: ${e(x.crudo)}` : ""));

function regla(ev, niveles) {
  const tramos = ev.partes.map((p, i) => p.secciones.filter((s) => s.aporte > 0).map((s) => `<i class="r-parte-${Math.min(i, 2)}" style="width:${s.aporte.toFixed(3)}%"></i>`).join("")).join("");
  const abierto = ev.partes.reduce((n, p) => n + p.pendiente, 0);
  return `<div class="r-regla"><div class="r-pista">${tramos}${abierto ? `<i class="r-abierto" style="width:${abierto.toFixed(3)}%"></i>` : ""}</div>${niveles.filter((n) => n.desde > 0).map((n) => `<b style="left:${n.desde}%"><span>${corto(n.desde)}</span></b>`).join("")}<div class="r-fin"><span>0</span><span>100</span></div></div>`;
}

const signo = (x) => `${x > 0.049 ? "+" : x < -0.049 ? "\u2212" : ""}${decimal(Math.abs(x))}`;
const enTexto = (ev) => (ev.minimo === null ? "Sin puntaje" : ev.puntaje === null ? `${decimal(ev.minimo)} a ${decimal(ev.maximo)}` : decimal(ev.puntaje));
/** Puntaje, resultado y respuestas que cambiaron desde la evaluación del periodo anterior. */
function desdeLaAnterior(p, ficha) {
  const a = p.anterior; if (!a) return "";
  const c = cambioDe(a, p), nombre = (x) => resultadosPosibles(ficha).find((r) => r.id === x.resultado).nombre, cambio = c.puntaje !== null ? signo(c.puntaje) : c.minimo === null ? "" : `De ${signo(c.minimo)} a ${signo(c.maximo)}`;
  return `<section><h3>Cambio desde la evaluación anterior</h3><table class="r-tabla"><thead><tr><th>Evaluación</th><th>Resultado</th><th class="r-num">Puntaje</th><th class="r-num">Cambio</th></tr></thead><tbody>${[[a, ""], [p, cambio]].map(([x, d]) => `<tr><td>${fecha(x.fecha)}</td><td>${e(nombre(x))}</td><td class="r-num">${enTexto(x.evaluacion)}</td><td class="r-num">${d}</td></tr>`).join("")}</tbody></table>
${c.criterios.length ? `<table class="r-tabla"><thead><tr><th>Criterio</th><th>Antes</th><th>Ahora</th></tr></thead><tbody>${c.criterios.map((x) => `<tr><td>${e(x.criterio.texto)}</td><td>${respuesta(x.antes)}</td><td>${respuesta(x.despues)}</td></tr>`).join("")}</tbody></table>` : "<p>Las respuestas son las mismas.</p>"}<p class="r-nota">Las dos evaluaciones se calculan con la ficha vigente.</p></section>`;
}

/** Mejoras acordadas en esta evaluación y qué pasó con las de la anterior. */
function planDe(p) {
  const de = (titulo, l, pasado) => (l?.length ? `<section><h3>${titulo}</h3><table class="r-tabla"><thead><tr><th>Criterio</th><th>Acción</th><th>Responsable</th><th>${pasado ? "Estado" : "Plazo"}</th></tr></thead><tbody>${l.map((m) => `<tr><td>${e(m.texto)}</td><td>${e(m.accion)}</td><td>${e(m.responsable || "Sin responsable")}</td><td>${pasado ? e(ESTADO_MEJORA[m.estado]) : m.plazo ? fecha(m.plazo) : "Sin plazo"}</td></tr>`).join("")}</tbody></table></section>` : "");
  return de("Mejoras acordadas en la evaluación anterior", p.anterior?.plan, true) + de("Plan de mejora", p.plan, false);
}

/** Los tonos de la organización, como variables. El resultado va en gris: un verde o un rojo de marca diría algo que el puntaje no dice. */
const tonosDe = (aspecto) => { const t = temaDe(aspecto); return t[C.marca] ? ` style="--r-marca:#${t[C.marca]};--r-medio:#${t[C.marca2]};--r-claro:#${t[C.marca3]};--r-fondo:#e7e9f1;--r-texto:#161926"` : ""; };

/** Contenido del reporte de una persona. aspecto: el color y el logo elegidos en Informes. */
export function cuerpo(p, ficha, hoy, aspecto = {}) {
  const ev = p.evaluacion;
  const resultado = resultadosPosibles(ficha).find((r) => r.id === p.resultado).nombre;
  const criterios = ev.partes.flatMap((x) => x.secciones.flatMap((s) => s.criterios.map((c) => ({ ...c, seccion: s.seccion }))));
  const mejoras = criterios.filter((x) => x.estado === "ok" && x.criterio.peso > 0 && x.puntos < 100 && !x.falla).sort((a, b) => b.peso - b.aporte - (a.peso - a.aporte)).slice(0, 5);
  const datos = [["Código", p.codigo || "Sin código"], [nombresDe(ficha).region, p.region], [nombresDe(ficha).tipo, p.tipo], ["Fecha de evaluación", fecha(p.fecha) || "Sin fecha"], ["Evaluó", p.evaluador]];
  const puntaje = ev.minimo === null ? "Sin puntaje" : ev.puntaje === null ? `${decimal(ev.minimo)} a ${decimal(ev.maximo)}` : decimal(ev.puntaje);
  const niveles = ficha.niveles.map((n, i) => `${e(n.nombre)}: ${i ? `de ${corto(n.desde)} a menos de ${corto(ficha.niveles[i - 1].desde)}` : `desde ${corto(n.desde)}`}`).join(". ");
  return `<article class="reporte"${tonosDe(aspecto)}>
${urlDeLogo(aspecto) ? `<img class="r-logo" src="${e(urlDeLogo(aspecto))}" alt="${e(textoDelLogo(aspecto))}">` : nombreEnPortada(aspecto) ? `<p class="r-tipo">${e(nombreEnPortada(aspecto))}</p>` : ""}<header class="r-cabeza"><div><p class="r-tipo">Reporte de evaluación</p><h2>${e(p.nombre || "Sin nombre")}</h2></div><p class="r-ficha">${e(ficha.nombre)}, versión ${e(ficha.version)}${ficha.ejemplo ? "<br>Criterios de ejemplo" : ""}</p></header>
<dl class="r-datos">${datos.map(([k, v]) => `<div><dt>${k}</dt><dd>${e(v)}</dd></div>`).join("")}</dl>
<section class="r-resultado"><div><p class="r-cifra">${puntaje}${ev.minimo === null ? "" : "<small> de 100</small>"}</p><p class="r-nombre r-${e(p.resultado === "critico" ? "critico" : p.resultado === "incompleto" ? "incompleto" : "nivel")}">${e(resultado)}</p></div>${ev.partes.length ? regla(ev, ficha.niveles) : ""}<p class="r-nota">${niveles}.</p></section>
${ev.alertas.length ? `<section class="r-aviso"><h3>Criterios críticos incumplidos</h3><ul>${ev.alertas.map((a) => `<li>${e(a.criterio.texto)} <b>${e(a.respuesta)}</b></li>`).join("")}</ul><p>Un criterio crítico incumplido define el resultado, sin importar el puntaje.</p></section>` : ""}
${p.problemas.length ? `<section class="r-aviso r-aviso--dato"><h3>Datos por revisar</h3><ul>${p.problemas.map((x) => `<li>${e(textoProblema(x))}</li>`).join("")}</ul></section>` : ""}
${mejoras.length ? `<section><h3>Criterios con más puntos por ganar</h3><table class="r-tabla"><thead><tr><th>Criterio</th><th>Respuesta</th><th class="r-num">Puntos que suma si lo cumple</th></tr></thead><tbody>${mejoras.map((x) => `<tr><td>${e(x.criterio.texto)}</td><td>${respuesta(x)}</td><td class="r-num">${decimal(x.peso - x.aporte)}</td></tr>`).join("")}</tbody></table></section>` : ""}
${desdeLaAnterior(p, ficha)}
${planDe(p)}
<section><h3>Cálculo del puntaje</h3><table class="r-tabla r-calculo"><thead><tr><th>Criterio</th><th>Respuesta</th><th class="r-num">Puntos</th><th class="r-num">Peso</th><th class="r-num">Aporte</th></tr></thead>
${ev.partes.map((x) => `<tbody><tr class="r-fila-parte"><th colspan="3">${e(x.parte.nombre)}</th><td class="r-num">${corto(x.peso)} %</td><td class="r-num">${decimal(x.aporte, 2)}</td></tr>${x.secciones.map((s) => `<tr class="r-fila-seccion"><th colspan="3">${e(s.seccion.nombre)}</th><td class="r-num">${s.peso ? `${decimal(s.peso, 2)} %` : "No aplica"}</td><td class="r-num">${s.peso ? decimal(s.aporte, 2) : ""}</td></tr>${s.criterios.map((c) => `<tr><td>${e(c.criterio.texto)}${c.criterio.critico ? ' <span class="r-marca">Crítico</span>' : ""}${p.correcciones.some((k) => k.columna === c.criterio.columna) ? ' <span class="r-marca">Corregido</span>' : ""}</td><td>${respuesta(c)}</td><td class="r-num">${c.estado === "ok" ? corto(c.puntos) : ""}</td><td class="r-num">${c.estado === "noAplica" ? "" : `${decimal(c.peso, 2)} %`}</td><td class="r-num">${c.aporte === null ? "" : decimal(c.aporte, 2)}</td></tr>`).join("")}`).join("")}</tbody>`).join("")}
</table><p class="r-nota">Aporte es puntos por peso, entre 100. Lo que no aplica sale del cálculo y su peso se reparte dentro de la sección.</p></section>
${p.correcciones.length ? `<section><h3>Correcciones hechas en la app</h3><ul class="r-lista">${p.correcciones.map((c) => `<li>${e(criterios.find((x) => x.criterio.columna === c.columna)?.criterio.texto ?? c.columna)}: de "${e(c.antes || "vacío")}" a "${e(c.rotulo ?? c.valor)}", ${fecha(c.fecha)}. Motivo: ${e(c.motivo)}</li>`).join("")}</ul></section>` : ""}
<section class="r-decision"><h3>Decisión de las personas responsables</h3><p>Este reporte ordena la información y calcula un puntaje. No equivale a una certificación ni la reemplaza.</p><div class="r-lineas"><span>Decisión</span><span>Nombre y firma</span><span>Fecha</span></div></section>
<footer class="r-pie">Generado el ${fecha(hoy)}</footer>
</article>`;
}

/** Archivo completo para descargar e imprimir, con una hoja por persona. */
export const documento = (lista, ficha, hoy, aspecto) => `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${lista.length === 1 ? `Reporte ${e(lista[0].codigo || lista[0].nombre)}` : "Reportes de evaluación"}</title>
<style>${estilos}
body{margin:0;background:#f2f2f6;padding:16px}.reporte{margin:0 auto 24px}@media print{body{background:none;padding:0}.reporte{margin:0}}</style></head>
<body>${lista.map((p) => cuerpo(p, ficha, hoy, aspecto)).join("\n")}</body></html>`;
