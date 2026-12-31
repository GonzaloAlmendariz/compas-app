// Un nombre para el indicador y un enunciado para la pregunta, a partir de lo ya definido. Se ofrecen cuando el campo está vacío y no se ponen solos.
import { clave, limpio } from "../util.js";
import { conOpciones, enLista, esMediana, esPct, faltaEn, nombreVariable, respuesta, variableDe } from "./estandar.js";

const minuscula = (t) => (/^\p{Lu}(?!\p{Lu})/u.test(t) ? t[0].toLowerCase() + t.slice(1) : t), mayuscula = (t) => t.replace(/^\p{L}/u, (x) => x.toUpperCase());
const soloSi = (v, c) => conOpciones(v) && c.vals?.length === 1 && clave(v.opciones.find((o) => o.valor === c.vals[0])?.rotulo) === "si";
const VERBO = /^(no )?(se |le |les |ha |han )?(accede|almacena|alquila|aplica|asiste|asistio|conoce|consume|cocina|compra|cuenta con|cultiva|cumple|dispone|estudia|existe|forma parte|gasta|hierve|lava|lee|llega|participa|participo|paga|pertenece|posee|practica|produce|quema|recibe|recibio|recicla|registra|riega|sabe|tiene|trabaja|trabajo la|trata|usa|utiliza|vende|vive)\b/;

/** "Hogares: trata el agua", "Promedio de ingreso mensual". Vacío si falta algo o si saldría confuso. */
export function nombrePropuesto(e, i) {
  if (faltaEn(e, i)) return "";
  const nombre = (id) => nombreVariable(variableDe(e, id)), dice = (id) => minuscula(nombre(id));
  if (i.tipo === "promedio") return /\?/.test(nombre(i.num)) ? "" : `${esMediana(i) ? "Mediana" : "Promedio"} de ${dice(i.num)}`;
  if (i.tipo === "suma") return /\?/.test(nombre(i.num)) ? "" : `Total de ${dice(i.num)}`;
  if (i.tipo === "conteo" && !i.cond.length) return i.base.length ? "" : `Número de ${limpio(e.varios) || "registros"}`;
  if (i.tipo === "razon") return /\?/.test(nombre(i.num) + nombre(i.den)) ? "" : `${mayuscula(nombre(i.num))} ${esPct(i) ? "entre" : "por"} ${dice(i.den)}`;
  const quienes = mayuscula(limpio(e.varios) || "registros"), l = i.cond.filter((c) => c.v); if (l.some((c) => c.o || /\?/.test(nombre(c.v)))) return "";
  if (l.length && l.length < 4 && l.every((c) => soloSi(variableDe(e, c.v), c)) && ["todas", "alguna"].includes(i.une)) return `${quienes}: ${enLista(l.map((c) => dice(c.v)), i.une === "todas" ? "y" : "o")}`;
  return l.length === 1 ? `${quienes} con ${dice(l[0].v)}: ${respuesta(e, l[0])}` : "";
}
/** "Trata el agua", con respuestas "Sí" y "No", se puede preguntar tal cual. Con otras no se propone: la redacción de una pregunta no sale de su nombre. */
export function preguntaPropuesta(v) {
  const t = limpio(v.nombre); return v.clase === "opciones" && v.opciones.some((o) => clave(o.rotulo) === "si") && v.opciones.some((o) => clave(o.rotulo) === "no") && VERBO.test(clave(t)) && !/[?¿]/.test(t) ? `¿${mayuscula(t)}?` : "";
}
