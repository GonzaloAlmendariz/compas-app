import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { paginaDeEntrega } from "../src/datos/pagina-entrega.js";
import { revisarEstudio } from "../src/datos/almacen.js";
import { sello } from "../src/dominio/medicion/entregas.js";
import { encargoDe, leerEntrega, paraPagina, unirEntregas } from "../src/dominio/medicion/encargo.js";
import { preguntasDe, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { agregarPedido } from "../src/dominio/medicion/pedidos.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const csv = (t) => new TextEncoder().encode(t), NUEVO = { nombre: "Puestos", responsable: "Ana Prueba", medicion: "cierre", limite: "2027-01-15", parte: { variable: "h_region", valor: "ribera" }, indicadores: ["i_segura"], fuente: null };
const con = (...l) => l.reduce((e, p) => ({ ...e, ...agregarPedido(e, p) }), { ...structuredClone(ESTUDIO_EJEMPLO), semilla: "secreta-1", ejemplo: false }), leer = (b, w) => new Promise((ok) => { const l = new w.FileReader(); l.onload = () => ok(l.result); l.readAsText(b); });

const programa = () => { const app = readFileSync(new URL("../publicado/app.html", import.meta.url), "utf8"), a = '<script id="programa">', c = '<style id="estilos">'; return { js: app.slice(app.indexOf(a) + a.length, app.lastIndexOf("</script>")), css: app.slice(app.indexOf(c) + c.length, app.indexOf("</style>", app.indexOf(c))) }; };

test("encargo: solo lleva lo que esa persona necesita", () => {
  const e = con(NUEVO), p = e.pedidos.at(-1), x = encargoDe(e, p), t = JSON.stringify(paraPagina(e, null, p, false));
  assert.deepEqual(x.variables.map((v) => v.id), ["h_codigo", "h_region", "h_tratamiento", "h_recipiente"]); assert.deepEqual(x.indicadores.map((i) => [i.id, i.meta]), [["i_segura", null]]);
  for (const no of ["secreta-1", "H-001", "Con intervención", "Tomás Aliaga", "Litros"]) assert.ok(!t.includes(no), no);
  assert.equal(sello(x), sello(e)); assert.doesNotThrow(() => revisarEstudio(x)); assert.deepEqual(validarEstandar(x).filter((y) => y.calculo), []);
});
test("encargo: un indicador con cuentas y condiciones lleva las variables de las que depende", () => {
  const e = con({ ...NUEVO, indicadores: ["i_hervor", "i_litros"], parte: null }), x = encargoDe(e, e.pedidos.at(-1)); assert.doesNotThrow(() => revisarEstudio(x));
  assert.deepEqual(preguntasDe(x).map((v) => v.id), ["h_codigo", "h_integrantes", "h_tratamiento", "h_minutos", "h_litros"]); assert.deepEqual(x.reglas.map((r) => r.id), ["regla_1"]);
});
test("entrega: se rechaza la de otro estudio y la que está incompleta, y se avisa si cambió el estándar", () => {
  const e = con(NUEVO), p = e.pedidos.at(-1), f = { ...structuredClone(e.fuentes[0]), id: p.id }, x = { tipo: "compas-entrega", formato: 1, estudio: sello(e), pedido: p.id, estandar: paraPagina(e, null, p).estandar, fuentes: [f], valores: {}, repetidos: {} };
  assert.equal(leerEntrega(e, x).cambio, false); assert.match(leerEntrega(e, { ...x, estudio: "otro" }).error, /otro estudio/); assert.match(leerEntrega(e, { ...x, fuentes: [] }).error, /incompleta/); assert.match(leerEntrega(e, []).error, /No es/);
  const otro = { ...e, variables: e.variables.map((v) => (v.id === "h_recipiente" ? { ...v, opciones: v.opciones.slice(0, 2).concat({ valor: "x", rotulo: "Otro" }) } : v)) }; assert.equal(leerEntrega(otro, x).cambio, true);
});
test("entrega: de la página al estudio, con las correcciones firmadas y sin las columnas de más", async () => {
  const e = con(NUEVO, { ...NUEVO, nombre: "Colegios", parte: { variable: "h_region", valor: "ladera" } }), a = await abrirApp({ hash: "#fuentes", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: e }) });
  await a.pulsar("Página de entrega"); const entregas = [];
  for (const [nombre, k] of [["Puestos", 7], ["Colegios", 8]]) {
    await a.pulsar(`Descargar la página de ${nombre}`); const html = await leer(a.descargas.at(-1), a.w); assert.ok(!html.includes("secreta-1"));
    const b = await abrirApp({ html, hash: "" }); assert.deepEqual(b.errores, []); assert.equal(b.texto("h1"), nombre); assert.equal(b.boton("Descargar entrega").disabled, true); assert.match(b.texto("main"), /Ana Prueba.*15 ene 2027/);
    await b.archivo("Archivo con los datos", "mi hoja.csv", csv(`Hogar;Jefe de hogar;Tratamiento del agua;Recipiente\nH-90${k};Luz Inventada;hervida;Con tapa\nH-91${k};Leo Inventado;Clora;con tpa\n`));
    if (b.campo("Columna de Código").value === "") await b.escribir("Columna de Código", "0");
    await b.pulsar("Usar este archivo"); assert.match(b.texto("main"), /mi hoja\.csv.*2 registros/); assert.match(b.texto("[aria-label=Devolución]"), /por revisar/);
    await b.pulsar("Revisar"); assert.ok(!/Efecto en|Consultas/.test(b.texto("main"))); assert.equal(b.campo("Persona que revisa").value, "Ana Prueba"); await b.pulsar(/^Aceptar/);
    await b.pulsar(/^Entrega/); await b.pulsar("Descargar entrega"); await b.espera(40); assert.match(b.texto(".vigencia"), /^Entrega descargada/); assert.equal(b.w.localStorage.getItem("compas.trabajo"), null);
    const t = await leer(b.descargas.at(-1), b.w); assert.ok(!/Inventad|Jefe/.test(t)); entregas.push([b.descargas.at(-1).nombre, csv(t)]); assert.deepEqual(b.errores, []); b.w.close();
  }
  const c = [...a.d.querySelectorAll("input[type=file]")].find((x) => x.getAttribute("aria-label") === "Archivo de una fuente");
  Object.defineProperty(c, "files", { value: entregas.map(([name, b]) => ({ name, text: async () => new TextDecoder().decode(b) })), configurable: true }); c.dispatchEvent(new a.w.Event("change", { bubbles: true })); await a.espera(80);
  await a.pulsar("Unir 2 entregas"); const s = a.trabajo().estudio, f = s.fuentes.slice(-2);
  assert.deepEqual(f.map((x) => [x.nombre, x.medicion, x.fijos.h_region, x.filas.length]), [["Puestos", "cierre", "ribera", 2], ["Colegios", "cierre", "ladera", 2]]); assert.deepEqual(s.pedidos.slice(-2).map((p) => p.fuente), f.map((x) => x.id));
  const d = s.valores[`h_tratamiento|${f[0].id}|=hervida`]; assert.deepEqual([d.valor, d.autor], ["hierve", "Ana Prueba"]); assert.equal(s.semilla, "secreta-1"); assert.deepEqual(a.errores, []); a.w.close();
});
test("entregas: las que difieren de lo ya cargado quedan para elegir", () => {
  const e = con(NUEVO), p = e.pedidos.at(-1), f = { ...structuredClone(e.fuentes[0]), id: p.id, medicion: "cierre", nombre: "Puestos" }, x = (g) => leerEntrega(e, { tipo: "compas-entrega", formato: 1, estudio: sello(e), pedido: p.id, estandar: paraPagina(e, null, p).estandar, fuentes: [g], valores: {}, repetidos: {} });
  const r = unirEntregas(e, [x(f), x({ ...f, filas: f.filas.slice(1) })]); assert.deepEqual([r.unidas, r.quedan], [[0], [1]]); assert.equal(r.cambio.pedidos.at(-1).fuente, p.id);
});
test("entrega: si la fuente ya llegó por otro medio, es otra versión de esa fuente y no una segunda", () => {
  const e = con(NUEVO), p = e.pedidos.at(-1), f = { ...structuredClone(e.fuentes[0]), id: "por_plantilla", medicion: "cierre", nombre: "Puestos" }, con2 = { ...e, fuentes: [...e.fuentes, f], pedidos: e.pedidos.map((x) => (x.id === p.id ? { ...x, fuente: f.id } : x)) };
  const x = leerEntrega(con2, { tipo: "compas-entrega", formato: 1, estudio: sello(e), pedido: p.id, estandar: paraPagina(e, null, p).estandar, fuentes: [{ ...f, id: p.id, filas: f.filas.slice(1) }],
    valores: { [`h_tratamiento|${p.id}|=hervida`]: { valor: "hierve" }, [`h_tratamiento|${p.id}|#2`]: { valor: null } }, repetidos: { "cierre|H-001": { registro: `${p.id}:3` } }, mantenidos: { [`regla_1|${p.id}:4`]: {} } });
  assert.deepEqual(Object.keys(x.otra.valores), ["h_tratamiento|por_plantilla|=hervida", "h_tratamiento|por_plantilla|#2"]); assert.equal(x.otra.repetidos["cierre|H-001"].registro, "por_plantilla:3"); assert.deepEqual(Object.keys(x.otra.mantenidos), ["regla_1|por_plantilla:4"]);
  assert.deepEqual(unirEntregas(con2, [x]).quedan, [0]);
});
test("entrega: los registros que no están a cargo de esa persona se avisan y se pueden retirar", async () => {
  const e = con(NUEVO), html = paginaDeEntrega(paraPagina(e, null, e.pedidos.at(-1), false), programa()), b = await abrirApp({ html, hash: "" });
  // A cargo de Ribera. Una fila es de Ladera, una de Meseta y una no se entiende todavía: solo las dos primeras cuentan
  await b.archivo("Archivo con los datos", "mi hoja.csv", csv("Código;Región;Tratamiento del agua;Recipiente\nH-901;Ribera;hervida;Con tapa\nH-902;Ladera;Clora;Con tapa\nH-903;Meseta;Clora;Con tapa\nH-904;Rivera;hervida;Con tapa\n"));
  await b.pulsar("Usar este archivo"); assert.match(b.texto("[aria-label=Archivo]"), /4 registros.*2 registros no son de Región: Ribera/);
  await b.pulsar("Retirar esos 2 registros de la entrega"); assert.match(b.texto("[aria-label=Archivo]"), /2 registros/); assert.ok(!/no son de/.test(b.texto("[aria-label=Archivo]")));
  await b.pulsar("Deshacer"); assert.match(b.texto("[aria-label=Archivo]"), /4 registros/); assert.deepEqual(b.errores, []); b.w.close();
});
test("entrega: los espacios en blanco de varios registros se deciden juntos", async () => {
  const e = con(NUEVO), html = paginaDeEntrega(paraPagina(e, null, e.pedidos.at(-1), false), programa()), b = await abrirApp({ html, hash: "" });
  await b.archivo("Archivo con los datos", "mi hoja.csv", csv("Código;Región;Tratamiento del agua;Recipiente\nH-901;Ribera;;Con tapa\nH-902;Ribera;;Con tapa\nH-903;Ribera;Clora;Con tapa\n"));
  await b.pulsar("Usar este archivo"); await b.pulsar("Revisar");
  const s = [...b.d.querySelectorAll("select")].find((x) => [...x.options].some((o) => o.textContent === "Hierve")); await b.escribir(s, [...s.options].find((o) => o.textContent === "Hierve").value); await b.escribir("Motivo", "Lo confirmó la oficina"); await b.pulsar(/^Guardar agua rara|^Guardar /);
  assert.match(b.d.body.textContent, /En blanco queda como "Hierve" en 2 hogares/); assert.deepEqual(b.errores, []); b.w.close();
});
