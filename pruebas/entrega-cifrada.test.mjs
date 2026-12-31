import assert from "node:assert/strict";
import { test } from "node:test";
import { cifrarPara, descifrarCon, nuevaLlave } from "../src/datos/cifrado.js";
import { agregarPedido } from "../src/dominio/medicion/pedidos.js";
import { cambiosDesdeCopia, registrarCopia } from "../src/dominio/medicion/entregas.js";
import { unirCopia } from "../src/dominio/medicion/unir.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const leer = (b, w) => new Promise((ok) => { const l = new w.FileReader(); l.onload = () => ok(l.result); l.readAsText(b); }), csv = (t) => new TextEncoder().encode(t);
test("entrega cifrada: abre con su llave, y no con otra ni si cambia un dato", async () => {
  const [k, otra] = [await nuevaLlave(), await nuevaLlave()], x = await cifrarPara({ id: k.id, publica: k.publica }, { a: "ñandú", n: [1, null] }); assert.ok(!k.publica.d && k.privada.d); assert.ok(!JSON.stringify(x).includes("ñandú"));
  assert.deepEqual(await descifrarCon([otra, k], x), { a: "ñandú", n: [1, null] }); await assert.rejects(descifrarCon([otra], x), /otro estudio/); await assert.rejects(descifrarCon([{ ...otra, id: k.id }], x), /dañada/);
  for (const c of ["datos", "iv", "de"]) await assert.rejects(descifrarCon([k], { ...x, [c]: c === "de" ? x.datos : x[c].replace(/^./, (y) => (y === "A" ? "B" : "A")) }), /dañada/, c);
});
test("entrega cifrada: de la página al estudio, sin que la página lleve la llave que abre", async () => {
  const e = { ...structuredClone(ESTUDIO_EJEMPLO), semilla: "s-1", ejemplo: false }, estudio = { ...e, ...agregarPedido(e, { nombre: "Puestos", responsable: "Ana Prueba", medicion: "cierre", limite: "", parte: null, indicadores: null, fuente: null }) };
  const abrir = (x) => abrirApp({ hash: "#fuentes", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: x }) }), a = await abrir(estudio);
  await a.pulsar("Página de entrega"); const casilla = a.d.querySelector("label.casilla input"); casilla.click(); for (let i = 0; i < 50 && !a.trabajo().estudio.cifrar; i++) await a.espera(20);
  const { llaves } = a.trabajo().estudio; assert.equal(llaves.length, 1);
  await a.pulsar("Deshacer"); assert.equal(a.trabajo().estudio.cifrar, undefined); assert.deepEqual(a.trabajo().estudio.llaves, llaves); // la llave se conserva
  a.d.querySelector("label.casilla input").click(); for (let i = 0; i < 50 && !a.trabajo().estudio.cifrar; i++) await a.espera(20); assert.deepEqual(a.trabajo().estudio.llaves, llaves);
  await a.pulsar("Descargar la página de Puestos"); const html = await leer(a.descargas.at(-1), a.w); assert.ok(html.includes(llaves[0].publica.x)); assert.ok(!html.includes(llaves[0].privada.d)); assert.ok(!html.includes("s-1\""));
  const b = await abrirApp({ html, hash: "" }); assert.match(b.texto("[aria-label=Devolución]"), /va cifrado/); await b.archivo("Archivo con los datos", "h.csv", csv("Código;Región;Tratamiento del agua;Recipiente\nH-901;Ribera;Hierve;Con tapa\n")); await b.pulsar("Usar este archivo"); await b.pulsar("Descargar entrega");
  for (let i = 0; i < 50 && !b.descargas.length; i++) await b.espera(20); const t = await leer(b.descargas.at(-1), b.w); assert.match(t, /compas-entrega-cifrada/); assert.ok(!/H-901|hierve|Puestos/i.test(t)); assert.deepEqual(b.errores, []); b.w.close();
  await a.archivo("Archivo de una fuente", "entrega.json", csv(t)); for (let i = 0; i < 50 && !/Puestos", 1 registro/.test(a.texto("main")); i++) await a.espera(20); assert.match(a.texto("main"), /"Puestos", 1 registro/); assert.deepEqual(a.errores, []);
  const c = await abrir(estudio); await c.archivo("Archivo de una fuente", "entrega.json", csv(t)); assert.match(c.texto("[role=alert]"), /entrega\.json: está cifrada para otro estudio, o para otra copia/); a.w.close(); c.w.close();
});
test("entrega cifrada: la llave cuenta como cambio sin copia y viaja al unir copias", () => {
  const e = { ...structuredClone(ESTUDIO_EJEMPLO), semilla: "s-1" }, con = { ...e, copia: registrarCopia(e, "2026-12-31"), llaves: [{ id: "k1" }] }; assert.deepEqual(cambiosDesdeCopia(con), ["la llave de las entregas cifradas"]); assert.deepEqual(cambiosDesdeCopia({ ...con, copia: registrarCopia(con, "2026-12-31") }), []);
  assert.deepEqual(unirCopia({ ...e, llaves: [{ id: "k0" }] }, { ...e, llaves: [{ id: "k1" }, { id: "k0" }] }).cambio.llaves.map((x) => x.id), ["k0", "k1"]); assert.equal("llaves" in unirCopia(e, e).cambio, false);
});
