// Fuentes previstas: qué información se espera, de quién y para cuándo. Funciones puras.
//
// estudio.pedidos = [{ id, nombre, responsable, medicion, limite: "AAAA-MM-DD" | "", parte: { variable, valor } | null, indicadores: [id] | null, fuente: id de la fuente recibida | null }]
// indicadores: los que dependen de esa persona. Su plantilla solo trae el código y las preguntas de esos indicadores. null: todas las preguntas.
// parte: los registros a cargo de esa persona, por ejemplo los de una región. Su plantilla no la pregunta y al volver ya la trae.
import { clave, idDesde, limpio } from "../util.js";
import { MEDICIONES, enLista, esAuto, identificacion, nombreIndicador, nombreMedicion, nombreVariable, preguntasDe, preguntasDelIndicador } from "./estandar.js";
import { porResolver, revision } from "./ordenar.js";

export const ESTADO_PEDIDO = { recibida: "Recibida", pendiente: "Pendiente", vencida: "Vencida" };
export const pedidosDe = (e) => e.pedidos ?? [];

/** Una fuente retirada vuelve a quedar pendiente. */
export function estadoPedidos(e, orden, hoy) {
  const rev = orden ? revision(e, orden) : null;
  return pedidosDe(e).map((p) => {
    const f = e.fuentes.find((x) => x.id === p.fuente);
    if (!f) return { ...p, fuente: null, estado: p.limite && p.limite < hoy ? "vencida" : "pendiente", registros: 0, porRevisar: 0 };
    return { ...p, estado: "recibida", registros: f.filas.length, porRevisar: rev ? porResolver(rev, f) : 0 };
  });
}

export function faltaEnPedido(e, p) {
  if (!limpio(p.nombre)) return "Falta el nombre de la fuente";
  if (p.parte && !partesDe(e).some((v) => v.id === p.parte.variable)) return "Falta elegir los registros a su cargo";
  if (p.indicadores?.length === 0) return "Falta elegir un indicador";
  if (!p.parte?.cada && !limpio(p.responsable)) return "Falta el responsable";
  if (p.parte?.cada && !agregarPedido(e, p).pedidos.slice(pedidosDe(e).length).length) return "Ya hay una fuente prevista por cada opción";
  return pedidosDe(e).some((x) => x.id !== p.id && limpio(x.nombre).toLowerCase() === limpio(p.nombre).toLowerCase() && x.medicion === p.medicion) ? "Ya hay una fuente prevista con ese nombre en esa medición" : "";
}
/** Variables que pueden repartir los registros entre varias personas. */
export const partesDe = (e) => e.variables.filter((v) => v.clase === "opciones" && v.cruce);
/** Registros de una fuente que no son los que esa persona tiene a su cargo. Los que falta revisar no cuentan. */
export const fueraDeParte = (orden, p, f) => (p?.parte ? orden.registros.filter((r) => r.fuente.id === f.id && ![null, undefined, "", p.parte.valor].includes(r.valores[p.parte.variable])) : []);
export const parteEnTexto = (e, p) => { const v = p.parte && e.variables.find((x) => x.id === p.parte.variable); return v ? `${nombreVariable(v)}: ${v.opciones.find((o) => o.valor === p.parte.valor)?.rotulo ?? p.parte.valor}` : ""; };
const pedido = (e, l, p) => ({ id: idDesde(`${p.nombre} ${p.medicion}`, l.map((x) => x.id)), nombre: limpio(p.nombre), responsable: limpio(p.responsable), medicion: p.medicion, limite: p.limite || "", parte: p.parte ?? null, indicadores: p.indicadores?.length ? p.indicadores : null, fuente: null });
/** Indicadores que siguen en el estudio. null si la fuente trae todas las preguntas. */
export const indicadoresDe = (e, p) => { const l = e.indicadores.filter((i) => p.indicadores?.includes(i.id)); return l.length && l.length < e.indicadores.length ? l : null; };
/** Preguntas de la plantilla, en el orden del formulario. */
export function preguntasDelPedido(e, p) {
  const l = indicadoresDe(e, p), van = l && new Set([identificacion(e), ...l.flatMap((i) => preguntasDelIndicador(e, i))]);
  return preguntasDe(e).filter((v) => !esAuto(v) && v.id !== p.parte?.variable && (!van || van.has(v)));
}
/** Lo que le toca a esa persona: sus registros y sus indicadores, en palabras. */
export const cargoEnTexto = (e, p) => [parteEnTexto(e, p), indicadoresDe(e, p) && `Solo ${enLista(indicadoresDe(e, p).map((i) => `"${nombreIndicador(i)}"`))}`].filter(Boolean).join(". ");
/** Preguntas que ninguna fuente prevista o recibida de una medición trae, cuando el trabajo se reparte por indicador. [{ medicion, preguntas }] */
export function sinFuente(e) {
  return MEDICIONES.map((m) => {
    const l = pedidosDe(e).filter((p) => p.medicion === m.id), otras = e.fuentes.filter((f) => f.medicion === m.id);
    return { medicion: m, preguntas: l.some((p) => indicadoresDe(e, p)) ? preguntasDe(e).filter((v) => !l.some((p) => p.parte?.variable === v.id || preguntasDelPedido(e, p).includes(v)) && !otras.some((f) => f.columnas[v.id] || f.fijos?.[v.id] !== undefined)) : [] };
  }).filter((x) => x.preguntas.length);
}
/** Con parte.cada se agrega una fuente por opción: "Hogares, Ribera", "Hogares, Ladera". Las que ya existen no se repiten. */
export function agregarPedido(e, p) {
  const v = p.parte?.cada && e.variables.find((x) => x.id === p.parte.variable), varios = v ? v.opciones.map((o) => ({ ...p, nombre: `${limpio(p.nombre)}, ${o.rotulo}`, parte: { variable: v.id, valor: o.valor } })).filter((x) => !faltaEnPedido(e, { ...x, responsable: "-" })) : [p];
  return { pedidos: varios.reduce((l, x) => [...l, pedido(e, l, x)], pedidosDe(e)) };
}
/** Las fuentes previstas de una medición que la otra todavía no tiene. */
export const porRepetir = (e, de, a) => (de === a ? [] : pedidosDe(e).filter((p) => p.medicion === de && !faltaEnPedido(e, { ...p, id: undefined, responsable: p.responsable || "x", medicion: a })));
/** Pide lo mismo a las mismas personas en otra medición, con la misma parte y los mismos indicadores. */
export const repetirPedidos = (e, de, a, limite) => ({ pedidos: porRepetir(e, de, a).reduce((l, p) => [...l, pedido(e, l, { ...p, medicion: a, limite })], pedidosDe(e)) });
export const cambiarPedido = (e, id, c) => ({ pedidos: pedidosDe(e).map((p) => (p.id === id ? { ...p, ...c } : p)) });

const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "y", "en", "por", "para", "hoja", "base", "datos", "archivo", "registro", "registros", "final", "version", "copia"]), palabras = (t) => new Set(clave(t).split(/[^\p{L}\d]+/u).filter((x) => x.length > 2 && !VACIAS.has(x)));
/** La fuente que todavía no llegó y cuyo nombre está completo en el del archivo. null si ninguna o si hay más de una. */
export function pedidoDelArchivo(e, archivo) {
  const hay = palabras(archivo), l = pedidosDe(e).filter((p) => !e.fuentes.some((f) => f.id === p.fuente)).filter((p) => { const w = [...palabras(p.nombre)]; return w.length && w.every((x) => hay.has(x)); });
  const cierta = l.filter((p) => clave(archivo).includes(clave(nombreMedicion(p.medicion)))), r = l.length > 1 ? cierta : l;
  return r.length === 1 ? r[0] : null;
}

/** Texto para enviar la plantilla. La persona lo copia y lo manda por su medio habitual. */
export function mensajeDe(e, p, fecha, pagina = false) {
  const suyo = `"${p.nombre}" (${nombreMedicion(p.medicion).toLowerCase()}) en el estudio "${e.nombre}".${p.parte ? ` Corresponde solo a ${parteEnTexto(e, p)}.` : ""}`;
  if (pagina) return [p.responsable ? `Hola, ${p.responsable}:` : "Hola:", "", `Te envío una página para entregar la información de ${suyo}`, "",
    "1. Guarda el archivo .html en tu computadora y ábrelo con doble clic. No necesita internet.",
    "2. Elige tu hoja de cálculo. No hace falta cambiarle los encabezados.",
    "3. Revisa los datos que la página señala y corrige los que conozcas.",
    `4. Pulsa "Descargar entrega" y envíame ese archivo${p.limite ? ` hasta el ${fecha(p.limite)}` : ""}.`, "",
    "La página no envía nada por su cuenta. El archivo de entrega lleva solo las columnas que emparejes."].join("\n");
  return [p.responsable ? `Hola, ${p.responsable}:` : "Hola:", "",
    `Te envío la plantilla de Excel para registrar "${p.nombre}" (${nombreMedicion(p.medicion).toLowerCase()}) en el estudio "${e.nombre}".${p.parte ? ` Corresponde solo a ${parteEnTexto(e, p)}.` : ""}${indicadoresDe(e, p) ? ` Trae solo las preguntas de ${enLista(indicadoresDe(e, p).map((i) => `"${nombreIndicador(i)}"`))}.` : ""}`, "",
    '1. Lee la hoja "Instrucciones".',
    `2. Completa una fila por ${e.uno || "registro"} en la hoja "Registros". Las respuestas se eligen de una lista.`,
    `3. Guarda el archivo como .xlsx y devuélvemelo${p.limite ? ` hasta el ${fecha(p.limite)}` : ""}.`, "",
    "Deja en blanco lo que no se sepa y no agregues nombres, teléfonos ni documentos de identidad."].join("\n");
}

/** Casos que la plantilla puede traer escritos: los del padrón que esa medición todavía no tiene. Con parte, solo los que otra fuente ya ubicó en ella. */
export function casosParaPlantilla(e, orden, medicion, parte = null) {
  const id = identificacion(e); if (esAuto(id)) return [];
  const hay = new Set((orden?.registros ?? []).filter((r) => r.medicion === medicion).map((r) => r.valores[id.id]).filter(Boolean));
  const suyos = parte && new Set((orden?.registros ?? []).filter((r) => !r.apartado && r.valores[parte.variable] === parte.valor).map((r) => r.valores[id.id]));
  return e.padron.map((x) => x.codigo).filter((c) => !hay.has(c) && (!suyos || suyos.has(c)));
}
