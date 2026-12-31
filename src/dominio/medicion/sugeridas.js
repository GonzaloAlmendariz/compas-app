// Qué variables podrían ser las de un indicador, por las palabras que comparten su nombre y la pregunta. Función pura. Solo ordena: elegir es de la persona.
import { clave } from "../util.js";
import { conectar } from "./editar.js";
import { porCondiciones, esFecha, esNumero } from "./estandar.js";

const VACIAS = new Set("para como cual cuales cuando cuanta cuantas cuanto cuantos donde desde este esta estos estas tiene tienen tener hace hacen usted ustedes porcentaje proporcion promedio numero total cantidad tasa razon indice nivel menos sobre entre cada otra otro que quien quienes ultimo ultimos ultima ultimas durante veces personas anos meses dias".split(" "));
const palabrasDe = (t, fuera) => [...new Set(clave(t).split(/[^a-z0-9ñ]+/))].filter((p) => p.length > 3 && !VACIAS.has(p) && !fuera.some((x) => misma(p, x)));
/** "tratan" y "trata", "riegan" y "riego", "capacitados" y "capacitación" son la misma palabra para esto. */
function misma(a, b) { let n = 0; while (n < a.length && a[n] === b[n]) n++; return n >= Math.max(4, Math.min(a.length, b.length) * 0.6); }

/** @returns ids de hasta tres variables, de la más parecida a la menos. Vacía si ninguna se distingue de las demás */
export function sugeridas(e, i, candidatas = e.variables) {
  const fuera = [clave(e.uno), clave(e.varios)].flatMap((x) => x.split(" ")).filter((x) => x.length > 3), busca = palabrasDe(`${i.nombre} ${i.definicion ? i.definicion.split(/(?:L[ií]nea base|Fuente|Meta): /)[0] : ""}`, fuera); if (!busca.length) return [];
  const vs = candidatas.filter((v) => v.clase !== "codigo" && !esFecha(v)).map((v) => ({ id: v.id, ps: palabrasDe([v.nombre, v.pregunta, ...(v.opciones ?? []).map((o) => o.rotulo)].join(" "), fuera) }));
  const peso = new Map(busca.map((p) => { const n = vs.filter((v) => v.ps.some((x) => misma(x, p))).length; return [p, n ? Math.log(1 + vs.length / n) : 0]; })), pide = Math.log(1 + Math.min(vs.length, 3)); // una palabra que está en casi todas las preguntas no distingue
  const l = vs.map((v, k) => ({ id: v.id, k, n: busca.reduce((s, p) => s + (v.ps.some((x) => misma(x, p)) ? peso.get(p) : 0), 0) })).filter((v) => v.n >= pide).sort((a, b) => b.n - a.n || a.k - b.k);
  return l.filter((v) => v.n >= l[0].n * 0.6).slice(0, 3).map((v) => v.id);
}

const SI = /^(si|yes)$/;
/** Las variables que caben en el lugar principal de un indicador según su tipo. */
export const caben = (e, i) => e.variables.filter((v) => v.clase !== "codigo" && !esFecha(v) && (porCondiciones(i) || esNumero(v)));
/** Indicadores con nombre a los que todavía no se unió ninguna variable. */
export const sinVariables = (e) => e.indicadores.filter((i) => i.nombre.trim() && i.tipo !== "conteo" && !i.cond.length && !i.base.length && !i.num && !i.den && caben(e, i).length);
/** Respuestas que parten marcadas: solo "Sí". Cuáles cuentan lo decide la persona. null si la variable no tiene respuestas. */
export const respuestasDe = (v) => (v?.opciones ? v.opciones.filter((o) => SI.test(clave(o.rotulo))).map((o) => o.valor) : null);
/** @returns [{ i, v, vals }] v: id de la más parecida, o "" si ninguna se parece */
export const unionesDe = (e) => sinVariables(e).map((i) => { const v = sugeridas(e, i, caben(e, i))[0] ?? ""; return { i: i.id, v, vals: respuestasDe(e.variables.find((x) => x.id === v)) }; });
/** Une cada indicador con su variable. Lo que queda por elegir, como un límite o un divisor, se completa en el mapa. */
export function conUniones(e, uniones) {
  const de = new Map(uniones.filter((u) => u.v).map((u) => [u.i, u]));
  return { indicadores: e.indicadores.map((i) => { const u = de.get(i.id); if (!u) return i; const r = conectar(e, i, u.v); if (!r.indicador) return i; return r.condicion && u.vals ? { ...r.indicador, cond: r.indicador.cond.map((c) => (c.id === r.condicion ? { ...c, vals: u.vals } : c)) } : r.indicador; }) };
}
