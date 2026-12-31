// Una respuesta o un lugar escritos de otra forma: "Sta. Rosa", "Carmen, El", "Distrito de Santa Rosa", "ierve", "baja". Se propone solo si se parece a una única opción.
import { clave } from "../util.js";

/** Dos textos que se distinguen en una letra: una de más, una cambiada o dos en otro orden. */
export function difierenEnUna(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
  return (x.length <= 1 && y.length <= 1) || (x.length === 2 && y.length === 2 && x[0] === y[1] && x[1] === y[0]);
}

const ABREVIADAS = { s: "san", sn: "san", sta: "santa", sto: "santo", vlla: "villa", pto: "puerto", pte: "puente", nva: "nueva", nvo: "nuevo", gral: "general", cap: "capitan", stgo: "santiago", ma: "maria", fco: "francisco" };
const SOBRAN = new Set(["el", "la", "los", "las", "lo", "le", "de", "del", "en", "al", "a", "distrito", "dist", "provincia", "prov", "region", "departamento", "dpto", "comunidad", "caserio", "centro", "poblado", "localidad", "barrio", "sector", "zona", "nivel"]);
const NIEGA = new Set(["no", "sin", "nunca", "ni", "ninguno", "ninguna", "tampoco"]);
const trozos = (t) => clave(t).split(/[^\p{L}\d]+/u).filter(Boolean);
/** Sin plural ni género: "bajas", "bajo" y "baja" quedan igual. Una palabra corta no cambia. */
const raizDe = (x) => (x.length < 4 || /\d/.test(x) ? x : x.replace(/s$/, "").replace(/[aeo]$/, ""));
const bolsa = (l) => l.filter((x) => !SOBRAN.has(x)).map(raizDe).sort().join(" "), junto = (t) => trozos(t).join(""), cifras = (t) => t.replace(/\D/g, ""), niega = (t) => trozos(t).filter((x) => NIEGA.has(x)).length;

/** "Zona A" y "Zona C" se distinguen en una letra, pero son otra cosa. */
const cambiaCorta = (a, b) => a.length > 1 && a.length === b.length && a.some((x, i) => x !== b[i] && Math.min(x.length, b[i].length) < 4);
export const esOtraCorta = (rotulo, crudo) => cambiaCorta(trozos(rotulo), trozos(crudo));
/** @returns { valor, motivo, duda: true si hay que mirarla con más cuidado } o null */
export function opcionParecida(v, crudo) {
  const t = trozos(crudo), largas = v.opciones.filter((o) => trozos(o.rotulo).length); if (!t.length || /\?/.test(crudo)) return null;
  const unica = (f, motivo, duda) => { const x = largas.filter((o) => cifras(junto(o.rotulo)) === cifras(junto(crudo)) && niega(o.rotulo) === niega(crudo) && f(o)); return x.length === 1 ? { valor: x[0].valor, motivo, ...(duda && { duda }) } : null; };
  if (t.length === 1 && /^(verdadero|true|afirmativo|yes)$/.test(t[0])) return unica((o) => clave(o.rotulo) === "si", `"${t[0]}" es otra forma de decir "Sí"`);
  if (t.length === 1 && /^(falso|false|negativo)$/.test(t[0])) { const x = largas.filter((o) => clave(o.rotulo) === "no"); return x.length === 1 ? { valor: x[0].valor, motivo: `"${t[0]}" es otra forma de decir "No"` } : null; }
  const enteras = t.map((x, i) => (i < t.length - 1 && ABREVIADAS[x]) || x), b = bolsa(enteras); if (!b.replaceAll(" ", "")) return null;
  return unica((o) => enteras.join(" ") === trozos(o.rotulo).join(" "), "Es una abreviatura de una sola opción")
    ?? unica((o) => bolsa(trozos(o.rotulo)) === b, "Tiene las mismas palabras que una sola opción")
    ?? (junto(crudo).length >= 5 ? unica((o) => difierenEnUna(junto(o.rotulo), enteras.join("")) && !cambiaCorta(trozos(o.rotulo), enteras), "Se distingue en una letra de una sola opción", true) : null);
}
/** Nombra más de una opción, como "Hierve y clora". */
export function nombraVarias(v, crudo) {
  const partes = clave(crudo).split(/\s+[yoe]\s+|[,/;+&]|\s-\s/).map((x) => x.trim()).filter(Boolean); if (partes.length < 2) return false;
  const cual = (p) => v.opciones.find((o) => raizDe(clave(o.rotulo)) === raizDe(p) || bolsa(trozos(o.rotulo)) === bolsa(trozos(p)))?.valor;
  return new Set(partes.map(cual).filter(Boolean)).size > 1;
}
