// Cómo cuenta "No sabe" en el estudio. Funciones puras.
//
// estudio.noSabe: "sinDato" si no suma ni resta, o "respuesta" si es una respuesta que no cumple. Sin elegir vale "respuesta".
// La marca sigue en cada opción (sinDato: true), que es lo que leen el cálculo, el formulario y la base. El ajuste marca las que ya están y las que lleguen después.
// Una pregunta puede contar distinto del estudio: se cambia en ella y ese cambio queda.
import { diceNoSabe, enCondiciones, nombreVariable, saltosDe } from "./estandar.js";
import { resumenesDe } from "./repeticiones.js";

export const COMO = { respuesta: "Es una respuesta que no cumple", sinDato: "Es un dato que falta" };
export const comoCuenta = (e) => e.noSabe ?? "respuesta";
const marcada = (v, o, si) => { const { sinDato: _, ...y } = o; return si ? { ...y, sinDato: true, ...(v.clase === "multiple" && { sola: true }) } : y; };
/** Si una condición pide esa opción: entonces es una respuesta que interesa y no puede faltar. grupo: la repetición, si es una pregunta de adentro. */
export const laPiden = (e, v, valor, grupo) => (grupo ? [...resumenesDe(e, grupo.id).flatMap((s) => s.resume.si ?? []), ...grupo.preguntas.flatMap(saltosDe)].some((c) => c.v === v.id && c.vals?.includes(valor)) : enCondiciones(e, v.id, valor));

/** Todas las opciones del estudio que dicen que no hay respuesta: [{ v, o, grupo, sinDato, pedida }]. */
export function opcionesNoSabe(e) {
  const de = (v, grupo) => (v.opciones ?? []).filter((o) => diceNoSabe(o.rotulo)).map((o) => ({ v, o, grupo, sinDato: Boolean(o.sinDato), pedida: laPiden(e, v, o.valor, grupo) }));
  return [...e.variables.flatMap((v) => de(v)), ...(e.repeticiones ?? []).flatMap((r) => r.preguntas.flatMap((p) => de(p, r)))];
}
const conOpciones = (e, f) => { const una = (grupo) => (v) => { if (!v.opciones) return v; let otra = false; const opciones = v.opciones.map((o) => { const y = f(v, o, grupo); if (y !== o) otra = true; return y; }); return otra ? { ...v, opciones } : v; };
  return { ...e, variables: e.variables.map(una()), ...(e.repeticiones && { repeticiones: e.repeticiones.map((r) => ({ ...r, preguntas: r.preguntas.map(una(r)) })) }) }; };

/** Cambia cómo cuenta en todo el estudio. Las que ya contaban distinto del ajuste anterior siguen como estaban, salvo con todas: true.
 * @returns { e, cambian: [nombre de la pregunta], pedidas: [nombre], distintas: [nombre] } */
export function contarNoSabe(e, como, todas = false) {
  const si = como === "sinDato", antes = comoCuenta(e) === "sinDato", l = opcionesNoSabe(e), pasa = (x) => x.sinDato !== si && (todas || x.sinDato === antes) && !(si && x.pedida);
  const van = l.filter(pasa), nombres = (y) => [...new Set(y.map((x) => nombreVariable(x.v)))];
  return { e: { ...conOpciones(e, (v, o) => (van.some((x) => x.v.id === v.id && x.o === o) ? marcada(v, o, si) : o)), noSabe: como }, cambian: nombres(van), pedidas: si ? nombres(l.filter((x) => !x.sinDato && x.pedida)) : [], distintas: nombres(l.filter((x) => x.sinDato !== si && !van.includes(x) && !x.pedida)) };
}
/** Aplica el ajuste a lo que llegó con un cambio: una opción nueva o que ahora dice "No sabe". Una opción con sinDato escrito, aunque sea false, ya lo decidió quien la trajo. */
export function alLlegar(antes, e) {
  if (comoCuenta(e) !== "sinDato" || (antes.variables === e.variables && antes.repeticiones === e.repeticiones)) return e;
  // La misma opción de antes: por su valor o, si cambió de nombre al escribirla, por su lugar
  const previas = [...antes.variables, ...(antes.repeticiones ?? []).flatMap((r) => r.preguntas)], ahora = [...e.variables, ...(e.repeticiones ?? []).flatMap((r) => r.preguntas)];
  const era = (v, o) => { const x = previas.find((y) => y.id === v.id) ?? (previas.length === ahora.length ? previas[ahora.indexOf(v)] : undefined); return x?.opciones?.find((y) => y.valor === o.valor) ?? (x?.opciones?.length === v.opciones.length ? x.opciones[v.opciones.indexOf(o)] : undefined); };
  return conOpciones(e, (v, o, grupo) => { const x = era(v, o), decia = Boolean(x) && diceNoSabe(x.rotulo), dice = diceNoSabe(o.rotulo); return dice === decia || (dice && (o.sinDato !== undefined || laPiden(e, v, o.valor, grupo))) || (!dice && !o.sinDato) ? o : marcada(v, o, dice); });
}

/** Cifras que cambian con otro ajuste: [{ i, medicion, antes, despues }]. @param cifras función que da { [indicador|medición]: texto } de un estudio */
export function cifrasQueCambian(e, otro, cifras) { const a = cifras(e), b = cifras(otro); return Object.keys(a).filter((k) => a[k].texto !== b[k]?.texto).map((k) => ({ ...a[k], despues: b[k]?.texto ?? "Sin dato" })); }
