// Une una hoja con una fila por cada integrante, parcela o compra a los registros del estudio. Lo que contestó cada uno se guarda en la fila de su registro,
// y con eso se calculan los resúmenes. Así una definición que cambia se vuelve a calcular con las mismas respuestas.
//
// Hay dos formas de recibirla:
//   En otra hoja: Kobo la exporta así, con "_index" en la principal y "_parent_index" en la otra. Fuera de Kobo se une por el código.
//   En la misma hoja: cada fila es un integrante y los datos del registro se repiten. Se juntan las filas con el mismo código.
import { identificacion, nombreVariable } from "../dominio/medicion/estandar.js";
import { leer } from "../dominio/medicion/ordenar.js";
import { claveTabla, enBase, interior, nombreRepeticion } from "../dominio/medicion/repeticiones.js";
import { clave, limpio } from "../dominio/util.js";
import { emparejar } from "./fuentes.js";
import { filaDeEncabezado, tablaDesde } from "./hojas.js";

const INDICE = "_index", PADRE = "_parent_index";
const lugar = (hoja, nombre) => hoja.filas[0].findIndex((x) => clave(x) === nombre);
/** Las preguntas de adentro y el código, como un estudio aparte: se emparejan con las mismas reglas. */
const dentro = (e, r) => ({ ...interior(r), variables: [identificacion(e), ...r.preguntas], uno: e.uno });
const codigoDe = (e, x) => { const l = leer(identificacion(e), x); return l.falta ? clave(x) : l.valor; };

/** Columnas de una hoja para una repetición: { une, columnas, porNombre }. une es la columna que dice de qué registro es cada fila. */
export function columnasDeTabla(e, r, hoja, principal, columnaCodigo) {
  const id = identificacion(e), pares = emparejar(dentro(e, r), hoja), columnas = Object.fromEntries(r.preguntas.filter((p) => pares[p.id]).map((p) => [p.id, pares[p.id].columna]));
  let une = lugar(principal, INDICE) >= 0 ? lugar(hoja, PADRE) : -1;
  if (une < 0 && pares[id.id]) une = pares[id.id].columna;
  if (une < 0 && columnaCodigo !== undefined) {
    une = lugar(hoja, clave(principal.filas[0][columnaCodigo]));
    if (une < 0) { const hay = new Set(principal.filas.slice(1).map((f) => codigoDe(e, f[columnaCodigo]))), filas = hoja.filas.slice(1, 201); une = hoja.filas[0].findIndex((_, j) => { const d = filas.map((f) => f[j]).filter((x) => limpio(x)); return d.length > 0 && d.filter((x) => hay.has(codigoDe(e, x))).length / d.length >= 0.8; }); }
  }
  return { une: une < 0 ? undefined : une, columnas, porNombre: r.preguntas.filter((p) => pares[p.id] && pares[p.id].por !== "contenido").length };
}
/** La hoja que parece traer cada repetición: { [repetición]: { iHoja, fila, une, columnas } }. Hace falta al menos una pregunta reconocida por su nombre. */
export function proponerTablas(e, hojas, iHoja, principal, columnaCodigo) {
  const out = {};
  for (const r of enBase(e)) {
    const l = hojas.flatMap((h, i) => { if (i === iHoja) return []; const fila = filaDeEncabezado(dentro(e, r), h.filas); return [{ iHoja: i, fila, ...columnasDeTabla(e, r, tablaDesde(h, fila), principal, columnaCodigo) }]; })
      .filter((t) => t.une !== undefined && t.porNombre && r.preguntas.every((p) => t.columnas[p.id] !== undefined)).sort((a, b) => b.porNombre - a.porNombre)[0];
    if (l) { const { porNombre, ...t } = l; out[r.id] = t; }
  }
  return out;
}
/** Si cada fila de la hoja principal es un integrante, sus columnas. Se nota porque trae las preguntas de adentro y repite los códigos. */
export function tablaPropia(e, hoja, columnaCodigo) {
  if (columnaCodigo === undefined) return {};
  const codigos = hoja.filas.slice(1).map((f) => codigoDe(e, f[columnaCodigo])).filter(Boolean); if (new Set(codigos).size === codigos.length) return {};
  return Object.fromEntries(enBase(e).flatMap((r) => { const t = columnasDeTabla(e, r, hoja, hoja, columnaCodigo); return t.porNombre && r.preguntas.every((p) => t.columnas[p.id] !== undefined) ? [[r.id, { une: columnaCodigo, columnas: t.columnas }]] : []; }));
}
/** Una fila por código. Lo que no dicen igual todas sus filas queda junto, y al no estar en el estándar va a Revisión. */
export function juntarPorCodigo(e, hoja, columnaCodigo) {
  const grupos = new Map(); hoja.filas.slice(1).forEach((f, i) => { const k = codigoDe(e, f[columnaCodigo]) || `#${i}`; if (grupos.has(k)) grupos.get(k).push(f); else grupos.set(k, [f]); });
  return { ...hoja, filas: [hoja.filas[0], ...[...grupos.values()].map((g) => hoja.filas[0].map((_, j) => { const d = [...new Map(g.filter((f) => limpio(f[j])).map((f) => [clave(f[j]), f[j]]).reverse()).values()].reverse(); return j === columnaCodigo ? g[0][j] : d.length > 1 ? d.map(limpio).join(" / ") : d[0] ?? ""; }))] };
}

/**
 * Reparte las filas de una hoja entre los registros de la principal.
 * @param hija tabla con una fila por integrante, desde su encabezado
 * @returns { r, hoja, porFila: [respuestas de cada integrante, o undefined si no llegó ninguna], unidas, sueltas, dudas: [{ pregunta, texto, n }] }
 */
export function repartirTabla(e, r, { hija, une, columnas }, principal, columnaCodigo) {
  const porIndice = clave(hija.filas[0][une]) === PADRE && lugar(principal, INDICE) >= 0, k = porIndice ? limpio : (x) => codigoDe(e, x), mia = porIndice ? lugar(principal, INDICE) : columnaCodigo;
  const suyas = new Map(), dudas = new Map(), usadas = new Set();
  for (const f of hija.filas.slice(1)) {
    const y = Object.fromEntries(r.preguntas.filter((p) => columnas[p.id] !== undefined).map((p) => [p.id, typeof f[columnas[p.id]] === "number" ? f[columnas[p.id]] : limpio(f[columnas[p.id]])])), c = k(f[une]);
    if (suyas.has(c)) suyas.get(c).push(y); else suyas.set(c, [y]);
    for (const p of r.preguntas) { const l = leer(p, y[p.id]); if (l.falta && l.falta !== "vacio" && !l.conFecha) { const d = `${p.id}|${clave(y[p.id])}`; dudas.set(d, { pregunta: p, texto: limpio(y[p.id]), n: (dudas.get(d)?.n ?? 0) + 1 }); } }
  }
  const porFila = mia === undefined ? [] : principal.filas.slice(1).map((f) => { const c = k(f[mia]); if (!c || !suyas.has(c)) return undefined; usadas.add(c); return suyas.get(c); });
  const unidas = [...usadas].reduce((n, c) => n + suyas.get(c).length, 0);
  return { r, hoja: hija.nombre, porFila, unidas, sueltas: hija.filas.length - 1 - unidas, dudas: [...dudas.values()] };
}
/** Variables que salen de las tablas: los resúmenes, y cuántos son si el archivo no lo dice. { [variable]: rótulo de su columna } */
export function columnasDeTablas(e, tablas, columnas) {
  const out = {}, falta = (id) => columnas[id] === undefined || columnas[id] === null || columnas[id] === "";
  for (const t of tablas) { if (falta(t.r.veces)) out[t.r.veces] = `Filas de "${t.hoja}"`; for (const v of e.variables) if (v.resume?.grupo === t.r.id && falta(v.id)) out[v.id] = `Calculado con "${t.hoja}", ${nombreVariable(v)}`; }
  return out;
}
/** Lo que se añade a la fila k de la fuente. */
export const deTablas = (tablas, extra, k) => Object.fromEntries(tablas.flatMap((t) => (!t.porFila[k] ? [] : [[claveTabla(t.r), t.porFila[k]], ...(extra[t.r.veces] ? [[t.r.veces, t.porFila[k].length]] : [])])));
/** Motivo que impide usar una tabla elegida, o "". */
export const faltaEnTabla = (r, t) => (t.une === undefined ? `Falta la columna que une cada ${nombreRepeticion(r)} con su registro` : r.preguntas.filter((p) => t.columnas[p.id] === undefined).map((p) => `Falta la columna de "${nombreVariable(p)}"`)[0] ?? "");
