// Una hoja con una fila por respuesta: el código se repite, una columna trae la pregunta y otra lo que se respondió.
import { medicionDe } from "../dominio/medicion/estandar.js";
import { clave, limpio } from "../dominio/util.js";
import { dentro, nombraUna, palabras } from "./hojas.js";

export const LARGA = ", con una fila por registro";
const RESPUESTA = /^(respuestas?|valor(es)?|datos?|resultados?|contestacion|answer|value)([^a-z]|$)/;

/** Dice si un encabezado nombra la variable que identifica el registro. */
export function esDelCodigo(e) {
  const id = e.variables.find((v) => v.uso === "identificacion"), suyos = [id?.id, id?.nombre, id?.pregunta].filter(Boolean);
  return (x) => suyos.some((s) => clave(s) === clave(x) || dentro(palabras(x), palabras(s)));
}
/** Dónde están el encabezado, el código, la pregunta y la respuesta, o null si la hoja no tiene esa forma. */
export function formaLarga(e, filas) {
  const nombra = nombraUna(e), ancho = Math.max(0, ...filas.slice(0, 50).map((f) => f.length)); if (ancho < 3) return null;
  const esId = esDelCodigo(e);
  const halladas = Array.from({ length: ancho }, (_, j) => {
    const llenas = filas.map((f) => limpio(f[j])).filter(Boolean), si = llenas.filter(nombra), distintas = new Set(si.map(clave));
    return { j, n: distintas.size, sirve: distintas.size > 1 && si.length >= distintas.size * 1.5 && si.length >= (llenas.length - 1) * 0.5 };
  }).filter((x) => x.sirve).sort((a, b) => b.n - a.n);
  if (!halladas.length) return null;
  const pregunta = halladas[0].j, primera = filas.findIndex((f) => nombra(f[pregunta] ?? "")), cab = filas.findIndex((f) => limpio(f[pregunta]) && f.filter((x) => limpio(x)).length > 2);
  if (cab < 0 || cab >= primera) return null;
  const nombres = Array.from({ length: ancho }, (_, j) => limpio(filas[cab][j])), otras = nombres.map((_, j) => j).filter((j) => j !== pregunta);
  const respuesta = otras.find((j) => RESPUESTA.test(clave(nombres[j]))) ?? otras.find((j) => j === pregunta + 1); if (respuesta === undefined) return null;
  const codigo = otras.find((j) => j !== respuesta && esId(nombres[j])) ?? otras.find((j) => j < pregunta && j !== respuesta && new Set(filas.slice(cab + 1).map((f) => limpio(f[j])).filter(Boolean)).size > 1); if (codigo === undefined) return null;
  return { cab, codigo, pregunta, respuesta, nombres };
}

/** La misma información con una fila por registro. Dos respuestas distintas a una pregunta quedan juntas, separadas por punto y coma, y se ven en Revisión. */
export function desdeLarga(filas, { cab, codigo, pregunta, respuesta, nombres }) {
  const cuerpo = filas.slice(cab + 1).filter((f) => clave(f[pregunta]) !== clave(nombres[pregunta]) || clave(f[respuesta]) !== clave(nombres[respuesta])), // sin el encabezado repetido
     otras = nombres.map((_, j) => j).filter((j) => nombres[j] && ![codigo, pregunta, respuesta].includes(j));
  const mediciones = otras.filter((j) => { const l = cuerpo.map((f) => limpio(f[j])).filter(Boolean); return l.length && l.every(medicionDe); });
  const registros = new Map(), preguntas = new Map(); let ultimo = "", momentos = {};
  for (const f of cuerpo) {
    const p = limpio(f[pregunta]), propio = limpio(f[codigo]); if (!p) continue;
    if (propio && propio !== ultimo) { ultimo = propio; momentos = {}; }
    for (const j of mediciones) if (limpio(f[j])) momentos[j] = limpio(f[j]);
    const k = JSON.stringify([ultimo, ...mediciones.map((j) => momentos[j] ?? "")]);
    if (!registros.has(k)) registros.set(k, { codigo: propio ? f[codigo] : ultimo, fijas: Object.fromEntries(mediciones.map((j) => [j, [momentos[j] ?? ""]])), respuestas: {} });
    const r = registros.get(k), q = clave(p), poner = (l, x) => { if (limpio(x) && !l.some((y) => limpio(y) === limpio(x))) l.push(x); return l; };
    if (!preguntas.has(q)) preguntas.set(q, p);
    for (const j of otras) if (!mediciones.includes(j)) r.fijas[j] = poner(r.fijas[j] ?? [], f[j]);
    r.respuestas[q] = poner(r.respuestas[q] ?? [], f[respuesta]);
  }
  const una = (l = []) => (l.length > 1 ? l.map(limpio).join("; ") : l[0] ?? ""), l = [...registros.values()];
  // Una columna que cambia dentro del registro, como la hora de cada respuesta, no describe al registro
  const quedan = otras.filter((j) => l.every((r) => (r.fijas[j] ?? []).length < 2));
  return [[nombres[codigo] || "Código", ...quedan.map((j) => nombres[j]), ...preguntas.values()], ...l.map((r) => [r.codigo, ...quedan.map((j) => una(r.fijas[j])), ...[...preguntas.keys()].map((q) => una(r.respuestas[q]))])];
}

/** Añade delante la hoja con una fila por registro. La original sigue disponible. Las que no tienen esa forma pasan por "demas". */
export function conHojasLargas(e, hojas, demas = (l) => l) {
  const largas = [], otras = []; for (const h of hojas) { const x = formaLarga(e, h.filas); if (x) largas.push({ nombre: `${h.nombre}${LARGA}`, deHojas: h.deHojas ?? [h.nombre], filas: desdeLarga(h.filas, x) }, h); else otras.push(h); }
  return [...largas, ...(otras.length ? demas(otras) : [])];
}
