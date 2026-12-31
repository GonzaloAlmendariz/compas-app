// Cuánto tardaría en llenarse el formulario. Una estimación con supuestos a la vista, no una medida: la real sale de la hora de inicio y de fin de cada registro. Funciones puras.
import { conLugar, controlesDe, lugarDe } from "./control.js";
import { condicionesDe, nombreSeccion, seccionDe, variableDe } from "./estandar.js";
import { corresponde } from "./evaluar.js";
import { formaDe } from "./formas.js";
import { simulador } from "./simulacro.js";
import { ayudaDe, enTabla, LISTA_LARGA } from "./xlsform.js";

/** Supuestos: leer en voz alta y lo que toma contestar cada tipo, en segundos. */
export const RITMO = { palabrasPorMinuto: 130, opciones: 5, multiple: 9, entero: 6, fecha: 8, texto: 30, hora: 6, otro: 15, listaLarga: 8 };
const REGISTROS = 60, palabras = (t) => String(t ?? "").trim().split(/\s+/).filter(Boolean).length, leer = (...t) => (t.reduce((s, x) => s + palabras(x), 0) / RITMO.palabrasPorMinuto) * 60;

/** Segundos de una pregunta: leerla con su ayuda y sus respuestas, y contestarla. Una lista larga se busca, no se lee entera. enCuadro: las respuestas ya se leyeron. */
export function segundosDe(e, v, enCuadro = false) {
  const lista = v.opciones?.map((o) => o.rotulo) ?? [], larga = lista.length > LISTA_LARGA || formaDe(v) === "menu";
  return leer(v.pregunta, ayudaDe(e, v), ...(enCuadro || larga ? [] : lista)) + (larga ? RITMO.listaLarga : 0) + (v.clase === "entero" && v.fecha ? RITMO.fecha : RITMO[v.clase] ?? RITMO.otro);
}
const deControl = (c) => leer(c.pregunta, c.ayuda) + (c.clase === "nota" ? 0 : c.clase === "consentimiento" ? RITMO.opciones : RITMO[c.clase] ?? RITMO.otro);

/**
 * Llena registros simulados, porque las condiciones deciden cuántas preguntas toca contestar.
 * @returns { desde, hasta, tipico, partes: [{ id, nombre, segundos, preguntas }] } o null sin preguntas. En segundos. desde y hasta dejan fuera el décimo más breve y el más largo
 */
export function duracionDe(e, dentro) {
  const hacen = dentro.filter((v) => v.clase !== "calculada" && !v.resume && !(v.clase === "codigo" && v.auto)), control = controlesDe(e); if (!hacen.length && !control.length) return null;
  // Un dato de control se pide solo si se cumplen su condición y la de la sección en que queda
  const conSitio = new Set(conLugar(e).map((v) => v.id)), controles = control.map((c) => { const x = { ...c, seccion: variableDe(e, lugarDe(c, e.variables, conSitio).de)?.seccion }; return { x, segundos: deControl(c), siempre: !condicionesDe(e, x).length }; });
  const deControles = (r) => controles.reduce((s, c) => s + (c.siempre || corresponde(e, { codigo: "prueba", valores: r }, c.x) === true ? c.segundos : 0), 0), partes = new Map(), van = new Map(hacen.map((v) => { const s = seccionDe(e, v), id = s?.id ?? ""; if (!partes.has(id)) partes.set(id, { id, nombre: s ? nombreSeccion(s) : "Sin sección", preguntas: 0, l: [] }); partes.get(id).preguntas++; return [v, id]; }));
  const costo = new Map(hacen.map((v) => { const s = seccionDe(e, v), junto = s && enTabla(e, s), primera = junto && hacen.find((x) => x.seccion === v.seccion) === v; return [v, segundosDe(e, v, junto && !primera)]; })), simula = simulador(e, 7), totales = [];
  for (let k = 0; k < REGISTROS * 4 && totales.length < REGISTROS; k++) {
    const r = simula(); if (!r) continue; const de = new Map();
    for (const v of hacen) if (r[v.id] !== undefined) de.set(van.get(v), (de.get(van.get(v)) ?? 0) + costo.get(v));
    for (const g of e.repeticiones ?? []) { const v = hacen.find((x) => x.id === g.veces); if (v) for (const f of r[`rep:${g.id}`] ?? []) for (const p of g.preguntas) if (f[p.id] !== undefined) de.set(van.get(v), (de.get(van.get(v)) ?? 0) + segundosDe(e, p)); }
    for (const [id, p] of partes) p.l.push(de.get(id) ?? 0); totales.push(deControles(r) + [...de.values()].reduce((s, x) => s + x, 0));
  }
  if (!totales.length) return null;
  const en = (l, q) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))];
  return { desde: en(totales, 0.1), hasta: en(totales, 0.9), tipico: en(totales, 0.5), partes: [...partes.values()].map(({ l, ...p }) => ({ ...p, segundos: en(l, 0.5) })) };
}
const minutos = (s) => Math.max(1, Math.round(s / 60));
/** "4 a 9 minutos". */
export const duracionEnTexto = (d) => { const a = minutos(d.desde), b = minutos(d.hasta); return a === b ? (a === 1 ? "1 minuto" : `${a} minutos`) : `${a} a ${b} minutos`; };
export const enMinutos = (s) => (s < 58 ? `${Math.ceil(s / 5) * 5} s` : `${minutos(s)} min`);
