// Lo que un tablero guardado necesita del resto del estudio: seguir los cambios de nombre y comprobar su forma al abrir un archivo. Funciones puras.
export const COLUMNAS = [1, 2, 3, 4];

/** Nombre que cambia en una pregunta, en los tableros que la usan. */
export const renombrarEnTableros = (tableros, antes, id) => tableros?.map((t) => ({ ...t, secciones: t.secciones.map((s) => ({ ...s, cuadros: s.cuadros.map((b) => ({ ...b, ...(b.clase === "pregunta" && b.de === antes && { de: id }), ...(b.por === antes && { por: id }), ...(b.serie === antes && { serie: id }), ...(b.solo?.id === antes && { solo: { ...b.solo, id } }), ...(b.cuenta === `sin:${antes}` && { cuenta: `sin:${id}` }) })) })) }));
export const renombrarRespuesta = (tableros, v, antes, valor) => tableros?.map((t) => ({ ...t, secciones: t.secciones.map((s) => ({ ...s, cuadros: s.cuadros.map((b) => (b.de === v && b.vals ? { ...b, vals: b.vals.map((x) => (x === antes ? valor : x)) } : b)) })) }));
/** Si unos tableros leídos de un archivo tienen la forma que la app espera. */
export const tablerosValidos = (l) => Array.isArray(l) && l.every((t) => t?.id && Array.isArray(t.secciones) && t.secciones.every((s) => s?.id && COLUMNAS.includes(s.columnas) && Array.isArray(s.cuadros) && s.cuadros.every((b) => b?.id && ["indicador", "pregunta", "registros", "texto"].includes(b.clase) && (b.vals === undefined || Array.isArray(b.vals)) && (!b.solo || typeof b.solo.id === "string"))));
