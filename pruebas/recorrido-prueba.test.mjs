// Probar un formulario sección por sección: el avance, lo que no deja seguir y el índice que lo ordena.
import assert from "node:assert/strict";
import { test } from "node:test";
import { avanceDe, llenarTramo, tramosDe } from "../src/dominio/medicion/tramos.js";
import { CUESTIONARIO_LARGO as E } from "./cuestionario-largo.mjs";
import { abrirApp } from "./navegador.mjs";

const dentro = E.variables.filter((v) => v.clase !== "codigo"), t = tramosDe(E, dentro), reg = (r) => ({ codigo: "p", valores: r }), va = (r, e = E) => avanceDe(e, tramosDe(e, e.variables.filter((v) => v.clase !== "codigo")), reg(r), r);
test("recorrido: una parte por sección, con los datos de control en su sitio y sin los cálculos", () => {
  assert.deepEqual(t.map((x) => x.id), ["datos", "estudio", "trabajo", "salud", "cultura", "cierre"]); assert.ok(!t.some((x) => x.preguntas.some((v) => v.id === "carga"))); assert.equal(t.at(-1).todo.at(-1).id, "comentario");
});
test("recorrido: el avance cuenta solo lo que se ve, y dice por qué no se ve lo demás", () => {
  // Con 12 años no se abre Trabajo. Estudia, así que se ven nivel y horas de clase, y no el motivo
  const a = va({ edad: 12, asiste: "si" }); assert.deepEqual([a[0].hechas, a[0].total], [1, 4]); assert.deepEqual([a[1].hechas, a[1].total], [1, 3]); assert.equal(a[2].seVe, false); assert.deepEqual(a[1].ocultas.map((x) => [x.v.id, x.motivo]), [["motivo", "Estudia actualmente es No"]]);
  assert.match(a[2].ocultas[0].motivo, /^Edad es 15 o más/); assert.equal(va({ edad: 15 })[2].seVe, true);
});
test("recorrido: no deja seguir una obligatoria vacía, un número fuera de sus límites ni una regla rota", () => {
  const e = { ...E, variables: E.variables.map((v) => (v.id === "sexo" ? { ...v, obligatoria: true } : v)) };
  assert.deepEqual(va({ edad: 80 }, e)[0].faltan, ["edad", "sexo"]); assert.deepEqual(va({ edad: 20, sexo: "mujer" }, e)[0].faltan, []);
  const r = { edad: 20, asiste: "si", trabaja: "si", horas_clase: 30, horas_trabajo: 10 }, a = va(r); assert.deepEqual(a[2].mal, ["horas_trabajo"]); assert.deepEqual(a[1].mal, []); assert.deepEqual(va({ ...r, horas_trabajo: 30 })[2].mal, []);
});
test("recorrido: el ejemplo de una sección respeta lo respondido en las demás", () => {
  const e = { ...E, variables: E.variables.map((v) => (v.clase === "codigo" || v.clase === "calculada" ? v : { ...v, obligatoria: true })) }, d = e.variables.filter((v) => v.clase !== "codigo");
  for (let s = 1; s < 6; s++) { const y = llenarTramo(e, d, { edad: 20, zona: "norte" }, 1, s, reg); assert.equal(y.edad, 20); assert.equal(y.zona, "norte"); assert.deepEqual(va(y, e)[1].faltan, []); assert.ok(!Object.keys(y).some((id) => e.variables.find((v) => v.id === id).seccion === "salud")); }
});
const con = (estudio) => ({ hash: "#estandar-formulario", ejemplo: "", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio }) }), leer = (a) => JSON.parse(a.w.localStorage.getItem("compas.trabajo")).estudio;
test("probar: Siguiente se detiene en lo que falta, y Editar vuelve a Armar con esa pregunta", async () => {
  const a = await abrirApp(con({ ...E, variables: E.variables.map((v) => (v.id === "sexo" ? { ...v, obligatoria: true } : v)) })), parte = () => a.texto(".recorre [aria-current]"); await a.pulsar("Probar"); assert.match(parte(), /^Datos generales/);
  await a.pulsar("Siguiente"); assert.match(parte(), /^Datos generales/); assert.match(a.texto(".llenado__fin"), /falta corregir o responder "Sexo"/); assert.equal(a.d.querySelectorAll(".telefono__falta").length, 1);
  a.d.querySelector("[data-llenado=sexo] input").click(); await a.espera(); assert.equal(a.d.querySelectorAll(".telefono__falta").length, 0); await a.pulsar("Siguiente"); assert.match(parte(), /^Educación/);
  assert.match(a.texto(".recorre [title^='Aparece si Edad es 15']"), /TrabajoNo se muestra/); assert.match(a.texto(".llenado__ocultas"), /Motivo de no estudiarAparece si Estudia actualmente es No/);
  await a.pulsar("Anterior"); assert.match(parte(), /^Datos generales/); await a.pulsar(a.d.querySelector("[data-llenado=zona] .telefono__editar")); assert.match(a.d.querySelector(".preg--abierta").innerHTML, /zona/i); assert.deepEqual(a.errores, []); a.w.close();
});
test("índice: marca lo que lleva cada pregunta, filtra y mueve con el teclado", async () => {
  const a = await abrirApp(con(E)); await a.pulsar("Índice"); const fila = (id) => a.d.querySelector(`[data-indice="${id}"]`), marcas = (id) => [...fila(id).querySelectorAll("[role=img]")].map((x) => x.getAttribute("aria-label"));
  assert.deepEqual(marcas("horas_trabajo"), ["Con condición", "Con una regla"]); assert.deepEqual(marcas("barrio"), ["Lista según otra respuesta"]); assert.deepEqual(marcas("carga"), ["Cálculo"]); assert.deepEqual(marcas("s:trabajo"), ["Con condición"]);
  const f = a.d.querySelector(".indice__filtro select"); f.value = "lista"; f.dispatchEvent(new a.w.Event("change", { bubbles: true })); await a.espera(); assert.equal(a.d.querySelectorAll(".indice li").length, 2); assert.match(a.texto(".indice__filtro"), /1 de \d+$/); f.value = ""; f.dispatchEvent(new a.w.Event("change", { bubbles: true })); await a.espera();
  const orden = () => leer(a).variables.map((v) => v.id), n = orden().indexOf("edad"), tecla = async (id, k) => { fila(id).querySelector("button").dispatchEvent(new a.w.KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...k })); await a.espera(50); };
  let foco; fila("sexo").querySelector("button").focus = function () { foco = this; }; await tecla("edad", { key: "ArrowDown" }); assert.equal(foco?.closest("li").dataset.indice, "sexo"); // el navegador de las pruebas no enfoca un panel que oculta por ancho
  await tecla("edad", { key: "ArrowDown", altKey: true }); assert.equal(orden().indexOf("edad"), n + 1); assert.deepEqual(a.errores, []); a.w.close();
});
test("condición: tiene respuesta y distinto de, con un botón, y el formulario las escribe", async () => {
  const a = await abrirApp(con(E)); await a.pulsar("Condiciones"); await a.pulsar(a.d.querySelector("[data-soltar='v:nivel'] button")); const elegir = async (t) => { await a.pulsar(a.d.querySelector(".panel-l [aria-label^='Respuesta de Estudia']")); await a.pulsar(a.boton(t, a.d.querySelector(".globo"))); await a.espera(50); }, vals = () => leer(a).variables.find((v) => v.id === "nivel").si.vals;
  assert.deepEqual(vals(), ["si"]); await elegir("Todas menos las marcadas"); assert.deepEqual(vals(), ["no"]); a.d.dispatchEvent(new a.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await a.espera();
  if (!a.d.querySelector(".globo")) await elegir("Cualquier respuesta"); else { await a.pulsar(a.boton("Cualquier respuesta", a.d.querySelector(".globo"))); await a.espera(50); } assert.deepEqual(vals(), ["si", "no"]); assert.ok(!a.d.querySelector(".globo .menu__atajos"), "sin nada más que proponer"); assert.deepEqual(a.errores, []); a.w.close();
});
