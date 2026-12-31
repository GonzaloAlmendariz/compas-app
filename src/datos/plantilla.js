// Plantilla de Excel para quien entrega información y no usa Compás. Sale del estándar y vuelve sin emparejar columnas.
import { esDelEstudio, sello } from "../dominio/medicion/entregas.js";
import { limpio } from "../dominio/util.js";
import { codigosSinDato, esFecha, identificacion, nombreMedicion, nombreVariable, reglaConCodigos, reglaNumero, enunciado } from "../dominio/medicion/estandar.js";
import { parteEnTexto, preguntasDelPedido } from "../dominio/medicion/pedidos.js";

const cabeza = (v) => ({ v, estilo: "cabeza" });
const FILAS = 1000, MARCA = "compas", letra = (i) => String.fromCharCode(65 + (i % 26));
const col = (i) => (i < 26 ? letra(i) : letra(Math.floor(i / 26) - 1) + letra(i));

/** @param casos códigos que ya van escritos */
export function hojasDePlantilla(e, pedido, casos = []) {
  const vars = preguntasDelPedido(e, pedido), id = identificacion(e), conLista = vars.filter((v) => v.clase === "opciones"), fin = Math.max(FILAS, casos.length + 200) + 1;
  const listas = Array.from({ length: Math.max(0, ...conLista.map((v) => v.opciones.length)) + 1 }, (_, i) => conLista.map((v) => (i ? v.opciones[i - 1]?.rotulo ?? "" : nombreVariable(v))));
  const valida = (v, i) => {
    const comun = { rango: `${col(i)}2:${col(i)}${fin}`, titulo: nombreVariable(v), ayuda: [enunciado(e, v), v.ayuda].map(limpio).filter(Boolean).join(" ") };
    if (v.clase === "opciones") { const c = col(conLista.indexOf(v)); return { ...comun, tipo: "list", uno: `Listas!$${c}$2:$${c}$${v.opciones.length + 1}`, error: "Elige una respuesta de la lista." }; }
    if (esFecha(v)) return { ...comun, tipo: "date", uno: v.minimo, dos: v.maximo, error: `Debe ser ${reglaNumero(v)}.` };
    if (v.clase === "entero") return { ...comun, tipo: v.decimales ? "decimal" : "whole", uno: Math.min(v.minimo, ...codigosSinDato(v)), dos: Math.max(v.maximo, ...codigosSinDato(v)), error: `Debe ser ${reglaNumero(v)}.` };
    return v.clase === "multiple" ? { ...comun, ayuda: `${comun.ayuda} Si son varias, sepáralas con punto y coma.`.trim() } : comun;
  };
  const uno = e.uno || "registro";
  return [
    { nombre: "Instrucciones", ajustar: true, anchos: [28, 60, 60], filas: [[pedido.nombre, `${e.nombre}, ${nombreMedicion(pedido.medicion).toLowerCase()}`, ""], ["Responsable", pedido.responsable, ""], ...(pedido.parte ? [["Registros a su cargo", parteEnTexto(e, pedido), ""]] : []), ["", "", ""],
      ["1", `Completa una fila por ${uno} en la hoja "Registros".`, ""], ["2", "Elige las respuestas de la lista. Deja en blanco lo que no se sepa.", ""], ["3", casos.length ? `Los códigos ya están escritos. Si un ${uno} no tiene información, deja su fila sin responder.${pedido.parte ? " Agrega al final los que no estén." : ""}` : vars.includes(id) ? "Escribe el código en todas las filas. Sin código no se puede ubicar el caso." : "No cambies los encabezados ni el orden de las hojas.", ""], ["4", "No agregues nombres, teléfonos ni documentos de identidad.", ""], ["5", "Guarda el archivo como .xlsx y devuélvelo a quien te lo envió.", ""], ["", "", ""],
      ["Columna", "Pregunta", "Respuesta"].map(cabeza), ...vars.map((v) => [nombreVariable(v), [enunciado(e, v), v.ayuda].map(limpio).filter(Boolean).join(" "), v.opciones ? `${v.clase === "multiple" ? "Una o varias, separadas por punto y coma: " : ""}${v.opciones.map((o) => o.rotulo).join(", ")}` : reglaConCodigos(v)])] },
    { nombre: "Registros", anchos: vars.map((v) => Math.max(18, nombreVariable(v).length + 4)), filas: [vars.map((v) => cabeza(nombreVariable(v))), ...casos.map((c) => vars.map((v) => (v === id ? c : "")))], validaciones: vars.map(valida) },
    { nombre: "Listas", oculta: true, filas: listas },
    { nombre: MARCA, oculta: true, filas: [["clave", "valor"], ["pedido", pedido.id], ["estudio", sello(e)], ...(pedido.parte ? [["parte", pedido.parte.variable], ["valor de la parte", pedido.parte.valor]] : []), ...vars.map((v) => [`columna ${nombreVariable(v)}`, v.id])] },
  ];
}

/** Reconoce una plantilla devuelta. @returns null, o { pedido, deOtro, hoja } con las filas que alguien respondió */
export function leerPlantilla(e, hojas) {
  const marca = hojas.find((h) => h.nombre === MARCA), datos = hojas.find((h) => h.nombre === "Registros");
  if (!marca || !datos?.filas.length) return null;
  const dice = (k) => limpio(marca.filas.find((f) => limpio(f[0]) === k)?.[1]), cab = datos.filas[0].map(limpio), i = cab.indexOf(nombreVariable(identificacion(e)));
  const filas = datos.filas.slice(1).filter((f) => f.some((x, j) => j !== i && limpio(x))); // un código escrito sin respuestas no es un registro
  return { pedido: e.pedidos?.find((p) => p.id === dice("pedido")) ?? null, deOtro: !esDelEstudio(e, dice("estudio")), hoja: { nombre: "Registros", filas: [datos.filas[0], ...filas] }, fijos: dice("parte") ? { [dice("parte")]: dice("valor de la parte") } : {}, vacia: !filas.length };
}
