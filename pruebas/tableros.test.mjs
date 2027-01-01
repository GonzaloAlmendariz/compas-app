// Tableros: el automático y los propios. Las cifras se comprueban con seis registros contados a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { revisarEstudio } from "../src/datos/almacen.js";
import { escribirTablero, presentacionDeTablero } from "../src/datos/tablero-pptx.js";
import { REPARTO, TIEMPO, baseDe, cifraDe, cuadro, cuadroCon } from "../src/dominio/medicion/cuadros.js";
import { renombrar } from "../src/dominio/medicion/editar.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { porPregunta } from "../src/dominio/medicion/por-pregunta.js";
import { renombrarRespuesta, tablerosValidos } from "../src/dominio/medicion/tableros-guardados.js";
import { automatico, conCuadro, desdeAutomatico, llevar, mover, moverSeccion, nombreLibre, sinCuadro, sugerencias } from "../src/dominio/medicion/tableros.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { ESTUDIO_SATISFACCION } from "../src/ejemplo/satisfaccion.js";
import { ESTUDIO_TALLERES } from "../src/ejemplo/talleres.js";
import { ESTUDIO_TEATRO } from "../src/ejemplo/teatro.js";
import { abrirApp } from "./navegador.mjs";

const opciones = (...r) => r.map((rotulo) => ({ valor: rotulo.toLowerCase(), rotulo })), comun = { ayuda: "", conserva: true };
const FILAS = [["2026-10-05", "norte", "si", 5], ["2026-10-20", "sur", "no", 2], ["2026-11-03", "norte", "si", 4], ["2026-11-10", "norte", "no", ""], ["2026-11-24", "sur", "si", 3], ["2026-12-01", "sur", "", 4]], CAMPOS = ["fecha", "sede", "gusta", "nota"];
/** Seis visitas inventadas: 2 en octubre, 3 en noviembre y 1 en diciembre. */
const visitas = (x = {}) => ({ ...ESTUDIO_SATISFACCION, nombre: "Visitas", uno: "visita", varios: "visitas", control: [], indicadores: [],
  variables: [ESTUDIO_SATISFACCION.variables[0], { ...ESTUDIO_SATISFACCION.variables[1], minimo: 46000 }, { ...comun, id: "sede", clase: "opciones", cruce: true, nombre: "Sede", pregunta: "¿Qué sede?", opciones: opciones("Norte", "Sur") }, { ...comun, id: "gusta", clase: "opciones", nombre: "Le gustó", pregunta: "¿Le gustó?", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] }, { ...comun, id: "nota", clase: "entero", nombre: "Nota", pregunta: "¿Qué nota le pone?", minimo: 1, maximo: 5 }],
  fuentes: [{ id: "f", nombre: "Visitas", archivo: "v.csv", cargada: "2026-12-05", medicion: "registro", preguntas: {}, sinOpciones: {}, columnas: Object.fromEntries(["codigo", ...CAMPOS].map((c) => [c, c])), filas: FILAS.map((f, k) => ({ codigo: `V-${k + 1}`, ...Object.fromEntries(CAMPOS.map((c, j) => [c, f[j]])) })) }], ...x });
const e = visitas(), orden = ordenar(e), op = { medicion: "registro" }, ver = (b) => cuadro(e, orden, cuadroCon(e, b), op), r1 = (l) => l.map((f) => f.map((v) => (v === null ? null : Math.round(v * 10) / 10))), contador = () => { let n = 0; return () => `n${++n}`; };

test("cuadros: el reparto de una pregunta va sobre quienes respondieron. 3 de 5 son 60 %", () => {
  const x = ver({ clase: "pregunta", de: "gusta" }); assert.deepEqual([x.eje.map((p) => p.nombre), x.valores, x.cuantos, x.casos], [["Sí", "No"], [[60], [40]], [[3], [2]], [[5], [5]]]); assert.equal(baseDe(x), "5 con dato, 1 sin dato o por revisar");
});
test("cuadros: una cifra es la de su cuenta. (5 + 2 + 4 + 3 + 4) ÷ 5 = 3.6", () => {
  const x = ver({ clase: "pregunta", de: "nota", cuenta: "promedio" }); assert.equal(x.forma, "cifra"); assert.equal(x.total.cifra, 3.6); assert.match(baseDe(x), /^5 con dato/);
  assert.equal(ver({ clase: "pregunta", de: "nota", cuenta: "suma" }).total.cifra, 18); assert.equal(ver({ clase: "pregunta", de: "nota", cuenta: "mediana" }).total.cifra, 4); // 2, 3, 4, 4, 5
  assert.deepEqual(cifraDe(ver({ clase: "registros" })), { cifra: "6", unidad: "" });
});
test("cuadros: por mes, lo que se cuenta se acumula o va por separado", () => {
  const b = { ...cuadroCon(e, { clase: "registros" }), por: TIEMPO, paso: "mes" }, x = cuadro(e, orden, b, op); assert.deepEqual([x.valores, x.nuevos, x.forma], [[[2], [5], [6]], [2, 3, 1], "columnas"]);
  assert.deepEqual(cuadro(e, orden, { ...b, acumula: false }, op).valores, [[2], [3], [1]]);
  assert.deepEqual(r1(cuadro(e, orden, { ...cuadroCon(e, { clase: "pregunta", de: "nota", cuenta: "promedio" }), por: TIEMPO, paso: "mes" }, op).valores), [[3.5], [3.5], [4]]); // (5 + 2) ÷ 2, (4 + 3) ÷ 2 y 4
});
test("cuadros: dos sedes comparadas llevan su serie, y un mes sin registros no es un promedio de cero", () => {
  const b = { ...cuadroCon(e, { clase: "registros" }), por: TIEMPO, paso: "mes", serie: "sede", acumula: false }, x = cuadro(e, orden, b, op); assert.deepEqual([x.series, x.valores], [["Norte", "Sur"], [[1, 1], [2, 1], [0, 1]]]);
  const y = cuadro(e, orden, { ...cuadroCon(e, { clase: "pregunta", de: "nota", cuenta: "promedio" }), por: TIEMPO, paso: "mes", serie: "sede" }, op); assert.deepEqual(y.valores.at(-1), [null, 4]);
});
test("cuadros: las respuestas separadas por sede suman 100 en cada una", () => {
  const x = cuadro(e, orden, { ...cuadroCon(e, { clase: "pregunta", de: "gusta" }), por: "sede" }, op); assert.equal(x.forma, "apiladas"); assert.deepEqual(r1(x.valores), [[66.7, 33.3], [50, 50]]); assert.deepEqual(x.eje.map((p) => p.n), [3, 2]);
  const y = cuadro(e, orden, { ...cuadroCon(e, { clase: "pregunta", de: "gusta" }), solo: { id: "sede", nombre: "Norte" } }, op); assert.deepEqual(r1(y.valores), [[66.7], [33.3]]); assert.match(baseDe(y), /solo "Norte"/);
});
test("cuadros: uno que perdió su dato lo dice y no detiene a los demás", () => {
  assert.match(ver({ clase: "pregunta", de: "gusta" }).titulo, /Le gustó/); for (const b of [{ clase: "pregunta", de: "ya_no", cuenta: REPARTO }, { clase: "indicador", de: "ya_no", cuenta: "" }]) assert.ok(cuadro(e, orden, b, op).falta);
});
test("cuadros: con un filtro, la cifra no se compara con la meta del total", () => {
  const T = ESTUDIO_TALLERES, o = ordenar(T), b = { clase: "indicador", de: T.indicadores[0].id, cuenta: "" }, x = cuadro(T, o, b, op), y = cuadro(T, o, b, { ...op, filtro: { id: "distrito", nombre: "Quilla" } }); assert.deepEqual([x.total.cifra, x.meta, y.total.cifra, y.meta], [58, 80, 12, null]); assert.match(baseDe(y), /la meta es del total/i);
});
test("automático: coincide con los resultados por pregunta en todos los ejemplos", () => {
  for (const s of [ESTUDIO_TALLERES, ESTUDIO_SATISFACCION, ESTUDIO_TEATRO, ESTUDIO_EJEMPLO]) {
    const o = ordenar(s), a = automatico(s, o); assert.ok(a.principal.length && a.respuestas.length); const m = a.t.medicion, r = porPregunta(s, o, m); let n = 0;
    for (const b of a.respuestas) { const x = cuadro(s, o, b, { medicion: m }), q = r.preguntas.find((p) => p.v.id === b.de); assert.ok(!x.falta); if (q?.partes) { assert.deepEqual(x.cuantos.map((c) => c[0]), q.partes.map((p) => p.n)); n++; } }
    assert.ok(n > 0 || a.respuestas.length, s.nombre);
  }
});
test("automático: sin indicadores van los registros y lo que resume la encuesta; con uno, va primero", () => {
  const de = (x) => automatico(x, ordenar(x)).principal.map((b) => `${b.clase} ${b.de} ${b.cuenta}`); assert.deepEqual(de(e), ["registros  registros", "pregunta gusta porcentaje", "pregunta nota promedio"]);
  const i = { ...ESTUDIO_TALLERES.indicadores[0], id: "i", nombre: "Visitas hechas", cond: [], base: [], meta: 10 }; assert.equal(de(visitas({ indicadores: [i] }))[0], "indicador i "); assert.equal(de(ESTUDIO_TALLERES).length, 5);
});
test("automático: una puntuación con sus extremos va primero, dice sobre cuánto, y los registros la siguen", () => {
  const s = visitas(); s.variables = s.variables.map((v) => (v.id === "nota" ? { ...v, minimo: 0, maximo: 10, unidad: "", forma: "barra" } : v)); const o = ordenar(s), l = automatico(s, o).principal; assert.deepEqual(l.map((b) => b.de || b.clase), ["nota", "registros", "gusta"]); assert.equal(l[0].por, TIEMPO);
  assert.deepEqual(cifraDe(cuadro(s, o, l[0], op)), { cifra: "3.6", unidad: "de 10 puntos" }); // (5 + 2 + 4 + 3 + 4) ÷ 5
  assert.deepEqual(automatico(ESTUDIO_TEATRO, ordenar(ESTUDIO_TEATRO)).principal.slice(0, 2).map((b) => b.cuenta), ["puntos", "registros"]);
});
test("propio: lo de cada periodo y lo acumulado se ofrecen con nombres distintos", () => {
  const l = sugerencias(e, orden, { clase: "registros" }, op), de = (f) => cuadro(e, orden, l.find((x) => x.frase === f).cuadro, op).valores.map((v) => v[0]); assert.deepEqual([de("Por semana"), de("Acumulado por semana")], [[1, 0, 1, 0, 1, 1, 0, 1, 1], [1, 1, 2, 2, 3, 4, 4, 5, 6]]); // de la semana del 5 oct a la del 30 nov
});
test("propio: la copia del automático trae lo mismo, con una cifra en grande, y cada cuadro tiene su identificador", () => {
  const a = automatico(ESTUDIO_TEATRO, ordenar(ESTUDIO_TEATRO)), s = desdeAutomatico(a, contador()), ids = s.flatMap((x) => [x.id, ...x.cuadros.map((b) => b.id)]); assert.equal(new Set(ids).size, ids.length); assert.ok(tablerosValidos([{ id: "t", nombre: "x", secciones: s }]));
  assert.ok(s[0].destaca); assert.equal(s[0].cuadros[0].de, a.principal[0].de); assert.equal(s.at(-1).cuadros.length, a.respuestas.length); assert.ok(a.principal.every((b) => s.some((x) => x.cuadros.some((c) => c.de === b.de && c.cuenta === b.cuenta))));
});
test("propio: mover, llevar y quitar conservan el resto", () => {
  const s = [{ id: "a", cuadros: [{ id: "1" }, { id: "2" }, { id: "3" }] }, { id: "b", cuadros: [{ id: "4" }] }], v = (l) => l.map((x) => x.cuadros.map((b) => b.id).join("")).join("|");
  assert.equal(v(mover(s, "1", 1)), "213|4"); assert.equal(v(mover(s, "3", 1)), "12|34"); assert.equal(v(mover(s, "4", -1)), "1234|"); assert.equal(mover(s, "1", -1), null); assert.equal(v(llevar(s, "3", "a", "1")), "312|4"); assert.equal(v(llevar(s, "1", "a", "3")), "231|4"); assert.equal(v(llevar(s, "4", "a")), "1234|"); assert.equal(v(sinCuadro(s, "2")), "13|4"); assert.equal(v(conCuadro(s, "a", { id: "9" }, "1")), "1923|4"); assert.equal(moverSeccion(s, "b", -1)[0].id, "b"); assert.equal(moverSeccion(s, "a", -1), null);
  assert.equal(nombreLibre({ tableros: [{ nombre: "Mi tablero" }] }), "Mi tablero 2");
});
test("propio: las vistas que se ofrecen siempre tienen un resultado", () => {
  for (const s of [e, ESTUDIO_TALLERES]) { const o = ordenar(s); for (const d of [{ clase: "registros" }, ...s.indicadores.map((i) => ({ clase: "indicador", de: i.id })), { clase: "pregunta", de: s.variables.find((v) => v.clase === "opciones").id }]) { const l = sugerencias(s, o, d, op); assert.ok(l.length > 1); assert.equal(new Set(l.map((x) => x.frase)).size, l.length); for (const { cuadro: b } of l) assert.ok(!cuadro(s, o, b, op).falta); } }
});
test("propio: sigue el cambio de nombre de una pregunta y de una respuesta", () => {
  const T = [{ id: "t", nombre: "x", secciones: [{ id: "s", titulo: "", columnas: 3, cuadros: [{ id: "c", clase: "pregunta", de: "gusta", cuenta: "porcentaje", vals: ["si"], por: "sede" }] }] }]; assert.deepEqual(renombrarRespuesta(T, "gusta", "si", "claro")[0].secciones[0].cuadros[0].vals, ["claro"]);
  assert.equal(tablerosValidos([{ id: "t", secciones: [{ id: "s", columnas: 9, cuadros: [] }] }]), false); assert.equal(tablerosValidos("x"), false); const x = renombrar({ ...e, tableros: T }, "gusta", "agrada"); assert.equal(x.tableros[0].secciones[0].cuadros[0].de, "agrada"); assert.equal(renombrar({ ...e, tableros: T }, "sede", "local").tableros[0].secciones[0].cuadros[0].por, "local"); assert.ok(revisarEstudio({ ...e, tableros: T })); assert.throws(() => revisarEstudio({ ...e, tableros: [{}] }));
});
test("presentación: cada fila es una lámina, con gráficos que se editan", () => {
  const T = { id: "t", nombre: "Comité", secciones: [...desdeAutomatico(automatico(e, orden), contador()), { id: "z", titulo: "Notas", columnas: 1, cuadros: [{ id: "x", clase: "texto", titulo: "Lo que sigue", texto: "Abrir los domingos" }] }] }, { laminas } = presentacionDeTablero(e, orden, T, op, "2027-01-01");
  const z = unzipSync(escribirTablero(e, orden, T, op, "2027-01-01")), hojas = Object.keys(z).filter((n) => /slides\/slide\d+\.xml$/.test(n)), todo = hojas.map((n) => strFromU8(z[n])).join(" "); assert.equal(hojas.length, laminas.length); assert.match(todo, /Comité/); assert.match(todo, /Abrir los domingos/); assert.ok(Object.keys(z).filter((n) => /charts\/chart\d+\.xml$/.test(n)).length >= 4); assert.doesNotMatch(todo, /undefined|NaN/);
});
test("pantalla: se crea uno desde el automático, se cambia, se añade un cuadro y se deshace", async () => {
  const a = await abrirApp({ hash: "#tablero", ejemplo: "teatro" }), T = () => a.trabajo()?.estudio.tableros ?? []; assert.match(a.texto(".principal__cifra"), /Satisfacción con la obra.*4\.0/); assert.equal(T().length, 0);
  await a.pulsar("Crear tablero"); await a.escribir("Nombre", "Comité"); await a.pulsar("Crear tablero", a.d.querySelector("dialog")); assert.equal(T()[0].nombre, "Comité"); assert.equal(a.w.location.hash, `#tablero-${T()[0].id}`); const n = a.d.querySelectorAll(".celda-t").length; assert.ok(n > 8);
  await a.pulsar("Editar"); await a.pulsar('Cambiar "Función"'); await a.escribir("Título", "Horario"); await a.pulsar("Terminar"); assert.match(a.texto(".vista--tablero"), /Horario/); assert.ok(T()[0].secciones.some((s) => s.cuadros.some((b) => b.titulo === "Horario")));
  await a.pulsar("Editar"); await a.pulsar("Agregar cuadro"); await a.pulsar("Edad", a.d.querySelector("dialog")); await a.pulsar(a.d.querySelector(".ofrecido")); assert.equal(T()[0].secciones.flatMap((s) => s.cuadros).length, n + 1); await a.pulsar("Deshacer"); assert.equal(T()[0].secciones.flatMap((s) => s.cuadros).length, n);
  await a.pulsar("Terminar"); await a.pulsar("Automático"); assert.equal(a.w.location.hash, "#tablero"); assert.match(a.texto(".principal__otras"), /Asistentes ?157/); assert.deepEqual(a.errores, []); a.w.close();
});
