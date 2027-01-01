// El recorrido de la prueba de llenado, sección por sección. Funciones puras: qué hay en cada parte, qué se ve con lo ya respondido y qué falta para seguir.
import { condicionesDe, sinPreguntar, enLista, nombreSeccion } from "./estandar.js";
import { sinContestar } from "./armar.js";
import { noSeAdmite } from "./avisos.js";
import { consentimientoDe, enSuLugar } from "./control.js";
import { corresponde } from "./evaluar.js";
import { enFrase, enTramo } from "./grafo-logica.js";
import { enOrden } from "./en-orden.js";
import { coherente, enRegla, vigentes } from "./reglas.js";
import { registroSimulado } from "./simulacro.js";
import { bloques } from "./xlsform.js";

const sePide = (v) => v.clase !== "calculada" && !v.resume && !sinPreguntar(v);

/** Reglas de coherencia que lo respondido no cumple y que se avisan en esta pregunta. En Kobo, la restricción va en la segunda de las dos. */
export const reglasRotas = (e, registro, v, orden) => vigentes(e).filter((x) => { const [a, b] = enRegla(x); return v.id === (orden.indexOf(a) > orden.indexOf(b) ? a : b) && coherente(e, registro, x) === false; });

/** Partes del formulario en su orden: { id, nombre, preguntas, todo }. En "todo" van también los datos de control, cada uno en su sitio: los del inicio y del final, con la primera y la última parte. */
export function tramosDe(e, dentro) {
  const { n } = enOrden(e, dentro), lugar = enSuLugar(e), junto = (al, v) => lugar(al, v?.id).map((c) => ({ ...c, seccion: v?.seccion }));
  const l = bloques(e, dentro.filter(sePide)).map((b) => ({ id: b.seccion?.id ?? `suelta:${b.variables[0].id}`, nombre: b.seccion ? nombreSeccion(b.seccion) : enTramo(b.variables.map((v) => n.get(v.id)).filter(Boolean)), preguntas: b.variables, todo: b.variables.flatMap((v) => [...junto("antes", v), v, ...junto("tras", v)]) }));
  if (l.length) { l[0].todo.unshift(...junto("inicio")); l.at(-1).todo.push(...junto("final")); }
  return l;
}

const respondida = (r, x) => r[x.id] !== undefined && r[x.id] !== "";
/** Cómo va cada parte con lo respondido. total y hechas cuentan preguntas. faltan: lo que no deja seguir, en su orden. ocultas: preguntas cerradas por su condición, con ella en palabras. */
export function avanceDe(e, tramos, registro, r) {
  const consiente = consentimientoDe(e), cerrado = consiente && r[consiente.id] !== "si", ve = (x) => !condicionesDe(e, x).length || corresponde(e, registro, x) === true, orden = e.variables.map((v) => v.id);
  return tramos.map((t, k) => {
    const visibles = !cerrado ? t.todo.filter(ve) : k ? [] : t.todo.slice(0, t.todo.findIndex((x) => x.id === consiente.id) + 1), sin = new Set(sinContestar(e, r, new Set(visibles.map((x) => x.id))).map((x) => x.id)), preguntas = visibles.filter((x) => t.preguntas.includes(x));
    const mal = preguntas.filter((v) => noSeAdmite(v, r[v.id]) || reglasRotas(e, registro, v, orden).length).map((v) => v.id);
    return { id: t.id, nombre: t.nombre, total: preguntas.length, hechas: preguntas.filter((x) => respondida(r, x)).length, seVe: visibles.length > 0, faltan: visibles.map((x) => x.id).filter((id) => sin.has(id) || mal.includes(id)), mal, ocultas: cerrado ? [] : t.preguntas.filter((v) => !ve(v)).map((v) => ({ v, motivo: motivoDe(e, v) })) };
  });
}
/** Por qué no se muestra: su condición y la de su sección. */
function motivoDe(e, v) { const s = e.secciones?.find((x) => x.id === v.seccion); return enLista([s && enFrase(e, s), enFrase(e, v)].filter(Boolean)); }

/** Respuestas de ejemplo para una sola parte: conserva las demás. null si en los intentos no sale ninguna que deje seguir. */
export function llenarTramo(e, dentro, r, k, semilla, aRegistro) {
  const tramos = tramosDe(e, dentro), t = tramos[k]; let mejor = null;
  for (let n = 0; n < 60; n++) {
    const x = registroSimulado(e, semilla + n * 131, null); if (!x) continue;
    const y = { ...r }; for (const v of t.preguntas) { delete y[v.id]; if (x[v.id] !== undefined) y[v.id] = x[v.id]; }
    // Una respuesta que abre otra pregunta de la misma parte puede dejarla sin valor: se toma el intento que menos deja
    const a = avanceDe(e, tramos, aRegistro(y), y)[k], de = new Set(t.preguntas.map((v) => v.id)), sobran = t.preguntas.filter((v) => respondida(y, v) && a.ocultas.some((o) => o.v === v)); for (const v of sobran) delete y[v.id];
    const peso = a.faltan.filter((id) => de.has(id)).length * 100 + a.total - a.hechas; if (!mejor || peso < mejor.peso) mejor = { y, peso };
    if (!peso) break;
  }
  return mejor && mejor.peso < 100 ? mejor.y : null;
}
