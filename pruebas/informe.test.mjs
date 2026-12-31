// Informe en Word y presentación: cuentas hechas a mano y contenido de los archivos.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
import { colorLegible, contraste, temaDe } from "../src/datos/aspecto.js";
import { crucesAparte, escribirInforme, escribirResumen, repartirCruces, textoGrupos, filasDeInicio } from "../src/datos/docx.js";
import { escribirPresentacion, letraDeTabla, laminasDe, repartir } from "../src/datos/pptx.js";
import { escribirLectura } from "../src/datos/lectura-html.js";
import { tablasDePanorama } from "../src/datos/panorama.js";
import { panorama } from "../src/dominio/medicion/informe-panorama.js";
import { hojasDeSeguimiento } from "../src/datos/seguimiento-xlsx.js";
import { escribirXlsx, leerXlsx } from "../src/datos/xlsx.js";
import { conTextos, mismasCifras, partesDe, partesFuera, avanceMeta, cambiosDesdeInforme, faltanTextos, informe, personalesEnTextos, registrarInforme, soloEnTabla } from "../src/dominio/medicion/informe.js";
import { conIndicador as verIndicador } from "../src/dominio/medicion/estandar.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";
import { bases, demas } from "../src/datos/ooxml.js";
import { abrirApp } from "./navegador.mjs";

/** El ejemplo con un solo indicador en los informes. */
const solo = () => ({ ...structuredClone(ESTUDIO_EJEMPLO), informe: { incluye: ["i_trata"], textos: {} } });
const HOY = "2026-12-30", r1 = (x) => Math.round(x * 10) / 10, de = (e) => informe(e, ordenar(e));
const fuente = (medicion, respuestas) => ({ id: medicion, nombre: `Lista ${medicion}`, tipo: "carga", medicion, cargada: "2026-05-04", preguntas: { respuesta: "igual" }, sinOpciones: {}, columnas: { codigo: "codigo", respuesta: "respuesta" }, filas: respuestas.map((x, i) => ({ codigo: `${i + 1}`.padStart(3, "0"), respuesta: x })) });
/** Cinco escuelas en cada medición. Línea base: 2 de 4, con una por revisar. Cierre: 4 de 5. */
function chico(meta = 90, cierre = ["si", "si", "si", "si", "no"]) {
  const e = estudioVacio("prueba"); Object.assign(e, { uno: "escuela", varios: "escuelas" }); Object.assign(e.indicadores[0], { nombre: "Escuelas con botiquín", meta, cond: [{ id: "c1", v: "respuesta", vals: ["si"] }] });
  e.variables[1].pregunta = "¿La escuela tiene botiquín?"; e.fuentes = [fuente("base", ["si", "no", "si", "no", "quizá"]), ...(cierre ? [fuente("cierre", cierre)] : [])];
  return e;
}
const partes = (zip) => Object.fromEntries(Object.entries(unzipSync(zip)).filter(([k]) => /\.(xml|rels)$/.test(k)).map(([k, v]) => [k, strFromU8(v)]));
function bienArmado(zip) {
  const p = partes(zip), nombres = Object.keys(unzipSync(zip));
  for (const [k, v] of Object.entries(p)) assert.equal(new DOMParser().parseFromString(v, "application/xml").querySelector("parsererror"), null, k);
  for (const [k, v] of Object.entries(p)) if (k.endsWith(".rels")) for (const [, d] of v.matchAll(/Target="([^"]+)"/g)) assert.ok(nombres.includes(new URL(d, `http://x/${k.replace("_rels/", "")}`).pathname.slice(1)), `${k}: ${d}`);
  for (const [, d] of p["[Content_Types].xml"].matchAll(/PartName="\/([^"]+)"/g)) assert.ok(nombres.includes(d), d);
  return p;
}

test("informe: cifra, cambio, avance y rango de un estudio pequeño", () => {
  const m = de(chico()); // 50 % y 80 %: 30 puntos de los 40 que pedía la meta de 90, un 75 %. Con la escuela por revisar, entre 2/5 y 3/5
  assert.deepEqual([m.primera.cifra, m.ultima.cifra, r1(m.cambio), r1(m.avance), m.primera.minimo, m.primera.maximo], [50, 80, 30, 75, 40, 60]);
  assert.match(m.estadoMeta, /^75\s% de avance$/); assert.match(m.oraciones.join(" "), /50\.0\s%: 2 de 4 escuelas con dato\..*80\.0\s%: 4 de 5 escuelas con dato\. Son 30\.0 puntos porcentuales más\. La meta es 90\s% o más\.$/);
  assert.match(m.limitaciones[0], /^Línea base: 1 escuela por revisar\. Con ese dato, la cifra quedaría entre 40\.0\s% y 60\.0\s%\.$/);
  assert.deepEqual(m.limitaciones.filter((x) => /de solo/.test(x)), ["Línea base: la cifra sale de solo 4 escuelas con dato. Un solo caso la cambia mucho."]); // el cierre tiene 5
  assert.deepEqual(m.distribucion.map((d) => d.partes.map((p) => [p.rotulo, p.n, p.pct])), [[["Sí", 2, 50], ["No", 2, 50]], [["Sí", 4, 80], ["No", 1, 20]]]);
});
test("informe: avance hacia la meta", () => {
  assert.equal(avanceMeta(20, 50, 80), 50); assert.equal(avanceMeta(20, 95, 80), 125); assert.equal(avanceMeta(40, 30, 80), -25);
  assert.equal(avanceMeta(80, 90, 80), null); assert.equal(avanceMeta(20, 50, null), null); assert.equal(avanceMeta(null, 50, 80), null);
});
test("informe: la meta queda por confirmar si depende de datos por revisar", () => {
  assert.equal(de(chico(80)).estadoMeta, "Alcanzada"); assert.equal(de(chico(null)).estadoMeta, "");
  const m = de(chico(80, ["si", "si", "si", "si", "quizá"])); // 4 de 4, pero entre 4/5 y 5/5: con 80 el mínimo también alcanza
  assert.equal(m.estadoMeta, "Alcanzada");
  const n = de(chico(90, ["si", "si", "si", "si", "quizá"])); assert.equal(n.estadoMeta, "Alcanzada, por confirmar"); assert.ok(n.limitaciones.some((x) => /podría quedar por debajo de la meta/.test(x)));
  assert.equal(de(chico(90, ["no", "no", "no", "si", "no"])).estadoMeta, "Sin avance");
  assert.ok(de(chico(70, ["si", "si", "no", "quizá", "quizá"])).limitaciones.some((x) => /podría quedar en la meta o por encima/.test(x))); // 2 de 3, entre 2/5 y 4/5
});
test("informe: una medición, sin datos y mediciones no comparables", () => {
  const una = de(chico(90, null)); assert.deepEqual([una.dos, una.cambio, una.avance, una.tipo, una.distribucion.length], [false, null, null, "Informe de línea base", 1]); bienArmado(escribirInforme(una, HOY)); bienArmado(escribirPresentacion(una, HOY));
  assert.equal(de(estudioVacio("x")), null);
  const e = chico(); e.fuentes[0].preguntas.respuesta = "distinta"; const m = de(e); assert.deepEqual([m.cambio, m.avance, m.estadoMeta], [null, null, ""]); assert.match(m.oraciones.join(" "), /no son comparables/);
  const p = bienArmado(escribirInforme(m, HOY)); assert.ok(!Object.values(p).some((x) => x.includes("hiLowLines"))); assert.match(p["word/document.xml"], /No comparable/);
});
test("informe: cruces del ejemplo, con la base de cada categoría", () => {
  const m = de(structuredClone(ESTUDIO_EJEMPLO)), g = m.cruces.find((c) => c.nombre === "Grupo"); // con intervención: 3 de 4 y 8 de 9. De comparación: 4 de 6 y 7 de 9
  assert.deepEqual(g.filas.map((f) => [f.nombre, ...f.valores.map((v) => [v.si, v.conDato])]), [["Con intervención", [3, 4], [8, 9]], ["De comparación", [4, 6], [7, 9]]]);
  assert.ok(m.limitaciones.some((x) => /menos de 5 hogares/.test(x))); assert.equal(m.estadoMeta, "Alcanzada, por confirmar");
});
test("informe: ninguna categoría se pierde al partir un cruce", () => {
  const c = (n) => ({ nombre: `C${n}`, filas: Array.from({ length: n }, (_, i) => ({ nombre: `${n}-${i}`, valores: [{ si: 1, conDato: 2, cifra: 50 }] })) }), cruces = [c(2), c(23), c(4), c(3)];
  const filas = repartirCruces(cruces); assert.deepEqual(filas.map((f) => f.map((x) => x.filas.length)), [[2, 4], [3], [8], [8], [7]]);
  assert.equal(new Set(filas.flat().flatMap((x) => x.filas.map((y) => y.nombre))).size, 32);
  const x = de(chico(90, null)), m = { ...x, indicadores: [{ ...x.indicadores[0], cruces }] }, vistas = laminasDe(m, HOY).flat().filter((f) => f.g?.clase === "columnas"); // 1 + 4 + 1 + 1, de 6 como máximo
  assert.equal(vistas.length, 7); assert.equal(vistas.reduce((n, f) => n + f.g.filas.length - 1, 0), 32);
});
test("informe: un texto largo del equipo pasa a otra lámina completo", () => {
  const t = Array.from({ length: 900 }, (_, i) => `palabra${i}`).join(" "), l = repartir(`${t}\nfin`); assert.ok(l.length > 1); assert.equal(l.flat().join(" "), `${t} fin`);
});
test("informe: Word completo, con los gráficos y sus datos", async () => {
  const e = solo(); e.informe = { ...e.informe, textos: { conclusiones: 'Subió <"mucho"> & bien\nSegunda idea' } };
  const zip = escribirInforme(de(e), HOY), p = bienArmado(zip), d = p["word/document.xml"];
  for (const t of ["Resumen ejecutivo", "Metodología", "Limitaciones", "Subió &lt;&quot;mucho&quot;&gt; &amp; bien", "Segunda idea", "[Pendiente: recomendaciones]", "Datos inventados"]) assert.ok(d.includes(t), t);
  assert.ok(!d.includes("[Pendiente: conclusiones]")); assert.ok(!/H-0\d\d/.test(d)); // sin códigos de los casos
  assert.equal(Object.keys(p).filter((k) => /charts\/chart\d+\.xml$/.test(k)).length, 4);
  const hojas = await leerXlsx(unzipSync(zip)["word/embeddings/datos2.xlsx"]); assert.match(JSON.stringify(hojas), /Con intervención.*75.*88\.9/);
});
test("informe: PowerPoint, con una lámina por cruce y sin láminas vacías", () => {
  const e = solo(), n = (x) => Object.keys(bienArmado(escribirPresentacion(de(x), HOY))).filter((k) => /slides\/slide\d+\.xml$/.test(k)).length;
  assert.equal(n(e), 9); e.informe = { ...e.informe, textos: { conclusiones: "Una", recomendaciones: "Dos" } }; assert.equal(n(e), 11); // dos son de los mismos casos
});
test("informe: desactualizado por los datos o por los textos que usa", () => {
  const e = chico(), con = (t) => ({ ...e.informe, textos: { ...e.informe?.textos, ...t } });
  assert.equal(faltanTextos(e, "word").length, 7); assert.equal(faltanTextos(e, "presentacion").length, 2);
  e.informe = registrarInforme(e, "presentacion", HOY); assert.deepEqual(cambiosDesdeInforme(e, "presentacion"), []); assert.deepEqual(cambiosDesdeInforme(e, "word"), []);
  e.informe = con({ objetivos: "Otro" }); assert.deepEqual(cambiosDesdeInforme(e, "presentacion"), []); // la presentación no usa ese texto
  e.informe = con({ conclusiones: "Otra" }); assert.deepEqual(cambiosDesdeInforme(e, "presentacion"), ["los textos del equipo"]);
  e.indicadores[0].meta = 60; assert.equal(cambiosDesdeInforme(e, "presentacion").length, 2);
});
test("informe: en la app, descargar, escribir un texto y conservarlo al deshacer", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); assert.match(a.texto("main"), /Faltan 7 textos/);
  await a.pulsar("Descargar informe"); assert.match(a.descargas.at(-1).nombre, /^informe-.*\.docx$/); assert.match(a.texto(".vigencia"), /^Vigente/);
  await a.escribir("Conclusiones", "La cifra subió"); assert.match(a.texto(".vigencia"), /^Desactualizado.*cambiaron los textos del equipo/); assert.match(a.texto("main"), /Faltan 6 textos/);
  await a.pulsar("Presentación"); for (let i = 0; i < 40 && a.d.querySelectorAll(".lamina").length !== 19; i++) await a.espera(25); assert.equal(a.d.querySelectorAll(".lamina").length, 19); await a.pulsar("Descargar presentación"); assert.match(a.descargas.at(-1).nombre, /\.pptx$/);
  await a.pulsar("Archivos"); assert.match(a.texto("main"), /Expediente y base de datos/); assert.equal(a.trabajo().estudio.informe.textos.conclusiones, "La cifra subió");
  assert.deepEqual(a.errores, []); a.w.close();
});
test("informe: resumen, con todas sus limitaciones y los cruces que deja fuera", () => {
  const m = de(solo()), d = bienArmado(escribirResumen(m, HOY))["word/document.xml"];
  for (const x of m.limitaciones) assert.ok(d.includes(x.replaceAll('"', "&quot;")), x);
  assert.match(d, /Los resultados completos por región están en el informe\./); assert.match(d, /4 fuentes con 37 registros/); // 6, 6, 6 y 19
  assert.equal(crucesAparte(de(chico())), "");
});
test("informe: tabla de seguimiento con sus dos cuentas de avance", async () => {
  // 80 entre 90 es 88.9 % de la meta. El avance es 30 de 40 puntos, 75 %
  const m = de({ ...chico(), informe: { textos: { comentario: "Faltó una zona" } } }), hojas = hojasDeSeguimiento(m), [cab, total, ...resto] = hojas[0].filas, v = (n) => total[cab.findIndex((c) => c.v === n)];
  assert.deepEqual([v("Línea base").v, v("Cierre").v, v("Cambio, en puntos").v, r1(v("Porcentaje de la meta").v), v("Avance hacia la meta").v, v("Motivo de la diferencia").v], [50, 80, 30, 88.9, 75, "Faltó una zona"]);
  assert.equal(v("Cambio, en puntos").f, "G2-E2"); assert.equal(v("Porcentaje de la meta").f, "G2/J2*100"); assert.equal(v("Avance hacia la meta").f, "(G2-E2)/(J2-E2)*100"); assert.equal(resto.length, 0);
  assert.equal(cab.length, total.length); assert.equal(hojasDeSeguimiento(de(solo()))[0].filas.length, 13); // título, total, 2 grupos, 6 regiones y 3 tramos
  const una = hojasDeSeguimiento(de(chico(90, null)))[0].filas; assert.equal(una[0].length, una[1].length); assert.equal(una[1][una[0].findIndex((c) => c.v === "Porcentaje de la meta")].f, "E2/G2*100");
  const leido = await leerXlsx(escribirXlsx(hojas)); assert.equal(leido[0].filas[1][6], 80);
});
test("informe: datos personales, retirados de las fuentes y avisados en los textos", () => {
  const e = chico(); e.fuentes[0].nombre = "Lista de Rosa Inventada, 987654321"; e.fuentes[0].pregunta = "sin_confirmar"; e.informe = { textos: { campo: "Escribir a ana@ejemplo.pe" } };
  const m = de(e), d = strFromU8(unzipSync(escribirInforme(m, HOY))["word/document.xml"]); assert.ok(!/Inventada|987654321/.test(d)); assert.match(d, /dato retirado/); assert.ok(d.includes("ana@ejemplo.pe"));
  assert.deepEqual(personalesEnTextos(e, ordenar(e)), { campo: ["ana@ejemplo.pe"] });
});
test("informe: tres mediciones, con su evolución", () => {
  const e = chico(); e.fuentes.push(fuente("seguimiento", ["si", "si", "si", "no", "no"])); const m = de(e); // 2 de 4, 3 de 5 y 4 de 5
  assert.deepEqual(m.mediciones.map((x) => [x.id, x.cifra]), [["base", 50], ["seguimiento", 60], ["cierre", 80]]); assert.deepEqual(m.fuentes.map((x) => x.medicion), ["Línea base", "Seguimiento", "Cierre"]);
  const p = bienArmado(escribirInforme(m, HOY)); assert.match(p["word/document.xml"], /Evolución/); assert.match(p["word/charts/chart1.xml"], /<c:v>50<\/c:v>.*<c:v>60<\/c:v>.*<c:v>80<\/c:v>/); bienArmado(escribirPresentacion(m, HOY));
  const [cab, total] = hojasDeSeguimiento(m)[0].filas, en = (n) => total[cab.findIndex((c) => c.v === n)]; assert.deepEqual([en("Seguimiento").v, en("Cambio, en puntos").f, en("Avance hacia la meta").f], [60, "I2-E2", "(I2-E2)/(L2-E2)*100"]);
});
test("informe: comparación entre grupos y decisiones con efecto", () => {
  // A: 2 de 3 y 3 de 3, sube 33.3. B: 0 de 1 y 1 de 2, sube 50; con el dato por revisar, de 0 a 50. Entre ambos -16.7, de -16.7 a 33.3
  const e = chico(); e.padron = [1, 2, 3, 4, 5].map((n) => ({ codigo: `00${n}`, grupo: n < 4 ? "A" : "B" })); const m = de(e), { entre } = m.grupos;
  assert.deepEqual(m.grupos.filas.map((g) => r1(g.cambio.valor)), [33.3, 50]); assert.deepEqual([entre.valor, entre.minimo, entre.maximo].map(r1), [-16.7, -16.7, 33.3]);
  assert.match(textoGrupos(m), /−16\.7 puntos.*entre −16\.7 y \+33\.3.*no demuestra qué la causó/); assert.equal(m.decisiones.total, 0);
  // "quizá" pasa a "Sí": 3 de 5, 60 %. Con "No" habría sido 2 de 5, 40 %
  e.valores["respuesta|base|=quiza"] = { valor: "si", autor: "Ana", fecha: HOY, motivo: "Prueba" }; const d = de(e).decisiones;
  assert.deepEqual([d.total, d.conEfecto.length, d.conEfecto[0].cifra, d.conEfecto[0].minimo, d.conEfecto[0].maximo], [1, 1, 60, 40, 40]);
  const w = bienArmado(escribirInforme(de(e), HOY))["word/document.xml"]; assert.match(w, /Decisiones con efecto en la cifra/); assert.match(w, /La única decisión sobre la respuesta mueve la cifra/);
});
test("informe: mismos casos en ambas mediciones, sin sus códigos", () => {
  // Base: sí, no, sí, no y uno por revisar. Cierre sin la 005 y con la 006: sí, sí, no, no y sí. En ambas: 2 de 4 y 2 de 4. Todos: 2 de 4 y 3 de 5
  const e = chico(90, ["si", "si", "no", "no"]); e.fuentes[1].filas.push({ codigo: "006", respuesta: "si" }); const m = de(e), s = m.mismos;
  assert.equal(s.n, 4); assert.deepEqual(s.casos.casillas, ["Cumple en ambas", "Pasa a cumplir", "Deja de cumplir", "No cumple en ninguna"]); assert.deepEqual(s.casos.filas, [{ nombre: "Total", valores: [1, 1, 1, 1], total: 4 }]);
  assert.deepEqual(s.cifras.map((f) => [f.antes.cifra, f.despues.cifra, f.cambio]), [[50, 50, 0], [50, 60, 10]]); assert.deepEqual(s.solos.map((x) => x.replace(/\s/g, " ")), ["Solo en la línea base: 1 escuela.", "Solo en el cierre: 1 escuela, con una cifra de 100.0 %."]);
  const w = bienArmado(escribirInforme(m, HOY))["word/document.xml"]; assert.match(w, /Escuelas en ambas mediciones: 4/);
  const l = laminasDe(m, HOY).flat().filter((f) => f.clase === "tabla"); assert.deepEqual(l.map((t) => t.filas.length), [3, 2]); bienArmado(escribirPresentacion(m, HOY)); // la cifra con ellos y con todos, y el total de casos
});
test("informe: si todos los casos están en ambas mediciones, la cifra no se repite", () => {
  const m = de(chico(90, ["si", "si", "no", "no", "si"])), w = bienArmado(escribirInforme(m, HOY))["word/document.xml"];
  assert.match(w, /La cifra es la misma con todos los registros\./); assert.doesNotMatch(w, /Todos los registros/);
  assert.deepEqual(laminasDe(m, HOY).flat().filter((f) => f.clase === "tabla").map((x) => x.filas.length), [2]);
});
test("informe: con una medición y una fuente, sin leyenda de una sola serie y con el método bien escrito", () => {
  const e = chico(null, null); e.variables[1].pregunta = "Botiquín"; e.variables[1].grupo = false; const m = de(e), texto = bienArmado(escribirResumen(m, HOY))["word/document.xml"].replace(/<[^>]+>/g, "");
  assert.match(texto, /Botiquín\. Se usó 1 fuente con 5 registros/); assert.doesNotMatch(texto, /\u25CF/); assert.doesNotMatch(bienArmado(escribirInforme(m, HOY))["word/document.xml"], /\u25CF/);
  const u = de(chico(90, ["si"])); u.indicadores[0].primera.conDato = 1; assert.match(JSON.stringify(laminasDe(u, HOY)), /Base: 1 escuela en la línea base y 1 en el cierre/);
});
test("informe: la oración del cambio y la tabla redondean igual", () => {
  // Veinte escuelas con 2 aulas. En el cierre, una tiene 3: 41 ÷ 20 = 2.05, y el cambio de 0.05 se redondea a +0.1
  const e = chico(null, null), n = { id: "aulas", clase: "entero", nombre: "Aulas", pregunta: "¿Cuántas aulas tiene?", ayuda: "", minimo: 0, maximo: 20, unidad: "aulas" }; e.variables.push(n); Object.assign(e.indicadores[0], { tipo: "promedio", num: "aulas", cond: [] });
  const f = (medicion, x) => ({ ...e.fuentes[0], id: medicion, medicion, columnas: { codigo: "codigo", aulas: "aulas" }, preguntas: { aulas: "igual" }, filas: Array.from({ length: 20 }, (_, k) => ({ codigo: String(k + 1).padStart(3, "0"), aulas: k ? 2 : x })) }); e.fuentes = [f("base", 2), f("cierre", 3)];
  const m = de(e); assert.ok(Math.abs(m.cambio - 0.05) < 1e-9); assert.match(m.oraciones.join(" "), /Son 0\.1 aulas más/);
});
test("informe: un dato que alguien confirmó que falta se cuenta aparte", () => {
  const e = chico(); e.valores["respuesta|base|=quiza"] = { valor: null, autor: "Ana", fecha: HOY, motivo: "No respondió" }; const m = de(e), f = m.fuentes[0];
  assert.deepEqual([f.registros, f.conDato, f.porRevisar, f.sinDato, f.repetidos], [5, 4, 0, 1, 0]); assert.match(m.limitaciones[0], /^Línea base: 1 escuela sin dato\. Con ese dato, la cifra quedaría entre 40\.0/);
  const [cab, total] = hojasDeSeguimiento(de({ ...e, fuentes: [e.fuentes[0]] }))[0].filas, en = (n) => total[cab.findIndex((c) => c.v === n)].v; assert.deepEqual([en("Por revisar"), en("Sin dato")], [0, 1]);
});
test("informe: página para imprimir, con el mismo contenido y sin partes de la app", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }), hay = (t) => [...a.d.querySelectorAll("button")].some((x) => x.textContent === t); assert.ok(hay("Imprimir o guardar como PDF") && !hay("Descargar página para imprimir"));
  a.w.claude = { use() {} }; await a.escribir("Preparado para", "Programa"); assert.ok(!hay("Imprimir o guardar como PDF")); delete a.w.claude; // dentro de un visor no se puede imprimir, y la página se descarga
  await a.pulsar("Descargar página para imprimir");
  const x = a.descargas.at(-1), t = await new Promise((r) => { const l = new a.w.FileReader(); l.onload = () => r(l.result); l.readAsText(x); }); assert.match(x.nombre, /^informe-.*\.html$/); assert.match(t, /^<!DOCTYPE html>/); assert.ok(!/<script|<button|var\(--(?!i-|t-[0-9A-F]{6}, #)/.test(t));
  for (const s of ["Resumen ejecutivo", "Metodología", "Comparación entre grupos", "Limitaciones", "Anexo. Preguntas y valores", "[Pendiente: "]) assert.ok(t.includes(s), s);
  assert.ok(a.trabajo().informe?.impreso ?? JSON.stringify(a.trabajo()).includes('"impreso"')); assert.deepEqual(a.errores, []);
});
test("informe: color y logo de la organización", () => {
  for (const c of ["#ffe600", "#0f9e8e", "#000000", "#ffffff", "#001040", "#d11f1f"]) {
    const t = temaDe({ color: c }); assert.ok(contraste(colorLegible(c), "FFFFFF") >= 5.5, c); assert.ok(contraste(t["5B61E7"], "FFFFFF") >= 4.5, c); assert.ok(contraste(t.ADB9FE, "161926") >= 4.5, c); assert.ok(contraste(t["7B84F0"], "161926") >= 4.5, c); assert.ok(contraste(t["4347B0"], t.DFE3FB) >= 4.5, c); // cada texto con su fondo
  }
  assert.deepEqual(temaDe({ color: "rojo" }), {}); assert.equal(colorLegible("#353991"), "353991"); // uno ya oscuro no cambia
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", e = chico(); e.informe = { aspecto: { color: "#0f9e8e", logo: { datos: png, ancho: 200, alto: 100 } }, textos: { resumen: "Tono 4347B0" } };
  for (const f of [escribirInforme, escribirResumen, escribirPresentacion]) { const z = f(de(e), HOY), p = bienArmado(z), todo = Object.entries(p).map(([, v]) => v).join(""); assert.ok(!/="4347B0"/.test(todo)); assert.match(todo, new RegExp(`="${colorLegible("#0f9e8e")}"`)); assert.ok(Object.keys(unzipSync(z)).some((k) => k.endsWith("media/logo.png"))); }
  assert.match(partes(escribirInforme(de(e), HOY))["word/document.xml"], /Tono 4347B0/); // los textos no se tocan
  e.informe = registrarInforme(e, "word", HOY); assert.deepEqual(cambiosDesdeInforme(e, "word"), []); e.informe = { ...e.informe, aspecto: { color: "#112233" } }; assert.deepEqual(cambiosDesdeInforme(e, "word"), ["la identidad de la institución"]);
});

test("informe: aporte de cada fuente y fuentes por recibir", () => {
  const e = chico(); // línea base: 5 registros, 4 con dato y 1 por revisar. Cierre: 6 registros, uno repetido
  e.fuentes[1].filas.push({ codigo: "005", respuesta: "no" });
  e.pedidos = [{ id: "a", nombre: "Lista base", responsable: "Rosa Inga", medicion: "base", limite: "", fuente: "base" }, { id: "b", nombre: "Lista de otra zona", responsable: "Elsa Yupanqui", medicion: "cierre", limite: "2026-12-01", fuente: null }, { id: "c", nombre: "Avance", responsable: "Tomás Aliaga", medicion: "seguimiento", limite: "2027-02-01", fuente: null }];
  const m = informe(e, ordenar(e), HOY);
  assert.deepEqual(m.fuentes.map((f) => [f.responsable, f.registros, f.conDato, f.porRevisar, f.repetidos]), [["Rosa Inga", 5, 4, 1, 0], ["", 6, 5, 0, 1]]);
  assert.deepEqual(m.porRecibir.map((q) => [q.nombre, q.vencida, q.afecta]), [["Lista de otra zona", true, true], ["Avance", false, false]]);
  assert.equal(m.limitaciones.filter((x) => /falta recibir/.test(x)).length, 1); // solo la que cambia una cifra del informe
  const doc = partes(escribirInforme(m, HOY))["word/document.xml"];
  for (const t of ["Fuentes por recibir", "Vencida", "Elsa Yupanqui", "Rosa Inga. Carga: 4 may 2026"]) assert.ok(doc.includes(t), t);
  e.informe = { word: registrarInforme(e, "word", HOY).word };
  assert.deepEqual(cambiosDesdeInforme(e, "word"), []); e.pedidos[1].responsable = "Ana Soto"; assert.deepEqual(cambiosDesdeInforme(e, "word"), ["las fuentes previstas"]);
});

test("informe: varios indicadores, cada uno con su unidad", () => {
  const m = de(structuredClone(ESTUDIO_EJEMPLO)), litros = m.indicadores[3];
  assert.deepEqual(m.indicadores.map((x) => [x.clase, r1(x.primera.cifra), r1(x.ultima.cifra)]), [["porcentaje", 70, 83.3], ["porcentaje", 66.7, 68.4], ["porcentaje", 50, 87.5], ["promedio", 12, 12.6]]);
  assert.match(litros.oraciones.join(" "), /el promedio es 12\.0 litros, entre 6 hogares con dato\..*Son 0\.6 litros más\.$/); assert.ok(!/%|puntos/.test(litros.oraciones.join("") + litros.limites.join("")));
  assert.deepEqual(m.indicadores[1].pasos.filas.map((f) => f.slice(1)), [[6, 19], [6, 19], [4, 15], [4, 13]]); assert.deepEqual(litros.escala, { minimo: 0, maximo: 20, unidad: "litros" });
  assert.ok(m.indicadores[1].limites.some((x) => /"Hoja de la oficina zonal" \(5 de 6 registros\) y "Encuesta de otra oficina" no traen "Recipiente"/.test(x)));
  assert.equal(m.limitaciones.filter((x) => /menos de 5 hogares/.test(x)).length, 1); // es de los cuatro y se dice una vez
  assert.deepEqual(m.indicadores[1].cruces.find((c) => c.nombre === "Región").filas.map((f) => f.nombre), ["Cumbre", "Ladera", "Laguna", "Meseta", "Quebrada", "Ribera"]); // en el orden del estándar
  const p = bienArmado(escribirInforme(m, HOY)), w = p["word/document.xml"]; assert.equal(Object.keys(p).filter((k) => /charts\/chart\d+\.xml$/.test(k)).length, 16); // el de todos los porcentajes, 1, 2, 0 y 0 preguntas, más 3 cruces en cada uno
  for (const x of m.indicadores) assert.ok(w.includes(x.indicador)); assert.match(w, /Registros en cada paso de la cuenta/); bienArmado(escribirResumen(m, HOY));
  assert.equal(laminasDe(m, HOY).length, 18); bienArmado(escribirPresentacion(m, HOY)); // portada, tabla, barras, 3 panoramas, el cambio por grupo, 4 × 2 de cruces, los rangos y 2 de alcance
  const [cab, ...filas] = hojasDeSeguimiento(m)[0].filas; assert.equal(filas.length, 45); assert.ok(cab.some((c) => c.v === "Cambio")); assert.equal(filas.find((f) => f[0].v === litros.indicador)[1].v, "litros"); // 12, 12, 9 y 12
});
test("presentación: los rangos van en una tabla, los demás límites en la lista y dos cruces breves en una lámina", () => {
  const m = de(structuredClone(ESTUDIO_EJEMPLO)), l = laminasDe(m, HOY), t = l.flatMap((x) => x.filter((f) => f.clase === "tabla")).find((x) => JSON.stringify(x.filas).includes("por revisar"));
  const conRango = m.limitaciones.filter((x) => /la cifra quedaría entre|la cifra no se puede acotar/.test(x)); assert.ok(conRango.length > 3); assert.deepEqual([...m.sinRangos, ...conRango].sort(), m.limitaciones.toSorted());
  assert.equal(t.filas.slice(1).flatMap((f) => f.slice(1)).filter((c) => /\n\d+ (por revisar|sin dato)/.test(c)).length, m.indicadores.flatMap((x) => x.mediciones).filter((x) => x.pendientes).length);
  assert.equal(l.filter((x) => x.filter((f) => f.g).length === 2).length, 4);
});
test("informe: indicadores incluidos y comentario de cada uno", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO); e.informe = { textos: { comentario: "Del primero" } }; assert.deepEqual(de(e).indicadores.map((x) => x.comentario), ["Del primero", "", "", ""]); assert.ok(faltanTextos(e, "seguimiento").length);
  e.informe = { ...e.informe, ...registrarInforme(e, "word", HOY), comentarios: { i_litros: "Más agua, llamar al 987654321" }, incluye: ["i_litros"] }; assert.deepEqual(de(e).indicadores.map((x) => [x.id, x.comentario]), [["i_litros", "Más agua, llamar al 987654321"]]); assert.equal(faltanTextos(e, "seguimiento").length, 0);
  assert.deepEqual(cambiosDesdeInforme(e, "word"), ["los textos del equipo", "los indicadores incluidos"]); assert.deepEqual(personalesEnTextos(e, ordenar(e)), { "comentario:i_litros": ["987654321"] });
  bienArmado(escribirInforme(de(e), HOY)); bienArmado(escribirPresentacion(de(e), HOY)); bienArmado(escribirResumen(de(e), HOY));
});
test("informe: meta que se alcanza al bajar", () => {
  assert.equal(avanceMeta(50, 40, 30, true), 50); assert.equal(avanceMeta(50, 60, 30, true), -50); assert.equal(avanceMeta(20, 10, 30, true), null);
  const e = chico(70); e.indicadores[0].sentido = "baja"; // de 50 % a 80 %: con una meta de 70 % o menos, ya se cumplía y dejó de cumplirse
  const m = de(e); assert.deepEqual([m.metaTexto, m.avance, m.estadoMeta], ["70\u00a0% o menos", null, ""]); e.indicadores[0].meta = 30; assert.equal(de(e).estadoMeta, "Sin avance");
});
test("informe: una pregunta de varias opciones da a cada una su propia barra", () => {
  // Línea base: agua en A; en A y B; en B; en ninguna. A 2 de 4, B 2 de 4. Cierre: A y B; A y B; A; ninguna; A. A 4 de 5, B 2 de 5
  const e = chico(); Object.assign(e.variables[1], { clase: "multiple", cruce: false, opciones: [{ valor: "si", rotulo: "Botiquín" }, { valor: "no", rotulo: "Extintor" }, { valor: "nada", rotulo: "Ninguno", sola: true }] });
  const pon = (f, l) => { f.filas = l.map((x, i) => ({ codigo: `00${i + 1}`, respuesta: x })); f.columnas = { codigo: "codigo", respuesta: "respuesta" }; };
  pon(e.fuentes[0], ["Botiquín", "Botiquín; Extintor", "Extintor", "Ninguno"]); pon(e.fuentes[1], ["Botiquín; Extintor", "Botiquín; Extintor", "Botiquín", "Ninguno", "Botiquín"]);
  const m = de(e), q = m.preguntas[0]; assert.deepEqual([m.primera.cifra, m.ultima.cifra], [50, 80]);
  assert.deepEqual([q.varias, ...q.distribucion.map((d) => d.partes.map((x) => x.pct))], [true, [50, 50, 25], [80, 40, 20]]);
  const w = bienArmado(escribirInforme(m, HOY)); assert.match(w["word/document.xml"], /puede tener varias respuestas/); assert.match(w["word/charts/chart1.xml"], /grouping val="clustered"/); assert.ok(!/percentStacked/.test(w["word/charts/chart1.xml"])); bienArmado(escribirPresentacion(m, HOY));
});
test("informe: un cruce con nombres largos va en barras y no pierde categorías", () => {
  const filas = Array.from({ length: 14 }, (_, i) => ({ nombre: `Comunidad campesina ${i + 1}`, valores: [{ cifra: 50, conDato: 4 }, { cifra: 75, conDato: 4 }] })), m = de(chico()); m.cruces = m.indicadores[0].cruces = [{ id: "z", nombre: "Comunidad", filas, sinCategoria: [0, 0] }];
  assert.deepEqual(repartirCruces(m.cruces).map((f) => f[0].filas.length), [7, 7]);
  const w = bienArmado(escribirInforme(m, HOY)), p = bienArmado(escribirPresentacion(m, HOY)), barras = (x) => Object.entries(x).filter(([k, v]) => /charts\/chart\d+\.xml$/.test(k) && /barDir val="bar"/.test(v) && /Comunidad campesina/.test(v)).map(([, v]) => v);
  for (const l of [barras(w), barras(p)]) { assert.equal(l.length, 2); for (const f of filas) assert.ok(l.some((x) => x.includes(`>${f.nombre}<`)), f.nombre); }
  assert.match(w["word/document.xml"], /Meta: 90\s% o más\./);
});
test("informe: las partes que el equipo quita salen de todos los archivos, y los límites quedan", async () => {
  const e = { ...solo(), informe: { incluye: ["i_trata"], textos: {}, fuera: ["cruces", "mismos", "informadas", "variables", "completitud", "decisiones"] } }, o = ordenar(e), entero = informe(e, o, HOY), m = informe(e, o, HOY, partesFuera(e, "word"));
  assert.deepEqual([m.cruces.length, m.mismos, m.variables.length, m.decisiones.conEfecto.length], [0, null, 0, 0]); assert.ok(entero.cruces.length && entero.mismos && m.grupos); assert.deepEqual([m.ultima.cifra, m.cambio], [entero.ultima.cifra, entero.cambio]);
  const w = bienArmado(escribirInforme(m, HOY))["word/document.xml"]; assert.ok(!/Anexo|en ambas mediciones: |Base por/.test(w)); assert.match(w, /Limitaciones/); assert.match(w, /por revisar/); bienArmado(escribirPresentacion(informe(e, o, HOY, partesFuera(e, "presentacion")), HOY));
  assert.deepEqual(partesFuera(e, "presentacion"), ["cruces", "mismos"]); assert.deepEqual(partesFuera(e, "seguimiento"), []);
  e.informe = registrarInforme(e, "word", HOY); assert.deepEqual(cambiosDesdeInforme(e, "word"), []); e.informe = { ...e.informe, fuera: [] }; assert.deepEqual(cambiosDesdeInforme(e, "word"), ["las partes incluidas"]);
  const a = await abrirApp({ hash: "#entregas-informes" }); assert.match(a.texto(".impreso"), /Anexo\. Preguntas y valores/); a.campo("Anexo de preguntas y valores").click(); await a.espera(60); assert.ok(!/Anexo\. Preguntas y valores/.test(a.texto(".impreso"))); assert.deepEqual(a.errores, []);
});
test("informe: grupos al inicio y casos perdidos", async () => {
  // Con: 001 sí, 002 no. Sin: 003 sí, 004 no y 005 por revisar. Al cierre faltan 002, 004 y 005
  const e = chico(90, ["si"]); e.fuentes[1].filas = [{ codigo: "001", respuesta: "si" }, { codigo: "003", respuesta: "si" }]; e.padron = [1, 2, 3, 4, 5].map((n) => ({ codigo: `00${n}`, grupo: n < 3 ? "Con" : "Sin" }));
  const m = de(e), x = m.inicio, t = filasDeInicio(x, "escuela", "escuelas"); assert.deepEqual(x.perdidos, [{ nombre: "Con", antes: 2, siguen: 1, perdidos: 1, tasa: 50 }, { nombre: "Sin", antes: 3, siguen: 1, perdidos: 2, tasa: (2 / 3) * 100 }, { nombre: "Total", antes: 5, siguen: 2, perdidos: 3, tasa: 60 }]);
  assert.deepEqual(t.grupos[0], ["Característica", "Con\n2 escuelas", "Sin\n3 escuelas", "Diferencia", "Diferencia estandarizada"]); assert.deepEqual(t.grupos.at(-1).map((c) => c.replace(/\u00a0/g, " ")), ["Escuelas con botiquín", "50.0 %", "50.0 %\n2 con dato", "0.0", "0.00"]);
  const limite = m.limitaciones.find((y) => /no hay registro/.test(y)); assert.equal(limite.replace(/\u00a0/g, " "), "Cierre: no hay registro de 3 de 5 escuelas que estaban en la línea base (60.0 %). Por grupo: Con, 50.0 %; Sin, 66.7 %.");
  assert.match(bienArmado(escribirInforme(m, HOY))["word/document.xml"], /Escuelas de línea base sin cierre/); const sin = informe(e, ordenar(e), HOY, ["inicio"]); assert.equal(sin.inicio, null); assert.ok(sin.limitaciones.includes(limite)); // el límite no se quita
  e.padron = []; e.fuentes[1].filas = e.fuentes[0].filas; assert.equal(de(e).inicio, null);
});
test("informe: las notas cualitativas van junto a su indicador, primero las que contradicen la cifra, y sin datos personales", () => {
  const e = chico(), i = e.indicadores[0].id; e.notas = [{ id: "n1", indicador: i, medicion: "base", relacion: "explica", texto: "Nunca tuvimos uno.", fuente: "Entrevista a una directora" }, { id: "n2", indicador: i, medicion: "cierre", relacion: "contradice", texto: "Está vacío desde mayo, llame al 987654321.", fuente: "Grupo focal de docentes" }, { id: "n3", indicador: "otro", medicion: "base", relacion: "explica", texto: "Ajena", fuente: "X" }];
  const m = de(e); assert.deepEqual(m.indicadores[0].notas, [{ relacion: "Contradice la cifra", texto: "Está vacío desde mayo, llame al [dato retirado].", origen: "Grupo focal de docentes, cierre" }, { relacion: "Explica la cifra", texto: "Nunca tuvimos uno.", origen: "Entrevista a una directora, línea base" }]);
  assert.match(partes(escribirInforme(m, HOY))["word/document.xml"], /Notas cualitativas.*Está vacío.*Contradice la cifra.*Nunca tuvimos uno/s); assert.ok(partesDe(m, "word").some((p) => p.id === "notas"));
  // Sin las notas, la contradicción sigue entre los límites
  const sin = informe(e, ordenar(e), HOY, ["notas"]); assert.deepEqual(sin.indicadores[0].notas, []); assert.ok(sin.limitaciones.includes("Cierre: 1 nota cualitativa contradice la cifra.")); assert.doesNotMatch(partes(escribirInforme(sin, HOY))["word/document.xml"], />Notas cualitativas/);
});
test("informe: panorama de los indicadores por cruce, con las cifras de cada uno", () => {
  // Cinco filas por zona. A: 1 de 5, B: 3 de 5, C: 5 de 5, D: 2 de 2. Los tercios entre 20 y 100: hasta 46.7, hasta 73.3 y más. D tiene pocos casos
  const v = (si, n) => ({ si, conDato: n, cifra: (si / n) * 100 }), fila = (nombre, x) => ({ nombre, todos: [{ si: 0, conDato: 0, cifra: null }, x] }), ms = [{ id: "base", nombre: "Línea base" }, { id: "cierre", nombre: "Cierre", ...v(11, 17) }];
  const uno = { indicador: "Uno", clase: "porcentaje", pc: (x) => `${r1(x)} %`, base: (x) => `${x.si} de ${x.conDato}`, mediciones: ms, porCruce: [{ id: "z", nombre: "Zona", filas: [fila("A", v(1, 5)), fila("B", v(3, 5)), fila("C", v(5, 5)), fila("D", v(2, 2))] }] };
  const dos = { ...uno, indicador: "Dos", porCruce: [{ id: "z", nombre: "Zona", filas: [fila("A", v(1, 5)), fila("C", v(5, 5))] }] }, [P, ...mas] = panorama([uno, dos], ms[1]);
  assert.equal(mas.length, 0); assert.deepEqual(P.filas.map((f) => [f.nombre, ...f.celdas.map((x) => x && x.nivel)]), [["A", 0, null], ["B", 1, null], ["C", 2, null], ["D", null, null]]); assert.equal(P.filas[1].celdas[1], null); assert.ok(P.pocos && P.niveles);
  const [t] = tablasDePanorama(P); assert.deepEqual(t.filas[4], ["D", "100 % *\n2 de 2", "Sin dato"]); assert.deepEqual(t.filas[5], ["Total", "64.7 %\n11 de 17", "64.7 %\n11 de 17"]);
  assert.deepEqual([1, 2, 3, 4, 5].map((i) => Boolean(t.fondo(i, 1))), [false, true, true, false, false]); assert.deepEqual(tablasDePanorama(P, 2).map((x) => [x.filas.map((f) => f[0]).join(), x.parte]), [["Zona,A,B,Total", ", 1 de 2"], ["Zona,C,D,Total", ", 2 de 2"]]);
  assert.equal(panorama([uno], ms[1]).length, 0); // con un solo indicador, su propia página basta
  const e = structuredClone(ESTUDIO_EJEMPLO), m = de(e); for (const Q of m.panorama) for (const f of Q.filas) f.celdas.forEach((x, k) => { if (x) assert.equal(x.v.cifra, Q.indicadores[k].porCruce.find((c) => c.id === Q.id).filas.find((y) => y.nombre === f.nombre).todos.at(-1).cifra); });
  assert.equal(m.panorama.length, 3); const sin = informe(e, ordenar(e), HOY, ["panorama"]), solo = informe(e, ordenar(e), HOY, ["cruces"]); assert.equal(sin.panorama.length, 0); assert.equal(sin.indicadores[0].cruces.length, 3); assert.equal(solo.panorama.length, 3); assert.equal(solo.indicadores[0].cruces.length, 0);
  assert.match(escribirLectura(m, HOY), /Todos los indicadores, cierre/); assert.doesNotMatch(escribirLectura(sin, HOY), /Todos los indicadores/);
});
test("informe: los cinco archivos juntos, cada uno con sus partes, y todos quedan vigentes", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }), estados = () => [...a.d.querySelectorAll(".informes__estado li")].map((x) => x.lastChild.textContent.trim()); assert.deepEqual(estados(), Array(5).fill("Sin descargar"));
  await a.pulsar("Descargar los 5 en un .zip"); const z = a.descargas.at(-1); assert.match(z.nombre, /^informes-.*\.zip$/); assert.deepEqual(estados(), Array(5).fill("Vigente"));
  await a.escribir("Objetivos", "Un objetivo"); assert.deepEqual(estados(), ["Desactualizado", ...Array(4).fill("Vigente")]); assert.deepEqual(a.errores, []); a.w.close(); // los objetivos solo van en el informe
});
test("presentación: con más de cuatro indicadores, los cruces van en las tablas que los reúnen", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO); e.indicadores.push({ ...structuredClone(e.indicadores[0]), id: "i_quinto", nombre: "Quinto" }); const m = de(e), sin = informe(e, ordenar(e), HOY, ["panorama"]);
  assert.equal(laminasDe(m, HOY).length, 15); // portada, tabla, barras, 3 panoramas, el cambio por grupo, 5 indicadores, los rangos y 2 de alcance
  assert.ok(laminasDe(sin, HOY).length >= 3 + 5 * 2); assert.deepEqual(partesDe(m, "presentacion").map((p) => p.id), ["panorama"]); assert.deepEqual(partesDe(m, "presentacion", ["panorama"]).map((p) => p.id), ["panorama", "cruces"]);
});
test("informe: cambiar un texto o el color sin calcular otra vez da el mismo informe", () => {
  const e = verIndicador({ ...ESTUDIO_EJEMPLO }, "i_trata"), o = ordenar(e), t = verIndicador({ ...ESTUDIO_EJEMPLO, informe: { ...ESTUDIO_EJEMPLO.informe, textos: { resumen: " Uno ", conclusiones: "Dos" }, comentarios: { i_trata: "Tres" }, aspecto: { color: "#0a5c36" } } }, "i_trata"), limpio = (x) => JSON.stringify({ ...x, panorama: x.panorama.length }); // el panorama no muestra los comentarios
  assert.equal(mismasCifras(e, t), true); assert.equal(limpio(conTextos(informe(e, o, HOY), t)), limpio(informe(t, o, HOY))); assert.equal(conTextos(informe(e, o, HOY), t).indicadores.find((m) => m.id === "i_trata").comentario, "Tres");
  assert.equal(mismasCifras(e, { ...t, informe: { incluye: ["i_trata"] } }), false); assert.equal(mismasCifras(e, { ...t, valores: {} }), false);
});
test("gráficos: con nombres largos, el alto crece y las bases van solo con números", () => {
  // 100 caracteres a 38 por línea son 3 líneas: una más de las dos que caben, 0.4 cm
  assert.equal(demas(["a".repeat(100)]), 0.4); assert.equal(demas(["a".repeat(76)]), 0);
  assert.equal(bases([["Norte", 12], ["Sur", 9]]), "Base: Norte, 12; Sur, 9");
  assert.equal(bases([["n".repeat(200), 12], ["s".repeat(200), 9]], "Base por zona"), "Base por zona, en el mismo orden: 12; 9");
});
test("presentación: con nombres muy largos, ninguna tabla llega al pie", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO), largo = " con un nombre muy largo que ocupa varias líneas en su celda y en su columna";
  for (const i of e.indicadores) i.nombre += largo;
  for (const v of e.variables) for (const o of v.opciones ?? []) o.rotulo += largo;
  const t = laminasDe(informe(e, ordenar(e), HOY), HOY).flatMap((l) => l.piezas ?? l).filter((x) => x.clase === "tabla");
  assert.ok(t.length > 2 && t.some((x) => x.crece < 1));
  for (const x of t) { assert.ok(x.y + x.h <= 664, `${x.y + x.h} px`); assert.equal(x.h, x.altos.reduce((a, b) => a + b, 0)); }
});
test("presentación: una tabla con pocas filas usa letra más grande y no pasa de su sitio", () => {
  // Cuatro indicadores: de 136 a 640 hay 504 px, menos 76 de cabecera quedan 428 para 4 filas de 76, así que crece 25 %, el máximo
  const e = { ...ESTUDIO_EJEMPLO }, t = laminasDe(informe(e, ordenar(e), HOY), HOY).flatMap((l) => l.piezas ?? l).filter((x) => x.clase === "tabla"); assert.deepEqual([t[0].crece, t[0].altos[1], t[0].h], [1.25, 95, 456]);
  assert.ok(t.every((x) => x.y + x.h <= 640)); assert.deepEqual([letraDeTabla(t[0], 1, 0), letraDeTabla(t[0], 1, 1), letraDeTabla(t[0], 0, 0)], [25, 18.75, 16]);
});
test("informe: efecto de cada fuente en la cifra", () => {
  // Uno: 001 sí, 002 no (50 %). Dos: 003 sí, 004 sí (100 %). Juntas, 3 de 4: 75 %
  const e = chico(90, ["si"]), f = e.fuentes[0]; e.fuentes = [{ ...f, id: "uno", nombre: "Uno", filas: [{ codigo: "001", respuesta: "si" }, { codigo: "002", respuesta: "no" }] }, { ...f, id: "dos", nombre: "Dos", filas: [{ codigo: "003", respuesta: "si" }, { codigo: "004", respuesta: "si" }] }];
  const m = informe(e, ordenar(e), HOY), l = m.porFuente.map((x) => [x.fuente, x.propia, x.sin, x.mueve].map((t) => t.replace("\u00a0", " "))).sort(); assert.deepEqual(l, [["Dos", "100.0 %", "50.0 %", "+25.0"], ["Uno", "50.0 %", "100.0 %", "\u221225.0"]]);
  assert.match(bienArmado(escribirInforme(m, HOY))["word/document.xml"], /Efecto de cada fuente en la cifra/); assert.equal(informe(e, ordenar(e), HOY, ["fuentes"]).porFuente.length, 0);
});
test("índice del Word: un enlace por título, cada uno con su destino y sin número de página", () => {
  const M = informe(ESTUDIO_EJEMPLO, ordenar(ESTUDIO_EJEMPLO), "2026-12-31"), x = strFromU8(unzipSync(escribirInforme(M, "2026-12-31"))["word/document.xml"]);
  const enlaces = [...x.matchAll(/<w:hyperlink w:anchor="([^"]+)".*?<\/w:hyperlink>/g)], titulos = [...x.matchAll(/<w:p><w:pPr><w:pStyle w:val="Ttulo1"\/>.*?<\/w:p>/g)].map(([t]) => [t.match(/w:name="([^"]+)"/)[1], t.replace(/<[^>]+>/g, "")]);
  assert.ok(titulos.length > 5); assert.deepEqual(enlaces.map((m) => [m[1], m[0].replace(/<[^>]+>/g, "")]), titulos); assert.equal(titulos[0][1], "Resumen ejecutivo"); assert.equal(new Set(titulos.map(([id]) => id)).size, titulos.length);
  assert.equal(x.match(/fldCharType="begin"/g).length, x.match(/fldCharType="end"/g).length); assert.doesNotMatch(x, /<!--/); assert.match(x, /TOC \\o "1-1" \\h/);
});

test("presentación: un cruce con más de 12 categorías va solo en su tabla", () => {
  const f = (n) => ({ nombre: "Zona", filas: Array(n).fill(0) }), M = { indicadores: [1, 2], panorama: [{ cruce: "Zona" }] };
  assert.deepEqual([soloEnTabla(M, f(12)), soloEnTabla(M, f(13)), soloEnTabla({ ...M, panorama: [] }, f(13)), soloEnTabla({ ...M, indicadores: [1, 2, 3, 4, 5] }, f(3))], [false, true, false, true]);
});

test("informe: con muchos indicadores, cada uno va en una fila y no se pierde ninguna cifra", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO), deBase = e.indicadores; e.indicadores = [0, 1, 2].flatMap((k) => deBase.map((i) => ({ ...structuredClone(i), id: `${i.id}${k || ""}`, nombre: `${i.nombre}${k ? `, copia ${k}` : ""}` })));
  e.informe = { ...e.informe, numerar: true, textos: {}, comentarios: { [`${deBase[1].id}2`]: "Un comentario" } }; const n = e.indicadores.length, m = informe(e, ordenar(e), HOY); assert.equal(n, 12);
  const P = m.panorama.find((x) => x.filas.length === 6), [t, ...mas] = tablasDePanorama(P); assert.equal(mas.length, 0); assert.equal(t.filas.length, 13); assert.deepEqual(t.filas[0], ["Indicador", ...P.filas.map((f) => f.nombre), "Total"]);
  const partes = tablasDePanorama(P, 5); assert.deepEqual(partes.map((x) => [x.filas.length, x.parte]), [[5, ", 1 de 3"], [5, ", 2 de 3"], [5, ", 3 de 3"]]);
  partes.flatMap((x) => x.filas.slice(1)).forEach((f, i) => { const x = P.indicadores[i]; assert.ok(f[0].startsWith(x.indicador)); P.filas.forEach((q, c) => assert.ok(q.celdas[i] ? f[c + 1].startsWith(x.pc(q.celdas[i].v.cifra)) : f[c + 1] === "Sin dato")); assert.ok(f.at(-1).startsWith(x.pc(x.ultima.cifra))); });
  partes.forEach((x, p) => { for (let i = 1; i < 5; i++) for (let c = 1; c < 7; c++) assert.equal(Boolean(x.fondo(i, c)), Boolean(P.filas[c - 1].celdas[p * 4 + i - 1]?.nivel)); assert.equal(x.fondo(1, 7), ""); assert.equal(x.fondo(0, 1), ""); });
  // Solo el comentado tiene lámina propia, con el panel de color de 384 de ancho. Los otros once están en las tablas
  const propias = laminasDe(m, HOY).map((l) => JSON.stringify(l)).filter((l) => l.includes('"w":384,')); assert.ok(propias.length >= 1); assert.ok(propias.every((l) => l.includes(`${deBase[1].nombre}, copia 2`)));
  const w = bienArmado(escribirInforme(m, HOY))["word/document.xml"], lista = w.match(/<w:hyperlink w:anchor="_TocN\d+"[^>]*><w:r><w:t>Tabla /g).length, todas = w.match(/SEQ Tabla /g).length;
  assert.match(w, /12 indicadores<\/w:t>/); assert.ok(todas > 40 && lista < todas); assert.match(w, /Las tablas de los anexos no están en esta lista/); assert.match(w, /\\c "Tabla" \\b CuerpoDelInforme/); assert.equal(w.match(/w:name="CuerpoDelInforme"/g).length, 1); assert.equal(w.match(/w:id="8999"/g).length, 2); assert.doesNotMatch(w, /<!--/);
  assert.ok(m.limitaciones.some((x) => /^Todos los indicadores, salvo estos: /.test(x)), "los añadidos después de fijar son 8 de 12"); bienArmado(escribirPresentacion(m, HOY)); assert.match(escribirLectura(m, HOY), /Todos los indicadores, cierre/);
});
test("presentación: una tabla que crece no tapa el texto que lleva debajo", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO); e.indicadores = e.indicadores.slice(0, 1); e.fuentes.filter((f) => f.medicion === "cierre").forEach((f) => { f.filas = f.filas.slice(3); });
  const m = informe(e, ordenar(e), HOY); assert.ok(m.mismos.solos.length); let vistas = 0; // hay casos en una sola medición: la lámina de casos en ambas lleva una nota debajo
  for (const l of laminasDe(m, HOY)) for (const z of l) if (z.clase === "tabla") for (const t of l) if (t.clase === "texto" && t.y > z.y) { vistas++; assert.ok(t.y >= z.y + z.h, `${z.filas[0]}: la tabla llega a ${z.y + z.h} y el texto empieza en ${t.y}`); }
  assert.ok(vistas);
});
