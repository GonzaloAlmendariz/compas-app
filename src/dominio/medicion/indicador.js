// La cifra de un indicador, su rango, el efecto de cada decisión y la comparación. Funciones puras. Usan el indicador elegido en la vista del estudio.
//
// porcentaje: cifra = suman / con dato. mínimo: si ningún registro por revisar sumara. máximo: si todos sumaran
// mediana: el valor del medio. Lo que falta la mueve entre la mediana con cada dato en su mínimo y con cada dato en su máximo
// conteo: los que suman. suma: el total de una variable. Las dos parten de lo que ya se sabe y crecen con lo que falta
// conteo sin repetir: cuántos casos distintos hay entre los que suman. Lo que falta puede ser alguien ya contado o alguien nuevo
// promedio y razón: total de una variable entre registros, o entre el total de otra. Lo que falta va del mínimo al máximo de su variable
import { cifraEnTexto, quedaria, seAcumula, sinRepetir, MEDICIONES, reconstruida, comoSeFijo, cambiosDesdeFijada, cruces, elegido, esMediana, esNumero, esPct, porCondiciones, faltaEn, identificacion, necesarias, nombreVariable, preguntasDelIndicador, rotuloDe, tramosDe, variableDe, trae } from "./estandar.js";
import { aporta, aportaRegistro, entra, limites, papel, quienEs, quizaNo, suma, valorDe, sinPareja, traeRegistro } from "./evaluar.js";
import { categoria, conRespuestaDeAdentro, confirmado, juntarVarias, mostrar, ordenar, resolverGrupo } from "./ordenar.js";
import { clave } from "../util.js";
import { avisoDePesos, pesador, pesosDistintos } from "./pesos.js";
import { vigentes } from "./reglas.js";

const pct = (a, b) => (b ? (a / b) * 100 : null), finito = (x) => (Number.isFinite(x) ? x : null);
// Cada registro añade a estas sumas. Al ser sumas, un cambio se calcula solo con los registros que toca
const CERO = { si: 0, no: 0, revisar: 0, dudaSi: 0, dudaNo: 0, dudaNada: 0, total: 0, num: 0, num2: 0, den: 0, n: 0, a0: 0, a1: 0, b0: 0, b1: 0, sinBase: 0, sinDato: 0, casos: null, claves: null, sinPeso: 0, pesada: 0 };
const CUENTAN = ["si", "no", "total", "n", "sinBase", "sinDato"]; // también se cuentan sin peso
for (const k of CUENTAN) CERO[`#${k}`] = 0;
const mas = (x, y, s = 1) => Object.fromEntries(Object.keys(x).map((k) => [k, k === "casos" ? juntos(x[k], y[k], s) : k === "claves" ? sumarClaves(x[k], y[k], s) : x[k] + s * y[k]]));
/**
 * Una mediana no sale de sumas: guarda [valor, mínimo, máximo, peso] de cada registro. Un cambio no copia la lista:
 * anota qué casos entran y cuáles salen, y la mediana se busca por posición en la lista ya ordenada.
 */
const NINGUNO = { l: [], entran: [], salen: [] }, NADA = { x: [], p: null };
const juntos = (x, y, s) => { if (!y?.l.length) return x; const { de = x ?? NINGUNO, entran = [], salen = [] } = x?.de ? x : {}; return s > 0 ? { l: de.l, de, entran: [...entran, ...y.l], salen } : { l: de.l, de, entran, salen: [...salen, ...y.l] }; };
/**
 * Un conteo sin repetir tampoco sale de sumas: guarda cuántas veces aparece cada caso, seguro o quizá. Un cambio va aparte, en dif, para no copiar la lista entera.
 * { de: Map(caso → [seguro, quizá]), dif: Map, sin: registros que suman y no dicen de quién son }
 */
const SIN_CASOS = { de: new Map(), dif: new Map(), sin: 0 }, vecesDe = (x, k) => { const a = x.de.get(k), b = x.dif.get(k); return [(a?.[0] ?? 0) + (b?.[0] ?? 0), (a?.[1] ?? 0) + (b?.[1] ?? 0)]; };
function sumarClaves(x, y, s) {
  if (!y) return x; const a = x ?? SIN_CASOS, dif = new Map(a.dif);
  for (const k of new Set([...y.de.keys(), ...y.dif.keys()])) { const [p, q] = vecesDe(y, k), z = dif.get(k) ?? [0, 0]; dif.set(k, [z[0] + s * p, z[1] + s * q]); }
  return { de: a.de, dif, sin: a.sin + s * y.sin };
}
/** Cuántos casos distintos hay seguros, y cuántos si cada duda fuera uno más. */
function distintosDe(x) {
  if (!x) return [0, 0]; const base = (x.de.cuantos ??= [...x.de.values()].reduce((n, [a, b]) => [n[0] + (a > 0), n[1] + (a + b > 0)], [0, 0]));
  let [a, b] = base; for (const k of x.dif.keys()) { const [p, q] = x.de.get(k) ?? [0, 0], [r, s] = vecesDe(x, k); a += (r > 0) - (p > 0); b += (r + s > 0) - (p + q > 0); }
  return [a, b + x.sin];
}
/** Los valores de menor a mayor y, si pesan distinto, cuánto peso suman los primeros de la lista. */
const enOrden = (l, k) => {
  const c = l.filter((y) => y[k] !== null); if (c.every((y) => y[3] === 1)) return { x: Float64Array.from(c, (y) => y[k]).sort(), p: null };
  c.sort((a, b) => a[k] - b[k]); const p = [0]; for (const y of c) p.push(p.at(-1) + y[3]); return { x: c.map((y) => y[k]), p };
};
/** Cuánto pesan los de una lista ordenada que son x o menos. Sin pesos, cuántos son. */
const hasta = ({ x: l, p }, x) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m] <= x) a = m + 1; else b = m; } return p ? p[a] : a; };
/** Mediana de la columna k: 0 el valor, 1 su mínimo y 2 su máximo. Es el valor que reúne la mitad del peso, o el punto medio si la mitad cae justo entre dos. */
function mediana(casos, k) {
  const c = casos ?? NINGUNO, de = c.de ?? c, base = de === NINGUNO ? NADA : ((de.orden ??= [])[k] ??= enOrden(de.l, k)), mas = c.de ? enOrden(c.entran, k) : NADA, menos = c.de ? enOrden(c.salen, k) : NADA;
  const van = (x) => hasta(base, x) + hasta(mas, x) - hasta(menos, x), todo = van(Infinity), roce = todo * 1e-9; if (!(todo > 1e-9)) return null;
  const primero = ({ x: l }, pasa) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (pasa(van(l[m]))) b = m; else a = m + 1; } return a < l.length ? l[a] : Infinity; };
  const lugar = (pasa) => Math.min(primero(base, pasa), primero(mas, pasa)), x = lugar((w) => w >= todo / 2 - roce), y = lugar((w) => w > todo / 2 + roce); return finito(x === y ? x : (x + y) / 2);
}

/** Suma dos veces: con el peso de cada registro, para la cifra, y sin él, para decir cuántos casos son. Sin pesos las dos sumas son la misma. */
function acumular(e, registros, i) {
  const t = { ...CERO, casos: esMediana(i) ? { l: [] } : null, claves: sinRepetir(i) ? { de: new Map(), dif: new Map(), sin: 0 } : null }, pide = necesarias(e, i), sirve = new Map(), peso = pesador(e), c = Object.fromEntries(CUENTAN.map((k) => [k, 0])); let w = 1, pesada = 0;
  const mas = (k, x = 1) => { t[k] += x * w; if (k in c) c[k] += x; };
  for (const r of registros) {
    if (r.apartado) continue;
    if (!sirve.has(r.fuente)) sirve.set(r.fuente, aporta(e, r.fuente, i, pide));
    if (!sirve.get(r.fuente) && !((r.aportes || r.reunidas) && aportaRegistro(e, r, i, pide))) continue;
    const b = entra(e, r, i);
    if (b === false) continue;
    w = t.claves ? 1 : peso(r); if (w !== null && w !== 1) pesada++;
    if (porCondiciones(i)) {
      if (w === null) { t.sinPeso++; continue; }
      const s = suma(e, r, i);
      mas("total");
      if (t.claves && s !== false) { // cada caso cuenta una vez, aunque aparezca en muchos registros
        const d = quienEs(e, r, i), sabe = d.estado === "dato", seguro = b === true && s === true && sabe; if (!sabe && d.estado !== "duda") t.claves.sin++; else { const x = t.claves.de.get(d.x) ?? [0, 0]; x[seguro ? 0 : 1]++; t.claves.de.set(d.x, x); }
        if (b === true && s === true && !sabe) { mas("revisar"); if (d.estado !== "duda" && confirmado(r, pide)) mas("sinDato"); continue; }
      }
      if (b === null) mas(s === true ? "dudaSi" : s === false ? "dudaNo" : "dudaNada");
      else mas(s === null ? "revisar" : s ? "si" : "no");
      if ((b === null || s === null) && confirmado(r, pide)) mas("sinDato");
      continue;
    }
    const x = valorDe(e, r, i.num), y = i.tipo === "razon" ? valorDe(e, r, i.den) : { estado: "dato", x: 1 };
    if (b !== null && (x.estado === "no" || y.estado === "no")) continue;
    if (w === null) { t.sinPeso++; continue; }
    mas("total");
    if (i.tipo === "suma") { // puede aportar cero si quizá no entra a la base o quizá no correspondía preguntarlo
      const [a0, a1] = limites(e, r, i.num), nada = b === null || (x.estado === "falta" && quizaNo(e, r, i.num)); if (w > 0) { mas("a0", nada ? Math.min(0, a0) : a0); mas("a1", nada ? Math.max(0, a1) : a1); }
      if (b === null || x.estado === "falta") { if (confirmado(r, pide)) mas("sinDato"); } else { mas("n"); mas("num", x.x); }
      continue;
    }
    if (b === null) { mas("sinBase"); if (confirmado(r, pide)) mas("sinDato"); continue; }
    const [a0, a1] = limites(e, r, i.num), [b0, b1] = i.tipo === "razon" ? limites(e, r, i.den) : [1, 1];
    // En un porcentaje de un total, la parte no pasa del total: el mayor valor posible usa a la vez la parte más alta y el total que la contiene
    const parte = i.tipo === "razon" && i.pct, alto = parte && x.estado === "falta" ? Math.max(a0, Math.min(a1, b1)) : a1, bajo = parte && y.estado === "falta" ? Math.min(b1, Math.max(b0, alto)) : b0;
    if (w > 0) { mas("a0", a0); mas("a1", alto); mas("b0", bajo); mas("b1", b1); } // con peso cero, un límite sin fin tampoco cuenta
    t.casos?.l.push([x.estado === "falta" ? null : x.x, a0, a1, w]);
    if (x.estado === "falta" || y.estado === "falta") { if (confirmado(r, pide)) mas("sinDato"); continue; }
    mas("n"); mas("num", x.x); mas("num2", x.x * x.x); mas("den", y.x);
  }
  for (const k of CUENTAN) t[`#${k}`] = c[k];
  t.pesada = pesada;
  return t;
}
function resumir(t, i) {
  const n = (k) => t[`#${k}`], con = porCondiciones(i) ? n("si") + n("no") : n("n"), casos = { ...(porCondiciones(i) && { si: n("si") }), conDato: con, pendientes: n("total") - con, sinDato: n("sinDato"), total: n("total"), ...(t.sinPeso > 0 && { sinPeso: t.sinPeso }) }, hay = con > 0;
  if (sinRepetir(i)) { const [seguros, todos] = distintosDe(t.claves); return { ...casos, cifra: hay ? seguros : null, minimo: seguros, maximo: todos }; }
  if (i.tipo === "conteo") return { ...casos, cifra: hay ? t.si : null, minimo: t.si, maximo: t.si + t.revisar + t.dudaSi + t.dudaNada, ...(t.pesada > 0 && { pesada: { si: t.si, conDato: t.si + t.no } }) };
  if (i.tipo === "suma") return { ...casos, cifra: hay ? t.num : null, minimo: finito(t.a0), maximo: finito(t.a1), totales: [t.num, t.n], ...(t.pesada > 0 && { pesada: { conDato: t.n } }) };
  if (i.tipo === "porcentaje") {
    const con = t.si + t.no, de = (a, b) => (b > 1e-9 ? pct(a, b) : null), minimo = de(t.si, con + t.revisar + t.dudaNo + t.dudaNada), maximo = de(t.si + t.revisar + t.dudaSi + t.dudaNada, con + t.revisar + t.dudaSi + t.dudaNada);
    return { ...casos, cifra: hay ? de(t.si, con) : null, minimo, maximo, ...(t.pesada > 0 && { pesada: { si: t.si, conDato: con } }) };
  }
  const pesada = t.pesada > 0 && { pesada: { conDato: t.n } };
  if (esMediana(i)) {
    const de = (k) => (n("sinBase") ? null : mediana(t.casos, k));
    return { ...casos, cifra: hay ? mediana(t.casos, 0) : null, minimo: de(1), maximo: de(2), ...pesada };
  }
  // Con un total negativo, el divisor menor da el extremo más lejano de cero
  const acota = !n("sinBase") && t.b0 > 0;
  const k = esPct(i) ? 100 : 1, v = (x) => (finito(x) === null ? null : x * k);
  return { ...casos, cifra: hay && Math.abs(t.den) > (t.pesada > 0 ? 1e-9 : 0) ? v(t.num / t.den) : null, minimo: acota ? v(t.a0 / (t.a0 < 0 ? t.b0 : t.b1)) : null, maximo: acota ? v(t.a1 / (t.a1 < 0 ? t.b1 : t.b0)) : null, totales: [t.num, t.den], cuadrados: t.num2, ...pesada };
}
const VACIO = { si: 0, conDato: 0, pendientes: 0, sinDato: 0, total: 0, cifra: null, minimo: null, maximo: null };
/** Lo que falta en una cifra: "5 por revisar y 2 sin dato". Sin dato es lo que alguien ya decidió que no existe. */
export const loQueFalta = (c) => [c.pendientes > c.sinDato && `${c.pendientes - c.sinDato} por revisar`, c.sinDato > 0 && `${c.sinDato} sin dato`].filter(Boolean).join(" y ");
/** Entre qué valores quedaría una cifra con lo que falta, o "" si nada falta o no se puede acotar. En lo que se acumula, la cifra es lo registrado hasta ahora y el rango es del total: por eso puede quedar entero por encima de ella. */
export function rangoEnTexto(i, c) {
  const pc = (x) => cifraEnTexto(i, x), acota = c.minimo !== null && c.maximo !== null; if (!c.pendientes || !acota) return "";
  return seAcumula(i) ? `Es lo registrado hasta ahora. Con ${loQueFalta(c)}, el total ${quedaria(pc, c)}` : c.minimo === c.maximo ? "" : `Con ${loQueFalta(c)}, la cifra ${quedaria(pc, c)}`;
}
/** Los casos de los que sale una cifra: "19 de 36" en un porcentaje, o "36 hogares". Con pesos, "19 de 36" no daría la cifra, así que va solo la base. */
export const casosEnTexto = (e, i, c) => (sinRepetir(i) ? `${c.si} ${c.si === 1 ? e.uno : e.varios}` : (i.tipo === "porcentaje" || (i.tipo === "conteo" && i.cond.length)) && !c.pesada ? `${c.si} de ${c.conDato}` : `${c.conDato} ${c.conDato === 1 ? e.uno : e.varios}`);
/** Resultado de un indicador en una lista de registros ya resueltos. Los apartados no entran, ni las fuentes que no traen sus preguntas. */
export const contar = (e, registros, i = elegido(e)) => (!i || faltaEn(e, i) ? { ...VACIO } : resumir(acumular(e, registros, i), i));
export const deMedicion = (orden, m) => orden.registros.filter((r) => r.medicion === m);
export const calcular = (e, orden, m) => contar(e, deMedicion(orden, m));
export const medicionesConDatos = (e) => MEDICIONES.filter((m) => e.fuentes.some((f) => f.medicion === m.id));

/** Fuentes de una medición que no traen alguna pregunta del indicador, con lo que les falta y en cuántos registros otra fuente no lo completa. */
export const noAportan = (e, orden, m) => e.fuentes.filter((f) => f.medicion === m && !aporta(e, f, elegido(e))).map((f) => {
  const pide = necesarias(e, elegido(e)), suyos = orden.registros.filter((r) => r.fuente === f), sin = suyos.filter((r) => !aportaRegistro(e, orden.grupos.get(r.clave).find((x) => !x.apartado), elegido(e), pide));
  return { fuente: f, faltan: preguntasDelIndicador(e).filter((v) => !trae(f, v.id)), registros: sin.length, de: suyos.length };
}).filter((x) => x.registros || !x.de);

/** Casos de la base que no figuran en la otra fuente: por fuente, cuántos son y qué preguntas les faltan. Cuentan en el rango como sin dato. */
export function sinSuPareja(e, orden, m) {
  const i = elegido(e); if (!i || faltaEn(e, i)) return [];
  const pide = necesarias(e, i), preguntas = preguntasDelIndicador(e, i), l = deMedicion(orden, m).filter((r) => !r.apartado && sinPareja(e, r, i, pide) && papel(e, r, i) === "revisar");
  return [...Map.groupBy(l, (r) => r.fuente)].map(([fuente, suyos]) => ({ fuente, faltan: preguntas.filter((v) => suyos.some((r) => !traeRegistro(r, v.id))), registros: suyos.length }));
}

/** Cuántos registros quedan en cada paso de un porcentaje. */
export function pasos(e, orden, m) {
  const i = elegido(e);
  if (!i || faltaEn(e, i) || !porCondiciones(i)) return [];
  const filas = deMedicion(orden, m).filter((r) => !r.apartado && aportaRegistro(e, r, i)), out = [{ id: "todos", n: filas.length }];
  const enBase = filas.filter((r) => entra(e, r, i) === true), conDato = enBase.filter((r) => ["suma", "no"].includes(papel(e, r, i)));
  if (i.base.length) out.push({ id: "base", n: enBase.length });
  out.push({ id: "dato", n: conDato.length });
  if (i.une === "minimo") for (let k = 1; k <= i.cuantas; k++) out.push({ id: `min${k}`, alMenos: k, n: conDato.filter((r) => suma(e, r, { ...i, cuantas: k }) === true).length });
  else i.cond.forEach((c, k) => out.push({ id: c.id, condicion: c, n: conDato.filter((r) => suma(e, r, { ...i, cond: i.cond.slice(0, k + 1) }) === true).length }));
  return out;
}

export const categoriasDe = (e, id) => { const v = e.variables.find((x) => x.id === id); return id === "grupo" ? gruposDe(e) : v.clase === "entero" ? tramosDe(v).map((t) => t.rotulo) : v.opciones.map((o) => o.rotulo); };
/** Resultado por categoría. Lo que no tiene categoría va al final, sin nombre. */
export function cruzar(e, orden, m, id) {
  const filas = deMedicion(orden, m);
  return [...categoriasDe(e, id), null].map((nombre) => ({ nombre, ...contar(e, filas.filter((r) => categoria(e, r, id) === nombre)) })).filter((x) => x.total);
}
/** Grupos en el orden del padrón. El que por su nombre sirve de comparación va al final, para que la diferencia sea "intervención menos comparación" aunque el padrón empiece por él. */
const DE_COMPARACION = /\b(compar\w*|control|testigo|contraste|(sin|no) (interv|program|proyect|tratam|benefici|particip)\w*)/;
export const gruposDe = (e) => { const l = [...new Set(e.padron.map((x) => x.grupo).filter(Boolean))], ref = (g) => DE_COMPARACION.test(clave(g)); return [...l.filter((g) => !ref(g)), ...l.filter(ref)]; };
export const crucesDe = (e) => [...(gruposDe(e).length ? [{ id: "grupo", nombre: "Grupo" }] : []), ...cruces(e).map((v) => ({ id: v.id, nombre: nombreVariable(v) }))];

export function avance(e, orden, m) {
  const hay = new Set(deMedicion(orden, m).map((r) => r.codigo).filter(Boolean)), previstos = new Set(e.padron.map((x) => x.codigo));
  return { previstos: previstos.size, recibidos: [...previstos].filter((c) => hay.has(c)).length, faltan: [...previstos].filter((c) => !hay.has(c)), fuera: [...hay].filter((c) => !previstos.has(c)) };
}

/** Cifra con la definición que se fijó, si cambió lo que la afecta. Vuelve a leer los datos con las opciones de entonces. */
export function contraFijada(e, m) {
  const c = cambiosDesdeFijada(e), i = comoSeFijo(e);
  if (!i || !c.some((x) => x !== "pregunta")) return null;
  const antes = { ...e, variables: e.fijada.variables, indicadores: e.fijada.indicadores, secciones: e.fijada.secciones ?? [], repeticiones: e.fijada.repeticiones ?? [], ponderar: Boolean(e.fijada.ponderar), indicador: { ...i, uno: e.uno, varios: e.varios } };
  return calcular(antes, ordenar(antes), m);
}

/**
 * Cuánto se movería la cifra si cada decisión ya tomada hubiera sido otra. Solo las que tocan una pregunta del indicador o un repetido.
 * Se recalculan solo los grupos afectados, así que el tiempo no crece con toda la base por cada decisión.
 */
export function efectos(e, orden, m) {
  const i = elegido(e), out = [];
  if (!i || faltaEn(e, i)) return out;
  const { total, con } = probador(e, orden, m, i), pide = necesarias(e, i), codigo = identificacion(e).id;
  if (total.cifra === null) return out;
  const sumar = (x, cifras) => {
    const otras = cifras.filter((y) => y !== null), mueve = Math.max(0, ...otras.map((y) => Math.abs(y - total.cifra)));
    out.push({ ...x, minimo: otras.length ? Math.min(...otras) : null, maximo: otras.length ? Math.max(...otras) : null, mueve: mueve < 1e-9 ? 0 : mueve });
  };
  // Lo que llegó igual en la misma fuente y se decidió igual es una sola decisión: diez respuestas en blanco que quedan sin dato
  const juntas = new Map();
  for (const l of orden.lecturas.values()) {
    const v = l.variable;
    if (!l.decision || v.id === codigo || !toca(e, pide, v) || l.fuente.medicion !== m) continue;
    const k = variableDe(e, v.id) ? `${v.id}|${l.fuente.id}|${clave(l.crudo)}|${l.decision.valor}` : l.clave, x = juntas.get(k);
    if (x) x.registros = [...new Set([...x.registros, ...l.registros])]; else juntas.set(k, { ...l });
  }
  for (const l of juntas.values()) {
    const v = l.variable;
    const claves = new Set(l.registros.map((r) => r.clave)), suyos = new Set(l.registros.map((r) => r.id));
    const otros = posibles(v).filter((x) => x !== l.decision.valor);
    sumar({ tipo: "valor", clave: l.clave, variable: nombreVariable(v), nombre: l.crudo ? `"${l.crudo}"` : "En blanco", fuente: l.fuente.nombre, elegido: l.decision.valor === null ? "Sin dato" : mostrar(v, l.decision.valor), registros: l.registros.length },
      otros.map((x) => con(claves, cambiando(e, l, suyos, x))));
  }
  for (const [k, g] of orden.grupos) {
    const d = e.repetidos[k];
    if (g[0].medicion !== m || !d || !g.some((r) => r.id === d.registro) || !g.some((r) => aportaRegistro(e, r, i, pide))) continue;
    sumar({ tipo: "repetido", clave: k, nombre: `${g[0].codigo}, repetido`, fuente: "", elegido: `Registro de "${g.find((r) => r.id === d.registro).fuente.nombre}"`, registros: g.length },
      g.filter((r) => r.id !== d.registro).map((r) => con([k], (x) => x, r.id)));
  }
  return out.sort((a, b) => b.mueve - a.mueve);
}

/**
 * La cifra sin cada fuente, y la que daría cada fuente sola. Muestra si un resultado depende de una de ellas o si una responde muy distinto.
 * Solo se recalculan los casos que esa fuente toca. [{ fuente, propia, sin, mueve }], de la que más mueve a la que menos. Vacío si solo una aporta.
 */
export function efectoFuentes(e, orden, m) {
  const i = elegido(e); if (!i || faltaEn(e, i)) return [];
  const reglas = vigentes(e), fuentes = e.fuentes.filter((f) => f.medicion === m), toca = new Map(fuentes.map((f) => [f.id, new Set()])), registros = deMedicion(orden, m), todo = acumular(e, registros, i), cifra = resumir(todo, i).cifra;
  for (const r of registros) toca.get(r.fuente.id)?.add(r.clave);
  const relacion = registros.some((r) => r.reunidas), quedan = (g, va, de) => { const l = g.filter(va).map((r) => ({ ...r, valores: { ...r.valores } })); if (l.length) resolverGrupo(e, l, e.repetidos[g[0].clave]?.registro, reglas, undefined, l.length < g.length); return acumular(de, l, i); };
  const out = fuentes.map((f) => {
    let sin = todo, propia = { ...CERO };
    const otras = { ...e, fuentes: e.fuentes.filter((x) => x !== f) }, sola = { ...e, fuentes: [f] };
    // Sin una fuente que complementa a otra, también cambian los casos que solo están en la otra
    if (relacion) sin = acumular(otras, registros.filter((r) => !toca.get(f.id).has(r.clave)), i);
    for (const k of toca.get(f.id)) { const g = orden.grupos.get(k); sin = mas(relacion ? sin : mas(sin, acumular(e, g, i), -1), quedan(g, (r) => r.fuente.id !== f.id, otras)); propia = mas(propia, quedan(g, (r) => r.fuente.id === f.id, sola)); }
    const a = resumir(propia, i), b = resumir(sin, i); return { fuente: f, propia: a, sin: b, mueve: b.cifra === null || cifra === null ? null : cifra - b.cifra };
  }).filter((x) => x.propia.total || (x.mueve !== null && Math.abs(x.mueve) > 1e-9));
  return out.length > 1 ? out.sort((a, b) => (b.mueve === null) - (a.mueve === null) || Math.abs(b.mueve) - Math.abs(a.mueve)) : [];
}
/** La cifra que darían unas fuentes solas. Un caso repetido entre ellas se resuelve otra vez sin las demás. ids: Set de fuentes */
export function cifraDeFuentes(e, orden, m, ids) {
  const i = elegido(e); if (!i || faltaEn(e, i)) return { ...VACIO };
  const solo = { ...e, fuentes: e.fuentes.filter((f) => ids.has(f.id)) }, reglas = vigentes(e), casos = new Set(deMedicion(orden, m).filter((r) => ids.has(r.fuente.id)).map((r) => r.clave)); let t = { ...CERO };
  for (const k of casos) {
    const g = orden.grupos.get(k), l = g.filter((r) => ids.has(r.fuente.id)).map((r) => ({ ...r, valores: { ...r.valores } }));
    resolverGrupo(e, l, e.repetidos[k]?.registro, reglas, undefined, l.length < g.length); t = mas(t, acumular(solo, l, i));
  }
  return resumir(t, i);
}
/** Si una pregunta entra en el indicador, también por un resumen que la usa. */
const toca = (e, pide, v) => pide.has(v.id) || [...pide].some((id) => { const s = variableDe(e, id)?.resume; return s && (s.que === "suma" ? s.de === v.id : s.si.some((c) => c.v === v.id)); });
const cambiando = (e, l, suyos, x) => { const f = variableDe(e, l.variable.id) ? (r) => { r.valores[l.variable.id] = x; return r; } : conRespuestaDeAdentro(e, l, x); return (r) => (suyos.has(r.id) ? f(r) : r); };
/** Recalcula la cifra con un cambio, solo en los grupos que toca. */
function probador(e, orden, m, i) {
  const reglas = vigentes(e), todo = acumular(e, deMedicion(orden, m), i);
  const con = (claves, cambio, elegida) => {
    let t = todo;
    for (const k of claves) {
      const g = orden.grupos.get(k), copia = g.map((r) => cambio({ ...r, valores: { ...r.valores } }));
      resolverGrupo(e, copia, elegida ?? e.repetidos[k]?.registro, reglas);
      t = mas(mas(t, acumular(e, g, i), -1), acumular(e, copia, i));
    }
    return resumir(t, i).cifra;
  };
  return { total: resumir(todo, i), con };
}
/** Respuestas con que se prueba una pregunta. De un número basta con sus extremos. De varias opciones, cada una sola y todas juntas. */
const posibles = (v) => (!v.opciones ? [v.minimo, v.maximo] : [...v.opciones.map((o) => o.valor), ...(v.clase === "multiple" ? [juntarVarias(v, v.opciones.filter((o) => !o.sola).map((o) => o.valor))] : [])]).filter((x) => x !== "" && x !== null && x !== undefined);

/**
 * Cuánto puede mover una cifra cada dato por revisar, para empezar por el que más pesa. Map(clave → { mueve, parte, indicador }).
 * No dice hacia dónde ni con qué respuesta: quien revisa decide por la evidencia, no por el resultado.
 */
export function alcance(e, orden, pendientes, repetidos) {
  const out = new Map(), codigo = identificacion(e).id;
  const anotar = (clave, i, cifras, cifra) => { const mueve = Math.max(0, ...cifras.filter((x) => x !== null).map((x) => Math.abs(x - cifra))), parte = mueve / (esPct(i) ? 100 : Math.abs(cifra) || 1); if (mueve > 0.049 && parte > (out.get(clave)?.parte ?? 0)) out.set(clave, { mueve, parte, indicador: i }); };
  for (const m of medicionesConDatos(e)) for (const i of e.indicadores.filter((x) => !faltaEn(e, x))) {
    const { total, con } = probador(e, orden, m.id, i), pide = necesarias(e, i); if (total.cifra === null) continue;
    for (const l of pendientes) {
      const v = l.variable; if (v.id === codigo || !toca(e, pide, v) || l.fuente.medicion !== m.id) continue;
      const suyos = new Set(l.registros.map((r) => r.id)), claves = new Set(l.registros.map((r) => r.clave));
      anotar(l.clave, i, posibles(v).map((x) => con(claves, cambiando(e, l, suyos, x))), total.cifra);
    }
    for (const r of repetidos) if (r.medicion === m.id) anotar(r.clave, i, r.registros.map((x) => con([r.clave], (y) => y, x.id)), total.cifra);
  }
  return out;
}

/** Fuentes de una medición que entran en el indicador elegido y se reconstruyeron después o piden una advertencia por sus pesos de muestreo. */
export const conReservas = (e, m) => { const i = elegido(e), l = i ? preguntasDelIndicador(e, i) : []; return e.fuentes.filter((f) => f.medicion === m && i && (reconstruida(f) || avisoDePesos(e, f)) && participa(e, f, i, l)); };

/** Una fuente entra en un indicador si trae todas sus preguntas, o algunas y las demás están en otras fuentes de la misma medición. */
const participa = (e, f, i, preguntas) => aporta(e, f, i) || (preguntas.some((v) => trae(f, v.id)) && preguntas.every((v) => e.fuentes.some((x) => x.medicion === f.medicion && trae(x, v.id))));

/** Qué impide o limita comparar dos mediciones. nivel: comparable, reservas, no */
export function equivalencia(e, a, b) {
  const razones = [], i = elegido(e), preguntas = i ? preguntasDelIndicador(e, i) : [], una = preguntas.length === 1;
  for (const f of e.fuentes.filter((x) => (x.medicion === a || x.medicion === b) && i && participa(e, x, i, preguntas))) {
    const con = (estado) => preguntas.filter((v) => trae(f, v.id) && (f.preguntas[v.id] ?? "sin_confirmar") === estado), nombres = (l) => l.map((v) => `"${nombreVariable(v)}"`).join(", ");
    const no = con("distinta"), duda = con("sin_confirmar");
    if (reconstruida(f)) razones.push({ nivel: "reservas", texto: reconstruida(f) });
    if (no.length) razones.push({ nivel: "no", texto: `"${f.nombre}" usó ${una ? "una pregunta que no es equivalente" : `una pregunta que no es equivalente en ${nombres(no)}`}` });
    if (duda.length) razones.push({ nivel: "reservas", dudas: duda.map((v) => ({ fuente: f, variable: v })), texto: `Falta confirmar si ${una ? `la pregunta de "${f.nombre}" es equivalente` : `"${f.nombre}" preguntó lo mismo en ${nombres(duda)}`}` });
    for (const v of preguntas) {
      const faltan = (f.sinOpciones[v.id] ?? []).filter((o) => v.opciones?.some((x) => x.valor === o));
      if (faltan.length) razones.push({ nivel: "reservas", texto: `"${f.nombre}" no ofrecía la opción ${faltan.map((o) => `"${rotuloDe(v, o)}"`).join(", ")}${una ? "" : ` en "${nombreVariable(v)}"`}. No se sabe qué respondieron esas personas y el rango no lo incluye` });
    }
  }
  const otros = i && pesosDistintos(e, a, b); if (otros) razones.push({ nivel: "reservas", texto: otros });
  return { nivel: razones.some((r) => r.nivel === "no") ? "no" : razones.length ? "reservas" : "comparable", razones };
}

const cambio = (a, b) => (a.cifra === null || b.cifra === null ? null : { valor: b.cifra - a.cifra, ...([a.minimo, a.maximo, b.minimo, b.maximo].includes(null) ? { minimo: null, maximo: null } : { minimo: b.minimo - a.maximo, maximo: b.maximo - a.minimo }) });

/** Compara dos mediciones en total y por grupo u otro cruce, con la categoría que cada registro tiene en su medición. Con dos categorías, también la diferencia entre sus cambios. No estima un efecto causal. */
export function comparar(e, orden, a, b, por = "grupo") {
  const fila = (nombre, x = VACIO, y = VACIO) => ({ nombre, antes: x, despues: y, cambio: cambio(x, y) });
  const [xs, ys] = por === "grupo" && !gruposDe(e).length ? [[], []] : [a, b].map((m) => cruzar(e, orden, m, por)), hay = [...ys, ...xs].map((x) => x.nombre), nombres = categoriasDe(e, por).filter((x) => hay.includes(x));
  const grupos = [...(por === "grupo" ? gruposDe(e) : nombres), ...(por !== "grupo" && hay.includes(null) ? [null] : [])].map((g) => fila(g, xs.find((x) => x.nombre === g), ys.find((x) => x.nombre === g))), codigos = (m) => new Set(deMedicion(orden, m).filter((r) => aportaRegistro(e, r, elegido(e))).map((r) => r.codigo).filter(Boolean));
  const ca = codigos(a), cb = codigos(b);
  let entre = null;
  if (grupos.length === 2 && grupos.every((g) => g.nombre !== null && g.cambio)) { const [x, y] = grupos.map((g) => g.cambio); entre = { valor: x.valor - y.valor, ...([x.minimo, y.minimo].includes(null) ? { minimo: null, maximo: null } : { minimo: x.minimo - y.maximo, maximo: x.maximo - y.minimo }) }; }
  return { ...equivalencia(e, a, b), total: fila("Total", calcular(e, orden, a), calcular(e, orden, b)), grupos, entre, enAmbas: [...ca].filter((c) => cb.has(c)).length };
}
