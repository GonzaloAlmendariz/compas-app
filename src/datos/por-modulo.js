// Un libro con una hoja por módulo: "Vivienda" trae unas preguntas y "Agua" otras de los mismos casos. Se unen por el código.
import { identificacion } from "../dominio/medicion/estandar.js";
import { leerCodigo } from "../dominio/medicion/ordenar.js";
import { clave, limpio } from "../dominio/util.js";
import { filaDeEncabezado, nombraUna, nombresDe, tablaDesde } from "./hojas.js";
import { esDelCodigo } from "./largas.js";
import { momentoEn } from "./momentos.js";

export const POR_MODULO = ", unidas por el código";
/** Añade delante la unión, con todos los casos de cualquiera de las hojas. Si dos hojas traen la misma columna con datos distintos, quedan los dos y se ven en Revisión. */
export function conHojasPorModulo(e, hojas) {
  const nombra = nombraUna(e), esId = esDelCodigo(e), id = identificacion(e), codigo = (x) => leerCodigo(id, limpio(x)) ?? clave(x), partes = [], columnas = [], vistas = new Map(), leidas = [];
  for (const h of hojas) {
    const { filas: [cab, ...filas] } = tablaDesde(h, filaDeEncabezado(e, h.filas), { nombres: nombresDe(e) }), j = cab.findIndex((x) => x && esId(x)); if (j < 0 || !filas.length) continue;
    const codigos = filas.map((f) => codigo(f[j])).filter(Boolean); if (new Set(codigos).size < codigos.length || !codigos.length) continue; // una fila por integrante u otra visita
    leidas.push({ h, j, cab, filas, codigos, n: cab.filter((x, k) => k !== j && nombra(x)).length });
  }
  // La hoja con más preguntas manda. Un padrón con muchos casos de más no se une: llenaría la base de registros sin respuesta
  const base = [...leidas].sort((a, b) => b.n - a.n)[0], suyos = new Set(base?.codigos);
  for (const { h, j, cab, filas, codigos } of leidas) {
    const comunes = codigos.filter((c) => suyos.has(c)).length; if (comunes < codigos.length / 2 || codigos.length - comunes > suyos.size * 0.2) continue;
    if (!cab.some((x, k) => k !== j && nombra(x) && !vistas.has(clave(x)))) continue; // no aporta ninguna pregunta
    partes.push({ h, j, filas, codigos }); cab.forEach((x, k) => { if (!x || k === j) return; const c = clave(x); if (!vistas.has(c)) { vistas.set(c, columnas.length); columnas.push(x); } });
    partes.at(-1).lugar = cab.map((x, k) => (!x || k === j ? -1 : vistas.get(clave(x)))); partes.at(-1).rotulo = cab[j];
  }
  const momentos = new Set(partes.map((p) => momentoEn(p.h.nombre)?.momento).filter(Boolean)); if (partes.length < 2 || momentos.size > 1) return hojas;
  const casos = new Map();
  for (const p of partes) for (const f of p.filas) {
    const c = codigo(f[p.j]) || `sin código ${casos.size}`; if (!casos.has(c)) casos.set(c, { codigo: f[p.j] ?? "", datos: columnas.map(() => []) });
    p.lugar.forEach((n, k) => { if (n < 0 || !limpio(f[k])) return; const l = casos.get(c).datos[n]; if (!l.some((y) => clave(y) === clave(f[k]))) l.push(f[k]); });
  }
  const una = (l) => (l.length > 1 ? l.map(limpio).join("; ") : l[0] ?? ""), nombres = partes.map((p) => p.h.nombre);
  return [{ nombre: `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}${POR_MODULO}`, deHojas: nombres, filas: [[partes[0].rotulo, ...columnas], ...[...casos.values()].map((x) => [x.codigo, ...x.datos.map(una)])] }, ...hojas];
}
/** Las hojas del libro que también traen el código y preguntas del estándar, y no se están cargando. */
export function hojasAparte(e, hojas, i, usadas = []) {
  const nombra = nombraUna(e), esId = esDelCodigo(e), suyas = new Set([...(hojas[i].deHojas ?? []), hojas[i].nombre, ...usadas.map((k) => hojas[k]?.nombre)]);
  return hojas.filter((h) => !h.deHojas && !suyas.has(h.nombre)).filter((h) => { const cab = (h.filas[filaDeEncabezado(e, h.filas)] ?? []).filter((x) => limpio(x)), j = cab.findIndex(esId); return j >= 0 && cab.some((x, k) => k !== j && nombra(x)); }).map((h) => h.nombre);
}
