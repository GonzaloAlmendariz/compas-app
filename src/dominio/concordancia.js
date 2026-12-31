// Concordancia: dos o más personas evalúan los mismos casos con la ficha y se compara lo que registró cada una. Muestra qué criterio se entiende de más de una forma. Funciones puras.
import { evaluar, leerRespuesta, resultadoDe } from "./evaluar.js";
import { aplicaA } from "./ficha.js";
import { normalizarCodigo } from "./registros.js";
import { clave, limpio, redondear, suma } from "./util.js";

const pares = (l) => l.flatMap((a, i) => l.slice(i + 1).map((b) => [a, b]));

/**
 * Alfa de Krippendorff para categorías: 1 si todos coinciden y 0 si coinciden tanto como se esperaría por azar.
 * @param unidades [[categoría, ...]], una lista por caso. Un caso con una sola respuesta no cuenta
 * @returns número, o null si no hay pares o todas las respuestas son iguales
 */
export function alfa(unidades) {
  const usan = unidades.filter((u) => u.length > 1), n = suma(usan, (u) => u.length), cuenta = new Map();
  for (const x of usan.flat()) cuenta.set(x, (cuenta.get(x) ?? 0) + 1);
  if (cuenta.size < 2) return null;
  const observado = suma(usan, (u) => (2 * pares(u).filter(([a, b]) => a !== b).length) / (u.length - 1)) / n, esperado = suma([...cuenta.values()], (x) => x * (n - x)) / (n * (n - 1));
  return redondear(1 - observado / esperado, 2);
}

/** Dónde cae una respuesta. Dos números coinciden si están en el mismo tramo de puntos. null: vacía o ilegible, no se compara. */
const categoria = (c, valor) => { const r = leerRespuesta(c, valor); return r.estado === "noAplica" ? "na" : r.estado !== "ok" ? null : c.clase === "numero" ? `t${c.tramos.findLastIndex((t) => parseFloat(r.respuesta) >= t.desde)}` : clave(r.respuesta); };

/**
 * @param registros [{ uuid, valores }] de la prueba, aparte de los de la evaluación
 * @returns { casos, registros, solos, mismaPersona, sinPersona, criterios: [{ criterio, seccion, pares, coinciden, porcentaje, alfa, casos: [{ codigo, respuestas: [{ quien, respuesta }] }] }], total, resultado, puntaje }
 *   criterios va del que menos coincide al que más. casos lleva solo aquellos en que difieren
 */
export function concordancia(ficha, registros) {
  const v = (r, k) => limpio(r.valores[ficha.campos[k]]), grupos = new Map(), vistos = new Set(); let solos = 0, mismaPersona = 0;
  const tipoDe = (r) => ficha.catalogos.tipo.find((t) => [t.valor, t.rotulo].some((x) => clave(x) === clave(v(r, "tipo"))))?.valor ?? (ficha.catalogos.tipo.length === 1 ? ficha.catalogos.tipo[0].valor : "");
  for (const r of registros) {
    const codigo = normalizarCodigo(v(r, "codigo")), tipo = tipoDe(r); if (vistos.has(r.uuid) || !codigo || !tipo) continue; vistos.add(r.uuid);
    const k = `${codigo}|${tipo}`; if (!grupos.has(k)) grupos.set(k, { codigo, tipo, l: [] }); grupos.get(k).l.push({ valores: r.valores, quien: v(r, "evaluador"), evaluacion: evaluar(ficha, { tipo, respuestas: r.valores }) });
  }
  const casos = [];
  for (const g of grupos.values()) {
    // Una misma persona que evalúa dos veces no dice si dos personas entienden lo mismo: se usa su primer registro
    const l = g.l.filter((x, i) => !x.quien || g.l.findIndex((y) => clave(y.quien) === clave(x.quien)) === i);
    if (l.length > 1) casos.push({ ...g, l: l.map((x, i) => ({ ...x, nombre: x.quien || `Registro ${i + 1}` })) }); else if (g.l.length > 1) mismaPersona++; else solos++;
  }
  const criterios = ficha.partes.flatMap((p) => ficha.secciones.filter((s) => s.parte === p.id).flatMap((s) => s.criterios.map((c) => {
    const unidades = casos.filter((g) => aplicaA(s, g.tipo)).map((g) => ({ g, r: g.l.map((x) => ({ quien: x.nombre, respuesta: leerRespuesta(c, x.valores[c.columna]).respuesta, cat: categoria(c, x.valores[c.columna]) })).filter((x) => x.cat !== null) })).filter((u) => u.r.length > 1);
    const todos = unidades.flatMap((u) => pares(u.r)), coinciden = todos.filter(([a, b]) => a.cat === b.cat).length;
    return { criterio: c, seccion: s, pares: todos.length, coinciden, porcentaje: todos.length ? redondear((coinciden / todos.length) * 100, 1) : null, alfa: alfa(unidades.map((u) => u.r.map((x) => x.cat))),
      casos: unidades.filter((u) => new Set(u.r.map((x) => x.cat)).size > 1).map((u) => ({ codigo: u.g.codigo, respuestas: u.r.map(({ quien, respuesta }) => ({ quien, respuesta })) })) };
  }))).filter((x) => x.pares).sort((a, b) => a.porcentaje - b.porcentaje || (a.alfa ?? 1) - (b.alfa ?? 1));
  const dePares = casos.flatMap((g) => pares(g.l)), completos = dePares.filter(([a, b]) => a.evaluacion.puntaje !== null && b.evaluacion.puntaje !== null), dif = completos.map(([a, b]) => Math.abs(a.evaluacion.puntaje - b.evaluacion.puntaje)), comparables = dePares.filter((p) => p.every((x) => resultadoDe(x.evaluacion) !== "incompleto"));
  const n = suma(criterios, (c) => c.pares), si = suma(criterios, (c) => c.coinciden);
  return { casos: casos.length, registros: suma(casos, (g) => g.l.length), solos, mismaPersona, sinPersona: casos.some((g) => g.l.some((x) => !x.quien)), criterios, total: { pares: n, coinciden: si, porcentaje: n ? redondear((si / n) * 100, 1) : null },
    resultado: { pares: comparables.length, coinciden: comparables.filter(([a, b]) => resultadoDe(a.evaluacion) === resultadoDe(b.evaluacion)).length },
    puntaje: dif.length ? { pares: dif.length, media: redondear(suma(dif) / dif.length, 1), mayor: redondear(Math.max(...dif), 1) } : null };
}

/** Una oración para el informe y para el método. "" si no hay casos evaluados por dos personas. */
export const concordanciaEnTexto = (c) => (!c?.casos ? "" : `La ficha se probó con ${c.casos === 1 ? "1 caso evaluado" : `${c.casos} casos evaluados`} por dos o más personas. Coincidieron en ${c.total.coinciden} de ${c.total.pares} comparaciones de respuestas (${c.total.porcentaje.toFixed(1)} %)${c.resultado.pares ? ` y en ${c.resultado.coinciden} de ${c.resultado.pares} resultados` : ""}.${c.criterios[0].casos.length ? ` El criterio con menos coincidencia fue "${c.criterios[0].criterio.texto}" (${c.criterios[0].porcentaje.toFixed(1)} %).` : ""}`);

/** Libro de Excel: cada criterio, y cada caso en que difieren. */
export const hojasDeConcordancia = (c) => [
  { nombre: "Criterios", ajustar: true, anchos: [60, 28, 14, 14, 14, 12], filas: [["Criterio", "Sección", "Comparaciones", "Coinciden", "Porcentaje", "Alfa"], ...c.criterios.map((x) => [x.criterio.texto, x.seccion.nombre, x.pares, x.coinciden, x.porcentaje, x.alfa ?? "Sin variación"])] },
  { nombre: "Diferencias", ajustar: true, anchos: [60, 16, 28, 28], filas: [["Criterio", "Código", "Persona que evaluó", "Respuesta"], ...c.criterios.flatMap((x) => x.casos.flatMap((g) => g.respuestas.map((r) => [x.criterio.texto, g.codigo, r.quien, r.respuesta])))] },
];
