// La presentación de un tablero propio: cada fila de cuadros es una lámina, con gráficos que se editan en PowerPoint y la identidad de la institución.
import { baseDe, cifraDe, cuadro, valorEnTexto } from "../dominio/medicion/cuadros.js";
import { estadoDeMeta } from "../dominio/medicion/tablero.js";
import { metaEnTexto } from "../dominio/medicion/estandar.js";
import { nombreDeTablero } from "../dominio/medicion/tableros.js";
import { limpio } from "../dominio/util.js";
import { contar } from "../textos/formatos.js";
import { esColor, temaDe } from "./aspecto.js";
import { COLOR as C, graficoSeries, tonosDeSeries } from "./ooxml.js";
import { AN, archivoDe, mazo, repartir } from "./pptx.js";

const marcaDe = (aspecto) => (esColor(aspecto?.color) ? temaDe(aspecto)[C.marca] : "");
const TOPES = [10, 20, 40, 60, 80, 100];
/** El gráfico de un cuadro: { clase: "series", forma, filas, tonos, escala, meta, t }. null si es una cifra, un texto o una tabla. */
export function graficoDe(x, { t = 14, aspecto, rotulos = false } = {}) {
  if (!["barras", "columnas", "linea", "apiladas"].includes(x.forma)) return null;
  const k = x.series.length, conBase = (p) => (x.conBase && x.forma === "apiladas" && p.n !== undefined ? `${p.nombre} (${p.n})` : x.forma === "linea" || x.forma === "columnas" ? p.corto : p.nombre);
  return { clase: "series", forma: x.forma, t, escala: k === 1 && x.cuantos && x.forma === "columnas" ? { ...x.escala, maximo: TOPES.find((y) => y >= Math.max(...x.valores.flat())) ?? 100 } : x.escala, meta: x.forma === "barras" || x.forma === "apiladas" ? null : x.meta ?? null, tonos: tonosDeSeries(k, x.tonos, marcaDe(aspecto)), ...(rotulos && x.nuevos && { nuevos: x.nuevos }), ...(k === 1 && x.forma === "columnas" && (x.paso || x.primera === "Medición") && { ultima: true }), ...(x.cuantos && k === 1 && x.forma !== "linea" && { mayor: Math.max(...x.valores.map((v) => v[0] ?? 0)) }), filas: [[x.primera || "Parte", ...x.series], ...x.eje.map((p, i) => [conBase(p), ...x.valores[i]])],
    ...(rotulos && k === 1 && x.forma !== "apiladas" && { rotulos: x.eje.map((_, i) => [x.cuantos && x.forma === "barras" ? `${valorEnTexto(x, x.valores[i][0])} (${x.cuantos[i][0]})` : valorEnTexto(x, x.valores[i][0]).replace(x.forma === "barras" ? /$^/ : /\u00a0%$/, "")]) }) };
}
/** Las filas de la tabla de un cuadro, como texto. */
export const tablaDe = (x) => { const una = x.series.length === 1, base = x.conBase || (una && (!x.indicador || x.base !== "")), suyos = (i) => String(x.cuantos && una ? x.cuantos[i][0] : x.casos[i][0]); return [[x.primera || "Parte", ...(una ? [x.indicador ? "Cifra" : "Porcentaje"] : x.series), ...(base ? [x.cuantos && una ? "Número" : "Con dato"] : [])], ...x.eje.map((p, i) => [p.nombre.replace(/^./, (c) => c.toUpperCase()), ...x.valores[i].map((v) => valorEnTexto(x, v)), ...(base ? [suyos(i)] : [])])]; };
/** Todo lo que se lee de un cuadro sin mirar el gráfico. */
export const leido = (x) => (x.eje.length ? x.eje.map((p, i) => `${p.nombre}: ${x.series.length > 1 ? x.series.map((s, j) => `${s}, ${valorEnTexto(x, x.valores[i][j])}`).join("; ") : valorEnTexto(x, x.valores[i][0])}`).join(". ") : valorEnTexto(x, x.total?.cifra));

const FILAS = 12; // de una tabla, en una lámina
/** Dibuja un cuadro dentro de un rectángulo de la lámina. */
function poner(l, e, x, b, [X, Y, W, H], aspecto, baja) {
  const renglones = (t, s) => Math.ceil((t.length * s * 0.52) / W), s = baja ? 16 : W > 700 ? 22 : 19; let y = Y;
  if (x.falta) { l.texto(X, y, W, H, [[[x.titulo, s, C.tinta, 1]], [[x.falta, 17, C.tinta2]]], { tras: 6 }); return; }
  const alto = Math.min(3, renglones(x.titulo, s)) * s * 1.22; l.texto(X, y, W, alto, [[[x.titulo, s, C.tinta, 1]]]); y += alto + 2;
  if (x.detalle) { l.texto(X, y, W, 20, [[[x.detalle, 15, C.tinta2]]]); y += 24; }
  const sola = x.forma === "cifra", meta = x.meta !== null && x.meta !== undefined ? metaEnTexto(x.w, x.indicador) : "", pie = [baseDe(x), x.nota].filter(Boolean).join(". "), altoPie = pie ? Math.min(3, renglones(pie, 14)) * 18 : 0;
  if (x.total) {
    const c = cifraDe(x), g = baja ? 32 : sola ? (c.cifra.length > 7 ? 50 : 64) : W > 700 ? 60 : 36; l.texto(X, y, W, g * 1.25, [[[c.cifra, g, C.marca, 1], ...(c.unidad ? [[` ${c.unidad}`, sola ? 22 : 17, C.tinta2]] : [])]]); y += g * 1.25 + 4;
    if (meta) { l.texto(X, y, W, 20, [[[`Meta: ${meta}. ${{ alcanzada: "Alcanzada", falta: "Por alcanzar", depende: "Por confirmar" }[estadoDeMeta(x.indicador, x.total)] ?? ""}`, 15, C.tinta2]]]); y += 24; }
  }
  if (sola) { if (pie && (!baja || y + altoPie <= Y + H)) l.texto(X, y, W, Math.max(20, altoPie), [[[pie, 14, C.tinta2]]]); return; }
  const queda = Y + H - y - altoPie - 8, acostado = x.forma === "barras" || x.forma === "apiladas"; // pocas barras no se estiran
  if (x.forma === "tabla") { const f = tablaDe(x), n = f[0].length - 1, k = Math.min(140, Math.floor((W * 0.66) / n)); l.tabla(X, y, [W - k * n, ...Array(n).fill(k)], f.slice(0, FILAS + 1), 40, { altoCabeza: 34, hasta: y + queda }); if (f.length > FILAS + 1) l.notas(`La tabla "${x.titulo}" muestra ${FILAS} de sus ${f.length - 1} filas. Las demás están en el tablero.`); }
  else l.grafico(X - 6, y, W + 12, acostado ? Math.min(queda, x.eje.length * (x.series.length > 1 && x.forma === "barras" ? 24 * x.series.length + 16 : 58) + (x.series.length > 1 ? 56 : 16)) : queda, graficoSeries(graficoDe(x, { t: W > 700 ? 14 : 12, aspecto })), leido(x));
  if (pie) l.texto(X, Y + H - altoPie, W, altoPie, [[[pie, 14, C.tinta2]]]);
}
/** Cómo se reparten los cuadros de una sección en láminas: las cifras solas, hasta ocho; lo demás, una fila por lámina. */
function enLaminas(cuadros, columnas) {
  const out = []; for (const c of cuadros) { const u = out.at(-1), chico = c.x.forma === "cifra" || Boolean(c.x.falta); if (c.x.texto) { out.push({ texto: true, l: [c] }); continue; } if (u && !u.texto && u.chicos === chico && u.l.length < (chico ? 8 : columnas)) u.l.push(c); else out.push({ chicos: chico, l: [c] }); }
  return out;
}
const notar = (l, de) => l.notas(...de.filter(({ x }) => x.indicador || x.base).map(({ x }) => `${x.titulo}. ${[x.detalle, baseDe(x)].filter(Boolean).join(". ")}`));
/** @param T el tablero propio @param op medicion y filtro que se están viendo @returns { M, laminas } */
export function presentacionDeTablero(e, orden, T, op, hoy) {
  const aspecto = e.informe?.aspecto ?? {}, M = { estudio: e.nombre || "Estudio sin nombre", tipo: nombreDeTablero(T), autor: e.revisor ?? "", ejemplo: Boolean(e.ejemplo), aspecto }, { laminas, nueva, pie, titulo, inventados, portada } = mazo(M, hoy);
  const n = orden.registros.filter((r) => !r.apartado && r.medicion === op.medicion).length; portada([contar(n, e.uno || "registro", e.varios || "registros"), ...(op.filtro ? [`Solo "${op.filtro.nombre}"`] : [])]);
  for (const s of T.secciones) {
    const van = s.cuadros.map((b) => ({ b, x: cuadro(e, orden, b, op) })), juntas = s.destaca && van.length > 1 && !van[0].x.texto && van.slice(1, 5).every(({ x }) => x.forma === "cifra"), L = juntas ? [{ l: van.slice(0, 5), destaca: true }, ...enLaminas(van.slice(5), 3)] : enLaminas(van, s.columnas), nombre = limpio(s.titulo) || nombreDeTablero(T);
    L.forEach((g, q) => {
      const rotulo = `${nombre}${L.length > 1 ? `, ${q + 1} de ${L.length}` : ""}`;
      if (g.texto) { const b = g.l[0].b, partes = repartir(b.texto ?? "", 76, 12); partes.forEach((t, k) => { const l = nueva(); titulo(l, limpio(b.titulo) ? `${limpio(b.titulo)}${partes.length > 1 ? `, ${k + 1} de ${partes.length}` : ""}` : rotulo); l.texto(64, 136, AN - 128, 520, t.map((x) => [[x, 26, C.tinta]]), { tras: 16 }); pie(l, 64, M.estudio + inventados); }); return; }
      const l = nueva(), k = g.l.length; titulo(l, rotulo); if (g.destaca) { const h = 528 / (k - 1); poner(l, e, g.l[0].x, g.l[0].b, [64, 132, 740, 528], aspecto); g.l.slice(1).forEach(({ x, b }, i) => { if (i) l.trazo(860, 132 + i * h - 8, 356, C.linea); poner(l, e, x, b, [860, 136 + i * h, 356, h - 20], aspecto, true); }); notar(l, g.l); pie(l, 64, M.estudio + inventados); return; }
      const cols = g.chicos ? (k > 4 ? Math.ceil(k / 2) : Math.max(k, Math.min(4, s.columnas))) : k === 4 ? 2 : k, filas = Math.ceil(k / cols), W = (AN - 128 - 32 * (cols - 1)) / cols, H = (528 - 28 * (filas - 1)) / filas;
      g.l.forEach(({ x, b }, i) => poner(l, e, x, b, [64 + (i % cols) * (W + 32), 132 + Math.floor(i / cols) * (H + 28), W, H], aspecto)); notar(l, g.l); pie(l, 64, M.estudio + (op.filtro ? `. Solo "${op.filtro.nombre}"` : "") + inventados);
    });
  }
  return { M, laminas: laminas.map((l) => l.piezas) };
}
export const escribirTablero = (...p) => { const { M, laminas } = presentacionDeTablero(...p); return archivoDe(laminas, M); };
