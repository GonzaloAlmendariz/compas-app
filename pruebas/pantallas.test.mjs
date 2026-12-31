// Recorre la app construida como lo haría una persona. Requiere: npm run construir
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { abrirApp } from "./navegador.mjs";
import { RECORRIDOS } from "../src/textos/recorridos.js";

const leer = (f) => readFileSync(new URL(`../ejemplo/${f}`, import.meta.url));
const reg = JSON.parse(readFileSync(new URL("../src/ejemplo/registros.json", import.meta.url)));
const uuid = (c) => reg.find((r) => r.valores.codigo_productor === c).uuid;
const sin = (a) => assert.deepEqual(a.errores, []);

test("cada pantalla abre con un título, sin errores y con nombre en todos sus controles", async () => {
  for (const h of ["", "#revision", "#regiones", "#ficha", "#archivo", `#reporte-${uuid("PR-003")}`, "#no-existe", "#reporte-nadie"]) {
    const a = await abrirApp({ hash: h });
    sin(a);
    assert.equal(a.d.querySelectorAll("h1").length, 1, h);
    for (const c of a.d.querySelectorAll("button, input:not([hidden]), select, textarea")) assert.ok(c.textContent.trim() || c.getAttribute("aria-label") || c.labels?.length, `${h}: ${c.outerHTML.slice(0, 120)}`);
    a.w.close();
  }
});

test("filtrar, buscar sin tildes, abrir el cálculo y volver", async () => {
  const a = await abrirApp();
  await a.escribir(a.d.querySelector("#buscar-productor"), "pr-003");
  assert.equal(a.d.querySelectorAll("tbody .fila").length, 1);
  await a.pulsar(a.d.querySelector("tbody .fila__nombre"));
  assert.match(a.texto(".panel"), /23\.9 de 100.*Criterio crítico incumplido.*plaguicidas/);
  assert.equal(a.w.location.hash, `#resultados-${uuid("PR-003")}`);
  a.d.dispatchEvent(new a.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await a.espera();
  assert.equal(a.d.querySelector(".panel"), null);
  await a.escribir(a.d.querySelector("#buscar-productor"), "zzz");
  assert.match(a.texto(".vacio"), /Ninguna evaluación cumple/);
  await a.pulsar("Quitar filtros");
  assert.equal(a.d.querySelectorAll("tbody .fila").length, 48);
  await a.pulsar(/5Incompleto/);
  assert.equal(a.d.querySelectorAll("tbody .fila").length, 5);
  sin(a); a.w.close();
});

test("corregir un dato: rechaza lo que no sirve, guarda, avanza al siguiente y se deshace", async () => {
  const a = await abrirApp({ hash: `#revision-${uuid("PR-012")}` });
  await a.escribir("Valor corregido", "80"); await a.escribir("Motivo", "Prueba");
  await a.pulsar("Guardar corrección");
  assert.match(a.texto(".panel"), /Debe estar entre 0 y 50/);
  await a.escribir("Valor corregido", "2,5"); await a.pulsar("Guardar corrección");
  assert.equal(a.trabajo().correcciones.length, 1);
  assert.equal(a.trabajo().correcciones[0].valor, 2.5);
  assert.match(a.texto(".panel"), /3 de 11/); // pasó al siguiente
  await a.pulsar("Deshacer");
  assert.equal(a.trabajo().correcciones.length, 0);
  sin(a); a.w.close();
});

test("resolver un repetido y un posible repetido con otro código", async () => {
  const a = await abrirApp({ hash: `#revision-${uuid("PR-007")}` });
  const radios = a.d.querySelectorAll(".panel input[type=radio]");
  radios[1].click(); await a.espera(); await a.pulsar("Usar este registro");
  assert.equal(Object.keys(a.trabajo().decisiones.repetidos).length, 1);
  await a.pulsar(/El mismo nombre aparece/);
  assert.equal(a.boton("Guardar decisión").disabled, true);
  a.d.querySelectorAll(".panel input[type=radio]")[1].click(); await a.espera(); await a.pulsar("Guardar decisión");
  assert.equal(a.trabajo().correcciones[0].valor, "PR-014");
  sin(a); a.w.close();
});

test("cambiar la ficha: errores, efecto antes de aplicar, aplicar, deshacer", async () => {
  const a = await abrirApp({ hash: "#ficha" });
  const peso = () => a.d.querySelectorAll(".parte .numero input")[0], nivel = () => a.d.querySelectorAll(".nivel .numero input")[0];
  await a.escribir(peso(), "30");
  assert.match(a.texto(".aplicar"), /1 error impide.*suman 110 %/); assert.equal(a.boton("Aplicar").disabled, true);
  await a.escribir(peso(), ""); assert.match(a.texto(".aplicar"), /no es un número/);
  await a.escribir(peso(), "20"); assert.equal(a.texto(".aplicar"), ""); // sin cambios no hay nada que aplicar y la barra se retira
  await a.escribir(nivel(), "85");
  assert.match(a.texto(".aplicar"), /evaluaciones cambian de resultado/);
  assert.equal(a.trabajo().ficha.niveles[0].desde, 75); // el borrador no toca los resultados
  await a.pulsar("Ver cuáles"); assert.match(a.texto(".aplicar__cambios"), /pasa de "Alcanza el mínimo" a "Requiere mejoras"/); assert.doesNotMatch(a.texto(".aplicar__cambios"), /de ([\d.]+) a \1/);
  await a.pulsar("Aplicar");
  assert.equal(a.trabajo().ficha.niveles[0].desde, 85); assert.equal(a.trabajo().ficha.version, 2);
  await a.pulsar("Deshacer"); assert.equal(a.trabajo().ficha.version, 1);
  sin(a); a.w.close();
});

test("añadir un criterio y editar sus puntos sin escribir código", async () => {
  const a = await abrirApp({ hash: "#ficha" });
  await a.pulsar("Añadir criterio");
  assert.match(a.texto(".panel"), /Hay un criterio sin texto/);
  const panel = a.d.querySelector(".panel");
  await a.escribir("Pregunta", "¿Tiene cerco vivo?", panel); await a.escribir("Columna en el archivo de Kobo", "g_cerco", panel);
  await a.escribir("Puntos, fila 2", "25", panel); await a.pulsar('Añadir "No aplica"');
  assert.match(a.texto(".aplicar"), /no tienen la columna g_cerco/);
  const c = a.trabajo().borrador.secciones[0].criterios.at(-1);
  assert.deepEqual(c.opciones.map((o) => o.noAplica ?? o.puntos), [100, 25, true]);
  sin(a); a.w.close();
});

test("abrir un XLSForm como ficha y descartarlo", async () => {
  const a = await abrirApp({ hash: "#ficha" });
  await a.archivo("Archivo de ficha", "formulario.xlsx", leer("formulario-ejemplo.xlsx"));
  assert.match(a.texto(".emergente"), /Ficha armada desde el formulario/);
  assert.equal(a.boton("Aplicar").disabled, false);
  await a.pulsar("Descartar"); assert.equal(a.trabajo().borrador, null); await a.pulsar("Cerrar el aviso");
  await a.archivo("Archivo de ficha", "mala.json", Buffer.from("{}")); assert.match(a.texto(".emergente"), /no tiene la forma de una ficha/);
  sin(a); a.w.close();
});

test("cargar una exportación: vista previa, carga y archivo que no sirve", async () => {
  const a = await abrirApp({ hash: "#archivo" });
  await a.archivo("Archivo exportado de Kobo", "otro.csv", Buffer.from("x;y\n1;2"));
  assert.match(a.texto("[role=alert]"), /Ninguna columna.*no cambiaron/);
  await a.archivo("Archivo exportado de Kobo", "nueva.xlsx", leer("exportacion-ejemplo-actualizada.xlsx"));
  assert.match(a.texto(".cambios-registros"), /4 nuevos3 con datos distintos47 iguales41 dejan de estar/);
  assert.equal(a.trabajo()?.registros?.length ?? 91, 91); // todavía no se cargó
  await a.pulsar(/^Cargar 54/);
  assert.equal(a.trabajo().registros.length, 54); assert.match(a.texto(".conteo"), /^52/);
  assert.equal(a.d.querySelector(".ejemplo"), null);
  sin(a); a.w.close();
});

test("el trabajo se recupera al volver a abrir, y sin almacén se avisa", async () => {
  const a = await abrirApp({ hash: `#revision-${uuid("PR-012")}` });
  await a.escribir("Valor corregido", "5"); await a.escribir("Motivo", "Cero de más"); await a.pulsar("Guardar corrección");
  const b = await abrirApp({ guardado: a.w.localStorage.getItem("compas.trabajo") });
  assert.equal(b.trabajo().correcciones.length, 1); sin(b);
  const c = await abrirApp({ sinAlmacen: true, hash: "#ficha" });
  await c.escribir(c.d.querySelectorAll(".nivel .numero input")[0], "80");
  assert.match(c.texto(".guardado"), /Sin guardar/); sin(c);
  const d = await abrirApp({ guardado: "{dañado" }); assert.match(d.texto(".conteo"), /^48/); sin(d);
  for (const x of [a, b, c, d]) x.w.close();
});

test("reporte: contiene el cálculo, no afirma certificación y escapa lo que viene de los datos", async () => {
  const t = { formato: 1, ficha: null, borrador: null, registros: structuredClone(reg), correcciones: [], decisiones: { repetidos: {}, homonimos: {} }, archivo: { nombre: "x", cargado: "2026-12-30", ejemplo: false } };
  const { FICHA_EJEMPLO } = await import("../src/ejemplo/ficha.js"); t.ficha = FICHA_EJEMPLO;
  t.registros[2].valores.nombre_productor = '<img src=x onerror="alert(1)"> & Cía';
  const a = await abrirApp({ guardado: JSON.stringify(t), hash: `#reporte-${uuid("PR-003")}` });
  assert.equal(a.d.querySelector(".hoja img"), null);
  const x = a.texto(".hoja");
  assert.match(x, /<img src=x onerror="alert\(1\)"> & Cía/); assert.match(x, /No equivale a una certificación/); assert.match(x, /23\.9 de 100/); assert.doesNotMatch(x, /undefined|NaN|null/);
  await a.pulsar("Descargar");
  assert.equal(a.descargas.at(-1).nombre, "reporte-pr-003.html");
  sin(a); a.w.close();
});

test("descargar la tabla y los reportes de la lista filtrada", async () => {
  const a = await abrirApp();
  await a.pulsar(/5Incompleto/); await a.pulsar("Descargar resultados"); assert.match(a.texto("dialog"), /las 5 evaluaciones que quedan/);
  await a.pulsar("Descargar reportes"); await a.pulsar("Descargar tabla");
  assert.deepEqual(a.descargas.map((d) => d.nombre.replace(/\d{4}-\d\d-\d\d/, "F")), ["reportes-F.html", "resultados-F.xlsx"]);
  sin(a); a.w.close();
});

test("los recorridos encuentran todos sus pasos", async () => {
  for (const [r, h] of [["resultados", `#resultados-${uuid("PR-002")}`], ["ficha", "#ficha"], ["informes", "#entregas-informes"], ["informesFicha", "#informes"], ["formulario", "#estandar-formulario"]]) {
    const a = await abrirApp({ hash: h });
    if (r === "ficha") await a.escribir(a.d.querySelectorAll(".nivel .numero input")[0], "85"); // "Cambios por aplicar" solo está si hay alguno
    for (const p of RECORRIDOS[r]) assert.ok(a.d.querySelector(`[data-ayuda="${p.en}"]`), `${r}: ${p.en}`);
    a.w.Element.prototype.getClientRects = () => [1];
    await a.pulsar("Ver cómo funciona"); assert.match(a.texto(".recorrido"), new RegExp(`Paso 1 de ${RECORRIDOS[r].length}`));
    for (let i = 1; i < RECORRIDOS[r].length; i++) await a.pulsar("Siguiente");
    await a.pulsar("Terminar"); assert.equal(a.d.querySelector(".recorrido"), null);
    sin(a); a.w.close();
  }
});

test("borrar registros pide confirmación con la cantidad y se puede deshacer", async () => {
  const a = await abrirApp({ hash: "#archivo" });
  await a.pulsar("Borrar registros"); assert.match(a.texto("dialog"), /91 registros y 0 correcciones/);
  await a.pulsar("Borrar 91 registros"); assert.equal(a.trabajo().registros.length, 0);
  for (const v of ["Resultados", "Regiones"]) { await a.pulsar(v); assert.match(a.texto(".vacio"), /Todavía no hay registros/); }
  await a.pulsar("Deshacer"); assert.equal(a.trabajo().registros.length, 91);
  sin(a); a.w.close();
});

test("vocabulario: sin términos vetados en pantalla", async () => {
  for (const h of ["", "#revision", "#regiones", "#ficha", "#archivo", `#reporte-${uuid("PR-002")}`]) {
    const a = await abrirApp({ hash: h });
    assert.doesNotMatch(a.texto("#raiz"), /certificad[oa]s?\b|aprobad[oa]|undefined|[·—–]/i, h);
    assert.doesNotMatch(a.texto("#raiz"), /NaN|null/, h);
    a.w.close();
  }
});
