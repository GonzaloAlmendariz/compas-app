// Otras evaluaciones con ficha conservadas en este navegador: cada una con su ficha, sus registros y sus decisiones. La abierta se guarda con el resto del trabajo, en almacen.js.
import { FORMATO, revisarCopia } from "./almacen.js";
import { empacarRegistros } from "./paquete.js";

const PREFIJO = "compas.evaluacion.", deposito = (a) => a ?? globalThis.localStorage;
/** Lo que es de una evaluación y no del estudio. Lo que una no trae se vacía al abrirla. */
const VACIA = { ficha: null, borrador: null, registros: [], correcciones: [], decisiones: { repetidos: {}, homonimos: {} }, periodos: [], mejoras: [], columnas: {}, archivo: null, informeFicha: undefined, prueba: undefined, evaluacion: undefined };
export const deEvaluacion = (t) => Object.fromEntries(Object.keys(VACIA).map((k) => [k, t[k] ?? VACIA[k]]));

/** Del más reciente al más antiguo: { id, nombre, archivo, registros, fecha } */
export function listarEvaluaciones(almacen) {
  try {
    const a = deposito(almacen), l = Array.from({ length: a.length }, (_, i) => a.key(i)).filter((k) => k?.startsWith(PREFIJO));
    return l.flatMap((k) => { try { const { fecha, resumen } = JSON.parse(a.getItem(k)); return [{ id: k.slice(PREFIJO.length), fecha, ...resumen }]; } catch { return []; } }).sort((x, y) => (x.fecha < y.fecha ? 1 : -1));
  } catch { return []; }
}
/** Devuelve false si no cabe. Entonces no se debe reemplazar la evaluación abierta. */
export function conservarEvaluacion(trabajo, id, fecha, almacen) {
  const t = { ...deEvaluacion(trabajo), evaluacion: id };
  try { deposito(almacen).setItem(PREFIJO + id, JSON.stringify({ fecha, resumen: { nombre: t.ficha.nombre, archivo: t.archivo?.nombre ?? "", registros: t.registros.length }, trabajo: { formato: FORMATO, ...empacarRegistros(t) } })); return true; } catch { return false; }
}
export const traerEvaluacion = (id, almacen) => deEvaluacion(revisarCopia(JSON.parse(deposito(almacen).getItem(PREFIJO + id) ?? "null")?.trabajo));
export function quitarEvaluacion(id, almacen) { try { deposito(almacen).removeItem(PREFIJO + id); } catch { /* sin acceso */ } }
