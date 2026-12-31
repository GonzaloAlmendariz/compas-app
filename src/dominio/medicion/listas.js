// Una lista que depende de otra respuesta: los distritos de la región elegida. Funciones puras.
//
// La pregunta lleva segun: id de otra pregunta anterior de una opción, y cada opción lleva de: el valor de esa otra con el que aparece. Sin "de", aparece siempre, como "Otro".
// El formulario muestra solo las opciones que tocan. En los datos, un distrito que no es de su región es una contradicción: no se sabe cuál de las dos respuestas vale.
import { clave, limpio } from "../util.js";

export const listaSegun = (e, v) => (v?.segun && v.opciones ? e.variables.find((x) => x.id === v.segun && x.clase === "opciones") ?? null : null);
/** Opciones que se muestran con lo respondido. Sin la otra respuesta, solo las que aparecen siempre. */
export const opcionesPara = (e, v, valores) => (listaSegun(e, v) ? v.opciones.filter((o) => !o.de || o.de === valores[v.segun]) : v.opciones);
/** Opciones que todavía no dicen a cuál corresponden. */
export const sinLugar = (v) => (v.segun ? v.opciones.filter((o) => !o.de && !o.especifica && !o.sola) : []);
/** Aplica un cambio a los valores de una pregunta en las listas que dependen de ella. Con null, la opción queda sin lugar. */
export const enListas = (variables, id, f) => variables.map((v) => (v.segun !== id ? v : { ...v, opciones: v.opciones.map(({ de, ...o }) => { const x = de && f(de); return x ? { ...o, de: x } : o; }) }));
export const sinLista = ({ segun: _, ...v }) => ({ ...v, opciones: v.opciones.map(({ de: __, ...o }) => o) });
/** Hace depender una lista de otra pregunta, o de ninguna. Conserva lo que ya estaba si es la misma. */
export const conLista = (v, segun) => (!segun ? sinLista(v) : v.segun === segun ? v : { ...sinLista(v), segun });

/** Con datos cargados, cada opción se propone con la respuesta que más la acompaña. Si dos empatan, queda por elegir. */
export function proponerLugares(v, registros) {
  const cuenta = new Map();
  for (const r of registros) { const x = r.valores[v.segun]; if (x) for (const o of String(r.valores[v.id] ?? "").split(" ")) { const m = cuenta.get(o) ?? new Map(); m.set(x, (m.get(x) ?? 0) + 1); cuenta.set(o, m); } }
  return { ...v, opciones: v.opciones.map((o) => { const [a, b] = [...(cuenta.get(o.valor) ?? [])].sort((x, y) => y[1] - x[1]); return o.de || o.especifica || o.sola || !a || a[1] === b?.[1] ? o : { ...o, de: a[0] }; }) };
}

/** Líneas "opción, tabulación o punto y coma, a cuál corresponde", como se copian de una hoja de cálculo: [{ rotulo, de: valor o null, falla: texto que no está en la otra lista }]. */
export function leerLista(texto, otra) {
  return texto.split(/\r?\n/).map((l) => { const [a, b = ""] = (l.includes("\t") ? l.split("\t") : otra ? l.split(";") : [l]).map(limpio), o = otra && b && otra.opciones.find((x) => clave(x.rotulo) === clave(b) || clave(x.valor) === clave(b)); return { rotulo: a, de: o ? o.valor : null, falla: otra && b && !o ? b : "" }; }).filter((x) => x.rotulo);
}
export const listaEnTexto = (e, v) => { const otra = listaSegun(e, v); return v.opciones.map((o) => (otra ? `${o.rotulo}; ${otra.opciones.find((x) => x.valor === o.de)?.rotulo ?? ""}`.replace(/; $/, "") : o.rotulo)).join("\n"); };
