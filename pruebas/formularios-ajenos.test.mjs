// Formularios que no hizo Compás: otras formas de escribir columnas, tipos, límites, condiciones y cálculos que Kobo también acepta. Todos inventados.
import assert from "node:assert/strict";
import { test } from "node:test";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { mover, moverSeccion } from "../src/dominio/medicion/editar.js";
import { dependeDe } from "../src/dominio/medicion/estandar.js";

const VACIO = { nombre: "P", uno: "hogar", varios: "hogares", secciones: [], variables: [{ id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "Código", ayuda: "", prefijo: "", cifras: 3 }], indicadores: [], padron: [], fuentes: [], valores: {}, repetidos: {} };

const CHOICES = { nombre: "choices", filas: [["list name", "name", "label"], ["yn", "1", "Sí"], ["yn", "0", "No"], ["agua", "red", "Red pública"], ["agua", "pozo", "Pozo"], ["agua", "rio", "Río"], ["fr", "1", "Nunca"], ["fr", "2", "A veces"], ["fr", "3", "Siempre"]] };
const leido = (cab, ...filas) => { const x = leerXlsform([{ nombre: "survey", filas: [cab, ...filas] }, CHOICES]); return { ...x, de: (id) => x.preguntas.find((p) => p.variable.id === id)?.variable, aviso: (id) => x.preguntas.find((p) => p.variable.id === id)?.avisos.join(" | ") }; };

test("formularios ajenos: otros nombres de columnas y tipos, y preguntas desactivadas", () => {
  const x = leido(["type", "name", "label", "relevance", "constraint", "constraint message", "disabled"], ["Select one yn", "tiene", "¿Tiene agua?", "", "", "", ""], ["select one from agua", "origen", "¿De dónde?", "${tiene} = 1", "", "", ""], ["select all that apply agua", "otras", "¿Qué otras usa?", "", "", "", ""],
    ["integer", "gente", "¿Cuántos son?", "", ".>0 and .<=30", "", ""], ["integer", "vieja", "Retirada", "", "", "", "yes"], ["integer", "ingreso", "Ingreso", "", "(. >= 0 and . <= 900) or . = 999 or . = 998 or . = 997", "", ""]);
  assert.deepEqual(x.preguntas.map((p) => [p.variable.id, p.variable.clase]), [["tiene", "opciones"], ["origen", "opciones"], ["otras", "multiple"], ["gente", "entero"], ["ingreso", "entero"]]);
  assert.deepEqual(x.de("origen").si, { v: "tiene", vals: ["1"] }); assert.deepEqual([x.de("gente").minimo, x.de("gente").maximo], [1, 30]); assert.deepEqual(x.omitidas, [{ nombre: "Retirada", motivo: "Está desactivada en el archivo" }]);
  assert.deepEqual([x.de("ingreso").minimo, x.de("ingreso").maximo, x.de("ingreso").noSabe, x.de("ingreso").noResponde], [0, 900, 999, 998]); assert.match(x.aviso("ingreso"), /También admitía 997/);
});
test("formularios ajenos: una condición que pide que haya respuesta, y un límite con decimales en un número entero", () => {
  const x = leido(["type", "name", "label", "relevant"], ["select_one yn", "a", "A", ""], ["integer", "n", "N", ""], ["integer", "b", "B", "${a} != ''"], ["integer", "c", "C", "string-length(${n}) > 0"], ["integer", "d", "D", "${n} > 5.5"], ["integer", "f", "F", "${n} < 5.5"]);
  assert.deepEqual(["b", "c", "d", "f"].map((id) => x.de(id).si), [{ v: "a", vals: ["1", "0"] }, { v: "n", op: ">=", n: 0 }, { v: "n", op: ">=", n: 6 }, { v: "n", op: "<=", n: 5 }]);
});
test("formularios ajenos: cálculos con round, number o un cero en lugar de blanco, y la comparación sola", () => {
  const c = (t) => { const x = leido(["type", "name", "label", "calculation"], ["integer", "a", "A", ""], ["integer", "b", "B", ""], ["select_one yn", "s", "S", ""], ["calculate", "k", "Cálculo", t]), v = x.de("k"); return v ? [v.a, v.op, v.b, x.aviso("k")] : x.indicadores.map((i) => i.indicador.cond.map((y) => y.vals ?? [y.op, y.n])).flat() ?? null; };
  assert.deepEqual(c("round(${a} div ${b}, 2)"), ["a", "div", "b", "El archivo redondeaba el resultado. Aquí se usa completo"]); assert.deepEqual(c("number(${a}) * number(${b})"), ["a", "por", "b", ""]);
  assert.deepEqual(c("if(${b} > 0, ${a} div ${b}, 0)"), ["a", "div", "b", "El archivo ponía cero si no se podía calcular. Aquí queda sin dato"]); assert.deepEqual(c("if(${b} > 0, ${a} div ${b}, 5)"), []);
  assert.deepEqual(c("${s} = '1'"), [["1"]]); assert.deepEqual(c("if(${s}='1', '1', '0')"), [["1"]]); assert.deepEqual(c("int(${a} div ${b})"), []);
});
test("formularios ajenos: una repetición sin número pregunta antes cuántos son, y las preguntas propias de Kobo", () => {
  const x = leido(["type", "name", "label", "appearance", "kobo--score-choices", "calculation"], ["begin_score", "trato", "Trato recibido", "", "fr", ""], ["score__row", "trato_1", "En la posta", "", "", ""], ["score__row", "trato_2", "En la escuela", "", "", ""], ["end_score", "", "", "", "", ""],
    ["begin group", "tabla", "Costumbres", "table-list", "", ""], ["select_one fr", "cab", "Marca una", "label", "", ""], ["select_one fr", "lava", "Lava", "list-nolabel", "", ""], ["end group", "", "", "", "", ""], ["begin_rank", "orden", "Prioridades", "", "", ""], ["rank__level", "o1", "Primera", "", "", ""], ["end_rank", "", "", "", "", ""],
    ["begin repeat", "miembro", "Persona", "", "", ""], ["integer", "edad", "Edad", "", "", ""], ["calculate", "menor", "Menor", "", "", "if(${edad} < 18, 1, 0)"], ["end repeat", "", "", "", "", ""], ["calculate", "son", "Personas", "", "", "count(${miembro})"], ["calculate", "menores", "Menores de edad", "", "", "sum(${menor})"],
    ["begin repeat", "fotos", "Fotos", "", "", ""], ["image", "foto", "Foto", "", "", ""], ["end repeat", "", "", "", "", ""]);
  assert.deepEqual(x.preguntas.map((p) => p.variable.id), ["trato_1", "trato_2", "lava", "son", "menores"]); assert.deepEqual(x.secciones.map((s) => [s.nombre, s.pantalla]), [["Trato recibido", true], ["Costumbres", true]]);
  assert.match(x.aviso("son"), /no preguntaba cuántos son/); assert.deepEqual([x.repeticiones[0].veces, x.repeticiones[0].varios, x.de("menores").resume.si[0].op, x.de("menores").resume.si[0].n], ["son", "personas", "<", 18]); assert.ok(!("propuesta" in x.de("son")));
  assert.deepEqual(x.omitidas.map((o) => o.nombre), ["Prioridades", "Foto"]);
});
test("formularios ajenos: lo que sigue a una sección interna queda después de ella, y todo se puede mover", () => {
  const filas = [["begin_group", "g", "Encuesta", ""], ["integer", "a", "A", ""], ["begin_group", "h", "Gastos", ""], ["integer", "b", "B", ""], ["end_group", "", "", ""], ["calculate", "t", "Suma", "${a} + ${b}"], ["integer", "c", "C", ""], ["end_group", "", "", ""]];
  const x = leido(["type", "name", "label", "calculation"], ...filas), { estudio: e } = traerPreguntas(VACIO, x, x.preguntas.map((p) => p.variable.id)), orden = (l) => l.map((v) => v.id).slice(1);
  const nombre = (id) => e.secciones.find((s) => s.id === e.variables.find((v) => v.id === id).seccion)?.nombre;
  assert.deepEqual([orden(e.variables), ["a", "b", "t", "c"].map(nombre)], [["a", "b", "t", "c"], ["Encuesta", "Gastos", undefined, "Encuesta, continuación"]]);
  const de = (id) => e.variables.find((v) => v.id === id).seccion;
  assert.deepEqual(orden(moverSeccion(e, de("b"), 1).variables), ["a", "c", "b", "t"]); // el cálculo sigue a sus datos
  assert.deepEqual(orden(moverSeccion(e, de("b"), -1).variables), ["b", "a", "t", "c"]);
});
test("al azar: ningún movimiento deja un cálculo antes de sus datos ni pierde una pregunta", () => {
  let s = 7; const azar = (n) => (s = (s * 16807) % 2147483647) % n;
  let hechos = 0;
  for (let k = 0; k < 150; k++) {
    let hondo = 0; const filas = [], nums = [];
    for (let j = 0; j < 12; j++) {
      const q = azar(6);
      if (q === 0 && hondo < 3) { filas.push(["begin_group", `g${j}`, `G${j}`, ""]); hondo++; } else if (q === 1 && hondo) { filas.push(["end_group", "", "", ""]); hondo--; }
      else if (q === 2 && nums.length > 1) { const a = nums[azar(nums.length)], b = nums.find((y) => y !== a); filas.push(["calculate", `t${j}`, `T${j}`, `\${${a}} + \${${b}}`]); nums.push(`t${j}`); } else { filas.push(["integer", `n${j}`, `N${j}`, ""]); nums.push(`n${j}`); }
    }
    while (hondo--) filas.push(["end_group", "", "", ""]);
    const x = leido(["type", "name", "label", "calculation"], ...filas); let e = traerPreguntas(VACIO, x, x.preguntas.map((p) => p.variable.id)).estudio; const ids = e.variables.map((v) => v.id).sort().join();
    const bien = () => { const l = e.variables.map((v) => v.id); e.variables.forEach((v, n) => dependeDe(e, v).forEach((d) => assert.ok(l.indexOf(d) < n, `${v.id} antes de ${d}: ${l}`))); assert.equal([...l].sort().join(), ids); const sec = e.variables.map((v) => v.seccion).filter((y, n, t) => y && y !== t[n - 1]); assert.equal(new Set(sec).size, sec.length); };
    bien();
    for (let j = 0; j < 12; j++) { const v = e.variables[azar(e.variables.length)], r = v.seccion && azar(2) ? moverSeccion(e, v.seccion, azar(2) ? 1 : -1) : mover(e, v.id, azar(2) ? 1 : -1); if (r.motivo) continue; e = { ...e, variables: r.variables }; hechos++; bien(); }
  }
  assert.ok(hechos > 700, `${hechos} movimientos`);
});
test("formularios ajenos: un grupo sin título que reúne a otros no es una sección", () => {
  const cab = ["type", "name", "label", "relevant"], secciones = (...f) => { const x = leido(cab, ...f); return [x.secciones.map((s) => s.nombre), x.preguntas.map((p) => x.secciones.find((s) => s.id === p.variable.seccion)?.nombre)]; }, n = (id) => ["integer", id, id, ""], fin = ["end_group", "", "", ""];
  assert.deepEqual(secciones(["begin_group", "todo", "", ""], n("a"), ["begin_group", "g", "Gastos", ""], n("b"), fin, n("c"), fin), [["Gastos"], [undefined, "Gastos", undefined]]);
  assert.deepEqual(secciones(["select_one yn", "consent", "¿Acepta participar?", ""], ["begin_group", "todo", "", "${consent} = '1'"], n("a"), fin), [[], [undefined]]);
  assert.deepEqual(secciones(["begin_group", "gastos", "", ""], n("a"), fin), [["gastos"], ["gastos"]]); // sin otros dentro, su nombre sirve de título
});
test("la especificación de cualquier opción se reconoce por su nombre", () => {
  const x = leido(["type", "name", "label", "relevant"], ["select_one agua", "origen", "¿De dónde?", ""], ["text", "origen_otro", "Pozo: ¿cuál?", "${origen} = 'pozo'"], ["text", "nota", "¿Cuál es?", "${origen} = 'rio'"]);
  assert.deepEqual([x.de("origen").opciones.map((o) => Boolean(o.especifica)), x.control.map((c) => c.id)], [[false, true, false], ["nota"]]);
});
test("formularios ajenos: límites por cantidad de cifras o con el número delante, y una condición que siempre se cumple", () => {
  const l = leerXlsform([{ nombre: "survey", filas: [["type", "name", "label", "constraint", "relevant"], ["integer", "tel", "Teléfono", "string-length(.) = 9", "true()"], ["integer", "dni", "Documento", "regex(., '^[0-9]{8}$')"], ["integer", "anexo", "Anexo", "regex(., '^\\d{1,3}$')"], ["integer", "edad", "Edad", "0 <= . and 110 > .", "true() and ${tel} > 5"], ["decimal", "peso", "Peso", "(0.5 < .) and . < 200"]] }, { nombre: "choices", filas: [["list_name", "name", "label"]] }]);
  assert.deepEqual(l.preguntas.map((p) => [p.variable.minimo, p.variable.maximo]), [[1e8, 999999999], [1e7, 99999999], [0, 999], [0, 109], [0.5, 200]]); assert.deepEqual(l.preguntas.map((p) => p.variable.si ?? null), [null, null, null, { v: "tel", op: ">", n: 5 }, null]); assert.ok(l.preguntas.every((p) => !p.avisos.some((a) => /No se pudo/.test(a))));
});
test("formularios ajenos: una matriz de Kobo es una pregunta por fila y columna, y un orden de preferencia, una por lugar", () => {
  const x = leido(["type", "name", "label", "relevant", "required", "kobo--matrix_list", "kobo--rank-items"], ["select_one yn", "usa", "¿Usa agua?", "", "", "", ""], ["begin_kobomatrix", "uso", "Uso de cada fuente", "${usa} = 1", "", "agua", ""], ["select_one yn", "bebe", "¿La bebe?", "", "true", "", ""], ["integer", "dias", "Días por semana", "${bebe} = 1", "true", "", ""], ["end_kobomatrix", "", "", "", "", "", ""],
    ["begin_rank", "orden", "Prioridades", "", "", "", "agua"], ["rank__level", "primera", "Primera opción", "", "", "", ""], ["rank__level", "segunda", "Segunda opción", "", "", "", ""], ["end_rank", "", "", "", "", "", ""], ["integer", "n", "N", "", "", "", ""]);
  assert.deepEqual(x.preguntas.map((p) => p.variable.id), ["usa", "uso_red_bebe", "uso_red_dias", "uso_pozo_bebe", "uso_pozo_dias", "uso_rio_bebe", "uso_rio_dias", "primera", "segunda", "n"]);
  assert.deepEqual([x.de("uso_pozo_bebe").pregunta, x.de("uso_rio_dias").pregunta, x.de("uso_rio_dias").si], ["Pozo: ¿La bebe?", "Río: Días por semana", { v: "uso_rio_bebe", vals: ["1"] }]);
  assert.deepEqual(x.secciones.map((s) => [s.nombre, s.si]), [["Uso de cada fuente", { v: "usa", vals: ["1"] }], ["Prioridades", null]]); assert.ok(!x.de("n").seccion && !x.de("usa").seccion);
  assert.deepEqual(x.de("primera").opciones.map((o) => o.valor), ["red", "pozo", "rio"]); assert.match(x.aviso("primera"), /no impide repetirla/); assert.deepEqual(x.omitidas, []);
});
test("formularios ajenos: contar con una condición dentro de lo que se repite", () => {
  const x = leido(["type", "name", "label", "calculation", "repeat_count"], ["integer", "n", "¿Cuántos son?", "", ""], ["begin repeat", "gente", "Persona", "", "${n}"], ["integer", "edad", "Edad", "", ""], ["select_one yn", "estudia", "¿Estudia?", "", ""], ["text", "apodo", "Apodo", "", ""], ["end repeat", "", "", "", ""],
    ["calculate", "chicos", "Menores de 5", "count(${gente}[${edad} < 5])", ""], ["calculate", "escolares", "Escolares", "count(${gente}[./edad >= 6 and edad <= 16 and estudia = '1'])", ""], ["calculate", "raro", "Raro", "count(${gente}[${apodo} = 'x'])", ""]);
  assert.deepEqual([x.de("chicos").resume.que, x.de("chicos").resume.si.map(({ v, op, n }) => [v, op, n])], ["cumplen", [["edad", "<", 5]]]);
  assert.deepEqual(x.de("escolares").resume.si.map(({ v, op, n, vals }) => [v, op ?? vals, n]), [["edad", ">=", 6], ["edad", "<=", 16], ["estudia", ["1"], undefined]]);
  assert.deepEqual(x.omitidas.map((o) => o.nombre), ["Apodo", "Raro"]);
});
test("formularios ajenos: un cálculo escrito antes que sus preguntas, y un paso que se queda sin su cuenta", () => {
  const x = leido(["type", "name", "label", "calculation", "relevant"], ["calculate", "parte", "Parte del ingreso", "${gasto} * 100 div ${ingreso}", ""], ["begin group", "g", "Economía", "", ""], ["integer", "gasto", "Gasto", "", ""], ["integer", "ingreso", "Ingreso", "", ""], ["end group", "", "", "", ""],
    ["calculate", "raro", "Raro", "(${gasto} + ${ingreso}) * 2 - ${apodo}", ""], ["text", "apodo", "Apodo", "", ""], ["select_one yn", "a", "A", "", ""]);
  const p = x.de("parte"), paso = x.de(p.a); assert.deepEqual([paso.a, paso.op, paso.b, p.op, p.b], ["gasto", "por", 100, "div", "ingreso"]);
  assert.deepEqual(x.preguntas.map((q) => q.variable.id), ["gasto", "ingreso", "parte_paso_1", "parte", "a"]); assert.deepEqual(x.omitidas.map((o) => o.nombre), ["Raro"]);
});
