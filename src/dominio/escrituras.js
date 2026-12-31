// Respuestas escritas de otra forma: "Cumple" donde la ficha dice "Sí". Se decide una vez y vale para todas las iguales, también en la carga siguiente.
// decisiones.escrituras = { "respuesta|cumple": { texto: "Cumple", rotulo: "Sí", fecha } }   ámbito "respuesta" o "tipo"
import { criteriosDe } from "./ficha.js";
import { clave, limpio } from "./util.js";

export const claveDeEscritura = (ambito, crudo) => `${ambito}|${clave(crudo)}`;
const conOpciones = (ficha) => [{ ambito: "tipo", columna: ficha.campos.tipo, opciones: ficha.catalogos.tipo ?? [] }, ...criteriosDe(ficha).filter((c) => c.clase === "opciones").map((c) => ({ ambito: "respuesta", columna: c.columna, opciones: c.opciones }))].filter((x) => x.columna);
const reconocida = (opciones, k) => opciones.some((o) => clave(o.valor) === k || clave(o.rotulo) === k);

/** @returns función que da { valores, escritos: { [columna]: lo que dice el archivo } } de un registro. El registro no cambia. */
export function lectorDeEscrituras(ficha, escrituras = {}) {
  const l = Object.keys(escrituras).length ? conOpciones(ficha) : [];
  return (originales) => {
    const escritos = {}, valores = { ...originales };
    for (const { ambito, columna, opciones } of l) {
      const crudo = limpio(originales[columna]), k = clave(crudo), decidida = k && escrituras[`${ambito}|${k}`];
      if (!decidida || reconocida(opciones, k)) continue;
      const o = opciones.find((x) => clave(x.rotulo) === clave(decidida.rotulo)); // un criterio sin esa opción sigue por revisar
      if (o) { valores[columna] = o.valor; escritos[columna] = crudo; }
    }
    return Object.keys(escritos).length ? { valores, escritos } : { valores: originales, escritos };
  };
}

const LETRAS = { s: "si", n: "no", na: "no aplica", "n/a": "no aplica" };
/** La opción que parece decir lo mismo: igual sin signos, su inicial o la única con que empieza. "" si hay duda. */
function propuesta(crudo, rotulos) {
  const sin = (t) => clave(t).replace(/[^\p{L}\d]+/gu, " ").trim(), k = sin(crudo), a = LETRAS[clave(crudo).replace(/\.$/, "")] ?? k;
  const igual = rotulos.filter((r) => sin(r) === a); if (igual.length === 1) return igual[0];
  const nombra = rotulos.filter((r) => ` ${k} `.includes(` ${sin(r)} `)); return nombra.length === 1 && k.startsWith(`${sin(nombra[0])} `) ? nombra[0] : ""; // "Agrícola y pecuaria" nombra dos
}

/**
 * Las escrituras sin reconocer que se repiten, de la más frecuente a la menos.
 * @param abiertos problemas abiertos de procesar() @returns [{ id, ambito, texto, n, criterios, opciones: [{ rotulo, criterios }], propuesta, ids }]
 */
export function escriturasRepetidas(ficha, abiertos) {
  const m = new Map();
  for (const p of abiertos) {
    const ambito = p.tipo === "respuesta" ? "respuesta" : p.campo === "tipo" ? "tipo" : "", crudo = p.crudo;
    if (!ambito || p.estado !== "noReconocido" || !crudo || (ambito === "respuesta" && p.criterio.clase !== "opciones")) continue;
    const id = claveDeEscritura(ambito, crudo), x = m.get(id) ?? { id, ambito, texto: crudo, ids: [], de: new Map() };
    x.ids.push(p.id); x.de.set(p.columna, ambito === "tipo" ? ficha.catalogos.tipo : p.criterio.opciones); m.set(id, x);
  }
  return [...m.values()].filter((x) => x.ids.length > 1).map(({ de, ...x }) => {
    const o = new Map(); for (const l of de.values()) for (const y of l) { const k = clave(y.rotulo), z = o.get(k) ?? { rotulo: y.rotulo, criterios: 0 }; z.criterios++; o.set(k, z); }
    const opciones = [...o.values()];
    return { ...x, n: x.ids.length, criterios: de.size, opciones, propuesta: propuesta(x.texto, opciones.map((y) => y.rotulo)) };
  }).sort((a, b) => b.n - a.n || a.texto.localeCompare(b.texto, "es"));
}

/** Criterios que ninguna evaluación responde, casi siempre por una columna que el archivo no trae: [{ columna, texto, n, ids }]. */
export function criteriosSinRespuesta(productores, abiertos) {
  const con = new Set(productores.flatMap((p) => p.evaluacion.partes.flatMap((x) => x.secciones.flatMap((s) => s.criterios.filter((c) => c.estado !== "vacio").map((c) => c.criterio.columna))))), m = new Map();
  for (const p of abiertos) if (p.tipo === "respuesta" && p.estado === "vacio" && !con.has(p.columna)) { const x = m.get(p.columna) ?? { columna: p.columna, texto: p.criterio.texto, n: 0, ids: [] }; x.n++; x.ids.push(p.id); m.set(p.columna, x); }
  return [...m.values()].filter((x) => x.n > 1);
}

/** Las escrituras decididas que alguna evaluación usa, con cuántas respuestas. */
export function escriturasUsadas(ficha, lista, escrituras = {}) {
  const n = {};
  for (const p of lista) for (const [columna, crudo] of Object.entries(p.escritos ?? {})) { const id = claveDeEscritura(columna === ficha.campos.tipo ? "tipo" : "respuesta", crudo); n[id] = (n[id] ?? 0) + 1; }
  return Object.entries(escrituras).map(([id, x]) => ({ id, ...x, n: n[id] ?? 0 }));
}
