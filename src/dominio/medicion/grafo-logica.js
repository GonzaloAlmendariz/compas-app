// La lógica del formulario como grafo: qué respuesta abre cada pregunta, sección o dato de control. Funciones puras.
//
// Nodos: "v:edad" una pregunta o un cálculo, "c:nota" un dato de control, "s:datos" una sección.
// Aristas: { id, de, a, clase, texto }
//   condicion: la respuesta de una abre la otra. lista: las opciones salen de otra respuesta. calculo: un cálculo que decide algo sale de esa respuesta. regla: dos respuestas que se comparan.
import { CONTROLES, saltosDeControl } from "./control.js";
import { enOrden } from "./en-orden.js";
import { bastaUna, dependeDe, deOtraBase, enLista, esAuto, esFecha, nombreSeccion, nombreVariable, respuesta, sale, saltosDe, usos, variableDe } from "./estandar.js";
import { enRegla, reglaEnTexto, vigentes } from "./reglas.js";

export const CLASES = { condicion: "Condición", lista: "Lista según otra respuesta", calculo: "Cálculo", regla: "Regla entre dos respuestas" };
const cita = (v) => v.pregunta?.trim() || nombreVariable(v);
/** Lo que está detrás de un nodo: la pregunta, el dato de control o la sección. */
export function objetoDe(e, nodo) {
  const id = nodo.slice(2); return nodo.startsWith("v:") ? variableDe(e, id) : nodo.startsWith("s:") ? e.secciones?.find((s) => s.id === id) : e.control?.find((c) => c.id === id);
}
export const nombreDe = (e, nodo) => { const x = objetoDe(e, nodo); return !x ? "" : nodo.startsWith("v:") ? nombreVariable(x) : nodo.startsWith("s:") ? nombreSeccion(x) : x.pregunta?.trim() || CONTROLES[x.clase].nombre; };

/** Las condiciones que un elemento tiene sobre una misma pregunta, en palabras: "Sí", "18 o más y 65 o menos". "" si falta elegir la respuesta. */
export const pideDe = (e, x, id) => { const l = saltosDe(x).filter((c) => c.v === id).map((c) => respuesta(e, c)); return l.some((t) => !t) ? "" : l.join(bastaUna(x) ? " o " : " y "); };

/** @returns { grupos: [{ id, seccion, nombre, cabeza, nodos }], nodos: Map, aristas, aparte: { calculos, automaticos } } */
export function grafoDeLogica(e) {
  const u = usos(e), mias = e.variables.filter((v) => !deOtraBase(e, v)), { filas, n } = enOrden(e, mias.filter((v) => (u.get(v.id).length || v.seccion) && !esAuto(v))), aristas = [], decide = new Set();
  const objetos = [...mias.map((v) => [`v:${v.id}`, v]), ...(e.secciones ?? []).map((s) => [`s:${s.id}`, s]), ...(e.control ?? []).map((c) => [`c:${c.id}`, c])];
  for (const [a, x] of objetos) for (const id of new Set(saltosDe(x).map((c) => c.v))) { aristas.push({ id: `${id}>${a}`, de: `v:${id}`, a, clase: "condicion", texto: pideDe(e, x, id) }); decide.add(id); }
  // Un cálculo entra al mapa si decide algo. Los demás se cuentan aparte
  const calculo = (v) => v.clase === "calculada" || v.resume; let crece = true;
  while (crece) { crece = false; for (const id of [...decide]) { const v = variableDe(e, id); if (v && calculo(v)) for (const o of dependeDe(e, v)) if (!decide.has(o)) { decide.add(o); crece = true; } } }
  for (const v of mias) if (calculo(v) && decide.has(v.id)) for (const o of new Set(dependeDe(e, v))) aristas.push({ id: `${o}>v:${v.id}:calculo`, de: `v:${o}`, a: `v:${v.id}`, clase: "calculo", texto: "" });
  for (const v of mias) if (v.segun) aristas.push({ id: `${v.segun}>v:${v.id}:lista`, de: `v:${v.segun}`, a: `v:${v.id}`, clase: "lista", texto: "" });
  for (const r of vigentes(e).filter((x) => x.tipo !== "pertenece")) { const [p, q] = enRegla(r).map((id) => mias.findIndex((v) => v.id === id)).sort((x, y) => x - y); if (p >= 0 && q > p) aristas.push({ id: `regla:${r.id}`, de: `v:${mias[p].id}`, a: `v:${mias[q].id}`, clase: "regla", texto: reglaEnTexto(e, r) }); }
  // Grupos: cada sección, y los tramos de preguntas sin sección. Un tramo largo se reparte
  const nodos = new Map(), grupos = [], fuera = { calculos: 0, automaticos: mias.filter(esAuto).length };
  const nodo = (f) => { const x = f.v ?? f.c, id = `${f.v ? "v" : "c"}:${x.id}`; if (f.v && calculo(f.v) && !decide.has(f.v.id)) { fuera.calculos++; return null; } nodos.set(id, { id, objeto: x, n: n.get(x.id), nombre: nombreDe(e, id), texto: f.v ? cita(x) : x.pregunta }); return id; };
  let tramo = null;
  for (const f of filas) {
    if (f.s) { tramo = null; grupos.push({ id: `s:${f.s.id}`, seccion: f.s, nombre: nombreSeccion(f.s), cabeza: 52, nodos: f.dentro.map(nodo).filter(Boolean) }); continue; }
    const id = nodo(f); if (!id) continue;
    if (!tramo || tramo.nodos.length >= 8) grupos.push(tramo = { id: `g:${id.slice(2)}`, seccion: null, nombre: "", cabeza: 0, nodos: [] });
    tramo.nodos.push(id);
  }
  const hay = (id) => nodos.has(id) || grupos.some((g) => g.id === id);
  return { grupos, nodos, aristas: aristas.filter((a) => hay(a.de) && hay(a.a)), aparte: fuera };
}

/** Lo que se dibuja: secciones contraídas, clases de relación apagadas y, si se pide, solo lo que tiene alguna relación. */
export function vistaDelGrafo(g, { cerradas = [], sin = [], solo = false } = {}) {
  const de = new Map(g.grupos.flatMap((x) => x.nodos.map((n) => [n, x]))), cierra = new Set(cerradas), vivas = g.aristas.filter((a) => !sin.includes(a.clase)), con = new Set(vivas.flatMap((a) => [a.de, a.a]));
  const grupos = g.grupos.map((x) => { const cerrado = Boolean(x.seccion) && cierra.has(x.id), nodos = cerrado ? [] : x.nodos.filter((n) => !solo || con.has(n)); return { ...x, cerrado, nodos, ocultos: x.nodos.length - nodos.length }; }).filter((x) => x.seccion ? !solo || x.nodos.length || x.cerrado || con.has(x.id) : x.nodos.length);
  const visible = new Set(grupos.flatMap((x) => [x.id, ...x.nodos])), llega = (id) => (visible.has(id) ? id : visible.has(de.get(id)?.id) ? de.get(id).id : null), vistas = new Map();
  for (const a of vivas) { const p = llega(a.de), q = llega(a.a); if (!p || !q || p === q) continue; const k = `${p}>${q}:${a.clase}`, ya = vistas.get(k); if (ya) ya.son.push(a); else vistas.set(k, { ...a, de: p, a: q, son: [a] }); }
  return { grupos, aristas: [...vistas.values()] };
}

/** Por qué una pregunta no puede abrir otra cosa, o "" si puede. */
export function motivoDeUnion(e, origen, destino) {
  const o = objetoDe(e, origen), d = objetoDe(e, destino); if (!o || !d || origen === destino) return "Elige otra pregunta";
  if (!origen.startsWith("v:") || o.clase === "codigo") return "Solo una pregunta o un cálculo puede abrir otra";
  if (esFecha(o)) return "Una fecha no abre otra pregunta";
  const k = e.variables.indexOf(o);
  if (destino.startsWith("c:")) return saltosDeControl(e, d).includes(o) ? "" : "Va antes en el formulario";
  if (destino.startsWith("s:")) { const l = e.variables.filter((v) => v.seccion === d.id); return l.includes(o) ? "La pregunta está en esa sección" : l.length && e.variables.indexOf(l[0]) < k ? "La sección empieza antes en el formulario" : l.some((v) => sale(e, o.id, v.id)) ? "Se formaría un círculo" : ""; }
  if (d.clase === "codigo") return "La identificación se pide siempre";
  if (d.clase === "calculada" || d.resume) return "Un cálculo no se pregunta";
  return e.variables.indexOf(d) < k ? "Va antes en el formulario" : sale(e, o.id, d.id) ? "Se formaría un círculo" : "";
}

/** Con quién se relaciona un nodo, para resaltarlo. @returns { nodos: Set, aristas: Set } */
export function vecinos(aristas, id) {
  const l = aristas.filter((a) => a.de === id || a.a === id); return { nodos: new Set([id, ...l.flatMap((a) => [a.de, a.a])]), aristas: new Set(l.map((a) => a.id)) };
}
/** Todo lo que cambia con una respuesta: lo que abre, y lo que abre a su vez. */
export function rama(aristas, id) {
  const nodos = new Set([id]), son = new Set(); let crece = true;
  while (crece) { crece = false; for (const a of aristas) if (nodos.has(a.de) && !son.has(a.id)) { son.add(a.id); nodos.add(a.a); crece = true; } }
  return { nodos, aristas: son };
}

/** La lógica como lista: cada pregunta, sección o dato con condición, y lo que abre cada una. */
export function listaDeLogica(e, g = grafoDeLogica(e)) {
  const dice = (a) => ({ de: a.de, a: a.a, nombre: nombreDe(e, a.de), destino: nombreDe(e, a.a), texto: a.texto, clase: a.clase });
  return g.grupos.map((x) => ({ id: x.id, nombre: x.nombre || "Sin sección", propias: g.aristas.filter((a) => a.a === x.id).map(dice), filas: x.nodos.map((n) => ({ id: n, nombre: g.nodos.get(n).nombre, n: g.nodos.get(n).n, entran: g.aristas.filter((a) => a.a === n).map(dice), salen: g.aristas.filter((a) => a.de === n).map(dice) })).filter((f) => f.entran.length || f.salen.length) }));
}
/** "Edad es 18 o más" */
export const enFrase = (e, x) => { const l = saltosDe(x).map((c) => `${nombreVariable(variableDe(e, c.v))} es ${respuesta(e, c) || "?"}`); return enLista(l, bastaUna(x) ? "o" : "y"); };
