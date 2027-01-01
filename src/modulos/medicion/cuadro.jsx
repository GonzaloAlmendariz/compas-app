// Un cuadro del tablero: su título, su cifra y su gráfico. Se ve igual en el automático, en uno propio y en la ventana que los ofrece.
import { useLayoutEffect, useRef, useState } from "react";
import { graficoDe, leido, tablaDe } from "../../datos/tablero-pptx.js";
import { baseDe, cifraDe, valorEnTexto } from "../../dominio/medicion/cuadros.js";
import { cifraEnTexto, metaEnTexto, seAcumula, escalaDe } from "../../dominio/medicion/estandar.js";
import { estadoDeMeta, parteDeMeta } from "../../dominio/medicion/tablero.js";
import { decimal } from "../../textos/formatos.js";
import { Resultado, cx } from "../../ui/piezas.jsx";
import { Rango } from "../../ui/rango.jsx";
import { altoDe, GraficoDeSeries } from "./grafico-series.jsx";

const META = { alcanzada: { tono: "bien", nombre: "Alcanzada" }, falta: { tono: "bajo", nombre: "No alcanzada" }, depende: { tono: "medio", nombre: "Por confirmar" } };
/** Mientras siguen llegando registros, una meta que falta todavía se puede alcanzar. */
export const POR_ALCANZAR = { tono: "incompleto", nombre: "Por alcanzar" };
export const resultadoDeMeta = (e, i, c) => { const cual = estadoDeMeta(i, c); return cual === "falta" && e.continuo ? POR_ALCANZAR : META[cual]; };

/** El gráfico toma el ancho de su lugar. Al pasar el cursor, un globo dice el nombre y cada cifra con su base. */
function Dibujo({ x, aspecto, quieto }) {
  const caja = useRef(null), [[w, h], medir] = useState([360, 0]), [k, elegir] = useState(null), [p, mover] = useState([0, 0]);
  useLayoutEffect(() => { const c = caja.current, f = () => c.clientWidth && medir((y) => (y[0] === c.clientWidth && y[1] === c.clientHeight ? y : [c.clientWidth, c.clientHeight])); f(); if (!globalThis.ResizeObserver) return; const o = new ResizeObserver(f); o.observe(c); return () => o.disconnect(); }, []);
  const g = { ...graficoDe(x, { t: 12.5, aspecto, rotulos: true }), encima: w < 520 }, alto = altoDe(g, w), fila = k !== null && x.eje[k];
  return <div ref={caja} className="celda-t__plano" style={{ minHeight: alto }} role="img" aria-label={leido(x)} onPointerMove={quieto ? undefined : (y) => { const r = y.currentTarget.getBoundingClientRect(); mover([y.clientX - r.left, y.clientY - r.top]); }}>
    <div aria-hidden><GraficoDeSeries g={g} w={w} h={Math.max(alto, h)} elegida={k} alPasar={quieto ? undefined : elegir} /></div>
    {fila && <div className="celda-t__globo" aria-hidden style={{ top: p[1] + 14, ...(p[0] > w / 2 ? { right: w - p[0] + 10 } : { left: p[0] + 14 }) }}><b>{fila.nombre}</b>{x.series.map((s, j) => <span key={s}>{x.series.length > 1 && <i style={{ background: `var(--t-${g.tonos[j]}, #${g.tonos[j]})` }} />}{x.series.length > 1 && `${s}: `}{valorEnTexto(x, x.valores[k][j])}<small>{x.nuevos ? `${valorEnTexto(x, x.nuevos[k])} nuevos` : x.cuantos ? `${x.cuantos[k][j]} de ${x.casos[k][j]}` : x.base ? `${x.casos[k][j]} con dato` : ""}</small></span>)}</div>}
  </div>;
}
const TablaDeCuadro = ({ x, alta }) => { const [cab, ...filas] = tablaDe(x); return <div className={cx("tabla-caja tabla-caja--libre celda-t__tabla", alta && "celda-t__tabla--alta")} tabIndex={0} role="region" aria-label={`Tabla de ${x.titulo}`}><table className="tabla"><thead><tr>{cab.map((c, j) => <th key={j} scope="col" className={j ? "num" : undefined}>{c}</th>)}</tr></thead><tbody>{filas.map((f, i) => <tr key={i}>{f.map((c, j) => (j ? <td key={j} className="num">{c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}</tbody></table></div>; };

/**
 * @param x lo que devuelve cuadro() @param b el cuadro guardado, para su texto @param grande la cifra principal de la pantalla
 * @param quieto sin globo ni nada que se pulse, para una vista previa @param children lo que va al pie
 */
export function Cuadro({ e, x, b, aspecto, quieto, grande, children }) {
  const T = quieto ? "span" : grande ? "h2" : "h3", texto = x.falta ? "" : x.total ? baseDe(x) : x.base, notas = x.falta || x.total || x.texto ? "" : baseDe({ notas: x.notas }); // las notas de un reparto van al pie: así sus barras empiezan a la altura de las vecinas
  if (x.texto) return <><T className="celda-t__titulo">{x.titulo}</T><div className="celda-t__texto">{(b.texto ?? "").split(/\n+/).filter((t) => t.trim()).map((t, k) => <p key={k}>{t}</p>)}{!(b.texto ?? "").trim() && <p className="apagado">Sin texto todavía.</p>}</div></>;
  const sola = x.forma === "cifra", i = x.indicador, meta = !x.falta && x.meta !== null && x.meta !== undefined, c = x.total && cifraDe(x), estado = meta && resultadoDeMeta(e, i, x.total), parte = meta && parteDeMeta(i, x.total.cifra);
  return <>
    <div className="celda-t__cabeza"><T className={cx("celda-t__titulo", grande && "celda-t__titulo--grande")}>{x.titulo}</T>{x.detalle && <p>{x.detalle}</p>}</div>
    {x.falta ? <p className="celda-t__falta">{x.falta}</p> : <>
      {c && <p className={cx("celda-t__cifra", sola && "celda-t__cifra--sola", grande && "celda-t__cifra--grande")}><b>{c.cifra}{c.unidad && <small> {c.unidad}</small>}</b>{estado && <Resultado r={estado} />}</p>}
      {texto && <p className="celda-t__base">{texto}</p>}
      {meta && <div className="celda-t__meta"><Rango e={x.w} c={x.total} i={i} escala={seAcumula(i) ? { minimo: 0, maximo: Math.max(i.meta, x.total.maximo ?? 0, x.total.cifra ?? 0) } : escalaDe(x.w, i, [x.total.maximo, x.total.cifra, i.meta])} /><p>{typeof parte === "number" ? `${decimal(parte)} % de la meta: ${metaEnTexto(x.w, i)}` : `Meta: ${metaEnTexto(x.w, i)}`}</p></div>}
      {sola ? null : x.forma === "tabla" ? <TablaDeCuadro x={x} alta={x.eje.length > 9} /> : <Dibujo x={x} aspecto={aspecto} quieto={quieto} />}
    </>}
    {notas && <p className="celda-t__base">{notas}</p>}
    {x.nota && <p className="celda-t__nota">{x.nota}</p>}{children}
  </>;
}
/** Un cuadro con una sola serie puede ir sobre el color de marca. Uno que compara grupos necesita fondo blanco para que sus colores se distingan. */
export const sobreMarca = (x) => !x.falta && !x.texto && !["tabla", "apiladas"].includes(x.forma) && x.series.length < 2;
/** La cifra para copiar: "Talleres realizados: 58". */
export const enUnaLinea = (x) => (x.total ? `${x.titulo}: ${cifraEnTexto(x.indicador, x.total.cifra)}${x.unidad ? ` ${x.unidad}` : ""}${x.base ? ` (${x.base})` : ""}` : `${x.titulo}. ${leido(x)}`);
