import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { revisarEstudio } from "../src/datos/almacen.js";
import { escribirInforme, fijadosEnTexto } from "../src/datos/docx.js";
import { asuntos } from "../src/dominio/medicion/atencion.js";
import { abiertosDe, abrir, faltaParaAbrir, fijadaEn, fijar, hojaDeFijados, tocadas, unirFijados } from "../src/dominio/medicion/fijados.js";
import { cambiosDesdeInforme, informe, registrarInforme } from "../src/dominio/medicion/informe.js";
import { ultimaInformada } from "../src/dominio/medicion/informadas.js";
import { ordenar, porResolver, revision } from "../src/dominio/medicion/ordenar.js";
import { unirCopia } from "../src/dominio/medicion/unir.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const QUIEN = { autor: "Ana Prueba", fecha: "2026-04-01" }, libre = { ...E, ejemplo: false, semilla: "prueba-2", informadas: [] }, con = { ...libre, ...fijar(libre, ordenar(libre), "base", QUIEN) };
const deBase = libre.fuentes.find((f) => f.medicion === "base"), deCierre = libre.fuentes.find((f) => f.medicion === "cierre"), ids = (l) => l.map((m) => m.id), D = { valor: null, autor: "Ana", fecha: "2026-04-02", motivo: "" };
const cambiar = (id, c) => ({ ...con, fuentes: con.fuentes.map((f) => (f.id === id ? { ...f, ...c } : f)) });

test("fijar: guarda quién, cuántos registros y cuántos datos quedaron por revisar, con las cifras de esa medición", () => {
  const f = fijadaEn(con, "base"), n = porResolver(revision(libre, ordenar(libre)));
  assert.deepEqual([f.autor, f.registros], ["Ana Prueba", ordenar(libre).registros.filter((r) => r.fuente.medicion === "base").length]);
  assert.equal(fijadaEn(con, "cierre"), null); assert.equal(porResolver(abiertosDe(con, revision(con, ordenar(con)))), n - f.pendientes); assert.ok(f.pendientes > 0);
  assert.deepEqual([...new Set(con.informadas[0].cifras.map((c) => c.medicion))], ["base"]); assert.equal(con.informadas[0].fija, "base"); assert.equal(ultimaInformada(con, "i_trata", "base"), null);
  assert.doesNotThrow(() => revisarEstudio(con)); assert.throws(() => revisarEstudio({ ...con, fijados: { base: [{ accion: "x" }] } }), /datos fijados incompleto/);
});
test("fijar: detecta cualquier cambio en los datos de esa medición, y solo de esa", () => {
  const cambian = [
    { ...con, fuentes: con.fuentes.filter((f) => f !== deBase) }, { ...con, fuentes: [...con.fuentes, { ...deBase, id: "otra" }] }, cambiar(deBase.id, { medicion: "cierre" }), cambiar(deCierre.id, { medicion: "base" }), cambiar(deBase.id, { filas: deBase.filas.slice(1) }), cambiar(deBase.id, { columnas: {} }),
    { ...con, valores: { ...con.valores, [`h_tratamiento|${deBase.id}|#0`]: D } }, { ...con, repetidos: { ...con.repetidos, "base|H-001": { registro: `${deBase.id}:0` } } }, { ...con, mantenidos: { [`r_1|${deBase.id}:0`]: D } },
  ];
  for (const [i, x] of cambian.entries()) assert.deepEqual(ids(tocadas(con, x)), ["base"], `cambio ${i}`);
  const siguen = [{ ...con }, structuredClone(con), cambiar(deBase.id, { nombre: "Otro nombre", preguntas: {} }), cambiar(deCierre.id, { filas: [] }), { ...con, valores: { ...con.valores, [`h_tratamiento|${deCierre.id}|#0`]: D } }, { ...con, notas: [], pedidos: [], revisor: "Eva" }, { ...con, ...abrir(con, "base", { ...QUIEN, motivo: "Fuente atrasada" }), fuentes: [] }];
  for (const [i, x] of siguen.entries()) assert.deepEqual(tocadas(con, x), [], `sigue ${i}`);
  assert.deepEqual(tocadas(libre, { ...libre, fuentes: [] }), []);
});
test("fijar: se abre con motivo, la historia queda en el expediente y se junta con la de otra copia", () => {
  assert.equal(faltaParaAbrir({ autor: "Ana", motivo: " " }), "Falta el motivo");
  const dos = { ...con, ...abrir(con, "base", { ...QUIEN, motivo: "Fuente atrasada" }) }; assert.equal(fijadaEn(dos, "base"), null);
  assert.deepEqual(hojaDeFijados(dos).filas.slice(1).map((f) => [f[0], f[1], f[6]]), [["Línea base", "Datos fijados", ""], ["Línea base", "Datos abiertos", "Fuente atrasada"]]); assert.equal(hojaDeFijados(libre), null);
  assert.equal(unirFijados(con, dos).base.length, 2); assert.equal(unirFijados(dos, con).base.length, 2); assert.equal(unirCopia(libre, con).cambio.fijados.base.length, 1);
});
test("fijar: un cambio en la definición que mueve la cifra fijada se avisa en Inicio", () => {
  const e = { ...con, variables: con.variables, indicadores: con.indicadores.map((i) => (i.id === "i_trata" ? { ...i, cond: [{ ...i.cond[0], vals: i.cond[0].vals.slice(0, 1) }] } : i)) }, o = ordenar(e);
  assert.ok(asuntos(e, { orden: o, rev: null, errores: [], hoy: "2026-04-02" }).some((x) => x.id === "fijados-base" && /Datos fijados de línea base/.test(x.texto)));
});
test("pantalla: con la línea base fijada no se cambian sus datos hasta abrirlos", async () => {
  const a = await abrirApp({ hash: "#entregas", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: libre }) }), n = a.trabajo().estudio.fuentes.length;
  await a.pulsar("Fijar los datos de línea base"); await a.escribir("Persona responsable", "Ana Prueba"); await a.pulsar("Fijar datos", a.d.querySelector('form[aria-label="Fijar los datos de línea base"]'));
  assert.match(a.texto('[aria-label="Datos por medición"]'), /Fijados el .* por Ana Prueba/);
  await a.pulsar("Fuentes"); await a.pulsar(`Retirar ${deBase.nombre}`); assert.equal(a.trabajo().estudio.fuentes.length, n); assert.match(a.texto(".emergente"), /línea base están fijados.*Entregas/);
  await a.pulsar(/^Revisión/); assert.match(a.texto("main"), /Los datos de línea base están fijados/);
  await a.pulsar("Entregas"); await a.pulsar("Abrir los datos de línea base"); const f = a.d.querySelector('form[aria-label="Abrir los datos de línea base"]');
  assert.equal(a.boton("Abrir datos", f).disabled, true); await a.escribir("Motivo", "Fuente atrasada"); await a.pulsar("Abrir datos", f);
  await a.pulsar("Fuentes"); await a.pulsar(`Retirar ${deBase.nombre}`); assert.equal(a.trabajo().estudio.fuentes.length, n - 1); assert.deepEqual(a.errores, []); a.w.close();
});
test("fijar: el informe dice cuándo se fijaron los datos y por qué se abrieron", () => {
  const pasos = [con.fijados.base[0], { accion: "abrir", autor: "Ana", fecha: "2026-04-03", motivo: "Fuente atrasada." }, { accion: "fijar", autor: "Ana", fecha: "2026-04-05", registros: 1, pendientes: 0 }], e = { ...con, fijados: { base: pasos } }, M = informe(e, ordenar(e)), t = fijadosEnTexto(M);
  assert.equal(t.length, 1); assert.match(t[0], /^Línea base: los datos se fijaron el 1 abr 2026, con \d+ registros y \d+ datos? por revisar\. Se abrieron el 3 abr 2026\. Motivo: Fuente atrasada\. Se volvieron a fijar el 5 abr 2026, con 1 registro y ningún dato por revisar\.$/);
  assert.match(strFromU8(unzipSync(escribirInforme(M, "2026-04-06"))["word/document.xml"]), /Datos fijados/); assert.deepEqual(informe(libre, ordenar(libre)).fijados, []);
  assert.deepEqual(cambiosDesdeInforme({ ...e, informe: { word: registrarInforme(con, "word", "2026-04-02").word } }, "word"), ["los datos fijados"]);
});
test("fijar: una cifra que cambia después va en las limitaciones, no como cifra informada", () => {
  const e = { ...con, indicadores: con.indicadores.map((i) => (i.id === "i_trata" ? { ...i, cond: [{ ...i.cond[0], vals: i.cond[0].vals.slice(0, 1) }] } : i)) }, M = informe(e, ordenar(e));
  assert.deepEqual(M.informadas, []); assert.equal(M.limitaciones.filter((t) => /línea base: era .* al fijar los datos y ahora es/.test(t)).length, 1); assert.ok(!informe(con, ordenar(con)).limitaciones.some((t) => /al fijar/.test(t)));
});
