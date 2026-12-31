import { RESPUESTA } from "./estados.js";
import { contar } from "./formatos.js";

/** Una línea que dice qué pasa con el dato. */
export function textoProblema(p) {
  if (p.tipo === "repetido") return `${contar(p.opciones.length, "registro", "registros")} con el mismo código y tipo`;
  if (p.tipo === "homonimo") return `El mismo nombre aparece con ${p.opciones.length} códigos: ${p.opciones.map((o) => o.codigo || "sin código").join(", ")}`;
  if (p.tipo === "respuesta") return `${RESPUESTA[p.estado]}${p.crudo ? ` (${p.crudo})` : ""}: ${p.criterio.texto}`;
  return p.texto;
}
