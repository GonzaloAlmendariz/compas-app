// "Otro, ¿cuál?": una opción que pide escribir de qué se trata. Funciones puras.
//
// La opción lleva especifica: true, y campo: el nombre de su columna si no es el de siempre. Hay una por pregunta.
// En el formulario es una pregunta de texto que se abre con esa opción. En los datos, el texto va junto a la respuesta: "Otro: cisterna".
// Lo que alguien escribió puede ser una opción de la lista dicha de otra forma, así que queda por revisar con una propuesta. Decidirlo una vez vale para toda la fuente.
import { clave, idDesde, limpio } from "../util.js";
import { avisoDe } from "./avisos.js";

export const laQuePide = (v) => v?.opciones?.find((o) => o.especifica);
/** Nombre en Kobo de la pregunta de texto. */
export function campoDe(e, v) {
  const suyo = laQuePide(v)?.campo, ids = [...e.variables, ...e.indicadores, ...(e.control ?? []), ...(e.repeticiones ?? []).flatMap((r) => [r, ...r.preguntas])].map((x) => x.id), campos = suyo ? e.variables.slice(0, e.variables.findIndex((x) => x.id === v.id)).map((x) => laQuePide(x)?.campo) : e.variables.map((x) => laQuePide(x)?.campo).filter(Boolean);
  return suyo && !campos.includes(suyo) && !ids.includes(suyo) ? suyo : idDesde(`${v.id} otro`, [...ids, ...campos.filter(Boolean)]); // dos preguntas de un archivo ajeno pueden traer el mismo
}
/** "Otro: ¿cuál?" */
export const preguntaDe = (e, o) => avisoDe(e, "especifica", { respuesta: limpio(o.rotulo) });

/** La misma pregunta en cada idioma del formulario, para reconocer su columna. */
const preguntasDe = (e, o) => { const a = e.avisos?.especifica ?? {}; return [preguntaDe(e, o), ...Object.keys({ ...a.idiomas, ...o.idiomas }).map((l) => (a.idiomas?.[l]?.texto?.texto || preguntaDe(e, { rotulo: "[respuesta]" })).replaceAll("[respuesta]", limpio(o.idiomas?.[l]?.rotulo?.texto || o.rotulo)))].map(clave); };

/** La respuesta y lo que especifica, si las trae juntas: { antes: "Otro", texto: "cisterna" }. @param lee función que dice si "antes" incluye la opción que pide especificar */
export function partes(v, crudo, lee) {
  const o = laQuePide(v), t = String(crudo ?? ""); if (!o) return null;
  for (let i = t.indexOf(":"); i > 0; i = t.indexOf(":", i + 1)) { const antes = limpio(t.slice(0, i)); if (lee(v, antes)) return { antes, texto: t.slice(i + 1).replace(/^ /, "") }; }
  return null;
}
export const juntas = (antes, texto) => (limpio(texto) ? `${limpio(antes)}: ${texto}` : limpio(antes));

/**
 * Columnas del archivo con lo que especifica cada respuesta: Map(variable → índice). Por su nombre en Kobo o, si trae textos, por su pregunta después de la columna de la respuesta.
 * @param columnas { [variable]: índice } ya elegidas. Sin ellas, cualquier columna con ese texto
 */
export function columnasQueEspecifican(e, cabecera, columnas = null) {
  const k = cabecera.map((c) => clave(limpio(c).split("/").at(-1)).replace(/ \(columna [a-z]+\)$/, "")), out = new Map(), puestas = new Set(), preguntas = Object.values(columnas ?? {}).filter((j) => Number.isInteger(j)); // con textos, "Otro: ¿cuál?" se repite: la de cada pregunta está antes de la siguiente
  for (const v of e.variables.filter(laQuePide)) {
    const desde = columnas ? columnas[v.id] : -1; if (desde === undefined || desde === null || desde === "") continue;
    const nombre = clave(campoDe(e, v)), textos = preguntasDe(e, laQuePide(v)), i = k.findIndex((x) => x === nombre), j = i >= 0 ? i : k.findIndex((x, n) => n > desde && !puestas.has(n) && textos.includes(x) && !preguntas.some((q) => q > desde && q < n)); if (j >= 0) { out.set(v.id, j); puestas.add(j); }
  }
  return out;
}
