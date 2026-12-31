// Datos de la portada de los informes: versión, entregable, quién lo hizo y para quién. Los escribe el equipo y todos son opcionales. Funciones puras.
import { limpio } from "../util.js";

export const VERSIONES = [{ id: "", nombre: "Sin indicar" }, { id: "preliminar", nombre: "Versión preliminar" }, { id: "final", nombre: "Versión final" }];
export const CAMPOS_PORTADA = [{ id: "entregable", nombre: "Entregable", ejemplo: "Producto 3" }, { id: "elaborado", nombre: "Elaborado por", ejemplo: "" }, { id: "encargo", nombre: "Preparado para", ejemplo: "" }];
/** @returns { version, entregable, elaborado, encargo } con textos limpios. Sin elaborado, vale quien revisa el estudio */
export function portadaDe(e) {
  const p = e.informe?.portada ?? {};
  return { version: VERSIONES.some((v) => v.id === p.version) ? p.version : "", entregable: limpio(p.entregable), elaborado: limpio(p.elaborado) || limpio(e.revisor), encargo: limpio(p.encargo) };
}
/** Líneas de la portada. Solo con el nombre del equipo, va sin rótulo. */
export function creditos(e) {
  const p = portadaDe(e), solo = !limpio(e.informe?.portada?.elaborado) && !p.entregable && !p.encargo;
  return [p.entregable, p.elaborado && (solo ? p.elaborado : `Elaborado por ${p.elaborado}`), p.encargo && `Preparado para ${p.encargo}`].filter(Boolean);
}
/** Lo que se añade a los informes de resultados. El tipo lleva la versión, y una preliminar lo dice también en cada página. */
export const conPortada = (e, tipo) => { const { version } = portadaDe(e), l = creditos(e); return { tipo: `${tipo}${version ? `. ${VERSIONES.find((v) => v.id === version).nombre}` : ""}`, creditos: l, autor: l.join(". "), preliminar: version === "preliminar" }; };
