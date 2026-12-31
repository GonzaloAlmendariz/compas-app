// Consulta a quien entregó una fuente: una hoja con sus datos por revisar, que vuelve con la respuesta correcta y entra como decisiones firmadas.
// Los repetidos y las contradicciones no van: se resuelven comparando registros, y no con una sola respuesta.
import { esDelEstudio, sello } from "../dominio/medicion/entregas.js";
import { clave, limpio } from "../dominio/util.js";
import { nombreMedicion, nombreVariable, reglaDe, enunciado } from "../dominio/medicion/estandar.js";
import { preguntasYAdentro } from "../dominio/medicion/repeticiones.js";
import { leer } from "../dominio/medicion/ordenar.js";

const MARCA = "compas", HOJA = "Consultas", NO_SABE = "No se sabe", CASOS = 12, cabeza = (v) => ({ v, estilo: "cabeza" });
const letra = (i) => (i < 26 ? "" : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26));
const CAB = ["N°", "Caso", "Pregunta", "Respuesta que llegó", "Respuesta correcta", "Comentario"];

/** Lo que se consulta de una fuente, en el orden del formulario. */
export const porConsultar = (e, rev, fuente) => preguntasYAdentro(e).flatMap((v) => rev.pendientes.filter((l) => l.fuente.id === fuente.id && l.variable.id === v.id));

const casosDe = (l) => {
  const c = l.registros.map((r) => r.codigo ?? `registro ${r.fila + 1}`);
  return c.length > CASOS ? `${c.slice(0, CASOS).join(", ")} y ${c.length - CASOS} más` : c.join(", ");
};
const respuestaDe = (v) => (v.opciones ? `${v.clase === "multiple" ? "Una o varias, separadas por punto y coma: " : ""}${v.opciones.map((o) => o.rotulo).join(", ")}` : reglaDe(v));

export function hojasDeConsulta(e, rev, fuente, responsable = "") {
  const lista = porConsultar(e, rev, fuente), vars = [...new Set(lista.map((l) => l.variable))], conLista = vars.filter((v) => v.clase === "opciones");
  const alto = Math.max(0, ...conLista.map((v) => v.opciones.length)) + 2;
  const valida = (v, i) => {
    const filas = lista.flatMap((l, k) => (l.variable === v ? [k + 2] : [])), c = letra(i);
    return { rango: `E${filas[0]}:E${filas.at(-1)}`, titulo: nombreVariable(v), ayuda: limpio(enunciado(e, v)), tipo: "list", uno: `Listas!$${c}$2:$${c}$${v.opciones.length + 2}`, error: "Elige una respuesta de la lista." };
  };
  const opcion = (v, i) => (i === 0 ? nombreVariable(v) : i <= v.opciones.length ? v.opciones[i - 1].rotulo : i === v.opciones.length + 1 ? NO_SABE : "");
  return [
    { nombre: "Instrucciones", ajustar: true, anchos: [28, 70, 50], filas: [
      [`Consulta sobre "${fuente.nombre}"`, `${e.nombre}, ${nombreMedicion(fuente.medicion).toLowerCase()}`, ""],
      ["Persona que responde", responsable, ""], ["", "", ""],
      ["1", `En la hoja "${HOJA}", escribe la respuesta correcta de cada fila. Donde hay una lista, elige de ella.`, ""],
      ["2", `Si no se puede averiguar, elige o escribe "${NO_SABE}". Una fila en blanco sigue pendiente.`, ""],
      ["3", "En Comentario se puede indicar cómo se comprobó. No agregues nombres, teléfonos ni documentos de identidad.", ""],
      ["4", "Escribe arriba quién responde, guarda el archivo como .xlsx y devuélvelo a quien te lo envió.", ""], ["", "", ""],
      ["Pregunta", "Texto", "Respuesta"].map(cabeza),
      ...vars.map((v) => [nombreVariable(v), [enunciado(e, v), v.ayuda].map(limpio).filter(Boolean).join(" "), respuestaDe(v)]),
    ] },
    { nombre: HOJA, ajustar: true, anchos: [6, 30, 34, 28, 30, 44], filas: [CAB.map(cabeza), ...lista.map((l, i) => [i + 1, casosDe(l), nombreVariable(l.variable), l.crudo || "En blanco", "", ""])], validaciones: conLista.map(valida) },
    { nombre: "Listas", oculta: true, filas: Array.from({ length: alto }, (_, i) => conLista.map((v) => opcion(v, i))) },
    { nombre: MARCA, oculta: true, filas: [["clave", "valor"], ["consulta", fuente.id], ["estudio", sello(e)], ...lista.map((l, i) => [`fila ${i + 1}`, l.clave])] },
  ];
}

export const esConsulta = (hojas) => hojas.some((h) => h.nombre === MARCA && h.filas.some((f) => limpio(f[0]) === "consulta"));

/**
 * Lee una consulta devuelta. Cada respuesta se une por su número, así que se puede ordenar la hoja.
 * @returns null si no lo es, o { deOtro, fuente, persona, respuestas: [{ lectura, valor, comentario }], fallas: [{ n, lectura, texto }], blancas, pasadas }
 * pasadas: ya se decidieron aquí, o el dato cambió después de la consulta. No se tocan.
 */
export function leerConsulta(e, orden, hojas) {
  if (!esConsulta(hojas)) return null;
  const hoja = (n) => hojas.find((h) => h.nombre === n)?.filas ?? [], claves = new Map(hoja(MARCA).map((f) => [limpio(f[0]), limpio(f[1])])), datos = hoja(HOJA);
  const lugar = Object.fromEntries(CAB.map((n) => [n, (datos[0] ?? []).findIndex((x) => limpio(x) === n)])), en = (f, n) => f[lugar[n]] ?? "";
  const out = {
    deOtro: !esDelEstudio(e, claves.get("estudio")), fuente: e.fuentes.find((f) => f.id === claves.get("consulta")) ?? null,
    persona: limpio(hoja("Instrucciones").find((f) => limpio(f[0]) === "Persona que responde")?.[1]), respuestas: [], fallas: [], blancas: 0, pasadas: 0,
  };
  for (const f of datos.slice(1)) {
    const n = limpio(en(f, "N°")), k = claves.get(`fila ${n}`);
    if (!n || !k) continue;
    const bruto = en(f, "Respuesta correcta"), texto = limpio(bruto), lectura = orden.lecturas.get(k);
    if (!texto) { out.blancas++; continue; }
    if (!lectura || lectura.decision || clave(lectura.crudo || "En blanco") !== clave(en(f, "Respuesta que llegó"))) { out.pasadas++; continue; }
    const l = clave(texto) === clave(NO_SABE) ? { valor: null } : leer(lectura.variable, bruto);
    if (l.valor === undefined || l.falta) out.fallas.push({ n, lectura, texto });
    else out.respuestas.push({ lectura, valor: l.valor, comentario: limpio(en(f, "Comentario")) });
  }
  return out;
}
