// Encargo: lo que recibe el responsable de una fuente prevista, y lo que devuelve. Funciones puras.
//
// El encargo es un estudio reducido: las preguntas que le tocan y nada más. No lleva la semilla, el padrón, otras fuentes, metas ni decisiones.
// La entrega es lo que esa persona cargó y corrigió: { tipo, formato, estudio: sello, pedido, estandar: huella, fuentes, valores, repetidos, mantenidos }.
// Entra al estudio con las reglas de unirCopia: lo nuevo se agrega y lo que difiere lo elige una persona.
import { esDelEstudio, sello } from "./entregas.js";
import { identificacion, saltosDe } from "./estandar.js";
import { casosParaPlantilla, preguntasDelPedido } from "./pedidos.js";
import { enRegla } from "./reglas.js";
import { unirCopia } from "./unir.js";

export const TIPO_ENTREGA = "compas-entrega";
export const huella = (x) => { let a = 0x811c9dc5; const t = JSON.stringify(x); for (let i = 0; i < t.length; i++) a = Math.imul(a ^ t.charCodeAt(i), 0x01000193); return (a >>> 0).toString(36); };

/** Estudio reducido para un responsable. */
export function encargoDe(e, p) {
  const { indicador: _i, ...entero } = e, van = new Set([identificacion(e), ...preguntasDelPedido(e, p)].map((v) => v.id)), ids = new Set(e.variables.map((v) => v.id));
  const indicadores = entero.indicadores.filter((i) => !p.indicadores?.length || p.indicadores.includes(i.id)).map((i) => ({ ...i, meta: null }));
  if (p.parte) van.add(p.parte.variable);
  // Lo que nombran los indicadores y las preguntas que van: partes de un cálculo, condiciones, conteos
  const nombra = (x) => { const { opciones: _o, ...y } = x; for (const [, t] of JSON.stringify(y).matchAll(/"([^"\\]+)"/g)) if (ids.has(t)) van.add(t); };
  indicadores.forEach(nombra);
  for (const id of van) { const v = e.variables.find((x) => x.id === id); if (!v) continue; nombra(v); const s = (e.secciones ?? []).find((x) => x.id === v.seccion); if (s) nombra(s); const r = v.resume && (e.repeticiones ?? []).find((x) => x.id === v.resume.grupo); if (r) nombra(r); }
  const variables = e.variables.filter((v) => van.has(v.id)), secciones = new Set(variables.map((v) => v.seccion)), grupos = new Set(variables.map((v) => v.resume?.grupo));
  return {
    nombre: e.nombre, sello: sello(e), semilla: "", ejemplo: false, revisor: p.responsable ?? "", uno: e.uno, varios: e.varios, indicadores, variables,
    secciones: (e.secciones ?? []).filter((s) => secciones.has(s.id)), reglas: (e.reglas ?? []).filter((r) => enRegla(r).every((v) => !v || van.has(v))), ...(e.control && { control: e.control.filter((c) => saltosDe(c).every((s) => van.has(s.v))) }), ...(e.repeticiones && { repeticiones: e.repeticiones.filter((r) => grupos.has(r.id)) }),
    fijada: null, padron: [], fuentes: [], valores: {}, repetidos: {}, pedidos: [{ ...p, indicadores: null, fuente: null }],
  };
}
/** Lo que va dentro de la página de entrega. casos: los códigos que todavía faltan, si se decide enviarlos. */
export const paraPagina = (e, orden, p, conCasos) => { const estudio = encargoDe(e, p); const l = e.cifrar && e.llaves?.at(-1); return { estudio, ...(l && { llave: { id: l.id, publica: l.publica } }), casos: conCasos ? casosParaPlantilla(e, orden, p.medicion, p.parte) : [], estandar: huella(estudio.variables) }; };

/** El archivo que devuelve el responsable. La fuente lleva el nombre de su encargo, para que la siguiente entrega se reconozca como otra versión. */
export const entregaDe = (e, estandar) => ({ tipo: TIPO_ENTREGA, formato: 1, estudio: sello(e), pedido: e.pedidos[0].id, estandar, fuentes: e.fuentes, valores: e.valores, repetidos: e.repetidos, mantenidos: e.mantenidos ?? {} });

const conFuente = (x, id) => {
  const antes = x.fuentes[0].id, valor = (k) => { const l = k.split("|"); return [l[0], l[1] === antes ? id : l[1], ...l.slice(2)].join("|"); }, registro = (r) => (r.startsWith(`${antes}:`) ? id + r.slice(antes.length) : r);
  const claves = (o, f) => Object.fromEntries(Object.entries(o).map(([k, d]) => [f(k), d]));
  return { ...x, fuentes: [{ ...x.fuentes[0], id }], valores: claves(x.valores, valor), repetidos: Object.fromEntries(Object.entries(x.repetidos).map(([k, d]) => [k, { ...d, registro: registro(String(d.registro)) }])),
    mantenidos: claves(x.mantenidos ?? {}, (k) => { const l = k.split("|"); return [l[0], registro(l[1] ?? ""), ...l.slice(2)].join("|"); }) };
};
/** @returns { otra, pedido, cambio: el estándar cambió desde que se envió } o { error } */
export function leerEntrega(e, x) {
  const objeto = (y) => y && typeof y === "object" && !Array.isArray(y);
  if (!objeto(x) || x.tipo !== TIPO_ENTREGA) return { error: "No es una entrega de Compás" };
  if (!esDelEstudio(e, x.estudio)) return { error: "La entrega es de otro estudio" };
  if (x.formato !== 1 || !Array.isArray(x.fuentes) || !x.fuentes.length || !objeto(x.valores) || !objeto(x.repetidos)) return { error: "La entrega está incompleta" };
  const p = (e.pedidos ?? []).find((y) => y.id === x.pedido), { indicador: _i, ...entero } = e;
  // Si lo de esa persona ya llegó por otro medio, como la plantilla, su entrega es otra versión de esa misma fuente
  if (e.fuentes.some((f) => f.id === p?.fuente) && x.fuentes.length === 1) x = conFuente(x, p.fuente);
  return { pedido: p ?? null, cambio: Boolean(p) && paraPagina(e, null, p, false).estandar !== x.estandar,
    otra: { ...entero, fuentes: x.fuentes, valores: x.valores, repetidos: x.repetidos, mantenidos: objeto(x.mantenidos) ? x.mantenidos : {}, padron: [], notas: [], informadas: [], pedidos: p ? [{ ...p, fuente: x.fuentes[0].id }] : [] } };
}

/** Junta en orden las entregas que no piden ninguna elección. @returns { cambio, unidas: [posición], quedan: [posición] } */
export function unirEntregas(e, lista) {
  let y = e; const unidas = [], quedan = [];
  lista.forEach((x, k) => { const r = x.cambio ? null : unirCopia(y, x.otra); if (!r || r.error || r.diferencias.length) return quedan.push(k); y = { ...y, ...r.cambio }; unidas.push(k); });
  const { fuentes, valores, repetidos, padron, pedidos, mantenidos } = y; return { cambio: { fuentes, valores, repetidos, padron, pedidos, ...(mantenidos && { mantenidos }) }, unidas, quedan };
}
