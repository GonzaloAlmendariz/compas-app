// Condiciones que mezclan "y" con "o" en un formulario ajeno. Se comprueba que el formulario que sale abre las mismas preguntas.
import assert from "node:assert/strict";
import { test } from "node:test";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { validarEstandar } from "../src/dominio/medicion/estandar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { evaluar } from "./xpath.mjs";

const libro = (abre, mas = []) => [{ nombre: "survey", filas: [["type", "name", "label", "relevant", "constraint", "calculation"], ["text", "codigo", "Código"], ...["a", "b", "c", "d"].map((n) => ["select_one sn", n, `¿${n}?`]), ["integer", "n", "¿Cuántos?", "", ". >= 0 and . <= 9"], ["select_one sn", "z", "¿z?", abre], ...mas] }, { nombre: "choices", filas: [["list_name", "name", "label"], ["sn", "si", "Sí"], ["sn", "no", "No"]] }];
const traer = (l) => { const x = leerXlsform(l); return [x, traerPreguntas(estudioVacio(), x, x.preguntas.map((p) => p.variable.id), true, true, x.indicadores.map((i) => i.indicador.id))]; };
/** Si z se abre en el formulario que sale, con los cálculos resueltos antes. */
function abre(estudio, r) {
  const [survey] = xlsform({ ...estudio, variables: estudio.variables.map((v) => (v.id === "z" ? { ...v, cruce: true } : v)) }, "1").map((h) => h.filas.map((f) => Object.fromEntries(h.filas[0].map((c, k) => [c, f[k] ?? ""])))), y = { ...r }, leer = (n) => y[n] ?? "";
  for (const f of survey) { if (f.type === "calculate") y[f.name] = evaluar(f.calculation, leer); if (f.name === "z") return f.relevant ? Boolean(evaluar(f.relevant, leer)) : true; }
  return null;
}
test("\"y\" con \"o\": una parte pasa a un conteo, que se añade y se avisa", () => {
  const [x, { estudio }] = traer(libro("${a} = 'si' and (${b} = 'si' or ${n} > 3)")), z = estudio.variables.find((v) => v.id === "z"), k = estudio.variables.find((v) => v.op === "cuenta");
  assert.deepEqual([z.si, z.ademas], [{ v: "a", vals: ["si"] }, [{ v: k.id, op: ">=", n: 1 }]]); assert.deepEqual(k.cuentan.map(({ id: _, ...c }) => c), [{ v: "b", vals: ["si"] }, { v: "n", op: ">", n: 3 }]); assert.match(x.preguntas.find((p) => p.variable.id === "z").avisos.join(), /mezcla/); assert.equal(validarEstandar(estudio).filter((y) => y.variable === "z").length, 0);
  assert.match(leerXlsform(libro("${a} = 'si' and (${b} = 'si' or (${c} = 'si' and (${d} = 'si' or ${n} > 3)))")).preguntas.at(-1).avisos.join(), /No se pudo leer la condición/);
});
test("\"y\" con \"o\": dos preguntas con la misma condición usan un solo conteo, y un cálculo también la puede mezclar", () => {
  const m = "(${a} = 'si' and ${b} = 'si') or ${c} = 'si'", [x] = traer(libro(m, [["select_one sn", "w", "¿w?", m], ["calculate", "cumple", "Cumple", "", "", `if(${m}, 1, 0)`]])); assert.equal(x.preguntas.filter((p) => p.variable.op === "cuenta").length, 1);
  const i = x.indicadores[0].indicador; assert.equal(i.une, "alguna"); assert.deepEqual(i.cond.map((c) => c.v).sort(), ["c", x.preguntas.find((p) => p.variable.op === "cuenta").variable.id].sort());
});
test("\"y\" con \"o\": al azar, el formulario que sale abre lo mismo que el original", () => {
  let s = 11; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, de = (l) => l[Math.floor(r() * l.length)]; let leidas = 0;
  const hoja = () => (r() < 0.25 ? `\${n} ${de([">", "<", ">=", "<="])} ${Math.floor(r() * 9)}` : `\${${de(["a", "b", "c", "d"])}} ${de(["=", "!="])} '${de(["si", "no"])}'`), grupo = (u) => `(${Array.from({ length: 2 + Math.floor(r() * 2) }, hoja).join(` ${u} `)})`;
  for (let k = 0; k < 300; k++) {
    const u = de(["and", "or"]), t = Array.from({ length: 2 + Math.floor(r() * 2) }, (_, n) => (n && r() < 0.5 ? hoja() : grupo(u === "and" ? "or" : "and"))).join(` ${u} `), [x, { estudio }] = traer(libro(t));
    if (/No se pudo leer/.test(x.preguntas.find((p) => p.variable.id === "z").avisos.join())) continue; leidas++;
    for (let j = 0; j < 12; j++) { const y = Object.fromEntries([...["a", "b", "c", "d"].map((n) => [n, de(["si", "no"])]), ["n", Math.floor(r() * 10)]]); assert.equal(abre(estudio, y), Boolean(evaluar(t, (n) => y[n] ?? "")), `${t} ${JSON.stringify(y)}`); }
  }
  assert.ok(leidas > 200, `${leidas} de 300`);
});
test("lo que se niega: \"no marcó\" en varias opciones, y la negación de un grupo, pasan a un conteo", () => {
  const conM = (t) => { const [s, c] = libro(t); s.filas.splice(2, 0, ["select_multiple ms", "m", "¿m?"]); c.filas.push(...["p", "q", "r"].map((x) => ["ms", x, x.toUpperCase()])); return [s, c]; };
  const [x, { estudio }] = traer(conM("not(selected(${m}, 'p'))")), z = estudio.variables.find((v) => v.id === "z"), k = estudio.variables.find((v) => v.op === "cuenta");
  assert.deepEqual([z.si, k.cuentan.map(({ id: _, ...c }) => c)], [{ v: k.id, op: "<=", n: 0 }, [{ v: "m", vals: ["p"] }]]); assert.match(x.preguntas.find((p) => p.variable.id === "z").avisos.join(), /algo no se cumpla/);
  let s = 5; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, de = (l) => l[Math.floor(r() * l.length)]; let leidas = 0;
  const hoja = () => (r() < 0.5 ? `selected(\${m}, '${de(["p", "q", "r"])}')` : `\${${de(["a", "b"])}} = '${de(["si", "no"])}'`), parte = () => { const y = r(); return y < 0.5 ? `not(${hoja()})` : y < 0.7 ? `not(${hoja()} or ${hoja()})` : y < 0.85 ? `not(${hoja()} and ${hoja()})` : hoja(); };
  for (let j = 0; j < 150; j++) {
    const t = Array.from({ length: 1 + Math.floor(r() * 3) }, parte).join(` ${de(["and", "or"])} `), [w, { estudio: e }] = traer(conM(t)); if (/No se pudo leer/.test(w.preguntas.find((p) => p.variable.id === "z").avisos.join())) continue; leidas++;
    for (let i = 0; i < 12; i++) { const y = { a: de(["si", "no"]), b: de(["si", "no"]), m: ["p", "q", "r"].filter(() => r() < 0.5).join(" ") || "q" }; assert.equal(abre(e, y), Boolean(evaluar(t, (n) => y[n] ?? "")), `${t} ${JSON.stringify(y)}`); }
  }
  assert.ok(leidas > 110, `${leidas} de 150`);
  const [, { estudio: e }] = traer(libro("${n} > 0 and ${n} != 5")); assert.deepEqual([0, 3, 5, 6].map((n) => abre(e, { n })), [false, true, false, true]);
});
