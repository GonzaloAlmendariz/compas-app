// Estudios armados al azar, con semilla fija. La cifra se compara con una cuenta aparte, escrita sin usar el código de la app.
import assert from "node:assert/strict";
import { test } from "node:test";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { calcular, cruzar } from "../src/dominio/medicion/indicador.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";

const azar = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const OPS = { ">=": (x, n) => x >= n, "<=": (x, n) => x <= n, "=": (x, n) => x === n, ">": (x, n) => x > n, "<": (x, n) => x < n };

function estudio(r) {
  const n = (k) => Math.floor(r() * k), uno = (l) => l[n(l.length)], cond = (id) => (r() < 0.5 ? { id, v: "op", vals: uno([["a"], ["b"], ["a", "c"]]) } : { id, v: uno(["x", "y"]), op: uno([">=", "<=", "=", ">", "<"]), n: 1 + n(9) });
  const variables = [{ id: "cod", clase: "codigo", uso: "identificacion", nombre: "Código", pregunta: "Código", prefijo: "C", cifras: 3 }, { id: "op", clase: "opciones", nombre: "Opción", pregunta: "Opción", cruce: true, opciones: ["a", "b", "c"].map((v) => ({ valor: v, rotulo: `Clase ${v}` })) },
    { id: "x", clase: "entero", nombre: "Equis", pregunta: "Equis", minimo: 0, maximo: 10, unidad: "", tramos: [0] }, { id: "y", clase: "entero", nombre: "Ye", pregunta: "Ye", minimo: 1, maximo: 10, unidad: "", tramos: [0] }];
  const tipo = uno(["porcentaje", "porcentaje", "promedio", "razon"]), c = Array.from({ length: 1 + n(3) }, (_, k) => cond(`c${k}`)), une = uno(["todas", "alguna", "minimo"]);
  const ind = { ...estudioVacio("").indicadores[0], id: "i_1", nombre: "I", tipo, une, cuantas: 1 + n(c.length), cond: tipo === "porcentaje" ? c : [], base: r() < 0.4 ? [cond("b")] : [], num: "x", den: tipo === "razon" ? "y" : "", pct: tipo === "razon" && r() < 0.5 ? true : undefined };
  const crudo = { op: () => uno(["Clase A", "clase b", "CLASE C", "a", "b", "c", "", "zz", "otra cosa"]), x: () => uno([n(11), String(n(11)), n(11), "", "99", "mucho"]), y: () => uno([1 + n(10), 1 + n(10), String(1 + n(10)), "", "0"]) };
  const filas = Array.from({ length: 4 + n(14) }, (_, k) => ({ cod: `c ${k + 1}`, op: crudo.op(), x: crudo.x(), y: crudo.y() }));
  if (ind.pct) for (const q of filas) if (Number(q.x) <= 10 && q.x !== "" && Number(q.y) > 0 && Number(q.x) > Number(q.y)) q.x = Number(q.y); // en un porcentaje de un total, la parte no pasa del total
  const f = { id: "f1", nombre: "F1", archivo: "", cargada: "2026-01-01", medicion: "base", preguntas: {}, sinOpciones: {}, columnas: { cod: "a", op: "b", x: "c", y: "d" }, filas };
  return conIndicador({ ...estudioVacio("s"), uno: "caso", varios: "casos", variables, indicadores: [ind], fuentes: [f] }, "i_1");
}
/** La cuenta, desde los valores finales. */
function cuenta(i, casos) {
  const vale = (c, k) => (c.vals ? c.vals.includes(k.op) : OPS[c.op](k[c.v], c.n)), base = casos.filter((k) => i.base.every((c) => vale(c, k)));
  if (i.tipo === "porcentaje") { const si = base.filter((k) => { const n = i.cond.filter((c) => vale(c, k)).length; return i.une === "todas" ? n === i.cond.length : n >= (i.une === "alguna" ? 1 : i.cuantas); }).length; return base.length ? (si / base.length) * 100 : null; }
  const s = (v) => base.reduce((a, k) => a + k[v], 0), den = i.tipo === "razon" ? s("y") : base.length; return den ? (s("x") / den) * (i.pct ? 100 : 1) : null;
}

test("al azar: al resolver lo pendiente, la cifra coincide con la cuenta aparte y cae en el rango anunciado", () => {
  const r = azar(20261231), cerca = (a, b) => (a === null ? b === null : Math.abs(a - b) < 1e-9); let conRango = 0;
  for (let k = 0; k < 400; k++) {
    const e = estudio(r), o = ordenar(e), antes = calcular(e, o, "base"), i = e.indicadores[0];
    for (let v = 0; v < 3; v++) {
      const valores = {}; for (const l of o.lecturas.values()) valores[l.clave] = { valor: l.variable.id === "op" ? "abc"[Math.floor(r() * 3)] : (l.variable.id === "y" ? 1 : 0) + Math.floor(r() * (l.variable.id === "y" ? 10 : 11)), autor: "A", fecha: "2026-01-01", motivo: "m" };
      // Lo que ninguna condición usa no aparece por revisar: no cambia la cifra
      const w = { ...e, valores }, p = ordenar(w), fin = calcular(w, p, "base"), todos = p.registros.map((x) => x.valores), choca = (c) => Boolean(i.pct) && c.x > c.y, casos = todos.filter((c) => !choca(c)), fuera = todos.filter((c) => choca(c) && i.base.every((b) => (b.vals ? b.vals.includes(c.op) : true))), dice = `estudio ${k}: ${JSON.stringify(i)}`;
      assert.ok(cerca(fin.cifra, cuenta(i, casos)), `${dice}. App ${fin.cifra}, cuenta ${cuenta(i, casos)}`); assert.ok(i.base.some((b) => !b.vals) || fin.pendientes === fuera.length, dice); // la parte mayor que el total queda por revisar
      if (fin.cifra !== null && antes.minimo !== null && !todos.some(choca)) { conRango++; assert.ok(fin.cifra >= antes.minimo - 1e-9 && fin.cifra <= antes.maximo + 1e-9, `${dice}. ${fin.cifra} fuera de ${antes.minimo} a ${antes.maximo}`); }
      const partes = cruzar(w, p, "base", "op"); assert.equal(partes.reduce((n, x) => n + x.total, 0), fin.total, dice);
    }
  }
  assert.ok(conRango > 500, String(conRango));
});
