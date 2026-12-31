// Secciones, saltos con número y preguntas de varias opciones. Cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { revisarEstudio } from "../src/datos/almacen.js";
import { emparejar } from "../src/datos/fuentes.js";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { llevar, motivoMover, mover, moverSeccion, renombrarOpcion, retirarOpcion, retirarSeccion, retirarVariable, saltosDeSeccion } from "../src/dominio/medicion/editar.js";
import { cambiosDesdeFijada, conIndicador, cuenta, fijar, llega, metaEnTexto, necesarias, usos, validarEstandar, variableDe } from "../src/dominio/medicion/estandar.js";
import { papel, valorDe } from "../src/dominio/medicion/evaluar.js";
import { calcular, contraFijada, efectos } from "../src/dominio/medicion/indicador.js";
import { leer, mostrar, ordenar, revision, valorDecidido } from "../src/dominio/medicion/ordenar.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";

const opciones = (...r) => r.map((rotulo) => ({ valor: rotulo.toLowerCase().replace(/ /g, "_"), rotulo })), r1 = (x) => Math.round(x * 10) / 10;
/** Siete familias con huerto. La sección "Riego" se abre con 2 parcelas o más. */
const FILAS = [["001", 3, "goteo zanja", 40], ["002", 1, "", ""], ["003", 2, "Zanja; Goteo", 20], ["004", 4, "ninguna", 10], ["005", "", "", ""], ["006", 5, "zanja", 30], ["007", 2, "asprsion", 50]];
function huertos(indicador = {}) {
  const variables = [
    { id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "Código", ayuda: "", prefijo: "", cifras: 3 },
    { id: "parcelas", clase: "entero", nombre: "Parcelas", pregunta: "¿Cuántas parcelas?", ayuda: "", minimo: 1, maximo: 9 },
    { id: "riego", clase: "multiple", seccion: "s1", nombre: "Riego", pregunta: "¿Cómo riegan?", ayuda: "", opciones: [...opciones("Goteo", "Zanja", "Aspersión"), { valor: "ninguna", rotulo: "Ninguna", sola: true }].map((o) => (o.rotulo === "Aspersión" ? { ...o, valor: "aspersion" } : o)) },
    { id: "minutos", clase: "entero", seccion: "s1", nombre: "Minutos", pregunta: "¿Cuántos minutos?", ayuda: "", minimo: 1, maximo: 60 },
  ];
  const ids = variables.map((v) => v.id), base = { id: "i_1", nombre: "Riegan por goteo", origen: "Equipo técnico", meta: null, tipo: "porcentaje", une: "todas", cond: [{ id: "a", v: "riego", vals: ["goteo"] }], base: [], num: null, den: null };
  return { nombre: "Huertos", revisor: "", uno: "familia", varios: "familias", secciones: [{ id: "s1", nombre: "Riego", si: { v: "parcelas", op: ">=", n: 2 } }], indicadores: [{ ...base, ...indicador }], variables, fijada: null, padron: [], valores: {}, repetidos: {},
    fuentes: [{ id: "f", nombre: "Lista", archivo: "l.csv", cargada: "2026-12-31", medicion: "base", preguntas: {}, sinOpciones: {}, columnas: Object.fromEntries(ids.map((x) => [x, x])), filas: FILAS.map((f) => Object.fromEntries(ids.map((x, k) => [x, f[k]]))) }] };
}
const cuentaDe = (e) => { const c = calcular(e, ordenar(e), "base"); return [c.si, c.conDato, c.pendientes, r1(c.cifra)]; };

test("formulario: varias respuestas se leen como las guarda Kobo o como texto, y quedan en el orden de la lista", () => {
  const v = variableDe(huertos(), "riego"), de = (t) => leer(v, t);
  for (const t of ["goteo zanja", "Zanja; Goteo", "zanja,goteo", "Zanja y goteo", "Zanja Goteo", "Goteo / Zanja"]) assert.deepEqual(de(t), { valor: "goteo zanja" }, t);
  assert.deepEqual(de("Aspersión"), { valor: "aspersion" });
  assert.deepEqual(de("goteo, asprsion"), { falta: "noReconocido", propuesta: { valor: "goteo aspersion", motivo: "Cada parte se parece a una sola opción" } });
  assert.deepEqual(de("ninguna goteo"), { falta: "noReconocido" }); // "Ninguna" no se combina
  assert.deepEqual([valorDecidido(v, "zanja goteo"), valorDecidido(v, "")], [{ valor: "goteo zanja" }, { error: "Falta elegir una opción" }]);
  assert.match(valorDecidido(v, "ninguna zanja").error, /no se combina/); assert.equal(mostrar(v, "goteo zanja"), "Goteo, Zanja");
});
test("formulario: una sección con condición numérica y una respuesta entre varias", () => {
  // Goteo: 001 y 003 sí. 002 tiene una parcela: no correspondía y no suma. 004 y 006 no. 005 no dice parcelas y 007 no se entiende. 2 de 5
  const e = huertos(), o = ordenar(e); assert.deepEqual(cuentaDe(e), [2, 5, 2, 40]);
  assert.deepEqual(o.registros.map((r) => valorDe(e, r, "riego").estado), ["dato", "no", "dato", "dato", "falta", "dato", "falta"]);
  // De 005 se pide primero el número de parcelas, no el riego
  assert.deepEqual(revision(e, o).pendientes.map((l) => [l.variable.id, l.crudo]), [["parcelas", ""], ["riego", "asprsion"]]);
  // Las dos a la vez: 001 y 003
  assert.deepEqual(cuentaDe(huertos({ cond: [{ id: "a", v: "riego", vals: ["goteo", "zanja"], todas: true }] })), [2, 5, 2, 40]);
  // Cualquiera de las dos: también 006
  const una = huertos({ cond: [{ id: "a", v: "riego", vals: ["goteo", "zanja"] }] }); assert.deepEqual(cuentaDe(una), [3, 5, 2, 60]);
  assert.match(cuenta(una), /Riego "Goteo" o "Zanja"/); assert.ok(necesarias(e, e.indicadores[0]).has("parcelas"));
  assert.ok(usos(e).get("parcelas").some((x) => x.nombre === 'Condición de la sección "Riego"'));
});
test("formulario: promedio dentro de una sección, solo con quienes la respondieron", () => {
  // 40, 20, 10, 30 y 50 entre 5. 002 queda fuera de la base y 005 por revisar
  const e = huertos({ tipo: "promedio", num: "minutos", cond: [] }), o = ordenar(e); assert.deepEqual(cuentaDe(e).slice(1), [5, 1, 30]);
  assert.equal(papel(e, o.registros[1], e.indicadores[0]), "fuera");
});
test("formulario: el efecto de una decisión sobre varias opciones prueba cada una y todas juntas", () => {
  const e = huertos(); e.valores["riego|f|=asprsion"] = { valor: "aspersion", autor: "Ana", fecha: "2026-12-31", motivo: "Escrito así" };
  // Con decisión: 2 de 6. Si fuera goteo: 3 de 6
  assert.equal(cuentaDe(e)[3], 33.3); const [x] = efectos(conIndicador(e), ordenar(e), "base"); assert.deepEqual([r1(x.minimo), r1(x.maximo), x.elegido], [33.3, 50, "Aspersión"]);
});
test("formulario: XLSForm con grupo, selección múltiple y opción que no se combina", () => {
  const [s, c] = xlsform(huertos(), "1"), fila = (n) => s.filas.find((f) => f[1] === n);
  assert.deepEqual(s.filas.map((f) => f[0]), ["type", "text", "integer", "begin_group", "select_multiple riego_op", "end_group", "calculate"]); // los minutos no se usan
  assert.deepEqual([fila("s_riego")[2], fila("s_riego")[5]], ["Riego", "${parcelas} != '' and ${parcelas} >= 2"]);
  assert.equal(fila("riego")[6], "not(selected(., 'ninguna') and count-selected(.) > 1)"); assert.equal(fila("riego")[7], '"Ninguna" no se combina con otras respuestas.');
  assert.match(fila("i_1")[8], /selected\(\$\{riego\}, 'goteo'\)/); assert.match(fila("i_1")[8], /not\(\(\$\{parcelas\} != '' and \$\{parcelas\} >= 2\)\)/); assert.equal(c.filas.length, 5);
});
test("formulario: mover respeta secciones y dependencias", () => {
  const e = huertos({ cond: [{ id: "a", v: "riego", vals: ["goteo"] }, { id: "b", v: "minutos", op: ">=", n: 10 }] }), orden = (r) => r.variables.map((v) => `${v.id}${v.seccion ? "*" : ""}`);
  assert.deepEqual(orden(mover(e, "minutos", -1)), ["codigo", "parcelas", "minutos*", "riego*"]);
  assert.deepEqual(orden(mover(e, "minutos", 1)), ["codigo", "parcelas", "riego*", "minutos"]); // al pasar el borde sale de la sección
  assert.match(motivoMover(e, "parcelas", 1), /depende de "Parcelas"/); // no puede entrar en la sección que ella abre
  assert.match(moverSeccion(e, "s1", -1).motivo, /depende de "Parcelas"/); assert.equal(moverSeccion(e, "s1", 1).motivo, "Es la última");
  const f = { ...e, variables: llevar(e, "minutos", null).variables }; assert.deepEqual(orden(f), ["codigo", "parcelas", "riego*", "minutos"]);
  assert.deepEqual(orden(moverSeccion(f, "s1", 1)), ["codigo", "parcelas", "minutos", "riego*"]); assert.deepEqual(orden(llevar(f, "minutos", "s1")), ["codigo", "parcelas", "riego*", "minutos*"]);
  assert.match(llevar(e, "codigo", "s1").motivo, /identifica/); assert.deepEqual(saltosDeSeccion(e, "s1").map((v) => v.id), ["parcelas"]);
  assert.deepEqual(orden({ ...e, ...retirarSeccion(e, "s1") }), ["codigo", "parcelas", "riego", "minutos"]);
});
test("formulario: retirar o renombrar también alcanza a las secciones", () => {
  const e = huertos(); assert.equal(retirarVariable(e, "parcelas").secciones[0].si, null);
  const s = { ...e, secciones: [{ ...e.secciones[0], si: { v: "riego", vals: ["goteo", "zanja"] } }] };
  assert.deepEqual(retirarOpcion(s, "riego", "zanja").secciones[0].si.vals, ["goteo"]); assert.deepEqual(renombrarOpcion(s, "riego", "goteo", "por_goteo").secciones[0].si.vals, ["por_goteo", "zanja"]);
  assert.ok(validarEstandar({ ...e, secciones: [{ id: "s1", nombre: "", si: { v: "parcelas", op: ">=", n: null } }] }).some((x) => x.texto === "Falta el nombre de una sección" && x.seccion === "s1"));
  assert.throws(() => revisarEstudio({ ...e, secciones: [] }), /incompletas/); assert.equal(revisarEstudio(e).secciones.length, 1);
});
test("formulario: cambiar la condición de una sección se compara con lo que se fijó", () => {
  const e = fijar(huertos(), "Ana", "2026-12-31"), f = { ...e, secciones: [{ ...e.secciones[0], si: { v: "parcelas", op: ">=", n: 3 } }] };
  assert.deepEqual(cambiosDesdeFijada(e), []); assert.deepEqual(cambiosDesdeFijada(f), ["condiciones"]); assert.equal(r1(contraFijada(conIndicador(f), "base").cifra), 40);
});
test("formulario: la ficha en Excel conserva secciones, varias opciones y sentido de la meta", () => {
  const e = huertos({ meta: 20, sentido: "baja", cond: [{ id: "c1", v: "riego", vals: ["goteo", "zanja"], todas: true }] }), x = fichaDesdeHojas(hojasDeFicha(e));
  assert.deepEqual(x.secciones, e.secciones); assert.deepEqual(x.variables.map((v) => [v.clase, v.seccion ?? null]), e.variables.map((v) => [v.clase, v.seccion ?? null]));
  assert.deepEqual(x.variables[2].opciones, e.variables[2].opciones); assert.deepEqual([x.indicadores[0].cond, x.indicadores[0].sentido], [e.indicadores[0].cond, "baja"]);
});
test("formulario: una meta puede ser subir o bajar", () => {
  const e = huertos(), i = { ...e.indicadores[0], meta: 40 }; assert.deepEqual([metaEnTexto(e, i), llega(i, 40), llega(i, 39.9)], ["40\u00a0% o más", true, false]);
  assert.deepEqual([metaEnTexto(e, { ...i, sentido: "baja" }), llega({ ...i, sentido: "baja" }, 45), llega(i, null)], ["40\u00a0% o menos", false, null]);
});
test("formulario: una columna de varias respuestas se empareja, también dentro de un grupo", () => {
  const e = huertos(), filas = FILAS.map((f) => [f[0], f[1], f[2]]);
  assert.equal(emparejar(e, { filas: [["codigo", "parcelas", "s_riego/riego"], ...filas] }).riego.columna, 2); assert.equal(emparejar(e, { filas: [["codigo", "parcelas", "Cómo riega"], ...filas] }).riego.por, "contenido");
});
test("formulario: el expediente guarda las varias respuestas y su fórmula", () => {
  const h = expediente(huertos(), ordenar(huertos()), { sinCodigos: false }), b = h.find((x) => x.nombre === "base").filas, k = b[0].indexOf("riego");
  assert.deepEqual(b.slice(1, 4).map((f) => f[k]), ["Goteo; Zanja", "No corresponde", "Goteo; Zanja"]); assert.match(b[1][b[0].indexOf("i_1")].f, /ISNUMBER\(FIND\("; Goteo;"/);
});
