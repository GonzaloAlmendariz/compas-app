// Registros simulados para probar la definición antes de salir a campo. Funciones puras: con la misma semilla sale lo mismo.
//
// 1. Cada registro se llena en el orden del formulario, con sus condiciones, sus límites y sus listas. Los que no cumplen una regla de coherencia no se cuentan, porque el formulario no deja guardarlos.
// 2. Los números se eligen sobre todo junto a los valores que deciden algo: los límites y los de cada condición.
// 3. No prueban que algo sea imposible. Dicen que en tantos registros simulados no ocurrió, y qué condiciones no coincidieron.
// 4. No se guardan ni se descargan: no son datos.
import { porCondiciones, conOpciones, condicionesDe, enLista, esConteo, faltaEn, baseQueUsa, nombreIndicador, nombreVariable, origenesDe, preguntasDe, respuesta, saltosDe, variableDe } from "./estandar.js";
import { corresponde, cumple, papel } from "./evaluar.js";
import { deSerie } from "./fechas.js";
import { opcionesPara } from "./listas.js";
import { coherente, vigentes } from "./reglas.js";
import { conResumenes, datosDeUno, enUso, interior } from "./repeticiones.js";

export const azarDe = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
const dato = (respuestas) => ({ codigo: "prueba", valores: respuestas });

/** Lo que conviene responder para que se cumplan unas condiciones: Map(pregunta → condiciones). Sigue los conteos, los resúmenes y las condiciones que abren cada pregunta. */
function buscadas(e, condiciones, azar) {
  const m = new Map(), vistas = new Set();
  const una = (c) => {
    if (c.o) return una(c.o[Math.floor(azar() * c.o.length)]);
    m.set(c.v, [...(m.get(c.v) ?? []), c]); pregunta(c.v);
  };
  const pregunta = (id) => {
    if (vistas.has(id)) return; vistas.add(id); const v = variableDe(e, id); if (!v) return;
    condicionesDe(e, v).forEach(una);
    if (esConteo(v)) v.cuentan.forEach(una);
    if (v.resume) (v.resume.si ?? []).forEach((c) => m.set(c.v, [...(m.get(c.v) ?? []), c]));
    origenesDe(v).forEach(pregunta);
  };
  condiciones.forEach(una); return m;
}

/** Todas las condiciones del estudio que comparan un número, con lo que se pregunta por integrante: Map(pregunta → números). */
function numerosDe(e) {
  const m = new Map(), una = (c) => (c?.o ? c.o.forEach(una) : typeof c?.n === "number" && m.set(c.v, [...(m.get(c.v) ?? []), c.n]));
  [...e.indicadores.flatMap((i) => [...i.cond, ...i.base]), ...[...e.variables, ...(e.repeticiones ?? []).flatMap((g) => g.preguntas)].flatMap((v) => [...saltosDe(v), ...(v.cuentan ?? []), ...(v.resume?.si ?? [])]), ...(e.secciones ?? []).flatMap(saltosDe), ...vigentes(e).flatMap((r) => [r.si, r.debe])].forEach(una);
  return m;
}

/** Prepara un estudio para simular muchos registros. */
export function simulador(e, semilla = 1) {
  const azar = azarDe(semilla * 7919), de = (l) => l[Math.floor(azar() * l.length)], preguntas = preguntasDe(e).filter((v) => !v.resume), grupos = enUso(e), reglas = vigentes(e), notables = new Map(), numeros = numerosDe(e), hoy = Math.floor(Date.now() / 86400000) + 25568;
  const cerca = (v) => {
    if (!notables.has(v.id)) { const paso = v.decimales ? 0.1 : 1, l = [v.minimo, v.maximo, ...(numeros.get(v.id) ?? []).flatMap((n) => [n - paso, n, n + paso])].map((x) => Math.round(x * 10) / 10); notables.set(v.id, [...new Set(l)].filter((x) => x >= v.minimo && x <= v.maximo)); }
    return notables.get(v.id);
  };
  const numero = (w, modo) => {
    const v = w.hastaHoy && w.maximo > hoy && w.minimo <= hoy ? { ...w, maximo: hoy } : w;
    if (modo === "minimo" || modo === "maximo") return v[modo];
    const ancho = v.maximo - v.minimo, u = azar(), x = u < 0.5 ? de(cerca(v)) : v.minimo + ancho * (modo === "alto" ? 1 - azar() ** 3 : modo === "bajo" ? azar() ** 3 : azar() ** (u < 0.75 ? 3 : 1));
    return v.decimales ? Math.min(v.maximo, Math.round(x * 10) / 10) : Math.min(v.maximo, Math.max(Math.ceil(v.minimo), Math.round(x)));
  };
  const varias = (ops, v) => { const solas = ops.filter((o) => o.sola), otras = ops.filter((o) => !o.sola); if (solas.length && (!otras.length || azar() < 0.15)) return de(solas).valor; const p = de([0.25, 0.5, 0.9]), l = otras.filter(() => azar() < p); const van = l.length ? l : [de(otras)]; while (v.tope && van.length > v.tope) van.splice(Math.floor(azar() * van.length), 1); return van.map((o) => o.valor).join(" "); };
  /** Una respuesta posible. Si hay condiciones por cumplir, casi siempre la que más cumple de unas cuantas. */
  const responder = (d, v, ops, buscan, modo) => {
    const conds = buscan?.get(v.id) ?? [], una = () => (v.clase === "entero" ? numero(v, modo) : v.clase === "multiple" ? varias(ops, v) : de(ops).valor);
    if (!conds.length || azar() < 0.2) return una();
    const l = Array.from({ length: 12 }, una), bien = l.map((x) => conds.filter((c) => cumple({ ...d, variables: [{ ...v, si: null, ademas: undefined, seccion: undefined }] }, dato({ [v.id]: x }), c)).length); return l[bien.indexOf(Math.max(...bien))];
  };
  /** @returns respuestas como las de la prueba de llenado, o null si una regla no deja guardarlas */
  return function simular(condiciones = []) {
    const r = {}, buscan = condiciones.length ? buscadas(e, condiciones, azar) : null, modo = de(["mixto", "alto", "bajo", "mixto", "alto", "bajo", "minimo", "maximo"]); let con = r;
    for (const v of preguntas) {
      if (v.clase === "codigo") { r[v.id] = con[v.id] = `${v.prefijo ? `${v.prefijo}-` : ""}${String(Math.floor(azar() * 10 ** (v.cifras || 3))).padStart(v.cifras || 3, "0")}`; continue; }
      if (corresponde(e, dato(con), v) !== true) continue;
      const ops = v.opciones && opcionesPara(e, v, r); if (ops && !ops.length) continue;
      r[v.id] = responder(e, v, ops, buscan, azar() < (/mo$/.test(modo) ? 0.1 : 0.3) ? "mixto" : modo);
      for (const g of grupos.filter((x) => x.veces === v.id)) {
        const d = interior(g); if (buscan && !r[v.id] && v.maximo > 0 && g.preguntas.some((p) => buscan.has(p.id)) && azar() < 0.8) r[v.id] = Math.max(1, Math.ceil(v.minimo));
        r[`rep:${g.id}`] = Array.from({ length: Math.min(r[v.id], 12) }, () => { const f = {}; for (const p of g.preguntas) if (corresponde(d, { valores: datosDeUno(g, f, r) }, p) === true) f[p.id] = responder(d, p, p.opciones, buscan, modo); return f; });
      }
      con = conResumenes(e, r);
    }
    con = conResumenes(e, r); return reglas.some((x) => coherente(e, dato(con), x) === false) ? null : con;
  };
}

/** Un registro que hace lo que se pide en un indicador, o null si no aparece. @param hace "suma" | "no" | "valor" | null para uno cualquiera */
export function registroSimulado(e, semilla, i = null, hace = null) {
  const s = simulador(e, semilla); let ultimo = null;
  for (let k = 0; k < 600; k++) { const r = s(i && k % 4 ? [...(hace === "no" ? [] : i.cond ?? []), ...i.base] : []); if (!r) continue; ultimo = r; if (!i || papel(e, dato(r), i) === hace) return conFechas(e, r); }
  return i ? null : ultimo;
}
/** La edad que se contesta con una fecha de nacimiento se muestra como fecha. */
function conFechas(e, r) {
  const out = { ...r };
  for (const g of enUso(e)) { const edades = g.preguntas.filter((p) => p.nace && typeof r[p.nace.hasta] === "number"); if (edades.length && out[`rep:${g.id}`]) out[`rep:${g.id}`] = out[`rep:${g.id}`].map((f) => ({ ...f, ...Object.fromEntries(edades.filter((p) => typeof f[p.id] === "number").map((p) => [p.id, deSerie(r[p.nace.hasta] - Math.ceil(f[p.id] * { anos: 365.25, meses: 30.44, semanas: 7, dias: 1 }[p.nace.op]) - (/^(dias|semanas)$/.test(p.nace.op) ? 0 : 1))])) })); }
  return out;
}

const TOPE = 1200, CAUSA = 400, TOTAL = 12000;
/** Lo que no ocurrió en los registros simulados: [{ texto, indicador | variable | regla }]. Vacío si todo puede ocurrir. Con demasiadas fallas se detiene: se muestran las primeras. */
export const examinar = (e) => { const p = examinarPorPasos(e); for (;;) { const x = p.next(); if (x.done) return x.value; } };
/** Lo mismo, con una pausa después de cada pregunta e indicador para no detener la pantalla. */
export function* examinarPorPasos(e) {
  const fallas = [], s = simulador(e), hechas = new Set(), preguntas = preguntasDe(e).filter((v) => !v.resume); let validos = 0, van = 0;
  const ver = (r) => { van++; if (r) { validos++; for (const v of preguntas) if (r[v.id] !== undefined) hechas.add(v.id); } return r; };
  for (let k = 0; k < 300 && (validos < 20 || k < 40); k++) ver(s());
  if (!validos) { const sin = simulador({ ...e, reglas: [] }), l = Array.from({ length: 60 }, () => sin()).filter(Boolean), r = vigentes(e).find((x) => l.length && l.every((y) => coherente(e, dato(y), x) === false)); return [{ ...(r && { regla: r.id }), texto: "Las reglas de coherencia no dejan guardar ningún registro simulado" }]; }
  const ocurre = (i, hace, conds, tope) => { for (let k = 0; k < tope; k++) { const r = ver(s(k % 5 ? conds : [])); if (r && hace.includes(papel(e, dato(r), i))) return true; } return false; };
  for (const v of preguntas) { yield; if (van > TOTAL) return fallas; const c = condicionesDe(e, v); for (let k = 0; k < TOPE && c.length && !hechas.has(v.id); k++) ver(s(c)); if (!hechas.has(v.id)) fallas.push({ variable: v.id, texto: `Nadie llega a la pregunta "${nombreVariable(v)}"` }); }
  for (const i of e.indicadores) {
    yield; if (van > TOTAL) return fallas; if (faltaEn(e, i) || baseQueUsa(e, i)) continue; const n = `"${nombreIndicador(i)}"`, dentro = ["suma", "no", "valor"];
    if (i.base.length && !ocurre(i, dentro, i.base, TOPE)) { fallas.push({ indicador: i.id, texto: `Ningún registro entra en la base de ${n}${causa(e, i, i.base, (y) => ocurre(y, dentro, y.base, CAUSA), "base")}` }); continue; }
    if (i.tipo === "conteo" && !i.cond.length) continue;
    if (!porCondiciones(i)) { if (!ocurre(i, ["valor"], i.base, TOPE)) fallas.push({ indicador: i.id, texto: `Ningún registro aporta a ${n}` }); continue; }
    const c = [...i.cond, ...i.base];
    if (!ocurre(i, ["suma"], c, TOPE)) fallas.push({ indicador: i.id, texto: `Ningún registro cumple ${n}${i.une === "todas" || i.cond.length < 2 ? causa(e, i, c, (y) => ocurre(y, ["suma"], [...y.cond, ...y.base], CAUSA)) : ""}` });
    else if (!ocurre(i, ["no"], i.base, TOPE)) fallas.push({ indicador: i.id, texto: `Todos los registros de la base cumplen ${n}` });
  }
  return fallas;
}
/** Las condiciones sin las que sí ocurre son las que no coinciden entre sí. */
function causa(e, i, conds, ocurre, donde) {
  const sin = (c) => ({ ...i, cond: i.cond.filter((x) => x !== c), base: i.base.filter((x) => x !== c) });
  const l = conds.length < 2 ? [] : conds.filter((c) => { const y = sin(c); return porCondiciones(i) && !y.cond.length ? donde !== "base" : ocurre(y); });
  const dice = (c) => (c.o ? enLista(c.o.map(dice), "o") : `${nombreVariable(variableDe(e, c.v))} ${conOpciones(variableDe(e, c.v)) ? "es" : "de"} ${respuesta(e, c, conOpciones(variableDe(e, c.v)))}`);
  return l.length > 1 ? `. No coinciden ${enLista(l.map(dice))}` : "";
}
