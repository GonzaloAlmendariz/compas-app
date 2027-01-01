// El acabado de las pantallas en computadora: cada dato una vez, el mismo conteo en todas partes y la firma de quien usa el equipo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { empacar } from "../src/datos/paquete.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { abrirApp } from "./navegador.mjs";

test("el pie, Inicio y Registros cuentan igual: un repetido que no suma se nombra aparte", async () => {
  const todos = ordenar(ESTUDIO_EJEMPLO).registros, suman = todos.filter((r) => !r.apartado).length; assert.equal(todos.length, 37); assert.equal(suman, 36); // un hogar llegó dos veces
  const a = await abrirApp({ hash: "#inicio" }); assert.match(a.texto(".camino"), /36 registros de 4/); assert.match(a.texto(".pie"), /36 registros/); a.w.close();
  const b = await abrirApp({ hash: "#base" }); assert.match(b.texto(".encabezado"), /36 registros, y 1 repetido que no suma/); b.w.close();
});

test("Inicio nombra la copia del estudio una sola vez, en su panel", async () => {
  const a = await abrirApp({ hash: "#inicio", ejemplo: "", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: empacar({ ...ESTUDIO_EJEMPLO, ejemplo: undefined }) }) }); assert.doesNotMatch(a.texto("[aria-label='Por atender']"), /copia/); assert.match(a.texto("[aria-label='Copia del estudio']"), /Sin copia/); a.w.close();
});

test("un registro muestra lo que llegó solo cuando difiere de lo que quedó", async () => {
  const a = await abrirApp({ hash: "#base" }), fila = (t) => [...a.d.querySelectorAll(".tabla--base tbody tr")].find((x) => t.test(x.textContent));
  fila(/^H-001/).click(); await a.espera(60); assert.doesNotMatch(a.texto(".registro"), /Llegó como/); // todo llegó como está en el estándar
  fila(/^H-007/).click(); await a.espera(60); assert.match(a.texto(".registro"), /Llegó como "5 pers\."/); a.w.close();
});

test("el buscador ofrece primero las pantallas del menú, en su orden y con su tecla", async () => {
  const a = await abrirApp({ hash: "#inicio" }); a.d.querySelector(".abre-buscador").click(); await a.espera(60);
  assert.deepEqual([...a.d.querySelectorAll(".buscador li")].slice(0, 5).map((x) => x.querySelector("b").textContent), ["Inicio", "Preguntas", "Indicadores", "Padrón", "Publicación"]); assert.match(a.d.querySelectorAll(".buscador li")[1].querySelector("kbd").textContent, / 2$/); a.w.close();
});

test("Revisión firma con el nombre de este equipo si el estudio no tiene otro, y se puede borrar", async () => {
  const a = await abrirApp({ hash: "#decisiones", equipo: "Ana Prueba" }), c = a.campo("Persona que revisa"); assert.equal(c.value, "Ana Prueba");
  await a.pulsar('Aceptar "hervida"'); assert.match(a.texto(".historial"), /Ana Prueba/);
  await a.escribir("Persona que revisa", ""); assert.equal(a.campo("Persona que revisa").value, ""); a.w.close();
});

test("la lista de estudios abre los atajos y el buscador ahí mismo, aunque no tenga sus botones", async () => {
  const a = await abrirApp({ hash: "#estudios" }), tecla = (x) => a.w.dispatchEvent(new a.w.KeyboardEvent("keydown", { bubbles: true, ...x }));
  assert.equal(a.d.querySelector(".abre-buscador, .pie__atajos"), null);
  tecla({ key: "F1" }); await a.espera(60); assert.match(a.texto("dialog"), /Atajos de teclado/); await a.pulsar("Cerrar"); await a.espera(60); assert.equal(a.d.querySelector("dialog"), null);
  tecla({ key: "k", ctrlKey: true }); await a.espera(60); assert.ok(a.d.querySelector(".buscador")); a.w.close();
  const b = await abrirApp({ hash: "#estudios" }); b.w.dispatchEvent(new b.w.CustomEvent("compas:abrir", { detail: "atajos" })); await b.espera(60); assert.match(b.texto("dialog"), /Atajos de teclado/); b.w.close(); // lo que envía el menú del programa
});
