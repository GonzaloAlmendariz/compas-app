// Varios Excel que miden lo mismo con columnas distintas, en un solo estudio.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { armarFuente } from "../src/datos/fuentes.js";
import { leerArchivo } from "../src/datos/kobo.js";
import { lugarEnArchivo } from "../src/datos/origen.js";
import { conColumnasPorMes, mesEn } from "../src/datos/por-mes.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { ajustado, ajusteEnTexto, factorEntre, reunirPartes, unidadEn } from "../src/dominio/medicion/ajustes.js";
import { actualizarFuente } from "../src/dominio/medicion/actualizar.js";
import { agrupar, aparte, codigosRepetidos, conColumna, conHojaCambiada, conHojaNueva, confirmar, estandarDe, sinHoja, tablaDe, unirRespuestas } from "../src/dominio/medicion/integrar.js";
import { enPantalla, ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { hojasDeBaseIntegrada } from "../src/datos/base-integrada.js";
import { leerPrevia } from "../src/modulos/medicion/previa.js";
import { abrirApp } from "./navegador.mjs";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;

const tabla = (filas) => tablaDe({ nombre: "Hoja1", filas });
// Tres zonas anotan sus cosechas. Norte en kilos, Sur en toneladas, Este con hombres y mujeres por separado y sin código
const NORTE = tabla([["Código", "Comunidad", "Sexo", "Cosecha (kg)", "Riego"], ["P-01", "Los Molles", "Hombre", 1200, "Sí"], ["P-02", "Quilla", "Mujer", 800, "No"], ["P-03", "Los Molles", "Mujer", 500, "Sí"], ["P-04", "Quilla", "Hombre", 300, "Sí"]]);
const SUR = tabla([["Cód. productor", "Género", "Localidad", "Cosecha en toneladas", "Tiene riego", "Teléfono de contacto"], ["P-11", "H", "Vista Baja", 1.5, "si", "987654321"], ["P-12", "M", "Quilla", 0.7, "no", "987654322"], ["P-13", "M", "Vista Baja", 2, "si", "987654323"], ["P-14", "H", "Vista Baja", 0.25, "si", "987654324"]]);
const nombres = (t, g) => Object.entries(g.partes).map(([k, p]) => `${k}:${t[k].cols.find((c) => c.j === p.j).columna}:${p.por}`);

test("integrar: las columnas que preguntan lo mismo se juntan, y las que solo se parecen esperan confirmación", () => {
  const t = [NORTE, SUR], g = agrupar(t);
  assert.deepEqual(g.map((x) => nombres(t, x)), [["0:Código:nombre", "1:Cód. productor:nombre"], ["0:Comunidad:nombre", "1:Localidad:parecido"], ["0:Sexo:nombre", "1:Género:parecido"], ["0:Cosecha (kg):nombre", "1:Cosecha en toneladas:parecido"], ["0:Riego:nombre", "1:Tiene riego:parecido"]]);
  const s = estandarDe(t, g); assert.deepEqual(s.fuentes[1].dudosas.length, 4); assert.deepEqual(estandarDe(t, confirmar(g)).fuentes[1].dudosas, []);
  assert.ok(!JSON.stringify(s.variables).includes("contacto")); // un teléfono no entra al estándar
  const kilos = s.variables.find((v) => v.unidad === "kg"); assert.deepEqual(s.fuentes[1].ajustes[kilos.id], { op: "factor", por: 1000, de: "t", a: "kg", propuesto: true }); assert.deepEqual(s.fuentes[0].ajustes, {});
});
test("integrar: la cifra suma kilos y toneladas en la misma unidad, y el dato que llegó no cambia", () => {
  const t = [NORTE, SUR], s = estandarDe(t, agrupar(t)), base = { nombre: "x", uno: "productor", varios: "productores", continuo: true, variables: s.variables, indicadores: [], fuentes: [], valores: {}, repetidos: {}, padron: [], equivalencias: s.equivalencias };
  const fuentes = t.map((x, k) => armarFuente(base, { hoja: x.hoja, ...s.fuentes[k], nombre: `f${k}`, archivo: "a", medicion: "registro", pregunta: "igual" })), e = { ...base, fuentes, variables: s.variables.map((v) => ({ ...v, conserva: true })) }, o = ordenar(e), kilos = s.variables.find((v) => v.unidad === "kg").id;
  // 1200 + 800 + 500 + 300 = 2800. 1.5 + 0.7 + 2 + 0.25 = 4.45 t = 4450 kg
  assert.equal(o.registros.reduce((n, r) => n + r.valores[kilos], 0), 7250); assert.equal(fuentes[1].filas[0][kilos], 1.5);
  // "H" y "M" no se deciden solas: quedan propuestas
  const p = revision(e, o).pendientes; assert.deepEqual(p.map((l) => [l.crudo, l.propuesta?.valor]).sort(), [["H", "hombre"], ["M", "mujer"]]); assert.equal(p.find((l) => l.crudo === "H").propuesta.motivo, "Otro de los archivos lo escribe así"); assert.equal(p.find((l) => l.crudo === "M").propuesta.motivo, 'La fuente también trae "H". Comprueba que "M" no sea masculino'); assert.equal(p.find((l) => l.crudo === "M").registros.length, 2); // una decisión para toda la fuente
  // Ya resuelta "M" como mujer en una fuente, la siguiente trae "F" y "M": ahí es hombre. Con solo "M" no se propone nada
  const sexo = s.variables.find((v) => v.nombre === "Sexo").id, mas = (id, l) => ({ ...fuentes[1], id, filas: fuentes[1].filas.map((f, i) => ({ ...f, [sexo]: l[i % l.length] })) }), con = { ...e, valores: { [p.find((l) => l.crudo === "M").clave]: { valor: "mujer", autor: "A", motivo: "x", fecha: "2026-01-01" } } }, propone = (l) => { const y = { ...con, fuentes: [...fuentes, mas("otra", l)] }; return revision(y, ordenar(y)).pendientes.find((x) => x.fuente.id === "otra" && x.crudo === "M").propuesta; };
  assert.equal(propone(["F", "M"]).valor, "hombre"); assert.equal(propone(["H", "M"]).valor, "mujer"); assert.equal(propone(["M"]), null);
});
test("integrar: una hoja sin código no impide las demás, y mover una columna la quita de donde estaba", () => {
  const ESTE = tabla([["Comunidad", "Hombres", "Mujeres"], ["Quilla", 3, 4], ["Quilla", 5, 6], ["Los Molles", 7, 9], ["Los Molles", 8, 2]]), t = [NORTE, ESTE], g = agrupar(t), s = estandarDe(t, g); assert.equal(s.variables[0].auto, true); assert.equal(s.variables[0].cifras, 0);
  const sexo = g.find((x) => x.partes[0]?.j === 2), otra = conColumna(g, sexo.id, 1, 1); assert.equal(otra.filter((x) => x.partes[1]?.j === 1).length, 1); assert.equal(otra.find((x) => x.id === sexo.id).partes[1].j, 1);
  const com = g.find((x) => x.partes[0]?.j === 1), sola = aparte(g, com.id, 1); assert.equal(sola.length, g.length + 1); assert.deepEqual(sola.at(-1).partes, { 1: { j: 0, por: "nombre" } });
  assert.ok(sinHoja(g, 0).every((x) => x.partes[0] && !x.partes[1])); // la segunda hoja pasa a ser la primera
});
test("integrar: las respuestas se reúnen en una lista, y M es mujer o masculino según su hoja", () => {
  assert.deepEqual(unirRespuestas([["Hombre", "Mujer"], ["H", "M"]]), { opciones: ["Mujer", "Hombre"], iguales: [{ crudo: "H", rotulo: "Hombre" }, { crudo: "M", rotulo: "Mujer" }] });
  assert.deepEqual(unirRespuestas([["Femenino", "Masculino"], ["F", "M"]]).iguales, [{ crudo: "F", rotulo: "Femenino" }, { crudo: "M", rotulo: "Masculino" }]);
  assert.deepEqual(unirRespuestas([["Hombre", "Mujer"], ["H", "M"], ["F", "M"]]).iguales.map((x) => x.crudo).sort(), ["F", "H"]); // la misma letra dice dos cosas: no se propone
  assert.deepEqual(unirRespuestas([["Riego", "Siembra", "Riego"], ["Riegos", "Siembra", "Poda"]]), { opciones: ["Siembra", "Riego", "Poda"], iguales: [{ crudo: "Riegos", rotulo: "Riego" }] });
});
test("ajustes: unidades, sumas y códigos en dos partes. Lo que falta no vale cero", () => {
  const n = { clase: "entero", noSabe: 99 }; assert.equal(ajustado({ op: "factor", por: 1000 }, n, "1,5"), 1500); assert.equal(ajustado({ op: "factor", por: 1000 }, n, 99), 99); assert.equal(ajustado({ op: "factor", por: 46 }, n, "2 sacos"), undefined); assert.equal(ajustado({ op: "factor", por: 46 }, n, "s/d"), "s/d");
  assert.equal(ajustado({ op: "suma", con: ["b"] }, n, "3 + 4"), 7); assert.equal(ajustado({ op: "suma", con: ["b"] }, n, "3 + (en blanco)"), undefined); assert.equal(ajustado({ op: "junta", con: ["b"] }, { clase: "codigo" }, "Quilla / 7"), "Quilla-7");
  assert.equal(ajusteEnTexto({ op: "suma", con: ["Mujeres"] }, "Hombres"), "suma de Hombres y Mujeres"); assert.equal(factorEntre("t", "kg"), 1000); assert.equal(factorEntre("saco", "kg"), null);
  assert.deepEqual(["Producción (t)", "Cosecha en kg", "Kilos cosechados", "Días de riego", "Tiempo (min)", "Cosecha qq", "Edad", "Nombre"].map((x) => unidadEn(x)?.unidad ?? null), ["t", "kg", "kg", null, "min", "qq", null, null]);
});
test("ajustes: un texto con dos lecturas no se convierte ni se suma, y un número del Excel sí", () => {
  const n = { clase: "entero" }, t = { op: "factor", por: 1000 }, s = { op: "suma", con: ["b"] };
  for (const x of ["1.500", "1,500", "12.345"]) { assert.equal(ajustado(t, n, x), undefined); assert.equal(ajustado(s, n, `${x} + 2`), undefined); }
  assert.equal(ajustado(t, n, 1.125), 1125); assert.equal(ajustado(t, n, "0.500"), 500); assert.equal(ajustado(t, n, "1500"), 1500000); // 1.125 t = 1125 kg
  assert.equal(ajustado(s, n, reunirPartes("suma", [1.125, 2])), 3.125); assert.equal(ajustado(s, n, reunirPartes("suma", ["1.125", 2])), undefined);
  assert.equal(enPantalla({ clase: "entero", nombre: "Cosecha" }, 1012), "1,012"); assert.equal(enPantalla({ clase: "entero", nombre: "Año de siembra" }, 2024), "2024"); assert.equal(enPantalla({ clase: "entero", nombre: "Cosecha" }, null), "");
});
test("integrar: añadir un archivo, otra hoja o cambiar la hoja de uno conserva lo ya decidido", () => {
  const ESTE = tabla([["Código", "Comunidad", "Sacos cosechados", "Cosecha extra"], ["P-21", "Quilla", 4, 1], ["P-22", "Quilla", 5, 2], ["P-23", "Los Molles", 6, 3]]), OTRA = tabla([["Código", "Comunidad", "Cosecha (t)"], ...Array.from({ length: 12 }, (_, i) => [`P-${i + 31}`, i % 2 ? "Quilla" : "Los Molles", (i % 5) + 1.5])]);
  const antes = confirmar(agrupar([NORTE, ESTE])), kg = antes.find((g) => g.partes[0]?.j === 3), sexo = antes.find((g) => g.partes[0]?.j === 2), mia = { op: "factor", por: 46, de: "sacos", a: "kg" };
  const decididos = conColumna(antes, kg.id, 1, 2).map((g) => (g.id === kg.id ? { ...g, nombre: "Producción", ajustes: { 1: mia } } : g.id === sexo.id ? { ...g, usar: false } : g));
  const comprueba = (t, g, k) => { const c = g.find((x) => x.id === kg.id), r = estandarDe(t, g).resumenes[c.id]; assert.equal(c.nombre, "Producción"); assert.deepEqual(c.ajustes[k], mia); assert.equal(r.unidad, "kg"); assert.equal(g.find((x) => x.id === sexo.id).usar, false); return r; }; // la tercera trae más filas y en toneladas: la pregunta sigue en kg
  let t = [NORTE, ESTE, OTRA], g = agrupar(t, decididos, [2]), r = comprueba(t, g, 1); assert.equal(r.ajustes[2].por, 1000); assert.equal(Object.keys(r.dudas).join(), "2"); assert.equal(new Set(g.map((x) => x.id)).size, g.length);
  t = [NORTE, OTRA, ESTE]; r = comprueba(t, conHojaNueva(t, decididos, 1), 2); assert.equal(r.ajustes[1].por, 1000);
  t = [OTRA, ESTE]; g = conHojaCambiada(t, decididos.map((x) => (x === decididos.find((y) => y.id === sexo.id) ? { ...x, nueva: true } : x)), 0); r = comprueba(t, g, 1); assert.equal(r.ajustes[0].por, 1000);
});
test("ajustes: una suma de dos columnas guarda las dos partes, y se conserva al actualizar la fuente", () => {
  const v = [{ id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", prefijo: "", cifras: 0 }, { id: "personas", clase: "entero", nombre: "Personas", minimo: 0, maximo: 100, conserva: true }], e = { variables: v, indicadores: [], fuentes: [], valores: {}, repetidos: {}, padron: [] };
  const con = (filas) => armarFuente(e, { hoja: { nombre: "h", filas: [["Cod", "Hombres", "Mujeres"], ...filas] }, columnas: { codigo: 0, personas: 1 }, ajustes: { personas: { op: "suma", con: ["Mujeres"], propuesto: true } }, nombre: "f", medicion: "registro", pregunta: "igual" }), f = con([["a", 3, 4], ["b", 5, ""], ["c", "", ""]]);
  assert.deepEqual(f.filas.map((x) => x.personas), ["3 + 4", "5 + (en blanco)", ""]); assert.deepEqual(f.ajustes, { personas: { op: "suma", con: ["Mujeres"] } });
  const o = ordenar({ ...e, fuentes: [f] }); assert.deepEqual(o.registros.map((r) => r.valores.personas), [7, null, null]); assert.equal(o.lecturas.size, 2);
  const r = actualizarFuente({ ...e, fuentes: [f] }, f, con([["a", 3, 5], ["b", 5, 1], ["c", "", ""]])); assert.equal(r.resumen.cambiadas, 2); assert.deepEqual(ordenar({ ...e, fuentes: r.fuentes }).registros.map((x) => x.valores.personas), [8, 6, null]);
});
test("meses en columnas: una fila por mes, con los que todavía no llegan fuera y los que faltan en blanco", () => {
  assert.deepEqual(["Enero", "ene-26", "Talleres Set 2026", "Marzo de 2025", "2026-04-01", "Martes", "Mayor de edad"].map((t) => { const m = mesEn(t); return m && [m.mes, m.anio, m.resto]; }), [[1, null, ""], [1, 2026, ""], [9, 2026, "Talleres"], [3, 2025, ""], [4, 2026, ""], null, null]);
  const [h] = conColumnasPorMes([{ nombre: "Avance", filas: [["Talleres por distrito, 2026"], ["Distrito", "Enero", "Febrero", "Marzo", "Abril", "Total"], ["Quilla", 2, "", 4, "", 6], ["Los Molles", 1, 3, 5, "", 9], ["Total", 3, 3, 9, "", 15]] }]);
  assert.deepEqual(h.filas.slice(1), [["Distrito", "Cantidad", "Mes"], ["Quilla", 2, "2026-01-01"], ["Quilla", "", "2026-02-01"], ["Quilla", 4, "2026-03-01"], ["Los Molles", 1, "2026-01-01"], ["Los Molles", 3, "2026-02-01"], ["Los Molles", 5, "2026-03-01"]]);
  const dos = conColumnasPorMes([{ nombre: "2026", filas: [["", "Enero", "", "Febrero", ""], ["Sede", "Talleres", "Personas", "Talleres", "Personas"], ["A", 1, 20, 2, 30], ["B", 3, 40, 4, 50]] }]); assert.deepEqual(dos[0].filas, [["Sede", "Talleres", "Personas", "Mes"], ["A", 1, 20, "2026-01-01"], ["A", 2, 30, "2026-02-01"], ["B", 3, 40, "2026-01-01"], ["B", 4, 50, "2026-02-01"]]);
  assert.equal(conColumnasPorMes([{ nombre: "h", filas: [["Sede", "Enero", "Febrero"], ["A", 1, 2], ["B", 3, 4]] }]).length, 1); // sin el año no se sabe qué mes es
  assert.equal(conColumnasPorMes([{ nombre: "h", filas: [["Código", "Solicitud", "Atención"], ["A", "2026-03-02", "2026-04-05"], ["B", "2026-03-10", "2026-05-20"]] }]).length, 1); // dos fechas de un registro no son meses
});
test("un Excel de 1997 a 2003 se lee igual que el actual, y también una página web con ese nombre", () => {
  const de = (n) => leerArchivo(n, new Uint8Array(readFileSync(new URL(`./excel/${n}`, import.meta.url)))).map((h) => ({ ...h, filas: h.filas.map((f) => { const x = [...f]; while (x.length && x.at(-1) === "") x.pop(); return x; }) }));
  const a = de("visitas.xls"); assert.deepEqual(a, de("visitas.xlsx")); assert.ok(a[0].filas.length > 100); assert.deepEqual(a[0].filas[3].slice(0, 5), ["Ribera", "H-001", "2026-03-01", 0, "No"]); assert.deepEqual(a[0].escondidas, [4]); assert.equal(a[1].oculta, true);
  const web = (t) => leerArchivo("reporte.xls", new TextEncoder().encode(t)); assert.deepEqual(web("<html><table><tr><th>Sede</th><th colspan=2>Datos</th></tr><tr><td rowspan=2>A</td><td>1</td><td>007</td></tr><tr><td>2.5</td><td>x</td></tr></table></html>")[0].filas, [["Sede", "Datos", ""], ["A", 1, "007"], ["A", 2.5, "x"]]);
  assert.deepEqual(web("a\tb\n1\t2\n")[0].filas, [["a", "b"], ["1", "2"]]);
  assert.deepEqual(web(`<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Uno"><Table><Row><Cell><Data ss:Type="String">A</Data></Cell><Cell ss:Index="3"><Data ss:Type="String">C</Data></Cell></Row><Row ss:Index="3"><Cell ss:MergeDown="1"><Data ss:Type="String">r</Data></Cell><Cell><Data ss:Type="Number">2.5</Data></Cell></Row><Row><Cell ss:Index="2"><Data ss:Type="Number">3</Data></Cell></Row></Table></Worksheet></Workbook>`), [{ nombre: "Uno", filas: [["A", "", "C"], [], ["r", 2.5], ["r", 3]] }]);
  for (const b of [[0xd0, 0xcf, 0x11, 0xe0], [0xd0, 0xcf, 0x11, 0xe0, ...Array(2000).fill(7)]]) assert.throws(() => leerArchivo("x.xls", Uint8Array.from(b)), /válido/);
});
test("cada registro recuerda su hoja y su fila en el archivo", () => {
  const [h] = leerArchivo("a.xlsx", escribirXlsx([{ nombre: "Zona", filas: [["Título"], [], ["Cod", "Litros"], ["a", 1], [], ["b", 2], ["c", 3]] }])), e = { variables: [{ id: "codigo", uso: "identificacion", clase: "codigo", prefijo: "", cifras: 0 }], indicadores: [], fuentes: [] };
  const f = armarFuente(e, { hoja: { ...h, filas: h.filas.slice(2).filter((x) => x.length) }, columnas: { codigo: 0 }, nombre: "f", medicion: "registro", pregunta: "igual" }); assert.deepEqual(f.lugar, [[0, "Zona", 4], [1, "Zona", 6]]); assert.deepEqual(lugarEnArchivo(f, 2), { hoja: "Zona", fila: 7 }); assert.equal(lugarEnArchivo({}, 0), null);
});
test("integrar: una tabla con meses en columnas entra junto a otra con una fila por mes, y cada mes es un registro", () => {
  const [h] = conColumnasPorMes([{ nombre: "2026", filas: [["Código", "Enero", "Febrero"], ["S-1", 5, 6], ["S-2", 7, ""], ["S-3", 1, 2]] }]), ancha = tablaDe(h), larga = tabla([["Código", "Mes", "Cantidad"], ["N-1", "2026-01-01", 10], ["N-2", "2026-01-01", 20], ["N-3", "2026-02-01", 30]]), t = [larga, ancha], g = agrupar(t), s = estandarDe(t, g);
  assert.equal(g.filter((x) => Object.keys(x.partes).length === 2).length, 3); assert.deepEqual(s.fuentes[1].ajustes.codigo, { op: "junta", con: ["Mes"], propuesto: true });
  const e = { variables: s.variables.map((v) => ({ ...v, conserva: true })), indicadores: [], fuentes: [], valores: {}, repetidos: {}, padron: [], continuo: true }; e.fuentes = t.map((x, k) => armarFuente(e, { hoja: x.hoja, ...s.fuentes[k], nombre: `f${k}`, medicion: "registro", pregunta: "igual" }));
  const o = ordenar(e), n = s.variables.find((v) => v.nombre === "Cantidad").id; assert.equal(o.registros.length, 9); assert.equal(o.registros.filter((r) => r.apartado).length, 0); assert.equal(o.registros.reduce((x, r) => x + (r.valores[n] ?? 0), 0), 81); // 60 + 5 + 6 + 7 + 1 + 2, y el blanco no suma
});
test("integrar: dos oficinas que numeran desde 1 se distinguen si la persona lo dice", () => {
  const t = [tabla([["N° de ficha", "Zona"], ["1", "A"], ["3", "B"], ["2", "A"], ["5", "B"]]), tabla([["Nro ficha", "Zona"], ["2", "B"], ["1", "A"], ["4", "B"], ["6", "A"]])], g = agrupar(t); assert.deepEqual(codigosRepetidos(t, g), { grupo: "g1", n: 2, ejemplos: ["1", "2"], deNumeros: true });
  const con = g.map((x) => (x.id === "g1" ? { ...x, ajustes: { 0: { op: "prefijo", texto: "NORTE" }, 1: { op: "prefijo", texto: "SUR" } } } : x)); assert.equal(codigosRepetidos(t, con).n, 0);
  const s = estandarDe(t, con), e = { variables: s.variables.map((v) => ({ ...v, conserva: true })), indicadores: [], fuentes: [], valores: {}, repetidos: {}, padron: [] }; e.fuentes = t.map((x, k) => armarFuente(e, { hoja: x.hoja, ...s.fuentes[k], nombre: `f${k}`, medicion: "registro", pregunta: "igual" }));
  assert.deepEqual(ordenar(e).registros.map((r) => r.codigo).slice(3, 6), ["NORTE-5", "SUR-2", "SUR-1"]);
});
const CSV = (l) => new TextEncoder().encode(l.map((f) => f.join(";")).join("\n"));
test("pantalla: dos archivos distintos se integran, se confirma, se crea el estudio y la base dice de dónde salió cada dato", async () => {
  const a = await abrirApp({ hash: "#estudios" }); await a.archivos("Hoja para el estándar", [["norte.csv", CSV(NORTE.hoja.filas)], ["sur.csv", CSV(SUR.hoja.filas)], ["roto.png", CSV([["x"]])]]);
  assert.match(a.texto(".integrar"), /2 tablas, 8 registros/); await a.escribir("Registro, en singular", "productor"); await a.escribir("En plural", "productores"); await a.pulsar(/^Confirmar las 4/); await a.pulsar(/^Crear 5 variables y cargar 8 registros/);
  const e = a.trabajo().estudio, o = ordenar(e), cosecha = e.variables.find((v) => v.nombre === "Cosecha"); assert.equal(o.registros.reduce((n, r) => n + r.valores[cosecha.id], 0), 7250); assert.ok(e.fuentes.every((f) => Object.values(f.preguntas).every((x) => x === "igual"))); assert.ok(!JSON.stringify(e).includes("98765"));
  const h = hojasDeBaseIntegrada(e, o, revision(e, o)), base = h[0].filas, en = (c) => base[0].indexOf(c); assert.deepEqual(h.map((x) => x.nombre), ["Base", "Columnas por fuente", "Por revisar", "Lectura"]); assert.equal(base.length, 9);
  assert.deepEqual([base[5][0], base[5][en("Cosecha")], base[5][en("Archivo")], base[5][en("Hoja")], base[5][en("Fila")]], ["P-11", 1500, "sur.csv", "Datos", 2]); assert.ok(h[1].filas.some((f) => f[2] === "Cosecha en toneladas: × 1,000, de t a kg")); assert.equal(h[2].filas.length, 5); // las cuatro "H" y "M"
  assert.deepEqual(a.errores, []); a.w.close();
});
test("fuente nueva: aprende cómo se llama cada columna en las que ya están, con su ajuste", async () => {
  const t = [NORTE, SUR], s = estandarDe(t, agrupar(t)), e = { nombre: "x", uno: "p", varios: "ps", continuo: true, variables: s.variables.map((v) => ({ ...v, conserva: true })), indicadores: [], fuentes: [], pedidos: [], valores: {}, repetidos: {}, padron: [] }; e.fuentes = [armarFuente(e, { hoja: NORTE.hoja, ...s.fuentes[0], nombre: "Norte", archivo: "n", medicion: "registro", pregunta: "igual" })]; e.fuentes.push(armarFuente(e, { hoja: SUR.hoja, ...s.fuentes[1], nombre: "Sur", archivo: "s", medicion: "registro", pregunta: "igual" }));
  const p = await leerPrevia(e, new File([CSV([SUR.hoja.filas[0], ["P-21", "H", "Vista Baja", 3, "si", ""], ["P-22", "M", "Quilla", 1, "no", ""]])], "sur junio.csv")), v = s.variables.find((x) => x.unidad === "kg").id;
  assert.equal(p.por[v].por, "fuente"); assert.equal(p.por[v].de, "Sur"); assert.deepEqual(p.ajustes[v], { op: "factor", por: 1000, de: "t", a: "kg", propuesto: true });
});
