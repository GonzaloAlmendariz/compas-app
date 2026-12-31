import { useMemo } from "react";
import { filtrar, useEstado } from "../estado/tienda.js";
import { FiltroPeriodo, usePeriodo } from "./periodo.jsx";
import { enPeriodo } from "../dominio/periodos.js";
import { criteriosBajos, puntajePorSeccion, porRegion as agrupar, resultadosPosibles, resumir } from "../dominio/resumen.js";
import { contar, decimal, porcentaje } from "../textos/formatos.js";
import { Boton, Encabezado, Vacio } from "../ui/piezas.jsx";
import { nombresDe } from "../dominio/ficha.js";
import { columnaTipo, porRegion } from "../datos/consolidado-docx.js";

export function Regiones({ calculo, ir }) {
  const { trabajo: { ficha } } = useEstado(), { filtros } = usePeriodo(calculo);
  const lista = useMemo(() => calculo.productores.filter((p) => enPeriodo(p, filtros.periodo) && (!filtros.tipo || p.tipo === filtros.tipo)), [calculo, filtros.tipo, filtros.periodo]);
  const posibles = resultadosPosibles(ficha);
  const nombres = nombresDe(ficha), total = resumir(lista, ficha), regiones = agrupar(lista, ficha), bajos = criteriosBajos(lista), secciones = puntajePorSeccion(lista, ficha);
  const abrir = (region, resultado = "") => { filtrar({ region, resultado, texto: "" }); ir("resultados"); };
  const mayor = Math.max(1, ...regiones.map((r) => r.total));
  return (
    <div className="vista">
      <Encabezado titulo="Regiones" />
      <div className="barra"><FiltroPeriodo calculo={calculo} id="regiones-periodo" /><select id="regiones-tipo" aria-label={nombres.tipo} value={filtros.tipo} onChange={(e) => filtrar({ tipo: e.target.value })}><option value="">{columnaTipo({ nombres })}</option>{ficha.catalogos.tipo.map((r) => <option key={r.valor}>{r.rotulo}</option>)}</select></div>
      {!lista.length ? <Vacio titulo={calculo.productores.length ? "Ninguna evaluación cumple los filtros." : "Todavía no hay registros cargados."}>{calculo.productores.length > 0 && <Boton onClick={() => filtrar({ tipo: "", periodo: "" })}>Quitar filtros</Boton>}</Vacio> : (
        <>
          <section className="bloque">
            <div className="bloque__titulo"><h2>{porRegion({ nombres })}</h2><p>Base: {contar(total.total, "evaluación", "evaluaciones")}. La mediana usa las {total.conPuntaje} con puntaje completo.</p></div>
            <ul className="leyenda">{posibles.map((r) => <li key={r.id}><i className={`muestra dato--${r.tono}`} />{r.nombre}<b>{total.cuenta[r.id]}</b></li>)}</ul>
            <table className="tabla tabla--regiones">
              <thead><tr><th>{nombres.region}</th><th>Evaluaciones por resultado</th><th className="num">Total</th><th className="num">Mediana del puntaje</th></tr></thead>
              <tbody>{regiones.map((r) => (
                <tr key={r.region}>
                  <td><button type="button" className="fila__nombre" onClick={() => abrir(r.region)}>{r.region}</button></td>
                  <td><div className="apilada" style={{ width: `${(100 * r.total) / mayor}%` }}>{posibles.filter((x) => r.cuenta[x.id]).map((x) => (
                    <button key={x.id} type="button" className={`apilada__tramo dato--${x.tono}`} style={{ flexGrow: r.cuenta[x.id] }} title={`${x.nombre}: ${r.cuenta[x.id]} (${porcentaje(r.cuenta[x.id], r.total)})`} aria-label={`${r.region}, ${x.nombre}: ${r.cuenta[x.id]}`} onClick={() => abrir(r.region, x.id)}>{r.cuenta[x.id]}</button>
                  ))}</div></td>
                  <td className="num">{r.total}</td><td className="num">{r.mediana === null ? "Sin puntaje" : decimal(r.mediana)}</td>
                </tr>
              ))}</tbody>
              <tfoot><tr><td>Todas</td><td /><td className="num">{total.total}</td><td className="num">{total.mediana === null ? "Sin puntaje" : decimal(total.mediana)}</td></tr></tfoot>
            </table>
          </section>
          {secciones.length > 1 && <section className="bloque">
            <div className="bloque__titulo"><h2>Puntaje por sección</h2><p>Promedio de 0 a 100 puntos entre las evaluaciones con la sección completa.</p></div>
            <table className="tabla tabla--criterios">
              <thead><tr><th>Sección</th><th>Promedio</th><th className="num">Evaluaciones</th></tr></thead>
              <tbody>{secciones.map((s) => (
                <tr key={s.id}><td>{s.nombre}<span className="fila__apoyo">{s.parte}</span></td>
                  <td><div className="medida"><div><i style={{ width: `${s.promedio}%` }} /></div><b>{decimal(s.promedio)}</b></div></td><td className="num">{s.base}</td></tr>
              ))}</tbody>
            </table>
          </section>}
          <section className="bloque">
            <div className="bloque__titulo"><h2>Criterios con menor puntaje</h2><p>Promedio de 0 a 100 puntos entre quienes respondieron.</p></div>
            <table className="tabla tabla--criterios">
              <thead><tr><th>Criterio</th><th>Promedio</th><th className="num">Respondieron</th></tr></thead>
              <tbody>{bajos.map((b) => (
                <tr key={b.criterio.id}><td>{b.criterio.texto}<span className="fila__apoyo">{b.seccion.nombre}</span></td>
                  <td><div className="medida"><div><i style={{ width: `${b.promedio}%` }} /></div><b>{decimal(b.promedio)}</b></div></td><td className="num">{b.base}</td></tr>
              ))}</tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
