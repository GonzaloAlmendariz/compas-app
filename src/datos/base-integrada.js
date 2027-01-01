// La base de todas las fuentes en un solo Excel: cada registro con el archivo, la hoja y la fila de donde salió, qué columna de cada fuente es cada pregunta y lo que falta revisar.
import { ajusteEnTexto } from "../dominio/medicion/ajustes.js";
import { enRegistro, esFecha, esNumero, medicionAparte, nombreVariable, preguntasDe, trae } from "../dominio/medicion/estandar.js";
import { ESTADO_REGISTRO, estadoRegistro, mostrar } from "../dominio/medicion/ordenar.js";
import { limpio } from "../dominio/util.js";
import { lugarEnArchivo } from "./origen.js";

const unicos = (l) => [...new Set(l.filter((x) => x !== "" && x !== null && x !== undefined))];
/** La columna de una fuente que responde una pregunta, con su ajuste. "" si no la trae. */
export function columnaEnTexto(f, v) {
  const t = f.columnas[v.id]; if (!t) return f.transcripcion ? "Transcrita" : trae(f, v.id) ? `${v.opciones?.find((o) => o.valor === f.fijos?.[v.id])?.rotulo ?? "Un valor"}, igual en todo el archivo` : "";
  const a = f.ajustes?.[v.id]; return !a ? t : a.con ? ajusteEnTexto(a, t).replace(/^./, (x) => x.toUpperCase()) : `${t}: ${ajusteEnTexto(a, t)}`;
}
/** @returns hojas para escribirXlsx */
export function hojasDeBaseIntegrada(e, orden, rev) {
  const vars = enRegistro(e).filter((v) => v.clase !== "codigo" || v.enlaza), conMedicion = new Set(orden.registros.map((r) => r.medicion)).size > 1, conHoja = e.fuentes.some((f) => f.lugar), uno = e.uno || "registro";
  const de = (r) => [r, ...Object.values(r.aportes ?? {})], lugar = (r) => lugarEnArchivo(r.fuente, r.fila);
  const celda = (v, r) => { const x = r.valores[v.id]; return x === null || x === undefined ? "" : esFecha(v) ? { v: x, estilo: "fecha" } : esNumero(v) ? Number(x) : mostrar(v, x); };
  const procedencia = (r) => { const l = de(r), dicho = (f) => unicos(l.map(f)).join(" y "); return [dicho((x) => x.fuente.nombre), dicho((x) => x.fuente.archivo), ...(conHoja ? [dicho((x) => lugar(x)?.hoja), (() => { const n = unicos(l.map((x) => lugar(x)?.fila)); return n.length === 1 ? n[0] : n.join(" y "); })()] : [])]; };
  const cabeza = ["Código", ...(conMedicion ? ["Medición"] : []), ...vars.map(nombreVariable), "Estado", "Fuente", "Archivo", ...(conHoja ? ["Hoja", "Fila"] : [])], fila = (r) => [limpio(r.codigo), ...(conMedicion ? [medicionAparte(r.medicion)] : []), ...vars.map((v) => celda(v, r)), ESTADO_REGISTRO[estadoRegistro(r)], ...procedencia(r)], anchos = cabeza.map((t, i) => (i === 0 ? 16 : Math.min(34, Math.max(12, t.length + 2))));
  const van = orden.registros.filter((r) => !r.apartado), fuera = orden.registros.filter((r) => r.apartado && !r.unido), preguntas = preguntasDe(e);
  const revisar = rev.pendientes.flatMap((l) => l.registros.map((r) => { const x = de(r).find((y) => y.fuente.id === l.fuente.id) ?? r, p = lugarEnArchivo(l.fuente, x.fila); return [limpio(r.codigo), nombreVariable(l.variable), l.crudo, l.propuesta?.valor ? mostrar(l.variable, l.propuesta.valor) : "", l.fuente.nombre, l.fuente.archivo ?? "", ...(conHoja ? [p?.hoja ?? "", p?.fila ?? ""] : [])]; }));
  const lugarDe = conHoja ? ["Hoja", "Fila"] : [];
  return [
    { nombre: "Base", cabeza: true, columnas: 1, anchos, filas: [cabeza, ...van.map(fila)] },
    { nombre: "Columnas por fuente", cabeza: true, ajustar: true, columnas: 1, anchos: [30, ...e.fuentes.map(() => 30)], filas: [["Pregunta", ...e.fuentes.map((f) => f.nombre)], ...preguntas.map((v) => [nombreVariable(v), ...e.fuentes.map((f) => columnaEnTexto(f, v) || "Sin columna")]), ["Registros", ...e.fuentes.map((f) => f.filas.length)], ["Archivo", ...e.fuentes.map((f) => f.archivo ?? "")]] },
    ...(revisar.length ? [{ nombre: "Por revisar", cabeza: true, columnas: 1, anchos: [16, 26, 26, 26, 26, 30, 16, 8], filas: [["Código", "Pregunta", "Llegó como", "Propuesta", "Fuente", "Archivo", ...lugarDe], ...revisar] }] : []),
    ...(fuera.length ? [{ nombre: "Repetidos que no suman", cabeza: true, columnas: 1, anchos, filas: [cabeza, ...fuera.map(fila)] }] : []),
    { nombre: "Lectura", ajustar: true, anchos: [26, 90], filas: [["Hoja", "Contenido"], ["Base", `Un ${uno} por fila, con los datos ya en el estándar. Una celda en blanco es un dato que falta o que está por revisar: no vale cero.`], ["Columnas por fuente", "La columna de cada archivo que responde cada pregunta, y el ajuste que se aplicó al leerla."], ...(revisar.length ? [["Por revisar", "Datos que no se pudieron interpretar. En la base están en blanco."]] : []), ...(fuera.length ? [["Repetidos que no suman", "Registros con el mismo código que otro. Se conservó el otro."]] : []), ["Uso interno", "Este archivo lleva los códigos de los casos y su lugar en los archivos originales. Para compartir los datos usa la base del expediente, en Entregas."]] },
  ];
}
