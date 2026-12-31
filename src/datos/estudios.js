// Otros estudios conservados en este navegador. El que está abierto se guarda con el resto del trabajo, en almacen.js.
import { revisarEstudio } from "./almacen.js";
import { empacar } from "./paquete.js";

const PREFIJO = "compas.estudio.";
const deposito = (a) => a ?? globalThis.localStorage;
const claves = (a) => Array.from({ length: a.length }, (_, i) => a.key(i)).filter((k) => k?.startsWith(PREFIJO));

/** Del más reciente al más antiguo. { id, nombre, fecha, fuentes } */
export function listarEstudios(almacen) {
  try {
    const a = deposito(almacen);
    return claves(a).flatMap((k) => { try { const x = JSON.parse(a.getItem(k)); return [{ id: k.slice(PREFIJO.length), nombre: x.estudio.nombre, fecha: x.fecha, fuentes: x.estudio.fuentes.length }]; } catch { return []; } }).sort((x, y) => (x.fecha < y.fecha ? 1 : -1));
  } catch { return []; }
}
/** Devuelve false si no cabe. Entonces no se debe reemplazar el estudio abierto. */
export function conservarEstudio(estudio, id, fecha, almacen) {
  try { deposito(almacen).setItem(PREFIJO + id, JSON.stringify({ fecha, estudio: empacar(estudio) })); return true; } catch { return false; }
}
export function traerEstudio(id, almacen) { return revisarEstudio(JSON.parse(deposito(almacen).getItem(PREFIJO + id) ?? "null")?.estudio); }
export function quitarEstudio(id, almacen) { try { deposito(almacen).removeItem(PREFIJO + id); } catch { /* sin acceso */ } }

const conFormato = (i) => Boolean(i?.aspecto?.color || i?.aspecto?.logo || i?.aspecto?.letra || i?.fuera?.length);
/**
 * Formatos de informe que ya se usaron: los de los estudios conservados, el del estudio abierto y el de la evaluación con ficha.
 * @param propio el informe que los va a usar: su formato no se ofrece @returns [{ nombre, aspecto, fuera }] . Los iguales salen una vez
 */
export function formatosUsados({ estudio, informeFicha }, propio, almacen) {
  const l = [...(estudio ? [[estudio.nombre, estudio.informe]] : []), ["Evaluación con ficha", informeFicha]];
  try { const a = deposito(almacen); for (const x of listarEstudios(a)) { const { estudio: y } = JSON.parse(a.getItem(PREFIJO + x.id)); l.push([y.nombre, y.informe]); } } catch { /* sin acceso */ }
  const de = (i) => ({ aspecto: { ...(i?.aspecto?.color && { color: i.aspecto.color }), ...(i?.aspecto?.logo && { logo: i.aspecto.logo }), ...(i?.aspecto?.letra && { letra: i.aspecto.letra }) }, fuera: i?.fuera ?? [] }), vistos = new Set([JSON.stringify(de(propio))]);
  return l.filter(([, i]) => conFormato(i)).map(([nombre, i]) => ({ nombre, ...de(i) })).filter(({ nombre: _, ...x }) => { const k = JSON.stringify(x); return !vistos.has(k) && vistos.add(k); });
}
