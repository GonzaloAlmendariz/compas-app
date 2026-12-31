// Intervalos de confianza de los informes, comprobados a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirInforme } from "../src/datos/docx.js";
import { escribirLectura } from "../src/datos/lectura-html.js";
import { escribirPlan } from "../src/datos/plan-docx.js";
import { hojasDeSeguimiento } from "../src/datos/seguimiento-xlsx.js";
import { cambiosDesdeInforme, citasDe, informe, registrarInforme } from "../src/dominio/medicion/informe.js";
import { intervalo, intervaloDeDiferencia, intervaloDelCambio, muestraDe } from "../src/dominio/medicion/muestra.js";
import { gruposDe } from "../src/dominio/medicion/indicador.js";
import { planDeMedicion } from "../src/dominio/medicion/plan.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const P = { tipo: "porcentaje" }, M = { tipo: "promedio" }, azar = { tipo: "azar", poblacion: null, efecto: 1 }, v = (si, n) => ({ si, conDato: n, cifra: (si / n) * 100 }), dos = (l) => l.map((x) => x.toFixed(2));
const con = (muestra) => ({ ...E, informe: { ...E.informe, muestra } });

test("porcentaje: intervalo de Wilson", () => {
  // 7 de 10: centro (0.7 + 3.8415/20) / 1.38415 = 0.6445, margen 1.96/1.38415 * raíz(0.021 + 3.8415/400) = 0.2477
  assert.deepEqual(dos(intervalo(P, v(7, 10), azar, 10)), ["39.68", "89.22"]);
  // 0 de 10: de 0 a 3.8415 / 13.8415
  assert.deepEqual(dos(intervalo(P, v(0, 10), azar, 10)), ["0.00", "27.75"]); assert.equal(dos(intervalo(P, v(10, 10), azar, 10))[1], "100.00");
  assert.deepEqual(intervalo(P, v(14, 20), { ...azar, tipo: "grupos", efecto: 2 }, 20), intervalo(P, v(7, 10), azar, 10)); // con efecto de diseño 2, 20 casos valen por 10
});
test("promedio: t por el error estándar, y la parte de la población que ya se registró", () => {
  // 10, 12, 14 y 16: media 13, varianza 20/3, error raíz(20/12) = 1.2910, t con 3 grados = 3.182
  const x = { conDato: 4, cifra: 13, totales: [52, 4], cuadrados: 100 + 144 + 196 + 256 }; assert.deepEqual(dos(intervalo(M, x, azar, 4)), ["8.89", "17.11"]);
  assert.deepEqual(dos(intervalo(M, x, { ...azar, poblacion: 8 }, 4)), ["10.10", "15.90"]); // 4.108 * raíz(1/2) = 2.905
  assert.equal(intervalo(M, x, { ...azar, poblacion: 4 }, 4), null); assert.equal(intervalo(M, { ...x, conDato: 1 }, azar, 1), null);
});
test("la diferencia entre grupos resta el de comparación, en cualquier orden del padrón", () => {
  const g = (...l) => gruposDe({ padron: l.map((grupo) => ({ grupo })) }); assert.deepEqual(g("De comparación", "Con intervención", ""), ["Con intervención", "De comparación"]); assert.deepEqual(g("Control", "Tratamiento A", "Tratamiento B"), ["Tratamiento A", "Tratamiento B", "Control"]); assert.deepEqual(g("Sin programa", "Con programa"), ["Con programa", "Sin programa"]); assert.deepEqual(g("Norte", "Sur"), ["Norte", "Sur"]);
});
test("cambio: independientes, los mismos casos o una parte en común", () => {
  const a = v(20, 40), b = v(30, 40), rep = (n, p) => Array.from({ length: n }, () => p), c = (l, x = azar) => intervaloDelCambio(P, a, b, x, l);
  // De 50 a 75 %. Varianzas 20 * 0.5 / 39 y 30 * 0.25 / 39, entre 40 cada una: suma 0.011218, raíz 0.10592, por 1.96 son 20.76 puntos
  assert.deepEqual(dos(c([])), ["4.24", "45.76"]);
  // Los mismos 40: 20 cumplen en ambas, 10 pasan a cumplir y 10 en ninguna. Covarianza (20 - 40 * 0.5 * 0.75) / 39 = 0.128205. Queda 0.0048077, que es la varianza de las 40 diferencias entre 40
  assert.deepEqual(dos(c([...rep(20, [1, 1]), ...rep(10, [0, 1]), ...rep(10, [0, 0])])), ["11.41", "38.59"]);
  assert.deepEqual(dos(c([], { tipo: "grupos", poblacion: null, efecto: 4 })), ["-16.52", "66.52"]); // efecto 4: el doble de margen
  assert.equal(intervaloDelCambio(P, v(20, 29), b, azar), null); assert.equal(intervaloDelCambio(P, v(4, 40), b, azar), null); assert.equal(intervaloDelCambio({ tipo: "razon" }, a, b, azar), null); assert.equal(c([], { tipo: "otra", poblacion: null, efecto: 1 }), null);
  // Promedios de 40 casos, 10 a 12, varianza 4 en ambas: raíz(0.2) = 0.44721, t con 39 grados = 2.0227
  const m = (x) => ({ conDato: 40, cifra: x, totales: [40 * x, 40], cuadrados: 39 * 4 + 40 * x * x }); assert.deepEqual(dos(intervaloDelCambio(M, m(10), m(12), azar)), ["1.10", "2.90"]);
});
test("el intervalo del cambio llega al Word, al Excel, a la página y a los textos", () => {
  const mu = con({ tipo: "azar" }), r = informe(mu, ordenar(mu)); assert.equal(r.indicadores[0].intervaloCambio, null); assert.match(r.muestreo.nota, /30 casos o más en cada una/);
  const M2 = { ...r, indicadores: r.indicadores.map((m, k) => (k ? m : { ...m, intervaloCambio: [-3.2, 29.9] })) }, t = strFromU8(unzipSync(escribirInforme(M2, "2026-12-31"))["word/document.xml"]).replace(/<[^>]+>/g, "|"); assert.match(t, /\u22123\.2 a \+29\.9/); assert.match(t, /No se calcula/);
  const [cab, total] = hojasDeSeguimiento(M2)[0].filas.map((x) => x.map((c) => c.v)); assert.equal(total[cab.indexOf("Intervalo del cambio, desde")], -3.2); assert.equal(total.length, cab.length);
  assert.match(escribirLectura(M2, "2026-12-31"), /Intervalo: \u22123\.2 a \+29\.9/); assert.ok(citasDe(M2).some((c) => c.nombre.endsWith(": intervalo del cambio") && c.valor === "\u22123.2 a +29.9"));
});
test("sin selección al azar no hay intervalo, y el informe lo dice", () => {
  for (const [m, dice] of [[undefined, /no el error de muestreo\. El informe/], [{ tipo: "todos" }, /no hay error de muestreo/], [{ tipo: "otra" }, /no se eligieron al azar/], [{ tipo: "grupos" }, /falta el efecto de diseño/], [{ tipo: "azar", poblacion: 5 }, /tantos registros como la población/], [{ tipo: "azar", poblacion: "x" }, /va aparte, en los intervalos/]]) {
    const e = con(m), r = informe(e, ordenar(e)); assert.match(r.generales.at(-1), dice); assert.equal(Boolean(r.muestreo), m?.tipo === "azar" && m.poblacion === "x");
  }
  assert.deepEqual(muestraDe(con({ tipo: "grupos", efecto: 0, poblacion: -3 })), { tipo: "grupos", poblacion: null, efecto: null });
});
test("los intervalos llegan al Word, al Excel y a las cifras de los textos", () => {
  const e = con({ tipo: "azar" }), r = informe(e, ordenar(e)), t = strFromU8(unzipSync(escribirInforme(r, "2026-12-31"))["word/document.xml"]).replace(/<[^>]+>/g, "|");
  assert.match(t, /Error de muestreo/); assert.match(t, /39\.7\u00a0% a 89\.2\u00a0%/); // 7 de 10 en la línea base
  const [cab, total] = hojasDeSeguimiento(r)[0].filas.map((f) => f.map((c) => c.v)); assert.equal(total[cab.indexOf("Intervalo desde, línea base")].toFixed(2), "39.68"); assert.equal(total.length, cab.length);
  assert.ok(citasDe(r).some((c) => c.nombre === "Hogares que tratan el agua que beben: intervalo de línea base" && c.valor === "39.7\u00a0% a 89.2\u00a0%"));
  const w = { ...E, informe: registrarInforme(E, "word", "2026-12-31") }; assert.deepEqual(cambiosDesdeInforme(w, "word"), []); assert.deepEqual(cambiosDesdeInforme({ ...w, informe: { ...w.informe, muestra: { tipo: "azar" } } }, "word"), ["la selección de los casos"]);
});
test("el plan y la página de resultados dicen cómo se eligieron los casos", () => {
  const e = con({ tipo: "grupos", efecto: 1.5, poblacion: 850 }), P = planDeMedicion(e, ordenar(e)); assert.equal(P.seleccion, "Los casos se eligen al azar, por conglomerados o estratos. La población es de 850 hogares. El efecto de diseño es 1.5."); assert.ok(!P.pendientes.some((x) => /se eligen/.test(x)));
  assert.ok(planDeMedicion(E, ordenar(E)).pendientes.includes("No se declaró cómo se eligen los casos.")); assert.match(strFromU8(unzipSync(escribirPlan(P, "2026-12-31"))["word/document.xml"]), /La población es de 850 hogares/);
  const f = con({ tipo: "azar" }); assert.match(escribirLectura(informe(f, ordenar(f)), "2026-12-31"), /Intervalo: 39\.7\u00a0% a 89\.2/); assert.doesNotMatch(escribirLectura(informe(E, ordenar(E)), "2026-12-31"), /Intervalo:/);
});
test("pantalla: al declarar la selección, la vista previa lleva los intervalos", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }), opcion = (t) => [...a.d.querySelectorAll("input[name=seleccion]")].find((x) => x.parentElement.textContent === t); assert.doesNotMatch(a.texto(".impreso"), /Error de muestreo/);
  opcion("Al azar, por conglomerados o estratos").click(); await a.espera(150); assert.match(a.texto(".informes"), /Sin este dato no se calculan/); await a.escribir("Efecto de diseño", "1.5"); await a.espera(150);
  assert.match(a.texto(".impreso"), /Error de muestreo/); assert.match(a.texto(".impreso"), /efecto de diseño de 1\.5/); assert.deepEqual(a.errores, []); a.w.close();
});

test("con pesos de muestreo sin usar no hay intervalos, y las limitaciones dicen la causa", () => {
  const e = con({ tipo: "azar" }), x = { ...e, fuentes: e.fuentes.map((f, i) => (i ? f : { ...f, pesos: "fexp" })) };
  const sin = informe(x, ordenar(x), "2026-12-31"), hay = informe(e, ordenar(e), "2026-12-31");
  assert.ok(hay.muestreo); assert.equal(sin.muestreo, null);
  assert.ok(sin.limitaciones.some((t) => /una fuente trae pesos de muestreo que la cifra no usa/.test(t)));
  assert.equal(sin.cifra, hay.cifra); // la cifra no cambia
});
test("diferencia entre los cambios de dos grupos: se suman sus varianzas", () => {
  // A mano: 20 a 30 de 40 contra 20 a 20 de 40. Varianzas 0.25641/40 + 0.19231/40 y 2 × 0.25641/40, que suman 0.024038. Raíz 0.15504, por 1.96 da 30.39. La diferencia es 25
  const v = (si, n) => ({ si, conDato: n, cifra: (100 * si) / n }), P = { tipo: "porcentaje" }, azar = { tipo: "azar", poblacion: null, efecto: 1 }, g = (a, b, parejas = []) => ({ antes: v(a, 40), despues: v(b, 40), parejas }), dos = (l) => l && l.map((x) => x.toFixed(2));
  assert.deepEqual(dos(intervaloDeDiferencia(P, [g(20, 30), g(20, 20)], azar)), ["-5.39", "55.39"]);
  assert.equal(intervaloDeDiferencia(P, [g(20, 30), g(2, 20)], azar), null); assert.equal(intervaloDeDiferencia(P, [g(20, 30), g(20, 20)], { tipo: "otra", poblacion: null, efecto: 1 }), null); assert.equal(intervaloDeDiferencia({ tipo: "promedio", mediana: true }, [g(20, 30), g(20, 20)], azar), null);
  const con = intervaloDeDiferencia(P, [g(20, 30, [...Array(20).fill([1, 1]), ...Array(10).fill([0, 1]), ...Array(10).fill([0, 0])]), g(20, 20)], azar); assert.ok(con[1] - con[0] < 60.78); // los mismos casos lo hacen más angosto
});
