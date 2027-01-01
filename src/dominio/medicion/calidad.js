// Cuánto trae por revisar cada fuente, para saber a quién consultar primero. Describe lo que falta revisar, no califica a la persona.
import { completos } from "./evaluar.js";
import { contar, deMedicion, medicionesConDatos } from "./indicador.js";
import { porResolver } from "./ordenar.js";

/** [{ fuente, responsable, registros, conDudas: registros con algo por revisar, datos, sobre: { variable, registros } | null }], primero la que tiene una parte mayor. */
export function porFuente(e, rev) {
  return e.fuentes.map((fuente) => {
    const suyo = (r) => r.fuente.id === fuente.id, dudas = new Set(), deV = new Map();
    for (const l of rev.pendientes) if (l.fuente.id === fuente.id) for (const r of l.registros) { dudas.add(r.id); const x = deV.get(l.variable.id) ?? { variable: l.variable, ids: new Set() }; x.ids.add(r.id); deV.set(l.variable.id, x); }
    for (const r of [...rev.repetidos.flatMap((x) => x.registros), ...rev.contradicciones.map((x) => x.registro), ...(rev.sueltos ?? []).flatMap((x) => x.registros)]) if (suyo(r)) dudas.add(r.id);
    const mas = [...deV.values()].sort((a, b) => b.ids.size - a.ids.size)[0];
    return { fuente, responsable: (e.pedidos ?? []).find((p) => p.fuente === fuente.id)?.responsable ?? "", registros: fuente.filas.length, conDudas: dudas.size, datos: porResolver(rev, fuente), sobre: mas ? { variable: mas.variable, registros: mas.ids.size } : null };
  }).filter((x) => x.datos).sort((a, b) => b.conDudas / b.registros - a.conDudas / a.registros || b.datos - a.datos);
}
/** La misma revisión, solo con lo que toca a una fuente. */
export function soloDe(rev, id) {
  const tiene = (l) => l.some((r) => r.fuente.id === id);
  return { ...rev, pendientes: rev.pendientes.filter((l) => l.fuente.id === id), repetidos: rev.repetidos.filter((x) => tiene(x.registros)), contradicciones: rev.contradicciones.filter((x) => x.registro.fuente.id === id), sueltos: (rev.sueltos ?? []).filter((x) => tiene(x.registros)) };
}

/** Cada cifra como está ahora, para compararla después de revisar. [{ id, medicion, cifra, minimo, maximo }] */
export const cifrasDe = (e, orden) => medicionesConDatos(e).flatMap((m) => completos(e).map((i) => { const c = contar(e, deMedicion(orden, m.id), i); return { id: i.id, medicion: m.id, cifra: c.cifra, minimo: c.minimo ?? null, maximo: c.maximo ?? null }; }));
/** Las que ya no son iguales, aunque solo haya cambiado entre qué valores pueden quedar. [{ antes, ahora }] */
export const queCambiaron = (antes, ahora) => ahora.map((y) => ({ antes: antes.find((x) => x.id === y.id && x.medicion === y.medicion), ahora: y })).filter(({ antes: x, ahora: y }) => x && ["cifra", "minimo", "maximo"].some((k) => Math.abs((x[k] ?? NaN) - (y[k] ?? NaN)) > 1e-9 || (x[k] === null) !== (y[k] === null)));
