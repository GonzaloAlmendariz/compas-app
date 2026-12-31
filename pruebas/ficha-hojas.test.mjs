// La ficha en Excel: el formulario para Kobo que resulta de ella y la tabla de criterios que se vuelve a abrir.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { cuestionarioDeFicha, fichasParaLlenar, fichaDesdeTabla, formularioDeFicha, hojasDeLaFicha, leerRespuestas } from "../src/datos/ficha-hojas.js";
import { escribirCuestionario } from "../src/datos/cuestionario-docx.js";
import { interpretar } from "../src/datos/kobo.js";
import { fichaDesdeXlsform } from "../src/datos/xlsform.js";
import { escribirXlsx, leerXlsx } from "../src/datos/xlsx.js";
import { strFromU8, unzipSync } from "fflate";
import { escribirConsolidado } from "../src/datos/consolidado-docx.js";
import { escribirLecturaFicha } from "../src/datos/lectura-ficha-html.js";
import { hojasDeResultados } from "../src/datos/resultados-xlsx.js";
import { consolidado } from "../src/dominio/consolidado.js";
import { criteriosDe, validarFicha } from "../src/dominio/ficha.js";
import { procesar } from "../src/dominio/registros.js";
import { FICHA_EJEMPLO as F } from "../src/ejemplo/ficha.js";
import { abrirApp } from "./navegador.mjs";

globalThis.DOMParser = new JSDOM("").window.DOMParser;
const HOY = "2026-12-31", ida = (hojas) => leerXlsx(escribirXlsx(hojas));

test("formulario de la ficha: vuelve a dar los mismos criterios, opciones y tipos", () => {
  const { ficha, omitidas } = fichaDesdeXlsform(escribirXlsx(formularioDeFicha(F, HOY)), F); assert.deepEqual(omitidas, []); assert.deepEqual(validarFicha(ficha), []); assert.deepEqual(ficha.campos, F.campos); assert.deepEqual(ficha.catalogos, F.catalogos);
  const de = (f) => criteriosDe(f).map((c) => [c.columna, c.texto, c.clase, c.minimo, c.maximo, c.opciones?.map((o) => [o.valor, o.rotulo]), c.seccion.tipos]); assert.deepEqual(de(ficha), de(F));
});
test("formulario de la ficha: obligatorio, condición por tipo, límites y listas compartidas", () => {
  const f = structuredClone(F); f.secciones.find((s) => s.id === "suelo").tipos = ["agricola", "pecuaria"]; f.secciones[0].criterios[0].columna = "Cuaderno al día"; f.campos.evaluador = "";
  const [s, c, a] = formularioDeFicha(f, HOY).map((h) => h.filas), fila = (n) => s.find((x) => x[1] === n);
  assert.equal(fila("suelo")[5], "${tipo_produccion} = 'agricola' or ${tipo_produccion} = 'pecuaria'"); assert.deepEqual(fila("g_reuniones").slice(0, 8), ["integer", "g_reuniones", "¿A cuántas de las 6 reuniones del año asistió?", "Compara con la lista de asistencia. En reuniones", "yes", "", ". >= 0 and . <= 6", "Debe estar entre 0 y 6"]); assert.equal(fila("a_franja")[0], "decimal"); // metros
  assert.ok(fila("cuaderno_al_dia")); assert.equal(fila("evaluador"), undefined); assert.equal(new Set(c.slice(1).map((x) => x[0])).size, 5); // región, tipo, sí o no, grado, y grado con "No aplica"
  assert.deepEqual(a[1], ["Ficha de ejemplo", "ficha_de_ejemplo", "1-20261231"]);
  const uno = structuredClone(F); uno.catalogos.tipo = uno.catalogos.tipo.slice(0, 1); uno.secciones = uno.secciones.filter((x) => !x.tipos.length || x.tipos[0] === "agricola"); const t = formularioDeFicha(uno, HOY)[0].filas; assert.deepEqual(t.find((x) => x[1] === "tipo_produccion").slice(0, 9), ["calculate", "tipo_produccion", "", "", "", "", "", "", "'agricola'"]); assert.equal(t.find((x) => x[1] === "suelo")[5], "");
  const r = interpretar(f, [{ nombre: "x", filas: [["codigo_productor", "cuaderno_al_dia"], ["P-1", "si"]] }]); assert.equal(r.registros[0].valores["Cuaderno al día"], "si"); // la exportación trae el nombre del formulario
});
test("ficha en Excel: se descarga, se abre y es la misma", () => {
  const { ficha, avisos } = fichaDesdeTabla(ida(hojasDeLaFicha(F)), F); assert.deepEqual(avisos, []); for (const k of ["nombre", "nombres", "campos", "catalogos", "partes", "secciones", "niveles"]) assert.deepEqual(ficha[k], F[k], k);
});
test("ficha escrita a mano: celdas combinadas, pesos en porcentaje de Excel y puntos propuestos", () => {
  const { ficha: f, avisos } = fichaDesdeTabla([{ nombre: "Hoja1", filas: [["Ficha de escuelas"], [], ["Dimensión", "Peso de la dimensión", "Requisito", "Crítico", "Escala"], ["Local", 0.6, "Tiene agua todo el día", "x", "Sí (100), No (0)"], ["", "", "Tiene baños separados", "", "Siempre / A veces / Nunca"], ["Gestión", 0.4, "Alumnos por aula", "", "De 0 a 60 alumnos; Desde 0 = 100; Desde 31 = 0"], ["Total", 1]] }], null, "escuelas 2026");
  assert.deepEqual(validarFicha(f), []); assert.equal(f.nombre, "escuelas 2026"); assert.deepEqual(f.secciones.map((s) => [s.nombre, s.peso, s.criterios.length]), [["Local", 60, 2], ["Gestión", 40, 1]]); assert.deepEqual(avisos, ["Tiene baños separados"]);
  const [agua, banos, alumnos] = criteriosDe(f); assert.deepEqual([agua.critico, agua.opciones.map((o) => [o.valor, o.puntos, o.falla])], [true, [["si", 100, undefined], ["no", 0, true]]]); assert.deepEqual(banos.opciones.map((o) => o.puntos), [100, 50, 0]); assert.deepEqual([alumnos.minimo, alumnos.maximo, alumnos.unidad, alumnos.tramos], [0, 60, "alumnos", [{ desde: 0, puntos: 100 }, { desde: 31, puntos: 0 }]]);
  // Agua sí (100) y baños a veces (50) dan 75 en Local. 35 alumnos da 0 en Gestión. 75 × 60 % + 0 × 40 % = 45
  const v = { codigo: "E-1", nombre: "Escuela 1", region: "Norte", tipo: "unico", fecha: "2026-10-05", tiene_agua_todo_el_dia: "si", tiene_banos_separados: "a_veces", alumnos_por_aula: 35 }; assert.equal(procesar(f, { registros: [{ uuid: "1", valores: v }] }, HOY).productores[0].evaluacion.puntaje, 45);
  assert.equal(fichaDesdeTabla([{ nombre: "x", filas: [["a", "b"], [1, 2]] }]), null);
});
test("respuestas de un criterio: con punto y coma, con valor propio y con no aplica", () => {
  assert.deepEqual(leerRespuestas("Sí = 100; En parte [parcial] = 50; No = 0, incumple; No corresponde = no aplica").opciones, [{ valor: "si", rotulo: "Sí", puntos: 100 }, { valor: "parcial", rotulo: "En parte", puntos: 50 }, { valor: "no", rotulo: "No", puntos: 0, falla: true }, { valor: "no_corresponde", rotulo: "No corresponde", noAplica: true }]);
});
test("en la app: formulario y ficha se descargan, y una tabla de criterios se abre como borrador", async () => {
  const a = await abrirApp({ hash: "#ficha" }); await a.pulsar("Formulario para Kobo"); assert.match(a.descargas.at(-1).nombre, /^formulario-ficha-de-ejemplo\.xlsx$/); await a.pulsar("Descargar ficha"); assert.match(a.descargas.at(-1).nombre, /^ficha-ficha-de-ejemplo\.xlsx$/);
  await a.archivo("Archivo de ficha", "mi_ficha.csv", Buffer.from("Sección;Criterio\nLocal;Tiene agua\nLocal;Tiene luz")); assert.match(a.texto(".emergente"), /2 criterios, 2 con puntos propuestos/); assert.equal(a.campo("Nombre de la ficha").value, "mi ficha");
  await a.archivo("Archivo de ficha", "otra.csv", Buffer.from("a;b\n1;2")); assert.match(a.texto(".emergente"), /columna Criterio/); assert.deepEqual(a.errores, []);
});
test("nombres propios de la ficha: el lugar y el tipo salen así en el formulario, los informes, Excel y la pantalla", async () => {
  const f = structuredClone(F); f.nombres = { region: "UGEL", tipo: "Nivel educativo" }; const filas = (await import("node:fs")).readFileSync(new URL("../src/ejemplo/registros.json", import.meta.url)), { productores: p } = procesar(f, { registros: JSON.parse(filas) }, HOY), m = consolidado(f, p, { hoy: HOY });
  assert.deepEqual(formularioDeFicha(f, HOY)[0].filas.filter((x) => /^(region|tipo_produccion)$/.test(x[1])).map((x) => x[2]), ["UGEL", "Nivel educativo"]); assert.deepEqual(hojasDeResultados(p, f)[0].filas[0].slice(2, 4), ["UGEL", "Nivel educativo"]);
  const word = strFromU8(unzipSync(escribirConsolidado(m, HOY))["word/document.xml"]).replace(/<[^>]+>/g, "|"), html = escribirLecturaFicha(m, HOY); assert.match(word, /Resultados por UGEL/); assert.match(word, /Resultados por nivel educativo/); assert.doesNotMatch(word + html, /Región|región|Tipo de producción/);
  const a = await abrirApp({ hash: "#ficha" }); await a.pulsar(/^Columnas de identificación/); await a.escribir("Nombre del lugar", "Distrito"); await a.pulsar("Aplicar"); await a.pulsar("Regiones"); assert.match(a.texto("main"), /Resultados por distrito/); assert.deepEqual(a.errores, []);
});
test("ficha para llenar a mano: todos los criterios, numerados, con su condición y sin puntos", async () => {
  const c = cuestionarioDeFicha(F), q = c.bloques.flatMap((b) => b.preguntas); assert.deepEqual(q.map((x) => x.n), q.map((_, i) => i + 1)); assert.equal(q.length, criteriosDe(F).length + 2); // más región y tipo
  assert.equal(c.bloques[0].seccion, "Identificación"); assert.equal(c.bloques.find((b) => b.seccion === "Suelo y agua").cuando, 'Solo si la respuesta 2 es "Agrícola"'); assert.equal(c.bloques.find((b) => b.seccion === "Compromiso y visita").cuando, "");
  assert.deepEqual((({ cifras, decimales, unidad, regla }) => [cifras, decimales, unidad, regla])(q.find((x) => /metros separan/.test(x.texto))), [2, true, "m", "De 0 a 50"]); assert.doesNotMatch(JSON.stringify(c), /punto|critic|falla/);
  const cada = fichasParaLlenar(F); assert.deepEqual(cada.map(([t]) => t), ["Agrícola", "Pecuaria", "Transformación"]); // cada tipo lleva las secciones de todos y las suyas, sin condiciones
  cada.forEach(([, x], i) => { const t = F.catalogos.tipo[i].valor, van = F.secciones.filter((s) => !s.tipos.length || s.tipos.includes(t)); assert.deepEqual(x.bloques.slice(1).map((b) => [b.seccion, b.cuando]), van.map((s) => [s.nombre, ""])); assert.equal(x.bloques[0].preguntas.length, 1); });
  const una = structuredClone(F); una.catalogos.tipo = una.catalogos.tipo.slice(0, 1); una.catalogos.region = []; const u = cuestionarioDeFicha(una); assert.ok(u.bloques.every((b) => !b.cuando && b.seccion !== "Identificación")); assert.deepEqual(u.inicio.map((x) => x.texto), ["Código", "Nombre", "Región", "Fecha de la evaluación"]); assert.deepEqual(fichasParaLlenar(una).map(([t]) => t), [""]);
  const x = strFromU8(unzipSync(escribirCuestionario(c, { hoy: "2026-12-31", tipo: "Ficha de evaluación" }))["word/document.xml"]); for (const t of ["Ficha de evaluación", "¿Rota sus cultivos?", "No aplica"]) assert.ok(x.includes(t), t); assert.ok(!x.includes("Cuestionario"));
  const a = await abrirApp({ hash: "#ficha" }); await a.pulsar("Ficha para llenar a mano"); assert.match(a.descargas.at(-1).nombre, /^fichas-para-llenar-.*\.zip$/); assert.deepEqual(a.errores, []); a.w.close();
});
test("ficha en Excel: secciones con el mismo nombre y otro tipo no se juntan", () => {
  const f = structuredClone(F), [a, b] = f.secciones.filter((s) => s.parte === "especifica" && s.tipos[0] === "agricola"), g = f.secciones.filter((s) => s.parte === "general"); b.nombre = a.nombre; b.tipos = ["pecuaria"]; g[1].nombre = g[0].nombre; g[1].tipos = ["transformacion"];
  const v = fichaDesdeTabla(hojasDeLaFicha(f), f).ficha, forma = (x) => x.secciones.map((s) => [s.nombre, s.tipos.join(), s.peso, s.criterios.length]); assert.deepEqual(forma(v), forma(f));
  // Una tabla propia con el tipo solo en algunas filas: la segunda sección "Higiene" es solo de pecuaria, y la fila sin tipo sigue en ella
  const t = fichaDesdeTabla([{ nombre: "x", filas: [["Sección", "Tipos", "Criterio"], ["Higiene", "", "Uno"], ["Higiene", "Pecuaria", "Dos"], ["", "", "Tres"]] }]).ficha; assert.deepEqual(t.secciones.map((s) => [s.nombre, s.tipos, s.criterios.length]), [["Higiene", [], 1], ["Higiene", ["pecuaria"], 2]]);
});
