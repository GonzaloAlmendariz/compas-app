// Guardado en este navegador. Una sola clave con todo el trabajo y su número de formato.
const CLAVE = "compas.trabajo", ANTERIOR = "cotejo.trabajo"; // el trabajo guardado con el nombre anterior también se abre
export const FORMATO = 1;

export function abrirGuardado(almacen) {
  try {
    almacen ??= globalThis.localStorage; // en algunos marcos, solo leerlo ya da error
    const t = almacen.getItem(CLAVE) ?? almacen.getItem(ANTERIOR);
    return t ? revisarCopia(JSON.parse(t)) : null;
  } catch { return null; }
}

/** Avisa cuando otra pestaña guarda el mismo trabajo. */
export function alCambiarEnOtraPestana(f) {
  globalThis.addEventListener?.("storage", (e) => { if (e.key !== CLAVE || !e.newValue) return; try { f(revisarCopia(JSON.parse(e.newValue))); } catch { /* no es un trabajo de esta versión */ } });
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
  if (trabajo.estudio) revisarEstudio(trabajo.estudio); // una copia anterior no lo trae
  return trabajo;
}

/** Comprueba el expediente de un estudio de línea base. */
export function revisarEstudio(e) {
  const listas = ["variables", "padron", "fuentes"], objetos = ["indicador", "valores", "repetidos"];
  if (!e || typeof e !== "object" || listas.some((k) => !Array.isArray(e[k])) || objetos.some((k) => !e[k] || typeof e[k] !== "object")) throw new Error("El archivo no es un estudio de Compás o está incompleto");
  if (!e.variables.some((v) => v.uso === "identificacion") || !e.variables.some((v) => v.uso === "indicador" && v.id === e.indicador.variable && Array.isArray(v.opciones)) || !Array.isArray(e.indicador.cuentan)) throw new Error("El estudio no tiene su indicador completo");
  if (e.fuentes.some((f) => !Array.isArray(f.filas) || !f.columnas || !Array.isArray(f.sinOpciones))) throw new Error("El estudio tiene una fuente incompleta");
  return e;
}
