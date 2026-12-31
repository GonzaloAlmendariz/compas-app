import assert from "node:assert/strict";
import test from "node:test";
import { cifrar, descifrar } from "../src/datos/cifrado.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const CLAVE = "maíz morado 27", estudio = () => ({ ...structuredClone(ESTUDIO_EJEMPLO), ejemplo: undefined, nombre: "Agua segura", semilla: "s1" });
const guardado = (e) => JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: e });

test("archivo con contraseña: vuelve igual, no deja leer nada y rechaza otra clave o un cambio", async () => {
  const dentro = { tipo: "compas-estudio", estudio: estudio() }, x = await cifrar(dentro, CLAVE), otra = await cifrar(dentro, CLAVE), t = JSON.stringify(x);
  assert.deepEqual(await descifrar(JSON.parse(t), CLAVE), JSON.parse(JSON.stringify(dentro)));
  assert.deepEqual(await descifrar(x, CLAVE.normalize("NFD")), JSON.parse(JSON.stringify(dentro))); // tilde escrita aparte
  for (const oculto of ["Agua segura", "H-001", "indicadores"]) assert.ok(!t.includes(oculto));
  assert.notEqual(x.datos, otra.datos); assert.notEqual(x.sal, otra.sal);
  await assert.rejects(descifrar(x, "maiz morado 27"), /no corresponde/);
  const letra = x.datos[40] === "A" ? "B" : "A";
  await assert.rejects(descifrar({ ...x, datos: x.datos.slice(0, 40) + letra + x.datos.slice(41) }, CLAVE), /no corresponde/);
  for (const malo of [{ vueltas: 1e12 }, { vueltas: "1" }, { sal: "" }, { iv: "*" }, { datos: undefined }]) await assert.rejects(descifrar({ ...x, ...malo }, CLAVE), /dañado|no corresponde/);
});

test("un estudio se guarda con contraseña, se abre en otro navegador y se puede unir", async () => {
  const a = await abrirApp({ hash: "#inicio", guardado: guardado(estudio()) });
  await a.pulsar("Guardar con contraseña"); const guardar = () => a.boton("Guardar archivo");
  assert.equal(guardar().disabled, true); await a.escribir("Contraseña", "corta"); assert.match(a.texto("dialog"), /8 caracteres o más/);
  await a.escribir("Contraseña", CLAVE); await a.escribir("Repetir la contraseña", "maíz"); assert.match(a.texto("dialog"), /no coinciden/);
  await a.escribir("Repetir la contraseña", CLAVE); await a.pulsar("Guardar archivo");
  for (let i = 0; i < 100 && a.d.querySelector("dialog"); i++) await a.espera(30);
  assert.equal(a.d.querySelector("dialog"), null); assert.match(a.descargas.at(-1).nombre, /^estudio-agua.segura-.*-con-contrasena\.json$/); assert.ok(a.trabajo().estudio.copia);
  assert.ok(!JSON.stringify(a.trabajo()).includes(CLAVE));
  const bytes = await new Promise((r) => { const l = new a.w.FileReader(); l.onload = () => r(new TextEncoder().encode(l.result)); l.readAsText(a.descargas.at(-1)); }); assert.deepEqual(a.errores, []); a.w.close();

  const b = await abrirApp({ hash: "#estudios" });
  const cargar = (rotulo) => b.archivo(rotulo, "estudio-con-contrasena.json", bytes), abierto = async () => { for (let i = 0; i < 100 && b.d.querySelector("dialog"); i++) await b.espera(30); };
  await cargar("Archivo de un estudio"); await b.escribir("Contraseña", "otra clave larga"); await b.pulsar("Abrir archivo");
  for (let i = 0; i < 100 && !b.d.querySelector("dialog [role=alert]"); i++) await b.espera(30);
  assert.match(b.texto("dialog [role=alert]"), /no corresponde a este archivo/); assert.equal(b.trabajo()?.estudio?.nombre === "Agua segura", false);
  await b.escribir("Contraseña", CLAVE); await b.pulsar("Abrir archivo"); await abierto();
  assert.equal(b.trabajo().estudio.nombre, "Agua segura");
  await cargar("Copia para unir"); await b.escribir("Contraseña", CLAVE); await b.pulsar("Abrir archivo"); await abierto();
  assert.match(b.texto('[aria-label="Copia del estudio"]'), /estudio-con-contrasena\.json/); assert.deepEqual(b.errores, []); b.w.close();
});
test("la copia de la evaluación con ficha se descarga con contraseña y se abre en otro navegador", async () => {
  const espera = async (x, si) => { for (let i = 0; i < 100 && !si(); i++) await x.espera(30); };
  const a = await abrirApp({ hash: "#archivo" }); await a.pulsar("Descargar con contraseña"); await a.escribir("Contraseña", CLAVE); await a.escribir("Repetir la contraseña", CLAVE); await a.pulsar("Guardar archivo"); await espera(a, () => !a.d.querySelector("dialog"));
  assert.match(a.descargas.at(-1).nombre, /^copia-compas-.*-con-contrasena\.json$/); const texto = await new Promise((r) => { const l = new a.w.FileReader(); l.onload = () => r(l.result); l.readAsText(a.descargas.at(-1)); }); assert.doesNotMatch(texto, /productor|registros/); assert.deepEqual(a.errores, []); a.w.close();
  const b = await abrirApp({ hash: "#archivo" }); await b.pulsar("Borrar registros"); await b.pulsar(/^Borrar \d+ registros/); assert.equal(b.trabajo().registros.length, 0);
  await b.archivo("Copia del trabajo", "copia.json", new TextEncoder().encode(texto)); assert.match(b.texto("dialog"), /Esta copia está protegida/);
  await b.escribir("Contraseña", "otra clave larga"); await b.pulsar("Abrir archivo"); await espera(b, () => b.d.querySelector("dialog [role=alert]")); assert.equal(b.trabajo().registros.length, 0);
  await b.escribir("Contraseña", CLAVE); await b.pulsar("Abrir archivo"); await espera(b, () => !b.d.querySelector("dialog")); assert.equal(b.trabajo().registros.length, 91); assert.deepEqual(b.errores, []); b.w.close();
});
