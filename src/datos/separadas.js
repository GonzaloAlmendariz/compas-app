// Una pregunta de varias respuestas puede llegar en una columna por opción: "Techo/Teja" con 1 y 0. Aquí se junta en una sola columna, como si el archivo la trajera así. Funciones puras.
//
// 1. La columna junta va antes de la primera de sus opciones, donde la pone Kobo cuando exporta de las dos formas.
// 2. Si alguna celda no dice si la opción se marcó, no se junta nada: la persona elige qué hacer.
// 3. Sin ninguna marca, la respuesta queda en blanco: no se sabe si no eligió ninguna o no respondió.
import { hereda } from "./origen.js";
import { columnasDeControl } from "../dominio/medicion/control.js";
import { clave, enIdiomas, limpio } from "../dominio/util.js";

const MARCA = /^(1|1\.0|true|verdadero|si|yes|x|✓|marcado)$/, SIN_MARCA = /^(|0|0\.0|false|falso|no)$/, UNE = ["/", ".", "_", ": ", " - ", ", "];
const conColumnas = (hoja, nuevas, quitar = new Set()) => { // nuevas: Map(índice donde va → [encabezado, fila => valor])
  const ancho = hoja.filas[0].length, armar = (fila, da) => { const f = Array.from({ length: ancho }, (_, j) => fila[j] ?? ""); return f.flatMap((x, j) => { const n = nuevas.get(j); return [...(n ? [da(n, f)] : []), ...(quitar.has(j) ? [] : [x])]; }); };
  // La fila de títulos que va sobre el encabezado se mueve con sus columnas
  return { ...hoja, ...(hoja.arriba && { arriba: armar(hoja.arriba, () => "") }), filas: hoja.filas.map((f, k) => hereda(armar(f, (n, x) => (k ? n[1](x) : n[0])), f)) };
};

/** Junta las columnas de cada pregunta de varias opciones del estándar que el archivo no trae en una sola. El valor lleva los nombres en Kobo, separados por espacio. */
export function juntarSeparadas(e, hoja) {
  const cab = hoja.filas[0].map(clave), filas = hoja.filas.slice(1), nuevas = new Map(), nombresDe = (v) => [v.id, v.enArchivo ?? "", ...enIdiomas(v, "pregunta"), v.nombre].map(clave).filter(Boolean), deControl = columnasDeControl(e, hoja.filas[0]), es = (h, n) => h === n || h.endsWith(`/${n}`);
  const propias = new Set(e.variables.flatMap((v) => cab.flatMap((h, j) => (nombresDe(v).some((n) => es(h, n)) ? [j] : []))));
  for (const v of e.variables.filter((x) => x.clase === "multiple")) {
    if (cab.some((h, j) => !deControl.has(j) && nombresDe(v).some((n) => es(h, n)))) continue;
    // Con nombres o con textos, pero toda la pregunta de una misma forma
    const formas = nombresDe(v).flatMap((n) => UNE.flatMap((u) => ["valor", "rotulo"].map((campo) => v.opciones.map((o) => { const l = enIdiomas(o, campo).map((t) => `${n}${u}${clave(t)}`); return cab.findIndex((h, j) => !propias.has(j) && l.some((x) => es(h, x))); }))));
    const cols = formas.sort((a, b) => b.filter((j) => j >= 0).length - a.filter((j) => j >= 0).length)[0], hay = cols?.filter((j) => j >= 0) ?? [];
    if (hay.length < 2 || hay.length < v.opciones.length / 2) continue;
    const marcada = (f, k) => { const x = clave(f[cols[k]]), o = v.opciones[k]; return MARCA.test(x) || (x !== "" && !SIN_MARCA.test(x) && [o.valor, o.rotulo].some((t) => clave(t) === x)); };
    if (!filas.every((f) => cols.every((j, k) => j < 0 || SIN_MARCA.test(clave(f[j])) || marcada(f, k)))) continue;
    nuevas.set(Math.min(...hay), [limpio(v.pregunta) || v.id, (f) => v.opciones.filter((_, k) => cols[k] >= 0 && marcada(f, k)).map((o) => o.valor).join(" ")]);
  }
  return nuevas.size ? conColumnas(hoja, nuevas) : hoja;
}

/** Sin estándar todavía: columnas seguidas "Techo/Teja" y "Techo/Paja" que solo traen 1 y 0 son una pregunta. Quedan en una columna con sus textos, o se quitan si el archivo ya la trae junta. */
export function juntarSinEstandar(hoja) {
  const cab = hoja.filas[0].map(limpio), filas = hoja.filas.slice(1), marcas = cab.map((t, j) => t.includes("/") && filas.every((f) => /^[01]?$/.test(limpio(f[j]))) && filas.some((f) => limpio(f[j]) === "1")), nuevas = new Map(), quitar = new Set();
  const inicios = (t) => [...t.matchAll(/\//g)].map((m) => t.slice(0, m.index)).filter(Boolean).reverse(), todos = [...new Set(cab.flatMap((t, j) => (marcas[j] ? inicios(t) : [])))].sort((a, b) => b.length - a.length);
  for (const p of todos) { // del más largo al más corto: "datos/techo" antes que "datos"
    const l = cab.flatMap((t, j) => (marcas[j] && !quitar.has(j) && t.startsWith(`${p}/`) ? [j] : [])), junta = cab.indexOf(p);
    if (l.length < 2 || l.at(-1) - l[0] !== l.length - 1) continue;
    l.forEach((j) => quitar.add(j)); if (junta < 0) nuevas.set(l[0], [p, (f) => l.filter((j) => limpio(f[j]) === "1").map((j) => cab[j].slice(p.length + 1)).join("; ")]);
  }
  return quitar.size ? conColumnas(hoja, nuevas, quitar) : hoja;
}
