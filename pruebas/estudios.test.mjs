import assert from "node:assert/strict";
import { test } from "node:test";
import { leerCsv } from "../src/datos/csv.js";
import { conservarEstudio, formatosUsados, listarEstudios, quitarEstudio, traerEstudio } from "../src/datos/estudios.js";
import { leerArchivo } from "../src/datos/kobo.js";
import { cambiosDesdeCopia, registrarCopia } from "../src/dominio/medicion/entregas.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const almacen = (tope = 1e9) => { const m = new Map(); return { get length() { return m.size; }, key: (i) => [...m.keys()][i], getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { if (v.length > tope) throw new Error("lleno"); m.set(k, v); }, removeItem: (k) => m.delete(k) }; };
test("estudios: se conservan, se listan por fecha, se abren y se borran", () => {
  const a = almacen(), e = { ...estudioVacio("uno"), nombre: "Uno" };
  a.setItem("compas.trabajo", "{}"); a.setItem("compas.estudio.roto", "{");
  assert.equal(conservarEstudio(e, "uno", "2026-12-30", a), true); conservarEstudio({ ...ESTUDIO_EJEMPLO, nombre: "Dos" }, "dos", "2026-12-31", a);
  assert.deepEqual(listarEstudios(a).map((x) => [x.id, x.nombre, x.fuentes]), [["dos", "Dos", 4], ["uno", "Uno", 0]]);
  assert.equal(traerEstudio("uno", a).nombre, "Uno"); assert.throws(() => traerEstudio("nada", a));
  quitarEstudio("dos", a); assert.equal(listarEstudios(a).length, 1); assert.equal(conservarEstudio(e, "x", "", almacen(10)), false);
});
test("estudios: la copia avisa qué cambió, también en los textos del informe", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO); assert.deepEqual(cambiosDesdeCopia(e), []); e.copia = registrarCopia(e, "2026-12-31"); assert.deepEqual(cambiosDesdeCopia(e), []);
  e.informe = { textos: { resumen: "x" } }; e.pedidos = []; assert.deepEqual(cambiosDesdeCopia(e), ["las fuentes previstas", "los textos del informe"]);
});
test("archivos: texto Unicode de Excel, y aviso para un Excel antiguo o con contraseña", () => {
  const u = new Uint8Array([0xff, 0xfe, ...new Uint8Array(new Uint16Array([..."ID\tRegión\r\n1\tCuzco"].map((c) => c.charCodeAt(0))).buffer)]);
  assert.deepEqual(leerCsv(u)[0].filas, [["ID", "Región"], ["1", "Cuzco"]]);
  const cfb = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]); assert.throws(() => leerArchivo("a.xlsx", cfb), /contraseña/); assert.throws(() => leerArchivo("a.xls", cfb), /no es un Excel .xls válido/);
});
test("guardado: los registros van comprimidos en el navegador y vuelven iguales", async () => {
  const { abrirGuardado, guardar, sinAbrir } = await import("../src/datos/almacen.js"), { comprimirFilas, extraerFilas } = await import("../src/datos/paquete.js");
  for (let n = 1; n < 40; n++) { const f = Array.from({ length: n }, (_, i) => ({ a: `H-${i} ñandú "x" \u2028`, b: i % 3 ? i / 7 : "" })); assert.deepEqual(extraerFilas(comprimirFilas(f)), f); }
  assert.deepEqual(extraerFilas(comprimirFilas([{ a: 1 }, { b: "2" }])), [{ a: 1 }, { b: "2" }]);
  const a = almacen(), e = structuredClone(ESTUDIO_EJEMPLO), base = { ficha: {}, registros: [], correcciones: [], decisiones: {} };
  e.fuentes[0].filas = Array.from({ length: 5000 }, (_, i) => ({ h_codigo: `H-${i}`, h_tratamiento: "Hierve", h_region: "Ribera", h_integrantes: i % 9 }));
  const plano = JSON.stringify(e).length; guardar({ ...base, estudio: e }, a); assert.ok(a.getItem("compas.trabajo").length * 8 < plano); assert.deepEqual(abrirGuardado(a).estudio, e);
  conservarEstudio(e, "g", "2026-12-31", a); assert.deepEqual(traerEstudio("g", a), e);
  const r = Array.from({ length: 5000 }, (_, i) => ({ uuid: `u-${i}`, enviado: "2026-10-01", ...(i % 50 ? {} : { manual: true }), valores: { codigo: `P-${i}`, region: "cumbre", metros: i % 7, vacia: "" } })), t = { ...base, registros: r };
  guardar(t, a); assert.ok(a.getItem("compas.trabajo").length * 8 < JSON.stringify(t).length); assert.deepEqual(abrirGuardado(a).registros, r); guardar({ ...t, registros: r.slice(0, 3) }, a); assert.deepEqual(abrirGuardado(a).registros, r.slice(0, 3));
  a.setItem("compas.trabajo", "{roto"); assert.equal(abrirGuardado(a), null); assert.equal(sinAbrir(a), "{roto");
});
test("formato de informe: se copia de otro estudio, sin tocar los textos, y se puede volver al anterior", async () => {
  const a = almacen(), con = (nombre, informe) => ({ ...structuredClone(ESTUDIO_EJEMPLO), nombre, informe });
  conservarEstudio(con("Verde", { aspecto: { color: "#0f766e" }, fuera: ["pasos"], textos: { resumen: "Ajeno" } }), "v", "2026-01-02", a); conservarEstudio(con("Igual", { aspecto: { color: "#0f766e" }, fuera: ["pasos"] }), "i", "2026-01-01", a); conservarEstudio(con("Sin formato", { textos: { resumen: "x" } }), "s", "2026-01-03", a);
  const abierto = con("Abierto", { aspecto: { color: "#aa0000" } }); assert.deepEqual(formatosUsados({ estudio: abierto }, abierto.informe, a), [{ nombre: "Verde", aspecto: { color: "#0f766e" }, fuera: ["pasos"] }]); assert.deepEqual(formatosUsados({ estudio: abierto }, undefined, a).map((x) => x.nombre), ["Abierto", "Verde"]);
  const w = await abrirApp({ hash: "#entregas-informes" }), elegir = () => [...w.d.querySelectorAll("label, .campo")].find((x) => /Usar el formato/.test(x.textContent)); assert.equal(elegir(), undefined);
  w.w.localStorage.setItem("compas.estudio.v", a.getItem("compas.estudio.v")); await w.pulsar("Presentación"); await w.escribir("Conclusiones", "Propia"); await w.escribir("Usar el formato de otro informe", "0"); assert.equal(w.d.querySelector("input[type=color]").value, "#0f766e");
  await w.pulsar("Volver al formato anterior"); assert.equal(w.campo("Conclusiones").value, "Propia"); assert.equal(w.d.querySelector("input[type=color]").value, "#4347b0"); assert.deepEqual(w.errores, []); w.w.close();
});
