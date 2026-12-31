// La lógica del formulario como grafo, y el lienzo de Preguntas donde se edita.
import assert from "node:assert/strict";
import { test } from "node:test";
import { grafoDeLogica, listaDeLogica, motivoDeUnion, vecinos, vistaDelGrafo } from "../src/dominio/medicion/grafo-logica.js";
import { posiblesSaltos, saltosDeSeccion } from "../src/dominio/medicion/editar.js";
import { ESTUDIO_SATISFACCION } from "../src/ejemplo/satisfaccion.js";
import { CUESTIONARIO_LARGO as E } from "./cuestionario-largo.mjs";
import { abrirApp } from "./navegador.mjs";

const g = grafoDeLogica(E), de = (c) => g.aristas.filter((a) => a.clase === c).map((a) => `${a.de}>${a.a}`);
test("grafo: una flecha por cada pregunta que decide, con la respuesta en palabras", () => {
  assert.equal(g.grupos.length, 7); assert.deepEqual(g.grupos.map((x) => x.nodos.length), [4, 4, 5, 4, 4, 2, 1]);
  // 3 de Educación, la sección Trabajo, 3 de Trabajo, 3 de Salud, 3 de Cultura, 2 de Cierre y el comentario
  assert.equal(de("condicion").length, 16); assert.deepEqual(de("lista"), ["v:zona>v:barrio"]); assert.deepEqual(de("calculo"), ["v:horas_clase>v:carga", "v:horas_trabajo>v:carga"]); assert.deepEqual(de("regla"), ["v:horas_clase>v:horas_trabajo"]);
  assert.equal(g.aristas.find((a) => a.a === "s:trabajo").texto, "15 o más"); assert.equal(g.aristas.find((a) => a.a === "v:motivo").texto, "No"); assert.equal(g.aristas.find((a) => a.a === "c:comentario").texto, "Sí");
  assert.deepEqual(g.aparte, { calculos: 0, automaticos: 1 }); assert.deepEqual([...vecinos(g.aristas, "v:asiste").nodos], ["v:asiste", "v:nivel", "v:motivo", "v:horas_clase"]);
});
test("grafo: un cálculo que no decide nada queda fuera y se cuenta", () => {
  const x = grafoDeLogica({ ...E, variables: E.variables.map((v) => (v.id === "cansancio" ? { ...v, si: null } : v)) }); assert.equal(x.aparte.calculos, 1); assert.ok(!x.nodos.has("v:carga")); assert.ok(!x.aristas.some((a) => a.clase === "calculo"));
});
test("grafo: con una sección contraída, sus flechas salen de ella y las repetidas se juntan", () => {
  const v = vistaDelGrafo(g, { cerradas: ["s:cultura", "s:trabajo"] }), t = v.aristas.map((a) => `${a.de}>${a.a}`); assert.ok(t.includes("s:cultura>c:comentario")); assert.ok(t.includes("s:trabajo>v:horario")); assert.ok(!t.some((x) => /v:participa|v:trabaja/.test(x)));
  assert.equal(v.aristas.find((a) => a.a === "s:trabajo" && a.clase === "calculo").son.length, 1); assert.equal(v.grupos.find((x) => x.id === "s:cultura").ocultos, 4);
  const s = vistaDelGrafo(g, { solo: true }); assert.ok(!s.grupos[0].nodos.includes("v:sexo")); assert.ok(s.grupos[0].nodos.includes("v:edad"));
  assert.ok(vistaDelGrafo(g, { sin: ["condicion"] }).aristas.every((a) => a.clase !== "condicion"));
});
test("grafo: lo que se puede unir es lo mismo que ofrecen los ajustes", () => {
  const origenes = E.variables.filter((v) => v.clase !== "codigo");
  for (const o of origenes) { for (const d of origenes.filter((v) => v !== o && v.clase !== "calculada")) assert.equal(!motivoDeUnion(E, `v:${o.id}`, `v:${d.id}`), posiblesSaltos(E, d.id).includes(o), `${o.id} > ${d.id}`); for (const s of E.secciones) assert.equal(!motivoDeUnion(E, `v:${o.id}`, `s:${s.id}`), saltosDeSeccion(E, s.id).includes(o), `${o.id} > ${s.id}`); }
  assert.equal(motivoDeUnion(E, "v:trabaja", "v:edad"), "Va antes en el formulario"); assert.equal(motivoDeUnion(E, "v:edad", "v:carga"), "Un cálculo no se pregunta");
});
test("lista: cada sección con lo que depende y lo que decide", () => {
  const l = listaDeLogica(E); assert.equal(l[2].propias[0].texto, "15 o más"); assert.deepEqual(l[1].filas.find((f) => f.id === "v:asiste").salen.map((x) => x.destino), ["Nivel que cursa", "Motivo de no estudiar", "Horas de clase"]); assert.deepEqual(listaDeLogica(ESTUDIO_SATISFACCION).flatMap((x) => x.filas), []);
});

const guardado = JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: E }), estudio = (a) => JSON.parse(a.w.localStorage.getItem("compas.trabajo")).estudio;
test("lienzo de condiciones: abrir otra pregunta, ver la flecha, quitarla y deshacer", async () => {
  const a = await abrirApp({ hash: "#estandar-formulario", guardado, ejemplo: "" }), flechas = () => a.d.querySelectorAll(".flecha__zona").length; await a.pulsar("Condiciones"); assert.equal(flechas(), 20);
  await a.pulsar(a.d.querySelector("[data-soltar='v:sexo'] button")); assert.match(a.texto(".panel-l"), /Se pregunta siempre/);
  await a.pulsar(a.d.querySelector(".panel-l [aria-label^='Abrir según']")); await a.pulsar(a.boton(/^Horario preferido$/, a.d.querySelector(".globo"))); assert.equal(flechas(), 21); await a.espera(50);
  assert.equal(estudio(a).variables.find((v) => v.id === "horario").ademas.length, 2); assert.match(a.texto(".panel-l"), /si Sexo/);
  a.d.querySelectorAll(".flecha__zona")[0].dispatchEvent(new a.w.MouseEvent("click", { bubbles: true })); await a.espera(); assert.match(a.texto(".panel-l"), /Quitar condición/); await a.pulsar("Quitar condición"); assert.equal(flechas(), 20);
  await a.pulsar("Deshacer"); assert.equal(flechas(), 21);
  await a.pulsar("Lista"); assert.match(a.texto(".lista-l"), /Motivo de no estudiar.*Estudia actualmente: No/); await a.pulsar("7. Motivo de no estudiar"); assert.ok(a.d.querySelector(".preg--abierta"), "abre la pregunta en Armar");
  assert.deepEqual(a.errores, []); a.w.close();
});
test("lienzo de condiciones: teclas para contraer y expandir, y búsqueda", async () => {
  const a = await abrirApp({ hash: "#estandar-formulario", guardado, ejemplo: "" }); await a.pulsar("Condiciones"); const tecla = async (key) => { a.d.querySelector(".superficie").dispatchEvent(new a.w.KeyboardEvent("keydown", { key, bubbles: true })); await a.espera(); }, z = () => a.texto(".superficie__valor");
  await tecla("c"); assert.equal(a.d.querySelectorAll(".ficha-l").length, 1); await tecla("e"); assert.equal(a.d.querySelectorAll(".ficha-l").length, 24);
  await a.escribir("Buscar en las condiciones", "seguro"); assert.equal(a.texto(".marco-l__barra [role=status]"), "1 de 2"); assert.equal(a.d.querySelectorAll(".ficha-l:not(.es-tenue)").length, 2);
  assert.match(z(), /%$/); assert.deepEqual(a.errores, []); a.w.close();
});
test("lienzo de condiciones: Enter en la búsqueda muestra lo que está en una sección contraída", async () => {
  const a = await abrirApp({ hash: "#estandar-formulario", guardado, ejemplo: "" }); await a.pulsar("Condiciones"); a.d.querySelector(".superficie").dispatchEvent(new a.w.KeyboardEvent("keydown", { key: "c", bubbles: true })); await a.espera(); assert.equal(a.d.querySelector("[data-soltar='v:zona']"), null);
  await a.escribir("Buscar en las condiciones", "zona"); a.d.querySelector("[aria-label='Buscar en las condiciones']").dispatchEvent(new a.w.KeyboardEvent("keydown", { key: "Enter", bubbles: true })); await a.espera(60);
  assert.ok(a.d.querySelector("[data-soltar='v:zona']")); assert.equal(a.d.querySelector(".panel-l"), null, "no elige nada"); assert.deepEqual(a.errores, []); a.w.close();
});
