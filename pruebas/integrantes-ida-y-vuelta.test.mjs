// Lo que se pregunta por cada integrante: el resumen que calcula el formulario es el que da la base, con la exportación de Kobo en dos hojas. Estudios al azar, con semilla fija.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { saltosDe, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { aSerie, deSerie } from "../src/dominio/medicion/fechas.js";
import { conResumenes } from "../src/dominio/medicion/repeticiones.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { alCargar, leerPrevia } from "../src/modulos/medicion/previa.js";
import { evaluar } from "./xpath.mjs";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;

const azar = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
const PREGUNTAS = [["edad", "entero", "Edad", "¿Qué edad tiene?", 0, 98], ["trabaja", "opciones", "Trabaja", "¿Trabajó la semana pasada?", ["Sí", "No"]], ["horas", "entero", "Horas", "¿Cuántas horas trabajó?", 0, 80], ["estudia", "opciones", "Estudios", "¿Hasta dónde estudió?", ["Primaria", "Secundaria", "Superior"]], ["ayuda", "multiple", "Tareas", "¿En qué ayuda?", ["Cocina", "Agua", "Siembra", "Nada"]]];
function estudio(r) {
  const n = (a, b) => a + Math.floor(r() * (b - a + 1)), de = (l) => l[n(0, l.length - 1)], v0 = estudioVacio("azar"), seccion = r() < 0.5 && { seccion: "s1" }; let serie = 0;
  const preguntas = PREGUNTAS.map(([id, clase, nombre, pregunta, a, b]) => ({ id, clase, nombre, pregunta, ayuda: r() < 0.3 ? "Pregunta a cada persona." : "", ...(clase === "entero" ? { minimo: a, maximo: b, unidad: "", ...(r() < 0.5 && { noSabe: 999, ...(r() < 0.5 && { noResponde: 998 }) }) } : { opciones: [...a.map((rotulo, k) => ({ valor: `o${k}`, rotulo, ...(rotulo === "Nada" && { sola: true }) })), ...(r() < 0.5 ? [{ valor: "ns", rotulo: "No sabe", ...(r() < 0.7 && { sinDato: true }) }] : [])] }) }));
  const nace = r() < 0.4 && { op: de(["anos", "meses", "semanas", "dias"]), hasta: "visita" }; if (nace) { delete preguntas[0].noSabe; delete preguntas[0].noResponde; Object.assign(preguntas[0], { nace, unidad: { anos: "años", meses: "meses", semanas: "semanas", dias: "días" }[nace.op] }); }
  const cond = (p) => ({ id: `c${serie++}`, v: p.id, ...(p.opciones ? { vals: [de(p.opciones.filter((o) => !o.sinDato)).valor] } : { op: de([">=", "<=", ">", "<"]), n: n(5, 60) }) });
  preguntas.forEach((p, k) => { if (!k || r() < 0.5) return; const c = [cond(preguntas[n(0, k - 1)])]; if (k > 1 && r() < 0.3) { const d = cond(preguntas[n(0, k - 1)]); if (d.v !== c[0].v) c.push(d); } const l = c.map(({ id, ...x }) => x); Object.assign(p, { si: l[0], ...(l[1] && { ademas: l.slice(1), ...(r() < 0.5 && { abren: "alguna" }) }) }); });
  const resumen = (k) => { const suma = r() < 0.3, p = preguntas[de([0, 2])]; return { id: `r_${k}`, clase: "entero", nombre: `Resumen ${k}`, pregunta: "", ayuda: "", minimo: 0, maximo: suma ? 1000 : 12, unidad: "", tramos: [0], ...seccion, resume: suma ? { grupo: "personas", que: "suma", de: p.id } : { grupo: "personas", que: "cumplen", si: [...preguntas].sort(() => r() - 0.5).slice(0, n(1, 3)).map(cond) } }; };
  const variables = [{ ...v0.variables[0], id: "codigo", pregunta: "Código del hogar", prefijo: "", cifras: 0 }, ...(nace ? [{ id: "visita", clase: "entero", fecha: true, nombre: "", pregunta: "Fecha de la visita", ayuda: "", minimo: aSerie("2026-01-01"), maximo: aSerie("2026-12-31") }] : []), { id: "son", clase: "entero", nombre: "Integrantes", pregunta: "¿Cuántas personas viven aquí?", ayuda: "", minimo: 0, maximo: 12, unidad: "", tramos: [0], ...seccion }, resumen(1), resumen(2), resumen(3)];
  const i = { origen: "", meta: null, une: "todas", cond: [], base: [], num: null, den: null };
  return { ...v0, nombre: "Azar", uno: "hogar", varios: "hogares", variables, secciones: seccion ? [{ id: "s1", nombre: "Personas del hogar" }] : [], repeticiones: [{ id: "personas", uno: "persona", varios: "personas", veces: "son", preguntas }], indicadores: [1, 2, 3].map((k) => ({ ...i, id: `i_${k}`, nombre: `Indicador ${k}`, tipo: "promedio", num: `r_${k}` })) };
}
/** Llena la hoja survey con su repetición, como el equipo de campo. { fila: respuestas y cálculos del hogar, gente: [respuestas de cada persona] } */
function llenar(e, survey, r) {
  const c = Object.fromEntries(survey[0].map((x, k) => [x, k])), a = survey.findIndex((f) => f[0] === "begin_repeat"), z = survey.findIndex((f) => f[0] === "end_repeat"), son = Math.floor(r() * 6), fila = { son: String(son), visita: deSerie(aSerie("2026-01-01") + Math.floor(r() * 365)) }, sabe = r() < 0.5, dentro = survey.slice(a + 1, z);
  const gente = Array.from({ length: son }, () => { const x = {}; for (const f of dentro) { if (f[0] === "calculate") { x[f[1]] = String(evaluar(f[c.calculation], (n) => x[n] ?? fila[n] ?? "")); continue; } if (f[c.relevant] && !evaluar(f[c.relevant], (n) => x[n] ?? "")) continue;
    if (f[0] === "date") { const p = e.repeticiones[0].preguntas[0], hoy = aSerie(fila.visita), sirve = (y) => evaluar(f[c.constraint], (n) => fila[n], y); let y; do y = deSerie(hoy + 5 - Math.floor(r() * { anos: 36200, meses: 3100, semanas: 770, dias: 110 }[p.nace.op])); while (!sirve(y)); assert.ok(y <= fila.visita); x[f[1]] = y; continue; }
    const p = e.repeticiones[0].preguntas.find((y) => y.id === f[1]), l = p.opciones?.filter((o) => !sabe || !o.sinDato);
    x[p.id] = p.clase === "multiple" ? ((t) => (t.length > 1 ? t.filter((o) => !o.sola && !o.sinDato) : t).map((o) => o.valor).join(" ") || "o0")(l.filter(() => r() < 0.5)) : l ? l[Math.floor(r() * l.length)].valor : p.noSabe && !sabe && r() < 0.3 ? (p.noResponde && r() < 0.5 ? "998" : "999") : String(p.minimo + Math.floor(r() * (p.maximo - p.minimo + 1))); if (!p.opciones) assert.ok(evaluar(f[c.constraint], () => "", x[p.id])); } return x; });
  for (const f of survey.slice(z + 1)) if (f[0] === "calculate") fila[f[1]] = String(evaluar(f[c.calculation], (n) => (gente.length && n in gente[0]) || dentro.some((g) => g[1] === n) ? gente.flatMap((x) => (x[n] === undefined ? [] : [x[n]])) : fila[n] ?? ""));
  return { fila, gente };
}
const num = (x) => (x === "" || x === undefined || Number.isNaN(Number(x)) ? x ?? "" : Number(x));
test("integrantes: el resumen del formulario es el de la base, desde dos hojas de Kobo, en 60 estudios al azar", async () => {
  for (let s = 1; s <= Number(process.env.CASOS ?? 60); s++) {
    const r = azar(s * 7907), e = estudio(r), survey = xlsform(e, "1")[0].filas, grupo = s % 2 && e.secciones.length ? "s_personas_del_hogar/" : "", textos = s % 3 === 0, conCalculos = s % 4 !== 0; assert.deepEqual(validarEstandar(e), [], `semilla ${s}`);
    const hogares = Array.from({ length: 12 }, (_, k) => ({ ...llenar(e, survey, r), codigo: `C${k + 1}` })), propias = ["r_1", "r_2", "r_3"], P = e.repeticiones[0].preguntas.filter((p) => survey.some((f) => f[1] === p.id)), rot = (p, x) => (p.opciones && textos ? String(x ?? "").split(" ").map((y) => p.opciones.find((o) => o.valor === y)?.rotulo ?? "").join("; ") : num(x));
    const principal = [["start", textos ? "Código del hogar" : "codigo", grupo + (textos ? "¿Cuántas personas viven aquí?" : "son"), ...(P[0]?.nace ? [textos ? "Fecha de la visita" : "visita"] : []), ...(conCalculos ? propias.map((n) => grupo + n) : []), "_id", "_index"], ...hogares.map((h, k) => ["2026-05-01", h.codigo, Number(h.fila.son), ...(P[0]?.nace ? [h.fila.visita] : []), ...(conCalculos ? propias.map((n) => num(h.fila[n])) : []), 900 + k, k + 1])]; let j = 0;
    const hija = [[...P.map((p) => `${grupo}personas/${textos ? p.pregunta : p.id}`), ...(P[0]?.nace && s % 5 ? [`${grupo}personas/${textos ? "Edad" : "edad_fecha"}`] : []), "_index", "_parent_table_name", "_parent_index"], ...hogares.flatMap((h, k) => h.gente.map((x) => [...P.map((p) => (p.nace && textos ? x.edad_fecha ?? "" : rot(p, x[p.id]))), ...(P[0]?.nace && s % 5 ? [textos ? num(x.edad) : x.edad_fecha ?? ""] : []), ++j, "Azar", k + 1]))];
    const bytes = escribirXlsx([{ nombre: "Azar", filas: principal }, { nombre: "personas", filas: hija }]), previa = await leerPrevia(e, { name: "Azar.xlsx", arrayBuffer: async () => Uint8Array.from(bytes).buffer }), con = { ...e, ...alCargar(e, { ...previa, medicion: "base" }, "2026-05-02").cambio }, o = ordenar(con);
    for (const h of hogares) for (const n of propias) {
      const y = o.registros.find((x) => x.codigo === h.codigo), campo = h.fila[n] === "" ? null : Number(h.fila[n]), v = e.variables.find((x) => x.id === n), pista = `semilla ${s}, ${h.codigo}, ${JSON.stringify(v.resume)}, ${JSON.stringify(h)}`;
      assert.equal(y.valores[n] ?? null, campo, pista); if (campo === null) assert.ok(!y.porRevisar.includes(`i_${n[2]}`) && y.sinDato.includes(`i_${n[2]}`), pista);
      const prueba = conResumenes(e, { visita: aSerie(h.fila.visita), son: Number(h.fila.son), "rep:personas": h.gente.map((x) => Object.fromEntries(Object.entries(x).map(([k, z]) => (e.repeticiones[0].preguntas[0].nace && k === "edad" ? [k, x.edad_fecha] : [k, num(z)])))) }); assert.equal(prueba[n] ?? null, campo, pista); // la prueba de llenado
    }
    if (conCalculos) assert.equal(revision(con, o).pendientes.length, 0, `semilla ${s}`);
  }
});
test("integrantes: el formulario y la ficha leídos de nuevo dan los mismos cálculos, en 60 estudios al azar", () => {
  for (let s = 1; s <= Number(process.env.CASOS ?? 60); s++) {
    const e = estudio(azar(s * 7907)), h = xlsform(e, "1"), x = leerXlsform(h), t = traerPreguntas({ ...estudioVacio("azar"), nombre: "Azar", variables: e.variables.slice(0, 1) }, x, ["r_1", "r_2", "r_3"]).estudio, de = (y) => y.preguntas.map((p) => [p.id, p.clase, p.ayuda, p.noSabe, p.minimo, p.maximo, p.nace, saltosDe(p).map(({ v, vals, op, n }) => [v, vals, op, n]), p.opciones?.map((o) => [o.valor, Boolean(o.sinDato), Boolean(o.sola)])]);
    assert.deepEqual(x.omitidas, [], `semilla ${s}`); const usadas = new Set(h[0].filas.map((f) => f[1])), r = e.repeticiones[0];
    assert.deepEqual(de(t.repeticiones[0]), de({ preguntas: r.preguntas.filter((p) => usadas.has(p.id)) }), `semilla ${s}`);
    const calculos = (y) => xlsform({ ...y, indicadores: e.indicadores }, "1")[0].filas.filter((f) => f[0] === "calculate" || /personas/.test(f[1])).map((f) => [f[1], f[8], f[9]]); assert.deepEqual(calculos(t), calculos(e), `semilla ${s}`);
    assert.deepEqual(de(fichaDesdeHojas(hojasDeFicha(e)).repeticiones[0]), de(r));
  }
});
test("integrantes: lo que sigue a las preguntas por integrante queda en la misma sección", () => {
  const l = leerXlsform([{ nombre: "survey", filas: [["type", "name", "label", "repeat_count"], ["begin group", "hogar", "Hogar"], ["integer", "son", "¿Cuántos son?"], ["begin repeat", "persona", "Persona", "${son}"], ["integer", "edad", "Edad"], ["end repeat"], ["integer", "gasto", "Gasto"], ["end group"]] }]);
  assert.deepEqual([l.secciones.map((s) => s.nombre), l.preguntas.map((p) => p.variable.seccion)], [["Hogar"], [l.secciones[0].id, l.secciones[0].id]]);
});
