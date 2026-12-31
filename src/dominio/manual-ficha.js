// Manual de aplicación de una ficha: cómo se registra cada criterio, para que dos personas evalúen igual. No dice los puntos ni qué criterio es crítico. Funciones puras.
import { aplicaA, camposDe, conDecimales, conSolas, enFrase, nombresDe } from "./ficha.js";
import { enLista } from "./medicion/estandar.js";
import { comoSeRegistra } from "./medicion/manual.js";
import { limpio } from "./util.js";

export const TEXTO_MANUAL_FICHA = { id: "aplicacion", nombre: "Preparación de la visita" };
const registroDe = (c) => (c.clase === "numero" ? comoSeRegistra({ clase: "entero", decimales: conDecimales(c), regla: `De ${c.minimo} a ${c.maximo}`, unidad: limpio(c.unidad) }) : comoSeRegistra(c.clase === "varias" ? conSolas(c) : { clase: "unica", opciones: c.opciones }));

/** @param informe { textos, aspecto } de la evaluación con ficha @returns la forma que espera escribirManual() */
export function manualDeFicha(ficha, informe = {}) {
  const N = nombresDe(ficha), tipos = ficha.catalogos.tipo, varios = tipos.length > 1, criterios = ficha.secciones.flatMap((s) => s.criterios), noAplica = criterios.some((c) => c.opciones?.some((o) => o.noAplica));
  const datos = camposDe(ficha).filter((c) => c.obligatorio || limpio(ficha.campos[c.id])).filter((c) => c.id !== "tipo" || varios).map((c) => enFrase(c.nombre));
  return {
    deFicha: true, estudio: limpio(ficha.nombre), autor: "", tipo: "Manual de aplicación", ejemplo: Boolean(ficha.ejemplo), aspecto: informe.aspecto ?? {}, control: [], comprobaciones: [],
    apartados: [
      { titulo: TEXTO_MANUAL_FICHA.nombre, texto: limpio(informe.textos?.aplicacion) && informe.textos.aplicacion.trim() },
      { titulo: "Identificación", lista: [`Cada evaluación lleva estos datos: ${enLista(datos)}.`, "El código une las evaluaciones del mismo caso en distintas fechas. Escríbelo igual cada vez.", ...(varios ? [`El dato "${N.tipo}" define qué secciones se llenan. Regístralo antes de empezar.`] : [])] },
      { titulo: "Indicaciones generales", lista: ["Registra lo que se observa o se comprueba el día de la evaluación, no lo que se piensa hacer después.", ...(noAplica ? ['Marca "No aplica" solo cuando el criterio no corresponde al caso. No la marques por falta de información.'] : []), "Si un criterio no se pudo comprobar, déjalo sin respuesta. La evaluación queda incompleta hasta que alguien lo resuelva."] },
    ],
    secciones: ficha.partes.flatMap((p) => ficha.secciones.filter((s) => s.parte === p.id && s.criterios.length).map((s) => ({ nombre: limpio(s.nombre), cuando: varios && s.tipos.length && !tipos.every((t) => aplicaA(s, t.valor)) ? `${N.tipo}: ${enLista(s.tipos.map((t) => limpio(tipos.find((x) => x.valor === t)?.rotulo ?? t)))}` : "", preguntas: s.criterios.map((c) => ({ texto: limpio(c.texto), cuando: "", ayuda: limpio(c.ayuda), registro: registroDe(c) })) }))),
    sinAyuda: criterios.filter((c) => !limpio(c.ayuda)).map((c) => limpio(c.texto)),
  };
}
