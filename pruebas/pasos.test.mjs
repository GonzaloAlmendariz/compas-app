// Las cuentas largas de un formulario ajeno se parten en pasos. El resultado de cada registro no puede cambiar.
import assert from "node:assert/strict";
import { test } from "node:test";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { evaluar } from "./xpath.mjs";

const CAB = ["type", "name", "label", "relevant", "constraint", "calculation"], entero = (n) => ["integer", n, `Dato ${n}`, "", ". >= 0 and . <= 20"], cuenta = (n, c) => ["calculate", n, `Cuenta ${n}`, "", "", c];
const choices = [["list_name", "name", "label"], ...["uno", "dos", "tres"].map((x) => ["l", x, x])], leer = (filas) => leerXlsform([{ nombre: "survey", filas: [CAB, ...filas] }, { nombre: "choices", filas: choices }]);
const estudio = (x) => { const v = estudioVacio(); return traerPreguntas({ ...v, indicadores: [], variables: v.variables.filter((y) => y.clase === "codigo") }, x, x.preguntas.map((p) => p.variable.id), false, false, x.indicadores.map((i) => i.indicador.id)).estudio; };
/** Lo que calcula un formulario con esas respuestas. */
const calcular = (filas, respuestas) => { const v = { ...respuestas }; for (const f of filas) if (f[0] === "calculate") v[f[1]] = evaluar(f.at(8) ?? f.at(5), (n) => v[n] ?? ""); return v; };

test("a mano: hacinamiento, porcentaje en el registro y cuántas marcó", () => {
  const x = leer([entero("a"), entero("b"), ["select_multiple l", "m", "Usos"], cuenta("hac", "if(${a} div ${b} > 3, 1, 0)"), cuenta("pct", "${a} div ${b} * 100"), cuenta("dos", "if(count-selected(${m}) >= 2, 1, 0)"), cuenta("pierde", "if(${a} > ${b}, 1, 0)")]), de = (id) => x.preguntas.find((p) => p.variable.id === id)?.variable;
  assert.deepEqual(x.omitidas, []); assert.deepEqual(x.indicadores.map((i) => i.indicador.cond.map(({ id, ...c }) => c)), [[{ v: "hac_paso_1", op: ">", n: 3 }], [{ v: "dos_paso_1", op: ">=", n: 2 }], [{ v: "pierde_paso_1", op: ">", n: 0 }]]);
  assert.deepEqual([de("pct").a, de("pct").op, de("pct").b], ["hac_paso_1", "por", 100]); // la misma división no se repite
  assert.equal(de("dos_paso_1").nombre, 'Cuántas marcó en "Usos"'); assert.equal(de("dos_paso_1").cuentan.length, 3);
  const z = leer([entero("a"), entero("b"), cuenta("c", "(${a} + ${b}) div (${b} + ${a})")]).preguntas.at(-1).variable; assert.deepEqual([z.op, z.media], ["div", undefined]); // dividir entre otra suma no es un promedio de dos
  // Lo que no se puede partir queda fuera con su motivo, sin pasos sueltos
  const y = leer([entero("a"), entero("b"), cuenta("c", "100 - ${a} * ${b}"), cuenta("d", "${a} * ${otra} + 1"), cuenta("e", "int(${a} div 2) * 3")]); assert.deepEqual(y.preguntas.map((p) => p.variable.id), ["a", "b"]); assert.equal(y.omitidas.length, 3);
});
test("puntajes: los puntos de cada respuesta pasan a sus opciones y la suma los usa", () => {
  const x = leer([["select_one l", "piso", "Piso"], ["select_one l", "techo", "Techo"], cuenta("p1", "if(${piso} = 'uno', 0, if(${piso} = 'dos', 2, 5))"), cuenta("p2", "if(${techo} = 'tres', 4, 0)"), cuenta("puntaje", "${p1} + ${p2}"), cuenta("pobre", "if(${puntaje} < 4, 1, 0)")]), de = (id) => x.preguntas.find((p) => p.variable.id === id).variable;
  assert.deepEqual([de("piso").opciones.map((o) => o.puntos), de("techo").opciones.map((o) => o.puntos), de("puntaje").suman], [[0, 2, 5], [0, 0, 4], ["piso", "techo"]]);
  assert.deepEqual([x.omitidas, x.indicadores.map((i) => i.indicador.id), x.indicadores[0].indicador.cond.map(({ id, ...c }) => c)], [[], ["pobre"], [{ v: "puntaje", op: "<", n: 4 }]]);
});
test("al azar: el formulario ajeno y el que descarga Compás calculan lo mismo", () => {
  let s = 77; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, uno = (l) => l[Math.floor(r() * l.length)]; let leidos = 0, total = 0;
  for (let caso = 0; caso < Number(process.env.CASOS ?? 150); caso++) {
    const hoja = () => (r() < 0.7 ? `\${${uno(["a", "b", "c"])}}` : String(uno([2, 5, 10, 100]))), arbol = (h) => (h && r() < 0.75 ? `(${arbol(h - 1)} ${uno(["+", "-", "*", "div"])} ${arbol(h - 1)})` : hoja()), limpio = (t) => (r() < 0.5 && /^\(.*\)$/.test(t) ? t : `${t}`);
    const filas = [entero("a"), entero("b"), entero("c"), ["select_multiple l", "m", "Usos"], ["select_one l", "o", "Piso"], ["select_one l", "q", "Techo"], cuenta("po", `if(\${o} = 'uno', ${uno([0, 3])}, if(\${o} = 'dos', ${uno([1, 7])}, ${uno([0, 2])}))`), cuenta("pq", `if(\${q} = 'tres', ${uno([1, 4])}, 0)`), cuenta("puntaje", uno(["${po} + ${pq}", "${po} + ${pq} + ${a}", "(${pq} + ${po}) div 2", "${pq} + ${a} + ${b}"])), ...[0, 1, 2].map((k) => cuenta(`k${k}`, limpio(arbol(2)))), ...[0, 1].map((k) => cuenta(`i${k}`, `if(${uno([() => `${arbol(1)} ${uno([">", "<", ">=", "<="])} ${uno([1, 3, 10])}`, () => `count-selected(\${m}) ${uno([">", ">="])} ${uno([1, 2])} and \${a} > 4`, () => `not(\${a} > \${b}) and \${c} >= 3`, () => `\${k${k}} > 7`, () => `\${puntaje} < 4`])()}, 1, 0)`))];
    const x = leer(filas), e = estudio(x); e.variables = e.variables.map((v) => (v.clase === "calculada" ? { ...v, cruce: false } : v)); e.indicadores.push(...x.preguntas.filter((p) => p.variable.clase === "calculada").map((p, k) => ({ id: `usa_${k}`, nombre: "Uso", tipo: "promedio", une: "todas", cond: [], base: [], num: p.variable.id, den: null })));
    const suyas = xlsform(e, "1")[0].filas.slice(1), ids = ["puntaje", "k0", "k1", "k2", "i0", "i1"].filter((n) => suyas.some((f) => f[1] === n)); total += 6; leidos += ids.length;
    for (let j = 0; j < 12; j++) { const d = { a: 1 + Math.floor(r() * 20), b: 1 + Math.floor(r() * 20), c: 1 + Math.floor(r() * 20), m: uno(["uno", "uno dos", "dos tres", "uno dos tres"]), o: uno(["uno", "dos", "tres"]), q: uno(["uno", "dos", "tres"]) }, A = calcular(filas, d), B = calcular(suyas, d);
      for (const n of ids) { const [p, q] = [Number(A[n]), Number(B[n])]; if (Number.isFinite(p) && B[n] !== "") assert.ok(Math.abs(p - q) < 1e-6 * Math.max(1, Math.abs(p)), `${n}: ${p} y ${q}\n${JSON.stringify({ d, filas })}\n${JSON.stringify(suyas)}`); } }
  }
  assert.ok(leidos > total * 0.6, `${leidos} de ${total}`);
});
test("resúmenes dentro de una cuenta: ingreso por persona y proporción de menores, con dos personas a mano", () => {
  const cab = [...CAB, "repeat_count"], x = leerXlsform([{ nombre: "survey", filas: [cab, entero("n"), entero("otros"), ["begin_repeat", "per", "Persona", "", "", "", "${n}"], entero("edad"), entero("ing"), ["end_repeat"],
    cuenta("por_persona", "(sum(${ing}) + ${otros}) div count(${per})"), cuenta("menores", "if(${n} != '', count(${per}[${edad} < 15]) div ${n}, '')"), cuenta("anual", "sum(${ing}) * 12"), cuenta("cuantos", "count(${per})"), cuenta("copia", "number(${otros})"), cuenta("total", "sum(${ing})")] }, { nombre: "choices", filas: choices }]);
  assert.deepEqual(x.preguntas.map((p) => p.variable.id), ["n", "otros", "por_persona_resumen_1", "por_persona_paso_1", "por_persona", "menores_resumen_1", "menores", "anual", "total"]);
  const e = estudio(x); e.indicadores.push(...["por_persona", "menores", "anual", "total"].map((num, k) => ({ id: `usa_${k}`, nombre: `Uso ${k}`, tipo: "promedio", une: "todas", cond: [], base: [], num, den: null, meta: null, origen: "" })));
  const h = xlsform(e, "1")[0].filas, c = Object.fromEntries(h[0].map((t, k) => [t, k])), z = h.findIndex((f) => f[0] === "end_repeat"), v = { n: "2", otros: "50" }, gente = [{ edad: "10", ing: "100" }, { edad: "30", ing: "300" }];
  for (const f of h.slice(0, z)) if (f[0] === "calculate") for (const g of gente) g[f[1]] = String(evaluar(f[c.calculation], (n) => g[n] ?? v[n] ?? ""));
  for (const f of h.slice(z)) if (f[0] === "calculate") v[f[1]] = String(evaluar(f[c.calculation], (n) => (n in gente[0] ? gente.map((g) => g[n]) : v[n] ?? "")));
  assert.deepEqual([v.por_persona, v.menores, v.anual, v.total].map(Number), [225, 0.5, 4800, 400]); // (100 + 300 + 50) ÷ 2, 1 de 2, 400 × 12
});
