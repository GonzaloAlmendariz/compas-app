// El mapa de variables e indicadores: qué líneas lo forman y su dibujo para un anexo. Funciones puras.
import { limpio } from "../util.js";
import { sinRepetir, loQueCuenta, porCondiciones, OPERACIONES, conOpciones, conPeso, conPesosDistintos, dependeDe, esConteo, esFecha, esTiempo, esTotal, hayMeta, metaEnTexto, nombreIndicador, nombreSeccion, nombreVariable, respuesta, saltosDe, usos, variableDe } from "./estandar.js";
import { TIEMPO_EN_TEXTO, fechaEnTexto } from "./fechas.js";
import { resumenEnTexto } from "./repeticiones.js";
import { bloques } from "./xlsform.js";

/** La operación de una variable calculada, en pocas palabras. */
export const formula = (e, v) => esConteo(v) ? (v.cuentan.length ? `cuántas se cumplen de ${v.cuentan.length}` : "sin condiciones") : esTotal(v) ? (v.suman.length > 2 || v.media ? `${v.media ? "promedio" : "suma"} de ${v.suman.length} ${v.suman.some((id) => conOpciones(variableDe(e, id))) ? "respuestas" : "números"}${conPesosDistintos(v) ? ", con pesos" : ""}` : v.suman.map((id) => conPeso(e, v, id)).join(" + ") || "sin números") : esTiempo(v) ? `${TIEMPO_EN_TEXTO[v.op]}, de ${[v.a, v.b].map((id) => (variableDe(e, id) ? nombreVariable(variableDe(e, id)) : "?")).join(" a ")}` : [v.a, v.b].map((id) => (typeof id === "number" ? String(id) : variableDe(e, id) ? nombreVariable(variableDe(e, id)) : "?")).join(` ${OPERACIONES[v.op]} `);

/** Camino con esquinas de cuarto de circunferencia, como la letra del nombre. */
export function camino(x1, y1, x2, y2, xm) {
  const dy = y2 - y1, r = Math.min(14, Math.abs(dy) / 2, Math.abs(xm - x1), Math.abs(x2 - xm));
  if (Math.abs(dy) < 7) return `M${x1} ${y2}L${x2} ${y2}`; // un escalón tan bajo parecería un error, y el punto de salida tapa la diferencia
  if (r < 1) return `M${x1} ${y1}H${xm}V${y2}H${x2}`;
  const s = Math.sign(dy), h1 = Math.sign(xm - x1), h2 = Math.sign(x2 - xm);
  return `M${x1} ${y1}H${xm - h1 * r}A${r} ${r} 0 0 ${h1 * s > 0 ? 1 : 0} ${xm} ${y1 + s * r}V${y2 - s * r}A${r} ${r} 0 0 ${h2 * s > 0 ? 0 : 1} ${xm + h2 * r} ${y2}H${x2}`;
}
/** Uniones entre variables e indicadores, y entre variables. */
export const uniones = (e) => e.indicadores.flatMap((i) => [...(porCondiciones(i) ? i.cond.map((k) => ({ de: k.v, a: k.id })) : [i.num && { de: i.num, a: `${i.id}:num` }, i.tipo === "razon" && i.den && { de: i.den, a: `${i.id}:den` }]), ...(sinRepetir(i) ? [{ de: i.distintos, a: `${i.id}:distintos` }] : []), ...i.base.map((k) => ({ de: k.v, a: k.id, base: true }))].filter(Boolean).map((x) => ({ ...x, ind: i.id })));
export const internas = (e) => e.variables.flatMap((v) => (v.clase === "calculada" || v.resume ? dependeDe(e, v).map((x) => ({ de: x, a: v.id })) : [...new Set([...saltosDe(v).map((c) => c.v), ...(v.segun ? [v.segun] : [])])].map((x) => ({ de: x, a: v.id })))).concat((e.secciones ?? []).filter((s) => e.variables.some((v) => v.seccion === s.id)).flatMap((s) => [...new Set(saltosDe(s).map((c) => c.v))].map((x) => ({ de: x, a: `s:${s.id}` }))));

/** Texto en renglones que caben en el ancho. medir(texto, tamaño, peso) da su ancho. */
function renglones(t, ancho, tam, peso, medir, tope = 4) {
  const out = []; let l = "";
  for (const p of limpio(t).split(" ")) { const x = l ? `${l} ${p}` : p; if (!l || medir(x, tam, peso) <= ancho) l = x; else { out.push(l); l = p; } }
  if (l) out.push(l); if (out.length <= tope) return out;
  let u = out[tope - 1]; while (u && medir(`${u}…`, tam, peso) > ancho) u = u.slice(0, -1); return [...out.slice(0, tope - 1), `${u.trimEnd()}…`];
}
const enMayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/**
 * El mapa completo como formas con su lugar, para dibujarlo en una imagen. Solo las variables que usa algún indicador, cruce o condición.
 * @returns { ancho, alto, piezas: [{ tipo: "caja", x, y, w, h, clase } | { tipo: "texto", x, y, t, tam, peso, tono } | { tipo: "linea", d, clase }] }
 */
export function dibujoDelMapa(e, medir) {
  const ANCHO = 1240, X = 72, W = 420, XI = 680, WI = 520, u = usos(e, false), cajas = [], textos = [], lineas = [], sale = new Map(), entra = new Map();
  const escribir = (x, y, ls, tam, peso, tono) => { const alto = Math.round(tam * 1.4); ls.forEach((t, k) => textos.push({ tipo: "texto", x, y: y + alto * k + Math.round(tam * 1.05), t, tam, peso, tono })); return y + alto * ls.length; };
  let y = escribir(40, 36, renglones(e.nombre || "Estudio sin nombre", ANCHO - 80, 22, 600, medir), 22, 600, "tinta") + 24; const titulos = y;
  escribir(X, titulos, ["Variables"], 15, 600, "tinta"); escribir(XI, titulos, ["Indicadores"], 15, 600, "tinta"); y += 34; let yi = y;
  const detalle = (v) => v.clase === "codigo" ? "Identificación" : v.clase === "calculada" ? enMayuscula(formula(e, v)) : v.resume ? resumenEnTexto(e, v) : conOpciones(v) ? v.opciones.map((o) => o.rotulo).join(", ") : esFecha(v) ? `Del ${fechaEnTexto(v.minimo)} al ${fechaEnTexto(v.maximo)}` : `De ${v.minimo} a ${v.maximo}${v.unidad ? ` ${v.unidad}` : ""}`;
  for (const b of bloques(e, e.variables.filter((v) => v.clase === "codigo" || u.get(v.id).length))) {
    if (b.seccion) { y += 10; const y0 = y; y = escribir(X, y, renglones(nombreSeccion(b.seccion), W, 13, 600, medir), 13, 600, "apagada") + 8; entra.set(`s:${b.seccion.id}`, y0 + 9); }
    for (const v of b.variables) {
      const y0 = y; y = escribir(X + 16, y + 10, renglones(nombreVariable(v), W - 32, 14, 500, medir), 14, 500, "tinta"); y = escribir(X + 16, y + 1, renglones(`${detalle(v)}${v.cruce ? ". Cruce" : ""}`, W - 32, 12, 400, medir, 2), 12, 400, "apagada") + 10;
      cajas.push({ tipo: "caja", x: X, y: y0, w: W, h: y - y0, clase: "variable" }); entra.set(v.id, y0 + (y - y0) / 2); sale.set(v.id, y0 + (y - y0) / 2); y += 8;
    }
  }
  const toma = (id, t, base) => { const y0 = yi; yi = escribir(XI + 24, yi, renglones(t, WI - 44, 13, 400, medir), 13, 400, base ? "apagada" : "tinta") + 5; entra.set(`c:${id}`, y0 + 9); };
  for (const i of e.indicadores) {
    const y0 = yi, nombre = (c) => nombreVariable(variableDe(e, c.v) ?? { nombre: "Variable por elegir" }), que = (c) => `${nombre(c)}: ${respuesta(e, c) || "por definir"}`; yi = escribir(XI + 16, yi + 12, renglones(nombreIndicador(i), WI - 32, 15, 600, medir), 15, 600, "tinta") + 6;
    if (porCondiciones(i)) { if (i.tipo === "conteo") yi = escribir(XI + 24, yi, [`Número de ${loQueCuenta(e, i)}${sinRepetir(i) ? ", sin repetir" : ""}${i.cond.length ? " donde" : ""}`], 13, 400, "apagada") + 4; if (i.une === "minimo") yi = escribir(XI + 24, yi, [`Al menos ${i.cuantas} de ${i.cond.length}`], 13, 400, "apagada") + 4; i.cond.forEach((c, k) => toma(c.id, `${k && i.une !== "minimo" ? (i.une === "todas" ? "y " : "o ") : ""}${que(c)}`)); }
    else { const n = (id) => nombreVariable(variableDe(e, id) ?? { nombre: "variable por elegir" }); toma(`${i.id}:num`, `${i.tipo === "promedio" ? `${i.mediana ? "Mediana" : "Promedio"} de` : i.pct ? "Porcentaje que representa" : i.tipo === "suma" ? "Suma de" : "Total de"} ${n(i.num)}`); if (i.tipo === "razon") toma(`${i.id}:den`, `${i.pct ? "en" : "entre"} el total de ${n(i.den)}`); }
    for (const c of i.base) toma(c.id, `Solo si ${que(c)}`, true);
    if (hayMeta(i)) yi = escribir(XI + 24, yi + 2, [`Meta: ${metaEnTexto(e, i)}`], 13, 500, "marca") + 2;
    yi += 9; cajas.push({ tipo: "caja", x: XI, y: y0, w: WI, h: yi - y0, clase: "indicador" }); yi += 12;
  }
  const ejes = uniones(e), salen = e.variables.map((v) => v.id).filter((id) => ejes.some((x) => x.de === id)), x0 = X + W, ancho = XI - x0;
  for (const x of ejes) if (sale.has(x.de) && entra.has(`c:${x.a}`)) lineas.push({ tipo: "linea", d: camino(x0, sale.get(x.de), XI + 12, entra.get(`c:${x.a}`), x0 + (ancho * (salen.length - salen.indexOf(x.de))) / (salen.length + 1)), clase: x.base ? "base" : "suma" });
  internas(e).forEach((x, n) => { const a = entra.get(x.de), b = entra.get(x.a); if (a !== undefined && b !== undefined && Math.abs(a - b) > 1) lineas.push({ tipo: "linea", d: camino(X, a, X, b, X - 10 - (n % 4) * 7), clase: "interna" }); });
  let pie = Math.max(y, yi) + 20, x = 40;
  for (const [clase, t] of [["suma", "Suma al indicador o se calcula en él"], ["base", "Limita la base del indicador"], ["interna", "Una variable depende de otra"]]) if (lineas.some((l) => l.clase === clase)) { lineas.push({ tipo: "linea", d: `M${x} ${pie + 9}H${x + 34}`, clase }); escribir(x + 44, pie, [t], 12, 400, "apagada"); x += 74 + Math.ceil(medir(t, 12, 400)); }
  return { ancho: ANCHO, alto: Math.ceil(pie + 48), piezas: [...lineas, ...cajas, ...textos] };
}
