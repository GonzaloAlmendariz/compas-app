// Cómo cambia cada pregunta de un periodo a otro, y cuántos registros llegaron en cada uno.
import { useState } from "react";
import { contar, decimal } from "../../textos/formatos.js";
import { cx } from "../../ui/piezas.jsx";

export const POR_PASO = { semana: "por semana", mes: "por mes", trimestre: "por trimestre", anio: "por año" };
/** Con muchos periodos, solo algunos llevan su nombre y su cifra, contados desde el último. */
const va = (k, n, caben) => (n - 1 - k) % Math.ceil(n / caben) === 0;
export const valorDeEvolucion = (x, v) => (v === null ? "sin respuestas" : x.medida === "porcentaje" ? `${decimal(v)} %` : x.medida === "puntos" ? `${decimal(v)} de ${x.maximo} puntos` : `${decimal(v)}${x.unidad ? ` ${x.unidad}` : ""}`);

/** Una línea con la cifra de cada periodo. El eje es el de la pregunta: una escala de 1 a 5 va de 1 a 5. */
export function Evolucion({ e, x }) {
  const l = x.periodos, n = l.length, [elegido, elegir] = useState(null), k = elegido ?? l.findLastIndex((p) => p.valor !== null), y = l[k], alto = (v) => (100 * (v - x.minimo)) / (x.maximo - x.minimo), en = (i) => (100 * (i + 0.5)) / n;
  const tramos = [[]]; l.forEach((p, i) => (p.valor === null ? tramos.push([]) : tramos.at(-1).push(`${en(i)},${100 - alto(p.valor)}`))); // un periodo sin respuestas corta la línea
  return <figure className="evolucion"><p className="evolucion__titulo">{x.medida === "porcentaje" ? `"${x.respuesta}"` : "Promedio"} {POR_PASO[x.paso]}</p>
    <div className="evolucion__plano" role="img" aria-label={l.map((p) => `${p.nombre}: ${valorDeEvolucion(x, p.valor)}`).join(". ")} onPointerLeave={() => elegir(null)}>
      <span className="evolucion__tope" aria-hidden>{x.maximo}</span><span className="evolucion__base" aria-hidden>{x.minimo}</span>
      <div className="evolucion__area"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>{tramos.filter((t) => t.length > 1).map((t) => <polyline key={t[0]} points={t.join(" ")} />)}</svg>
        {l.map((p, i) => <div key={p.desde} className={cx("evolucion__paso", i === k && "es-actual")} style={{ left: `${en(i)}%`, width: `${100 / n}%` }} onPointerEnter={() => elegir(i)} onPointerDown={() => elegir(i)}>{p.valor !== null && <i style={{ bottom: `${alto(p.valor)}%` }}>{(va(i, n, 10) || i === k) && <b>{decimal(p.valor)}</b>}</i>}</div>)}</div></div>
    <div className="columnas__eje evolucion__eje" aria-hidden>{l.map((p, i) => <span key={p.desde}>{va(i, n, 10) ? p.corto : ""}</span>)}</div>
    <figcaption><b>{y.nombre.replace(/^./, (c) => c.toUpperCase())}</b>: {valorDeEvolucion(x, y.valor)}{y.n > 0 && `, ${contar(y.n, e.uno || "registro", e.varios || "registros")}`}{x.sinFecha > 0 && `. ${contar(x.sinFecha, e.uno || "registro", e.varios || "registros")} sin fecha, solo en el total`}</figcaption></figure>;
}
/** Cuántos registros llegaron en cada periodo. */
export function Llegada({ e, x }) {
  const l = x.periodos, n = l.length, tope = Math.max(...l.map((p) => p.n));
  return <section className="llegada" aria-label={`${e.varios || "registros"} ${POR_PASO[x.paso]}`}><h3>{(e.varios || "registros").replace(/^./, (c) => c.toUpperCase())} {POR_PASO[x.paso]}</h3>
    <div className="llegada__plano" role="img" aria-label={l.map((p) => `${p.nombre}: ${p.n}`).join(". ")}>{l.map((p, i) => <div key={p.desde} title={`${p.nombre}: ${contar(p.n, e.uno || "registro", e.varios || "registros")}`}>{va(i, n, 16) && <b>{p.n}</b>}<i style={{ height: `calc((100% - 18px) * ${p.n / tope})` }} /></div>)}</div>
    <div className="columnas__eje" aria-hidden>{l.map((p, i) => <span key={p.desde}>{va(i, n, 16) ? p.corto : ""}</span>)}</div>{x.sinFecha > 0 && <p className="apagado">{contar(x.sinFecha, e.uno || "registro", e.varios || "registros")} sin fecha.</p>}</section>;
}
/** Las mismas barras, sin título, con la última resaltada. Para un resumen junto a su total. */
export function Barras({ e, x }) {
  const l = x.periodos, n = l.length, tope = Math.max(...l.map((p) => p.n));
  return <div className="llegada-corta" role="img" aria-label={l.map((p) => `${p.nombre}: ${contar(p.n, e.uno || "registro", e.varios || "registros")}`).join(". ")}>{l.map((p, i) => <div key={p.desde} title={p.nombre} className={cx(i === n - 1 && "es-ultima", (n - 1 - i) % 2 === 1 && "es-alterna")}><b>{va(i, n, 12) ? p.n : ""}</b><i style={{ height: `calc((100% - 44px) * ${p.n / tope})` }} /><span>{va(i, n, 8) ? p.corto : ""}</span></div>)}</div>;
}
