// Preguntas que se repiten por cada integrante, parcela o compra de un registro, y las variables que las resumen. Funciones puras.
//
// estudio.repeticiones = [{ id, uno: "integrante", varios: "integrantes", veces: variable numérica, preguntas: [{ id, clase: "opciones" | "multiple" | "entero", nombre, pregunta, ayuda, si, ademas, ... }] }]
//   veces: la pregunta que dice cuántas veces se repite. Las preguntas de adentro se escriben como una variable y su id no se repite en el estudio.
//   Su condición es sobre otra pregunta anterior del mismo integrante. Si no correspondía, no cumple y suma cero
//   Una edad que se calcula es una pregunta "entero" con nace: { op: "anos" | "meses" | "semanas" | "dias", hasta: variable de fecha }. Se contesta la fecha de nacimiento y vale la edad
// Una variable "entero" con resume lleva el resultado al registro, y con él se calculan los indicadores:
//   resume: { grupo: repetición, que: "cumplen", si: [condición con id] }     cuántos cumplen todas las condiciones
//   resume: { grupo: repetición, que: "suma", de: pregunta }                   total de una pregunta numérica
//
// Kobo calcula el resumen y lo entrega en la misma fila del registro. La base de Compás sigue teniendo una fila por registro.
import { clave, idDesde, limpio } from "../util.js";
import { aDato, admite, codigosSinDato, completa, conOpciones, conSaltos, enFormulario, enLista, nombreVariable, preguntasDe, respuesta, saltosDe, variableDe } from "./estandar.js";
import { corresponde, cumple } from "./evaluar.js";
import { aSerie, tiempo } from "./fechas.js";

export const repeticionesDe = (e) => e.repeticiones ?? [];
export const repeticionDe = (e, id) => repeticionesDe(e).find((r) => r.id === id) ?? null;
export const nombreRepeticion = (r) => limpio(r.uno) || "elemento";
/** Las preguntas de adentro como si fueran un estudio: así sirven las mismas condiciones y la misma forma de editarlas. */
export const interior = (r) => ({ variables: r.preguntas, indicadores: [], fuentes: [], fijada: null });
/** Dónde guarda la fila de una fuente lo que contestó cada uno: fila["rep:id"] = [{ [pregunta]: lo que llegó }]. */
export const claveTabla = (r) => `rep:${r.id}`;
export const resumenesDe = (e, id) => e.variables.filter((v) => v.resume?.grupo === id);
/** Preguntas de adentro que usa algún resumen de la lista, con las que deciden si se hacen. */
export const usadasEn = (r, resumenes, conservadas = false) => { const u = new Set([...resumenes.filter((v) => v.resume?.grupo === r.id).flatMap((v) => (v.resume.que === "suma" ? [v.resume.de] : v.resume.si.map((c) => c.v))), ...(conservadas ? r.preguntas.filter((p) => p.conserva).map((p) => p.id) : [])]); for (const id of u) for (const c of saltosDe(variableDe(interior(r), id))) u.add(c.v); return r.preguntas.filter((p) => u.has(p.id)); };
/** Repeticiones que entran al formulario, con las preguntas que usa algún resumen. Como en el resto del formulario, lo que nadie usa no se pregunta, salvo lo que se conserva. */
export const enUso = (e) => conPreguntas(e, true);
/** Las que llegan a la base, resumidas. Lo que solo se conserva se pregunta en Kobo y queda en su archivo. */
export const enBase = (e) => conPreguntas(e, false);
const conPreguntas = (e, conservadas) => { if (!e.repeticiones?.length) return []; const dentro = enFormulario(e); return e.repeticiones.map((r) => ({ ...r, preguntas: usadasEn(r, dentro, conservadas) })).filter((r) => (r.preguntas.length && conservadas) || dentro.some((v) => v.resume?.grupo === r.id)); };

/** Las preguntas del formulario y las que se repiten, en el orden en que se hacen. */
export const preguntasYAdentro = (e) => { const g = enUso(e); return preguntasDe(e).flatMap((v) => [v, ...g.filter((r) => r.veces === v.id).flatMap((r) => r.preguntas)]); };
/** "Cuántos integrantes con Edad de 5 o menos" o "Suma de Ingreso, por integrante". */
export function resumenEnTexto(e, v) {
  const r = repeticionDe(e, v.resume.grupo); if (!r) return "";
  if (v.resume.que === "suma") return `Suma de ${variableDe(interior(r), v.resume.de) ? nombreVariable(variableDe(interior(r), v.resume.de)) : "?"}, por ${nombreRepeticion(r)}`;
  const t = v.resume.si.map((c) => `${nombreVariable(variableDe(interior(r), c.v))} ${conOpciones(variableDe(interior(r), c.v)) ? respuesta(interior(r), c, true) || "?" : `de ${respuesta(interior(r), c) || "?"}`}`);
  return `Número de ${limpio(r.varios) || "elementos"}${t.length ? ` con ${enLista(t)}` : ""}`;
}
/** Lo que suma cada uno: su respuesta, o cero si la pregunta no le correspondía. */
const aporta = (d, f, id) => (corresponde(d, { valores: f }, variableDe(d, id)) === false ? 0 : f[id]);
/** Valor de un resumen con las respuestas de cada uno. null si falta alguna. */
export function resumir(e, v, filas) {
  const r = repeticionDe(e, v.resume.grupo), d = r && interior(r);
  if (!r || (v.resume.que === "suma" && !variableDe(d, v.resume.de))) return null; // todavía no se elige qué se suma
  if (v.resume.que === "suma") { const x = filas.map((f) => aporta(d, f, v.resume.de)); return x.every((n) => typeof n === "number") ? x.reduce((a, b) => a + b, 0) : null; }
  const t = filas.map((f) => { const y = v.resume.si.map((c) => cumple(d, { valores: f }, c)); return y.includes(false) ? false : y.includes(null) ? null : true; });
  return t.includes(null) ? null : t.filter(Boolean).length;
}
/** Entre qué valores está un resumen que no se conoce: con las respuestas que sí llegaron y con cuántos faltan. */
export function rangoDeResumen(e, v, filas, faltan = 0) {
  const r = repeticionDe(e, v.resume.grupo), d = r && interior(r);
  if (!r || (v.resume.que === "suma" && !variableDe(d, v.resume.de))) return [v.minimo ?? 0, v.maximo ?? 0];
  if (v.resume.que === "suma") { const p = variableDe(d, v.resume.de), n = filas.map((f) => aporta(d, f, p.id)).filter((x) => typeof x === "number"), sin = filas.length - n.length + faltan, t = n.reduce((a, b) => a + b, 0); return [t + sin * p.minimo, t + sin * p.maximo]; }
  const t = filas.map((f) => { const y = v.resume.si.map((c) => cumple(d, { valores: f }, c)); return y.includes(false) ? false : y.includes(null) ? null : true; }), si = t.filter(Boolean).length;
  return [si, si + t.filter((x) => x === null).length + faltan];
}
/** La edad que resulta de una fecha de nacimiento escrita como "2019-05-04". Un número ya es la edad. undefined si falta algo o si nació después. */
export const edadDe = (p, x, respuestas) => (!p.nace || typeof x === "number" ? x : x && typeof respuestas?.[p.nace.hasta] === "number" ? tiempo(p.nace.op, aSerie(x), respuestas[p.nace.hasta]) ?? undefined : undefined);
/** Lo que contestó uno, como datos. Fuera de sus límites, falta el dato. @param respuestas las del registro, por la fecha hasta la que se cuenta una edad */
export const datosDeUno = (r, f, respuestas) => Object.fromEntries(r.preguntas.map((p) => { const x = edadDe(p, f?.[p.id], respuestas); return [p.id, typeof x === "number" && !admite(p, x) ? undefined : aDato(p, x)]; }));
/** Respuestas de un registro de prueba con sus resúmenes. respuestas["rep:id"] = [{ pregunta: valor }] */
export function conResumenes(e, respuestas) {
  const out = { ...respuestas };
  for (const v of e.variables) if (v.resume) { const r = repeticionDe(e, v.resume.grupo), n = respuestas[r?.veces], filas = respuestas[`rep:${r?.id}`] ?? []; delete out[v.id]; if (typeof n === "number") { const x = resumir(e, v, Array.from({ length: Math.min(n, 100) }, (_, k) => datosDeUno(r, filas[k], respuestas))); if (x !== null) out[v.id] = x; } }
  return out;
}

const usados = (e) => [...e.variables, ...e.indicadores, ...(e.control ?? []), ...repeticionesDe(e), ...repeticionesDe(e).flatMap((r) => r.preguntas)].map((x) => x.id);
export const repeticionNueva = (e, veces) => ({ id: idDesde("grupo repetido", usados(e)), uno: "", varios: "", veces, preguntas: [] });
export function preguntaNueva(e, clase, nombre = "") {
  const base = { id: idDesde(nombre || "dato", usados(e)), clase, nombre, pregunta: "", ayuda: "" };
  if (clase === "edad") return { ...base, clase: "entero", nombre: nombre || "Edad", id: idDesde(nombre || "edad", usados(e)), pregunta: "¿Cuál es su fecha de nacimiento?", minimo: 0, maximo: 110, unidad: "años", nace: { op: "anos", hasta: null } };
  return clase === "entero" ? { ...base, minimo: 0, maximo: 100, unidad: "" } : { ...base, opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] };
}
/** El nombre en Kobo de una pregunta de adentro, la primera vez que se le pone nombre. */
export function nombrarPregunta(e, r, id) {
  const p = r.preguntas.find((x) => x.id === id); if (!limpio(p.nombre) || !/^dato(_\d+)?$/.test(id)) return e;
  const k = idDesde(p.nombre, usados(e)), nuevo = /^[a-z_]/.test(k) ? k : idDesde(`p ${p.nombre}`, usados(e)), n = (x) => (x === id ? nuevo : x), t = claveTabla(r), llave = (f) => (!f[t] ? f : { ...f, [t]: f[t].map((y) => Object.fromEntries(Object.entries(y).map(([q, x]) => [n(q), x]))) });
  return { ...e, fuentes: e.fuentes.map((f) => (f.filas.some((x) => x[t]) ? { ...f, filas: f.filas.map(llave) } : f)), repeticiones: repeticionesDe(e).map((x) => (x.id === r.id ? { ...x, preguntas: x.preguntas.map((y) => ({ ...(saltosDe(y).length ? conSaltos(y, saltosDe(y).map((c) => ({ ...c, v: n(c.v) }))) : y), id: n(y.id) })) } : x)),
    variables: e.variables.map((v) => (v.resume?.grupo === r.id ? { ...v, resume: { ...v.resume, ...(v.resume.de && { de: n(v.resume.de) }), ...(v.resume.si && { si: v.resume.si.map((c) => ({ ...c, v: n(c.v) })) }) } } : v)) };
}
/** Aplica a las preguntas de adentro un cambio pensado para variables, y lleva a los resúmenes lo que cambie en sus condiciones. */
export function cambiarInterior(e, id, f) {
  const r = repeticionDe(e, id), suyos = resumenesDe(e, id), x = f({ ...interior(r), indicadores: suyos.map((v) => ({ id: v.id, cond: v.resume.si ?? [], base: [], num: v.resume.de ?? null, den: null })) });
  const de = new Map(x.indicadores.map((i) => [i.id, i]));
  return { ...e, repeticiones: repeticionesDe(e).map((y) => (y === r ? { ...r, preguntas: x.variables } : y)), variables: e.variables.map((v) => (!de.has(v.id) ? v : { ...v, resume: v.resume.que === "suma" ? { ...v.resume, de: de.get(v.id).num } : { ...v.resume, si: de.get(v.id).cond } })) };
}

/** Lo que falta en las repeticiones en uso y en sus resúmenes: [{ texto, variable, calculo }]. */
export function erroresDeRepeticion(e, dentro) {
  const out = [], er = (texto, variable, calculo = false) => out.push({ texto, variable, calculo });
  for (const v of dentro.filter((x) => x.resume)) {
    const r = repeticionDe(e, v.resume.grupo), n = `"${nombreVariable(v)}"`;
    if (!r) { er(`${n} resume un grupo que ya no está`, v.id, true); continue; }
    if (v.resume.que === "suma" ? variableDe(interior(r), v.resume.de)?.clase !== "entero" : v.resume.si.some((c) => !variableDe(interior(r), c.v))) er(`Falta la pregunta que resume ${n}`, v.id);
    else if (v.resume.que === "cumplen" && !v.resume.si.length) er(`Falta una condición en ${n}`, v.id);
    else if (v.resume.que === "cumplen" && v.resume.si.some((c) => !completa(c))) er(`Falta la respuesta de una condición de ${n}`, v.id);
    else if (v.resume.que === "cumplen" && v.resume.si.some((c) => c.vals?.some((x) => codigosSinDato(variableDe(interior(r), c.v)).includes(x)))) er(`Una condición de ${n} usa una respuesta que cuenta como sin dato`, v.id);
  }
  for (const r of repeticionesDe(e).filter((x) => dentro.some((v) => v.resume?.grupo === x.id) || usadasEn(x, [], true).length)) {
    const van = usadasEn(r, dentro, true); // también las que solo se conservan: van en el formulario
    const en = `en lo que se pregunta por cada ${nombreRepeticion(r)}`, p = (t) => er(`${t}, ${en}`, r.veces);
    if (!limpio(r.uno) || !limpio(r.varios)) er("Falta decir qué se repite, en singular y en plural", r.veces);
    for (const q of van) {
      const n = `"${nombreVariable(q)}"`;
      if (!limpio(q.pregunta)) p(limpio(q.nombre) ? `Falta la pregunta de ${n}` : `Falta escribir la pregunta ${van.indexOf(q) + 1}`);
      if (q.clase === "entero" && !(Number.isFinite(q.minimo) && Number.isFinite(q.maximo) && q.minimo < q.maximo)) p(`${n} necesita un mínimo menor que el máximo`);
      const hasta = q.nace && variableDe(e, q.nace.hasta);
      if (q.nace && !hasta?.fecha) p(`Falta la fecha hasta la que se cuenta ${n}`);
      else if (hasta && van.some((x) => saltosDe(x).some((c) => c.v === q.id)) && dentro.indexOf(hasta) > dentro.indexOf(variableDe(e, r.veces))) p(`"${nombreVariable(hasta)}" debe ir antes, porque una condición usa ${n}`);
      if (saltosDe(q).some((c) => !variableDe(interior(r), c.v) || !completa(c))) p(`Falta la respuesta que abre ${n}`);
      if (saltosDe(q).some((c) => c.vals?.some((x) => codigosSinDato(variableDe(interior(r), c.v)).includes(x)))) p(`La condición de ${n} usa una respuesta que cuenta como sin dato`);
      if (q.clase === "entero" && codigosSinDato(q).some((x) => !(x < q.minimo || x > q.maximo))) p(`En ${n}, el código de "${q.noSabe < q.minimo || q.noSabe > q.maximo ? "no responde" : "no sabe"}" debe quedar fuera de ${q.minimo} a ${q.maximo}`);
      else if (q.clase === "entero" && codigosSinDato(q).length > 1 && q.noSabe === q.noResponde) p(`En ${n}, los códigos de "no sabe" y "no responde" son iguales`);
      if (q.opciones && codigosSinDato(q).length && q.opciones.length - codigosSinDato(q).length < 2) p(`${n} necesita dos opciones que no cuenten como sin dato`);
      if (q.opciones && (q.opciones.length < 2 || q.opciones.some((o) => !limpio(o.rotulo)) || new Set(q.opciones.map((o) => clave(o.rotulo))).size !== q.opciones.length)) p(`${n} necesita dos opciones distintas o más`);
    }
  }
  return out;
}
