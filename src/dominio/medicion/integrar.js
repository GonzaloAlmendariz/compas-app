// Varias hojas que miden lo mismo con columnas distintas: propone qué columnas son la misma pregunta y arma un solo estándar. Funciones puras.
//
// 1. Dos columnas son la misma pregunta si se llaman igual, si sus nombres se parecen o si traen las mismas respuestas. Solo la primera razón no deja duda: las demás se marcan para que una persona las confirme.
// 2. Si una columna se parece por igual a dos, no se elige ninguna. Dos columnas de una misma hoja nunca son la misma pregunta.
// 3. Ninguna columna se descarta sin decirlo: lo que está en una sola hoja también se ofrece.
// 4. Las respuestas que dicen lo mismo de otra forma ("H" y "Hombre") no se unen solas. Quedan propuestas para Revisión.
import { clave, limpio } from "../util.js";
import { UNIDAD, factorEntre, unidadEn, unidadEnTexto } from "./ajustes.js";
import { diceCodigo, opcionesDe, proponerColumnas, sinMayusculas, variablesDesde } from "./desde-hoja.js";
import { diceSinDato, proponerOpcion } from "./ordenar.js";

const MENORES = new Set(["del", "los", "las", "por", "para", "con", "que", "una", "uno", "sus"]), VACIAS = /^(cual|cuant[oa]s?|como|donde|cuando|quien|tiene|hay|este|esta|fue|son|nombre|dato|total|numero|nro|fecha)$/;
// Palabras que en una hoja de registro casi siempre preguntan lo mismo
const IGUALES = [["sexo", "genero"], ["edad", "anos"], ["comunidad", "localidad", "centro_poblado", "caserio"], ["observacion", "comentario", "nota"], ["celular", "telefono"], ["asistente", "participante"], ["kilo", "kg"], ["litro", "lt"]];
const IGUAL = new Map(IGUALES.flatMap((l) => l.map((x) => [x, l[0]]))), raiz = (x) => x.replace(/(?<=[^aeiou])es$|s$/, "").replace(/(?<=\p{L}{5}[ai])d[oa]$/u, ""); // "cosechados" y "cosecha"
export const palabrasDe = (t, sinonimos = true) => [...new Set(clave(t).replace(/centro poblado/g, "centro_poblado").split(/[^\p{L}\d_]+|_(?!poblado)/u).filter((x) => x.length > 2 && !MENORES.has(x)).map((x) => (!sinonimos ? raiz(x) : x === "anos" ? "edad" : IGUAL.get(raiz(x)) ?? raiz(x))))].sort();

/** Lo que se compara de una columna. */
function rasgos(c) {
  const u = unidadEn(c.pregunta || c.columna), texto = u && c.clase !== "codigo" ? u.resto || c.nombre : c.nombre, w = palabrasDe(texto);
  return { k: clave(c.nombre), dice: palabrasDe(texto, false).join(" "), w: w.length ? w : palabrasDe(c.nombre), fuertes: w.filter((x) => !VACIAS.test(x)), unidad: u?.unidad ?? null, valores: new Set(c.opciones.filter((x) => !diceSinDato(x)).map(clave)) };
}
const GENERICAS = /^(si|no|ns|nr|no sabe|no responde|otros?|ningun[oa]?|na|n\/a|x|1|0)$/;
const clases = (c) => (c.clase === "codigo" ? ["codigo"] : c.posibles.filter((x) => x !== "codigo")), serias = (c, d) => (c.clase === "fecha" || d.clase === "fecha" ? c.clase === d.clase : true);
/** "Fecha de visita" y "Fecha visita", o "Edad" y "Edad en años". En otra unidad se confirma. */
const mismoNombre = (x, y) => x.k === y.k || (x.dice !== "" && x.dice === y.dice && (!x.unidad || !y.unidad || x.unidad === y.unidad));
/** Cuánto se parecen dos columnas: { n: 0 a 1, por: "nombre" | "parecido" | "contenido" } */
export function parecido(a, b) {
  const [c, x] = [a.c, a.r], [d, y] = [b.c, b.r], comunes = clases(c).some((k) => clases(d).includes(k));
  if (c.clase === "codigo" || d.clase === "codigo") return c.clase !== d.clase ? { n: 0 } : { n: 1, por: mismoNombre(x, y) || (c.forma.prefijo && c.forma.prefijo === d.forma.prefijo) ? "nombre" : "parecido" };
  if (!serias(c, d)) return { n: 0 };
  const nombre = x.k === y.k ? 1 : x.w.length && x.w.length === y.w.length && x.w.every((w) => y.w.includes(w)) ? 0.95 : (() => {
    const hay = x.fuertes.filter((w) => y.fuertes.includes(w)).length; if (!hay) return 0; const corto = Math.min(x.fuertes.length, y.fuertes.length), largo = Math.max(x.fuertes.length, y.fuertes.length);
    return hay === corto ? 0.65 + 0.25 * (hay / largo) : 0.8 * (hay / (x.fuertes.length + y.fuertes.length - hay));
  })();
  if (!comunes) return nombre === 1 ? { n: 0.8, por: "parecido" } : { n: 0 };
  const propias = [...x.valores].filter((t) => !GENERICAS.test(t)), iguales = propias.filter((t) => y.valores.has(t)).length, menos = Math.min(propias.length, [...y.valores].filter((t) => !GENERICAS.test(t)).length), contenido = iguales > 1 && menos ? 0.75 * (iguales / menos) : 0;
  return nombre >= contenido ? { n: Math.min(1, nombre + 0.1 * contenido), por: mismoNombre(x, y) ? "nombre" : "parecido" } : { n: Math.min(1, contenido + 0.1 * nombre), por: "contenido" };
}
const MINIMO = 0.55, MARGEN = 0.04;
/** Columnas que pueden ser una pregunta. Las que la app no marcaba, como un texto libre, solo entran si otra hoja trae una con el mismo nombre. */
const entra = (c) => c.usar || (c.clase === "fecha" && !c.aviso && !/nacim|nacio/i.test(c.columna));

/**
 * @param tablas [{ cols: lo que da proponerColumnas }]
 * @param antes grupos ya decididos. Las tablas que están en ellos no se vuelven a proponer
 * @param nuevas las tablas por ubicar cuando hay grupos decididos
 * @returns [{ id, usar, partes: { [tabla]: { j, por } } }], primero lo que comparten más hojas
 */
export function agrupar(tablas, antes = [], nuevas = tablas.map((_, k) => k)) {
  const todas = tablas.map((t, k) => t.cols.map((c) => ({ k, c, r: rasgos(c) }))), orden = [...nuevas].sort((a, b) => tablas[b].cols.filter(entra).length - tablas[a].cols.filter(entra).length || a - b), grupos = antes.map((g) => ({ antes: g, l: Object.entries(g.partes).flatMap(([k, p]) => todas[k].filter((x) => x.c.j === p.j)), por: {} })).filter((g) => g.l.length || g.antes.nueva);
  for (const k of orden) {
    const suyas = todas[k].filter((x) => x.c.posibles.length && x.c.aviso !== "Posible dato personal" && x.c.aviso !== "Número de fila"), pares = [];
    for (const x of suyas) for (const g of grupos) { if (!g.l.length) continue; const l = g.l.map((y) => parecido(x, y)).sort((a, b) => b.n - a.n)[0]; if (l.n >= MINIMO && (entra(x.c) || l.n === 1)) pares.push({ x, g, ...l }); }
    pares.sort((a, b) => b.n - a.n); const puestas = new Set(), llenos = new Set();
    for (const p of pares) {
      if (puestas.has(p.x) || llenos.has(p.g)) continue;
      const rival = pares.find((q) => q !== p && !puestas.has(q.x) && !llenos.has(q.g) && (q.x === p.x || q.g === p.g) && p.n - q.n < MARGEN); if (rival && p.por !== "nombre") continue;
      p.g.l.push(p.x); p.g.por[k] = p.por; puestas.add(p.x); llenos.add(p.g);
    }
    for (const x of suyas) if (!puestas.has(x) && entra(x.c)) grupos.push({ l: [x], por: { [k]: "nombre" } });
  }
  const partesDe = (g) => Object.fromEntries(g.l.map((x) => [x.k, g.por[x.k] ? { j: x.c.j, por: g.por[x.k] } : g.antes.partes[x.k]])), ultimo = Math.max(0, ...antes.map((g) => Number(g.id.slice(1))));
  if (antes.length) return grupos.map((g, i) => ({ ...(g.antes ? conUnidad(tablas, g.antes) : { id: `g${ultimo + i + 1}`, usar: true }), partes: partesDe(g) })); // lo decidido queda en su lugar y lo nuevo va al final
  return grupos.map((g, i) => ({ g, i })).sort((a, b) => (b.g.l[0].c.clase === "codigo") - (a.g.l[0].c.clase === "codigo") || b.g.l.length - a.g.l.length || a.i - b.i)
    .map(({ g }, i) => ({ id: `g${i + 1}`, usar: true, partes: partesDe(g) }));
}

const SEXO = [[/^(h|hombres?|varon(es)?|masculino|masc)$/, "Hombre"], [/^(mujer(es)?|femenino|fem|f)$/, "Mujer"]];
/** "M" es mujer junto a "H", y masculino junto a "F". */
const sexoDe = (valores) => { const s = new Set(valores.map(clave)); if (![...s].every((x) => x === "m" || SEXO.some(([r]) => r.test(x))) || s.size > 2) return null; return (t) => { const k = clave(t); return k === "m" ? (s.has("f") || s.has("femenino") || s.has("mujer") ? "Hombre" : s.has("h") || s.has("hombre") || s.has("varon") ? "Mujer" : null) : SEXO.find(([r]) => r.test(k))?.[1] ?? null; }; };
/** Una sola lista con las respuestas de todas las hojas. Las que parecen la misma escrita de otra forma van aparte, para decidirlas. @returns { opciones: [texto], iguales: [{ crudo, rotulo }] } */
export function unirRespuestas(listas) {
  const conSexo = listas.map((l) => sexoDe(l)), deSexo = conSexo.every(Boolean) && listas.length > 0, cuenta = new Map();
  listas.forEach((l) => { for (const o of opcionesDe(l)) { const x = cuenta.get(o.k) ?? { k: o.k, rotulo: o.rotulo, n: 0, hojas: 0 }; x.n += o.n; x.hojas++; if (x.rotulo === x.rotulo.toUpperCase()) x.rotulo = o.rotulo; cuenta.set(o.k, x); } });
  const corta = (x) => x.k.length < 4 && !/^(si|no)$/.test(x.k), orden = [...cuenta.values()].sort((a, b) => corta(a) - corta(b) || b.hojas - a.hojas || b.n - a.n || (a.k < b.k ? -1 : 1)), iguales = [];
  if (deSexo) {
    const dice = new Map(); listas.forEach((l, i) => { for (const t of l) { const r = conSexo[i](t); if (r) dice.set(clave(t), dice.has(clave(t)) && dice.get(clave(t)) !== r ? null : r); } });
    const llamadas = (r) => orden.filter((x) => r.test(x.k)).reduce((s, x) => s + x.hojas * 1000 + x.n, 0), femenino = llamadas(/^(femenino|masculino)$/) > llamadas(/^(hombres?|varon|mujer)/), nombres = femenino ? { Hombre: /^masc/, Mujer: /^fem/ } : { Hombre: /^(hombre|varon)/, Mujer: /^mujer/ }, usa = (r) => orden.filter((x) => dice.get(x.k) === r), elegir = (r) => usa(r).find((x) => !corta(x) && nombres[r].test(x.k))?.rotulo ?? { Hombre: femenino ? "Masculino" : "Hombre", Mujer: femenino ? "Femenino" : "Mujer" }[r], suyo = { Hombre: elegir("Hombre"), Mujer: elegir("Mujer") };
    for (const x of orden) { const r = dice.get(x.k); if (r && x.k !== clave(suyo[r])) iguales.push({ crudo: x.rotulo, rotulo: suyo[r] }); } // una "M" que en una hoja es mujer y en otra masculino no se propone
    return { opciones: ["Mujer", "Hombre"].filter((r) => usa(r).length).map((r) => suyo[r]), iguales };
  }
  const v = { clase: "opciones", opciones: [] };
  for (const x of orden) { const p = v.opciones.length && proponerOpcion(v, x.rotulo); if (p && p.valor) iguales.push({ crudo: x.rotulo, rotulo: p.valor }); else v.opciones.push({ valor: x.rotulo, rotulo: x.rotulo }); }
  return { opciones: sinMayusculas(v.opciones.map((o) => o.rotulo)), iguales };
}

/** Una hoja con sus columnas. Cuando se juntan varias, una cantidad que no se repite no basta para ser el código: "Hombres" con 3, 5 y 7 no identifica a nadie. */
export function tablaDe(hoja) {
  const cols = proponerColumnas(hoja).map((c) => (c.clase === "codigo" && !c.forma.prefijo && c.posibles.length > 1 && !diceCodigo(clave(c.columna)) ? { ...c, clase: c.posibles.find((x) => x !== "codigo"), usar: true } : c));
  if (cols.some((c) => c.clase === "codigo")) return { hoja, cols };
  // Un código que se repite, como el de quien vuelve cada mes, sigue siendo el código
  const propio = cols.find((c) => c.aviso !== "Posible dato personal" && /(^|[^a-z])(id|cod|codigo|folio)([^a-z]|$)/.test(clave(c.columna)));
  return { hoja, cols: cols.map((c) => (c === propio ? { ...c, clase: "codigo", posibles: [...new Set([...c.posibles, "codigo"])], usar: true, aviso: "" } : c)) };
}
const columnaDe = (tablas, k, j) => tablas[k].cols.find((c) => c.j === j), frecuente = (l) => [...l.reduce((m, [x, n]) => m.set(x, (m.get(x) ?? 0) + n), new Map())].sort((a, b) => b[1] - a[1])[0]?.[0];
/**
 * Una pregunta del estándar con lo que dice cada hoja.
 * @param g { nombre?, clase?, partes, ajustes?, vistas? }
 * @returns { columna: con la forma que pide variablesDesde, ajustes: { [tabla]: ajuste }, iguales, dudas: { [tabla]: motivo } }
 */
export function resumen(tablas, g) {
  const l = Object.entries(g.partes).map(([k, p]) => ({ k: Number(k), p, c: columnaDe(tablas, k, p.j) })).filter((x) => x.c), primero = l.find((x) => x.p.por === "nombre") ?? l[0], r = new Map(l.map((x) => [x, rasgos(x.c)]));
  const posibles = [...new Set(l.flatMap((x) => (x.c.clase === "codigo" ? ["codigo"] : x.c.posibles.filter((y) => y !== "codigo" || x.c.clase === "codigo"))))], clase = g.clase ?? (l.some((x) => x.c.clase === "codigo") ? "codigo" : frecuente(l.filter((x) => x.c.clase).map((x) => [x.c.clase, x.c.conDato])) ?? posibles[0]);
  const dudas = {}, ajustes = {}, mayor = (f) => l.map((x) => f(x.c)).filter((x) => x !== undefined && x !== null);
  for (const x of l) if (x.p.por !== "nombre" && !g.vistas?.[x.k]) dudas[x.k] = x.p.por === "contenido" ? "Trae las mismas respuestas" : "Nombre parecido"; // y si la unidad es otra, eso es lo que se confirma
  let unidad = null, maximo = Math.max(0, ...mayor((c) => c.maximo)), decimales = l.some((x) => x.c.decimales);
  if (clase === "entero") {
    unidad = g.unidad ?? frecuente(l.filter((x) => r.get(x).unidad).map((x) => [r.get(x).unidad, x.c.conDato])) ?? null;
    for (const x of l) { const u = r.get(x).unidad, elegido = g.ajustes?.[x.k]; if (elegido !== undefined) { if (elegido) ajustes[x.k] = elegido; } else if (u && unidad && u !== unidad) ajustes[x.k] = { op: "factor", por: factorEntre(u, unidad), de: unidadEnTexto(u), a: unidadEnTexto(unidad), propuesto: true }; if (ajustes[x.k]?.propuesto && dudas[x.k]) dudas[x.k] = "En otra unidad"; }
    for (const x of l) { const a = ajustes[x.k]; if (!a) continue; if (a.op === "factor" && a.por > 0) { maximo = Math.max(maximo, (x.c.maximo ?? 0) * a.por); decimales ||= !Number.isInteger(a.por); } else if (a.op === "suma") maximo = Math.max(maximo, (x.c.maximo ?? 0) + a.con.reduce((s, t) => s + (tablas[x.k].cols.find((c) => c.columna === t)?.maximo ?? 0), 0)); }
  } else for (const x of l) { const elegido = g.ajustes?.[x.k]; if (elegido) ajustes[x.k] = elegido; else if (elegido === undefined && clase === "codigo" && ajusteDeMes(tablas[x.k].hoja, x.p.j)) ajustes[x.k] = ajusteDeMes(tablas[x.k].hoja, x.p.j); }
  const u = clase === "opciones" || clase === "multiple" ? unirRespuestas(l.map((x) => valoresDe(tablas[x.k], x.p.j, clase))) : { opciones: [], iguales: [] };
  const conUnidad = unidad && r.get(primero)?.unidad, nombre = g.nombre ?? (conUnidad && /[([]/.test(primero.c.nombre) ? limpio(primero.c.nombre.replace(/\s*[([][^)\]]*[)\]]/, "")) : primero?.c.nombre ?? ""), fechas = l.filter((x) => x.c.desde !== undefined);
  return { iguales: u.iguales, dudas, ajustes, unidad: unidad && unidadEnTexto(unidad), enUnidad: unidad, posibles, columna: { j: g.id, usar: g.usar, clase, nombre, pregunta: primero?.c.pregunta ?? nombre, opciones: u.opciones, forma: Object.keys(ajustes).length ? { prefijo: "", cifras: 0 } : formaComun(l.map((x) => x.c.forma)), maximo, decimales, ...(fechas.length && { desde: Math.min(...fechas.map((x) => x.c.desde)), hasta: Math.max(...fechas.map((x) => x.c.hasta)) }) } };
}
const valoresDe = (t, j, clase) => t.hoja.filas.slice(1).map((f) => limpio(f[j])).filter((x) => x && !diceSinDato(x)).flatMap((x) => (clase === "multiple" ? x.split(/[;,|]/).map(limpio).filter(Boolean) : [x]));
/** Con una fila por mes, el mismo código vuelve cada mes: el registro es el código en ese mes. */
export function ajusteDeMes(hoja, j) { if (!hoja.porMes) return null; const l = hoja.filas.slice(1).map((f) => clave(f[j])).filter(Boolean); return new Set(l).size < l.length ? { op: "junta", con: [limpio(hoja.filas[0].at(-1))], propuesto: true } : null; }
/** Códigos que están en más de una hoja. Puede ser el mismo caso, o que cada oficina numere desde 1. { n, ejemplos, deNumeros } */
export function codigosRepetidos(tablas, grupos) {
  const g = grupos.find((x) => x.usar && resumen(tablas, x).columna.clase === "codigo"), { ajustes } = g ? resumen(tablas, g) : {}, en = new Map();
  for (const [k, p] of Object.entries(g?.partes ?? {})) for (const t of new Set(tablas[k].hoja.filas.slice(1).map((f) => limpio(f[p.j])).filter(Boolean))) { const x = clave(ajustes[k]?.op === "prefijo" ? `${ajustes[k].texto}-${t}` : t); en.set(x, [...(en.get(x) ?? []), t]); }
  const l = [...en.values()].filter((x) => x.length > 1).map((x) => x[0]); return { grupo: g?.id, n: l.length, ejemplos: l.slice(0, 3), deNumeros: l.length > 0 && l.every((x) => /^\d{1,5}$/.test(x)) };
}
/** Códigos de dos hojas con la misma forma siguen esa forma. Si no, se comparan como texto. */
const formaComun = (l) => (l.length && l.every((f) => f?.cifras && f.prefijo === l[0].prefijo) ? { prefijo: l[0].prefijo, cifras: Math.max(...l.map((f) => f.cifras)) } : { prefijo: "", cifras: 0 });

/**
 * El estándar que sale de las hojas.
 * @returns { variables, fuentes: [{ columnas: { [variable]: columna }, ajustes, dudosas: [variable] }], equivalencias, resumenes: { [grupo]: resumen } }
 */
export function estandarDe(tablas, grupos) {
  const resumenes = Object.fromEntries(grupos.map((g) => [g.id, resumen(tablas, g)])), usan = grupos.filter((g) => g.usar && Object.keys(g.partes).length), { variables, columnas } = variablesDesde(usan.map((g) => resumenes[g.id].columna)), de = new Map(Object.entries(columnas).map(([v, id]) => [id, v]));
  // Sin el código en todas las hojas, a las que no lo traen se les asigna uno
  const codigo = usan.find((g) => resumenes[g.id].columna.clase === "codigo"), falta = codigo && tablas.some((_, k) => !codigo.partes[k]);
  const listas = variables.map((v) => { const x = resumenes[columnas[v.id]]; return v.clase === "codigo" && falta ? { ...v, auto: true, cifras: 0, prefijo: "" } : x?.unidad && v.clase === "entero" && !v.fecha ? { ...v, unidad: x.unidad } : v; });
  return {
    variables: listas, resumenes, equivalencias: usan.flatMap((g) => { const v = listas.find((x) => x.id === de.get(g.id)); return !v?.opciones ? [] : resumenes[g.id].iguales.flatMap((i) => { const o = v.opciones.find((y) => clave(y.rotulo) === clave(i.rotulo)); return o ? [{ v: v.id, crudo: clave(i.crudo), valor: o.valor, de: "", motivo: "Otro de los archivos lo escribe así" }] : []; }); }),
    fuentes: tablas.map((_, k) => { const l = usan.filter((g) => g.partes[k]); return { columnas: Object.fromEntries(l.map((g) => [de.get(g.id), g.partes[k].j])), ajustes: Object.fromEntries(l.flatMap((g) => { const a = resumenes[g.id].ajustes[k]; return a ? [[de.get(g.id), a]] : []; })), dudosas: l.filter((g) => resumenes[g.id].dudas[k]).map((g) => de.get(g.id)) }; }),
  };
}

/** La unidad que ya tenía la pregunta. Sin fijarla, un archivo más grande en otra unidad cambiaría el sentido de un factor escrito a mano. */
function conUnidad(tablas, g) {
  if (g.unidad) return g; const a = Object.values(g.ajustes ?? {}).find((x) => x?.op === "factor" && x.a)?.a, unidad = (a && (Object.keys(UNIDAD).find((u) => UNIDAD[u] === a) ?? a)) ?? (Object.keys(g.partes).length ? resumen(tablas, g).enUnidad : null);
  return unidad ? { ...g, unidad } : g;
}
// Cambios que hace una persona. Una columna está en una sola pregunta
/** Pone la columna j de una hoja en una pregunta, o la deja sin columna con null. */
export function conColumna(grupos, id, k, j) {
  return grupos.map((g) => { const partes = { ...g.partes }, ajustes = { ...g.ajustes }; if (g.id === id || (j !== null && partes[k]?.j === j)) { delete partes[k]; delete ajustes[k]; } if (g.id === id && j !== null) partes[k] = { j, por: "nombre" }; return { ...g, partes, ajustes }; }).filter((g) => g.id === id || Object.keys(g.partes).length);
}
/** Separa una columna en una pregunta propia. */
export const aparte = (grupos, id, k) => { const g = grupos.find((x) => x.id === id), p = g?.partes[k]; if (!p || Object.keys(g.partes).length < 2) return grupos; const n = Math.max(0, ...grupos.map((x) => Number(x.id.slice(1)))) + 1; return [...conColumna(grupos, id, k, null), { id: `g${n}`, usar: true, partes: { [k]: { j: p.j, por: "nombre" } } }]; };
export const confirmar = (grupos, cuales = () => true) => grupos.map((g) => ({ ...g, vistas: { ...g.vistas, ...Object.fromEntries(Object.keys(g.partes).filter((k) => cuales(g, k)).map((k) => [k, true])) } }));
/** Al añadir una tabla en el lugar k, las siguientes se corren uno y lo elegido se conserva. */
const conLugar = (grupos, k) => { const sube = (o) => Object.fromEntries(Object.entries(o ?? {}).map(([x, y]) => [Number(x) >= k ? Number(x) + 1 : x, y])); return grupos.map((g) => ({ ...g, partes: sube(g.partes), ajustes: sube(g.ajustes), vistas: sube(g.vistas) })); };
/** Se añade otra hoja, o se lee de otra forma la que ya estaba: lo decidido en las demás no cambia y solo se ubican sus columnas. */
export const conHojaNueva = (tablas, grupos, k) => agrupar(tablas, conLugar(grupos, k), [k]);
export const conHojaCambiada = (tablas, grupos, k) => agrupar(tablas, conLugar(sinHoja(grupos, k), k), [k]);
/** Al quitar una hoja, las demás conservan lo elegido. */
export const sinHoja = (grupos, k) => { const baja = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([x]) => Number(x) !== k).map(([x, y]) => [Number(x) > k ? x - 1 : x, y])); return grupos.map((g) => ({ ...g, partes: baja(g.partes), ajustes: baja(g.ajustes), vistas: baja(g.vistas) })).filter((g) => Object.keys(g.partes).length || g.nueva); };
