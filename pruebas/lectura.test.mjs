import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { escribirLectura } from "../src/datos/lectura-html.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", pagina = (e, sin) => escribirLectura(informe(e, ordenar(e), HOY, sin), HOY);
const abrir = (html, guion = true) => new JSDOM(html, { runScripts: guion ? "dangerously" : undefined, url: "https://ejemplo.invalid/", beforeParse(w) { w.Element.prototype.scrollIntoView = () => {}; } }).window.document;
const visibles = (d, s) => [...d.querySelectorAll(s)].filter((x) => !x.hidden), texto = (x) => x.textContent.replace(/\s+/g, " ");

test("página de resultados: la cifra, su base, su rango y su meta son los del informe", () => {
  const d = abrir(pagina(E)), t = texto(d.querySelector("#i1 .cifras")); // línea base 7 de 10 y cierre 15 de 18, como en las pruebas del informe
  assert.match(t, /Línea base ?70\.0 %7 de 10 hogaresRango: 41\.2 % a 82\.4 %/); assert.match(t, /Cierre ?83\.3 %15 de 18 hogares/); assert.match(t, /Cambio\+13\.3puntos porcentuales/); assert.match(t, /Meta80 % o más/);
  // la barra del cierre mide lo que su cifra, de 0 a 100, y la meta va en 80
  assert.equal(d.querySelector("#i1 .total .ultima").style.width, "83.33%"); assert.equal(d.querySelector("#i1 .total b").style.left, "80%");
});
test("página de resultados: un indicador y un cruce por vez, y sin JavaScript se ve todo", () => {
  const d = abrir(pagina(E)), n = d.querySelectorAll(".indicador").length; assert.equal(n, 4); assert.equal(visibles(d, ".indicador").length, 1); assert.equal(visibles(d, "#i1 .cruce").length, 1);
  d.querySelectorAll("nav a")[1].click(); assert.deepEqual(visibles(d, ".indicador").map((x) => x.id), ["i2"]); assert.equal(d.querySelector("nav [aria-current]").getAttribute("href"), "#i2");
  const b = d.querySelectorAll("#i2 .elegir button"); b[1].click(); assert.deepEqual([...b].map((x) => x.getAttribute("aria-pressed")), ["false", "true", "false"]); assert.equal(visibles(d, "#i2 .cruce")[0].dataset.cruce, "1");
  const fijo = abrir(pagina(E), false); assert.equal(visibles(fijo, ".indicador").length, 4); assert.equal(fijo.querySelectorAll("[hidden]").length, 0);
});
test("página de resultados: sin códigos, sin direcciones externas y con los textos escapados", () => {
  const e = structuredClone(E); e.nombre = "</title><script>alert(1)</script>"; e.informe = { textos: { conclusiones: "<img src=x onerror=alert(2)> & más" } };
  const html = pagina(e), d = abrir(html, false); assert.equal(d.querySelectorAll("script").length, 1); assert.equal(d.querySelectorAll("img").length, 0); assert.match(texto(d.body), /<img src=x onerror=alert\(2\)> & más/);
  assert.doesNotMatch(html, /https?:|undefined|NaN|\bnull\b(?!,"","#)/); assert.match(html, /default-src 'none'/);
  for (const r of ordenar(e).registros) if (r.codigo) assert.equal(html.includes(r.codigo), false, r.codigo);
});
test("página de resultados: las partes que se quitan no aparecen y los límites se quedan", () => {
  const d = abrir(pagina(E, ["cruces", "respuestas"]), false); assert.equal(d.querySelectorAll(".indicador .cruce, .pregunta").length, 0); assert.match(texto(d.querySelector("#i1")), /Límites de esta cifra/);
  const todos = abrir(pagina(E)); assert.equal(todos.querySelectorAll(".indicador .volver a[href='#indicadores']").length, E.indicadores.length); assert.ok(todos.querySelector("nav#indicadores"));
  const uno = structuredClone(E); uno.informe = { incluye: [E.indicadores[0].id] }; assert.equal(abrir(pagina(uno)).querySelector(".volver"), null); assert.equal(abrir(pagina(uno)).querySelector("nav"), null);
});
test("página de resultados en la app: vista previa, descarga y vigencia", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); await a.pulsar("Página"); assert.match(a.d.querySelector("iframe").getAttribute("srcdoc"), /Agua en seis regiones/); assert.equal(a.d.querySelector("iframe").getAttribute("sandbox"), "allow-scripts");
  await a.pulsar("Descargar página"); assert.match(a.descargas.at(-1).nombre, /^resultados-.*\.html$/); assert.match(a.texto(".vigencia"), /Vigente/); await a.escribir("Conclusiones", "Una conclusión"); assert.match(a.texto(".vigencia"), /Desactualizado/); for (let i = 0; i < 40 && !/Una conclusión/.test(a.d.querySelector("iframe").getAttribute("srcdoc")); i++) await a.espera(25); assert.match(a.d.querySelector("iframe").getAttribute("srcdoc"), /Una conclusión/); a.w.close();
});
test("página de resultados: el cambio por grupo lleva el nombre de cada columna y se puede quitar", () => {
  const d = abrir(pagina(E)), t = [...d.querySelectorAll(".bloque")].find((b) => b.querySelector("h3").textContent === "Cambio por grupo"), [cab, ...f] = [...t.querySelectorAll("tr")].map((r) => [...r.children]); assert.equal(f.length, 4);
  for (const r of f) assert.deepEqual(r.slice(1).map((c) => c.dataset.r), cab.slice(1).map((c) => c.textContent)); assert.ok(!/Cambio por grupo/.test(pagina(E, ["grupos"])));
});
