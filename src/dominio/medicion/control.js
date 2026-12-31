// Datos de control del formulario: identifican o verifican cada registro. Funciones puras.
//
// estudio.control = [{ id, clase, pregunta, ayuda, al: "inicio" | "final", obligatorio, opciones }]
// enArchivo: cómo se llama, él o una de sus opciones, en el XLSForm del que vino. Los datos ya recogidos traen ese nombre.
// Quedan en Kobo. No son variables: no entran en ninguna cuenta y no se cargan en la base.
// "consentimiento" abre el resto del formulario. Un registro que responde "No" no se carga.
import { clave, enIdiomas, idDesde, limpio } from "../util.js";

export const CONTROLES = {
  consentimiento: { nombre: "Consentimiento", detalle: "Con \"No\", el formulario termina", tipo: "select_one", pregunta: "¿Acepta participar en el estudio?" },
  fecha: { nombre: "Fecha", tipo: "date", pregunta: "Fecha de la visita" },
  ubicacion: { nombre: "Ubicación", detalle: "Punto de GPS", tipo: "geopoint", pregunta: "Ubicación" },
  foto: { nombre: "Foto", tipo: "image", pregunta: "" },
  texto: { nombre: "Texto", detalle: "Observaciones o nombre de quien registra", tipo: "text", pregunta: "" },
  nota: { nombre: "Nota", detalle: "Un texto que se lee, sin respuesta", tipo: "note", pregunta: "" },
};
export const controlesDe = (e, al) => (e.control ?? []).filter((c) => !al || c.al === al);
export const consentimientoDe = (e) => controlesDe(e, "inicio").find((c) => c.clase === "consentimiento") ?? null;
export function controlNuevo(e, clase) {
  const usados = [...controlesDe(e), ...e.variables, ...e.indicadores].map((x) => x.id);
  return { id: idDesde(clase, usados), clase, pregunta: CONTROLES[clase].pregunta, ayuda: "", al: clase === "foto" || clase === "ubicacion" ? "final" : "inicio", obligatorio: clase === "consentimiento", ...(clase === "consentimiento" && { opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] }) };
}
/** Mueve uno dentro de su lugar, o entre el inicio y el final. null si ya está en el borde. */
export function moverControl(e, id, paso) {
  const todos = ["inicio", "final"].flatMap((al) => controlesDe(e, al)), k = todos.findIndex((c) => c.id === id), c = todos[k], o = todos[k + paso];
  if (c.clase === "consentimiento" && paso > 0 && (!o || o.al !== c.al)) return null; // va antes de las preguntas
  if (!o || o.al !== c.al) { const al = paso > 0 ? "final" : "inicio"; return al === c.al ? null : todos.map((x) => (x === c ? { ...c, al } : x)); }
  return todos.with(k, o).with(k + paso, c);
}

/** Filas del XLSForm: { antes, despues, opciones }. Con consentimiento, lo que sigue va en un grupo que solo se abre con "Sí". */
export function filasDeControl(e, usados) {
  const nombre = new Map(), fila = (c) => [CONTROLES[c.clase].tipo === "select_one" ? `select_one ${nombre.get(c)}_op` : CONTROLES[c.clase].tipo, nombre.get(c), limpio(c.pregunta), limpio(c.ayuda), c.obligatorio && c.clase !== "nota" ? "yes" : "", "", "", "", ""];
  for (const c of controlesDe(e)) { const n = usados.includes(c.id) ? idDesde(c.id, usados) : c.id; usados.push(n); nombre.set(c, n); }
  const si = consentimientoDe(e), inicio = controlesDe(e, "inicio"), k = inicio.indexOf(si), grupo = si && idDesde("con consentimiento", usados);
  if (grupo) usados.push(grupo);
  return { antes: [...inicio.slice(0, si ? k + 1 : 0).map(fila), ...(si ? [["begin_group", grupo, "", "", "", `\${${nombre.get(si)}} = 'si'`, "", "", ""]] : []), ...inicio.slice(si ? k + 1 : 0).map(fila)],
    despues: controlesDe(e, "final").map(fila), cierre: si ? [["end_group", "", "", "", "", "", "", "", ""]] : [], opciones: controlesDe(e).flatMap((c) => (c.opciones ?? []).map((o) => [`${nombre.get(c)}_op`, o.valor, limpio(o.rotulo)])) };
}

const encabezado = (t) => clave(limpio(t).split("/").at(-1));
/** Columnas de un archivo que son datos de control, por su nombre o su pregunta: Map(índice → control). */
export const columnasDeControl = (e, cab) => new Map(cab.map((t, j) => [j, controlesDe(e).find((c) => limpio(t) && (encabezado(t) === clave(c.id) || (c.enArchivo && encabezado(t) === clave(c.enArchivo)) || enIdiomas(c, "pregunta").some((x) => clave(t) === clave(x))))]).filter(([, c]) => c));
/** Filas de datos en que la persona no aceptó participar: Set de índices, sin contar el encabezado. */
export function sinConsentimiento(e, filas) {
  const c = consentimientoDe(e), j = c && [...columnasDeControl(e, filas[0] ?? [])].find(([, x]) => x === c)?.[0], no = c?.opciones.find((o) => o.valor === "no");
  if (j === undefined || j === null) return new Set();
  const dice = new Set([no.valor, no.enArchivo, no.rotulo, ...Object.values(no.idiomas ?? {}).map((x) => x.rotulo?.texto)].filter(Boolean).map(clave));
  return new Set(filas.slice(1).flatMap((f, k) => (dice.has(clave(f[j])) ? [k] : [])));
}
export const erroresDeControl = (e) => controlesDe(e).filter((c) => !limpio(c.pregunta)).map((c) => `Falta el texto de "${CONTROLES[c.clase].nombre}", en datos de control`);
