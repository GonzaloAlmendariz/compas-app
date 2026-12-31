// Da uso a varias variables a la vez: un indicador por variable, o un cruce. Funciones puras.
import { clave, limpio } from "../util.js";
import { columnaPara, condicionNueva, indicadorNuevo } from "./editar.js";
import { esFecha, bastaUna, nombreVariable, saltosDe, sinUsar, variableDe } from "./estandar.js";
import { nombreRepeticion, repeticionesDe, resumenesDe, usadasEn } from "./repeticiones.js";

const SI = /^(si|yes)$/, SEPARA = /(region|provincia|distrito|comunidad|localidad|centro poblado|zona|sede|(^|[^a-z])(sexo|genero|area)([^a-z]|$))/;
/** Variables que ningún indicador, cruce ni condición usa, y que se pueden contar. */
export function sinUso(e) { return sinUsar(e).filter((v) => !v.base && ["opciones", "multiple", "entero", "calculada"].includes(v.clase) && !esFecha(v)); }

/** Lo mismo con lo que se pregunta por cada integrante: [{ grupo, preguntas }]. Queda fuera lo que se abre con una condición u otra, porque su total no sale de un solo conteo. */
export const adentroSinUso = (e) => repeticionesDe(e).map((r) => ({ grupo: r, preguntas: r.preguntas.filter((p) => !usadasEn(r, resumenesDe(e, r.id)).includes(p) && !bastaUna(p)) })).filter((x) => x.preguntas.length);

/** Cuántas de ellas van en el formulario y cuántas no. */
export function contarSinUso(e) {
  const l = [...sinUso(e), ...adentroSinUso(e).flatMap((x) => x.preguntas)], si = l.filter((v) => v.conserva).length, no = l.length - si, van = (n) => (n === 1 ? "va" : "van");
  return !si ? `No ${l.length === 1 ? "entra" : "entran"} al formulario.` : !no ? `${si === 1 ? "Va" : "Van"} en el formulario y sus resultados se muestran por pregunta.` : `${si} ${van(si)} en el formulario y ${no} no.`;
}
/** Lo que se propone para cada una. indicador siempre parte sin marcar: qué se mide lo decide la persona. */
export const propuestaDe = (v) => ({ id: v.id, indicador: false, cruce: v.clase === "opciones" && SEPARA.test(clave(nombreVariable(v))), vals: v.opciones ? v.opciones.filter((o) => SI.test(clave(o.rotulo))).map((o) => o.valor) : null });
/** Por qué no se puede crear todavía. Texto vacío si se puede. */
export function faltaEnUso(e, usan) { const x = usan.find((y) => y.indicador && y.vals && !y.vals.length); return x ? `Falta elegir qué respuestas cuentan en "${nombreVariable((e.variables.find((v) => v.id === x.id) ?? repeticionesDe(e).flatMap((r) => r.preguntas).find((p) => p.id === x.id)))}"` : usan.some((y) => y.indicador || y.cruce) ? "" : "Falta marcar una variable"; }

const minuscula = (t) => t.replace(/^\p{Lu}(?=\p{Ll})/u, (l) => l.toLowerCase());
/** "¿Cuántas personas viven en el hogar?" es "personas que viven en el hogar". Otra pregunta queda entre comillas. */
export function cantidadDe(t) { const m = /^¿\s*cu[aá]nt[oa]s\s+(\p{L}+)\s+(.+)\?$/iu.exec(limpio(t)); return m ? `${m[1].toLowerCase()} ${/^(?:a|de|del|al|en|por|que|con)\s/i.test(m[2]) ? "" : "que "}${m[2]}` : /[¿?]/.test(t) ? `"${limpio(t)}"` : minuscula(limpio(t)); }
const o = (l) => l.map((x) => `"${x}"`).join(", ").replace(/, ("[^"]*")$/, " o $1");
/** "Visitantes con "Satisfecho" en satisfacción con la visita". */
export function conRespuestas(e, v, vals) { const V = limpio(e.varios).replace(/^./, (x) => x.toUpperCase()) || "Registros", nombre = nombreVariable(v), cuentan = o(v.opciones.filter((y) => vals.includes(y.valor)).map((y) => y.rotulo)); return /\?/.test(nombre) ? `${V} que responden ${cuentan} a "${nombre}"` : `${V} con ${cuentan} en ${minuscula(nombre)}`; }
const enBlanco = (i) => !limpio(i.nombre) && !i.cond.length && !i.base.length && !i.num && !i.den;
/** @param usan [{ id, indicador, cruce, vals }] @returns { variables, indicadores }. Un indicador todavía en blanco se retira. */
export function conUso(e, usan) {
  const de = new Map(usan.map((x) => [x.id, x])), V = limpio(e.varios).replace(/^./, (x) => x.toUpperCase()) || "Registros", variables = e.variables.map((v) => (de.get(v.id)?.cruce ? { ...v, cruce: true } : v)), indicadores = e.indicadores.filter((i) => !enBlanco(i));
  for (const v of e.variables) {
    const x = de.get(v.id); if (!x?.indicador) continue; const i = indicadorNuevo({ ...e, indicadores }), nombre = nombreVariable(v);
    indicadores.push(x.vals ? { ...i, nombre: conRespuestas(e, v, x.vals), cond: [{ ...condicionNueva(v), vals: x.vals }] } : { ...i, tipo: "promedio", nombre: `Promedio de ${cantidadDe(nombre)}`, num: v.id, cond: [] });
  }
  // Por integrante: un resumen que cuenta o suma, entre quienes debían responder
  for (const r of repeticionesDe(e)) for (const p of r.preguntas) {
    const x = de.get(p.id); if (!x?.indicador) continue; const veces = variableDe(e, r.veces), G = (limpio(r.varios) || "elementos").replace(/^./, (y) => y.toUpperCase()), nombre = nombreVariable(p), junto = (cs) => cs.map(({ id: _, ...c }, k) => ({ ...c, id: `r${k + 1}` }));
    const resumen = (titulo, resume, maximo) => { const v = { id: columnaPara({ ...e, variables: [...variables, ...repeticionesDe(e), ...repeticionesDe(e).flatMap((y) => y.preguntas)], indicadores }, titulo), clase: "entero", nombre: titulo, pregunta: "", ayuda: "", minimo: 0, maximo, unidad: "", tramos: [0], ...(veces.seccion && { seccion: veces.seccion }), resume: { grupo: r.id, ...resume } }; variables.splice(variables.findLastIndex((y) => y.id === r.veces || y.resume?.grupo === r.id) + 1, 0, v); return v.id; };
    const den = saltosDe(p).length ? resumen(`${G} a quienes corresponde ${/\?/.test(nombre) ? `"${nombre}"` : minuscula(nombre)}`, { que: "cumplen", si: junto(saltosDe(p)) }, veces.maximo) : r.veces, cuentan = x.vals && o(p.opciones.filter((y) => x.vals.includes(y.valor)).map((y) => y.rotulo));
    const titulo = !x.vals ? `Suma de ${cantidadDe(nombre)}, por ${nombreRepeticion(r)}` : /\?/.test(nombre) ? `${G} que responden ${cuentan} a "${nombre}"` : `${G} con ${cuentan} en ${minuscula(nombre)}`;
    const num = x.vals ? resumen(titulo, { que: "cumplen", si: junto([...saltosDe(p), { ...condicionNueva(p), vals: x.vals }]) }, veces.maximo) : resumen(titulo, { que: "suma", de: p.id }, p.maximo * veces.maximo);
    indicadores.push({ ...indicadorNuevo({ ...e, variables, indicadores }), tipo: "razon", ...(x.vals && { pct: true }), nombre: x.vals ? titulo : `Promedio de ${cantidadDe(nombre)}, por ${nombreRepeticion(r)}`, cond: [], num, den });
  }
  return { variables, indicadores: indicadores.length ? indicadores : e.indicadores };
}
