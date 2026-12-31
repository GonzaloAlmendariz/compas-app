// Reescribir las condiciones de un formulario ajeno no puede cambiar lo que dicen.
import assert from "node:assert/strict";
import { test } from "node:test";
import { desplegar, gruposDeNumero } from "../src/datos/desplegar.js";
import { leerXlsform } from "../src/datos/leer-xlsform.js";
import { evaluar } from "./xpath.mjs";

const calculo = (name, calculation) => ({ type: "calculate", name, calculation }), rel = (relevant) => ({ type: "integer", name: "x", relevant });
const CASOS = Number(process.env.CASOS ?? 400), queda = (t, ...antes) => desplegar([...antes, rel(t)]).at(-1).relevant;

test("negaciones, grupos y cálculos intermedios, a mano", () => {
  const grupo = calculo("gr", "if(${ed} < 18, 'menor', if(${ed} < 60, 'adulto', 'mayor'))"), marca = calculo("m", "if(${a} = '1' and ${n} > 3, 1, 0)");
  assert.equal(queda("${gr} = 'menor'", grupo), "${ed} < 18"); assert.equal(queda("${gr} = 'adulto'", grupo), "${ed} >= 18 and ${ed} < 60"); assert.equal(queda("${gr} = 'mayor'", grupo), "${ed} >= 60"); assert.equal(queda("${gr} != 'mayor'", grupo), "${ed} < 60");
  assert.equal(queda("not(${a} = '1' or ${n} > 3)"), "${a} != '1' and ${n} <= 3"); assert.equal(queda("${m} = 1 and ${b} = '1'", marca), "${a} = '1' and ${n} > 3 and ${b} = '1'"); assert.equal(queda("${m} = 0", marca), "${a} != '1' or ${n} <= 3");
  // Lo que no hace falta reescribir queda letra por letra
  for (const t of ["(${a} = '1')  and ${n}>3", "not(selected(${v}, 'nada'))", "${n} != ''"]) assert.equal(queda(t), t);
  assert.equal(desplegar([calculo("i", "if(${a} = '1', if(${b} = '1', 1, 0), 0)")])[0].calculation, "if(${a} = '1' and ${b} = '1', 1, 0)");
  for (const t of ["if(${a} = '1', 1, 0)", "if(${a} = '', '', if(${a} = '1', 1, 0))"]) assert.equal(desplegar([calculo("i", t)])[0].calculation, t);
  assert.deepEqual([...gruposDeNumero([grupo, marca])], [["gr", { de: "ed", cortes: [18, 60] }]]);
});

test("al azar: el formulario original y el reescrito dan lo mismo con cualquier respuesta", () => {
  let s = 20261231; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, uno = (l) => l[Math.floor(r() * l.length)]; let distintas = 0;
  const DATOS = [1, 2, 3].flatMap((a) => [1, 2].flatMap((b) => [0, 1, 2, 3, 4, 5].map((n) => ({ a: String(a), b: String(b), n }))));
  for (let caso = 0; caso < CASOS; caso++) {
    const calculos = [], atomo = () => { const c = calculos.length && r() < 0.35 && uno(calculos); return c ? `\${${c.name}} ${uno(["=", "=", "!="])} ${uno(c.valores)}` : r() < 0.5 ? `\${${uno(["a", "b"])}} ${uno(["=", "!="])} '${uno([1, 2, 3])}'` : `\${n} ${uno(["<", "<=", ">", ">="])} ${uno([0, 1, 2, 3, 4, 5])}`; };
    const cond = (h) => (h && r() < 0.55 ? uno([() => `(${cond(h - 1)}) and (${cond(h - 1)})`, () => `(${cond(h - 1)}) or (${cond(h - 1)})`, () => `not(${cond(h - 1)})`])() : atomo());
    const rama = (h, v) => (h && r() < 0.5 ? `if(${cond(1)}, ${rama(h - 1, v)}, ${rama(h - 1, v)})` : uno(v));
    for (let k = 0; k < 3; k++) { const valores = uno([["1", "0"], ["'x'", "'y'", "'z'"]]); calculos.push({ ...calculo(`c${k}`, `if(${cond(2)}, ${rama(2, valores)}, ${rama(2, valores)})`), valores }); }
    const filas = [...calculos.map(({ valores, ...f }) => f), rel(cond(3))], otras = desplegar(filas);
    distintas += filas.some((f, k) => f.relevant !== otras[k].relevant || f.calculation !== otras[k].calculation);
    for (const d of DATOS) {
      const da = (l) => { const v = { ...d }; return l.map((f) => { const x = evaluar(f.calculation ?? f.relevant, (n) => v[n] ?? ""); v[f.name] = x; return f.calculation ? String(x) : Boolean(x); }); };
      assert.deepEqual(da(otras), da(filas), JSON.stringify({ d, filas, otras }, null, 1));
    }
  }
  assert.ok(distintas > CASOS * 0.6, `solo ${distintas} se reescribieron`);
});

test("un formulario con grupos de edad: la condición se conserva y los tramos quedan en la edad", () => {
  const x = leerXlsform([{ nombre: "survey", filas: [["type", "name", "label", "relevant", "constraint", "calculation"], ["integer", "ed", "Edad", "", ". >= 0 and . <= 110"], ["calculate", "gr", "Grupo de edad", "", "", "if(${ed} <= 17, 1, if(${ed} < 60, 2, 3))"], ["select_one sn", "asiste", "¿Asiste a la escuela?", "${gr} = 1"], ["calculate", "i", "Asiste", "", "", "if(${gr} = 1, if(${asiste} = 'si', 1, 0), 0)"]] }, { nombre: "choices", filas: [["list_name", "name", "label"], ["sn", "si", "Sí"], ["sn", "no", "No"]] }]);
  const [ed, asiste] = x.preguntas; assert.deepEqual(ed.variable.tramos, [0, 18, 60]); assert.match(ed.avisos.join(), /agrupaba en "Grupo de edad"/); assert.deepEqual(asiste.variable.si, { v: "ed", op: "<=", n: 17 });
  assert.deepEqual(x.indicadores[0].indicador.cond.map(({ id, ...c }) => c), [{ v: "ed", op: "<=", n: 17 }, { v: "asiste", vals: ["si"] }]); assert.deepEqual(x.omitidas, []);
});

test("distinto de: si la otra pregunta puede no hacerse, se avisa que aquí no abre", () => {
  const x = (otra) => leerXlsform([{ nombre: "survey", filas: [["type", "name", "label", "relevant"], ["select_one sn", "a", "A"], ["select_one sn", "b", "B", otra], ["integer", "c", "C", "not(${b} = 'si')"]] }, { nombre: "choices", filas: [["list_name", "name", "label"], ["sn", "si", "Sí"], ["sn", "no", "No"]] }]).preguntas[2].avisos.filter((t) => /también/.test(t));
  assert.deepEqual(x("${a} = 'si'"), ['El archivo también la abría si no se había hecho "B". Aquí no']); assert.deepEqual(x(""), []);
});
