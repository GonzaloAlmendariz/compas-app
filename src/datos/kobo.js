// Interpreta una exportación de Kobo y la convierte en registros con las columnas que usa la ficha.
import { criteriosDe } from "../dominio/ficha.js";
import { clave, limpio } from "../dominio/util.js";
import { leerCsv } from "./csv.js";
import { esSpss, esStata, leerDta, leerSav } from "./estadisticos.js";
import { leerOds } from "./ods.js";
import { leerXlsx } from "./xlsx.js";

export const leerArchivo = (nombre, bytes) => {
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error(/\.xls$/i.test(nombre) ? "El formato .xls antiguo no se puede leer. Ábrelo en Excel y guárdalo como .xlsx" : "El archivo tiene contraseña o es un Excel antiguo. Ábrelo en Excel y guárdalo como .xlsx, sin contraseña");
  if (esSpss(bytes)) return leerSav(bytes);
  if (esStata(bytes)) return leerDta(bytes);
  if (/\.(z?sav|dta)$/i.test(nombre)) throw new Error(`El archivo no tiene el formato de ${/dta$/i.test(nombre) ? "Stata" : "SPSS"} o es de una versión muy antigua. Expórtalo como .csv`);
  if (/\.xls$/i.test(nombre)) throw new Error("El formato .xls antiguo no se puede leer. Descárgalo de Kobo como XLS (.xlsx) o CSV");
  if (/\.ods$/i.test(nombre)) return leerOds(bytes);
  if (/\.xlsx$/i.test(nombre) || (bytes[0] === 0x50 && bytes[1] === 0x4b)) return leerXlsx(bytes);
  if (/\.(csv|txt|tsv)$/i.test(nombre)) return leerCsv(bytes);
  throw new Error("Solo se pueden abrir archivos .xlsx, .ods, .csv, .sav o .dta");
};

/** Kobo puede escribir el nombre de la pregunta, "grupo/pregunta" o el rótulo. Se buscan en ese orden. */
function ubicar(encabezados, columna, rotulos = []) {
  const k = clave(columna);
  const e = encabezados.map(clave);
  let i = e.indexOf(k);
  if (i < 0) i = e.findIndex((x) => x.includes("/") && x.split("/").at(-1) === k);
  for (const r of rotulos) if (i < 0 && r) i = e.indexOf(clave(r));
  return i;
}

/** Huella corta y estable de una fila, para los archivos sin identificador de envío. */
const huella = (texto) => {
  let a = 0x811c9dc5, b = 5381;
  for (let i = 0; i < texto.length; i++) { a = Math.imul(a ^ texto.charCodeAt(i), 0x01000193); b = (Math.imul(b, 33) + texto.charCodeAt(i)) | 0; }
  return `fila-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
};

/**
 * @param hojas salida de leerArchivo
 * @returns { registros, faltan, hoja, otrasHojas, sinIdentificador }
 */
export function interpretar(ficha, hojas) {
  const criterios = criteriosDe(ficha);
  const necesarias = [
    ...Object.entries(ficha.campos).filter(([, c]) => c).map(([, c]) => ({ columna: c, rotulos: [] })),
    ...criterios.map((c) => ({ columna: c.columna, rotulos: [c.texto] })),
  ];
  const mide = (h) => (h.filas[0] ? necesarias.filter((n) => ubicar(h.filas[0], n.columna, n.rotulos) >= 0).length : 0);
  const hoja = [...hojas].sort((a, b) => mide(b) - mide(a))[0];
  if (!hoja?.filas.length) throw new Error("El archivo está vacío");
  const encabezados = hoja.filas[0].map(limpio);
  const lugares = necesarias.map((n) => ({ ...n, i: ubicar(encabezados, n.columna, n.rotulos) }));
  const faltan = lugares.filter((l) => l.i < 0);
  const deCriterios = lugares.slice(-criterios.length || lugares.length);
  if (!criterios.length || deCriterios.every((l) => l.i < 0)) throw new Error("Ninguna columna del archivo corresponde a los criterios de la ficha. Revisa que sea la exportación del mismo formulario");
  const [iUuid, iId, iEnvio] = ["_uuid", "_id", "_submission_time"].map((c) => ubicar(encabezados, c));
  let sinIdentificador = false;
  const registros = hoja.filas.slice(1).filter((f) => f.some((v) => limpio(v))).map((f) => {
    let uuid = limpio(f[iUuid]) || (limpio(f[iId]) && `id-${limpio(f[iId])}`);
    if (!uuid) { sinIdentificador = true; uuid = huella(f.map(limpio).join(" | ")); }
    const valores = {};
    for (const l of lugares) if (l.i >= 0) valores[l.columna] = typeof f[l.i] === "number" ? f[l.i] : limpio(f[l.i]);
    return { uuid, enviado: limpio(f[iEnvio]), valores };
  });
  if (!registros.length) throw new Error("El archivo tiene encabezados y ningún registro");
  return { registros, faltan: faltan.map((l) => l.columna), hoja: hoja.nombre, otrasHojas: hojas.filter((h) => h !== hoja).map((h) => h.nombre), sinIdentificador };
}
