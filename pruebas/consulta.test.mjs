// Consulta a una fuente: sale con lo pendiente y vuelve como decisiones. Sobre el estudio de ejemplo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
import { esConsulta, hojasDeConsulta, leerConsulta, porConsultar } from "../src/datos/consulta.js";
import { escribirXlsx, leerXlsx } from "../src/datos/xlsx.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

test("consulta: va por Excel, se puede ordenar y vuelve como respuestas", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO), o = ordenar(e), rev = revision(e, o), zonal = e.fuentes[1];
  assert.equal(porConsultar(e, rev, zonal).length, 7); // cinco textos, "5 pers." y "Lad."
  const hojas = leerXlsx(escribirXlsx(hojasDeConsulta(e, rev, zonal, "Rosa Inga"))); assert.equal(esConsulta(hojas), true);
  const h = hojas.find((x) => x.nombre === "Consultas"), fila = (t) => h.filas.find((f) => f[3] === t); assert.equal(fila("hervida")[1], "H-003, H-007"); assert.equal(leerConsulta(e, o, hojas).blancas, 7);
  fila("hervida")[4] = "Hierve"; fila("ninguno")[4] = "no se sabe"; fila("5 pers.")[4] = 5; fila("5 pers.")[5] = "Lo confirmó la familia"; fila("Lad.")[4] = "Valle"; h.filas = [h.filas[0], ...h.filas.slice(1).reverse()];
  const r = leerConsulta(e, o, hojas); assert.equal(r.fuente.id, "zonal"); assert.equal(r.persona, "Rosa Inga"); assert.equal(r.blancas, 3); assert.deepEqual(r.fallas.map((x) => x.texto), ["Valle"]);
  assert.deepEqual(new Map(r.respuestas.map((x) => [x.lectura.crudo, x.valor])), new Map([["ninguno", null], ["hervida", "hierve"], ["5 pers.", 5]])); assert.equal(r.respuestas.find((x) => x.valor === 5).comentario, "Lo confirmó la familia");
  // Lo que ya se decidió aquí no se toca
  e.valores["h_tratamiento|zonal|=hervida"] = { valor: "clora", autor: "Ana Prueba", fecha: "2026-12-31", motivo: "x" }; const s = leerConsulta(e, ordenar(e), hojas); assert.equal(s.pasadas, 1); assert.equal(s.respuestas.length, 2);
  assert.equal(leerConsulta({ ...e, semilla: "z" }, o, hojas).deOtro, true); assert.equal(leerConsulta(e, o, [{ nombre: "Datos", filas: [["a"]] }]), null);
});
test("consultas: las respuestas de varias personas se cargan juntas y se aplican una por una", async () => {
  const e = { ...structuredClone(ESTUDIO_EJEMPLO), ejemplo: false, semilla: "prueba-c" }, o = ordenar(e), rev = revision(e, o);
  const respondida = (f, cambios) => { const h = leerXlsx(escribirXlsx(hojasDeConsulta(e, rev, f, "Rosa Inga"))); for (const x of h.find((y) => y.nombre === "Consultas").filas) if (cambios[x[3]] !== undefined) x[4] = cambios[x[3]]; return escribirXlsx(h.map((y) => ({ nombre: y.nombre, filas: y.filas }))); };
  const zonal = e.fuentes.find((f) => f.id === "zonal"), otra = e.fuentes.find((f) => f.medicion === "cierre"), l = porConsultar(e, rev, otra)[0], a = await abrirApp({ hash: "#decisiones", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: e }) });
  await a.pulsar(/^Descargar \d consultas/); assert.match(a.descargas.at(-1).nombre, /^consultas-.*\.zip$/);
  const c = [...a.d.querySelectorAll("input[type=file]")].find((x) => x.getAttribute("aria-label") === "Respuestas de una consulta"), f = (name, b) => ({ name, arrayBuffer: async () => Uint8Array.from(b).buffer });
  // La tercera responde otra cosa sobre lo mismo que la primera: lo ya aplicado no se cambia
  Object.defineProperty(c, "files", { value: [f("zonal.xlsx", respondida(zonal, { hervida: "Hierve" })), f("cierre.xlsx", respondida(otra, { [l.crudo || "En blanco"]: "No se sabe" })), f("zonal otra.xlsx", respondida(zonal, { hervida: "Clora", ninguno: "No trata" })), f("roto.xlsx", [1, 2])], configurable: true });
  c.dispatchEvent(new a.w.Event("change", { bubbles: true })); for (let k = 0; k < 60 && !a.d.querySelector(".consultas [role=alert]"); k++) await a.espera(50); // hasta 3 s: con el equipo cargado demora más
  const z = "[aria-label='Respuestas de la consulta']"; assert.match(a.texto(".consultas [role=alert]"), /^roto\.xlsx: /); assert.match(a.texto(z), /^zonal\.xlsx.*Después quedan 2 archivos/);
  await a.pulsar(/^Aplicar/); assert.match(a.texto(z), /^cierre\.xlsx/); await a.pulsar(/^Aplicar/); assert.match(a.texto(z), /^zonal otra\.xlsx.*Ya resueltas o con otro dato1/); await a.pulsar(/^Aplicar/);
  const v = a.trabajo().estudio.valores; assert.equal(v["h_tratamiento|zonal|=hervida"].valor, "hierve"); assert.equal(v["h_tratamiento|zonal|=ninguno"].valor, "no_trata"); assert.equal(v[l.clave].valor, null); assert.equal(a.d.querySelector(z), null); assert.deepEqual(a.errores, []); a.w.close();
});
