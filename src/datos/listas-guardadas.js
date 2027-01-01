// Las listas de respuestas que la persona guarda para usarlas en cualquier estudio de este equipo. No van en el archivo del estudio.
import { listaPropia } from "../dominio/medicion/banco-de-listas.js";

const CLAVE = "compas.listas";
export function leerListas(almacen) {
  try { const l = JSON.parse((almacen ?? globalThis.localStorage).getItem(CLAVE) ?? "[]"); return Array.isArray(l) ? l.filter((x) => typeof x?.nombre === "string" && Array.isArray(x.rotulos)).map((x) => listaPropia(x.nombre, x.rotulos.map(String))).filter(Boolean) : []; } catch { return []; }
}
/** @returns si se pudo guardar */
export function guardarListas(l, almacen) { try { (almacen ?? globalThis.localStorage).setItem(CLAVE, JSON.stringify(l)); return true; } catch { return false; } }
