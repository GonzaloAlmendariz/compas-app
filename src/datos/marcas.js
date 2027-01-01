// Una pregunta repartida en una columna por opción, con una marca en las elegidas: así exporta Kobo con "columnas separadas", y así se llenan muchas hojas a mano.
import { conOpciones, nombreVariable, paraCargar } from "../dominio/medicion/estandar.js";
import { diceSinDato, opcionCon } from "../dominio/medicion/ordenar.js";
import { emparejar } from "./fuentes.js";
import { hereda } from "./origen.js";
import { clave, limpio } from "../dominio/util.js";

const SI = new Set(["1", "si", "x", "true", "verdadero", "✓", "✔"]), NO = new Set(["0", "no", "false", "falso"]), VACIA = /^[-–—.]+$/;
/** "agua/tratamiento/hierve" → ["agua/tratamiento", "hierve"]. También "Tratamiento [Hierve]", "Tratamiento: hierve" y "Tratamiento, hierve". */
export function partirEncabezado(t) {
  const x = /^(.+)\/([^/]+)$/.exec(t) ?? /^(.+?)\s*[[(]([^\])]+)[\])]$/.exec(t) ?? /^(.+?)\s*(?::|\s[-–]\s|,)\s*(\S.*)$/.exec(t);
  return x ? [limpio(x[1]), limpio(x[2])] : ["", t];
}
/** Los grupos de columnas que son una sola pregunta: [{ v, nombre, columnas: [{ j, opcion }] }]. arriba: la fila sobre el encabezado, que puede llevar la pregunta. */
export function gruposDeMarcas(e, hoja, arriba = []) {
  const cab = hoja.filas[0].map(limpio), filas = hoja.filas.slice(1), hay = new Set(cab.flatMap((t) => [clave(t), clave(t.split("/").at(-1))])), yaEsta = emparejar(e, hoja), out = [], usadas = new Set();
  const titulo = (j) => { while (j >= 0 && !limpio(arriba[j])) j--; return j >= 0 ? limpio(arriba[j]) : ""; };
  for (const v of paraCargar(e).filter(conOpciones)) {
    if (yaEsta[v.id]?.por === "nombre") continue; // la respuesta ya viene en una columna
    const grupos = new Map();
    cab.forEach((t, j) => {
      if (!t || usadas.has(j)) return;
      const [grupo, parte] = partirEncabezado(t), entera = opcionCon(v, t), o = entera ?? opcionCon(v, parte); if (!o) return;
      const l = filas.map((f) => clave(limpio(f[j]))).filter(Boolean), propia = new Set([clave(o.rotulo), clave(o.valor), clave(entera ? t : parte)]);
      if (!l.every((x) => SI.has(x) || NO.has(x) || diceSinDato(x) || propia.has(x))) return;
      const g = entera ? titulo(j) : grupo; grupos.set(g, [...(grupos.get(g) ?? []), { j, opcion: o, rotulo: entera ? t : parte, marca: (x) => SI.has(x) || propia.has(x) }]);
    });
    const suyos = [...grupos].filter(([, l]) => l.length > 1 && l.length >= v.opciones.length / 2 && new Set(l.map((x) => x.opcion.valor)).size === l.length && l.some((c) => filas.some((f) => c.marca(clave(limpio(f[c.j]))))));
    const nombra = ([g], v) => [v.id, v.nombre, v.pregunta].some((x) => limpio(x) && [clave(g), clave(g.split("/").at(-1))].includes(clave(x)));
    const x = suyos.find((g) => nombra(g, v)) ?? (suyos.length === 1 && !paraCargar(e).some((o) => o !== v && nombra(suyos[0], o)) ? suyos[0] : null); if (!x) continue; // con dos grupos posibles no se elige ninguno
    x[1].forEach((c) => usadas.add(c.j)); out.push({ v, nombre: x[0] && !hay.has(clave(x[0])) ? x[0] : nombreVariable(v), columnas: x[1] });
  }
  return out;
}
/** La hoja con una columna más por cada pregunta repartida. Las columnas originales quedan como estaban. Sin ninguna marca, la respuesta queda en blanco: no se sabe si no eligió ninguna o no respondió. */
export function conMarcas(e, hoja, arriba) {
  const l = gruposDeMarcas(e, hoja, arriba); if (!l.length) return hoja;
  const junta = (g, f) => { const porNombre = g.v.clase === "multiple" && g.v.opciones.some((o) => /[;,|/]/.test(o.rotulo)); // un texto con coma o barra se partiría al leerlo: va el nombre, como en Kobo
    const x = g.columnas.map((c) => [c, clave(limpio(f[c.j]))]), si = x.filter(([c, t]) => t && c.marca(t)).map(([c]) => (porNombre ? c.opcion.valor : c.opcion.rotulo)), falta = x.find(([, t]) => t && !NO.has(t) && !VACIA.test(t) && diceSinDato(t)); // lo que falta en una columna no se da por no elegido
    return [...si, ...(falta ? [falta[1].toUpperCase()] : [])].join(porNombre ? " " : "; "); };
  const n = hoja.filas[0].length, [cab, ...filas] = hoja.filas;
  return { ...hoja, filas: [[...cab, ...l.map((g) => g.nombre)], ...filas.map((f) => hereda([...Array.from({ length: n }, (_, j) => f[j] ?? ""), ...l.map((g) => junta(g, f))], f))], marcas: Object.fromEntries(l.map((g, k) => [g.v.id, { columna: n + k, de: g.columnas.map((c) => c.rotulo) }])) };
}
