// Periodos de una evaluación con ficha y cambio de cada persona entre ellos. Funciones puras.
//
// periodos = [{ id, nombre, desde }], por fecha. Cada uno termina el día anterior al siguiente. Sin periodos, todo es uno solo.
// Los dos periodos se calculan con la misma ficha, la vigente: así el cambio viene de las respuestas y no de los pesos.
import { resultadosPosibles } from "./resumen.js";
import { clave, limpio, redondear } from "./util.js";

export const TODOS = "todos", SIN_PERIODO = "sin";
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Periodo al que pertenece una fecha, o null si no tiene fecha o es anterior al primero. */
export const periodoDe = (periodos, fecha) => (fecha ? periodos.findLast((p) => p.desde <= fecha) : null) ?? null;
/** Un periodo por cada año con evaluaciones, sin contar fechas futuras. */
export const porAnio = (fechas, hoy) => [...new Set(fechas.filter((f) => f && f <= hoy).map((f) => f.slice(0, 4)))].sort().map((a) => ({ id: `p${a}`, nombre: a, desde: `${a}-01-01` }));
/** Errores de cada periodo por su posición: { [i]: texto }. */
export function erroresDePeriodos(periodos) {
  const out = {};
  periodos.forEach((p, i) => {
    const otros = periodos.filter((x) => x !== p);
    if (!limpio(p.nombre)) out[i] = "Falta el nombre";
    else if (!FECHA.test(p.desde ?? "")) out[i] = "Falta la fecha de inicio";
    else if (otros.some((x) => clave(x.nombre) === clave(p.nombre))) out[i] = "Hay otro periodo con ese nombre";
    else if (otros.some((x) => x.desde === p.desde)) out[i] = "Hay otro periodo con esa fecha de inicio";
  });
  return out;
}
export const enOrden = (periodos) => [...periodos].sort((a, b) => a.desde.localeCompare(b.desde));

/** El periodo que se muestra: el elegido o, si no hay uno elegido, el último con evaluaciones. null: no se separa por periodos. */
export function periodoVisto(elegido, periodos, evaluaciones) {
  if (!periodos.length || elegido === TODOS) return null;
  if (elegido === SIN_PERIODO || periodos.some((p) => p.id === elegido)) return elegido;
  return periodos.findLast((p) => evaluaciones.some((x) => x.periodo === p.id))?.id ?? null;
}
export const enPeriodo = (p, visto) => !visto || (visto === SIN_PERIODO ? !p.periodo : p.periodo === visto);

/** Liga cada evaluación con la anterior del mismo código y tipo. Sin código no se sabe de quién es. */
export function ligar(evaluaciones, periodos) {
  const turno = new Map(periodos.map((p, i) => [p.id, i])), por = new Map();
  for (const p of evaluaciones) { p.anterior = null; if (p.codigo && p.periodo) { const k = `${p.codigo}|${clave(p.tipo)}`; por.set(k, [...(por.get(k) ?? []), p]); } }
  for (const l of por.values()) l.sort((a, b) => turno.get(a.periodo) - turno.get(b.periodo)).forEach((p, i) => { p.anterior = l[i - 1] ?? null; });
}
/** Todas las evaluaciones de la misma persona y tipo, de la primera a la última. */
export const historialDe = (p, evaluaciones) => (p.codigo && p.periodo ? evaluaciones.filter((x) => x.periodo && x.codigo === p.codigo && clave(x.tipo) === clave(p.tipo)).sort((a, b) => a.fecha.localeCompare(b.fecha)) : []);

const respuestas = (p) => new Map(p.evaluacion.partes.flatMap((x) => x.secciones.flatMap((s) => s.criterios.map((c) => [c.criterio.id, c]))));
/**
 * Cambio entre dos evaluaciones de una persona.
 * @returns { puntaje, minimo, maximo, criterios: [{ criterio, antes, despues, puntos }] }. puntaje es null si alguna está incompleta, y entonces el rango dice entre qué valores queda.
 */
export function cambioDe(antes, despues) {
  const a = antes.evaluacion, b = despues.evaluacion, ra = respuestas(antes), hay = a.minimo !== null && b.minimo !== null;
  const criterios = [...respuestas(despues)].map(([id, x]) => [ra.get(id), x]).filter(([x, y]) => x && (x.estado !== y.estado || (y.estado === "ok" && clave(x.respuesta) !== clave(y.respuesta))))
    .map(([x, y]) => ({ criterio: y.criterio, antes: x, despues: y, puntos: x.estado === "ok" && y.estado === "ok" ? y.puntos - x.puntos : null }));
  return { puntaje: a.puntaje === null || b.puntaje === null ? null : redondear(b.puntaje - a.puntaje), minimo: hay ? redondear(b.minimo - a.maximo) : null, maximo: hay ? redondear(b.maximo - a.minimo) : null, criterios };
}

const mediana = (xs) => { if (!xs.length) return null; const o = [...xs].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : redondear((o[m - 1] + o[m]) / 2); };
/**
 * Cambio de un conjunto entre dos periodos, solo con quienes tienen evaluación en los dos.
 * @param antes evaluaciones del primer periodo @param despues las del segundo. Los mismos filtros en ambas
 * @returns null si nadie está en los dos
 */
export function cambioEntre(ficha, antes, despues, nombres) {
  const pares = despues.filter((p) => p.anterior && antes.includes(p.anterior)).map((p) => [p.anterior, p]);
  if (!pares.length) return null;
  const posibles = resultadosPosibles(ficha), dos = [0, 1].map((k) => posibles.map((r) => pares.filter((x) => x[k].resultado === r.id).length)), difs = pares.map(([a, b]) => cambioDe(a, b).puntaje).filter((x) => x !== null);
  const m = new Map();
  for (const [a, b] of pares) { const ra = respuestas(a); for (const [id, y] of respuestas(b)) { const x = ra.get(id); if (!y.criterio.peso || x?.estado !== "ok" || y.estado !== "ok") continue; const f = m.get(id) ?? { texto: y.criterio.texto, base: 0, antes: 0, despues: 0 }; f.base++; f.antes += x.puntos; f.despues += y.puntos; m.set(id, f); } }
  const criterios = [...m.values()].map((f) => ({ texto: f.texto, base: f.base, antes: redondear(f.antes / f.base), despues: redondear(f.despues / f.base), cambio: redondear((f.despues - f.antes) / f.base) })).filter((f) => Math.abs(f.cambio) >= 0.05).sort((x, y) => y.cambio - x.cambio || x.texto.localeCompare(y.texto, "es"));
  return {
    nombres, n: pares.length, soloAntes: antes.length - pares.length, soloDespues: despues.length - pares.length,
    resultados: posibles.map((r, i) => ({ id: r.id, nombre: r.nombre, antes: dos[0][i], despues: dos[1][i] })),
    pasos: posibles.map((a) => ({ nombre: a.nombre, a: posibles.map((b) => pares.filter(([x, y]) => x.resultado === a.id && y.resultado === b.id).length) })).filter((f) => f.a.some(Boolean)),
    puntaje: { base: difs.length, mediana: mediana(difs), suben: difs.filter((x) => x >= 0.05).length, bajan: difs.filter((x) => x <= -0.05).length }, criterios,
  };
}
