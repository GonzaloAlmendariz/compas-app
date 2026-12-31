// Guardado en este navegador. Una sola clave con todo el trabajo y su número de formato.
const CLAVE = "cotejo.trabajo";
export const FORMATO = 1;

export function abrirGuardado(almacen) {
  try {
    almacen ??= globalThis.localStorage; // en algunos marcos, solo leerlo ya da error
    const t = almacen.getItem(CLAVE);
    return t ? revisarCopia(JSON.parse(t)) : null;
  } catch { return null; }
}

/** Devuelve true solo si la escritura terminó. */
export function guardar(trabajo, almacen) {
  try { (almacen ?? globalThis.localStorage).setItem(CLAVE, JSON.stringify({ formato: FORMATO, ...trabajo })); return true; } catch { return false; }
}

/** Comprueba un trabajo guardado o una copia descargada. Aquí irían las conversiones entre formatos. */
export function revisarCopia(x) {
  if (!x || typeof x !== "object" || x.formato !== FORMATO) throw new Error("El archivo no es una copia de esta app o es de otra versión");
  if (!x.ficha || !Array.isArray(x.registros) || !Array.isArray(x.correcciones) || !x.decisiones) throw new Error("La copia está incompleta");
  const { formato, ...trabajo } = x;
  return trabajo;
}
