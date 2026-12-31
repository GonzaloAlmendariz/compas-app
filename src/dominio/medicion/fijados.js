// Datos fijados de una medición: sus fuentes y decisiones no cambian hasta que alguien las vuelve a abrir, con su nombre y su motivo. Funciones puras.
//
// estudio.fijados = { [medición]: [{ accion: "fijar" | "abrir", fecha, autor, motivo?, registros?, pendientes? }] }, del primero al último
// Solo protege los datos. Un cambio en el indicador o en las respuestas todavía mueve la cifra, y se ve en Cifras informadas.
import { limpio } from "../util.js";
import { MEDICIONES, enLista, nombreMedicion } from "./estandar.js";
import { registrarCifras } from "./informadas.js";
import { porResolver, revision } from "./ordenar.js";

const pasosDe = (e, m) => e.fijados?.[m] ?? [];
/** El registro con que se fijó, o null si la medición está abierta. */
export const fijadaEn = (e, m) => { const u = pasosDe(e, m).at(-1); return u?.accion === "fijar" ? u : null; };
export const fijadas = (e) => MEDICIONES.filter((m) => fijadaEn(e, m.id));

const deMedicion = (x) => (x.fuente ?? x.registro?.fuente)?.medicion ?? x.medicion;
/** Lo que espera a una persona sin lo que quedó así al fijar los datos. */
export function abiertosDe(e, rev) {
  if (!rev || !fijadas(e).length) return rev;
  const abierta = (x) => !fijadaEn(e, deMedicion(x));
  return { ...rev, pendientes: rev.pendientes.filter(abierta), repetidos: rev.repetidos.filter(abierta), contradicciones: rev.contradicciones.filter(abierta), ...(rev.sueltos && { sueltos: rev.sueltos.filter((x) => x.registros.some((r) => !fijadaEn(e, r.fuente.medicion))) }) };
}

const falta = ({ autor }) => (!limpio(autor) ? "Falta la persona responsable" : "");
export const faltaParaFijar = falta;
export const faltaParaAbrir = (x) => falta(x) || (!limpio(x.motivo) ? "Falta el motivo" : "");
/** Fija los datos y registra sus cifras, para saber después si algo las movió. */
export function fijar(e, orden, m, { autor, fecha }) {
  const registros = orden.registros.filter((r) => r.fuente.medicion === m).length, rev = revision(e, orden), de = (l) => l.filter((x) => deMedicion(x) === m), pendientes = porResolver({ pendientes: de(rev.pendientes), repetidos: de(rev.repetidos), contradicciones: de(rev.contradicciones) });
  return { fijados: { ...e.fijados, [m]: [...pasosDe(e, m), { accion: "fijar", fecha, autor: limpio(autor), registros, pendientes }] }, ...registrarCifras(e, orden, { documento: `Datos fijados de ${nombreMedicion(m).toLowerCase()}`, autor, fecha, medicion: m }) };
}
export const abrir = (e, m, { autor, fecha, motivo }) => ({ fijados: { ...e.fijados, [m]: [...pasosDe(e, m), { accion: "abrir", fecha, autor: limpio(autor), motivo: limpio(motivo) }] } });

const igual = (a, b) => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const deValor = (k) => k.split("|")[1], deMantenido = (k) => { const r = k.split("|")[1]; return r.slice(0, r.lastIndexOf(":")); };
/** Mediciones fijadas cuyos datos cambiarían al pasar de un estudio al otro. Leer los datos de otra forma, como confirmar una equivalencia, no los cambia. */
export function tocadas(antes, despues) {
  const cerradas = fijadas(antes).filter((m) => fijadaEn(despues, m.id)).map((m) => m.id); if (!cerradas.length) return [];
  const out = new Set(), marcar = (m) => { if (String(m).startsWith("#")) cerradas.forEach((x) => out.add(x)); else if (cerradas.includes(m)) out.add(m); }; // una base relacionada da datos a todas las mediciones
  const ya = new Set((antes.bases ?? []).map((x) => x.id)), deBases = (x) => (x.bases ?? []).filter((y) => ya.has(y.id)).flatMap((y) => y.fuentes), a = new Map([...antes.fuentes, ...deBases(antes)].map((f) => [f.id, f])), b = new Map([...despues.fuentes, ...deBases(despues)].map((f) => [f.id, f]));
  if (antes.fuentes !== despues.fuentes || antes.bases !== despues.bases) for (const id of new Set([...a.keys(), ...b.keys()])) {
    const [x, y] = [a.get(id), b.get(id)];
    if (x === y || (x && y && x.medicion === y.medicion && igual(x.filas, y.filas) && igual(x.columnas, y.columnas) && igual(x.fijos, y.fijos))) continue;
    if (x) marcar(x.medicion); if (y) marcar(y.medicion);
  }
  const deFuente = (id) => (a.get(id) ?? b.get(id))?.medicion;
  for (const [campo, medicion] of [["valores", (k) => deFuente(deValor(k))], ["mantenidos", (k) => deFuente(deMantenido(k))], ["repetidos", (k) => k.split("|")[0]]]) {
    const [x, y] = [antes[campo] ?? {}, despues[campo] ?? {}]; if (x === y) continue;
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (x[k] !== y[k] && !igual(x[k], y[k])) marcar(medicion(k));
  }
  return MEDICIONES.filter((m) => out.has(m.id));
}
export const motivoFijada = (l) => `Los datos de ${enLista(l.map((m) => m.nombre.toLowerCase()))} están fijados. Para cambiarlos, ábrelos en Entregas`;

/** Junta la historia de dos copias. Si una continúa a la otra, vale la más larga. */
export function unirFijados(e, otra) {
  const out = { ...e.fijados };
  for (const { id: m } of MEDICIONES) { const [x, y] = [pasosDe(e, m), pasosDe(otra, m)]; if (y.length > x.length && x.every((p, i) => igual(p, y[i]))) out[m] = y; }
  return out;
}
/** Hoja del expediente. */
export function hojaDeFijados(e, T = (x) => x) {
  const l = MEDICIONES.flatMap((m) => pasosDe(e, m.id).map((p) => [m.nombre, p.accion === "fijar" ? "Datos fijados" : "Datos abiertos", p.fecha, p.autor, p.registros ?? "", p.pendientes ?? "", T(p.motivo ?? "")]));
  return l.length ? { nombre: "fijados", ajustar: true, anchos: [14, 16, 14, 24, 12, 14, 50], filas: [["Medición", "Acción", "Fecha", "Persona", "Registros", "Por revisar", "Motivo"], ...l] } : null;
}
export const historiaDe = pasosDe;
