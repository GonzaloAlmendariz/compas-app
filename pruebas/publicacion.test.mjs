// El código QR y su cartel, y la cuenta de Kobo contra un servidor de mentira.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { cartel, codigoQr, enRenglones, leerEnlace, modulosDe } from "../src/datos/cartel.js";
import { hojasDeRespuestas, huellaDe } from "../src/datos/kobo-en-linea.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { ESTUDIO_TEATRO } from "../src/ejemplo/teatro.js";
import { CLAVE, koboFalso } from "./kobo-falso.mjs";
const { abrirKobo } = createRequire(import.meta.url)("../escritorio/kobo.cjs");
const memoria = () => { let t = ""; return { leer: () => t, escribir: (x) => { t = x; }, quitar: () => { t = ""; } }; };
const conectado = async (t, o) => { const k = await koboFalso(o); t.after(k.cerrar); const g = memoria(), c = abrirKobo(g, { servidores: { global: k.url }, pausa: 1 }); return { k, g, c, entrar: () => c.conectar({ servidor: "global", clave: CLAVE }) }; };

test("enlace: se completa, se rechaza lo que no es una dirección y se avisa si abre el proyecto y no la encuesta", () => {
  assert.deepEqual(leerEnlace(" ee.kobotoolbox.org/x/AbCd "), { url: "https://ee.kobotoolbox.org/x/AbCd", error: "", aviso: "" }); assert.deepEqual(leerEnlace(""), { url: "", error: "", aviso: "" });
  for (const x of ["hola", "javascript:alert(1)", "file:///etc", "https://", "dos palabras.com"]) assert.ok(leerEnlace(x).error, x);
  assert.match(leerEnlace("https://kf.kobotoolbox.org/#/forms/aX/summary").aviso, /Collect data/); assert.match(leerEnlace("http://ejemplo.org/a").aviso, /no es seguro/);
});
test("código: sus tres esquinas están donde las busca una cámara, y queda dentro de un margen de cuatro módulos", () => {
  const M = modulosDe("https://ee.kobotoolbox.org/x/AbCd1234"), n = M.length, ojo = (f, c) => Array.from({ length: 7 }, (_, i) => Array.from({ length: 7 }, (_, j) => (M[f + i][c + j] ? "#" : ".")).join("")).join("\n");
  const debe = ["#######", "#.....#", "#.###.#", "#.###.#", "#.###.#", "#.....#", "#######"].join("\n"); for (const [f, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) assert.equal(ojo(f, c), debe);
  assert.ok(codigoQr("https://a.pe").includes(`width="${modulosDe("https://a.pe").length + 8}"`));
});
test("cartel: el texto se parte sin perder palabras, no admite código y sin enlace lo dice", () => {
  const t = "¿Qué le pareció la obra de esta noche en el teatro?"; assert.equal(enRenglones(t, 712, 84, 1).join(" "), t); assert.equal(enRenglones("a".repeat(90), 300, 40).join(""), "a".repeat(90));
  const c = cartel({ url: "https://ejemplo.org/a", titulo: '<script>"x"', indicacion: "Escanee", duracion: "Toma 2 minutos", aspecto: { color: "#ffee00", nombre: "Sala & Cía" } });
  assert.doesNotMatch(c, /<script>/); assert.match(c, /Sala &amp; Cía/); assert.doesNotMatch(c, /#FFEE00/i, "un color claro se oscurece para que se lea el título"); assert.match(c, /ejemplo\.org\/a/); assert.match(cartel({ url: "", titulo: "", indicacion: "" }), /cuando hay un enlace/);
});
test("huella: cambia con una pregunta y no con la versión", () => {
  const a = huellaDe(xlsform(ESTUDIO_TEATRO, "1")); assert.equal(huellaDe(xlsform(ESTUDIO_TEATRO, "2")), a); const e = structuredClone(ESTUDIO_TEATRO); e.variables[3].pregunta += " "; e.variables[3].pregunta = "Otra"; assert.notEqual(huellaDe(xlsform(e, "1")), a);
});
test("respuestas: una fila por envío, con las columnas de todos y sin las internas de Kobo", () => {
  assert.deepEqual(hojasDeRespuestas([{ _id: 1, _uuid: "u1", "formhub/uuid": "x", "meta/instanceID": "y", _attachments: [], gusto: "a b" }, { _id: 2, _uuid: "u2", gusto: null, "s/porque": "Ruido" }])[0].filas, [["gusto", "s/porque", "_id", "_uuid"], ["a b", "", "1", "u1"], ["", "Ruido", "2", "u2"]]);
});

test("kobo: publica, permite responder sin usuario y vuelve a publicar sobre el mismo proyecto", async (t) => {
  const { k, g, c, entrar } = await conectado(t); assert.equal(c.cuenta(), null); await assert.rejects(c.conectar({ servidor: "global", clave: "b".repeat(40) }), /no reconoce la clave/); await assert.rejects(c.conectar({ servidor: "otro", clave: CLAVE }), /servidor/);
  assert.deepEqual(await entrar(), { servidor: "global", usuario: "teatro_inventado" }); assert.doesNotMatch(JSON.stringify(c.cuenta()), /aaaa/); assert.match(g.leer(), /aaaa/);
  const r = await c.publicar({ nombre: "Obra", datos: new Uint8Array([80, 75, 1]) }); assert.deepEqual(r, { uid: "a000000", enlace: "https://ee.kobotoolbox.org/single/AbCd" }); const p = k.proyectos.get(r.uid);
  assert.match(p.permiso.user, /AnonymousUser\/$/); assert.match(p.permiso.permission, /add_submissions\/$/); assert.ok([...k.importaciones.values()][0].archivo);
  const antes = p.publicado; assert.equal((await c.publicar({ nombre: "Obra", datos: new Uint8Array([80, 75]), uid: r.uid })).uid, r.uid); assert.equal(k.proyectos.size, 1); assert.notEqual(k.proyectos.get(r.uid).publicado, antes);
  c.desconectar(); assert.equal(g.leer(), ""); await assert.rejects(c.respuestas(r.uid), /Falta conectar/);
});
test("kobo: si falla a la mitad dice el motivo y devuelve el proyecto, para no crear otro", async (t) => {
  const { k, c, entrar } = await conectado(t); await entrar(); k.falla = "deployment"; const f = await c.publicar({ nombre: "Obra", datos: new Uint8Array([1]) }).catch((x) => x); assert.match(f.message, /no está disponible/); assert.equal(f.uid, "a000000");
  const otro = await conectado(t, { rechaza: "La fila 4 no tiene nombre" }); await otro.entrar(); await assert.rejects(otro.c.publicar({ nombre: "Obra", datos: new Uint8Array([1]) }), /La fila 4 no tiene nombre/);
});
test("kobo: trae más de mil respuestas por partes, en orden y sin repetir", async (t) => {
  const { k, c, entrar } = await conectado(t); await entrar(); const { uid } = await c.publicar({ nombre: "Obra", datos: new Uint8Array([1]) }); k.respuestas = Array.from({ length: 2300 }, (_, i) => ({ _id: 2300 - i }));
  const l = await c.respuestas(uid); assert.equal(l.length, 2300); assert.equal(l[0]._id, 1); assert.equal(k.pedidos.filter((x) => x.includes("/data/")).length, 3); await assert.rejects(c.respuestas("../../x"), /código válido/); await assert.rejects(c.respuestas("zzzzzzz"), /no está en esta cuenta/);
});
test("kobo: sin internet lo dice, y los servidores son solo dos", async () => {
  const c = abrirKobo(memoria(), { servidores: { global: "http://127.0.0.1:9" } }); await assert.rejects(c.conectar({ servidor: "global", clave: CLAVE }), /conexión a internet/);
  assert.deepEqual(Object.values(createRequire(import.meta.url)("../escritorio/kobo.cjs").SERVIDORES), ["https://kf.kobotoolbox.org", "https://eu.kobotoolbox.org"]);
});

test("pantalla: el enlace dibuja el código y el cartel, sin cuenta en el navegador", async () => {
  const { abrirApp } = await import("./navegador.mjs"), a = await abrirApp({ hash: "#publicacion", ejemplo: "teatro" }), cartelDe = () => decodeURIComponent(a.d.querySelector(".cartel img").src), enlace = () => a.d.querySelector("dialog input[type=url]");
  assert.match(a.texto(".portada-qr"), /¿Qué le pareció la obra\?.*10 preguntas.*example\.com\/encuesta-obra/); assert.match(cartelDe(), /¿Qué le pareció</); assert.equal([...a.d.querySelectorAll("button")].some((b) => /Conectar cuenta|Traer respuestas|Publicar encuesta/.test(b.textContent)), false);
  await a.pulsar("Cambiar enlace"); await a.escribir(enlace(), "hola"); assert.match(a.texto("dialog"), /Falta un enlace completo/); assert.equal(a.boton("Crear código QR").disabled, true); assert.match(cartelDe(), /example\.com/);
  await a.escribir(enlace(), "https://ee.kobotoolbox.org/x/AbCd"); await a.pulsar("Crear código QR"); assert.equal(a.d.querySelector("dialog"), null); assert.match(cartelDe(), /ee\.kobotoolbox\.org\/x\/AbCd/); assert.match(a.texto(".portada-qr"), /ee\.kobotoolbox\.org\/x\/AbCd/); assert.deepEqual(a.errores, []); a.w.close();
});
test("presentar: las láminas pasan con el teclado y se cierra desde su botón", async () => {
  const { abrirApp } = await import("./navegador.mjs"), a = await abrirApp({ hash: "#tablero", ejemplo: "teatro" }); await a.pulsar("Presentar"); const d = () => a.d.querySelector(".presentar"), va = () => a.texto(".presentar__controles span");
  assert.match(va(), /^1 de \d+$/); for (const key of ["ArrowRight", "ArrowRight", "ArrowLeft"]) { d().dispatchEvent(new a.w.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); await a.espera(); } assert.match(va(), /^2 de/);
  await a.pulsar("Terminar la presentación"); assert.equal(d(), null); assert.deepEqual(a.errores, []); a.w.close();
});
