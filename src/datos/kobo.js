// Interpreta una exportación de Kobo y la convierte en registros con las columnas que usa la ficha.
import { camposDe, criteriosDe } from "../dominio/ficha.js";
import { clave, idDesde, limpio } from "../dominio/util.js";
import { leerCsv } from "./csv.js";
import { esSpss, esStata, leerDta, leerSav } from "./estadisticos.js";
import { conHojasUnidas, dentro, filaDeEncabezado, hojaDelEstandar, hojasConDatos, nombresDe, palabras, tablaDesde } from "./hojas.js";
import { leerOds } from "./ods.js";
import { anotar } from "./origen.js";
import { esCompuesto, leerDisfrazado, leerXls } from "./xls.js";
import { leerXlsx } from "./xlsx.js";

/** Las hojas de un archivo, con cada fila anotada con su lugar. */
export const leerArchivo = (nombre, bytes) => anotar(segunSuForma(nombre, bytes));
const segunSuForma = (nombre, bytes) => {
  if (esCompuesto(bytes)) { if (/\.xls[xm]$/i.test(nombre)) { try { return leerXls(bytes); } catch { throw new Error("El archivo tiene contraseña. Ábrelo en Excel y guárdalo sin ella"); } } return leerXls(bytes); }
  if (esSpss(bytes)) return leerSav(bytes);
  if (esStata(bytes)) return leerDta(bytes);
  if (/\.(z?sav|dta)$/i.test(nombre)) throw new Error(`El archivo no tiene el formato de ${/dta$/i.test(nombre) ? "Stata" : "SPSS"} o es de una versión muy antigua. Expórtalo como .csv`);
  if (/\.xlsb$/i.test(nombre)) throw new Error("El formato .xlsb no se puede leer. Ábrelo en Excel y guárdalo como .xlsx");
  if (/\.ods$/i.test(nombre)) return leerOds(bytes);
  if (/\.xls[xm]$/i.test(nombre) || (bytes[0] === 0x50 && bytes[1] === 0x4b)) return leerXlsx(bytes);
  if (/\.xls$/i.test(nombre)) { const l = leerDisfrazado(bytes); if (l?.length) return l; if (!l && /[\t;,].*[\r\n]/.test(new TextDecoder().decode(bytes.subarray(0, 5000)))) return leerCsv(bytes); throw new Error("El archivo no es un Excel .xls válido"); } // varios sistemas descargan una página web o un texto con ese nombre
  if (/\.(csv|txt|tsv)$/i.test(nombre)) return leerCsv(bytes);
  throw new Error("Solo se pueden abrir archivos .xlsx, .xls, .ods, .csv, .sav o .dta");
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

/** La ficha con la forma de un estándar, para buscar la tabla con las mismas reglas de las hojas desordenadas. */
const comoEstandar = (ficha) => ({ variables: [...camposDe(ficha).filter((c) => ficha.campos[c.id]).map((c) => ({ id: ficha.campos[c.id], nombre: c.nombre })), ...criteriosDe(ficha).map((c) => ({ id: c.columna, nombre: c.texto }))] });
const DE_CAMPO = { codigo: /(^|[^a-z])(cod|codigo|dni|id)([^a-z]|$)/, nombre: /nombre/, region: /region/, tipo: /tipo/, fecha: /fecha/, evaluador: /evaluador|evaluo|inspector|encuestador/ };

/** La tabla de la hoja que más se parece a la ficha: sin títulos encima ni filas de totales, y con las hojas iguales unidas. */
function tablaDe(ficha, hojas) {
  const e = comoEstandar(ficha), con = hojasConDatos(hojas);
  if (!con.length) return { hoja: hojas.find((h) => h.filas.length), usadas: hojas.slice(0, 1) };
  const todas = conHojasUnidas(e, con), hoja = todas[hojaDelEstandar(e, todas)];
  return { hoja: con.includes(hoja) ? tablaDesde(hoja, filaDeEncabezado(e, hoja.filas), { nombres: nombresDe(e) }) : hoja, usadas: con.includes(hoja) ? [hoja] : hoja.de };
}

/** Columna del archivo para cada dato de la ficha. por: "nombre", "guardada" en una carga anterior, "elegida" por el equipo, "parecido" o null. */
function columnasDe(ficha, encabezados, { elegidas = {}, guardadas = {} }) {
  const l = [...camposDe(ficha).filter((c) => ficha.campos[c.id]).map((c) => ({ columna: ficha.campos[c.id], nombre: c.nombre, campo: c.id, rotulos: [c.nombre, idDesde(ficha.campos[c.id])] })), ...criteriosDe(ficha).map((c) => ({ columna: c.columna, nombre: c.texto, rotulos: [c.texto, idDesde(c.columna)] }))].map((x) => ({ ...x, i: -1, por: null }));
  const usadas = new Set(), tomar = (x, i, por) => { if (i < 0 || usadas.has(i)) return; Object.assign(x, { i, por }); usadas.add(i); }, faltan = () => l.filter((x) => x.i < 0 && elegidas[x.columna] === undefined);
  for (const x of l) if (elegidas[x.columna]) tomar(x, encabezados.indexOf(elegidas[x.columna]), "elegida");
  for (const x of faltan()) tomar(x, ubicar(encabezados, x.columna, x.rotulos), "nombre");
  for (const x of faltan()) for (const g of guardadas[x.columna] ?? []) if (x.i < 0) tomar(x, encabezados.findIndex((h) => clave(h) === clave(g)), "guardada");
  // Se propone una columna solo si es la única que se parece y no se parece a otro dato
  const libres = encabezados.map((h, i) => ({ i, k: clave(h.split("/").at(-1)), p: palabras(h.split("/").at(-1)) })).filter((h) => h.k && !h.k.startsWith("_") && !usadas.has(h.i));
  // Los datos de identificación van antes: "Fecha" también se parece a un criterio que pregunta por la fecha del envase
  for (const parte of [(x) => x.campo, (x) => !x.campo]) {
    const cerca = faltan().filter(parte).map((x) => [x, libres.filter((h) => !usadas.has(h.i) && (x.campo ? DE_CAMPO[x.campo].test(h.k) : dentro(h.p, palabras(x.nombre)))).map((h) => h.i)]);
    for (const [x, c] of cerca) if (c.length === 1 && cerca.filter(([, d]) => d.includes(c[0])).length === 1) tomar(x, c[0], "parecido");
  }
  return l;
}

/**
 * @param hojas salida de leerArchivo
 * @param opciones { elegidas: { [columna de la ficha]: encabezado del archivo, o "" si no está }, guardadas: { [columna]: [encabezados de cargas anteriores] }, porElegir: true si las columnas se pueden elegir después }
 * Un archivo de SPSS o Stata trae los mismos datos en dos hojas: la que no se usa no se avisa.
 * @returns { registros, columnas: [{ columna, nombre, encabezado, por }], encabezados, faltan, hoja, otrasHojas, totales, sinIdentificador, sinCriterios }
 */
export function interpretar(ficha, hojas, opciones = {}) {
  const { hoja, usadas } = tablaDe(ficha, hojas);
  if (!hoja?.filas.length) throw new Error("El archivo está vacío");
  const encabezados = hoja.filas[0].map(limpio), lugares = columnasDe(ficha, encabezados, opciones), faltan = lugares.filter((l) => l.i < 0);
  // Sin criterios pero con datos de identificación, quien muestra la vista previa deja elegir las columnas
  const sinCriterios = !lugares.some((l) => !l.campo && l.i >= 0);
  if (sinCriterios && !opciones.elegidas && !(opciones.porElegir && lugares.some((l) => l.campo && l.i >= 0) && encabezados.some((h, i) => h && !h.startsWith("_") && !lugares.some((l) => l.i === i)))) throw new Error("Ninguna columna del archivo corresponde a los criterios de la ficha. Revisa que sea la exportación del mismo formulario");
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
  return { registros, columnas: lugares.map((l) => ({ columna: l.columna, nombre: l.nombre, encabezado: l.i < 0 ? "" : encabezados[l.i], por: l.por })), encabezados: encabezados.filter((h) => h && !h.startsWith("_")), faltan: faltan.map((l) => l.columna),
    hoja: hoja.nombre, otrasHojas: hojas.filter((h) => !usadas.includes(h)).map((h) => h.nombre).filter((n) => !/^(Etiquetas|Nombres) de las variables$/.test(n)), totales: hoja.totales ?? 0, sinIdentificador, sinCriterios };
}
