// Secciones, saltos con número y preguntas de varias opciones. Cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { revisarEstudio } from "../src/datos/almacen.js";
import { emparejar } from "../src/datos/fuentes.js";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { colocar, colocarSeccion, llevar, motivoMover, mover, moverSeccion, renombrarOpcion, retirarOpcion, retirarSeccion, retirarVariable, saltosDeSeccion } from "../src/dominio/medicion/editar.js";
import { cambiosDesdeFijada, conIndicador, cuenta, fijar, llega, metaEnTexto, necesarias, tramosDe, usos, validarEstandar, variableDe } from "../src/dominio/medicion/estandar.js";
import { papel, valorDe } from "../src/dominio/medicion/evaluar.js";
import { calcular, contraFijada, efectos } from "../src/dominio/medicion/indicador.js";
import { categoria, leer, mostrar, ordenar, revision, valorDecidido } from "../src/dominio/medicion/ordenar.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { FILAS, huertos } from "./huertos.mjs";

const r1 = (x) => Math.round(x * 10) / 10;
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
test("formulario: con dos condiciones deben cumplirse las dos", () => {
  // Los minutos se piden con 2 parcelas o más y si riegan por zanja: 001, 003 y 006. Promedio de 40, 20 y 30
  const e = huertos({ tipo: "promedio", num: "minutos", cond: [] }); e.variables[3].si = { v: "riego", vals: ["zanja"] }; e.variables[3].ademas = [{ v: "parcelas", op: "<=", n: 4 }];
  // 006 tiene 5 parcelas: queda fuera. 007 no se entiende cómo riega y 005 no dice sus parcelas
  assert.deepEqual(cuentaDe(e).slice(1), [2, 2, 30]); const [s] = xlsform(e, "1"); assert.equal(s.filas.find((f) => f[1] === "minutos")[5], "selected(${riego}, 'zanja') and (${parcelas} != '' and ${parcelas} <= 4)");
  const x = fichaDesdeHojas(hojasDeFicha(e)).variables[3]; assert.deepEqual([x.si, x.ademas], [e.variables[3].si, e.variables[3].ademas]);
  const r = retirarVariable({ ...e, indicadores: [] }, "riego").variables.find((v) => v.id === "minutos"); assert.deepEqual([r.si, r.ademas], [{ v: "parcelas", op: "<=", n: 4 }, undefined]);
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
  assert.deepEqual(s.filas.map((f) => f[0]), ["type", "start", "end", "text", "integer", "begin_group", "select_multiple riego_op", "end_group", "calculate"]); // los minutos no se usan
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
test("formulario: una pregunta numérica admite decimales si se dice", () => {
  const v = { id: "ha", clase: "entero", nombre: "Hectáreas", pregunta: "¿Hectáreas?", ayuda: "", minimo: 0, maximo: 2000, decimales: true, tramos: [0, 0.5, 2] }, de = (t) => leer(v, t);
  assert.deepEqual([de("1,5"), de("0.125"), de(1.125), de("2 ha").propuesta.valor], [{ valor: 1.5 }, { valor: 0.125 }, { valor: 1.125 }, 2]);
  assert.deepEqual(de("1.500"), { falta: "noReconocido" }); assert.equal(leer({ ...v, decimales: undefined }, "1.5").falta, "noReconocido");
  assert.deepEqual(tramosDe(v).map((t) => t.rotulo), ["De 0 a menos de 0.5", "De 0.5 a menos de 2", "De 2 a 2000"]);
  const e = huertos(); e.variables[1] = { ...e.variables[1], decimales: true, tramos: [1, 2.5], cruce: true }; e.fuentes[0].filas[0].parcelas = 2.4; e.fuentes[0].filas[2].parcelas = 2.5;
  assert.deepEqual(validarEstandar(e), []); assert.deepEqual(ordenar(e).registros.slice(0, 3).map((r) => categoria(e, r, "parcelas")), ["De 1 a menos de 2.5", "De 1 a menos de 2.5", "De 2.5 a 9"]);
  assert.equal(xlsform(e, "1")[0].filas[4][0], "decimal");
});
test("formulario: una pregunta arrastrada toma la sección de su nueva vecina, si no rompe una condición", () => {
  const e = huertos(), orden = (r) => r.variables.map((v) => `${v.id}${v.seccion ? "*" : ""}`).join(" ");
  assert.equal(orden(colocar(e, "minutos", "riego", "antes")), "codigo parcelas minutos* riego*");
  // Junto a "parcelas" sale de la sección. "riego" depende de "parcelas" por su sección y no puede quedar antes
  assert.equal(orden(colocar(e, "minutos", "parcelas", "despues")), "codigo parcelas minutos riego*");
  assert.match(colocar(e, "parcelas", "minutos", "despues").motivo, /depende de "Parcelas"/);
  assert.match(colocar(e, "codigo", "riego", "antes").motivo, /fuera de las secciones/);
  const x = { ...e, secciones: [...e.secciones, { id: "s2", nombre: "Otra", si: null }] }; assert.equal(colocar(x, "minutos", "s:s2").variables.find((v) => v.id === "minutos").seccion, "s2");
  assert.equal(orden(colocar(e, "minutos", "s:s1")), "codigo parcelas minutos* riego*");
  // La sección entera
  assert.match(colocarSeccion(e, "s1", "parcelas", "antes").motivo, /depende de "Parcelas"/);
  const libre = { ...e, secciones: [{ ...e.secciones[0], si: null }] }; assert.equal(orden(colocarSeccion(libre, "s1", "parcelas", "antes")), "codigo riego* minutos* parcelas");
});
