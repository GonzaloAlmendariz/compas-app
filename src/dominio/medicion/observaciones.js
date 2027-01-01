// Lo que conviene corregir en las preguntas antes de salir a campo: se repite, pregunta dos cosas, o sus rangos dejan a alguien sin respuesta.
// Son avisos con motivo, no errores: el formulario se descarga igual. También se miran las que todavía no se usan. Funciones puras.
import { clave, limpio } from "../util.js";
import { conOpciones, esFecha, nombreVariable } from "./estandar.js";
import { limitesDe } from "./propuestas.js";
import { repeticionesDe } from "./repeticiones.js";

const N = String.raw`(\d+(?:[.,]\d+)*(?: \d{3})*)`, RANGOS = [
  [new RegExp(`^(?:de|desde|entre)? ?${N} ?(?:a|al|y|hasta|-) ?${N}$`), (a, b) => [a, b]],
  [new RegExp(`^(?:menos de|menor de|menor a|menores de|<) ?${N}$`), (a) => [-Infinity, a, false, true]], [new RegExp(`^(?:hasta|maximo|<=) ?${N}$|^${N} o menos$`), (a, b) => [-Infinity, a ?? b]],
  [new RegExp(`^(?:mas de|mayor de|mayor a|mayores de|>) ?${N}$`), (a) => [a, Infinity, true]], [new RegExp(`^(?:desde|minimo|>=) ?${N}$|^${N} (?:o|a) mas$`), (a, b) => [a ?? b, Infinity]], [new RegExp(`^${N}$`), (a) => [a, a]]];
const UNIDADES = /\b(anos?|dias?|semanas?|mes(?:es)?|horas?|minutos?|soles|personas?|integrantes|hectareas?|has?|kg|kilos?|litros?|metros?|km|veces|vez|cumplidos)\b|s\/\.?|[%$]/g;
const aNumero = (t) => { const s = t.replace(/ /g, ""); return Number(/^\d{1,3}(,\d{3})+$/.test(s) ? s.replaceAll(",", "") : s.replace(",", ".")); };
/** "De 1 a 5" como { de, a, sinDe, sinA }. null si la opción no es un rango. */
export function rangoDe(rotulo) {
  const t = clave(rotulo).replace(/[–—]/g, "-").replace(UNIDADES, " ").replace(/[()]/g, " ").replace(/\s+/g, " ").trim();
  for (const [forma, f] of RANGOS) { const m = forma.exec(t); if (!m) continue; const [de, a, sinDe = false, sinA = false] = f(...m.slice(1).map((x) => (x === undefined ? undefined : aNumero(x)))); return Number.isNaN(de) || Number.isNaN(a) || de > a ? null : { de, a, sinDe, sinA, rotulo: limpio(rotulo) }; }
  return null;
}
/** Dos opciones seguidas que comparten un valor o dejan uno fuera. */
function entreRangos(v) {
  const l = v.opciones.filter((o) => !o.sinDato && !o.sola && !o.especifica).map((o) => rangoDe(o.rotulo)), hay = l.filter(Boolean); if (hay.length < 3 || hay.length < l.length - 1) return [];
  const s = hay.toSorted((x, y) => x.de - y.de || x.a - y.a), out = [], enteros = s.every((x) => [x.de, x.a].every((n) => !Number.isFinite(n) || Number.isInteger(n)));
  for (let k = 1; k < s.length; k++) {
    const x = s[k - 1], y = s[k], ambos = `"${x.rotulo}" y "${y.rotulo}"`;
    if (x.a > y.de || (x.a === y.de && !x.sinA && !y.sinDe)) out.push({ tipo: "rangos", texto: x.a === y.de ? `Quien tiene ${y.de} puede marcar ${ambos}` : `Las opciones ${ambos} comparten valores` });
    else if ((x.a === y.de && x.sinA && y.sinDe) || (enteros && y.de + (y.sinDe ? 1 : 0) - (x.a - (x.sinA ? 1 : 0)) > 1)) out.push({ tipo: "rangos", texto: `Entre ${ambos} quedan valores sin opción` });
  }
  return out;
}
const PERIODO = /\b(al|por|cada|este|esta|ultim[oa]s?|pasad[oa]s?|anterior(es)?|hoy|ayer|desde|durante|hace|campana|semanal|mensual|diari[oa]|anual|(19|20)\d\d)\b/, CUANTO = /^¿?(en )?cuanto (gasta|gana|gasto|gano|pago|paga|cuesta|costo|pesa|mide|produce|produjo|cosecha|cosecho|vende|vendio|demora|tarda|ingresa|tiempo|dinero)/;

/** @returns {[{ id, variable, tipo, texto }]} en el orden del formulario. id es estable: sirve para omitir una. */
export function observaciones(e) {
  const van = [...e.variables, ...repeticionesDe(e).flatMap((r) => r.preguntas)].filter((v) => !v.base && limpio(v.pregunta) && !v.resume && v.clase !== "calculada" && v.clase !== "codigo"), vistas = new Map();
  return van.flatMap((v) => {
    const t = clave(v.pregunta), todo = `${t} ${clave(v.ayuda)}`, l = [], sinSigno = t.replace(/[¿?.:]/g, "").trim(), otra = vistas.get(`${sinSigno}|${v.seccion ?? ""}`);
    if (otra) l.push({ tipo: "repetida", texto: `Dice lo mismo que "${nombreVariable(otra)}"` }); else vistas.set(`${sinSigno}|${v.seccion ?? ""}`, v);
    if ((t.match(/¿/g) ?? []).length > 1 || /\by\/o\b/.test(t)) l.push({ tipo: "doble", texto: "Pregunta dos cosas y recibe una sola respuesta" });
    if (conOpciones(v)) l.push(...entreRangos(v));
    else if (!esFecha(v)) {
      if (v.minimo === 0 && v.maximo === 9999 && !limitesDe(v)) l.push({ tipo: "limites", texto: "Admite de 0 a 9999. Con límites más cercanos se detecta un dato mal escrito" });
      if (CUANTO.test(t) && !limpio(v.unidad)) l.push({ tipo: "unidad", texto: "No dice en qué unidad se responde" });
      if (/\bcuantas veces\b/.test(t) && !PERIODO.test(todo.replace("cuantas veces", ""))) l.push({ tipo: "periodo", texto: "No dice en qué periodo se cuentan las veces" });
    }
    return l.map((x, k) => ({ id: `${v.id}:${x.tipo}:${k}`, variable: v.id, ...x }));
  });
}
