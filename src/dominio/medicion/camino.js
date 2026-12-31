// Los pasos de un estudio y en qué va cada uno. Funciones puras.
import { enFormulario, esAuto, faltaEn } from "./estandar.js";
import { porResolver } from "./ordenar.js";

const n = (k, uno, varios) => `${k.toLocaleString("en-US")} ${k === 1 ? uno : varios}`;
/**
 * @param x { orden, rev, errores } lo que ya calculó la app. orden y rev son null si no se puede calcular
 * @returns [{ id, nombre, detalle, estado: "hecho" | "sigue" | "espera", ir }]. "sigue" es el primero que falta: uno solo
 */
export function camino(e, { orden, rev, errores }) {
  const listos = e.indicadores.filter((i) => !faltaEn(e, i)).length, faltan = e.indicadores.length - listos, preguntas = enFormulario(e).filter((v) => v.clase !== "calculada" && !v.resume && !esAuto(v)).length, registros = orden ? orden.registros.filter((r) => !r.apartado).length : 0, dudas = rev ? porResolver(rev) : 0;
  const l = [
    { id: "indicadores", nombre: "Indicadores", hecho: listos > 0 && !faltan, detalle: !listos ? "Por definir" : faltan ? `${n(listos, "definido", "definidos")}, ${n(faltan, "por completar", "por completar")}` : n(listos, "definido", "definidos"), ir: ["estandar"] },
    { id: "formulario", nombre: "Formulario", hecho: listos > 0 && !errores.length, detalle: !listos ? "Sale de los indicadores" : errores.length ? "Por completar" : n(preguntas, "pregunta", "preguntas"), ir: ["estandar", "formulario"] },
    { id: "registros", nombre: "Registros", hecho: registros > 0, detalle: registros ? `${n(registros, "registro", "registros")} de ${n(e.fuentes.length, "fuente", "fuentes")}` : "Sin registros", ir: ["fuentes"] },
    { id: "revision", nombre: "Revisión", hecho: registros > 0 && !dudas, detalle: !registros ? "Sin registros" : dudas ? n(dudas, "dato por revisar", "datos por revisar") : "Nada por revisar", ir: ["decisiones"] },
    { id: "tablero", nombre: "Tablero", hecho: registros > 0 && listos > 0, detalle: registros && listos ? n(listos, "cifra al día", "cifras al día") : "Sin cifras", ir: ["tablero"] },
    { id: "entregas", nombre: "Entregas", hecho: false, detalle: registros && listos ? "Reportes y Excel" : "Sin cifras", ir: ["entregas"] },
  ], sigue = l.find((x) => !x.hecho && x.id !== "entregas");
  return l.map(({ hecho, ...x }) => ({ ...x, estado: hecho ? "hecho" : x.id === sigue?.id ? "sigue" : "espera" }));
}
