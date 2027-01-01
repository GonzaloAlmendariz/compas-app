// Cómo se lleva una columna de una fuente a la pregunta del estudio cuando no llega igual: en otra unidad, repartida en varias columnas o con el código en dos partes.
//
// 1. El dato se guarda como llegó. El ajuste se aplica al leerlo, así que se ve el valor original, el ajuste y el resultado.
// 2. Una suma con una parte en blanco no se calcula: lo que falta no vale cero. Queda por revisar.
// 3. "1.500" escrito como texto puede ser mil quinientos o uno y medio. No se convierte ni se suma: queda por revisar.
// 4. Un ajuste vale para una pregunta de una fuente. Lo propone la app o lo elige una persona.
import { clave, limpio, numero, redondear } from "../util.js";
import { codigosSinDato, conMiles } from "./estandar.js";

export const AJUSTES = { factor: "Convertir la unidad", suma: "Sumar otras columnas", junta: "Unir con otras columnas", prefijo: "Distinguir de otra fuente" };
/** Los ajustes que admite una variable. */
export const ajustesDe = (v) => (v.clase === "codigo" ? ["junta", ...(v.cifras ? [] : ["prefijo"])] : v.clase === "entero" && !v.fecha ? ["factor", "suma"] : []);
const BLANCO = "(en blanco)", ENTRE = { suma: " + ", junta: " / " };
const DOS_LECTURAS = /^[-+]?[1-9]\d{0,2}[.,]\d{3}$/, sinDuda = (x) => (typeof x === "number" || !DOS_LECTURAS.test(limpio(x)) ? numero(x) : null);
/** Lo que llegó en varias columnas, en un solo texto que deja ver cada parte. "" si todas están en blanco. Un número del Excel con tres decimales lleva un cero más, para que su texto tenga una sola lectura. */
export const reunirPartes = (op, celdas) => { const l = celdas.map((x) => (op === "suma" && typeof x === "number" && DOS_LECTURAS.test(limpio(x)) ? `${limpio(x)}0` : limpio(x))); return l.some(Boolean) ? l.map((x) => x || BLANCO).join(ENTRE[op]) : ""; };

/** El valor que se lee, o undefined si con ese dato el ajuste no se puede hacer. */
export function ajustado(a, v, crudo) {
  if (!a || !limpio(crudo)) return crudo;
  if (a.op === "factor") { const n = sinDuda(crudo); return n === null ? (/\d/.test(limpio(crudo)) ? undefined : crudo) : codigosSinDato(v).includes(n) ? n : redondear(n * a.por, 6); }
  if (a.op === "prefijo") return `${a.texto}-${limpio(crudo)}`; // dos oficinas que numeran desde 1
  const l = limpio(crudo).split(ENTRE[a.op]); if (l.includes(BLANCO)) return undefined;
  if (a.op === "junta") return l.join("-");
  const n = l.map(sinDuda); return n.includes(null) ? undefined : redondear(n.reduce((x, y) => x + y, 0), 6);
}
/** "× 1,000, de t a kg", "suma de Hombres y Mujeres". columna: el encabezado de la principal. */
export function ajusteEnTexto(a, columna) {
  if (!a) return ""; if (a.op === "factor") return `× ${conMiles(a.por)}${a.de && a.a ? `, de ${a.de} a ${a.a}` : ""}`;
  if (a.op === "prefijo") return `"${a.texto}-" delante`;
  const l = [columna, ...a.con]; return `${a.op === "suma" ? "suma de" : "unión de"} ${l.slice(0, -1).join(", ")} y ${l.at(-1)}`;
}
export const faltaEnAjuste = (a) => (!a ? "" : a.op === "factor" ? (a.por > 0 && Number.isFinite(a.por) ? "" : "Falta por cuánto se multiplica") : a.op === "prefijo" ? (limpio(a.texto) ? "" : "Falta el texto que va delante") : a.con?.some((x) => x !== undefined && x !== "") ? "" : "Falta elegir la otra columna");

// Lo que vale cada unidad dentro de su familia. Un saco, un quintal, una arroba o un galón cambian según el lugar: se reconocen y el factor lo pone una persona
const FAMILIAS = [{ g: 1, kg: 1000, t: 1e6 }, { ml: 1, l: 1000, m3: 1e6 }, { m2: 1, ha: 1e4, km2: 1e6 }, { mm: 1, cm: 10, m: 1000, km: 1e6 }, { min: 1, h: 60, dias: 1440, semanas: 10080 }, { meses: 1, anos: 12 }];
const NOMBRES = { g: "g gr grs gramo gramos", kg: "kg kgs kilo kilos kilogramo kilogramos", t: "t tn tm ton tons tonelada toneladas", ml: "ml mililitro mililitros", l: "l lt lts litro litros", m3: "m3 m³ metros_cubicos", m2: "m2 m² metros_cuadrados", ha: "ha has hectarea hectareas", km2: "km2 km²", mm: "mm milimetro milimetros", cm: "cm cms centimetro centimetros", m: "m mt mts metro metros", km: "km kms kilometro kilometros", min: "min mins minuto minutos", h: "h hr hrs hora horas", dias: "dia dias", semanas: "semana semanas", meses: "mes meses", anos: "ano anos" };
const SUELTAS = "saco sacos quintal quintales qq arroba arrobas galon galones gal lata latas caja cajas jaba jabas balde baldes libra libras lb lbs docena docenas topo topos yugada yugadas soles dolares usd";
const DE = new Map([...Object.entries(NOMBRES).flatMap(([u, l]) => l.split(" ").map((x) => [x.replace("_", " "), u])), ...SUELTAS.split(" ").map((x) => [x, x])]);
const DE_TIEMPO = new Set(["dias", "semanas", "meses", "anos", "h", "min"]); // "Litros al día" y "Kilos por semana" no están en días ni en semanas
/** La unidad que dice un encabezado: "Producción (t)", "Cosecha en kg", "Kilos cosechados". Las de tiempo, solo entre paréntesis o tras "en": "Días de riego" cuenta días. { unidad, resto } o null */
export function unidadEn(titulo) {
  const t = limpio(titulo), k = clave(t).replace(/_/g, " "), dentro = /[([]\s*(?:en\s+)?([^()[\]]+?)\.?\s*[)\]]/.exec(k), tras = /\s(?:en|x|por)\s+([\p{L}\d²³]+(?: (?:cubicos|cuadrados))?)\.?$/u.exec(k), final = /[\s]([\p{L}\d²³]{1,3})\.?$/u.exec(k);
  for (const x of [dentro, tras, final]) { const u = x && DE.get(limpio(x[1])); if (u && !(DE_TIEMPO.has(u) && (x === final || (x === tras && !/^\sen\s/.test(x[0]))))) return { unidad: u, resto: limpio(k.replace(x[0], " ")) }; }
  const suelta = k.split(/[^\p{L}\d]+/u).map((x) => [x, DE.get(x)]).filter(([x, u]) => u && x.length > 3 && !DE_TIEMPO.has(u));
  return suelta.length === 1 ? { unidad: suelta[0][1], resto: limpio(k.replace(suelta[0][0], " ")) } : null;
}
/** Por cuánto se multiplica para pasar de una unidad a otra, o null si no se sabe. */
export function factorEntre(de, a) { const f = FAMILIAS.find((x) => x[de] && x[a]); return f ? redondear(f[de] / f[a], 9) : null; }
export const UNIDAD = { dias: "días", anos: "años", m2: "m²", m3: "m³", km2: "km²" };
export const unidadEnTexto = (u) => UNIDAD[u] ?? u;
