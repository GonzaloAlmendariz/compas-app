import assert from "node:assert/strict";
import test from "node:test";
import { menuDe } from "../src/navegacion.js";
import { abrirApp } from "./navegador.mjs";

test("teclado: cada pantalla de uso diario tiene un número propio, que no cambia con el padrón", () => {
  for (const caso of ["medicion", "ficha"]) {
    const teclas = (x) => menuDe(caso, x).flatMap((g) => g.destinos).filter((d) => d.tecla).map((d) => `${d.id} ${d.tecla}`);
    assert.equal(new Set(teclas().map((t) => t.split(" ")[1])).size, teclas().length);
    assert.deepEqual(teclas(), teclas({ sinPadron: true }));
  }
});

const pulsar = async (a, x, en) => { const { w } = a; (en ?? w.document.activeElement ?? w.document.body).dispatchEvent(new w.KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...x })); await new Promise((r) => setTimeout(r, 30)); };

test("teclado: un número lleva a su pantalla, y las flechas pasan de un registro a otro", async () => {
  const a = await abrirApp({ hash: "#inicio", ejemplo: "talleres" }), { d } = a, titulo = () => d.querySelector("h1").textContent;
  await pulsar(a, { key: "7", code: "Digit7", ctrlKey: true }, d.body); assert.equal(titulo(), "Tablero");
  await pulsar(a, { key: "6", code: "Digit6", altKey: true }, d.body); assert.equal(titulo(), "Registros");
  const buscar = d.querySelector("input[type=search]"); await pulsar(a, { key: "7", code: "Digit7", altKey: true }, buscar); assert.equal(titulo(), "Registros", "al escribir, Alt no cambia de pantalla");
  await a.pulsar("ENVIO-001"); const abierto = () => d.querySelector(".panel h2")?.textContent; assert.equal(abierto(), "ENVIO-001");
  await pulsar(a, { key: "ArrowDown" }); assert.equal(abierto(), "ENVIO-002");
  await pulsar(a, { key: "ArrowUp" }); assert.equal(abierto(), "ENVIO-001");
  await pulsar(a, { key: "ArrowUp" }); assert.equal(abierto(), "ENVIO-001", "en el primero se queda");
  await pulsar(a, { key: "Escape" }); assert.equal(abierto(), undefined);
});

test("clic derecho: ofrece acciones de la fila y no tapa el menú de un campo", async () => {
  const { d, w } = await abrirApp({ hash: "#base", ejemplo: "talleres" }), menu = () => [...d.querySelectorAll("[role=menuitem]")].map((x) => x.textContent), espera = () => new Promise((r) => setTimeout(r, 30));
  const derecho = async (x) => { const v = new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 50, clientY: 50 }); x.dispatchEvent(v); await espera(); return v.defaultPrevented; };
  assert.equal(await derecho(d.querySelector("input[type=search]")), false); assert.deepEqual(menu(), []);
  assert.equal(await derecho(d.querySelector("tr.fila td")), true); assert.ok(menu().includes("Copiar la fila"));
  d.querySelectorAll("[role=menuitem]").forEach((x) => { if (x.textContent.startsWith('Ver solo "Formulario')) x.click(); }); await espera();
  assert.deepEqual(menu(), []); assert.equal(d.querySelector(".encabezado__titulo p").textContent, "46 registros");
});

test("soltar: un archivo soltado en el tablero abre Fuentes con su vista previa", async () => {
  const { d, w } = await abrirApp({ hash: "#tablero", ejemplo: "talleres" });
  const bytes = new TextEncoder().encode("Distrito,Asistentes\nQuilla,12\n"), f = { name: "nuevos.csv", arrayBuffer: async () => Uint8Array.from(bytes).buffer }, v = new w.Event("drop", { bubbles: true, cancelable: true }); v.dataTransfer = { types: ["Files"], files: [f] };
  d.querySelector("h1").dispatchEvent(v); assert.equal(v.defaultPrevented, true);
  for (let k = 0; k < 40 && !d.querySelector(".previa"); k++) await new Promise((r) => setTimeout(r, 50));
  assert.equal(d.querySelector("h1").textContent, "Fuentes"); assert.match(d.querySelector(".previa").textContent, /nuevos\.csv/);
});

test("soltar: una copia con contraseña va al caso que está abierto", async () => {
  const soltar = async (hash) => {
    const { d, w } = await abrirApp({ hash, ejemplo: "talleres" }), t = JSON.stringify({ tipo: "compas-estudio-cifrado", formato: 1, vueltas: 1, sal: "", iv: "", datos: "" });
    const v = new w.Event("drop", { bubbles: true, cancelable: true }); v.dataTransfer = { types: ["Files"], files: [{ name: "copia.json", text: async () => t, slice: () => ({ text: async () => t }) }] };
    d.querySelector("h1").dispatchEvent(v); for (let k = 0; k < 40 && !d.querySelector("dialog[open]"); k++) await new Promise((r) => setTimeout(r, 50));
    return [d.querySelector("h1").textContent, d.querySelector("dialog[open] h2")?.textContent];
  };
  assert.deepEqual(await soltar("#tablero"), ["Inicio", "copia.json"]);
  assert.deepEqual(await soltar("#archivo"), ["Archivo", "copia.json"]);
  assert.deepEqual(await soltar("#regiones"), ["Archivo", "copia.json"]);
});
