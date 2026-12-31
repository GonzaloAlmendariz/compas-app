import assert from "node:assert/strict";
import { test } from "node:test";
import { leerCsv } from "../src/datos/csv.js";
import { conservarEstudio, listarEstudios, quitarEstudio, traerEstudio } from "../src/datos/estudios.js";
import { leerArchivo } from "../src/datos/kobo.js";
import { cambiosDesdeCopia, registrarCopia } from "../src/dominio/medicion/entregas.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";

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
  const cfb = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]); assert.throws(() => leerArchivo("a.xlsx", cfb), /contraseña/); assert.throws(() => leerArchivo("a.xls", cfb), /guárdalo como .xlsx/);
});
test("guardado: los registros van comprimidos en el navegador y vuelven iguales", async () => {
  const { abrirGuardado, guardar, sinAbrir } = await import("../src/datos/almacen.js"), { comprimirFilas, extraerFilas } = await import("../src/datos/paquete.js");
  for (let n = 1; n < 40; n++) { const f = Array.from({ length: n }, (_, i) => ({ a: `H-${i} ñandú "x" \u2028`, b: i % 3 ? i / 7 : "" })); assert.deepEqual(extraerFilas(comprimirFilas(f)), f); }
  assert.deepEqual(extraerFilas(comprimirFilas([{ a: 1 }, { b: "2" }])), [{ a: 1 }, { b: "2" }]);
  const a = almacen(), e = structuredClone(ESTUDIO_EJEMPLO), base = { ficha: {}, registros: [], correcciones: [], decisiones: {} };
  e.fuentes[0].filas = Array.from({ length: 5000 }, (_, i) => ({ h_codigo: `H-${i}`, h_tratamiento: "Hierve", h_region: "Ribera", h_integrantes: i % 9 }));
  const plano = JSON.stringify(e).length; guardar({ ...base, estudio: e }, a); assert.ok(a.getItem("compas.trabajo").length * 8 < plano); assert.deepEqual(abrirGuardado(a).estudio, e);
  conservarEstudio(e, "g", "2026-12-31", a); assert.deepEqual(traerEstudio("g", a), e);
  a.setItem("compas.trabajo", "{roto"); assert.equal(abrirGuardado(a), null); assert.equal(sinAbrir(a), "{roto");
});
