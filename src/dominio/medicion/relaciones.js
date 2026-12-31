// Qué se muestra del mapa cuando se busca algo o se pide ver solo lo relacionado con lo elegido. Función pura.
import { clave } from "../util.js";
import { necesarias, nombreIndicador, nombreVariable, dependeDe, saltosDe, seccionDe, variablesDe } from "./estandar.js";

/** Un indicador trae sus variables y las que hacen falta para conocerlas. Una variable trae los indicadores que la usan y las variables con que se relaciona. */
function alrededor(e, variables, indicadores) {
  const v = new Set(variables), i = new Set(indicadores);
  for (const x of indicadores) for (const id of necesarias(e, e.indicadores.find((y) => y.id === x))) v.add(id);
  for (const id of variables) {
    for (const x of e.indicadores) if (variablesDe(x).includes(id)) i.add(x.id);
    for (const x of e.variables) {
      const de = [...dependeDe(e, x), ...saltosDe(x).map((c) => c.v), ...saltosDe(seccionDe(e, x)).map((c) => c.v)];
      if (x.id === id) de.forEach((y) => v.add(y)); else if (de.includes(id)) v.add(x.id);
    }
  }
  return { variables: v, indicadores: i };
}
/** @param sel { tipo: "v" | "i", id } o null @returns null si se muestra todo, o { variables: Set, indicadores: Set, encontrados } */
export function vistaDelMapa(e, texto, sel, soloRelacionado) {
  const k = clave(texto), propio = [sel?.tipo === "v" ? [sel.id] : [], sel?.tipo === "i" ? [sel.id] : []];
  if (k) {
    const vs = e.variables.filter((v) => clave(`${nombreVariable(v)} ${v.pregunta} ${v.id}`).includes(k)).map((v) => v.id), is = e.indicadores.filter((i) => clave(`${nombreIndicador(i)} ${i.id}`).includes(k)).map((i) => i.id), r = alrededor(e, vs, is);
    propio[0].forEach((x) => r.variables.add(x)); propio[1].forEach((x) => r.indicadores.add(x)); // lo que se está editando no desaparece
    return { ...r, encontrados: vs.length + is.length };
  }
  return soloRelacionado && sel ? { ...alrededor(e, ...propio), encontrados: 1 } : null;
}
