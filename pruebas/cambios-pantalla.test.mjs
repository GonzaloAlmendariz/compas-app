// Control de cambios y solicitudes en la app construida, con un equipo inventado.
import assert from "node:assert/strict";
import { test } from "node:test";
import { empacar } from "../src/datos/paquete.js";
import { anotar } from "../src/dominio/medicion/cambios.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const E = { ...ESTUDIO_EJEMPLO, ejemplo: false, semilla: "equipo" }, con = (e, clase, id, x) => ({ ...e, [clase]: e[clase].map((y) => (y.id === id ? { ...y, ...x } : y)) });
const hacer = (e, b, id) => ({ ...b, cambios: anotar(e, e, b, { id, fecha: "2026-12-28T15:00:00Z", autor: "Marco Tello" }) });
const guardado = (e) => JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: empacar(e) }), copia = (e) => new TextEncoder().encode(JSON.stringify({ tipo: "compas-estudio", formato: 1, estudio: e }));
const meta = (a) => a.trabajo().estudio.indicadores[0].meta, nodo = (a, t) => a.pulsar([...a.d.querySelectorAll(".nodo__titulo, .nodo__cuerpo")].find((x) => x.textContent.includes(t)));

test("equipo: la copia de otra persona se une, sus cambios se ven junto al indicador y se aceptan con un nombre", async () => {
  const a = await abrirApp({ hash: "#inicio", guardado: guardado(E) }), marco = hacer(E, con(E, "indicadores", "i_trata", { meta: 85 }), "m1");
  await a.archivo("Copia para unir", "marco.json", copia(marco)); assert.match(a.texto(".previa"), /cada cambio entra como solicitud.*Solicitudes nuevas ?1/); await a.pulsar("Unir");
  assert.equal(meta(a), 80); assert.match(a.texto(".asuntos"), /1 solicitud por decidir.*Marco Tello: Meta: de 80 % o más a 85 % o más/); await a.pulsar(/^Revisar: 1 solicitud/);
  assert.match(a.texto(".cambios__pendientes"), /Marco Tello, 28 dic 2026/); await a.pulsar(a.d.querySelector(".cambios__pendientes button"));
  const s = () => a.texto(".cambio--solicitud"); assert.match(s(), /Por decidir.*Cierre.*Sigue en 83\.3 %.*deja de alcanzar su meta/); assert.equal(a.boton("Aceptar cambio").disabled, true); assert.match(s(), /Falta tu nombre/);
  await a.escribir("Tu nombre", "Elena Rivas", a.d.querySelector(".cambio--solicitud")); await a.pulsar("Aceptar cambio");
  assert.equal(meta(a), 85); assert.equal(a.d.querySelector(".cambio--solicitud"), null); const c = a.trabajo().estudio.cambios.at(-1); assert.deepEqual([c.autor, c.solicitud], ["Elena Rivas", "c.m1"]);
  await a.pulsar("Volver atrás"); assert.equal(meta(a), 80); assert.match(a.texto(".cambios__lista"), /Vuelta atrás: Meta: de 85 % o más a 80 % o más/);
  assert.deepEqual(a.errores, []); a.w.close();
});
test("equipo: rechazar pide un motivo, y quien propuso puede retirar el cambio de su copia", async () => {
  const marco = hacer(E, con(E, "variables", "h_litros", { pregunta: "¿Cuántos litros usan al día?" }), "m1"), a = await abrirApp({ hash: "#inicio", guardado: guardado(E) });
  await a.archivo("Copia para unir", "marco.json", copia(marco)); await a.pulsar("Unir"); await a.pulsar(/^Revisar: 1 solicitud/); assert.match(a.texto(".mapa__variables"), /Litros al día5 a 300 1 solicitud/); await nodo(a, "Litros al día");
  await a.escribir("Tu nombre", "Elena Rivas", a.d.querySelector(".cambio--solicitud")); await a.pulsar("Rechazar"); assert.equal(a.boton("Rechazar solicitud").disabled, true); await a.escribir("Motivo del rechazo", "Cambia la pregunta de la línea base"); await a.pulsar("Rechazar solicitud");
  const elena = a.trabajo().estudio; assert.equal(elena.solicitudes[0].pasos[0].motivo, "Cambia la pregunta de la línea base"); assert.match(a.texto(".cambios__historia"), /Rechazada: Pregunta/); a.w.close();
  const b = await abrirApp({ hash: "#inicio", guardado: guardado(marco) }); await b.archivo("Copia para unir", "elena.json", copia({ ...elena, fuentes: E.fuentes })); await b.pulsar("Unir"); await b.pulsar(/^Revisar: 1 solicitud/); await nodo(b, "Litros al día");
  assert.match(b.texto(".cambio--solicitud"), /La rechazó Elena Rivas.*Esta copia todavía tiene el cambio/); await b.escribir("Tu nombre", "Marco Tello", b.d.querySelector(".cambio--solicitud")); await b.pulsar("Retirar de esta copia");
  assert.equal(b.trabajo().estudio.variables.find((v) => v.id === "h_litros").pregunta, E.variables.find((v) => v.id === "h_litros").pregunta); assert.equal(b.d.querySelector(".cambio--solicitud"), null); assert.deepEqual([...a.errores, ...b.errores], []); b.w.close();
});
test("equipo: un cambio propio se anota sin nombre si nadie lo escribió, y se puede deshacer junto con su registro", async () => {
  const a = await abrirApp({ hash: "#estandar", guardado: guardado(E) }); await nodo(a, "Hogares que tratan el agua que beben"); await a.escribir(a.campo("Meta", a.d.querySelector(".editor")), "75");
  assert.match(a.texto(".cambios__lista"), /Meta: de 80 % o más a 75 % o más ?Sin nombre/); assert.equal(a.trabajo().estudio.cambios.length, 1);
  await a.pulsar("Pasar a solicitud"); await a.escribir("Tu nombre", "Luz Paredes", a.d.querySelector(".cambios__lista")); await a.escribir("Motivo de la solicitud", "Lo pide el equipo"); await a.pulsar("Crear solicitud");
  assert.equal(meta(a), 80); assert.match(a.texto(".cambio--solicitud"), /Luz Paredes.*Meta: de 80 % o más a 75 % o más.*Lo pide el equipo/); assert.deepEqual(a.errores, []); a.w.close();
});
