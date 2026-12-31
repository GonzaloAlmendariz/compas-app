import assert from "node:assert/strict";
import { test } from "node:test";
import { revisarEstudio } from "../src/datos/almacen.js";
import { asuntos } from "../src/dominio/medicion/atencion.js";
import { conIndicador, elegido } from "../src/dominio/medicion/estandar.js";
import { calcular, efectoFuentes, efectos } from "../src/dominio/medicion/indicador.js";
import { cambio, contraste, hojaDeInformadas, registrarCifras, unirInformadas } from "../src/dominio/medicion/informadas.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { escribirInforme } from "../src/datos/docx.js";
import { unzipSync } from "fflate";
import { unirCopia } from "../src/dominio/medicion/unir.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const QUIEN = { documento: "Informe de avance", autor: "Ana Prueba", fecha: "2026-04-01" }, limpio = { ...E, informadas: [], semilla: "prueba-1", ejemplo: false };
const filas = (...l) => l.map(([c, t]) => ({ h_codigo: c, h_tratamiento: t })), fuente = (id, l) => ({ ...E.fuentes[0], id, nombre: id, medicion: "base", columnas: { h_codigo: "c", h_tratamiento: "t" }, fijos: {}, filas: filas(...l), transcripcion: undefined });
// Cuatro hogares: dos hierven, uno no trata y uno dice "hervida". Con dato: 2 de 3, 66.7 %
const A = fuente("uno", [["H-001", "Hierve"], ["H-002", "Hierve"], ["H-003", "No trata"], ["H-004", "hervida"]]), base = { ...limpio, fuentes: [A], valores: {}, padron: [] };
const con = registrarCifras(base, ordenar(base), QUIEN).informadas, de = (e, i = "i_trata") => contraste(e, ordenar(e), con[0]).filas.find((x) => x.indicador === i), redondas = (f) => f.causas.map((c) => [c.texto, c.mueve === null ? null : Number(c.mueve.toFixed(1))]);
const DECIDE = { "h_tratamiento|uno|=hervida": { valor: "hierve", autor: "Ana", fecha: "2026-04-02", motivo: "" } };

test("informadas: guardan la cifra y su base, sin respuestas ni códigos, y no cambian si nada cambió", () => {
  const c = con[0].cifras.find((x) => x.indicador === "i_trata"); assert.deepEqual([c.cifra.toFixed(1), c.si, c.conDato, c.pendientes], ["66.7", 2, 3, 1]);
  assert.ok(!/H-00|hervida/.test(JSON.stringify(con))); assert.equal(contraste(base, ordenar(base), con[0]).cambiaron, 0);
  assert.doesNotThrow(() => revisarEstudio({ ...base, informadas: con })); assert.throws(() => revisarEstudio({ ...base, informadas: [{ id: "x" }] }), /registro de cifras incompleto/);
});
test("informadas: el cambio se reparte entre la fuente nueva y la decisión, y las partes suman la diferencia", () => {
  // Fuente nueva: H-005 y H-006 no tratan. 2 de 5, 40 %. Después "hervida" es "Hierve": 3 de 6, 50 %
  const e = { ...base, fuentes: [A, fuente("dos", [["H-005", "No trata"], ["H-006", "No trata"]])], valores: DECIDE }, f = de(e);
  assert.deepEqual([f.hoy, Number(f.cambio.toFixed(1))], [50, -16.7]); assert.deepEqual(redondas(f), [['Fuente nueva: "dos"', -26.7], ["1 decisión nueva o cambiada", 10]]);
  assert.ok(Math.abs(f.causas.reduce((s, c) => s + c.mueve, 0) - f.cambio) < 1e-9);
  // Una decisión sobre un valor de la fuente nueva va con ella: H-005 "lejía" es "Clora", 3 de 4
  const g = { ...base, fuentes: [A, fuente("dos", [["H-005", "lejía"]])], valores: { "h_tratamiento|dos|=lejia": { valor: "clora", autor: "Ana", fecha: "2026-04-02", motivo: "" } } };
  assert.deepEqual(redondas(de(g)), [['Fuente nueva: "dos"', 8.3]]);
});
test("informadas: una fuente actualizada, una decisión retirada y otra definición", () => {
  // Al actualizar, H-003 pasa a clorar: 3 de 3
  assert.deepEqual(redondas(de({ ...base, fuentes: [{ ...A, filas: filas(["H-001", "Hierve"], ["H-002", "Hierve"], ["H-003", "Clora"], ["H-004", "hervida"]) }] })), [['Fuente actualizada: "uno"', 33.3]]);
  const antes = { ...base, valores: DECIDE }, l = registrarCifras(antes, ordenar(antes), QUIEN).informadas[0]; assert.deepEqual(redondas(contraste(base, ordenar(base), l).filas[0]), [["1 decisión retirada", -8.3]]);
  // Si solo cuenta clorar, ninguno de los tres cumple
  const otra = { ...base, indicadores: base.indicadores.map((i) => (i.id === "i_trata" ? { ...i, cond: [{ ...i.cond[0], vals: ["clora"] }] } : i)) }; assert.deepEqual(redondas(de(otra)), [["Cambios en la definición", -66.7]]); assert.equal(de(otra).hoy, calcular(conIndicador(otra, "i_trata"), ordenar(otra), "base").cifra);
  const sin = { ...base, indicadores: base.indicadores.filter((i) => i.id !== "i_trata") }; assert.equal(de(sin).hoy, null); assert.equal(cambio(de(sin)), true);
  const nada = { ...base, fuentes: [] }; assert.equal(de(nada).hoy, null); assert.match(de(nada).causas[0].texto, /1 fuente retirada/);
});
test("efecto de cada fuente: la cifra sola y sin ella, y un caso repetido se cuenta una vez", () => {
  // uno: 2 de 3. dos: H-003 otra vez, igual, y H-005 que clora: 1 de 2. Juntas, 3 de 4
  const e = { ...base, fuentes: [A, fuente("dos", [["H-003", "No trata"], ["H-005", "Clora"]])] }, w = conIndicador(e, "i_trata"), l = efectoFuentes(w, ordenar(w), "base"), n = (x) => Number(x.toFixed(1));
  assert.deepEqual(l.map((x) => [x.fuente.id, n(x.propia.cifra), x.propia.conDato, n(x.sin.cifra), n(x.mueve)]), [["uno", 66.7, 3, 50, 25], ["dos", 50, 2, 66.7, 8.3]]);
  const una = conIndicador(base, "i_trata"); assert.deepEqual(efectoFuentes(una, ordenar(una), "base"), []);
});
test("efecto de cada decisión: lo que llegó igual y se decidió igual se mide junto", () => {
  // Uno hierve y dos en blanco que quedan sin dato: 1 de 1. Si los dos no trataran, 1 de 3
  const D = { valor: null, autor: "Ana", fecha: "2026-04-02", motivo: "" }, e = { ...base, fuentes: [fuente("uno", [["H-001", "Hierve"], ["H-002", ""], ["H-003", ""]])], valores: { "h_tratamiento|uno|#1": D, "h_tratamiento|uno|#2": D } }, w = conIndicador(e, "i_trata"), l = efectos(w, ordenar(w), "base");
  assert.deepEqual(l.map((x) => [x.nombre, x.elegido, x.registros, x.minimo.toFixed(1), x.maximo.toFixed(1)]), [["En blanco", "Sin dato", 2, "33.3", "100.0"]]);
});
test("informadas: salen en Inicio, en el expediente y al unir copias, sin repetirse", () => {
  const e = { ...base, informadas: con, valores: DECIDE }, o = ordenar(e), a = asuntos(e, { orden: o, rev: revision(e, o), errores: [], hoy: "2026-04-03" }).find((x) => x.id === "informadas");
  assert.equal(a.texto, 'Una cifra de "Informe de avance" cambió'); assert.match(a.detalle, /línea base: de 66\.7.% a 75\.0/); assert.ok(hojaDeInformadas(e, o).filas.some((f) => f[7] === "1 decisión nueva o cambiada: +8.3"));
  assert.equal(unirInformadas(e, e).length, 1); const u = unirCopia(base, e); assert.equal(u.resumen.informadas, 1); assert.equal(u.cambio.informadas.length, 1); assert.ok(elegido(e));
});
test("informadas: se registran, se comparan y se retiran en Entregas", async () => {
  const a = await abrirApp({ hash: "#entregas", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: { ...base, padron: E.padron } }) }), z = "[aria-label='Cifras informadas']";
  await a.pulsar("Registrar cifras de hoy"); assert.equal(a.boton("Registrar").disabled, true); await a.escribir("Documento o destinatario", "Informe de avance"); await a.escribir("Persona que registra", "Ana Prueba"); await a.pulsar("Registrar");
  assert.match(a.texto(z), /Informe de avance.*Ana Prueba.*Sin cambios/); assert.equal(a.trabajo().estudio.informadas.length, 1);
  await a.pulsar("Retirar el registro de Informe de avance"); assert.ok(!/Ana Prueba/.test(a.texto(z))); await a.pulsar("Deshacer"); assert.match(a.texto(z), /Sin cambios/); assert.deepEqual(a.errores, []); a.w.close();
});
test("informadas en el informe: última vez que se informó, causas y aviso que no se quita", () => {
  // 66.7 % informado; con H-005 y H-006 sin tratar y "hervida" decidida, hoy es 3 de 6, 50 %. Un segundo documento, con la cifra de hoy, deja de avisar
  const e = { ...base, informadas: con, fuentes: [A, fuente("dos", [["H-005", "No trata"], ["H-006", "No trata"]])], valores: DECIDE }, o = ordenar(e), M = informe(e, o, "2026-05-01"), x = M.informadas.find((y) => y.indicador === M.indicadores[0].indicador || y.antes === "66.7\u00a0%");
  assert.deepEqual([x.documento, x.antes, x.hoy, x.cambio], ["Informe de avance", "66.7\u00a0%", "50.0\u00a0%", "\u221216.7"]); assert.deepEqual(x.causas, ['Fuente nueva: "dos" (\u221226.7)', "1 decisión nueva o cambiada (+10.0)"]);
  assert.ok(M.limitaciones.some((l) => /se informó 66\.7\u00a0% en "Informe de avance" y ahora es 50\.0\u00a0%/.test(l)));
  const sin = informe(e, o, "2026-05-01", ["informadas"]); assert.equal(sin.informadas.length, 0); assert.ok(sin.limitaciones.some((l) => /se informó 66\.7/.test(l)));
  const xml = new TextDecoder().decode(unzipSync(escribirInforme(M, "2026-05-01"))["word/document.xml"]); assert.match(xml, /Cifras informadas antes/);
  const ya = { ...e, ...registrarCifras(e, o, { ...QUIEN, documento: "Fe de erratas" }) }; assert.equal(informe(ya, o, "2026-05-01").informadas.length, 0);
});
test("informadas desde Informes: el formulario se abre con el nombre del informe", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); await a.pulsar("Descargar informe"); await a.pulsar("Registrar sus cifras como informadas"); await a.espera(60);
  assert.equal(a.campo("Documento o destinatario").value, "Informe de línea base y cierre"); if (!a.campo("Persona que registra").value) await a.escribir("Persona que registra", "Ana Prueba"); await a.pulsar("Registrar"); assert.equal(a.trabajo().estudio.informadas.at(-1).documento, "Informe de línea base y cierre");
  a.w.location.hash = "#entregas-informes"; await a.espera(100); assert.throws(() => a.boton("Registrar sus cifras como informadas")); assert.ok(!/Cifras informadas antes/.test(a.texto(".impreso"))); assert.deepEqual(a.errores, []);
});
