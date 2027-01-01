// El formulario como cuestionario para imprimir: preguntas numeradas, con su condición en palabras. Función pura.
import { limpio } from "../util.js";
import { esAuto, codigosEnTexto, esFecha, bastaUna, codigosSinDato, conOpciones, enFormulario, enLista, nombreSeccion, nombreVariable, respuesta, saltosDe, variableDe } from "./estandar.js";
import { enRegla, reglaEnTexto, vigentes } from "./reglas.js";
import { enUso, interior } from "./repeticiones.js";
import { conCitas, nombreCitado } from "./citas.js";
import { TOMA_EL_TELEFONO, enSuLugar } from "./control.js";
import { bloques, enTabla } from "./xlsform.js";
import { fechaEnTexto } from "./fechas.js";

/** { titulo, bloques: [{ seccion, cuando, preguntas: [{ n, texto, ayuda, cuando, clase, opciones, sola, cifras, decimales, unidad, regla, prefijo }] }], comprobaciones: [texto], inicio y final: datos de control }. Las calculadas no se preguntan. */
export function cuestionario(estudio) {
  const e = conCitas(estudio, (id) => nombreCitado(estudio, id));
  const preguntas = enFormulario(e).filter((v) => v.clase !== "calculada" && !v.resume && !esAuto(v)), repite = enUso(e), partes = bloques(e, preguntas), numero = new Map(partes.flatMap((b) => b.variables).map((v, k) => [v.id, k + 1]));
  // En papel se remite al número de la pregunta. Una condición sobre un cálculo nombra la variable
  const cuando = (x) => { const c = saltosDe(x).filter((y) => respuesta(e, y)).map((y) => `${numero.has(y.v) ? `la respuesta ${numero.get(y.v)}` : `"${limpio(variableDe(e, y.v).nombre)}"`} es ${respuesta(e, y, conOpciones(variableDe(e, y.v)))}`); return c.length ? `Solo si ${enLista(c, bastaUna(x) ? "o" : "y")}` : ""; };
  // Lo que se repite va en una tabla: una fila por cada uno y una columna por pregunta
  const repetidas = (v) => repite.filter((r) => r.veces === v.id).map((r) => ({ uno: limpio(r.uno), columnas: r.preguntas.map((p) => ({ texto: limpio(p.pregunta), opciones: p.opciones?.map((o) => limpio(o.rotulo)), ...(p.clase === "multiple" && { varias: true }), ...(saltosDe(p).length && { cuando: `Solo si ${enLista(saltosDe(p).map((c) => `"${nombreVariable(variableDe(interior(r), c.v))}" es ${respuesta(interior(r), c)}`), bastaUna(p) ? "o" : "y")}` }), ...(p.nace && { fecha: true }), cifras: p.opciones ? 0 : String(Math.trunc(Math.max(p.maximo, ...codigosSinDato(p)))).length, ...(p.clase === "entero" && codigosSinDato(p).length && { nota: codigosEnTexto(p) }) })) }));
  const lugar = enSuLugar(e), enPapel = (l) => l.filter((c) => c.clase === "ubicacion" || c.clase === "barras" || !TOMA_EL_TELEFONO.has(c.clase)).map((c) => ({ clase: c.clase, texto: limpio(c.pregunta), ayuda: limpio(c.ayuda), ...(saltosDe(c).length && { cuando: cuando(c) }), opciones: c.opciones?.map((o) => limpio(o.rotulo)) }));
  return { titulo: limpio(e.nombre), bloques: partes.map((b) => ({ seccion: b.seccion ? nombreSeccion(b.seccion) : "", cuando: b.seccion ? cuando(b.seccion) : "", ...(enTabla(e, b.seccion) && { tabla: true }), preguntas: b.variables.map((v) => ({ ...Object.fromEntries(["antes", "tras"].map((al) => [al, enPapel(lugar(al, v.id))]).filter(([, l]) => l.length)), n: numero.get(v.id), texto: limpio(v.pregunta), ayuda: limpio(v.ayuda), cuando: cuando(v), clase: v.clase, ...(repite.length && { repite: repetidas(v) }),
    ...(v.clase === "multiple" && v.tope && { tope: v.tope }), ...(conOpciones(v) && { opciones: v.opciones.map((o) => ({ rotulo: limpio(o.rotulo), sola: Boolean(o.sola), ...(o.especifica && { especifica: true }) })) }), ...(esFecha(v) ? { fecha: true, regla: `Del ${fechaEnTexto(v.minimo)} al ${fechaEnTexto(v.maximo)}${v.hastaHoy ? ", no posterior a hoy" : ""}` } : v.clase === "entero" && { cifras: String(Math.trunc(Math.max(v.maximo, ...codigosSinDato(v)))).length, decimales: Boolean(v.decimales), unidad: limpio(v.unidad), regla: `De ${v.minimo} a ${v.maximo}${codigosSinDato(v).length ? `, o ${codigosEnTexto(v)}` : ""}` }), ...(v.clase === "codigo" && { cifras: v.cifras, prefijo: limpio(v.prefijo) }) })) })),
  ...Object.fromEntries(["inicio", "final"].map((al) => [al, enPapel(lugar(al))])),
  comprobaciones: vigentes(e).filter((r) => r.tipo !== "pertenece").map((r) => `${reglaEnTexto(e, r)} (preguntas ${enRegla(r).map((id) => numero.get(id)).join(" y ")}).`) };
}
