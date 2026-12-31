// La misma información, escrita de distintas formas, debe dar los mismos registros y la misma cifra.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { test } from "node:test";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { alCargar, leerPrevia } from "../src/modulos/medicion/previa.js";

const E = { ...ESTUDIO_EJEMPLO, fuentes: [], valores: {}, repetidos: {}, mantenidos: {}, pedidos: [], fijada: null }, TRAT = "h_tratamiento";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
const azar = (s) => () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
const VARS = E.variables.filter((v) => v.clase !== "calculada");
function tabla(R) {
  const de = (l) => l[Math.floor(R() * l.length)], n = 8 + Math.floor(R() * 20);
  return Array.from({ length: n }, (_, k) => Object.fromEntries(VARS.map((v) => [v.id, v.clase === "codigo" ? `H-${String(k + 1).padStart(3, "0")}` : R() < 0.12 && v.id !== "h_region" ? "" : v.opciones ? de(v.opciones).rotulo : Math.floor(v.minimo + R() * Math.min(20, v.maximo - v.minimo))])));
}
const mezclar = (l, R) => l.map((x) => [R(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
/** Devuelve { archivo, forma } */
function escribir(filas, R) {
  const forma = [], pasa = (p, n) => { const x = R() < p; if (x) forma.push(n); return x; };
  const marcas = pasa(0.4, "marcas"), bloques = !marcas && pasa(0.3, "bloques"), hojas = !bloques && pasa(0.3, "hojas"), gira = !bloques && !hojas && !marcas && pasa(0.35, "gira"), larga = !bloques && !hojas && !marcas && !gira && pasa(0.4, "larga"), titulo = pasa(0.4, "titulo"), sucio = pasa(0.5, "sucio"), total = !gira && !larga && pasa(0.3, "total"), junto = !bloques && !hojas && !gira && !larga && !total && pasa(0.4, "costado"), modulos = !bloques && !hojas && !gira && !larga && !total && !junto && !marcas && pasa(0.4, "modulos"), repite = !modulos && !bloques && !hojas && !gira && pasa(0.3, "repite");
  const [v0, ...resto] = VARS, orden = [v0, ...mezclar(resto, R)].filter((v) => !(v.id === "h_region" && (bloques || hojas))), nombre = (v) => (sucio ? v.nombre.toUpperCase() : R() < 0.3 ? v.pregunta || v.nombre : v.nombre), texto = (v, x) => (sucio && v.opciones && x ? (R() < 0.5 ? ` ${x.toUpperCase()} ` : x.toLowerCase()) : x);
  const trat = VARS.find((v) => v.id === TRAT), una = R() < 0.5 ? "X" : 1, no = una === 1 ? 0 : "", conTitulo = R() < 0.5;
  const cab = orden.flatMap((v) => (marcas && v.id === TRAT ? trat.opciones.map((o) => (conTitulo ? o.rotulo : `${v.nombre} [${o.rotulo}]`)) : [nombre(v)]));
  const fila = (f) => orden.flatMap((v) => (marcas && v.id === TRAT ? trat.opciones.map((o) => (f[v.id] === o.rotulo ? una : no)) : [texto(v, f[v.id])]));
  const partes = [...new Set(filas.map((f) => f.h_region))], T = total ? [["TOTAL", ...cab.slice(1).map((_, k) => (k % 2 ? 99 : ""))]] : [];
  let l = bloques || hojas ? null : [cab, ...filas.map(fila), ...T];
  if (gira) l = l[0].map((_, j) => l.map((f) => f[j]));
  if (larga) { const suelto = R() < 0.4; l = [["Código", "Pregunta", "Respuesta"], ...filas.flatMap((f) => orden.slice(1).map((v, k) => [suelto && k ? "" : f[v0.id], v.nombre, texto(v, f[v.id])]))]; }
  if (repite) { const k = 2 + Math.floor(R() * (l.length - 2)); l = [...l.slice(0, k), l[0], ...l.slice(k)]; }
  if (junto) { const k = Math.ceil((l.length - 1) / 2), a = l.slice(1, k + 1), b = l.slice(k + 1), vacia = l[0].map(() => ""); l = [[...l[0], "", ...l[0]], ...a.map((f, i) => [...f, "", ...(b[i] ?? vacia)])]; }
  const pie = !gira && !larga && !junto && pasa(0.3, "pie") ? [[], ["Elaborado por:", "Ana Rojas"], ["Fecha:", "12/03/2026"]] : [], conteo = bloques && pasa(0.5, "conteo"), segunda = !hojas && !gira && !larga && !junto && !marcas && pasa(0.25, "segunda") ? [[R() < 0.5 ? "" : "Code", ...cab.slice(1).map((_, k) => `Line ${"abcdefghijk"[k]}`)]] : [];
  if (l && segunda.length && !modulos) l.splice(1, 0, ...segunda); if (l && !modulos) l.push(...pie);
  const encima = titulo ? [["Relación de hogares visitados"], []] : [];
  const libro = hojas ? partes.map((p) => ({ nombre: p, filas: [...encima, cab, ...segunda, ...filas.filter((f) => f.h_region === p).map(fila), ...pie] })) : [{ nombre: "Datos", filas: [...encima, ...(bloques ? [cab, ...partes.flatMap((p) => [[`REGIÓN ${p.toUpperCase()}${conteo ? ` (${filas.filter((f) => f.h_region === p).length})` : ""}`], ...filas.filter((f) => f.h_region === p).map(fila)])] : l)] }];
  if (modulos) { const k = 2 + Math.floor(R() * (orden.length - 2)), de = (js, f) => js.map((j) => f[j]), a = [...Array(k).keys()], b = [0, ...Array.from({ length: orden.length - k }, (_, i) => k + i)], [c, ...f] = l; libro.splice(0, 1, { nombre: "Vivienda", filas: [...encima, de(a, c), ...f.map((x) => de(a, x)), ...pie] }, { nombre: "Agua", filas: [...encima, de(b, c), ...mezclar(f, R).map((x) => de(b, x)), ...pie] }); }
  return { archivo: new File([escribirXlsx(libro)], "datos.xlsx"), forma: forma.join(" ") };
}
const resumen = (e) => { const o = ordenar(e); return { filas: Object.fromEntries(o.registros.map((r) => [r.codigo ?? r.valores.h_codigo, JSON.stringify(r.valores)])), cifras: E.indicadores.map((i) => { const x = conIndicador(e, i.id), c = calcular(x, o, "base"); return [i.id, c.si, c.conDato, c.pendientes, c.cifra === null ? null : Number(c.cifra.toFixed(9))]; }) }; };
export { azar, escribir, resumen, tabla, E };
test("la misma información en 60 formas distintas da la misma cifra", async () => {
  const fallas = [];
  for (let s = 1; s <= Number(process.env.N ?? 60); s++) {
    const R = azar(s * 7919), filas = tabla(R), recta = new File([escribirXlsx([{ nombre: "Datos", filas: [VARS.map((v) => v.nombre), ...filas.map((f) => VARS.map((v) => f[v.id]))] }])], "datos.xlsx"), x = escribir(filas, R);
    try { const sacar = async (a) => resumen({ ...E, ...alCargar(E, await leerPrevia(E, a), "2026-03-01").cambio }), a = await sacar(recta), b = await sacar(x.archivo); if (JSON.stringify(a.cifras) !== JSON.stringify(b.cifras)) fallas.push([s, x.forma, JSON.stringify(a.cifras), JSON.stringify(b.cifras)]); else { const k = Object.keys(a.filas).find((c) => a.filas[c] !== b.filas[c]); if (k) fallas.push([s, x.forma, a.filas[k], b.filas[k]]); } } catch (z) { fallas.push([s, x.forma, z.message]); }
  }
  assert.equal(fallas.length, 0, fallas.slice(0, 8).map((f) => f.join("\n  ")).join("\n"));
});
