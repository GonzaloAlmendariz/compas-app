// El formulario calcula en el campo lo mismo que Compás con la base cargada. Estudios y respuestas al azar, con semilla fija.
import assert from "node:assert/strict";
import { test } from "node:test";
import { armarFuente } from "../src/datos/fuentes.js";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { contar } from "../src/dominio/medicion/indicador.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { evaluar } from "./xpath.mjs";

const azar = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
test("evaluador: blancos, precedencia y funciones", () => {
  const ev = (t, x = {}) => evaluar(t, (n) => x[n] ?? "");
  assert.equal(ev("if(${a} != '' and ${a} >= 2, 1, 0)", { a: "3" }), 1); assert.equal(ev("${a} < 5"), false); assert.equal(ev("2 + 3 * 4"), 14); assert.equal(ev("not(selected(${m}, 'x')) or 1 = 2", { m: "xy z" }), true); assert.equal(ev("${a} div ${b}", { a: "3", b: "2" }), 1.5);
});
function estudioAlAzar(r) {
  const n = (a, b) => a + Math.floor(r() * (b - a + 1)), de = (l) => l[n(0, l.length - 1)], ops = (k) => Array.from({ length: k }, (_, i) => ({ valor: `o${i}`, rotulo: `Opción ${i}` }));
  const variables = [{ id: "codigo", clase: "codigo", uso: "identificacion", nombre: "", pregunta: "Código", ayuda: "", prefijo: "", cifras: 0 }], secciones = []; let serie = 0;
  const condicion = (v) => { const id = `c${serie++}`; if (!v.opciones) return { id, v: v.id, op: de([">=", "<=", ">", "<"]), n: n(0, 6) }; const vals = v.opciones.filter((x) => !x.sinDato).map((x) => x.valor).filter(() => r() < 0.5); return { id, v: v.id, vals: vals.length ? vals : ["o0"], ...(v.clase === "multiple" && r() < 0.5 && { todas: true }) }; };
  const sin = ({ id, ...c }) => c, abre = (x) => { const p = variables.filter((v) => v.clase !== "codigo" && !v.fecha); if (!p.length || r() < 0.5) return x; const c = condicion(de(p)); if (r() < 0.3) { const d = condicion(de(p)); if (d.v !== c.v) return { ...x, si: sin(c), ademas: [sin(d)], ...(r() < 0.5 && { abren: "alguna" }) }; } return { ...x, si: sin(c) }; };
  for (let k = 0; k < 7; k++) {
    if (k === 3 && r() < 0.6) secciones.push(abre({ id: "s1", nombre: "Sección" }));
    const clase = de(["opciones", "multiple", "entero", "entero"]), v = abre({ id: `v${k}`, clase, nombre: `V${k}`, pregunta: `Pregunta ${k}`, ayuda: "", ...(clase === "entero" ? { minimo: 0, maximo: 9, unidad: "", tramos: [0] } : { opciones: ops(n(2, 4)) }), ...(k >= 3 && secciones.length && { seccion: "s1" }) }); const otra = v.opciones && r() < 0.4 && variables.find((y) => y.clase === "opciones"); if (otra) Object.assign(v, { segun: otra.id, opciones: v.opciones.map((o) => (r() < 0.8 ? { ...o, de: de(otra.opciones).valor } : o)) }); if (r() < 0.3) { if (v.opciones) v.opciones.push({ valor: "ns", rotulo: "No sabe", sinDato: true, ...(clase === "multiple" && { sola: true }) }); else v.noSabe = 99; if (r() < 0.5) v.noResponde = 98; } variables.push(v);
  }
  const nums = variables.filter((v) => v.clase === "entero"); if (nums.length > 1) variables.push({ id: "calc", clase: "calculada", nombre: "Calc", pregunta: "", op: de(["div", "por", "mas", "menos"]), a: nums[0].id, b: r() < 0.3 ? de([2, 7, 0.5]) : nums[1].id, unidad: "" });
  if (nums.length > 2 && r() < 0.6) variables.push({ id: "calc2", clase: "calculada", nombre: "Calc2", pregunta: "", op: de(["div", "por", "mas", "menos"]), ...(r() < 0.5 ? { a: "calc", b: nums[2].id } : { a: nums[2].id, b: "calc" }), unidad: "" });
  if (r() < 0.6) { const f = (id) => abre({ id, clase: "entero", fecha: true, nombre: id, pregunta: id, ayuda: "", minimo: 45292, maximo: 46022 }), t = de(["dias", "semanas", "meses", "anos"]); variables.push(f("fa"), f("fb"), { id: "lapso", clase: "calculada", nombre: "Lapso", pregunta: "", ayuda: "", op: t, a: "fa", b: "fb", unidad: { dias: "días", semanas: "semanas", meses: "meses", anos: "años" }[t] }); }
  const conOpc = variables.filter((v) => v.opciones).slice(0, n(0, 2)); for (const v of conOpc) v.opciones = v.opciones.map((o) => (o.sinDato ? o : { ...o, puntos: n(-1, 4) }));
  const pesan = (v) => { const p = v.suman.filter(() => r() < 0.4).map((x) => [x, de([0.1, 0.2, 0.7, 2, 3])]); return p.length ? { ...v, pesos: Object.fromEntries(p) } : v; };
  if (conOpc.length > 1) variables.push(pesan({ id: "escala", clase: "calculada", nombre: "Escala", pregunta: "", op: "total", media: true, suman: conOpc.map((v) => v.id), unidad: "" }));
  if (nums.length > 1) variables.push(pesan({ id: "total", clase: "calculada", nombre: "Total", pregunta: "", op: "total", suman: [...nums.map((v) => v.id), ...conOpc.map((v) => v.id), ...(variables.some((v) => v.id === "calc2") ? ["calc2"] : [])], unidad: "" }));
  variables.push({ id: "conteo", clase: "calculada", nombre: "Conteo", pregunta: "", op: "cuenta", cuentan: variables.slice(2, 5).map(condicion), unidad: "" });
  const lista = (k) => { const l = variables.filter((v) => v.clase !== "codigo" && !v.fecha).sort(() => r() - 0.5).slice(0, k); return l.map(condicion); };
  const indicadores = Array.from({ length: 4 }, (_, k) => { const cond = lista(n(1, 3)), une = de(["todas", "alguna", "minimo"]); return { id: `i_${k + 1}`, nombre: `Indicador ${k + 1}`, origen: "", meta: null, tipo: "porcentaje", une, ...(une === "minimo" && { cuantas: n(1, cond.length) }), cond, base: r() < 0.4 ? lista(1) : [], num: null, den: null }; });
  return { ...estudioVacio("azar"), nombre: "Azar", uno: "caso", varios: "casos", variables, secciones, indicadores };
}
/** Llena el formulario como en el campo: una pregunta cuya condición no se cumple queda en blanco. */
function llenar(e, survey, r) {
  const x = {}, leer = (n) => x[n] ?? "", abiertas = [true], col = Object.fromEntries(survey[0].map((c, i) => [c, i]));
  for (const f of survey.slice(1)) {
    const tipo = f[col.type], abre = abiertas.at(-1) && (!f[col.relevant] || evaluar(f[col.relevant], leer));
    let v = e.variables.find((y) => y.id === f[col.name]);
    if (tipo === "begin_group") { abiertas.push(Boolean(abre)); continue; } if (tipo === "end_group") { abiertas.pop(); continue; }
    if (tipo === "calculate") { const y = evaluar(f[col.calculation], leer); x[f[col.name]] = String(y); continue; }
    if (!v || v.clase === "codigo" || !abre || r() < 0.15) continue;
    if (v.opciones) v = { ...v, opciones: v.opciones.filter((o) => !v.segun || !o.de || o.de === x[v.segun]) }; if (v.opciones && !v.opciones.length) continue;
    x[v.id] = v.fecha ? new Date(Date.UTC(2024, 0, 1 + Math.floor(r() * 731))).toISOString().slice(0, 10) : v.clase === "entero" ? (v.noSabe && r() < 0.25 ? (v.noResponde && r() < 0.5 ? "98" : "99") : null) ?? String(Math.floor(r() * 10)) : v.clase === "opciones" ? v.opciones[Math.floor(r() * v.opciones.length)].valor : v.opciones.filter(() => r() < 0.4).map((o) => o.valor).join(" "); if (v.clase === "multiple" && /\bns\b/.test(x[v.id])) x[v.id] = "ns";
  }
  return x;
}
test("formulario: cada indicador da en el campo lo mismo que en la base, en 150 estudios al azar", () => {
  for (let s = 1; s <= Number(process.env.CASOS ?? 150); s++) {
    const r = azar(s * 7919), x0 = estudioAlAzar(r), e = s % 2 ? x0 : { ...x0, variables: x0.variables.map((v) => ({ ...v, conserva: true })) }, survey = xlsform(e, "1")[0].filas, vs = e.variables.filter((v) => v.clase !== "calculada" && survey.some((f) => f[1] === v.id));
    const llenos = Array.from({ length: 12 }, (_, k) => ({ ...llenar(e, survey, r), codigo: `C${k + 1}` })), columnas = Object.fromEntries(vs.map((v, j) => [v.id, j])), hoja = { nombre: "Datos", filas: [vs.map((v) => v.id), ...llenos.map((x) => vs.map((v) => x[v.id] ?? ""))] };
    const con = { ...e, fuentes: [{ ...armarFuente(e, { hoja, columnas, nombre: "Kobo", archivo: "kobo.xlsx", medicion: "base", pregunta: "igual" }), id: "f1" }] }, o = ordenar(con);
    for (const i of e.indicadores) for (const x of llenos) {
      const c = contar(con, o.registros.filter((y) => y.codigo === x.codigo), i), base = i.base.length ? x[`${i.id}_base`] : "1", campo = base === "0" ? "fuera" : base === "" || x[i.id] === "" ? "falta" : x[i.id];
      const app = !c.total ? "fuera" : !c.conDato ? "falta" : String(c.si); assert.equal(app, campo, `semilla ${s}, ${JSON.stringify(i)}, ${JSON.stringify(x)}, ${JSON.stringify(e.variables)}, ${JSON.stringify(e.secciones)}`);
    }
  }
});
test("formulario: leído de nuevo da los mismos cálculos, en 150 estudios al azar", () => {
  for (let s = 1; s <= Number(process.env.CASOS ?? 150); s++) {
    const e = estudioAlAzar(azar(s * 7919)), h = xlsform(e, "1"), x = leerXlsform(h), t = traerPreguntas({ ...estudioVacio("azar"), nombre: "Azar", variables: e.variables.slice(0, 1) }, x, [], false, false, x.indicadores.map((i) => i.indicador.id)).estudio;
    const calculos = (y) => xlsform(y, "1")[0].filas.filter((f) => f[0] === "calculate").map((f) => [f[1], f[8]]); assert.deepEqual([x.omitidas, calculos(t)], [[], calculos(e)], `semilla ${s}`);
  }
});
