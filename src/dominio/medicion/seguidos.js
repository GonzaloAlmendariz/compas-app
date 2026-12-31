// Los mismos casos en dos mediciones: qué cambió en cada uno y cuánto de la diferencia viene de que los casos no son los mismos. Funciones puras.
import { contar, deMedicion, gruposDe } from "./indicador.js";
import { porCondiciones, elegido, faltaEn } from "./estandar.js";
import { aportaRegistro, papel, valorDe } from "./evaluar.js";

export const PASOS = { ambas: "Cumple en ambas", pasa: "Pasa a cumplir", deja: "Deja de cumplir", ninguna: "No cumple en ninguna", sube: "Aumenta", igual: "Sin cambio", baja: "Disminuye", falta: "Falta un dato", fuera: "Fuera de la base en alguna" };
const CASILLAS = { porcentaje: ["ambas", "pasa", "deja", "ninguna", "falta", "fuera"], promedio: ["sube", "igual", "baja", "falta", "fuera"] };

function paso(e, x, y, i) {
  const [p, q] = [papel(e, x, i), papel(e, y, i)];
  if (p === "revisar" || q === "revisar") return "falta";
  if (p === "fuera" || q === "fuera") return "fuera";
  if (porCondiciones(i)) return p === "suma" ? (q === "suma" ? "ambas" : "deja") : q === "suma" ? "pasa" : "ninguna";
  const d = valorDe(e, y, i.num).x - valorDe(e, x, i.num).x;
  return Math.abs(d) < 1e-9 ? "igual" : d > 0 ? "sube" : "baja";
}

/**
 * null si no hay al menos un caso en ambas mediciones.
 * filas: por grupo y en total, los casos de cada casilla. mismos: la cifra de cada medición solo con esos casos.
 * solo: los que están en una sola medición, con su cifra. Si difiere mucho, la pérdida de casos mueve la comparación.
 */
export function seguidos(e, orden, a, b) {
  const i = elegido(e);
  if (!i || faltaEn(e, i)) return null;
  const de = (m) => new Map(deMedicion(orden, m).filter((r) => !r.apartado && r.codigo && aportaRegistro(e, r, i)).map((r) => [r.codigo, r]));
  const x = de(a), y = de(b), casos = [...x.keys()].filter((c) => y.has(c)).sort();
  if (!casos.length) return null;
  const valor = (r) => { const p = papel(e, r, i); return p === "suma" ? 1 : p === "no" ? 0 : p === "valor" && i.tipo === "promedio" ? valorDe(e, r, i.num).x : null; };
  const casillas = CASILLAS[i.tipo] ?? [], cada = casillas.length ? casos.map((c) => ({ codigo: c, grupo: y.get(c).grupo, paso: paso(e, x.get(c), y.get(c), i) })) : [];
  const fila = (nombre, l) => ({ nombre, total: l.length, casos: Object.fromEntries(casillas.map((k) => [k, l.filter((z) => z.paso === k).map((z) => z.codigo)])) });
  const grupos = gruposDe(e), solo = (p, q) => { const l = [...p].filter(([c]) => !q.has(c)).map(([, r]) => r); return { codigos: l.map((r) => r.codigo).sort(), ...contar(e, l) }; };
  return {
    casillas: casillas.filter((k) => cada.some((z) => z.paso === k) || !["falta", "fuera"].includes(k)), total: fila("Total", cada), grupos: grupos.length > 1 ? grupos.map((g) => fila(g, cada.filter((z) => z.grupo === g))).filter((f) => f.total) : [],
    mismos: { antes: contar(e, casos.map((c) => x.get(c))), despues: contar(e, casos.map((c) => y.get(c))), n: casos.length },
    parejas: casos.map((c) => [valor(x.get(c)), valor(y.get(c))]).filter(([p, q]) => p !== null && q !== null),
    /** Las parejas de los casos que están en ese grupo en las dos mediciones. */
    parejasDe: (g) => casos.filter((c) => x.get(c).grupo === g && y.get(c).grupo === g).map((c) => [valor(x.get(c)), valor(y.get(c))]).filter(([p, q]) => p !== null && q !== null),
    solo: { antes: solo(x, y), despues: solo(y, x) },
  };
}
