// La cifra del indicador, su rango, el efecto de cada decisión y la comparación. Funciones puras.
//
// cifra  = suman / con dato
// mínimo = suman / todos                 si ningún registro por revisar sumara
// máximo = (suman + por revisar) / todos si todos sumaran
import { MEDICIONES, cambiosDesdeFijada, cruces, nombreVariable, principal, rotuloDe, tramosDe } from "./estandar.js";
import { categoria, ordenar, resolverGrupo } from "./ordenar.js";

const pct = (a, b) => (b ? (a / b) * 100 : null);
const resumir = (si, conDato, total) => ({ si, conDato, pendientes: total - conDato, total, cifra: pct(si, conDato), minimo: pct(si, total), maximo: pct(si + total - conDato, total) });

/** Cuenta registros ya resueltos. Los apartados no entran. */
export function contar(registros, cuentan) {
  let si = 0, conDato = 0, total = 0;
  for (const r of registros) {
    if (r.apartado) continue;
    total++;
    if (r.principal === null || r.principal === undefined) continue;
    conDato++;
    if (cuentan.includes(r.principal)) si++;
  }
  return resumir(si, conDato, total);
}
export const deMedicion = (orden, m) => orden.registros.filter((r) => r.medicion === m);
export const calcular = (e, orden, m) => contar(deMedicion(orden, m), e.indicador.cuentan);
export const medicionesConDatos = (e) => MEDICIONES.filter((m) => e.fuentes.some((f) => f.medicion === m.id));

/** Resultado por categoría. Lo que no tiene categoría va al final, sin nombre. */
export function cruzar(e, orden, m, id) {
  const v = e.variables.find((x) => x.id === id), filas = deMedicion(orden, m);
  const nombres = id === "grupo" ? gruposDe(e) : v.clase === "entero" ? tramosDe(v).map((t) => t.rotulo) : v.opciones.map((o) => o.rotulo);
  return [...nombres, null].map((nombre) => ({ nombre, ...contar(filas.filter((r) => categoria(e, r, id) === nombre), e.indicador.cuentan) })).filter((x) => x.total);
}
export const gruposDe = (e) => [...new Set(e.padron.map((x) => x.grupo).filter(Boolean))];
export const crucesDe = (e) => [...(gruposDe(e).length ? [{ id: "grupo", nombre: "Grupo" }] : []), ...cruces(e).map((v) => ({ id: v.id, nombre: nombreVariable(v) }))];

export function avance(e, orden, m) {
  const hay = new Set(deMedicion(orden, m).map((r) => r.codigo).filter(Boolean)), previstos = new Set(e.padron.map((x) => x.codigo));
  return { previstos: previstos.size, recibidos: [...previstos].filter((c) => hay.has(c)).length, faltan: [...previstos].filter((c) => !hay.has(c)), fuera: [...hay].filter((c) => !previstos.has(c)) };
}

/** Cifra con la definición que se fijó, si la cuenta o las opciones cambiaron. Vuelve a leer los datos con las opciones de entonces. */
export function contraFijada(e, m) {
  const c = cambiosDesdeFijada(e), p = principal(e);
  if (!c.includes("cuenta") && !c.includes("opciones")) return null;
  const antes = { ...e, variables: e.variables.map((v) => (v === p ? { ...v, opciones: e.fijada.opciones } : v)), indicador: { ...e.indicador, cuentan: e.fijada.cuentan } };
  return calcular(antes, ordenar(antes), m);
}

/**
 * Cuánto se movería la cifra si cada decisión ya tomada hubiera sido otra. Solo las que tocan la respuesta del indicador o un repetido.
 * Se recalculan solo los grupos afectados, así que el tiempo no crece con toda la base por cada decisión.
 */
export function efectos(e, orden, m) {
  const p = principal(e), { cuentan } = e.indicador, total = calcular(e, orden, m), out = [];
  if (total.cifra === null) return out;
  const con = (claves, cambio, elegido) => {
    let si = total.si, conDato = total.conDato;
    for (const k of claves) {
      const g = orden.grupos.get(k), a = contar(g, cuentan), copia = g.map((r) => cambio({ ...r, valores: { ...r.valores } }));
      resolverGrupo(e, copia, elegido ?? e.repetidos[k]?.registro);
      const b = contar(copia, cuentan);
      si += b.si - a.si; conDato += b.conDato - a.conDato;
    }
    return resumir(si, conDato, total.total).cifra;
  };
  const sumar = (x, cifras) => {
    const otras = cifras.filter((y) => y !== null), mueve = Math.max(0, ...otras.map((y) => Math.abs(y - total.cifra)));
    out.push({ ...x, minimo: otras.length ? Math.min(...otras) : null, maximo: otras.length ? Math.max(...otras) : null, mueve: mueve < 1e-9 ? 0 : mueve });
  };
  for (const l of orden.lecturas.values()) {
    if (!l.decision || l.variable.id !== p.id || l.fuente.medicion !== m) continue;
    const claves = new Set(l.registros.map((r) => r.clave)), suyos = new Set(l.registros.map((r) => r.id));
    sumar({ tipo: "valor", clave: l.clave, nombre: l.crudo ? `"${l.crudo}"` : "En blanco", fuente: l.fuente.nombre, elegido: l.decision.valor === null ? "Sin dato" : rotuloDe(p, l.decision.valor), registros: l.registros.length },
      p.opciones.filter((o) => o.valor !== l.decision.valor).map((o) => con(claves, (r) => { if (suyos.has(r.id)) r.valores[p.id] = o.valor; return r; })));
  }
  for (const [k, g] of orden.grupos) {
    const d = e.repetidos[k];
    if (g[0].medicion !== m || !d || !g.some((r) => r.id === d.registro)) continue;
    sumar({ tipo: "repetido", clave: k, nombre: `${g[0].codigo}, repetido`, fuente: "", elegido: `Registro de "${g.find((r) => r.id === d.registro).fuente.nombre}"`, registros: g.length },
      g.filter((r) => r.id !== d.registro).map((r) => con([k], (x) => x, r.id)));
  }
  return out.sort((a, b) => b.mueve - a.mueve);
}

/** Qué impide o limita comparar dos mediciones. nivel: comparable, reservas, no */
export function equivalencia(e, a, b) {
  const razones = [], p = principal(e);
  for (const f of e.fuentes.filter((x) => x.medicion === a || x.medicion === b)) {
    if (f.pregunta === "distinta") razones.push({ nivel: "no", texto: `"${f.nombre}" usó una pregunta que no es equivalente` });
    if (f.pregunta === "sin_confirmar") razones.push({ nivel: "reservas", texto: `Falta confirmar si la pregunta de "${f.nombre}" es equivalente` });
    const faltan = f.sinOpciones.filter((o) => p.opciones.some((x) => x.valor === o));
    if (faltan.length) razones.push({ nivel: "reservas", texto: `"${f.nombre}" no ofrecía la opción ${faltan.map((o) => `"${rotuloDe(p, o)}"`).join(", ")}. No se sabe qué respondieron esas personas y el rango no lo incluye` });
  }
  return { nivel: razones.some((r) => r.nivel === "no") ? "no" : razones.length ? "reservas" : "comparable", razones };
}

const cambio = (a, b) => (a.cifra === null || b.cifra === null ? null : { valor: b.cifra - a.cifra, minimo: b.minimo - a.maximo, maximo: b.maximo - a.minimo });

/** Compara dos mediciones en total y por grupo. Con dos grupos, también la diferencia entre sus cambios. No estima un efecto causal. */
export function comparar(e, orden, a, b) {
  const de = (m, g) => contar(deMedicion(orden, m).filter((r) => g === undefined || r.grupo === g), e.indicador.cuentan);
  const fila = (nombre, g) => { const x = de(a, g), y = de(b, g); return { nombre, antes: x, despues: y, cambio: cambio(x, y) }; };
  const grupos = gruposDe(e).map((g) => fila(g, g)), codigos = (m) => new Set(deMedicion(orden, m).map((r) => r.codigo).filter(Boolean));
  const ca = codigos(a), cb = codigos(b);
  let entre = null;
  if (grupos.length === 2 && grupos.every((g) => g.cambio)) { const [x, y] = grupos.map((g) => g.cambio); entre = { valor: x.valor - y.valor, minimo: x.minimo - y.maximo, maximo: x.maximo - y.minimo }; }
  return { ...equivalencia(e, a, b), total: fila("Total"), grupos, entre, enAmbas: [...ca].filter((c) => cb.has(c)).length };
}
