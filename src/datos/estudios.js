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
