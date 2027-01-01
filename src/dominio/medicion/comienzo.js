// Con qué empieza un estudio: cómo se llama, qué ocupa cada registro y la fecha que lo ubica. Las preguntas se escriben después, en Preguntas. Funciones puras.
import { CONTINUO, conIndicador, enFormulario, faltaEn } from "./estandar.js";
import { aSerie } from "./fechas.js";
import { calcular } from "./indicador.js";
import { ordenar } from "./ordenar.js";
import { tabular } from "./tabulados.js";
import { limpio } from "../util.js";

const deUna = (p) => (/ón$/i.test(p) ? p.replace(/ón$/i, "ones") : /z$/i.test(p) ? p.replace(/z$/i, "ces") : /[aeiouáéó]$/i.test(p) ? `${p}s` : /s$/i.test(p) ? p : `${p}es`);
/** Plural que se propone y se puede corregir. Lo que sigue a "de" no cambia: "visita de campo" pasa a "visitas de campo". */
export function plural(uno) { const l = limpio(uno).split(" "), k = l.findIndex((p) => /^(de|del|a|al|en|con|por|para|sin)$/i.test(p)); return limpio(uno) ? l.map((p, j) => (k < 0 || j < k ? deUna(p) : p)).join(" ") : ""; }

/** @param base un estudio recién creado, con su código. b: { estudio, uno, varios: null | texto }. hoy: "AAAA-MM-DD" */
export function estudioNuevo(base, b, hoy) {
  const anio = Number(hoy.slice(0, 4)), uno = limpio(b.uno), fecha = { id: "fecha", clase: "entero", fecha: true, nombre: "Fecha", pregunta: "Fecha", ayuda: "", minimo: aSerie(`${anio - 5}-01-01`), maximo: aSerie(`${anio + 1}-12-31`), hastaHoy: true, conserva: true, obligatoria: true };
  return { ...base, nombre: limpio(b.estudio) || base.nombre, uno: uno || "registro", varios: uno ? limpio(b.varios ?? "") || plural(uno) : "registros", fecha: "fecha", variables: [base.variables.find((v) => v.clase === "codigo"), fecha], indicadores: [] };
}

/** Los resultados con registros de prueba, con el mismo cálculo que tendrán los verdaderos: la cifra de cada indicador y cómo se reparten las respuestas de las demás preguntas. filas: [{ variable: valor }] */
export function resultadosDePrueba(e, filas, hoy) {
  const ids = enFormulario(e).filter((v) => v.clase !== "calculada").map((v) => v.id), iguales = Object.fromEntries(ids.map((id) => [id, "igual"]));
  const x = { ...e, variables: e.variables.map((v) => (v.clase === "codigo" ? { ...v, auto: true, cifras: 0, prefijo: "" } : v)), valores: {}, repetidos: {}, padron: [], fuentes: [{ id: "prueba", nombre: "Prueba", archivo: "", cargada: hoy, medicion: CONTINUO, preguntas: iguales, sinOpciones: {}, columnas: Object.fromEntries(ids.map((id) => [id, id])), filas: filas.map((f, k) => ({ ...Object.fromEntries(ids.map((id) => [id, f[id] ?? ""])), codigo: `prueba-${k + 1}` })) }] }, orden = ordenar(x), sueltas = new Set(e.variables.filter((v) => v.conserva).map((v) => v.id));
  return { indicadores: e.indicadores.filter((i) => !faltaEn(x, i)).map((i) => { const vista = conIndicador(x, i.id); return { vista, cuenta: calcular(vista, orden, CONTINUO) }; }), preguntas: tabular(conIndicador(x), orden, CONTINUO)?.preguntas.filter((q) => sueltas.has(q.id) && q.id !== e.fecha) ?? [] };
}
