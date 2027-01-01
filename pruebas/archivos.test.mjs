import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { strToU8 } from "fflate";
import { interpretar, leerArchivo } from "../src/datos/kobo.js";
import { escribirXlsx, leerXlsx } from "../src/datos/xlsx.js";
import { leerCsv } from "../src/datos/csv.js";
import { fichaDesdeXlsform } from "../src/datos/xlsform.js";
import { hojasDeResultados } from "../src/datos/resultados-xlsx.js";
import { revisarCopia, guardar } from "../src/datos/almacen.js";
import { comparar, procesar, rechazo, unir } from "../src/dominio/registros.js";
import { criteriosDe, validarFicha } from "../src/dominio/ficha.js";
import { criteriosBajos, porRegion, resumir } from "../src/dominio/resumen.js";
import { FICHA_EJEMPLO as F } from "../src/ejemplo/ficha.js";
globalThis.DOMParser = new JSDOM().window.DOMParser;

const leer = (f) => new Uint8Array(readFileSync(new URL(`../ejemplo/${f}`, import.meta.url)));
const HOY = "2026-12-30";
const { registros } = interpretar(F, leerArchivo("e.xlsx", leer("exportacion-ejemplo.xlsx")));
const base = procesar(F, { registros }, HOY);
const de = (codigo, r = base) => r.productores.find((p) => p.codigo === codigo);

test("el Excel y el CSV de ejemplo dan los mismos registros", () => {
  const csv = interpretar(F, leerArchivo("e.csv", leer("exportacion-ejemplo.csv"))).registros;
  assert.equal(registros.length, 50);
  assert.deepEqual(comparar(registros, csv), { nuevos: 0, cambian: 0, iguales: 50, salen: 0 });
});

test("se leen encabezados con grupo, con rótulo y respuestas escritas con su rótulo", () => {
  const [hoja] = leerXlsx(leer("exportacion-ejemplo.xlsx"));
  const cs = criteriosDe(F);
  const conGrupo = hoja.filas[0].map((h) => { const c = cs.find((x) => x.columna === h); return c ? `${c.seccion.id}/${h}` : h.startsWith("_") || h === "start" || h === "end" ? h : `identificacion/${h}`; });
  const conRotulo = hoja.filas[0].map((h) => cs.find((x) => x.columna === h)?.texto ?? h);
  const respuestas = hoja.filas.slice(1).map((f) => f.map((v, i) => cs.find((x) => x.columna === hoja.filas[0][i])?.opciones?.find((o) => o.valor === v)?.rotulo ?? v));
  for (const filas of [[conGrupo, ...hoja.filas.slice(1)], [conRotulo, ...respuestas]]) {
    const r = interpretar(F, [{ nombre: "x", filas }]);
    assert.deepEqual(r.faltan, []);
    assert.deepEqual(procesar(F, { registros: r.registros }, HOY).productores.map((p) => p.evaluacion.puntaje), base.productores.map((p) => p.evaluacion.puntaje));
  }
});

test("tipos de celda de Excel: texto, número, fecha, vacío y caracteres especiales", () => {
  const filas = [["a", "b", "c"], ["Ñandú & <b> \"x\"", 3.5, ""], ["", "", "  dos  espacios "]];
  assert.deepEqual(leerXlsx(escribirXlsx([{ nombre: "Hoja & 1", filas }])), [{ nombre: "Hoja & 1", filas: [filas[0], [filas[1][0], 3.5], ["", "", filas[2][2]]] }]);
  assert.throws(() => leerXlsx(strToU8("no es un zip")), /no es un Excel/);
});

test("CSV con comas, comillas, saltos de línea y tildes de Windows", () => {
  assert.deepEqual(leerCsv(strToU8('a,b\n"uno, dos","dice ""sí""\notra línea"\n')) [0].filas, [["a", "b"], ["uno, dos", 'dice "sí"\notra línea']]);
  assert.deepEqual(leerCsv(Uint8Array.from([0x61, 0x3b, 0x62, 0x0a, 0x53, 0xed, 0x3b, 0x31]))[0].filas[1], ["Sí", "1"]);
});

test("archivos que no sirven se rechazan con su causa", () => {
  const falla = (filas, r) => assert.throws(() => interpretar(F, [{ nombre: "x", filas }]), r);
  falla([["otra", "cosa"], ["1", "2"]], /Ninguna columna/);
  falla([], /vacío/);
  falla([["g_cuaderno", "region"]], /ningún registro/);
  assert.throws(() => leerArchivo("viejo.xls", strToU8("x")), /no es un Excel \.xls válido/);
  assert.throws(() => leerArchivo("foto.png", strToU8("x")), /\.xlsx, \.xls, \.ods, \.csv, \.sav o \.dta/);
});

test("sin _uuid ni _id, las filas reciben una huella estable y se avisa", () => {
  const filas = [["codigo_productor", "g_cuaderno"], ["PR-1", "si"], ["PR-2", "no"]];
  const a = interpretar(F, [{ nombre: "x", filas }]), b = interpretar(F, [{ nombre: "x", filas }]);
  assert.ok(a.sinIdentificador && a.faltan.length > 10);
  assert.deepEqual(a.registros.map((r) => r.uuid), b.registros.map((r) => r.uuid));
  assert.notEqual(a.registros[0].uuid, a.registros[1].uuid);
});

test("los casos preparados en los datos de ejemplo se detectan", () => {
  assert.equal(base.productores.length, 48); // 50 registros menos 2 repetidos
  assert.deepEqual(base.productores.filter((p) => p.resultado === "critico").map((p) => p.codigo).sort(), ["PR-003", "PR-005", "PR-021", "PR-033", "PR-040"]);
  assert.deepEqual(base.productores.filter((p) => p.resultado === "incompleto").map((p) => p.codigo).sort(), ["PR-009", "PR-012", "PR-016", "PR-023", "PR-027"]);
  const cuenta = {}; for (const p of base.abiertos) cuenta[p.tipo] = (cuenta[p.tipo] ?? 0) + 1;
  assert.deepEqual(cuenta, { respuesta: 7, repetido: 2, identificacion: 2, homonimo: 1 });
});

test("productor repetido: se propone el más reciente y se respeta la elección", () => {
  assert.equal(de("PR-007").fecha, "2026-11-30");
  const p = base.problemas.find((x) => x.grupo === "PR-007|agricola"), otro = p.opciones.find((o) => o.uuid !== p.propuesto).uuid;
  const r = procesar(F, { registros, decisiones: { repetidos: { [p.grupo]: otro }, homonimos: {} } }, HOY);
  assert.equal(de("PR-007", r).uuid, otro);
  assert.equal(r.abiertos.length, base.abiertos.length - 1);
  assert.equal(r.productores.length, 48);
});

test("la misma persona con dos tipos de producción no es un repetido", () => {
  assert.equal(base.productores.filter((p) => p.codigo === "PR-001").length, 2);
  assert.ok(!base.problemas.some((p) => p.grupo?.startsWith("PR-001")));
});

test("el mismo envío dos veces se cuenta una vez, y el código no distingue mayúsculas ni espacios", () => {
  const r = procesar(F, { registros: [...registros, registros[0]] }, HOY);
  assert.equal(r.productores.length, 48); assert.equal(r.copias, 1);
  const x = structuredClone(registros[1]); x.uuid = "otro"; x.valores.codigo_productor = " pr-002 ";
  assert.equal(procesar(F, { registros: [...registros, x] }, HOY).productores.length, 48);
});

test("una corrección cambia el cálculo, no el registro, y se puede retirar", () => {
  const p = de("PR-012"), c = { uuid: p.uuid, columna: "a_franja", antes: "500", valor: 5, motivo: "Un cero de más" };
  const r = procesar(F, { registros, correcciones: [c] }, HOY);
  assert.equal(de("PR-012", r).evaluacion.puntaje, p.evaluacion.maximo);
  assert.equal(registros.find((x) => x.uuid === p.uuid).valores.a_franja, 500);
  const pr = base.problemas.find((x) => x.productor === p.uuid);
  assert.match(rechazo(F, pr, 80, HOY), /entre 0 y 50/); assert.match(rechazo(F, pr, "", HOY), /Falta/); assert.equal(rechazo(F, pr, 5, HOY), "");
  const f = base.problemas.find((x) => x.campo === "fecha");
  assert.match(rechazo(F, f, "2030-01-01", HOY), /posterior/); assert.match(rechazo(F, f, "2026-02-30", HOY), /no es válida/);
});

test("segunda carga: cuenta lo nuevo, lo que cambia y lo que sale", () => {
  const n = interpretar(F, leerArchivo("e.xlsx", leer("exportacion-ejemplo-actualizada.xlsx"))).registros;
  assert.deepEqual(comparar(registros, n), { nuevos: 4, cambian: 3, iguales: 47, salen: 0 });
  assert.deepEqual(comparar(n, registros), { nuevos: 0, cambian: 3, iguales: 47, salen: 4 });
  assert.equal(unir(registros, n).length, 54);
});

test("el resumen por región suma el total", () => {
  const t = resumir(base.productores, F), r = porRegion(base.productores, F);
  assert.equal(r.reduce((s, x) => s + x.total, 0), 48);
  for (const k of Object.keys(t.cuenta)) assert.equal(r.reduce((s, x) => s + x.cuenta[k], 0), t.cuenta[k]);
  assert.equal(Object.values(t.cuenta).reduce((a, b) => a + b), t.total);
  assert.ok(criteriosBajos(base.productores).every((c, i, l) => !i || c.promedio >= l[i - 1].promedio));
});

test("el XLSForm de ejemplo se convierte en una ficha válida con los mismos criterios", () => {
  const { ficha, omitidas } = fichaDesdeXlsform(leer("formulario-ejemplo.xlsx"), F);
  assert.deepEqual(validarFicha(ficha), []);
  assert.deepEqual(omitidas, []);
  assert.deepEqual(criteriosDe(ficha).map((c) => c.columna).sort(), criteriosDe(F).map((c) => c.columna).sort());
  assert.deepEqual(ficha.campos, F.campos);
  assert.deepEqual(ficha.secciones.find((s) => s.id === "suelo").tipos, ["agricola"]);
  assert.deepEqual(criteriosDe(ficha).find((c) => c.id === "a_erosion").opciones.map((o) => o.noAplica ?? o.puntos), [100, 50, 0, true]);
  assert.throws(() => fichaDesdeXlsform(leer("exportacion-ejemplo.xlsx"), F), /no es un XLSForm/);
});

test("la tabla descargada se vuelve a leer y sus aportes suman el puntaje", () => {
  const [res, cal, rev] = leerXlsx(escribirXlsx(hojasDeResultados(base.productores, F)));
  assert.equal(res.filas.length, 49); assert.equal(rev.filas.length - 1, base.productores.reduce((s, p) => s + p.problemas.length, 0));
  const fila = res.filas.find((f) => f[0] === "PR-002"), aportes = cal.filas.filter((f) => f[0] === "PR-002").reduce((s, f) => s + (Number(f[8]) || 0), 0);
  assert.ok(Math.abs(aportes - fila[6]) <= 0.06);
});

test("una copia ajena o dañada se rechaza, y guardar sin espacio lo informa", () => {
  assert.throws(() => revisarCopia({ hola: 1 }), /no es una copia/);
  assert.throws(() => revisarCopia({ formato: 1, ficha: F }), /incompleta/);
  assert.equal(guardar({ ficha: F }, { setItem() { throw new Error("lleno"); } }), false);
});
