// Un texto puede citar otra respuesta, como "¿Qué edad tiene ${nombre}?". Kobo rechaza el formulario si la citada no está.
// Aquí se decide qué dice cada cita. Funciones puras.
import { limpio } from "../util.js";
import { controlesDe } from "./control.js";
import { enFormulario } from "./estandar.js";
import { enUso } from "./repeticiones.js";

const CITA = /\$\{\s*([^{}]+?)\s*\}/g, DONDE = ["variables", "secciones", "control", "repeticiones", "reglas", "indicadores"];
/** Cambia cada cita de x, en todos sus textos, por lo que da f(nombre). Si no da nada, la cita queda igual. Lo que no cita no se copia. */
export function enCitas(x, f) {
  if (typeof x === "string") return x.includes("${") ? x.replace(CITA, (t, id) => f(id) ?? t) : x;
  if (!x || typeof x !== "object") return x;
  const l = Object.entries(x).map(([k, y]) => [k, enCitas(y, f)]); if (l.every(([k, y]) => y === x[k])) return x;
  return Array.isArray(x) ? l.map(([, y]) => y) : Object.fromEntries(l);
}
/** El estudio con las citas de sus textos cambiadas. */
export const conCitas = (e, f) => { const y = DONDE.filter((k) => e[k]).map((k) => [k, enCitas(e[k], f)]).filter(([k, x]) => x !== e[k]); return y.length ? { ...e, ...Object.fromEntries(y) } : e; };
const citadas = (x) => { const s = new Set(); enCitas(x, (id) => { s.add(id); }); return [...s]; };
/** Un "${" que no llega a ser una cita, como en "Pagó ${ 20", se separa: Kobo lo tomaría por una cita mal escrita y rechazaría el archivo. */
export const sinCitasRotas = (t) => (typeof t === "string" && t.includes("${") ? t.replace(/\$\{(?!\s*[^{}]+\})/g, "$ {") : t);
/** "[Nombre]": lo que se lee donde no puede ir la respuesta. Una cita dentro de otro nombre queda en puntos. */
export const entreCorchetes = (t) => `[${limpio(t.replace(CITA, "…"))}]`;
export const nombreCitado = (e, id) => { const x = [...e.variables, ...(e.repeticiones ?? []).flatMap((r) => r.preguntas), ...controlesDe(e)].find((v) => v.id === id); return entreCorchetes((x && (limpio(x.nombre) || limpio(x.pregunta))) || id); };
/** Citas de los textos del formulario a algo que no entra en él: [{ texto, cita }]. */
export function citasSinLugar(e) {
  const dentro = enFormulario(e), repite = enUso(e), van = [...dentro, ...repite.flatMap((r) => r.preguntas), ...controlesDe(e)], estan = new Set([...van, ...e.indicadores].map((x) => x.id));
  const secciones = (e.secciones ?? []).filter((s) => dentro.some((v) => v.seccion === s.id));
  return [...van, ...secciones].flatMap((x) => citadas([x.pregunta ?? x.nombre, x.ayuda, x.opciones?.map((o) => o.rotulo)]).filter((id) => !estan.has(id)).map((id) => ({ texto: entreCorchetes(x.pregunta || x.nombre || x.id).slice(1, -1), cita: nombreCitado(e, id) })));
}
