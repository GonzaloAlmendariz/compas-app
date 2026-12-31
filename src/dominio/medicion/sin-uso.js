// Da uso a varias variables a la vez: un indicador por variable, o un cruce. Funciones puras.
import { clave, limpio } from "../util.js";
import { condicionNueva, indicadorNuevo } from "./editar.js";
import { nombreVariable, usos } from "./estandar.js";

const SI = /^(si|yes)$/, SEPARA = /(region|provincia|distrito|comunidad|localidad|centro poblado|zona|sede|(^|[^a-z])(sexo|genero|area)([^a-z]|$))/;
/** Variables que ningún indicador, cruce ni condición usa, y que se pueden contar. */
export function sinUso(e) { const u = usos(e); return e.variables.filter((v) => ["opciones", "multiple", "entero", "calculada"].includes(v.clase) && !v.cruce && !u.get(v.id).length); }

/** Lo que se propone para cada una. indicador siempre parte sin marcar: qué se mide lo decide la persona. */
export const propuestaDe = (v) => ({ id: v.id, indicador: false, cruce: v.clase === "opciones" && SEPARA.test(clave(nombreVariable(v))), vals: v.opciones ? v.opciones.filter((o) => SI.test(clave(o.rotulo))).map((o) => o.valor) : null });
/** Por qué no se puede crear todavía. Texto vacío si se puede. */
export function faltaEnUso(e, usan) { const x = usan.find((y) => y.indicador && y.vals && !y.vals.length); return x ? `Falta elegir qué respuestas cuentan en "${nombreVariable(e.variables.find((v) => v.id === x.id))}"` : usan.some((y) => y.indicador || y.cruce) ? "" : "Falta marcar una variable"; }

const minuscula = (t) => t.replace(/^\p{Lu}(?=\p{Ll})/u, (l) => l.toLowerCase());
/** "¿Cuántas personas viven en el hogar?" es "personas que viven en el hogar". Otra pregunta queda entre comillas. */
export function cantidadDe(t) { const m = /^¿\s*cu[aá]nt[oa]s\s+(\p{L}+)\s+(.+)\?$/iu.exec(limpio(t)); return m ? `${m[1].toLowerCase()} ${/^(?:a|de|del|al|en|por|que|con)\s/i.test(m[2]) ? "" : "que "}${m[2]}` : /[¿?]/.test(t) ? `"${limpio(t)}"` : minuscula(limpio(t)); }
const o = (l) => l.map((x) => `"${x}"`).join(", ").replace(/, ("[^"]*")$/, " o $1");
const enBlanco = (i) => !limpio(i.nombre) && !i.cond.length && !i.base.length && !i.num && !i.den;
/** @param usan [{ id, indicador, cruce, vals }] @returns { variables, indicadores }. Un indicador todavía en blanco se retira. */
export function conUso(e, usan) {
  const de = new Map(usan.map((x) => [x.id, x])), V = limpio(e.varios).replace(/^./, (x) => x.toUpperCase()) || "Registros", variables = e.variables.map((v) => (de.get(v.id)?.cruce ? { ...v, cruce: true } : v)), indicadores = e.indicadores.filter((i) => !enBlanco(i));
  for (const v of e.variables) {
    const x = de.get(v.id); if (!x?.indicador) continue; const i = indicadorNuevo({ ...e, indicadores }), nombre = nombreVariable(v), cuentan = x.vals && o(v.opciones.filter((y) => x.vals.includes(y.valor)).map((y) => y.rotulo));
    indicadores.push(x.vals ? { ...i, nombre: /\?/.test(nombre) ? `${V} que responden ${cuentan} a "${nombre}"` : `${V} con ${cuentan} en ${minuscula(nombre)}`, cond: [{ ...condicionNueva(v), vals: x.vals }] } : { ...i, tipo: "promedio", nombre: `Promedio de ${cantidadDe(nombre)}`, num: v.id, cond: [] });
  }
  return { variables, indicadores: indicadores.length ? indicadores : e.indicadores };
}
