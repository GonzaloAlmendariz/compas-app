// Bases relacionadas: otra base con preguntas distintas, que se une a los registros por un código. Funciones puras.
//
// estudio.bases = [{ id, nombre, uno: "persona", varios: "personas", liga: variable del registro que dice a quién corresponde, prefijo, cifras, fuentes, columnas? }]
//   columnas: solo si la base volvió sin su archivo, desde el control de cambios o una solicitud. Dice en qué columna estaba cada pregunta
//   liga: un código (clase "codigo" con enlaza: true), el código del propio registro o una pregunta de una opción, como el distrito
// Las preguntas que trae van en estudio.variables con base: id. Se usan en un indicador o un cruce como cualquier otra, y no entran al formulario.
// estudio.sueltos = { [base|código]: { autor, fecha, motivo } }: códigos que alguien revisó y no están en la otra base
//
// Reglas
// 1. Muchos registros pueden corresponder a uno de la otra base. La otra base no añade registros ni los repite.
// 2. Un código que no está en la otra base es un dato que falta: entra en el rango y se nombra. No vale cero ni se descarta.
// 3. Los valores de la otra base se ordenan con las mismas reglas que los demás, y sus dudas van a Revisión.
import { clave, idDesde, limpio } from "../util.js";
import { conOpciones, dependeDe, identificacion, nombreVariable, variableDe } from "./estandar.js";
import { difierenEnUna } from "./opciones-parecidas.js";
import { claveSuelto } from "./sueltos.js";
import { claveCorreccion, leerCodigo, opcionCon, ordenar } from "./ordenar.js";

export const basesDe = (e) => e.bases ?? [];
export const baseDe = (e, v) => (v?.base ? basesDe(e).find((b) => b.id === v.base) ?? null : null);
/** Todo lo que se pregunta en las otras bases, con su código. */
export const preguntasDeBases = (e) => basesDe(e).flatMap((b) => [llave(b), ...variablesDeBase(e, b)]);
export const variablesDeBase = (e, b) => e.variables.filter((v) => v.base === b.id);
export const llaveDe = (b) => `${b.id}_codigo`;
/** La medición de sus fuentes: propia, para que nada las confunda con registros del estudio. */
export const aparteDe = (b) => `#${b.id}`;

/** A qué pertenece una fuente: su base relacionada o el propio estudio. Los dos dicen qué es un registro, con uno y varios. */
export const duenoDe = (e, f) => basesDe(e).find((b) => aparteDe(b) === f?.medicion) ?? e;

const llave = (b) => ({ id: llaveDe(b), uso: "identificacion", clase: "codigo", nombre: `Código de ${limpio(b.uno) || "cada caso"}`, pregunta: "", ayuda: "", prefijo: b.prefijo ?? "", cifras: b.cifras ?? 0 });
/** La otra base como un estudio propio: sirve para leer su archivo y ordenarla con las mismas reglas. */
export const comoEstudio = (e, b) => ({ nombre: b.nombre, semilla: e.semilla, revisor: e.revisor, uno: b.uno, varios: b.varios, continuo: true, indicadores: [], secciones: [], padron: [], pedidos: [], fuentes: b.fuentes, valores: e.valores, repetidos: e.repetidos,
  variables: [llave(b), ...variablesDeBase(e, b).map(({ base: _, cruce: __, ...v }) => ({ ...v, conserva: true }))] });

/** Con qué se buscan: el código en su forma estándar o, si se unen por una respuesta, su texto. */
const conQue = (e, b) => { const v = variableDe(e, b.liga); return conOpciones(v) ? (c) => { const o = opcionCon(v, c); return o ? o.valor : clave(c); } : (c) => clave(c); };
const hechas = new WeakMap();
/** Cada base ya ordenada: [{ base, orden, de: Map(código → registro que se usa) }]. Se calcula una vez mientras no cambie nada de lo que usa. */
export function ordenadas(e) {
  const l = basesDe(e); if (!l.length) return [];
  const ya = hechas.get(l); if (ya && ya.variables === e.variables && ya.valores === e.valores && ya.repetidos === e.repetidos) return ya.salida;
  const salida = l.map((base) => {
    const orden = ordenar(comoEstudio(e, base)), que = conQue(e, base), de = new Map();
    for (const r of orden.registros) if (!r.apartado && r.codigo) { const k = que(r.codigo); if (!de.has(k)) de.set(k, r); }
    return { base, orden, de, variables: variablesDeBase(e, base) };
  });
  hechas.set(l, { variables: e.variables, valores: e.valores, repetidos: e.repetidos, salida });
  return salida;
}

/** Pone en un registro lo que dice de él cada base relacionada. Lo que no se encuentra queda en null. */
export function relacionar(e, r) {
  for (const { base, de, variables } of ordenadas(e)) {
    const c = r.distinto?.includes(base.liga) ? null : r.valores[base.liga], p = c === null || c === undefined ? null : de.get(clave(c)) ?? de.get(c);
    for (const v of variables) r.valores[v.id] = p && !p.distinto?.includes(v.id) ? p.valores[v.id] ?? null : null;
    (r.relacion ??= {})[base.id] = p ?? null;
  }
  return r;
}
export { claveSuelto };
/** Las preguntas de otra base que en este registro esperan a una persona. */
export function porRelacionar(e, r) {
  return ordenadas(e).flatMap(({ base, variables }) => {
    const p = r.relacion?.[base.id], c = r.valores[base.liga];
    if (!p) return !base.fuentes.length || c === null || c === undefined || e.sueltos?.[claveSuelto(base, c)] ? [] : variables.map((v) => v.id); // sin código, lo que espera es el código; sin archivo, el archivo
    return variables.filter((v) => p.abiertas?.has(v.id) || p.distinto?.includes(v.id)).map((v) => v.id);
  });
}

const junto = (c) => clave(c).replace(/[^\p{L}\d]+/gu, "").replace(/^0+(?=\d)/, "");
/** Cambia el lugar de dos cifras o letras vecinas: el error más común al copiar un código. */
const alReves = (a, b) => { if (a.length !== b.length) return false; const k = [...a].findIndex((x, i) => x !== b[i]); return k >= 0 && a[k] === b[k + 1] && a[k + 1] === b[k] && a.slice(k + 2) === b.slice(k + 2); };
/** El único código de la otra base que se le parece, o null. Con dos posibles no se propone ninguno. */
export function parecidoEn(codigo, codigos) {
  const c = junto(codigo), unico = (f) => { const l = codigos.filter((x) => f(junto(x))); return l.length === 1 ? l[0] : null; };
  const igual = unico((x) => x === c); if (igual) return { codigo: igual, motivo: "Es el mismo código escrito de otra forma" };
  const vuelto = c.length > 3 && unico((x) => alReves(x, c)); if (vuelto) return { codigo: vuelto, motivo: "Tiene dos caracteres en otro orden" };
  const letras = c.length > 5 && unico((x) => difierenEnUna(x, c)); return letras ? { codigo: letras, motivo: "Difiere en un solo carácter" } : null;
}
/**
 * Cómo quedó la unión con cada base.
 * @returns [{ base, registros, unidos, sinCodigo, sueltos: [{ codigo, registros, propuesta, decision }], sinUso: códigos de la otra base que ningún registro nombra, casos }]
 */
export function uniones(e, orden) {
  return ordenadas(e).map(({ base, de, orden: suyo }) => {
    const vivos = (orden?.registros ?? []).filter((r) => !r.apartado), faltan = new Map(), usados = new Set(); let unidos = 0, sinCodigo = 0;
    for (const r of vivos) {
      const c = r.valores[base.liga], p = r.relacion?.[base.id];
      if (c === null || c === undefined) sinCodigo++; else if (!base.fuentes.length) continue; else if (p) { unidos++; usados.add(p.codigo); } else { const k = claveSuelto(base, c); if (faltan.has(k)) faltan.get(k).registros.push(r); else faltan.set(k, { clave: k, base, codigo: nombreDeLiga(e, base, c), registros: [r] }); }
    }
    const codigos = [...new Set([...de.values()].map((r) => r.codigo))], sueltos = [...faltan.values()].map((x) => ({ ...x, propuesta: parecidoEn(x.codigo, codigos), decision: e.sueltos?.[x.clave] ?? null })).sort((a, b) => b.registros.length - a.registros.length || (a.codigo < b.codigo ? -1 : 1));
    return { base, registros: vivos.length, unidos, sinCodigo, sueltos, codigos, casos: codigos.length, sinUso: codigos.filter((c) => !usados.has(c)), orden: suyo };
  });
}
const nombreDeLiga = (e, b, c) => { const v = variableDe(e, b.liga); return v?.opciones?.find((o) => o.valor === c)?.rotulo ?? String(c); };
/** El código de la otra base como se guarda en el registro: el de una respuesta es su nombre en Kobo. */
const comoLiga = (e, b, codigo) => { const v = variableDe(e, b.liga); return conOpciones(v) ? opcionCon(v, codigo)?.valor ?? null : v.clase === "codigo" ? leerCodigo(v, codigo) : codigo; };
/** Si se unen por una respuesta, los registros traen un valor del estándar: lo que está mal escrito es la otra base, y ahí se corrige. */
export const seCorrigeEnLaBase = (e, b) => conOpciones(variableDe(e, b.liga));
/** Corrige el código donde está mal. No cambia lo que llegó: es una corrección con autor y motivo. */
export function corregirLiga(e, suelto, codigo, firma) {
  if (seCorrigeEnLaBase(e, suelto.base)) { const suya = ordenadas(e).find((x) => x.base.id === suelto.base.id), filas = suya.orden.registros.filter((r) => r.codigo === codigo); return { valores: { ...e.valores, ...Object.fromEntries(filas.map((r) => [claveCorreccion(llave(suelto.base), r.fuente.id, r.fila), { valor: suelto.codigo, ...firma }])) } }; }
  const v = variableDe(e, suelto.base.liga), valor = comoLiga(e, suelto.base, codigo), origen = (r) => r.aportes?.[v.id] ?? r;
  return { valores: { ...e.valores, ...Object.fromEntries(suelto.registros.map((r) => { const o = origen(r); return [claveCorreccion(v, o.fuente.id, o.fila), { valor, ...firma }]; })) } };
}

// ---------- Crear una relación ----------
/** Lo que puede decir a quién corresponde un registro: su código, un código de otra base o una respuesta de una sola opción. */
export const ligasPosibles = (e) => e.variables.filter((v) => !v.base && !(v.clase === "codigo" && v.auto) && (v.clase === "codigo" || v.clase === "opciones"));
/**
 * Qué columna del archivo y qué variable del estudio llevan el mismo código, por cuántos valores comparten.
 * @returns [{ columna, variable, comunes, registros, unidos, distintos }], de la mejor a la peor
 */
export function proponerLiga(e, hoja) { // se lee lo que llegó: una pregunta que nada usa todavía también puede servir
  const [cab, ...filas] = hoja.filas, out = [];
  for (const v of ligasPosibles(e)) {
    const leer = conOpciones(v) ? (t) => opcionCon(v, limpio(t))?.valor : (t) => leerCodigo(v, t), crudos = e.fuentes.flatMap((f) => (f.columnas[v.id] ? f.filas.map((x) => x[v.id]) : f.fijos?.[v.id] !== undefined ? f.filas.map(() => f.fijos[v.id]) : [])).filter((x) => limpio(x));
    const van = crudos.map(leer).filter(Boolean); if (!van.length) continue;
    const quienes = new Set(van.map(clave)), escritos = new Set(crudos.map(clave));
    cab.forEach((c, j) => {
      if (!limpio(c)) return;
      const l = filas.map((f) => limpio(f[j])).filter(Boolean), suyos = l.map((t) => leer(t)).filter(Boolean).map(clave), unicos = new Set(suyos); if (!suyos.length) return;
      const comunes = [...unicos].filter((x) => quienes.has(x)).length; if (!comunes) return;
      const repite = 1 - unicos.size / suyos.length; if (repite > 0.2) return; // en la otra base cada caso va una vez
      out.push({ j, columna: limpio(c), variable: v.id, comunes, registros: van.length, unidos: van.filter((x) => unicos.has(clave(x))).length, distintos: unicos.size, iguales: l.filter((t) => escritos.has(clave(t))).length });
    });
  }
  return out.sort((a, b) => b.unidos / b.registros - a.unidos / a.registros || b.comunes - a.comunes || b.iguales - a.iguales);
}
/** Añade una relación con las preguntas elegidas. variables: ya armadas, sin base. */
export function conBase(e, { nombre, uno, varios, liga, prefijo = "", cifras = 0, variables, fuente }) {
  const usados = [...e.variables, ...e.indicadores, ...basesDe(e)].map((x) => x.id), id = idDesde(nombre, usados), base = { id, nombre: limpio(nombre), uno: limpio(uno), varios: limpio(varios), liga, prefijo, cifras, fuentes: [] };
  const cual = new Map(variables.map((v) => { const n = idDesde(v.id, usados); usados.push(n); return [v.id, n]; })), propias = variables.map((v) => ({ ...v, id: cual.get(v.id), base: id, seccion: undefined, si: null }));
  const con = { ...e, bases: [...basesDe(e), base], variables: [...e.variables, ...propias] };
  return { base, cual, cambio: { bases: con.bases, variables: con.variables }, e: con, ...(fuente && ponerFuente(con, base, fuente)) };
}
/** La fuente de una base lleva su propio id, que no repite el de ninguna otra. */
export function ponerFuente(e, b, f, reemplaza) {
  const ids = [...e.fuentes, ...basesDe(e).flatMap((x) => x.fuentes)].map((x) => x.id), nueva = { ...f, id: reemplaza ?? idDesde(`${b.id} ${f.nombre}`, ids), medicion: aparteDe(b) };
  return { fuente: nueva, bases: basesDe(e).map((x) => (x.id !== b.id ? x : { ...x, columnas: undefined, fuentes: reemplaza ? x.fuentes.map((y) => (y.id === reemplaza ? nueva : y)) : [...x.fuentes, nueva] })) };
}
/** Lee el archivo de una base con las columnas ya elegidas. columnas: { [id de variable]: número de columna } */
export const leerDeBase = (e, b, armar, { hoja, columnas, nombre, archivo, cargada }) => armar(comoEstudio(e, b), { hoja, columnas, nombre, archivo, medicion: aparteDe(b), pregunta: "igual", cargada });
/** Con el estudio y lo que se sabe de cada columna, crea la base con sus preguntas y sus registros. codigo: número de la columna con el código. nueva: pregunta que se añade al registro para llevar ese código */
export function relacionarArchivo(e, armar, { nombre, uno, varios, liga, nueva, codigo, variables, columnas, hoja, archivo, archivoNombre, cargada }) {
  const x = nueva ? { ...e, variables: [...e.variables, nueva] } : e, v = variableDe(x, nueva ? nueva.id : liga), forma = v.clase === "codigo" ? { prefijo: v.prefijo ?? "", cifras: v.cifras ?? 0 } : {};
  const r = conBase(x, { nombre, uno, varios, liga: v.id, ...forma, variables }), f = leerDeBase(r.e, r.base, armar, { hoja, nombre: archivoNombre, archivo, cargada, columnas: { [llaveDe(r.base)]: codigo, ...Object.fromEntries(Object.entries(columnas).filter(([id]) => r.cual.has(id)).map(([id, j]) => [r.cual.get(id), j])) } }), { bases } = ponerFuente(r.e, r.base, f);
  return { base: r.base, fuente: f, cambio: { bases, variables: r.e.variables } };
}
/** La pregunta que un registro necesita para decir a quién corresponde, cuando todavía no la tiene. */
export const preguntaDeCodigo = (e, uno, forma) => ({ id: idDesde(`codigo ${uno}`, [...e.variables, ...e.indicadores, ...basesDe(e)].map((x) => x.id)), clase: "codigo", enlaza: true, nombre: `Código de ${limpio(uno)}`, pregunta: `Código de ${limpio(uno)}`, ayuda: "", prefijo: forma?.prefijo ?? "", cifras: forma?.cifras ?? 0 });
/** Qué usa algo de una base, para no quitarla sin saberlo. */
export function usosDeBase(e, b) {
  const suyas = new Set(variablesDeBase(e, b).map((v) => v.id)), en = (l) => l.some((id) => suyas.has(id));
  return [...usanBase(e, b).map((n) => `"${n}"`), ...e.variables.filter((v) => !v.base && en([...dependeDe(e, v), ...[v.si, ...(v.ademas ?? [])].filter(Boolean).flatMap((c) => (c.o ?? [c]).map((x) => x.v))])).map((v) => `"${nombreVariable(v)}"`)];
}
/** El estudio sin esa base, sus preguntas y lo que se decidió sobre ella. La pregunta que lleva el código se queda: tiene sus respuestas. */
export function sinBase(e, b) {
  const suyas = new Set(variablesDeBase(e, b).map((v) => v.id)), fuentes = new Set((basesDe(e).find((x) => x.id === b.id) ?? b).fuentes.map((f) => f.id)), sin = (o, f) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => !f(k)));
  return { bases: basesDe(e).filter((x) => x.id !== b.id), variables: e.variables.filter((v) => !suyas.has(v.id)), valores: sin(e.valores, (k) => fuentes.has(k.split("|")[1])), repetidos: sin(e.repetidos, (k) => k.startsWith(`${aparteDe(b)}|`)), sueltos: sin(e.sueltos, (k) => k.startsWith(`${b.id}|`)), ...(e.reglas && { reglas: e.reglas.filter((r) => ![r.a, r.b, r.si?.v, r.debe?.v].some((v) => suyas.has(v))) }) };
}
/** Las variables e indicadores que usan algo de una base, para decirlo antes de quitarla. */
export function usanBase(e, b) {
  const suyas = new Set(variablesDeBase(e, b).map((v) => v.id));
  return e.indicadores.filter((i) => [...i.cond, ...i.base].some((c) => suyas.has(c.v)) || suyas.has(i.num) || suyas.has(i.den)).map((i) => limpio(i.nombre) || "Indicador sin nombre");
}
/** "Personas, por Código de persona". */
export const relacionEnTexto = (e, b) => `${b.nombre}, por ${nombreVariable(variableDe(e, b.liga) ?? identificacion(e))}`;
