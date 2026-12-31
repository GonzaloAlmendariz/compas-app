// Fuentes previstas: qué información se espera, de quién y para cuándo. Funciones puras.
//
// estudio.pedidos = [{ id, nombre, responsable, medicion, limite: "AAAA-MM-DD" | "", fuente: id de la fuente recibida | null }]
import { idDesde, limpio } from "../util.js";
import { identificacion, nombreMedicion } from "./estandar.js";
import { revision } from "./ordenar.js";

export const ESTADO_PEDIDO = { recibida: "Recibida", pendiente: "Pendiente", vencida: "Vencida" };
export const pedidosDe = (e) => e.pedidos ?? [];
export const preguntasDe = (e) => e.variables.filter((v) => v.clase !== "calculada");

/** Una fuente retirada vuelve a quedar pendiente. */
export function estadoPedidos(e, orden, hoy) {
  const rev = orden ? revision(e, orden) : null;
  return pedidosDe(e).map((p) => {
    const f = e.fuentes.find((x) => x.id === p.fuente);
    if (!f) return { ...p, fuente: null, estado: p.limite && p.limite < hoy ? "vencida" : "pendiente", registros: 0, porRevisar: 0 };
    return { ...p, estado: "recibida", registros: f.filas.length, porRevisar: rev ? rev.pendientes.filter((l) => l.fuente.id === f.id).length + rev.repetidos.filter((r) => r.registros.some((x) => x.fuente.id === f.id)).length : 0 };
  });
}

export function faltaEnPedido(e, p) {
  if (!limpio(p.nombre)) return "Falta el nombre de la fuente";
  if (!limpio(p.responsable)) return "Falta el responsable";
  return pedidosDe(e).some((x) => x.id !== p.id && limpio(x.nombre).toLowerCase() === limpio(p.nombre).toLowerCase() && x.medicion === p.medicion) ? "Ya hay una fuente prevista con ese nombre en esa medición" : "";
}
export const agregarPedido = (e, p) => ({ pedidos: [...pedidosDe(e), { id: idDesde(`${p.nombre} ${p.medicion}`, pedidosDe(e).map((x) => x.id)), nombre: limpio(p.nombre), responsable: limpio(p.responsable), medicion: p.medicion, limite: p.limite || "", fuente: null }] });

/** Texto para enviar la plantilla. La persona lo copia y lo manda por su medio habitual. */
export function mensajeDe(e, p, fecha) {
  return [`Hola, ${p.responsable}:`, "",
    `Te envío la plantilla de Excel para registrar "${p.nombre}" (${nombreMedicion(p.medicion).toLowerCase()}) en el estudio "${e.nombre}".`, "",
    '1. Lee la hoja "Instrucciones".',
    `2. Completa una fila por ${e.indicador.uno || "registro"} en la hoja "Registros". Las respuestas se eligen de una lista.`,
    `3. Guarda el archivo como .xlsx y devuélvemelo${p.limite ? ` hasta el ${fecha(p.limite)}` : ""}.`, "",
    "Deja en blanco lo que no se sepa y no agregues nombres, teléfonos ni documentos de identidad."].join("\n");
}

/** Casos que la plantilla puede traer escritos: los del padrón que esa medición todavía no tiene. */
export function casosParaPlantilla(e, orden, medicion) {
  const id = identificacion(e), hay = new Set((orden?.registros ?? []).filter((r) => r.medicion === medicion).map((r) => r.valores[id.id]).filter(Boolean));
  return e.padron.map((x) => x.codigo).filter((c) => !hay.has(c));
}
