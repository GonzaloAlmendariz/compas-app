// Cambios al estándar desde el constructor: unir, retirar y ordenar variables. Funciones puras.
import { conCitas } from "./citas.js";
import { enListas, proponerLugares, sinLista } from "./listas.js";
import { partes } from "./especificar.js";
import { clave, idDesde, limpio } from "../util.js";
import { ORIGENES, conTipo, porCondiciones, esMediana, esFecha, fechasDe, NOMBRE, RESERVADOS, bloqueada, conOpciones, conSaltos, esConteo, esTotal, esNumero, dependeDe, deOtraBase, nombreIndicador, nombreVariable, saltosDe, sale, seccionDe, usos, variableDe } from "./estandar.js";
import { TIEMPOS, aSerie } from "./fechas.js";
import { enRegla } from "./reglas.js";
import { lugarDe } from "./control.js";
import { registroEn } from "./registro.js";
import { renombrarEnTableros, renombrarRespuesta } from "./tableros-guardados.js";

let serie = 0;
export const idCondicion = () => `c${Date.now().toString(36)}${serie++}`;
export const condicionNueva = (v) => (conOpciones(v) ? { id: idCondicion(), v: v.id, vals: [] } : { id: idCondicion(), v: v.id, op: ">=", n: null });

/** Condición que abre una pregunta o una sección, todavía sin respuesta. */
export const saltoNuevo = (v) => { const { id, ...c } = condicionNueva(v); return c; };
/** Aplica un cambio a toda condición del estándar: las que abren preguntas y secciones, y las de los indicadores. */
const enCondiciones = (e, f) => ({ ...e, variables: e.variables.map((v) => (v.si ? conSaltos(v, saltosDe(v).map(f).filter(Boolean)) : v)).map((v) => (esConteo(v) ? { ...v, cuentan: v.cuentan.map(f).filter(Boolean) } : v)), ...(e.secciones && { secciones: e.secciones.map((x) => (x.si ? conSaltos(x, saltosDe(x).map(f).filter(Boolean)) : x)) }), ...(e.control && { control: e.control.map((x) => (x.si ? conSaltos(x, saltosDe(x).map(f).filter(Boolean)) : x)) }),
  indicadores: e.indicadores.map((i) => ({ ...i, cond: i.cond.map(f).filter(Boolean), base: i.base.map(f).filter(Boolean) })),
  ...(e.reglas && { reglas: e.reglas.map((r) => (r.tipo === "implica" ? { ...r, si: r.si && f(r.si), debe: r.debe && f(r.debe) } : r)) }) });

/** Une una variable a un indicador en el lugar que le toca. { indicador, condicion } o { motivo } si no se puede. */
export function conectar(e, i, id, lugar) {
  const v = variableDe(e, id);
  if (esFecha(v)) return { motivo: `"${nombreVariable(v)}" es una fecha. Se usa en un cálculo del tiempo entre dos fechas` };
  if (v.clase === "codigo") return { motivo: "El código identifica al registro y no se calcula" };
  if (lugar === "base" || (porCondiciones(i) && lugar !== "num" && lugar !== "den")) {
    const c = condicionNueva(v), en = lugar === "base" ? "base" : "cond";
    const ya = i[en].find((x) => x.v === id);
    return ya ? { indicador: i, condicion: ya.id } : { indicador: { ...i, [en]: [...i[en], c] }, condicion: c.id };
  }
  if (!esNumero(v)) return { motivo: `"${nombreVariable(v)}" no es numérica. Un ${i.tipo === "razon" ? "total" : esMediana(i) ? "indicador de mediana" : i.tipo === "suma" ? "indicador de suma" : "promedio"} necesita números` };
  const en = lugar ?? (i.tipo === "razon" && i.num ? "den" : "num");
  return { indicador: { ...i, [en]: id } };
}

/** Retira una variable y todo lo que apuntaba a ella. */
export function retirarVariable(e, id) {
  const fuera = new Set([id, ...e.variables.filter((v) => !esConteo(v) && !esTotal(v) && dependeDe(e, v).includes(id)).map((v) => v.id)]), x = enCondiciones(e, (c) => (fuera.has(c.v) ? null : c));
  const van = new Set(e.variables.filter((v) => !fuera.has(v.id) && v.clase !== "calculada" && !v.resume).map((v) => v.id));
  return { ...x, ...(x.control && { control: x.control.map((c) => (fuera.has(c.de) ? (({ de: _, ...y }) => ({ ...y, ...lugarDe(c, e.variables, van) }))(c) : c)) }), ...(e.repeticiones && { repeticiones: e.repeticiones.filter((r) => !fuera.has(r.veces)).map((r) => ({ ...r, preguntas: r.preguntas.map((p) => (fuera.has(p.nace?.hasta) ? { ...p, nace: { ...p.nace, hasta: null } } : p)) })) }), ...(e.reglas && { reglas: e.reglas.filter((r) => !enRegla(r).some((v) => fuera.has(v))) }), variables: x.variables.filter((v) => !fuera.has(v.id)).map((v) => (fuera.has(v.segun) ? sinLista(v) : esTotal(v) ? { ...v, suman: v.suman.filter((y) => !fuera.has(y)), ...(v.pesos && { pesos: Object.fromEntries(Object.entries(v.pesos).filter(([y]) => !fuera.has(y))) }) } : v)), ...(e.bases && { bases: e.bases.filter((b) => !fuera.has(b.liga)) }), indicadores: x.indicadores.map((i) => ({ ...i, num: fuera.has(i.num) ? null : i.num, den: fuera.has(i.den) ? null : i.den, ...(fuera.has(i.distintos) && { distintos: undefined }) })) };
}
export function retirarOpcion(e, id, valorOpcion) {
  const x = enCondiciones(e, (c) => (c.v === id && c.vals ? { ...c, vals: c.vals.filter((y) => y !== valorOpcion) } : c));
  return { ...x, variables: enListas(x.variables, id, (y) => (y === valorOpcion ? null : y)).map((v) => (v.id === id ? { ...v, opciones: v.opciones.filter((o) => o.valor !== valorOpcion) } : v)) };
}

/** Pone las opciones escritas como una lista, una por línea. Un texto que ya estaba conserva su nombre en Kobo, uno distinto en el mismo lugar es un cambio de texto, y lo que ya no está se retira. */
export function opcionesDesdeLista(e, id, textos) {
  const v = variableDe(e, id), libre = !bloqueada(e, id), vistos = new Set(), lista = textos.map(limpio).filter((t) => { const k = clave(t); if (!k || vistos.has(k)) return false; vistos.add(k); return true; });
  const de = lista.map((t) => v.opciones.find((o) => clave(o.rotulo) === clave(t)));
  lista.forEach((_, k) => { const o = v.opciones[k]; if (!de[k] && o && !de.includes(o)) de[k] = o; });
  let x = v.opciones.filter((o) => !de.includes(o)).reduce((y, o) => retirarOpcion(y, id, o.valor), e);
  const usados = de.filter((o, k) => o && (!libre || clave(o.rotulo) === clave(lista[k]))).map((o) => o.valor), cambia = new Map();
  const opciones = lista.map((rotulo, k) => { const o = de[k]; if (o && usados.includes(o.valor)) return { ...o, rotulo }; const valor = idDesde(rotulo, usados); usados.push(valor); if (o) cambia.set(o.valor, valor); return { ...o, valor, rotulo }; });
  x = enCondiciones(x, (c) => (c.v === id && c.vals ? { ...c, vals: c.vals.map((y) => cambia.get(y) ?? y) } : c));
  return { ...x, variables: enListas(x.variables, id, (y) => cambia.get(y) ?? y).map((y) => (y.id === id ? { ...y, opciones } : y)) };
}
const nombreLibre = (nombre, usados) => { const base = limpio(nombre).replace(/ \(copia(?: \d+)?\)$/, ""); for (let n = 1; ; n++) { const t = `${base} (copia${n > 1 ? ` ${n}` : ""})`; if (!usados.includes(t)) return t; } };
/** Copia de una variable, junto a la original. */
export function duplicarVariable(e, id) {
  const v = variableDe(e, id), { cruce, ...x } = structuredClone(v), copia = { ...x, id: idDesde(v.id, [...e.variables, ...e.indicadores].map((y) => y.id)), nombre: nombreLibre(nombreVariable(v), e.variables.map((y) => y.nombre)) };
  return { copia, variables: poner(e.variables, e.variables.indexOf(v) + 1, copia) };
}
export function duplicarIndicador(e, id) {
  const i = e.indicadores.find((x) => x.id === id), otras = (l) => l.map((c) => ({ ...structuredClone(c), id: idCondicion() }));
  const copia = { ...i, id: indicadorNuevo(e).id, nombre: nombreLibre(nombreIndicador(i), e.indicadores.map((y) => y.nombre)), cond: otras(i.cond), base: otras(i.base) };
  return { copia, indicadores: poner(e.indicadores, e.indicadores.indexOf(i) + 1, copia) };
}

// ---------- Orden y secciones ----------
/** Preguntas anteriores que pueden decidir si esta se hace, o si se abre una sección. */
export const posiblesSaltos = (e, id) => anteriores(e, e.variables.findIndex((v) => v.id === id)).filter((v) => !v.base && !esFecha(v) && !sale(e, v.id, id));
export const saltosDeSeccion = (e, id) => { const k = e.variables.findIndex((v) => v.seccion === id); return anteriores(e, k < 0 ? e.variables.length : k).filter((v) => !e.variables.some((x) => x.seccion === id && sale(e, v.id, x.id))); };
const anteriores = (e, k) => e.variables.slice(0, k).filter((v) => v.clase !== "codigo" && !deOtraBase(e, v));

/** Dependencias que el orden no respeta: [la que depende, de quién]. */
function rotas(e) {
  const lugar = new Map(e.variables.map((v, k) => [v.id, k]));
  return e.variables.flatMap((v) => [...[...saltosDe(v), ...saltosDe(seccionDe(e, v))].map((c) => c.v), ...dependeDe(e, v), v.segun].filter((x) => x && lugar.get(x) >= lugar.get(v.id)).map((x) => [v.id, x]));
}
/** Una sección va entera donde aparece su primera pregunta. */
function juntar(variables) {
  const juntas = [];
  for (const v of variables) if (!juntas.includes(v)) juntas.push(v, ...(v.seccion ? variables.filter((x) => x !== v && x.seccion === v.seccion) : []));
  return juntas;
}
const cuenta = (v) => v.clase === "calculada" || Boolean(v.resume);
/** Un cálculo no se pregunta: si un cambio de orden lo deja antes de sus datos, pasa a ir después del último. Fuera de su sección solo si ella no tiene condición. */
function acomodar(e, variables) {
  let l = juntar(variables);
  for (let k = l.length * 2; k; k--) {
    const v = l.find((x, n) => cuenta(x) && dependeDe(e, x).some((d) => l.findIndex((y) => y.id === d) > n)); if (!v) break;
    const ultima = l.findLast((x) => dependeDe(e, v).includes(x.id)), afuera = (ultima.seccion ?? null) !== (v.seccion ?? null); if (afuera && saltosDe(seccionDe(e, v)).length) break;
    const resto = sin(l, v), tras = afuera && ultima.seccion ? resto.findLast((x) => x.seccion === ultima.seccion) : ultima;
    l = juntar(poner(resto, resto.indexOf(tras) + 1, afuera ? { ...v, seccion: null } : v));
  }
  return l;
}
/** El orden nuevo, con cada sección junta, o el motivo que lo impide. */
function probar(e, variables) {
  const juntas = acomodar(e, variables), antes = new Set([...rotas(e), ...rotas({ ...e, variables: juntar(e.variables) })].map(String)), mal = rotas({ ...e, variables: juntas }).find((x) => !antes.has(String(x)));
  return mal ? { motivo: `"${nombreVariable(variableDe(e, mal[0]))}" depende de "${nombreVariable(variableDe(e, mal[1]))}"` } : { variables: juntas };
}
const sin = (lista, ...x) => lista.filter((y) => !x.includes(y));
const poner = (lista, k, ...x) => [...lista.slice(0, k), ...x, ...lista.slice(k)];
const FUERA = "El código identifica al registro y va fuera de las secciones";
/** Mueve una pregunta un lugar. Al pasar el borde de una sección entra en ella o sale. { variables } o { motivo } */
export function mover(e, id, paso) {
  const u = usos(e), v = variableDe(e, id), lista = e.variables.filter((x) => Boolean(u.get(x.id).length) === Boolean(u.get(id).length) && (x === v || cuenta(v) || !cuenta(x))), o = lista[lista.indexOf(v) + paso], de = v.seccion ?? null, a = o?.seccion ?? null;
  if (!o && !de) return { motivo: paso < 0 ? "Es la primera" : "Es la última" };
  if (a && v.clase === "codigo") return { motivo: FUERA };
  if (de !== a) return probar(e, e.variables.map((x) => (x === v ? { ...v, seccion: a } : x)));
  const resto = sin(e.variables, v);
  return probar(e, poner(resto, resto.indexOf(o) + (paso > 0 ? 1 : 0), v));
}
export const motivoMover = (e, id, paso) => mover(e, id, paso).motivo ?? "";
/** Lleva una pregunta a otra sección, o fuera de todas con null. */
export function llevar(e, id, seccion) {
  const v = variableDe(e, id), x = { ...v, seccion }, resto = sin(e.variables, v), grupo = resto.filter((y) => y.seccion && y.seccion === (seccion ?? v.seccion));
  if (v.clase === "codigo" && seccion) return { motivo: FUERA };
  if (!grupo.length) return probar(e, e.variables.map((y) => (y === v ? x : y)));
  const r = probar(e, poner(resto, resto.indexOf(grupo.at(-1)) + 1, x));
  return r.motivo ? probar(e, poner(resto, resto.indexOf(grupo[0]), x)) : r;
}
/** Lleva varias a la vez al final de una sección, o junto a la suya si salen de todas. En el orden que ya tenían. */
export function llevarJuntas(e, ids, seccion) {
  const van = e.variables.filter((v) => ids.includes(v.id) && (v.seccion ?? null) !== seccion), x = van.map((v) => ({ ...v, seccion })), resto = sin(e.variables, ...van), k = seccion ? resto.findLastIndex((v) => v.seccion === seccion) : -1;
  return probar(e, k < 0 ? e.variables.map((v) => x[van.indexOf(v)] ?? v) : poner(resto, k + 1, ...x));
}
/** Mueve una sección entera, sobre la sección o la pregunta vecina. */
export function moverSeccion(e, id, paso) {
  const grupo = e.variables.filter((v) => v.seccion === id), resto = sin(e.variables, ...grupo), preguntas = e.variables.filter((v) => v.seccion || !cuenta(v)), k = preguntas.indexOf(paso < 0 ? grupo[0] : grupo.at(-1)), o = grupo.length ? preguntas[k + paso] : null;
  if (!o) return { motivo: grupo.length ? (paso < 0 ? "Es la primera" : "Es la última") : "No tiene preguntas" };
  const vecinos = o.seccion ? resto.filter((v) => v.seccion === o.seccion) : [o];
  return probar(e, poner(resto, paso < 0 ? resto.indexOf(vecinos[0]) : resto.indexOf(vecinos.at(-1)) + 1, ...grupo));
}
/** Pone una pregunta junto a otra, en la sección de esa otra. El destino "s:id" es la cabeza de una sección: queda como su primera pregunta. */
export function colocar(e, id, destino, lado) {
  const v = variableDe(e, id), enSeccion = destino.startsWith("s:") && destino.slice(2), grupo = enSeccion ? e.variables.filter((x) => x.seccion === enSeccion && x !== v) : [];
  if (enSeccion && !grupo.length) return v.seccion === enSeccion ? { variables: e.variables } : llevar(e, id, enSeccion);
  const o = enSeccion ? grupo[0] : variableDe(e, destino), seccion = o.seccion ?? null, resto = sin(e.variables, v);
  if (seccion && v.clase === "codigo") return { motivo: FUERA };
  return probar(e, poner(resto, resto.indexOf(o) + (lado === "despues" && !enSeccion ? 1 : 0), (v.seccion ?? null) === seccion ? v : { ...v, seccion }));
}
/** Pone una sección entera antes o después de otra sección o de una pregunta suelta. */
export function colocarSeccion(e, id, destino, lado) {
  const grupo = e.variables.filter((v) => v.seccion === id), resto = sin(e.variables, ...grupo), otra = destino.startsWith("s:") ? destino.slice(2) : variableDe(e, destino)?.seccion, vecinos = otra ? resto.filter((v) => v.seccion === otra) : [variableDe(e, destino)];
  if (otra === id) return { variables: e.variables };
  if (!grupo.length || !vecinos.length) return { motivo: "La sección no tiene preguntas" };
  return probar(e, poner(resto, lado === "antes" ? resto.indexOf(vecinos[0]) : resto.indexOf(vecinos.at(-1)) + 1, ...grupo));
}
export const seccionNueva = (e) => ({ id: idDesde("seccion 1", (e.secciones ?? []).map((s) => s.id)), nombre: "", si: null });
/** Quita la sección y conserva sus preguntas. */
export const retirarSeccion = (e, id) => ({ secciones: e.secciones.filter((s) => s.id !== id), variables: e.variables.map((v) => (v.seccion === id ? { ...v, seccion: null } : v)) });

/** Lleva a otra medición sus fuentes, las previstas y lo que ya se decidió sobre sus registros repetidos. */
export const pasarMedicion = (e, de, a) => ({ fuentes: e.fuentes.map((x) => (x.medicion === de ? { ...x, medicion: a } : x)), ...(e.pedidos && { pedidos: e.pedidos.map((x) => (x.medicion === de ? { ...x, medicion: a } : x)) }),
  repetidos: Object.fromEntries(Object.entries(e.repetidos).map(([k, d]) => [k.startsWith(`${de}|`) ? `${a}${k.slice(de.length)}` : k, d])) });

/** Columna de un indicador nuevo: i_1, i_2, la primera sin usar. */
export const columnaLibre = (usados) => { let n = 1; while (usados.includes(`i_${n}`)) n++; return `i_${n}`; };
export const indicadorNuevo = (e) => ({ id: columnaLibre([...e.indicadores, ...e.variables].map((x) => x.id)), nombre: "", origen: "Equipo técnico", meta: null, tipo: "porcentaje", une: "todas", cond: [], base: [], num: null, den: null });
/** Un indicador sin empezar, como el de un estudio nuevo. Deja su lugar al primero que se añade. */
export const sinContenido = (i) => !i.nombre.trim() && !i.cond.length && !i.base.length && !i.num && !i.den;
/** Añade los indicadores de una matriz ajena, sin variables todavía. Un estudio nuevo dice "hogar" hasta saber de qué trata: lo dicen los nombres. */
export function conMatriz(e, lista) {
  const indicadores = e.indicadores.filter((i) => !sinContenido(i));
  for (const { nombre, tipo, meta, sentido, definicion } of lista) indicadores.push({ ...indicadorNuevo({ ...e, indicadores }), id: columnaPara({ ...e, indicadores }, nombre), nombre, ...conTipo({}, tipo), meta, origen: ORIGENES[1], ...(sentido && { sentido }), ...(definicion && { definicion }) });
  const trata = e.uno === "hogar" && e.variables.length === 1 && !e.indicadores.some((i) => !sinContenido(i)) ? registroEn(...lista.map((i) => i.nombre)) : null;
  return { indicadores, ...trata };
}
/** Nombre de columna que sale del nombre de una variable. */
export const columnaPara = (e, nombre) => { const usados = [...e.variables, ...e.indicadores].map((v) => v.id), id = idDesde(nombre, usados); return NOMBRE.test(id) && !RESERVADOS.test(id) ? id : idDesde(`v ${nombre}`, usados); };
export function variableNueva(e, clase) {
  if (clase === "conteo") return { ...variableNueva(e, "texto"), clase: "calculada", op: "cuenta", cuentan: [] };
  if (clase === "total") return { ...variableNueva(e, "texto"), clase: "calculada", op: "total", suman: [], unidad: "" };
  if (clase === "resumen") { const r = e.repeticiones[0]; return { ...variableNueva(e, "entero"), maximo: variableDe(e, r.veces).maximo, resume: { grupo: r.id, que: "cumplen", si: [] } }; }
  if (clase === "fecha") return { ...variableNueva(e, "texto"), clase: "entero", fecha: true, minimo: aSerie("1920-01-01"), maximo: aSerie(`${new Date().getFullYear()}-12-31`) };
  if (clase === "tiempo") { const [a, b] = fechasDe(e); return { ...variableNueva(e, "texto"), clase: "calculada", op: "dias", a: a?.id ?? null, b: b?.id ?? null, unidad: TIEMPOS.dias }; }
  const n = e.variables.filter(esNumero), base = { id: idDesde("variable", [...e.variables, ...e.indicadores].map((v) => v.id)), nombre: "", clase, pregunta: "", ayuda: "" };
  return clase === "opciones" || clase === "multiple" ? { ...base, opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] } : clase === "entero" ? { ...base, minimo: 0, maximo: 100, unidad: "", tramos: [0] } : clase === "texto" ? base : { ...base, a: n[0].id, op: "div", b: n[1]?.id ?? null, unidad: "" };
}
/** Pasa una pregunta de una a varias opciones, o al revés. Con varias no hay cruce, porque un registro caería en dos categorías. */
export function normalizarClase(e, id, clase) {
  const x = enCondiciones(e, (c) => { if (c.v !== id || clase === "multiple") return c; const { todas, ...y } = c; return y; });
  return { ...x, variables: x.variables.map((v) => (v.segun === id && clase === "multiple" ? sinLista(v) : v)).map((v) => (v.id !== id ? v : { ...v, clase, cruce: clase === "multiple" ? false : v.cruce, opciones: clase === "multiple" ? v.opciones : v.opciones.map(({ sola, ...o }) => o) })).map((v) => { if (v.id !== id || clase === "multiple") return v; const { tope: _, mensaje: __, ...y } = v; return y; }) };
}
/** Cambia el nombre de una variable y todo lo que la usa. */
export function renombrar(e, antes, id) {
  const n = (x) => (x === antes ? id : x), x = enCondiciones(conCitas(e, (y) => (y === antes ? `\${${id}}` : undefined)), (c) => ({ ...c, v: n(c.v) }));
  return { ...x, ...(x.tableros && { tableros: renombrarEnTableros(x.tableros, antes, id) }), ...(x.bases && { bases: x.bases.map((b) => ({ ...b, liga: n(b.liga), ...(b.columnas && { columnas: Object.fromEntries(Object.entries(b.columnas).map(([v, c]) => [n(v), c])) }) })) }), ...(x.control && { control: x.control.map((c) => (c.de ? { ...c, de: n(c.de) } : c)) }), ...(x.repeticiones && { repeticiones: x.repeticiones.map((r) => ({ ...r, veces: n(r.veces), preguntas: r.preguntas.map((p) => (p.nace ? { ...p, nace: { ...p.nace, hasta: n(p.nace.hasta) } } : p)) })) }), ...(x.reglas && { reglas: x.reglas.map((r) => (r.tipo === "comparar" ? { ...r, a: n(r.a), b: n(r.b) } : r)) }), variables: x.variables.map((v) => ({ ...v, id: n(v.id), ...(v.segun && { segun: n(v.segun) }), ...(v.clase === "calculada" && { a: n(v.a), b: n(v.b) }), ...(esTotal(v) && { suman: v.suman.map(n), ...(v.pesos && { pesos: Object.fromEntries(Object.entries(v.pesos).map(([y, w]) => [n(y), w])) }) }) })), indicadores: x.indicadores.map((i) => ({ ...i, num: n(i.num), den: n(i.den), ...(i.distintos && { distintos: n(i.distintos) }) })), ...(x.equivalencias && { equivalencias: x.equivalencias.map((y) => ({ ...y, v: n(y.v) })) }) };
}
/** Cambia el nombre en Kobo de una opción y las condiciones que la piden. */
export const renombrarOpcion = (e, variable, antes, valor) => enCondiciones({ ...e, ...(e.tableros && { tableros: renombrarRespuesta(e.tableros, variable, antes, valor) }), variables: enListas(e.variables, variable, (y) => (y === antes ? valor : y)), ...(e.equivalencias && { equivalencias: e.equivalencias.map((x) => (x.v === variable ? { ...x, valor: x.valor.split(" ").map((y) => (y === antes ? valor : y)).join(" ") } : x)) }) }, (c) => (c.v === variable && c.vals ? { ...c, vals: c.vals.map((y) => (y === antes ? valor : y)) } : c));

/** Una respuesta que apareció en los datos pasa a la lista: { variables, valor }. Va antes de "Otro" y de las que no se combinan. Si ya estaba, se usa esa. En una lista que depende de otra, toma el lugar que más la acompaña en sus registros. */
export function respuestaNueva(e, id, texto, registros = []) {
  const v = variableDe(e, id), crudo = limpio(texto), rotulo = crudo.replace(/^\p{Ll}/u, (l) => l.toUpperCase()), ya = v.opciones.find((o) => clave(o.rotulo) === clave(rotulo)); if (ya) return { variables: e.variables, valor: ya.valor };
  const valor = idDesde(rotulo, v.opciones.map((o) => o.valor)), k = v.opciones.findIndex((o) => o.especifica || o.sola), i = k < 0 ? v.opciones.length : k;
  let n = { ...v, opciones: [...v.opciones.slice(0, i), { valor, rotulo }, ...v.opciones.slice(i)] };
  if (v.segun) n = proponerLugares(n, registros.map((r) => ({ valores: { ...r.valores, [id]: valor } })));
  return { variables: e.variables.map((x) => (x.id === id ? n : x)), valor };
}
/** Lo que se añadiría a la lista: lo escrito en "Otro: ¿cuál?" o el texto completo. */
export const textoNuevo = (v, crudo, lee) => limpio(partes(v, crudo, lee)?.texto || crudo);
