// Sintaxis para calcular otra vez los indicadores en SPSS o en R, desde las respuestas de la base y no desde la columna que ya trae el resultado. Funciones puras.
//
// Una condición sobre un dato que falta queda sin resolver, y sobre una pregunta que no correspondía no se cumple. SPSS y R usan esa misma lógica de tres valores:
// falso y perdido da falso, verdadero o perdido da verdadero. Por eso cada condición repite antes los saltos de su pregunta.
import { aportaRegistro, completos } from "./evaluar.js";
import { baseEstadistica } from "./base-estadistica.js";
import { calcular } from "./indicador.js";
import { ponderada } from "./pesos.js";
import { porCondiciones, condicionesDe, conIndicador, cuenta, sinRepetir, esConteo, esPct, MEDICIONES, necesarias, nombreIndicador, variableDe } from "./estandar.js";

const LENGUAS = {
  spss: { y: " AND ", o: " OR ", igual: "=", si: "1=1", no: "1=0", es: (v, l) => `ANY(${v}, ${l.join(", ")})`, entre: (a, b) => `${a} / ${b}`, hay: (v) => `NOT MISSING(${v})` },
  r: { y: " & ", o: " | ", igual: "==", si: "TRUE", no: "FALSE", es: (v, l) => `es(${v}, c(${l.join(", ")}))`, entre: (a, b) => `cociente(${a}, ${b})`, hay: (v) => `!is.na(${v})` },
};
const CUENTAS = ["div", "por", "mas", "menos"];
/** Si una variable y todo lo que usa se pueden escribir aquí. Una escala por puntos o el tiempo entre dos fechas no: su indicador se deja fuera y el archivo lo dice. */
function seEscribe(e, id) {
  if (typeof id === "number") return true;
  const v = variableDe(e, id), cond = (c) => (c.o ? c.o.every(cond) : seEscribe(e, c.v));
  return Boolean(v) && condicionesDe(e, v).every(cond) && (v.clase !== "calculada" || (esConteo(v) ? v.cuentan.every(cond) : CUENTAS.includes(v.op) && [v.a, v.b].every((x) => seEscribe(e, x))));
}
/** Escribe las condiciones y los valores de un estudio en una lengua. B: base de baseEstadistica() */
function traductor(e, B, L) {
  const col = (id, opcion) => B.variables.find((c) => c.de === id && c.opcion === opcion)?.nombre, junta = (l, s, vacia) => (l.length ? (l.length === 1 ? l[0] : l.map((x) => `(${x})`).join(s)) : vacia);
  const abre = (v) => !v ? [] : [...condicionesDe(e, v).map(cumple), ...(v.clase === "calculada" && !esConteo(v) ? [v.a, v.b].flatMap((id) => abre(variableDe(e, id))) : [])];
  function valor(id) {
    if (typeof id === "number") return String(id);
    const v = variableDe(e, id); if (v.clase !== "calculada") return col(id);
    if (esConteo(v)) return `(${v.cuentan.map((c) => `(${cumple(c)})`).join(" + ")})`;
    const a = valor(v.a), b = valor(v.b); return `(${v.op === "div" ? L.entre(a, b) : `${a} ${{ por: "*", mas: "+", menos: "-" }[v.op]} ${b}`})`;
  }
  function cumple(c) {
    if (c.o) return junta(c.o.map(cumple), L.o, L.no);
    const v = variableDe(e, c.v), prueba = v.clase === "multiple" ? junta(c.vals.map((x) => `${col(v.id, x)} ${L.igual} 1`), c.todas ? L.y : L.o, L.no)
      : v.opciones ? L.es(col(v.id), c.vals.map((x) => v.opciones.findIndex((o) => o.valor === x) + 1).filter(Boolean)) : `${valor(v.id)} ${c.op === "=" ? L.igual : c.op} ${c.n}`;
    return junta([...abre(v), prueba], L.y);
  }
  return { cumple, valor, abre: (id) => abre(variableDe(e, id)), todas: (l) => junta(l, L.y, L.si), alguna: (l) => junta(l, L.o, L.no) };
}
/**
 * @returns { base, medicion: nombre de su columna, omitidos: [nombre], indicadores: [{ id, nombre, cuenta, tipo, por, une, cuantas, columna, base, cond, num, den, mediciones: [{ k, nombre, cifra }] }] } con las expresiones escritas en esa lengua
 */
export function calculoEn(e, orden, lengua, opciones) {
  const base = baseEstadistica(e, orden, opciones), L = LENGUAS[lengua], T = traductor(e, base, L), vivos = orden.registros.filter((r) => !r.apartado), ms = MEDICIONES.filter((m) => vivos.some((r) => r.medicion === m.id)), fuentes = [...new Set(vivos.map((r) => r.fuente))];
  const pesada = ms.some((m) => ponderada(e, m.id)), todos = completos(e), van = todos.filter((i) => !sinRepetir(i) && !(pesada && i.mediana) && [...i.cond, ...i.base].every((c) => (c.o ?? [c]).every((x) => seEscribe(e, x.v))) && (porCondiciones(i) || [i.num, ...(i.tipo === "razon" ? [i.den] : [])].every((x) => seEscribe(e, x))));
  return { base, omitidos: todos.filter((i) => !van.includes(i)).map(nombreIndicador), medicion: "medicion", pesada, ejemplo: Boolean(e.ejemplo), estudio: e.nombre, indicadores: van.map((i) => {
    const pide = necesarias(e, i), columna = base.variables.find((c) => c.indicador === i.id).nombre, w = conIndicador(e, i.id);
    // Una fuente que no trae todas las preguntas no entra en el indicador. Si solo aporta en algunos casos, unidos con otra fuente, se toman los que la base marca
    const van = fuentes.map((f, k) => { const l = vivos.filter((r) => r.fuente === f), n = l.filter((r) => aportaRegistro(e, r, i, pide)).length; return { k: k + 1, n, todas: n === l.length }; }), enteras = van.filter((x) => x.todas).map((x) => x.k), partes = van.filter((x) => x.n && !x.todas).map((x) => x.k);
    const filtro = enteras.length === van.length ? [] : [T.alguna([...(enteras.length ? [L.es("fuente", enteras)] : []), ...(partes.length ? [T.todas([L.es("fuente", partes), L.hay(columna)])] : [])])], razon = i.tipo === "razon";
    const valores = porCondiciones(i) ? [] : [i.num, ...(razon ? [i.den] : [])];
    return { id: i.id, nombre: nombreIndicador(i), cuenta: `${cuenta(e, i)}.`, tipo: i.tipo, mediana: i.tipo === "promedio" && Boolean(i.mediana), por: esPct(i) ? 100 : 1, une: i.une, cuantas: i.cuantas, columna,
      base: T.todas([...filtro, ...i.base.map(T.cumple), ...valores.flatMap(T.abre)]), cond: porCondiciones(i) ? i.cond.map(T.cumple) : [], suma: !porCondiciones(i) || (i.cond.length && i.une === "minimo") ? "" : i.une === "alguna" ? T.alguna(i.cond.map(T.cumple)) : T.todas(i.cond.map(T.cumple)),
      num: valores[0] ? T.valor(valores[0]) : "", den: razon ? T.valor(valores[1]) : "", mediciones: ms.map((m, k) => ({ k: k + 1, nombre: m.nombre, cifra: calcular(w, orden, m.id).cifra })).filter((x) => x.cifra !== null) };
  }).filter((i) => i.mediciones.length) };
}
