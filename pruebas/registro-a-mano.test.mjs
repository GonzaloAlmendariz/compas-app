// Una evaluación llenada en papel y registrada en la app.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { hojasDeResultados } from "../src/datos/resultados-xlsx.js";
import { consolidado } from "../src/dominio/consolidado.js";
import { comparar, procesar, registroAMano, revisarAMano, seccionesPara } from "../src/dominio/registros.js";
import { FICHA_EJEMPLO as F } from "../src/ejemplo/ficha.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", base = { codigo_productor: " pr-900 ", nombre_productor: "Persona Inventada", region: "cumbre", tipo_produccion: "agricola", fecha_evaluacion: "2026-12-01" };
/** Todas las respuestas del tipo, con la mejor de cada criterio. */
const llena = () => ({ ...base, ...Object.fromEntries(seccionesPara(F, "agricola").flatMap((s) => s.criterios).map((c) => [c.columna, c.clase === "numero" ? String(c.maximo) : c.opciones.reduce((a, o) => ((o.puntos ?? -1) > (a.puntos ?? -1) ? o : a)).valor])) });

test("registro a mano: la mejor respuesta en todo da 100 y no queda nada por revisar", () => {
  const r = registroAMano(F, llena(), "u1", "2026-12-31T10:00:00"), { productores: [p], abiertos } = procesar(F, { registros: [r] }, HOY);
  assert.equal(p.codigo, "PR-900"); assert.equal(Math.round(p.evaluacion.puntaje), 100); assert.equal(abiertos.length, 0); assert.equal(r.manual, true); assert.ok(consolidado(F, [p], { hoy: HOY }).limitaciones.includes("1 evaluación se registró a mano, no con el formulario.")); assert.equal(hojasDeResultados([p], F)[0].filas[1][12], "Registro a mano");
});
test("registro a mano: lo que falta, lo que no sirve y lo que ya está", () => {
  const v = (d, l = [], q) => revisarAMano(F, d, l, HOY, q); assert.equal(v({}).falta, "Falta el código"); assert.equal(v({ codigo_productor: "1" }).falta, "Falta el tipo de producción"); assert.equal(v(llena()).falta, ""); assert.deepEqual(v(llena()).avisos, {});
  assert.deepEqual(v({ ...llena(), g_reuniones: "9", fecha_evaluacion: "2027-01-05" }).avisos, { fecha_evaluacion: "La fecha es posterior a hoy", g_reuniones: "Debe estar entre 0 y 6" }); assert.equal(v(base).sin.length, seccionesPara(F, "agricola").flatMap((s) => s.criterios).length);
  const ya = [registroAMano(F, { ...llena(), fecha_evaluacion: "2025-03-01" }, "u0", "")], P = [{ id: "a", nombre: "2025", desde: "2025-01-01" }, { id: "b", nombre: "2026", desde: "2026-01-01" }];
  assert.equal(v(llena(), ya).repetida, true); assert.equal(v(llena(), ya, P).repetida, false); assert.equal(v({ ...llena(), tipo_produccion: "pecuaria" }, ya).repetida, false);
});
test("registro a mano: al cambiar el tipo no quedan respuestas del otro, y una carga no lo cuenta como faltante", () => {
  const r = registroAMano(F, { ...llena(), tipo_produccion: "pecuaria" }, "u1", ""); assert.equal(r.valores.a_abono, ""); assert.equal(r.valores.g_cuaderno, "si"); assert.ok("p_agua" in r.valores);
  assert.deepEqual(comparar([r, { uuid: "k1", valores: { a: 1 } }], [{ uuid: "k1", valores: { a: 1 } }]), { nuevos: 0, cambian: 0, iguales: 1, salen: 0 });
});
test("registro a mano en la app: reemplaza el ejemplo, se corrige, se retira y se deshace", async () => {
  const a = await abrirApp({ hash: "#archivo" }); await a.pulsar("Registrar una evaluación"); assert.match(a.texto("main"), /reemplaza los datos de ejemplo/);
  await a.escribir("Código", "X-1"); await a.escribir("Nombre", "Persona Inventada"); await a.escribir("Tipo de producción", "agricola"); await a.escribir(a.d.querySelector('select[aria-label="¿Lleva al día el cuaderno de registro?"]'), "si"); assert.match(a.texto("main"), /criterios sin respuesta pasarán a Por revisar/);
  await a.pulsar("Guardar y seguir"); let t = a.trabajo(); assert.deepEqual([t.registros.length, t.registros[0].valores.g_cuaderno, t.archivo.nombre, t.periodos.length], [1, "si", "Registro a mano", 0]);
  await a.escribir("Código", "X-2"); await a.escribir("Tipo de producción", "pecuaria"); await a.pulsar("Guardar y seguir"); assert.equal(a.trabajo().registros.length, 2);
  await a.pulsar("Corregir X-1"); await a.escribir([...a.d.querySelectorAll("form[aria-label=Evaluación] label")].find((x) => x.textContent === "Nombre").control, "Otro Nombre"); await a.pulsar("Guardar corrección"); assert.deepEqual(a.trabajo().registros.map((r) => r.valores.nombre_productor), ["Otro Nombre", ""]);
  await a.pulsar("Corregir X-2"); await a.pulsar("Quitar X-2"); assert.equal(a.d.querySelector("form[aria-label=Evaluación]"), null); assert.equal(a.trabajo().registros.length, 1); await a.pulsar("Deshacer"); assert.equal(a.trabajo().registros.length, 2); assert.deepEqual(a.errores, []); a.w.close();
});
test("250 evaluaciones: se guardan comprimidas, se abren iguales y la lista va por tandas", async () => {
  const a = await abrirApp({ hash: "#archivo" }), uno = JSON.parse(readFileSync(new URL("../src/ejemplo/registros.json", import.meta.url), "utf8"))[0], filas = Array.from({ length: 250 }, (_, i) => ({ ...uno.valores, codigo_productor: `Z-${1000 + i}`, nombre_productor: `Persona ${1000 + i}` })), K = Object.keys(filas[0]);
  await a.archivo("Archivo exportado de Kobo", "g.csv", new TextEncoder().encode([["_uuid", ...K].join(","), ...filas.map((v, i) => [`u${i}`, ...K.map((k) => v[k])].join(","))].join("\n"))); await a.pulsar(a.d.querySelector(".previa .boton--principal"));
  const guardado = a.w.localStorage.getItem("compas.trabajo"), t = JSON.parse(guardado); assert.equal(typeof t.paquete, "string"); assert.equal("registros" in t, false);
  const b = await abrirApp({ guardado }), n = () => b.d.querySelectorAll(".tabla--resultados tbody tr").length; assert.equal(b.texto(".conteo__dato b"), "250"); assert.equal(n(), 100);
  await b.pulsar("Mostrar 100 más"); assert.equal(n(), 200); await b.pulsar("Mostrar 50 más"); assert.equal(n(), 250); await b.escribir("Buscar por nombre o código", "Z-11"); assert.equal(n(), 100); assert.deepEqual(b.errores, []);
  const c = await abrirApp({ guardado, hash: "#resultados-u220" }); assert.equal(c.d.querySelectorAll(".es-actual").length, 1);
});
