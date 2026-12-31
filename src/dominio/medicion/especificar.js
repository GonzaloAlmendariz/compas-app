// "Otro, ¿cuál?": una opción que pide escribir de qué se trata. Funciones puras.
//
// La opción lleva especifica: true, y campo: el nombre de su columna si no es el de siempre. Hay una por pregunta.
// En el formulario es una pregunta de texto que se abre con esa opción. En los datos, el texto va junto a la respuesta: "Otro: cisterna".
// Lo que alguien escribió puede ser una opción de la lista dicha de otra forma, así que queda por revisar con una propuesta. Decidirlo una vez vale para toda la fuente.
import { clave, idDesde, limpio } from "../util.js";
import { avisoDe } from "./avisos.js";

export const laQuePide = (v) => v?.opciones?.find((o) => o.especifica);
/** Nombre en Kobo de la pregunta de texto. */
export const campoDe = (e, v) => laQuePide(v)?.campo || idDesde(`${v.id} otro`, [...e.variables, ...e.indicadores, ...(e.control ?? []), ...(e.repeticiones ?? []).flatMap((r) => [r, ...r.preguntas])].map((x) => x.id));
/** "Otro: ¿cuál?" */
export const preguntaDe = (e, o) => avisoDe(e, "especifica", { respuesta: limpio(o.rotulo) });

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
  const k = cabecera.map((c) => clave(limpio(c).split("/").at(-1))), out = new Map();
  for (const v of e.variables.filter(laQuePide)) {
    const desde = columnas ? columnas[v.id] : -1; if (desde === undefined || desde === null || desde === "") continue;
    const nombre = clave(campoDe(e, v)), texto = clave(preguntaDe(e, laQuePide(v))), i = k.findIndex((x) => x === nombre), j = i >= 0 ? i : k.findIndex((x, n) => n > desde && x === texto); if (j >= 0) out.set(v.id, j);
  }
  return out;
}
