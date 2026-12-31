// Modelo del constructor: variables, relaciones, indicadores, cálculo y XLSForm. Funciones puras, sin interfaz.
//
// estudio = { uno, varios, variables, indicadores, registros }
// variable  = { id, nombre, pregunta, ayuda, clase: "codigo" | "opciones" | "entero" | "calculada", cruce,
//               opciones: [{ valor, rotulo }] | minimo, maximo, unidad | a, op, b, unidad,
//               si: null | { v, vals } }                       se pregunta solo si v tiene una de esas respuestas
// indicador = { id, nombre, tipo: "porcentaje" | "promedio" | "razon", une: "todas" | "alguna", cond, base, num, den }
// condición = { id, v, vals: [valor] }  o  { id, v, op: ">=" | "<=" | "=", n }
//
// Un valor tiene tres estados: hay dato, falta, o la pregunta no correspondía. Una condición sobre una pregunta que
// no correspondía no se cumple. Una condición sobre un dato que falta queda sin resolver, no en falso.
import { idDesde, limpio } from "../../src/dominio/util.js";

export const SIGNOS = { ">=": "o más", "<=": "o menos", "=": "exactamente" };
export const OPERACIONES = { div: "÷", por: "×", mas: "+", menos: "−" };
export const TIPOS = [
  { id: "porcentaje", nombre: "Porcentaje", detalle: "Registros que cumplen, entre los que tienen dato" },
  { id: "promedio", nombre: "Promedio", detalle: "Media de una variable numérica" },
  { id: "razon", nombre: "Razón de totales", detalle: "Total de una variable entre el total de otra" },
];
export const variable = (e, id) => e.variables.find((v) => v.id === id);
export const esNumero = (v) => v?.clase === "entero" || v?.clase === "calculada";
export const lista = (a, y = "o") => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} ${y === "o" && /^h?o/i.test(a.at(-1)) ? "u" : y === "y" && /^h?i(?!e)/i.test(a.at(-1)) ? "e" : y} ${a.at(-1)}`);
export const rotulos = (v, vals) => v.opciones.filter((o) => vals.includes(o.valor)).map((o) => o.rotulo || "Sin texto");

/** La respuesta que pide una condición, en palabras. "" si falta definirla. */
export function respuesta(e, c) {
  const v = variable(e, c.v);
  if (!v) return "";
  if (v.clase === "opciones") return lista(rotulos(v, c.vals ?? []));
  if (typeof c.n !== "number") return "";
  return c.op === "=" ? `${c.n}` : `${c.n} ${SIGNOS[c.op]}`;
}

// ---------- Cálculo ----------
const FALTA = { estado: "falta" }, NO = { estado: "no" };
const operar = (op, a, b) => (op === "div" ? a / b : op === "por" ? a * b : op === "mas" ? a + b : a - b);

export function valor(e, r, id) {
  const v = variable(e, id);
  if (!v) return FALTA;
  if (v.clase === "calculada") {
    const a = valor(e, r, v.a), b = valor(e, r, v.b);
    if (a.estado === "no" || b.estado === "no") return NO;
    if (a.estado === "falta" || b.estado === "falta" || (v.op === "div" && b.x === 0)) return FALTA;
    return { estado: "dato", x: operar(v.op, a.x, b.x) };
  }
  if (v.si?.vals.length) { // sin respuesta elegida, la condición todavía no rige
    const s = valor(e, r, v.si.v);
    if (s.estado !== "dato") return s;
    if (!v.si.vals.includes(s.x)) return NO;
  }
  const x = r[id];
  return x === "" || x === null || x === undefined ? FALTA : { estado: "dato", x };
}

const comparar = (op, x, n) => (op === ">=" ? x >= n : op === "<=" ? x <= n : x === n);
/** true, false o null si falta el dato. */
export function cumple(e, r, c) {
  const d = valor(e, r, c.v);
  if (d.estado !== "dato") return d.estado === "no" ? false : null;
  return variable(e, c.v).clase === "opciones" ? c.vals.includes(d.x) : comparar(c.op, d.x, c.n);
}
const todas = (a) => (a.includes(false) ? false : a.includes(null) ? null : true);
const alguna = (a) => (a.includes(true) ? true : a.includes(null) ? null : false);
export const entra = (e, r, i) => todas(i.base.map((c) => cumple(e, r, c)));
export const suma = (e, r, i) => (i.une === "alguna" ? alguna : todas)(i.cond.map((c) => cumple(e, r, c)));

/** Entre qué valores puede estar un dato. Lo que falta va del mínimo al máximo de su variable. */
function limites(e, r, id) {
  const v = variable(e, id), d = valor(e, r, id);
  if (d.estado === "dato") return [d.x, d.x];
  if (v.clase !== "calculada") return [v.minimo ?? -Infinity, v.maximo ?? Infinity];
  const a = limites(e, r, v.a), b = limites(e, r, v.b);
  if (v.op === "div" && b[0] <= 0) return [-Infinity, Infinity];
  const t = a.flatMap((x) => b.map((y) => operar(v.op, x, y)));
  return [Math.min(...t), Math.max(...t)];
}

/** Motivo por el que un indicador todavía no se puede calcular, o "". */
export function falta(e, i) {
  if (i.tipo === "porcentaje" && !i.cond.length) return "Falta una variable";
  if (i.tipo === "promedio" && !i.num) return "Falta la variable que se promedia";
  if (i.tipo === "razon" && (!i.num || !i.den)) return i.num ? "Falta la variable del divisor" : "Falta la variable del total";
  const c = [...(i.tipo === "porcentaje" ? i.cond : []), ...i.base].find((x) => !respuesta(e, x));
  return c ? `Falta la respuesta de "${variable(e, c.v).nombre}"` : "";
}

/** Extremos de total entre total. Con un total negativo, el divisor menor da el extremo más lejano de cero. */
function acotar(rangos) {
  const [a, b, c, d] = rangos.reduce((s, x) => s.map((y, k) => y + x[k]), [0, 0, 0, 0]), finito = (x) => (Number.isFinite(x) ? x : null);
  return c > 0 ? { minimo: finito(a / (a < 0 ? c : d)), maximo: finito(b / (b < 0 ? d : c)) } : { minimo: null, maximo: null };
}

/**
 * Resultado de un indicador.
 * cifra: con los registros que tienen dato. minimo y maximo: donde quedaría según lo que falta. null si no se puede acotar.
 */
export function calcular(e, i, registros = e.registros) {
  const motivo = falta(e, i);
  if (motivo) return { motivo };
  let si = 0, no = 0, sinDato = 0, dudaSi = 0, dudaNo = 0, dudaNada = 0; // duda: no se sabe si entra a la base
  const nums = [], pares = [], rangos = [];
  let baseDudosa = false;
  for (const r of registros) {
    const b = entra(e, r, i);
    if (b === false) continue;
    if (i.tipo === "porcentaje") {
      const s = suma(e, r, i);
      if (b === null) { if (s === true) dudaSi++; else if (s === false) dudaNo++; else dudaNada++; } else if (s === null) sinDato++; else if (s) si++; else no++;
      continue;
    }
    if (b === null) { baseDudosa = true; sinDato++; continue; }
    const a = valor(e, r, i.num), d = i.tipo === "razon" ? valor(e, r, i.den) : null;
    if (a.estado === "no" || d?.estado === "no") continue;
    const la = limites(e, r, i.num), ld = d ? limites(e, r, i.den) : [1, 1];
    rangos.push([...la, ...ld]);
    if (a.estado === "falta" || d?.estado === "falta") { sinDato++; continue; }
    pares.push([a.x, d ? d.x : 1]);
    nums.push(a.x);
  }
  if (i.tipo === "porcentaje") {
    const con = si + no, p = (a, b) => (b ? (100 * a) / b : null);
    return { si, conDato: con, sinDato: sinDato + dudaSi + dudaNo + dudaNada, cifra: p(si, con),
      minimo: p(si, con + sinDato + dudaNo + dudaNada), maximo: p(si + sinDato + dudaSi + dudaNada, con + sinDato + dudaSi + dudaNada) };
  }
  const razon = (l) => { const t = l.reduce((s, x) => [s[0] + x[0], s[1] + x[1]], [0, 0]), x = t[1] ? t[0] / t[1] : null; return Number.isFinite(x) ? x : null; };
  return { conDato: nums.length, sinDato, cifra: razon(pares), ...(baseDudosa ? { minimo: null, maximo: null } : acotar(rangos)), totales: pares.reduce((s, x) => [s[0] + x[0], s[1] + x[1]], [0, 0]) };
}

/** Cuántos registros quedan en cada paso de un porcentaje. */
export function pasos(e, i) {
  if (falta(e, i) || i.tipo !== "porcentaje") return [];
  const enBase = e.registros.filter((r) => entra(e, r, i) === true);
  const conDato = enBase.filter((r) => suma(e, r, i) !== null), out = [];
  if (i.base.length) out.push({ texto: `Todos los ${e.varios}`, n: e.registros.length }, { texto: i.base.map((c) => `${variable(e, c.v).nombre}: ${respuesta(e, c)}`).join(", "), n: enBase.length });
  else out.push({ texto: `Todos los ${e.varios}`, n: enBase.length });
  out.push({ texto: "Con dato", n: conDato.length, base: true });
  let quedan = conDato;
  i.cond.forEach((c, k) => {
    if (i.une === "todas") quedan = quedan.filter((r) => cumple(e, r, c) === true);
    else quedan = conDato.filter((r) => i.cond.slice(0, k + 1).some((x) => cumple(e, r, x) === true));
    out.push({ texto: `${k ? (i.une === "todas" ? "y " : "o ") : ""}${variable(e, c.v).nombre}: ${respuesta(e, c)}`, n: quedan.length, suma: true });
  });
  return out;
}

export function porCategoria(e, i, id) {
  const v = variable(e, id);
  return v.opciones.map((o) => ({ nombre: o.rotulo, ...calcular(e, i, e.registros.filter((r) => { const d = valor(e, r, id); return d.estado === "dato" && d.x === o.valor; })) }));
}

// ---------- Relaciones ----------
/** Para qué sirve cada variable. Lo que no sirve para nada queda fuera del formulario. */
export function usos(e) {
  const u = new Map(e.variables.map((v) => [v.id, []])), poner = (id, x) => u.get(id)?.push(x);
  for (const v of e.variables) {
    if (v.clase === "codigo") poner(v.id, { tipo: "identificacion", nombre: "Identificación" });
    if (v.cruce) poner(v.id, { tipo: "cruce", nombre: "Cruce" });
  }
  for (const i of e.indicadores) for (const id of new Set(variablesDe(i))) poner(id, { tipo: "indicador", id: i.id, nombre: i.nombre || "Indicador sin nombre" });
  const hechas = new Set();
  for (let otra = true; otra;) {
    otra = false;
    for (const v of e.variables) {
      if (hechas.has(v.id) || !u.get(v.id).length) continue;
      hechas.add(v.id); otra = true;
      if (v.si) poner(v.si.v, { tipo: "salto", id: v.id, nombre: `Condición de "${v.nombre}"` });
      if (v.clase === "calculada") for (const x of new Set([v.a, v.b])) poner(x, { tipo: "calculo", id: v.id, nombre: `Cálculo de "${v.nombre}"` });
    }
  }
  return u;
}
export const variablesDe = (i) => [...(i.tipo === "porcentaje" ? i.cond.map((c) => c.v) : [i.num, i.tipo === "razon" ? i.den : null]), ...i.base.map((c) => c.v)].filter(Boolean);

let serie = 0;
export const idCondicion = () => `c${Date.now().toString(36)}${serie++}`;
export const condicionNueva = (v) => (v.clase === "opciones" ? { id: idCondicion(), v: v.id, vals: [] } : { id: idCondicion(), v: v.id, op: ">=", n: null });

/** Une una variable a un indicador en el lugar que le toca. { indicador, condicion } o { motivo } si no se puede. */
export function conectar(e, i, id, lugar) {
  const v = variable(e, id);
  if (v.clase === "codigo") return { motivo: "El código identifica al registro y no se calcula" };
  if (lugar === "base" || (i.tipo === "porcentaje" && lugar !== "num" && lugar !== "den")) {
    const c = condicionNueva(v), en = lugar === "base" ? "base" : "cond";
    const ya = i[en].find((x) => x.v === id);
    return ya ? { indicador: i, condicion: ya.id } : { indicador: { ...i, [en]: [...i[en], c] }, condicion: c.id };
  }
  if (!esNumero(v)) return { motivo: `"${v.nombre}" no es numérica. Un ${i.tipo === "razon" ? "total" : "promedio"} necesita números` };
  const en = lugar ?? (i.tipo === "razon" && i.num ? "den" : "num");
  return { indicador: { ...i, [en]: id } };
}

/** Retira una variable y todo lo que apuntaba a ella. */
export function retirarVariable(e, id) {
  const fuera = new Set([id, ...e.variables.filter((v) => v.clase === "calculada" && (v.a === id || v.b === id)).map((v) => v.id)]);
  return { ...e, variables: e.variables.filter((v) => !fuera.has(v.id)).map((v) => (v.si && fuera.has(v.si.v) ? { ...v, si: null } : v)),
    indicadores: e.indicadores.map((i) => ({ ...i, cond: i.cond.filter((c) => !fuera.has(c.v)), base: i.base.filter((c) => !fuera.has(c.v)), num: fuera.has(i.num) ? null : i.num, den: fuera.has(i.den) ? null : i.den })) };
}
export function retirarOpcion(e, id, valorOpcion) {
  const sin = (x) => (x.v === id && x.vals ? { ...x, vals: x.vals.filter((y) => y !== valorOpcion) } : x);
  return { ...e, variables: e.variables.map((v) => ({ ...v, ...(v.id === id && { opciones: v.opciones.filter((o) => o.valor !== valorOpcion) }), ...(v.si && { si: sin(v.si) }) })), indicadores: e.indicadores.map((i) => ({ ...i, cond: i.cond.map(sin), base: i.base.map(sin) })) };
}
/** Preguntas anteriores que pueden decidir si esta se hace. */
export const posiblesSaltos = (e, id) => e.variables.slice(0, e.variables.findIndex((v) => v.id === id)).filter((v) => v.clase === "opciones");
/** Motivo que impide mover una pregunta un lugar, o "". */
export function motivoMover(e, id, paso) {
  const k = e.variables.findIndex((v) => v.id === id), v = e.variables[k], o = e.variables[k + paso];
  if (!o) return paso < 0 ? "Es la primera" : "Es la última";
  const depende = (x, y) => x.si?.v === y.id || (x.clase === "calculada" && (x.a === y.id || x.b === y.id));
  if (paso < 0 && depende(v, o)) return `Depende de "${o.nombre}"`;
  if (paso > 0 && depende(o, v)) return `"${o.nombre}" depende de esta`;
  return "";
}

// ---------- XLSForm ----------
const S = (id) => `\${${id}}`;
const o = (a) => (a.length > 1 ? `(${a.join(" or ")})` : a[0]);
const OP = { div: "div", por: "*", mas: "+", menos: "-" };
const eligio = (id, vals) => o(vals.map((x) => `${S(id)} = '${x}'`));
const cumpleX = (e, c) => (variable(e, c.v).clase === "opciones" ? eligio(c.v, c.vals) : `(${S(c.v)} != '' and ${S(c.v)} ${c.op} ${c.n})`);
/** Expresión que es cierta si la pregunta no correspondía. "" si siempre se hace. */
function noCorresponde(e, id) {
  const v = variable(e, id);
  if (v.clase === "calculada") return [...new Set([noCorresponde(e, v.a), noCorresponde(e, v.b)])].filter(Boolean).join(" or ");
  if (!v.si?.vals.length) return "";
  return [`(${S(v.si.v)} != '' and not(${eligio(v.si.v, v.si.vals)}))`, noCorresponde(e, v.si.v)].filter(Boolean).join(" or ");
}
const noCumpleX = (e, c) => o([`(${S(c.v)} != '' and not(${cumpleX(e, c)}))`, noCorresponde(e, c.v)].filter(Boolean));
/** 1 si cumple, 0 si no, vacío si falta el dato. */
function juntaX(e, conds, une) {
  const si = conds.map((c) => cumpleX(e, c)), no = conds.map((c) => noCumpleX(e, c));
  return une === "alguna" ? `if(${si.join(" or ")}, 1, if(${no.join(" and ")}, 0, ''))` : `if(${no.join(" or ")}, 0, if(${si.join(" and ")}, 1, ''))`;
}

/** Filas "calculate" de un indicador: su valor en cada registro y, si no usa todos los registros, si entra a la cuenta. */
export function calculosDe(e, i) {
  if (falta(e, i)) return [];
  const filas = [];
  if (i.base.length) filas.push({ nombre: `${i.id}_base`, rotulo: `${i.nombre}: entra a la cuenta`, expresion: juntaX(e, i.base, "todas") });
  if (i.tipo === "porcentaje") filas.push({ nombre: i.id, rotulo: i.nombre, expresion: juntaX(e, i.cond, i.une) });
  return filas;
}

export function xlsform(e, titulo, version) {
  const u = usos(e), dentro = e.variables.filter((v) => u.get(v.id).length);
  const survey = [["type", "name", "label", "hint", "required", "relevant", "constraint", "constraint_message", "calculation"]], choices = [["list_name", "name", "label"]];
  for (const v of dentro) {
    const rel = v.si?.vals.length ? eligio(v.si.v, v.si.vals).replace(/^\((.*)\)$/, "$1") : "", comun = [v.id, limpio(v.pregunta), limpio(v.ayuda)];
    if (v.clase === "opciones") {
      survey.push([`select_one ${v.id}_op`, ...comun, "", rel, "", "", ""]);
      for (const x of v.opciones) choices.push([`${v.id}_op`, x.valor, limpio(x.rotulo)]);
    } else if (v.clase === "entero") survey.push(["integer", ...comun, "", rel, `. >= ${v.minimo} and . <= ${v.maximo}`, `Escribe un número entero de ${v.minimo} a ${v.maximo}.`, ""]);
    else if (v.clase === "codigo") survey.push(["text", ...comun, "yes", "", "", "", ""]);
    else survey.push(["calculate", v.id, limpio(v.nombre), "", "", "", "", "", `if(${S(v.a)} != '' and ${S(v.b)} != ''${v.op === "div" ? ` and ${S(v.b)} != 0` : ""}, ${S(v.a)} ${OP[v.op]} ${S(v.b)}, '')`]);
  }
  for (const i of e.indicadores) for (const c of calculosDe(e, i)) survey.push(["calculate", c.nombre, limpio(c.rotulo), "", "", "", "", "", c.expresion]);
  return [
    { nombre: "survey", filas: survey, anchos: [26, 22, 44, 44, 10, 34, 30, 40, 70] },
    { nombre: "choices", filas: choices, anchos: [24, 20, 28] },
    { nombre: "settings", filas: [["form_title", "form_id", "version"], [titulo, idDesde(titulo), version]], anchos: [40, 32, 16] },
  ];
}
/** Problemas que impiden descargar el formulario. */
export function errores(e) {
  const u = usos(e), out = [];
  for (const v of e.variables.filter((x) => u.get(x.id).length)) {
    if (v.clase !== "calculada" && !limpio(v.pregunta)) out.push(`Falta la pregunta de "${v.nombre}"`);
    if (v.clase === "opciones" && (v.opciones.length < 2 || v.opciones.some((x) => !limpio(x.rotulo)))) out.push(`"${v.nombre}" necesita dos opciones con texto`);
    if (v.clase === "entero" && !(Number.isInteger(v.minimo) && Number.isInteger(v.maximo) && v.minimo < v.maximo)) out.push(`"${v.nombre}" necesita un mínimo menor que el máximo`);
    if (v.si && !v.si.vals.length) out.push(`Falta la respuesta que abre "${v.nombre}"`);
  }
  for (const i of e.indicadores) { const m = falta(e, i); if (m) out.push(`${i.nombre || "Indicador sin nombre"}. ${m}`); }
  return out;
}
