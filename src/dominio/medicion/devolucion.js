// Devolución a quien entregó la información: qué llegó, qué quedó sin dato, cómo se registraron sus respuestas y sus cifras frente al total.
// Cada cifra se compara con el total de su misma medición. Funciones puras.
import { clave, limpio, redondear } from "../util.js";
import { conIndicador, enunciado, identificacion, MEDICIONES, nombreMedicion, nombreVariable, preguntasDe, trae } from "./estandar.js";
import { valorDe } from "./evaluar.js";
import { cifraDeFuentes } from "./indicador.js";
import { POCOS } from "./informe-panorama.js";
import { aporteDe } from "./informe.js";
import { pedidosDe } from "./pedidos.js";
import { diaEnTexto } from "./tabulados.js";
import { retirador } from "./personales.js";

export const DEVOLUCION = "devolucion", EN_TABLA = 12;
/** Fuentes de cada responsable. Una fuente sin responsable va sola, con su nombre. [{ nombre, fuentes }] */
export function entregasDe(e, quitar = (x) => x) {
  const grupos = new Map(), orden = MEDICIONES.map((m) => m.id);
  for (const f of [...e.fuentes].sort((a, b) => orden.indexOf(a.medicion) - orden.indexOf(b.medicion))) {
    const quien = limpio(pedidosDe(e).find((p) => p.fuente === f.id)?.responsable), nombre = quien || quitar(f.nombre), k = `${quien ? "r" : "f"}|${clave(nombre)}`;
    if (!grupos.has(k)) grupos.set(k, { nombre, fuentes: [] }); grupos.get(k).fuentes.push(f);
  }
  return [...grupos.values()];
}
export const hayResponsables = (e) => pedidosDe(e).some((p) => limpio(p.responsable) && e.fuentes.some((f) => f.id === p.fuente));

/** Lo que recibió cada pregunta de unas fuentes: registros a los que corresponde y cuántos siguen sin un dato del estándar. Primero las que más pierden. */
function porCompletar(e, orden, ids) {
  const l = orden.registros.filter((r) => ids.has(r.fuente.id) && !r.apartado);
  return preguntasDe(e).map((v) => { const x = l.filter((r) => trae(r.fuente, v.id)).map((r) => valorDe(e, r, v.id).estado).filter((s) => s !== "no"); return { pregunta: enunciado(e, v) || nombreVariable(v), falta: x.filter((s) => s !== "dato").length, de: x.length }; })
    .filter((x) => x.falta).sort((a, b) => b.falta / b.de - a.falta / a.de);
}
/** Respuestas que llegaron escritas de otra forma y el valor con que se registraron. Una diferencia de mayúsculas o tildes no cuenta. */
function equivalencias(e, orden, ids, quitar) {
  const m = new Map(), vs = preguntasDe(e).filter((v) => v.clase !== "multiple" && v !== identificacion(e));
  for (const r of orden.registros) if (ids.has(r.fuente.id)) for (const v of vs) {
    const llego = limpio(r.crudo?.[v.id]), x = r.valores[v.id]; if (!llego || x === null || x === undefined) continue;
    const queda = v.opciones ? v.opciones.find((o) => o.valor === x)?.rotulo : v.fecha ? diaEnTexto(x) : String(x); if (!queda || [queda, String(x)].some((y) => clave(y) === clave(llego))) continue;
    const k = JSON.stringify([v.id, clave(llego), x]); if (!m.has(k)) m.set(k, { pregunta: nombreVariable(v), llego: quitar(llego), queda, registros: 0 }); m.get(k).registros++;
  }
  return [...m.values()].sort((a, b) => b.registros - a.registros);
}

const signo = (x) => { const r = redondear(x, 1); return `${r > 0 ? "+" : r < 0 ? "\u2212" : ""}${Math.abs(r).toFixed(1)}`; };
/** Cifras de unas fuentes en cada medición en la que entregaron, junto al total de esa medición. Con datos pendientes, también entre qué valores quedaría cada una. */
function cifras(e, orden, M, ids) {
  const l = M.indicadores.flatMap((m) => { const w = conIndicador(e, m.id); return m.mediciones.map((t) => ({ m, t, v: cifraDeFuentes(w, orden, t.id, ids) })).filter((x) => x.v.cifra !== null); }), abierta = l.some((x) => x.v.pendientes);
  const rango = ({ m, v }) => (!v.pendientes ? "Completa" : `${v.minimo === null || v.maximo === null ? "Sin acotar" : `${m.pc(v.minimo)} a ${m.pc(v.maximo)}`}\n${v.pendientes} ${v.pendientes === 1 ? M.uno : M.varios}`);
  return { titulo: "Cifras frente al total del estudio", anchos: abierta ? [29, 13, 16, 19, 13, 10] : [34, 14, 19, 19, 14], filas: [["Indicador", "Medición", "Esta entrega", ...(abierta ? ["Con los datos que faltan"] : []), "Total", "Diferencia"], ...l.map((x) => { const { m, t, v } = x; return [`${m.indicador}${m.clase === "promedio" && m.unidad ? `\n${m.unidad}` : ""}`, t.nombre, `${m.pc(v.cifra)}${v.conDato < POCOS ? " *" : ""}\n${m.base(v)}`, ...(abierta ? [rango(x)] : []), `${m.pc(t.cifra)}\n${m.base(t)}`, signo(v.cifra - t.cifra)]; })],
    nota: `La diferencia es la cifra de esta entrega menos la del total de la misma medición.${l.some((x) => x.v.conDato < POCOS) ? ` Con un asterisco, cifras con menos de ${POCOS} casos con dato.` : ""}` };
}
/** Una hoja por responsable. null si solo hay una entrega. M: objeto de informe() @returns { cruce, tipo, fichas: [{ nombre, tablas: [{ titulo, anchos, filas, nota }] }], resumen, ... } */
export function devolucion(e, orden, M) {
  const quitar = retirador(e, orden, new Map()), grupos = entregasDe(e, quitar); if (grupos.length < 2) return null;
  const cruce = hayResponsables(e) ? "Responsable" : "Fuente", CAB = ["Medición", "Registros", "En el estándar", "Por revisar", "Sin dato", "Repetidos"], corta = (l, que) => (l.length > EN_TABLA ? `Van ${EN_TABLA} de ${l.length} ${que}.` : "");
  const fila = (f) => { const a = aporteDe(orden, f); return [quitar(f.nombre), nombreMedicion(f.medicion), a.registros, a.conDato, a.porRevisar, a.sinDato, a.repetidos].map(String); };
  const lista = grupos.map((g) => {
    const ids = new Set(g.fuentes.map((f) => f.id)), c = cifras(e, orden, M, ids), falta = porCompletar(e, orden, ids), eq = equivalencias(e, orden, ids, quitar);
    return { nombre: g.nombre, tablas: [
      { titulo: "Información entregada", anchos: [28, 14, 12, 12, 12, 10, 12], filas: [["Fuente", ...CAB], ...g.fuentes.map(fila)] },
      ...(c.filas.length > 1 ? [c] : []),
      ...(falta.length ? [{ titulo: "Preguntas con datos por completar", anchos: [60, 20, 20], filas: [["Pregunta", "Registros sin dato", "De un total de"], ...falta.slice(0, EN_TABLA).map((q) => [q.pregunta, String(q.falta), String(q.de)])], nota: corta(falta, "preguntas") }] : []),
      ...(eq.length ? [{ titulo: "Respuestas registradas con otro valor", anchos: [28, 30, 27, 15], filas: [["Pregunta", "Como llegó", "Se registró como", "Registros"], ...eq.slice(0, EN_TABLA).map((q) => [q.pregunta, q.llego, q.queda, String(q.registros)])], nota: corta(eq, "respuestas") }] : []),
    ] };
  });
  return { cruce, tipo: `Devolución de datos por ${cruce.toLowerCase()}`, fichas: lista, resumen: { titulo: "Información recibida", anchos: [19, 23, 13, 11, 12, 11, 11], filas: [[cruce, "Fuente", "Medición", "Registros", "Por revisar", "Sin dato", "Repetidos"], ...grupos.flatMap((g) => g.fuentes.map((f) => { const x = fila(f); return [g.nombre, ...x.slice(0, 3), ...x.slice(4)]; }))] }, estudio: M.estudio, autor: M.autor, ejemplo: M.ejemplo, aspecto: M.aspecto };
}
