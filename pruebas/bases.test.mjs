// Bases relacionadas por un código. Las cuentas de cada prueba están hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { conBase, conBase as relacionarCon, corregirLiga, parecidoEn, proponerLiga, relacionarArchivo, sinBase, uniones } from "../src/dominio/medicion/bases.js";
import { cuenta, enFormulario, necesarias, preguntasDelIndicador, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { renombrar, retirarVariable } from "../src/dominio/medicion/editar.js";
import { calcular, contar, cruzar, efectos, efectoFuentes } from "../src/dominio/medicion/indicador.js";
import { ordenar, porResolver, revision } from "../src/dominio/medicion/ordenar.js";
import { porPeriodo } from "../src/dominio/medicion/tablero.js";
import { calculosDe, xlsform } from "../src/dominio/medicion/xlsform.js";
import { cambiosDesdeCopia, cambiosDesdeEntrega, expediente, registrarCopia, registrarEntrega } from "../src/dominio/medicion/entregas.js";
import { armarFuente } from "../src/datos/fuentes.js";
import { empacar } from "../src/datos/paquete.js";
import { revisarEstudio } from "../src/datos/almacen.js";
import { unirCopia } from "../src/dominio/medicion/unir.js";
import { tocadas } from "../src/dominio/medicion/fijados.js";
import { abrirApp } from "./navegador.mjs";
import { evolucionDe } from "../src/dominio/medicion/informe-periodos.js";

const op = (...l) => l.map((rotulo) => ({ valor: rotulo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), rotulo }));
const ind = (id, tipo, x) => ({ id, nombre: id, origen: "Equipo técnico", meta: null, tipo, une: "todas", cond: [], base: [], num: null, den: null, ...x });
// Ocho asistencias. P-07 no está en la lista de personas y la última no dice quién fue
const ASISTENCIAS = [["2026-07-03", "Riego", "P-01"], ["2026-07-10", "Riego", "p 1"], ["2026-07-17", "Siembra", "P-02"], ["2026-08-04", "Riego", "P-03"], ["2026-08-11", "Riego", "P-02"], ["2026-08-18", "Siembra", "P-04"], ["2026-08-25", "Riego", "P-07"], ["2026-09-01", "Riego", ""]];
const PERSONAS = [["P-01", "Mujer", 34], ["P-02", "Hombre", 51], ["P-03", "mujeres", 28], ["P-04", "Mujer", ""], ["P-05", "Mujer", 60]];
function estudio(indicadores, x = {}) {
  const e = {
    nombre: "Asistencias", semilla: "s", revisor: "Ana", continuo: true, uno: "asistencia", varios: "asistencias", secciones: [], padron: [], pedidos: [], valores: {}, repetidos: {}, fijada: null, indicadores,
    variables: [{ id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "", prefijo: "", cifras: 0, auto: true },
      { id: "fecha", clase: "entero", fecha: true, nombre: "Fecha", pregunta: "¿Qué día fue?", minimo: 46023, maximo: 46387 },
      { id: "tema", clase: "opciones", nombre: "Tema", pregunta: "¿Qué tema?", opciones: op("Riego", "Siembra") },
      { id: "persona", clase: "codigo", enlaza: true, nombre: "Código de persona", pregunta: "¿Quién asistió?", prefijo: "P", cifras: 2 }],
    fuentes: [{ id: "lista", nombre: "Lista", archivo: "lista.xlsx", cargada: "2026-12-01", medicion: "registro", preguntas: {}, sinOpciones: {}, columnas: { codigo: "_uuid", fecha: "fecha", tema: "tema", persona: "persona" }, filas: ASISTENCIAS.map(([fecha, tema, persona], k) => ({ codigo: `a${k}`, fecha, tema, persona })) }],
  };
  const r = relacionarCon(e, { nombre: "Personas", uno: "persona", varios: "personas", liga: "persona", prefijo: "P", cifras: 2,
    variables: [{ id: "sexo", clase: "opciones", nombre: "Sexo", pregunta: "", cruce: true, opciones: op("Mujer", "Hombre") }, { id: "edad", clase: "entero", nombre: "Edad", pregunta: "", minimo: 0, maximo: 100, unidad: "años", tramos: [0] }],
    fuente: { nombre: "Personas", archivo: "personas.xlsx", cargada: "2026-12-01", preguntas: {}, sinOpciones: {}, columnas: { personas_codigo: "ID", sexo: "SEXO", edad: "EDAD" }, filas: PERSONAS.map(([personas_codigo, sexo, edad]) => ({ personas_codigo, sexo, edad })) } });
  return { ...r.e, bases: r.bases, ...x };
}
const con = (i) => { const e = estudio([i]); return [e, ordenar(e)]; };
const M = "registro";

test("lo que dice la otra base se usa como una pregunta más", () => {
  // Mujeres: P-01 dos veces. P-03 dice "mujeres", por decidir. P-04 una. Hombre: P-02 dos veces. Sin conocer: P-03, P-07 y la que no dice quién
  const [e, o] = con(ind("i_1", "porcentaje", { cond: [{ id: "c", v: "sexo", vals: ["mujer"] }] })), c = calcular(e, o, M);
  assert.equal(c.si, 3); assert.equal(c.conDato, 5); assert.equal(c.total, 8);
  assert.equal(c.cifra, 60); // 3 de 5
  assert.equal(c.minimo, 37.5); assert.equal(c.maximo, 75); // 3 de 8 y 6 de 8
  assert.deepEqual(validarEstandar(e), []);
});
test("quien no figura en la otra base entra en el rango de un promedio y no vale cero", () => {
  // 34, 34, 51, 28, 51 suman 198. Faltan P-04 sin edad, P-07 y la que no dice quién: de 0 a 100 cada una
  const [e, o] = con(ind("i_1", "promedio", { num: "edad" })), c = calcular(e, o, M);
  assert.equal(c.cifra, 198 / 5); assert.equal(c.minimo, 198 / 8); assert.equal(c.maximo, 498 / 8);
});
test("la otra base no añade ni repite registros", () => {
  const [, o] = con(ind("i_1", "conteo")); assert.equal(o.registros.length, 8);
});
test("un cruce por algo de la otra base", () => {
  const [e, o] = con(ind("i_1", "conteo")), l = cruzar(e, o, M, "sexo");
  assert.deepEqual(l.map((x) => [x.nombre, x.cifra]), [["Mujer", 3], ["Hombre", 2], [null, 3]]);
});
test("cuenta personas y no asistencias", () => {
  // Seguras: P-01, P-02, P-03 y P-04. P-07 no está en la lista y puede ser otra mal escrita; la que no dice quién, también: hasta 6
  const [e, o] = con(ind("i_1", "conteo", { distintos: "persona" })), c = calcular(e, o, M);
  assert.equal(c.cifra, 4); assert.equal(c.minimo, 4); assert.equal(c.maximo, 6); assert.equal(c.si, 6); assert.equal(c.pendientes, 2); assert.equal(c.sinDato, 0);
  const r = { ...e, sueltos: { "personas|p-07": { autor: "Ana", fecha: "2026-12-01", motivo: "Se inscribió después" } } }, x = calcular(r, ordenar(r), M); assert.equal(x.cifra, 5); assert.equal(x.minimo, 5); assert.equal(x.maximo, 6); // confirmada, cuenta
  assert.equal(cuenta(e), "Número de personas sin repetir, en asistencias");
  // Mujeres seguras: P-01 y P-04. P-03 y P-07 no se sabe, y la que no dice quién tampoco
  const f = estudio([ind("i_2", "conteo", { distintos: "persona", cond: [{ id: "c", v: "sexo", vals: ["mujer"] }] })]), d = calcular(f, ordenar(f), M);
  assert.equal(d.cifra, 2); assert.equal(d.maximo, 5);
});
test("por periodo, cada persona cuenta una vez en lo acumulado", () => {
  const [e, o] = con(ind("i_1", "conteo", { distintos: "persona" })), p = porPeriodo(e, o.registros, e.indicadores[0], "mes").periodos;
  assert.deepEqual(p.map((x) => x.propia.cifra), [2, 3, null]); // jul: P-01, P-02. ago: P-03, P-02, P-04, y P-07 en duda. set: no dice quién
  assert.deepEqual(p.map((x) => x.acumulada.cifra), [2, 4, 4]); assert.equal(p[2].acumulada.maximo, 6);
});
test("el efecto de una decisión en un conteo sin repetir coincide con volver a calcular", () => {
  const i = ind("i_1", "conteo", { distintos: "persona", cond: [{ id: "c", v: "tema", vals: ["riego"] }] }), e0 = estudio([i]);
  e0.fuentes[0].filas[5].tema = "Regadío"; e0.valores = { "tema|lista|=regadio": { valor: "riego", autor: "Ana", fecha: "2026-12-01", motivo: "x" } };
  const o = ordenar(e0), x = efectos(e0, o, M).find((y) => y.tipo === "valor" && y.nombre === '"Regadío"');
  const otra = { ...e0, valores: { "tema|lista|=regadio": { valor: "siembra", autor: "Ana", fecha: "2026-12-01", motivo: "x" } } };
  assert.equal(calcular(e0, o, M).cifra, 4); assert.equal(calcular(otra, ordenar(otra), M).cifra, 3); // riego: P-01, P-03, P-02, y P-04 solo si "Regadío" es riego
  assert.equal(x.minimo, 3);
});
test("sin una fuente, un conteo sin repetir no resta dos veces a la misma persona", () => {
  const e = estudio([ind("i_1", "conteo", { distintos: "persona" })]);
  e.fuentes = [...e.fuentes, { ...e.fuentes[0], id: "otra", nombre: "Otra", filas: [{ codigo: "b1", fecha: "2026-09-02", tema: "Riego", persona: "P-01" }, { codigo: "b2", fecha: "2026-09-02", tema: "Riego", persona: "P-05" }] }];
  const x = efectoFuentes(e, ordenar(e), M).find((y) => y.fuente.id === "otra");
  assert.equal(x.propia.cifra, 2); assert.equal(x.sin.cifra, 4); assert.equal(x.mueve, 1); // solo P-05 es nueva
});
test("los valores de la otra base van a revisión y su decisión mueve la cifra", () => {
  const [e, o] = con(ind("i_1", "porcentaje", { cond: [{ id: "c", v: "sexo", vals: ["mujer"] }] })), l = revision(e, o).pendientes.find((x) => x.crudo === "mujeres");
  assert.equal(l.variable.id, "sexo");
  const y = { ...e, valores: { [l.clave]: { valor: "mujer", autor: "Ana", fecha: "2026-12-01", motivo: "Es lo mismo" } } }, c = calcular(y, ordenar(y), M);
  assert.equal(c.si, 4); assert.equal(c.conDato, 6);
});
test("dice qué códigos no se encuentran, propone el parecido y corrige sin tocar lo que llegó", () => {
  const [e, o] = con(ind("i_1", "conteo")), [u] = uniones(e, o);
  assert.equal(u.unidos, 6); assert.equal(u.sinCodigo, 1); assert.equal(u.casos, 5); assert.deepEqual(u.sinUso, ["P-05"]);
  assert.deepEqual(u.sueltos.map((x) => [x.codigo, x.registros.length]), [["P-07", 1]]);
  const f = { ...e, ...corregirLiga(e, u.sueltos[0], "P-05", { autor: "Ana", fecha: "2026-12-01", motivo: "Se leyó mal" }) }, [v] = uniones(f, ordenar(f));
  assert.equal(v.sueltos.length, 0); assert.equal(v.unidos, 7); assert.equal(f.fuentes[0].filas[6].persona, "P-07");
});
test("un código revisado que no está en la otra base queda como dato que falta, sin esperar a nadie", () => {
  const i = ind("i_1", "porcentaje", { cond: [{ id: "c", v: "sexo", vals: ["mujer"] }] }), e = estudio([i], { sueltos: { "personas|p-07": { autor: "Ana", fecha: "2026-12-01", motivo: "No se inscribió" } } }), c = calcular(e, ordenar(e), M);
  assert.equal(c.pendientes, 3); assert.equal(c.sinDato, 1);
});
test("propone el código parecido solo si es uno", () => {
  assert.equal(parecidoEn("P-0021", ["P-0012", "P-0099"]).codigo, "P-0012");
  assert.equal(parecidoEn("LM 014", ["LM-014", "LM-015"]).codigo, "LM-014");
  assert.equal(parecidoEn("P-0001", ["P-0010", "P-0100"])?.codigo ?? null, "P-0010");
  assert.equal(parecidoEn("ABC-771", ["ABC-772", "ABC-773"]), null);
});
test("encuentra qué columna del archivo lleva el código", () => {
  const e = estudio([ind("i_1", "conteo")]), sin = { ...e, bases: [], variables: e.variables.filter((v) => !v.base) };
  const l = proponerLiga(sin, { filas: [["N°", "ID", "SEXO"], [1, "P-01", "Mujer"], [2, "P-02", "Hombre"], [3, "P-03", "Mujer"]] });
  assert.deepEqual([l[0].columna, l[0].variable, l[0].comunes, l[0].unidos], ["ID", "persona", 3, 5]);
});
test("también se relaciona por una respuesta, como el tema", () => {
  const e = estudio([ind("i_1", "suma", { num: "horas" })]), r = conBase(e, { nombre: "Temas", uno: "tema", varios: "temas", liga: "tema", variables: [{ id: "horas", clase: "entero", nombre: "Horas", pregunta: "", minimo: 0, maximo: 10, unidad: "horas", tramos: [0] }],
    fuente: { nombre: "Temas", archivo: "t.xlsx", cargada: "2026-12-01", preguntas: {}, sinOpciones: {}, columnas: { temas_codigo: "Tema", horas: "Horas" }, filas: [{ temas_codigo: "RIEGO", horas: 3 }, { temas_codigo: "Siembra", horas: 2 }] } }), f = { ...r.e, bases: r.bases };
  assert.equal(calcular(f, ordenar(f), M).cifra, 6 * 3 + 2 * 2);
});
test("lo que viene de otra base no se pregunta en el formulario ni se calcula en él", () => {
  const i = ind("i_1", "porcentaje", { cond: [{ id: "c", v: "sexo", vals: ["mujer"] }] }), e = estudio([i, ind("i_2", "conteo", { cond: [{ id: "c", v: "tema", vals: ["riego"] }] })]);
  assert.deepEqual(enFormulario(e).map((v) => v.id), ["codigo", "fecha", "tema", "persona"]);
  assert.deepEqual(calculosDe(e, i), []); assert.equal(calculosDe(e, e.indicadores[1]).length, 1);
  assert.ok(!JSON.stringify(xlsform(e, "1")).includes("${sexo}"));
  assert.deepEqual([...necesarias(e, i)], ["sexo", "persona"]); assert.deepEqual(preguntasDelIndicador(e, i).map((v) => v.id), ["persona"]);
});
test("la relación sigue al cambio de nombre y se va con su código", () => {
  const e = estudio([ind("i_1", "conteo", { distintos: "persona" })]), r = renombrar(e, "persona", "quien");
  assert.equal(r.bases[0].liga, "quien"); assert.equal(r.indicadores[0].distintos, "quien");
  const s = retirarVariable(e, "persona"); assert.deepEqual(s.bases, []); assert.ok(!s.variables.some((v) => v.base)); assert.equal(s.indicadores[0].distintos, undefined);
});
test("un estudio sin bases calcula igual que antes", () => {
  const e = estudio([ind("i_1", "conteo")]); delete e.bases; e.variables = e.variables.filter((v) => !v.base && !v.enlaza);
  assert.equal(contar(e, ordenar(e).registros).cifra, 8);
});

test("se guarda comprimido y vuelve igual, con sus bases", () => {
  const e = estudio([ind("i", "conteo", {})]), b = e.bases[0], muchas = Array.from({ length: 300 }, (_, k) => ({ ...b.fuentes[0].filas[0], [`${b.id}_codigo`]: `X-${k}` })), g = { ...e, bases: [{ ...b, fuentes: [{ ...b.fuentes[0], filas: muchas }] }] };
  const p = empacar(g); assert.equal(p.bases[0].fuentes[0].filas, undefined); assert.equal(p.fuentes, g.fuentes);
  const v = revisarEstudio(JSON.parse(JSON.stringify(p))); assert.equal(v.bases[0].fuentes[0].filas.length, 300); assert.deepEqual(v.bases[0].fuentes[0].filas[7], muchas[7]);
  assert.throws(() => revisarEstudio({ ...e, bases: [{ ...b, liga: "nada" }] }), /base relacionada incompleta/);
  assert.throws(() => revisarEstudio({ ...e, bases: [] }), /base relacionada incompleta/);
});
test("lo que falta relacionar espera en Revisión hasta que alguien lo decide", () => {
  const [e, o] = con(ind("i", "conteo", {})), rev = revision(e, o); assert.equal(rev.sueltos.length, 1); assert.equal(porResolver(rev), rev.pendientes.length + 1);
  const d = { ...e, sueltos: { [rev.sueltos[0].clave]: { autor: "Ana", fecha: "2026-12-31", motivo: "No está inscrita" } } }, r2 = revision(d, ordenar(d)); assert.equal(r2.sueltos.length, 0); assert.equal(r2.revisados.length, 1);
});
test("al unir una copia entra la fuente que la otra persona añadió a la base", () => {
  const e = estudio([ind("i", "conteo", {})]), b = e.bases[0], f = b.fuentes[0], nueva = { ...f, id: "otra_lista", nombre: "Otra lista", archivo: "otra.xlsx", filas: [{ ...f.filas[0], [Object.keys(f.columnas)[0]]: "P-07" }] };
  const otra = { ...e, bases: [{ ...b, fuentes: [f, nueva] }] }, u = unirCopia(e, otra); assert.deepEqual(u.resumen.fuentes, ["Otra lista"]); assert.equal(u.cambio.fuentes.length, e.fuentes.length); assert.equal(u.cambio.bases[0].fuentes.length, 2); assert.equal(u.estandar, false);
});
test("con datos fijados no se cambia la otra base, y sí se puede añadir una nueva", () => {
  const e = { ...estudio([ind("i", "conteo", {})]), fijados: { registro: [{ accion: "fijar", fecha: "2026-12-31", autor: "Ana" }] } }, b = e.bases[0];
  assert.equal(tocadas(e, { ...e, bases: [{ ...b, fuentes: [{ ...b.fuentes[0], filas: b.fuentes[0].filas.slice(1) }] }] }).length, 1);
  assert.equal(tocadas(e, { ...e, bases: [b, { ...b, id: "nueva" }] }).length, 0);
});
test("si se une por una respuesta, el nombre mal escrito se corrige en la otra base", () => {
  const e0 = estudio([ind("i", "conteo", {})]), hoja = { filas: [["TEMA", "HORAS"], ["Riego", 4], ["Siembr", 6]] }, r = relacionarArchivo({ ...e0, bases: [], variables: e0.variables.filter((v) => !v.base) }, armarFuente, { nombre: "Temas", uno: "tema", varios: "temas", liga: "tema", codigo: 0, variables: [{ id: "horas", clase: "entero", nombre: "Horas", pregunta: "HORAS", minimo: 0, maximo: 99 }], columnas: { horas: 1 }, hoja, archivo: "temas.csv", archivoNombre: "temas", cargada: "2026-12-31" });
  const e = { ...e0, ...r.cambio, valores: {} }, [u] = uniones(e, ordenar(e)); // dos sesiones de siembra
  assert.deepEqual([u.unidos, u.sueltos.length, u.sueltos[0].codigo, u.sueltos[0].propuesta.codigo], [6, 1, "Siembra", "SIEMBR"]);
  const d = { ...e, ...corregirLiga(e, u.sueltos[0], "SIEMBR", { autor: "Ana", fecha: "2026-12-31", motivo: "Falta una letra" }) }, o = ordenar(d), [v] = uniones(d, o);
  assert.deepEqual([v.unidos, v.sueltos.length], [8, 0]); assert.deepEqual(o.registros.map((x) => x.valores.horas), [4, 4, 6, 4, 4, 6, 4, 4]); assert.equal(d.fuentes, e.fuentes);
  const s = { ...d, ...sinBase(d, r.base) }; assert.equal(s.bases.length, 0); assert.deepEqual(s.valores, {}); assert.equal(s.variables.some((x) => x.base), false);
});
test("el expediente sin códigos no muestra el de la otra base y permite unir las dos hojas", () => {
  const [e, o] = con(ind("i", "conteo", { distintos: "quien" })), l = e.variables.find((v) => v.enlaza).id, w = l === "quien" ? e : { ...e, indicadores: [{ ...e.indicadores[0], distintos: l }] }, h = expediente(w, w === e ? o : ordenar(w), { semilla: "x" }), de = (n) => h.find((x) => x.nombre === n).filas;
  assert.doesNotMatch(JSON.stringify(h), /P-0\d|p 1/);
  const base = de("base"), j = base[0].indexOf(l), otra = new Set(de(`con_${e.bases[0].id}`).slice(1).map((f) => f[0])); assert.equal(base.slice(1).filter((f) => otra.has(f[j])).length, 6); // ocho asistencias, menos P-07 y la que no trae código
  assert.equal(de("calculo").find((f) => /sin repetir/.test(f[0]))[1].v, 4); // P-01 a P-04. P-07 espera revisión
});

test("pantalla de bases: muestra las dos bases, lo que falta encontrar y lleva a revisarlo", async () => {
  const a = await abrirApp({ hash: "#bases", ejemplo: "asistencias" }), t = a.texto("main");
  assert.match(t, /122 asistencias/); assert.match(t, /32 personas/);
  await a.pulsar(a.boton("Revisar", a.d.querySelector(".bases__hechos")));
  assert.match(a.texto("main"), /Sin encontrar en Personas/); assert.match(a.texto("main"), /P-103/); assert.deepEqual(a.errores, []);
});

test("pantalla de indicadores: un conteo pasa de asistencias a personas, y lo de otra base no se pregunta", async () => {
  const a = await abrirApp({ hash: "#estandar", ejemplo: "asistencias" });
  await a.pulsar(a.boton("Asistencias registradas")); assert.match(a.texto(".editor"), /Número de asistencias/);
  await a.pulsar([...a.d.querySelectorAll(".editor .ranura")].find((x) => /Qué se cuenta/.test(x.getAttribute("aria-label"))));
  await a.pulsar(a.boton(/personas sin repetir/, a.d.querySelector(".globo")));
  const nodo = [...a.d.querySelectorAll(".nodo--indicador")].find((x) => /Asistencias registradas/.test(x.textContent)).textContent; assert.match(nodo, /32 personas/); // lo mismo que "Personas que participaron"
  await a.pulsar(a.boton("Preguntas")); const f = a.texto("main");
  assert.match(f, /De Personas: Sexo, Edad y Comunidad\. No se preguntan aquí/); assert.doesNotMatch(a.texto(".telefono"), /edad|sexo/i); assert.deepEqual(a.errores, []);
});

test("en los informes, un conteo sin repetir apila solo a quien aparece por primera vez", () => {
  // jul: P-01 y P-02. ago: P-02, P-03 y P-04, dos nuevas. set: no dice quién
  const [e, o] = con(ind("i_1", "conteo", { distintos: "persona" })), p = evolucionDe({ ...e, informe: { periodo: "mes" } }, o.registros, e.indicadores[0], { desde: 46206, hasta: 46266 });
  assert.deepEqual(p.serie.map((x) => [x.antes, x.nuevo, x.total]), [[0, 2, 2], [2, 2, 4], [4, 0, 4]]); assert.equal(p.serie[1].v.cifra, 3); assert.equal(p.enPaso, "Por primera vez");
});
test("si la base se une por el código del propio registro, las dos hojas llevan el mismo número de caso", () => {
  const e0 = estudio([]), propias = e0.variables.filter((v) => !v.base).map((v) => (v.id === "codigo" ? { ...v, auto: undefined } : v)), hoja = { filas: [["ID", "HORAS"], ["A0", 4], ["A1", 6], ["A99", 2]] };
  const base = { ...e0, bases: [], variables: propias, indicadores: [ind("i_1", "conteo", { distintos: "codigo" }), ind("i_2", "suma", { num: "horas" })] };
  const r = relacionarArchivo(base, armarFuente, { nombre: "Fichas", uno: "ficha", varios: "fichas", liga: "codigo", codigo: 0, variables: [{ id: "horas", clase: "entero", nombre: "Horas", pregunta: "HORAS", minimo: 0, maximo: 99 }], columnas: { horas: 1 }, hoja, archivo: "fichas.csv", archivoNombre: "fichas", cargada: "2026-12-31" });
  const e = { ...base, ...r.cambio }, h = expediente(e, ordenar(e), { sinCodigos: true, semilla: "x" }), de = (n) => h.find((x) => x.nombre === n).filas, horas = de("base")[0].indexOf("horas");
  const otra = new Map(de(`con_${r.base.id}`).slice(1).map((f) => [f[0], f[1]])), unidas = de("base").slice(1).filter((f) => otra.has(f[0]));
  assert.equal(de(`con_${r.base.id}`)[0][0], "caso"); assert.equal(otra.size, 3); assert.deepEqual(unidas.map((f) => [otra.get(f[0]), f[horas]]).sort(), [[4, 4], [6, 6]]);
  assert.match(JSON.stringify(de("base")[1].find((c) => c?.f)), /\$A2/); assert.doesNotMatch(JSON.stringify(h), /"A(0|1|99)"/i);
});
test("cambiar o quitar una base relacionada, o la fecha del registro, deja sin vigencia el expediente y la copia", () => {
  const [e0] = con(ind("i_1", "conteo", { distintos: "persona" })), e = { ...e0, entrega: registrarEntrega(e0, "2026-12-31"), copia: registrarCopia(e0, "2026-12-31") };
  assert.deepEqual([cambiosDesdeEntrega(e), cambiosDesdeCopia(e)], [[], []]);
  const otra = { ...e, bases: e.bases.map((b) => ({ ...b, nombre: "Otra lista" })) }; assert.deepEqual([cambiosDesdeEntrega(otra), cambiosDesdeCopia(otra)], [["las bases relacionadas"], ["las bases relacionadas"]]);
  assert.ok(cambiosDesdeEntrega({ ...e, bases: [] }).includes("las bases relacionadas")); assert.deepEqual(cambiosDesdeCopia({ ...e, fecha: null }), ["la fecha del registro"]);
});
