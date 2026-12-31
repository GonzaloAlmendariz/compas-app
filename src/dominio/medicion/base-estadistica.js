// Base del estudio para un programa estadístico: una fila por registro contado, números en lugar de textos y etiquetas para leerlos. Funciones puras.
//
// No lleva los valores originales, las decisiones ni las fórmulas: para eso está el expediente. Un registro apartado por repetido no entra.
// Una pregunta de varias respuestas ocupa una variable por opción, con 1 si se eligió. Lo que falta o no corresponde queda vacío.
import { porCondiciones, esConteo, enRegistro, enunciado, identificacion, MEDICIONES, nombreIndicador, nombreVariable, unidadDe } from "./estandar.js";
import { claveDeCasos, clavesDeEnlace } from "./entregas.js";
import { aportaRegistro, completos, papel, valorDe } from "./evaluar.js";
import { gruposDe } from "./indicador.js";
import { pesador, ponderada } from "./pesos.js";
import { retirador } from "./personales.js";
import { columnasDeBase, lugarEn as lugar, numerados as lista, SI_NO } from "../variables.js";

/** @returns { variables: [{ nombre, etiqueta, tipo: "numero" | "texto", medida: "nominal" | "escala", decimales, valores: [[número, rótulo]], de?: variable, opcion?, indicador? }], filas: [[valor o null]] } */
export function baseEstadistica(e, orden, { sinCodigos = true } = {}) {
  const id = identificacion(e), casos = claveDeCasos(e, orden, e.semilla), T = retirador(e, orden, sinCodigos ? casos : null), { poner, armar } = columnasDeBase(), caso = (r) => (sinCodigos ? casos.get(r.codigo ?? `?${r.id}`) : r.codigo ?? "");
  const vivos = orden.registros.filter((r) => !r.apartado), ms = MEDICIONES.filter((m) => vivos.some((r) => r.medicion === m.id)), grupos = gruposDe(e), fuentes = [...new Set(vivos.map((r) => r.fuente))];
  poner("caso", sinCodigos ? "Número asignado al caso" : id.pregunta, caso, { tipo: "texto" });
  poner("medicion", "Medición", (r) => lugar(ms.map((m) => m.id), r.medicion), { valores: lista(ms.map((m) => m.nombre)) });
  if (grupos.length) poner("grupo", "Grupo asignado en el padrón", (r) => lugar(grupos, r.grupo), { valores: lista(grupos) });
  for (const v of enRegistro(e)) {
    if (v === id) continue;
    if (v.clase === "codigo") { const n = clavesDeEnlace(e, orden, v, sinCodigos); poner(v.id, sinCodigos ? `Número asignado. ${nombreVariable(v)}` : nombreVariable(v), (r) => n(r.valores[v.id]), { tipo: "texto" }); continue; }
    const de = (r) => { const d = valorDe(e, r, v.id); return d.estado === "dato" ? d.x : null; }, texto = v.clase === "calculada" && !esConteo(v) ? `${nombreVariable(v)}, calculada` : `${enunciado(e, v)}${v.fecha ? " Fecha como número de día, contado desde el 30 dic 1899" : ""}`;
    if (v.clase === "multiple") for (const o of v.opciones) poner(`${v.id}_${o.valor}`, `${o.rotulo}. ${texto}`, (r) => { const x = de(r); return x === null ? null : Number(x.split(" ").includes(o.valor)); }, { valores: SI_NO, de: v.id, opcion: o.valor });
    else if (v.opciones) poner(v.id, texto, (r) => lugar(v.opciones.map((o) => o.valor), de(r)), { valores: lista(v.opciones.map((o) => o.rotulo)), de: v.id });
    else poner(v.id, texto, de, { medida: "escala", decimales: v.decimales || (v.clase === "calculada" && !esConteo(v)) ? 2 : 0, de: v.id });
  }
  for (const i of completos(e)) {
    const que = (r) => (r.codigo && aportaRegistro(e, r, i) ? papel(e, r, i) : "revisar"), nombre = nombreIndicador(i), entra = (v) => (r) => (que(r) === "valor" ? valorDe(e, r, v).x : null), unidad = ["promedio", "suma"].includes(i.tipo) ? unidadDe(e, i) : "";
    if (porCondiciones(i)) poner(i.id, `Indicador: ${nombre}`, (r) => ({ suma: 1, no: 0 })[que(r)] ?? null, { valores: [[0, "No cumple"], [1, "Cumple"]], indicador: i.id });
    else { poner(i.id, `Indicador: ${nombre}${i.tipo === "razon" ? ", parte de arriba de la división" : unidad ? `, en ${unidad}` : ""}`, entra(i.num), { medida: "escala", decimales: 2, indicador: i.id }); if (i.tipo === "razon") poner(`${i.id}_divisor`, `Indicador: ${nombre}, divisor`, entra(i.den), { medida: "escala", decimales: 2 }); }
  }
  const peso = pesador(e); if (ms.some((m) => ponderada(e, m.id))) poner("peso_muestral", "Peso de muestreo que usa la cifra", peso, { medida: "escala", decimales: 4 });
  poner("fuente", "Fuente del registro", (r) => lugar(fuentes, r.fuente), { valores: lista(fuentes.map((f) => T(f.nombre))) });
  // Sin códigos, las filas van por número de caso: en el orden del archivo original, la posición diría cuál es cada una
  const orden_ = new Map(ms.map((m, k) => [m.id, k])), filas = [...vivos].sort((a, b) => orden_.get(a.medicion) - orden_.get(b.medicion) || (caso(a) < caso(b) ? -1 : caso(a) > caso(b) ? 1 : 0));
  return armar(filas);
}
