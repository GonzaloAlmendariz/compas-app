// Busca posibles datos personales en los textos que salen en una entrega: valores como llegaron, motivos y nombres de fuentes.
//
// 1. Se retira todo lo encontrado, salvo lo que una persona marcó para conservar. El estudio no se modifica: solo cambia el archivo que sale.
// 2. Un código de caso escrito en un texto se cambia por el número de la entrega, para que se entienda sin revelar el código.
// 3. La búsqueda es por forma. Un nombre suelto o en minúsculas puede pasar, y la pantalla lo dice.
// 4. Lo que la búsqueda no reconoce, el equipo lo escribe una vez y se retira de todo: estudio.retirados = [texto].
import { clave, limpio } from "../util.js";
import { basesDe, ordenadas } from "./bases.js";
import { MEDICIONES, esEnlace, identificacion, nombreVariable, preguntasDe, variableDe } from "./estandar.js";
import { escrito, escritasDe } from "./escritas.js";
import { leer, leerCodigo } from "./ordenar.js";

export const CLASES = { correo: "Correo", ubicacion: "Ubicación", telefono: "Teléfono", documento: "Número largo", codigo: "Código de caso", nombre: "Posible nombre", equipo: "Indicado por el equipo" };
export const RETIRADO = "[dato retirado]";

/** Sin tildes ni mayúsculas, con las mismas posiciones que el texto. */
const plano = (t) => [...t].map((c) => (c.length > 1 ? c : c.normalize("NFD")[0].toLowerCase()[0])).join("");
const esFecha = (t) => { const m = /^(19|20)\d\d(\d\d)(\d\d)$/.exec(t); return Boolean(m) && m[2] >= "01" && m[2] <= "12" && m[3] >= "01" && m[3] <= "31"; };
const PATRONES = [
  ["correo", /[^\s@,;:<>()"]+@[^\s@,;:<>()"]+\.\p{L}{2,}/gu],
  ["ubicacion", /-?\d{1,3}\.\d{4,}\s*[,;\s]\s*-?\d{1,3}\.\d{4,}/g],
  ["telefono", /(?<![\d.])(?:\+\d{1,3}[\s-]?\d(?:[\s-]?\d){6,11}|9\d\d([\s-]?)\d{3}\1\d{3})(?!\d|\.\d)/g],
  ["documento", /(?<![\d.])\d{8,12}(?!\d|\.\d)/g],
];
const NOMBRE = /(?<![\p{L}\d])\p{Lu}\p{L}{2,}(?:\s+(?:(?:de|del|la|las|los|y)\s+){0,2}\p{Lu}\p{L}{2,})+/gu;
const TRATO = /(?<![\p{L}\d])(?:señora?|sra?\.|don|doña|dra?\.|ing\.|lic\.|prof\.)\s+(\p{Lu}\p{L}{2,})/giu;

/** Correos, ubicaciones, teléfonos y números de documento escritos en un texto. */
export const contactosEn = (texto) => PATRONES.flatMap(([clase, p]) => [...limpio(texto).matchAll(p)].map((m) => m[0]).filter((x) => clase !== "documento" || !esFecha(x)));

/** Prepara la búsqueda para un estudio. @returns (texto) → [{ clase, texto, i }] en orden y sin cruces */
export function buscador(e, orden) {
  const id = identificacion(e), codigos = new Set([...e.padron.map((x) => x.codigo), ...orden.registros.map((r) => r.codigo).filter(Boolean)]);
  // Un código de otra base, como el de una persona, también identifica
  const claves = [[id, codigos], ...basesDe(e).map((b) => [variableDe(e, b.liga), b]).filter(([v]) => esEnlace(v)).map(([v, b]) => [v, new Set([...orden.registros.map((r) => r.valores[v.id]), ...(ordenadas(e).find((x) => x.base.id === b.id)?.orden.registros ?? []).map((r) => r.codigo)].filter(Boolean))])];
  const buscan = claves.map(([v, l]) => { const pre = limpio(v.prefijo); return { v, l, deCodigo: pre && v.cifras ? new RegExp(`(?<![\\p{L}\\d])${pre.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s\\-_.]*\\d+(?!\\d)`, "giu") : null }; });
  // Palabras del propio estudio: una región "Valle Alto" no es una persona
  const autores = [...Object.values(e.valores), ...Object.values(e.repetidos), ...Object.values(e.mantenidos ?? {})].map((d) => d.autor);
  const propias = new Set([e.nombre, "Kobo", ...e.indicadores.map((i) => i.nombre), e.uno, e.varios, ...MEDICIONES.map((m) => m.nombre), ...e.padron.map((x) => x.grupo), ...autores, e.revisor, ...e.variables.flatMap((v) => [nombreVariable(v), v.pregunta, ...(v.opciones ?? []).map((o) => o.rotulo)])].flatMap((t) => clave(t).split(/[^\p{L}]+/u)).filter((x) => x.length > 2));
  const indicados = (e.retirados ?? []).map((x) => plano(limpio(x))).filter(Boolean).map((x) => new RegExp(`(?<![\\p{L}\\d])${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\d])`, "gu"));
  const memoria = new Map(), quedan = new Set(e.conservados ?? []);
  return (crudo) => {
    const t = limpio(crudo);
    if (memoria.has(t)) return memoria.get(t);
    let out = []; const libre = (i, n) => out.every((x) => i + n <= x.i || i >= x.i + x.texto.length);
    const poner = (clase, texto, i) => { if (libre(i, texto.length)) out.push({ clase, texto, i }); };
    for (const [clase, p] of PATRONES) for (const m of t.matchAll(p)) if (clase !== "documento" || !esFecha(m[0])) poner(clase, m[0], m.index);
    for (const { v: id, l: codigos, deCodigo } of buscan) if (deCodigo) for (const m of t.matchAll(deCodigo)) { const c = leerCodigo(id, m[0]); if (c && codigos.has(c)) poner("codigo", m[0], m.index); }
    else if (id.cifras === 0 || id.cifras > 3) for (const m of t.matchAll(/[\p{L}\d][\p{L}\d\-_.]*[\p{L}\d]/gu)) if (/\d/.test(m[0]) && codigos.has(leerCodigo(id, m[0]))) poner("codigo", m[0], m.index);
    for (const m of t.matchAll(TRATO)) if (!propias.has(clave(m[1]))) poner("nombre", m[0].slice(m[0].lastIndexOf(m[1])) + (/^(?:\s+\p{Lu}\p{L}{2,})+/u.exec(t.slice(m.index + m[0].length))?.[0] ?? ""), m.index + m[0].lastIndexOf(m[1]));
    for (const m of t.matchAll(NOMBRE)) if (!m[0].split(/\s+/).some((x) => /^\p{Lu}/u.test(x) && propias.has(clave(x)))) poner("nombre", m[0], m.index);
    // Lo que indicó el equipo se retira siempre: reemplaza a lo que se dejó pasar y se junta con lo que cruza en parte
    for (const p of indicados) for (const m of plano(t).matchAll(p)) {
      let a = m.index, b = a + m[0].length; const fin = (x) => x.i + x.texto.length, cruza = (x) => x.i < b && fin(x) > a;
      out = out.filter((x) => !(cruza(x) && quedan.has(clave(x.texto)))); if (out.some((x) => x.i <= a && fin(x) >= b)) continue;
      for (const x of out.filter(cruza)) { a = Math.min(a, x.i); b = Math.max(b, fin(x)); }
      out = out.filter((x) => !cruza(x)); out.push({ clase: "equipo", texto: t.slice(a, b), i: a });
    }
    out.sort((a, b) => a.i - b.i);
    memoria.set(t, out);
    return out;
  };
}

/** Lo encontrado en los textos que saldrían, una vez por texto. { clase, texto, lugares: [rótulo], veces, conservar } */
export function hallazgos(e, orden, { sinCodigos = true } = {}) {
  const buscar = buscador(e, orden), id = identificacion(e), out = new Map(), quedan = new Set(e.conservados ?? []);
  const mirar = (t, lugar) => { for (const x of buscar(t)) {
    if (x.clase === "codigo" && !sinCodigos) continue;
    const k = clave(x.texto), y = out.get(k);
    if (!y) out.set(k, { clase: x.clase, texto: x.texto, lugares: [lugar], veces: 1, conservar: quedan.has(k) });
    else { y.veces++; if (!y.lugares.includes(lugar)) y.lugares.push(lugar); }
  } };
  for (const f of e.fuentes) mirar(f.nombre, "Nombre de la fuente");
  for (const c of escritasDe(e)) for (const r of orden.registros) if (!r.apartado) mirar(escrito(orden, r, c.id), `Respuesta abierta: ${limpio(c.pregunta)}`);
  for (const r of orden.registros) for (const v of preguntasDe(e)) if (v !== id && r.crudo[v.id] !== undefined && leer(v, r.crudo[v.id]).falta) mirar(r.crudo[v.id], `Valor original de ${nombreVariable(v).toLowerCase()}`);
  for (const l of orden.lecturas.values()) if (l.decision && !(l.variable === id && sinCodigos)) mirar(l.decision.motivo, "Motivo de una decisión");
  for (const { orden: o } of ordenadas(e)) for (const l of o.lecturas.values()) { if (l.falta === "noReconocido" && l.variable.clase !== "codigo") mirar(l.crudo, `Valor original de ${nombreVariable(l.variable).toLowerCase()}`); if (l.decision) mirar(l.decision.motivo, "Motivo de una decisión"); }
  for (const d of Object.values(e.sueltos ?? {})) mirar(d.motivo, "Motivo de una decisión");
  for (const b of basesDe(e)) for (const f of b.fuentes) mirar(f.nombre, "Nombre de la fuente");
  for (const [k, d] of Object.entries(e.repetidos)) if (orden.grupos.has(k)) mirar(d.motivo, "Motivo de una decisión");
  for (const r of orden.registros) for (const x of r.contradice ?? []) if (x.decision) mirar(x.decision.motivo, "Motivo de una decisión");
  for (const x of e.informadas ?? []) mirar(x.documento, "Cifras informadas");
  for (const l of Object.values(e.fijados ?? {})) for (const x of l) if (x.motivo) mirar(x.motivo, "Motivo para abrir los datos");
  for (const n of e.notas ?? []) { mirar(n.texto, "Nota de un indicador"); mirar(n.fuente, "Nota de un indicador"); }
  return [...out.values()];
}

/** Devuelve una función que quita de un texto lo encontrado. casos: Map(código → número de la entrega), o null si los códigos se entregan. */
export function retirador(e, orden, casos) {
  const buscar = buscador(e, orden), id = identificacion(e), quedan = new Set(e.conservados ?? []);
  return (crudo) => {
    const t = limpio(crudo), x = buscar(t).filter((h) => !quedan.has(clave(h.texto)) && (h.clase !== "codigo" || casos));
    if (!x.length) return String(crudo ?? "");
    let s = "", i = 0;
    for (const h of x) { s += t.slice(i, h.i) + (h.clase === "codigo" ? casos.get(leerCodigo(id, h.texto)) ?? RETIRADO : RETIRADO); i = h.i + h.texto.length; }
    return s + t.slice(i);
  };
}
/** Conserva o retira un texto encontrado. Devuelve el cambio del estudio. */
export const conservar = (e, texto, si) => ({ conservados: [...(e.conservados ?? []).filter((x) => x !== clave(texto)), ...(si ? [clave(texto)] : [])], ...(si && e.retirados && { retirados: e.retirados.filter((x) => clave(x) !== clave(texto)) }) });
/** Deja de retirar lo que escribió el equipo. Lo que la búsqueda reconoce por su cuenta se sigue retirando. */
export const dejarDeRetirar = (e, texto) => ({ retirados: (e.retirados ?? []).filter((x) => x !== texto) });
/** Retira un texto de todo lo que sale del estudio. Devuelve el cambio. */
export const retirarTexto = (e, texto) => ({ retirados: [...(e.retirados ?? []).filter((x) => clave(x) !== clave(texto)), limpio(texto)], conservados: (e.conservados ?? []).filter((x) => x !== clave(texto)) });
/** Clases que aparecen en una muestra de valores que la variable no reconoce. Sirve para avisar antes de cargar una columna. */
export function clasesEn(v, valores) {
  const buscar = buscador({ nombre: "", revisor: "", indicadores: [], padron: [], valores: {}, repetidos: {}, variables: [{ uso: "identificacion", clase: "codigo", cifras: 1, id: "_", pregunta: "" }, v] }, { registros: [] });
  return [...new Set(valores.filter((x) => v.clase !== "codigo" && leer(v, x).falta).flatMap((x) => buscar(x)).map((x) => x.clase))];
}
