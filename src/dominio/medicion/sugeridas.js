// Qué variables podrían ser las de un indicador, por las palabras que comparten su nombre y la pregunta. Función pura. Solo ordena: elegir es de la persona.
import { clave } from "../util.js";
import { esFecha } from "./estandar.js";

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
