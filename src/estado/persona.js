// Quién usa la app en este equipo. Es un nombre escrito, sin cuenta ni contraseña: no se comprueba. No va en el archivo del estudio.
import { useState, useSyncExternalStore } from "react";

const CLAVE = "compas.persona", oyentes = new Set(); let nombre = null;
export function persona() { if (nombre === null) try { nombre = localStorage.getItem(CLAVE) ?? ""; } catch { nombre = ""; } return nombre; }
export function ponerPersona(x) { nombre = x; try { if (x.trim()) localStorage.setItem(CLAVE, x); else localStorage.removeItem(CLAVE); } catch { /* sin acceso: vale en esta visita */ } oyentes.forEach((f) => f()); }
export const usePersona = () => useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, persona);

/**
 * Quién firma una decisión: el nombre escrito en el estudio o, si no hay, el de este equipo. Al cambiar el campo vale lo escrito, también vacío.
 * @returns [nombre, cambiar]
 */
export function useRevisor(e, cambiarEstudio) {
  const propio = usePersona(), [tocado, tocar] = useState(false);
  return [e.revisor || (tocado ? "" : propio), (revisor) => { tocar(true); cambiarEstudio({ revisor }); }];
}
