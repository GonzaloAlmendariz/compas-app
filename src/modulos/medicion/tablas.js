// Lee varios archivos para integrarlos en un estudio nuevo. No guarda nada.
import { medicionDelTexto, nombreDeArchivo } from "../../datos/fuentes.js";
import { conHojasUnidas, corteDeMedicion, filaDeEncabezado, hojaDelEstandar, hojasConDatos, tablaDesde } from "../../datos/hojas.js";
import { leerArchivo } from "../../datos/kobo.js";
import { medicionDicha } from "../../datos/momentos.js";
import { POR_MEDICION, conColumnasPorMedicionSinEstandar } from "../../datos/por-medicion.js";
import { POR_MES, conColumnasPorMes } from "../../datos/por-mes.js";
import { juntarSinEstandar } from "../../datos/separadas.js";
import { MEDICIONES, primeraMedicion } from "../../dominio/medicion/estandar.js";
import { agrupar, tablaDe } from "../../dominio/medicion/integrar.js";

/** Los archivos que se pueden elegir. */
export const FORMATOS = ".xlsx,.xls,.xlsm,.csv,.ods,.sav,.zsav,.dta";
const SIN = { variables: [] };
/** Una tabla con la hoja, la fila de encabezados y la parte elegidas. */
export function conEsaHoja(t, iHoja, fila = filaDeEncabezado(SIN, t.hojas[iHoja].filas), corte = null) {
  const hoja = { ...juntarSinEstandar(tablaDesde(t.hojas[iHoja], fila, { corte })), ...(t.hojas[iHoja].porMes && { porMes: true }) };
  return { ...t, iHoja, fila, corte, ...tablaDe(hoja) };
}
/** Las hojas de un archivo listas para elegir una. Con columnas por medición o por mes va delante la versión con una fila por cada una. */
export async function hojasDelArchivo(e, f) {
  const hojas = conColumnasPorMedicionSinEstandar(conHojasUnidas(e, hojasConDatos(leerArchivo(f.name, new Uint8Array(await f.arrayBuffer()))))), todas = e.continuo ? conColumnasPorMes(hojas, f.name) : hojas;
  if (!todas.length) throw new Error("El archivo no tiene registros"); return todas;
}
export const hojaInicial = (e, hojas) => (hojas[0].nombre.endsWith(POR_MEDICION) || hojas[0].nombre.endsWith(POR_MES) ? 0 : hojaDelEstandar({ ...e, variables: [] }, hojas));
/** Una tabla por archivo, con su hoja principal. */
export async function leerTabla(e, f) {
  const hojas = await hojasDelArchivo(e, f), i = hojaInicial(e, hojas), fila = filaDeEncabezado(SIN, hojas[i].filas), t = conEsaHoja({ archivo: f.name, nombre: nombreDeArchivo(f.name), hojas, medicion: medicionDelTexto(f.name, ...hojas[i].filas.slice(0, fila).flat()) || primeraMedicion(e) }, i, fila), corte = corteDeMedicion(t.hoja.partes, MEDICIONES);
  return corte ? { ...conEsaHoja(t, i, fila, corte), medicion: medicionDicha(corte.valor) ?? t.medicion } : t;
}
/** Hojas del mismo archivo que todavía no aportan. Las que ya están dentro de una unida no cuentan. */
export function hojasLibres(tablas, t) {
  const suyas = tablas.filter((x) => x.hojas === t.hojas).map((x) => t.hojas[x.iHoja]), dentro = new Set(suyas.flatMap((h) => [h.nombre, ...(h.deHojas ?? [])]));
  return t.hojas.map((h, i) => ({ h, i })).filter(({ h }) => !dentro.has(h.nombre) && !(h.deHojas ?? []).some((n) => dentro.has(n)) && !t.hojas.some((o) => !dentro.has(o.nombre) && o.deHojas?.includes(h.nombre)) && h.filas.length > 1).map(({ i }) => i);
}
export const deOtraHoja = (t, i) => ({ ...conEsaHoja({ ...t, corte: null }, i), nombre: `${t.nombre}, ${t.hojas[i].nombre}` });
export async function leerTablas(e, archivos) {
  const tablas = [], fallas = [];
  for (const f of archivos) { try { tablas.push(await leerTabla(e, f)); } catch (x) { fallas.push(`${f.name}: ${x.message}.`); } }
  return { tablas, fallas };
}
/** Lo que se propone al juntar varias tablas. Si ya se estaban integrando, las nuevas van al final y lo decidido se conserva. */
export const alIntegrar = (e, tablas, antes = {}) => ({ uno: "", varios: "", continuo: Boolean(e.continuo), ...antes, integra: true, tablas, grupos: antes.grupos?.length ? agrupar(tablas, antes.grupos, tablas.map((_, k) => k).slice(antes.tablas.length)) : agrupar(tablas) });
