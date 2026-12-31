// Un estándar propuesto desde una hoja que ya existe.
import assert from "node:assert/strict";
import { test } from "node:test";
import { conListas, faltaEnColumnas, indicadoresDesde, listasDesde, tiemposDesde, opcionesDe, proponerColumnas, variablesDesde } from "../src/dominio/medicion/desde-hoja.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { impiden, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { abrirApp } from "./navegador.mjs";

const HOJA = { filas: [["N°", "Código", "Nombre del director", "Celular", "Región", "¿Tiene agua?", "Materiales", "Alumnos", "Estado", "Observaciones"],
  ...["Ana Inga", "Luis Rojas", "Elsa Flores", "Juan Ríos", "Rosa Quispe", "Raúl Soto", "Inés Luna", "Hugo Vera"].map((n, i) => [i + 1, `E-${i + 1}`, n, `98765432${i}`, i % 2 ? "Río Seco" : "VALLE ALTO", ["si", "Sí", "NO", "Sí"][i % 4], i % 2 ? "Venda; Gasa" : "Gasa", 20 + i * 11, i % 2 ? "Bueno" : "Malo", `El camino a la escuela número ${i} estaba cerrado`])] };
const de = (cols, c) => cols.find((x) => x.columna === c);

test("desde una hoja: reconoce el identificador, las clases y lo que no conviene cargar", () => {
  const c = proponerColumnas(HOJA); assert.deepEqual(c.filter((x) => x.usar).map((x) => [x.columna, x.clase]), [["Código", "codigo"], ["Región", "opciones"], ["¿Tiene agua?", "opciones"], ["Materiales", "multiple"], ["Alumnos", "entero"], ["Estado", "opciones"]]);
  assert.equal(de(c, "N°").aviso, "Número de fila"); assert.equal(de(c, "Celular").aviso, "Posible dato personal"); assert.equal(de(c, "Nombre del director").aviso, "Posible dato personal"); assert.equal(de(c, "Observaciones").aviso, "Texto libre");
  assert.deepEqual(de(c, "¿Tiene agua?").opciones, ["Sí", "NO"]); assert.deepEqual(de(c, "Materiales").opciones, ["Gasa", "Venda"]); assert.equal(faltaEnColumnas(c), "");
  assert.match(faltaEnColumnas(c.map((x) => ({ ...x, usar: x.usar && x.clase !== "codigo" }))), /identifica/);
});
test("desde una hoja: las variables cumplen las reglas del estándar", () => {
  const { variables, columnas } = variablesDesde(proponerColumnas(HOJA)), v = (id) => variables.find((x) => x.id === id);
  assert.equal(variables[0].uso, "identificacion"); assert.deepEqual([variables[0].prefijo, variables[0].cifras], ["E", 1]); assert.equal(v("alumnos").maximo, 100); assert.equal(columnas.v_estado, 8); // "estado" es una columna propia de la base
  const e = { uno: "escuela", varios: "escuelas", variables, fuentes: [], padron: [], secciones: [], fijada: null, indicadores: [{ id: "i", nombre: "Agua", origen: "", meta: null, tipo: "porcentaje", une: "todas", cond: [{ id: "c", v: "tiene_agua", vals: ["si"] }], base: [], num: null, den: null }] };
  assert.deepEqual(validarEstandar(e), []); assert.deepEqual(impiden(e), []);
});
test("desde una hoja: un número con decimales lo admite y su tope es holgado", () => {
  const { variables } = variablesDesde(proponerColumnas({ filas: [["Código", "Hectáreas"], ["A1", 1.5], ["A2", 0.25], ["A3", "12,4"], ["A4", 3]] })); assert.deepEqual([variables[1].decimales, variables[1].minimo, variables[1].maximo], [true, 0, 20]);
});
test("desde una hoja: junta solo las escrituras que difieren en mayúsculas, tildes o espacios", () => { assert.deepEqual(opcionesDe(["Hierve", "HIERVE", "Hierve", "hervida"]).map((x) => [x.rotulo, x.n]), [["Hierve", 3], ["Hervida", 1]]); });
test("desde una hoja: propone el porcentaje de Sí y el promedio de cada número, no el de un año", () => {
  const { variables } = variablesDesde(proponerColumnas({ filas: HOJA.filas.map((f, i) => [...f, i ? 1990 + i * 3 : "Año de creación"]) }));
  const l = indicadoresDesde(variables, "escuelas"); assert.deepEqual(l.map((i) => i.nombre), ['Escuelas con "Sí" en Tiene agua', "Promedio de Alumnos"]);
  assert.equal(new Set([...l, ...variables].map((x) => x.id)).size, l.length + variables.length); assert.deepEqual(l.map((i) => i.tipo), ["porcentaje", "promedio"]);
});
test("desde una hoja: del archivo a la primera cifra", async () => {
  const a = await abrirApp({ hash: "#inicio" }); await a.pulsar("Crear desde una hoja"); assert.match(a.texto("main"), /Estándar desde una hoja/);
  await a.archivo("Hoja para el estándar", "escuelas.csv", new TextEncoder().encode(HOJA.filas.map((f) => f.map((x) => `"${x}"`).join(",")).join("\n")));
  await a.escribir("Registro, en singular", "escuela"); await a.escribir("En plural", "escuelas"); const caja = [...a.w.document.querySelectorAll("fieldset label")].find((x) => /Promedio de Alumnos/.test(x.textContent)); await a.pulsar(caja.querySelector("input")); await a.pulsar("Crear 6 variables y cargar 8 registros"); const e = a.trabajo().estudio; assert.equal(e.fuentes[0].filas.length, 8); assert.equal(e.variables.length, 6); const o = ordenar(e); // 6 de 8 dicen que sí y (20 + 97) / 2 = 58.5
  assert.deepEqual(e.indicadores.map((i) => calcular({ ...e, indicador: i }, o, "registro").cifra), [75, 58.5]); assert.ok(!JSON.stringify(e).includes("Quispe"));
  assert.match(a.texto("h1"), /Indicadores/); a.w.close();
});
test("desde una hoja: nombres cortos sin perder la pregunta, y una barra que no es un grupo", () => {
  const col = (cab, valores, otras = []) => proponerColumnas({ filas: [["Codigo", cab, ...otras], ...valores.map((x, i) => [`E-${i + 1}`, x, ...otras.map(() => (i % 2 ? "A" : "B"))])] })[1], sn = ["SI", "NO", "SI", "NO"];
  for (const [cab, nombre, pregunta = cab, otras] of [["PROVINCIA / DISTRITO", "Provincia / distrito"], ["¿Tiene agua? SI/NO", "Tiene agua"], ["P3. ¿LA ESCUELA CUENTA CON BIBLIOTECA (marcar una)?", "La escuela cuenta con biblioteca"], ["2.1) Tipo de gestión", "Tipo de gestión"], ["Personas (total)", "Personas (total)"], ["2025", "2025"],
    ["datos/region", "Region", "region"], ["Datos generales/Zona", "Zona", "Zona", ["Datos generales/Sede"]], ["Zona/Sede", "Zona/Sede"]]) { const c = col(cab, sn, otras); assert.deepEqual([c.nombre, c.pregunta], [nombre, pregunta], cab); }
});
test("desde una hoja: cantidades con unidad, tramos en orden y nombres que no gritan", () => {
  const de = (valores) => proponerColumnas({ filas: [["Codigo", "Dato"], ...valores.map((x, i) => [`E-${i + 1}`, x])] })[1];
  const h = de(["1", "2", "2.5", "3", "10", "14 h"]); assert.deepEqual([h.clase, h.maximo, h.decimales], ["entero", 14, true]); assert.notEqual(de(["1A", "2B", "1A", "2B", "3", "3"]).clase, "entero"); // un grado no es una cantidad
  assert.deepEqual(de(["De 10 a 20", "De 5 a 9", "De 10 a 20", "De 21 a más", "De 10 a 20", "De 5 a 9"]).opciones, ["De 5 a 9", "De 10 a 20", "De 21 a más"]);
  assert.deepEqual(de(["ALTO VERDE", "Alto Verde", "ALTO VERDE", "Bajo", "Bajo", "Bajo"]).opciones, ["Alto Verde", "Bajo"]);
});

const lugares = (filas) => { const h = { filas: [["Código", "Región", "Provincia", "Distrito", "Tiene agua"], ...filas.map((f, i) => [`E-${i + 1}`, ...f, i % 2 ? "Sí" : "No"])] }, { variables, columnas } = variablesDesde(proponerColumnas(h)); return { variables, listas: listasDesde(variables, columnas, h.filas.slice(1)) }; };
test("desde una hoja: un lugar depende del nivel más cercano que lo contiene, y lo que no coincide se cuenta", () => {
  const base = [["Norte", "Alta", "Loma"], ["Norte", "Alta", "Risco"], ["Norte", "Baja", "Playa"], ["Sur", "Central", "Cerro"], ["Sur", "Central", "Puente"]], dos = [...base, ...base, ...base];
  const { variables, listas } = lugares(dos);
  assert.deepEqual(listas.map((l) => [l.id, l.segun, l.fuera]), [["provincia", "region", 0], ["distrito", "provincia", 0]]);
  assert.deepEqual(listas[1].de, { loma: "alta", risco: "alta", playa: "baja", cerro: "central", puente: "central" });
  assert.equal(conListas(variables, listas).find((v) => v.id === "distrito").opciones.find((o) => o.valor === "playa").de, "baja");
  // Una fila de 16 pone Loma en la provincia Baja: 1 no coincide, dentro del 10 %
  assert.deepEqual(lugares([...dos, ["Norte", "Baja", "Loma"]]).listas.map((l) => [l.id, l.segun, l.fuera]), [["provincia", "region", 0], ["distrito", "provincia", 1]]);
  // Con cinco filas, cada distrito aparece una sola vez y no hay de dónde saber que depende
  assert.deepEqual(lugares(base).listas.map((l) => l.id), ["provincia"]);
});

test("el estudio no toma el nombre de la primera medición", async () => {
  const { nombreDeEstudio: n } = await import("../src/datos/fuentes.js");
  for (const [a, x] of [["escuelas_linea_base.xlsx", "Escuelas"], ["Línea base hogares 2026.csv", "Hogares 2026"], ["linea base.xlsx", "Linea base"], ["hogares seguimiento 2.xlsx", "Hogares"], ["baseline.csv", "Baseline"], ["Encierre.csv", "Encierre"]]) assert.equal(n(a), x, a);
});
const PLAZOS = [["Código", "Fecha de solicitud", "Fecha de atención", "Fecha de nacimiento", "Zona"], ["A-1", "2026-03-02", "05/03/2026", "1990-05-01", "Norte"], ["A-2", "10/03/2026", "2026-03-20", "2001-12-31", "Sur"], ["A-3", "2026-04-01", "S/D", "1984-02-29", "Norte"], ["A-4", "2026-04-02", "2026-04-02", "1970-01-15", "Sur"]];
test("desde una hoja: fechas, y el tiempo entre las que se siguen", () => {
  const cols = proponerColumnas({ filas: PLAZOS }); assert.deepEqual(cols.map((c) => [c.clase, c.usar]), [["codigo", true], ["fecha", true], ["fecha", true], ["fecha", true], ["opciones", true]]);
  const { variables, columnas } = variablesDesde(cols), t = tiemposDesde(variables, columnas, PLAZOS.slice(1)); assert.deepEqual([variables[1].minimo, variables[1].maximo], [46023, 46387]); // todo 2026
  assert.deepEqual(t.map(({ variable: v, fuera }) => [v.op, v.a, v.b, v.nombre, fuera]), [["anos", "fecha_de_nacimiento", "fecha_de_solicitud", "Edad en la fecha de solicitud", 0], ["dias", "fecha_de_solicitud", "fecha_de_atencion", "Días de solicitud a atención", 0]]);
  assert.equal(proponerColumnas({ filas: PLAZOS.map((f) => [f[0], f[1], f[4]]) })[1].usar, false); // una fecha sola no da ninguna cuenta
});
test("desde una hoja: del archivo con fechas al promedio de días", async () => {
  const a = await abrirApp({ hash: "#inicio" }); await a.pulsar("Crear desde una hoja"); await a.archivo("Hoja para el estándar", "plazos.csv", new TextEncoder().encode(PLAZOS.map((f) => f.join(",")).join("\n")));
  await a.escribir("Registro, en singular", "caso"); await a.escribir("En plural", "casos"); const caja = (t) => [...a.w.document.querySelectorAll("fieldset label")].find((x) => x.textContent.startsWith(t)).querySelector("input"); await a.pulsar(caja("Edad en")); await a.pulsar(/^Crear 6 variables/);
  const e = a.trabajo().estudio, o = ordenar(e); assert.deepEqual(validarEstandar(e), []); assert.deepEqual(e.indicadores.map((i) => [i.nombre, calcular({ ...e, indicador: i }, o, "registro").cifra]), [["Promedio de Días de solicitud a atención", 13 / 3]]); // (3 + 10 + 0) ÷ 3
  assert.deepEqual(a.errores, []); a.w.close();
});
