import { useMemo } from "react";
import { cifraEnTexto, esPct, metaEnTexto, nombreIndicador } from "../../dominio/medicion/estandar.js";
import { crucesDe } from "../../dominio/medicion/indicador.js";
import { POCOS, mapa, ordenarMapa } from "../../dominio/medicion/panorama.js";
import { useSesion } from "../../estado/sesion.js";
import { contar, decimal } from "../../textos/formatos.js";
import { Encabezado, Orden } from "../../ui/piezas.jsx";
import { conUnidad } from "../../ui/rango.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";

export const PANORAMA = "panorama", CAMBIO = "cambio";
const signo = (x) => `${x > 0.049 ? "+" : x < -0.049 ? "\u2212" : ""}${decimal(Math.abs(x))}`;

/** Una fila por territorio o grupo y una columna por indicador. Cada celda abre ese indicador con ese cruce. */
export function Panorama({ e, orden, ms, partes, ir, abrir }) {
  const cs = crucesDe(e), [cruce, elegir] = useSesion("panorama.cruce", "", true), cual = cs.find((x) => x.id === cruce) ?? cs.find((x) => x.id !== "grupo") ?? cs[0];
  const [ver, mostrar] = useSesion("panorama.ver", "", true), dos = ms.length > 1, cambio = dos && ver === CAMBIO, m = cambio ? ms.at(-1) : ms.find((x) => x.id === ver) ?? ms.at(-1), par = cambio ? ms[0] : null;
  const [por, ordenar] = useSesion("panorama.orden", null, true), M = useMemo(() => mapa(e, orden, cual.id, m.id, par?.id ?? null), [e, orden, cual.id, m.id, par?.id]);
  const k = M.columnas.findIndex((x) => x.indicador.id === por?.campo && !x.motivo), filas = k < 0 ? M.filas : ordenarMapa(M.filas, k, por.sentido);
  const alOrdenar = (campo) => ordenar(por?.campo !== campo ? { campo, sentido: -1 } : por.sentido < 0 ? { campo, sentido: 1 } : null);
  const texto = (x, w) => (x?.valor == null ? <span className="apagado">{x?.motivo ?? "Sin dato"}</span> : <b>{cambio ? `${signo(x.valor)}${esPct(w.indicador) ? " puntos" : ""}` : conUnidad(w, w.indicador, x.valor)}</b>);
  const base = (x, w) => (!x?.c || x.valor == null ? "" : cambio ? `${cifraEnTexto(w.indicador, x.antes.cifra)} a ${cifraEnTexto(w.indicador, x.c.cifra)}` : w.indicador.tipo === "porcentaje" ? `${x.c.si} de ${x.c.conDato}` : contar(x.c.conDato, e.uno, e.varios));
  const pocos = M.filas.some((f) => f.celdas.some((x) => x?.valor != null && x.pocos)), tonos = M.filas.some((f) => f.celdas.some((x) => x?.tono != null));
  return (
    <div className="vista">
      <Encabezado titulo="Resultados" detalle={e.nombre}><Segmentado rotulo="Resultados" opciones={partes} valor={PANORAMA} alElegir={(x) => ir("indicador", x)} /></Encabezado>
      <section className="bloque" aria-label="Panorama">
        <div className="bloque__titulo"><h2>Indicadores por {cual.nombre.toLowerCase()}, {cambio ? `cambio de ${par.nombre.toLowerCase()} a ${m.nombre.toLowerCase()}` : m.nombre.toLowerCase()}</h2></div>
        <div className="barra">{cs.length > 1 && <Segmentado rotulo="Cruce del panorama" opciones={cs} valor={cual.id} alElegir={elegir} />}
          {dos && <Segmentado rotulo="Cifra del panorama" opciones={[...ms, { id: CAMBIO, nombre: "Cambio" }]} valor={cambio ? CAMBIO : m.id} alElegir={mostrar} />}</div>
        <div className="tabla-caja tabla-caja--libre" tabIndex={0} role="region" aria-label="Indicadores por categoría"><table className="tabla tabla--mapa"><thead><tr><th scope="col">{cual.nombre}</th>
          {M.columnas.map(({ indicador: i, motivo }) => (motivo ? <th key={i.id} scope="col" className="num">{nombreIndicador(i)}</th> : <Orden key={i.id} scope="col" className="num" campo={i.id} orden={por ?? {}} alOrdenar={alOrdenar}>{nombreIndicador(i)}</Orden>))}</tr></thead>
          <tbody>{filas.map((f) => <tr key={f.nombre ?? "-"}><th scope="row">{f.nombre ?? <span className="apagado">Sin {cual.nombre.toLowerCase()}</span>}</th>{f.celdas.map((x, j) => { const { indicador: i, vista: w, motivo } = M.columnas[j]; return (
            <td key={i.id} className="num" data-r={nombreIndicador(i)} style={x?.tono == null ? undefined : { "--tono": `${Math.round(x.tono * 100)}%` }} data-tono={x?.tono == null ? undefined : ""}>{motivo ? <span className="apagado">{motivo}</span> : <button type="button" className="mapa__celda" onClick={() => abrir(i.id, cual.id, cambio ? "comparacion" : m.id)}><span className="oculto">{nombreIndicador(i)}, {f.nombre ?? `sin ${cual.nombre.toLowerCase()}`}: </span>{texto(x, w)}<small>{base(x, w)}{x?.valor != null && x.pocos && ", pocos casos"}</small></button>}</td>); })}</tr>)}</tbody>
          <tfoot><tr><th scope="row">Total</th>{M.columnas.map(({ indicador: i, vista: w, total, motivo }) => <td key={i.id} className="num" data-r={nombreIndicador(i)}>{motivo ? "" : <div>{texto(total, w)}<small>{base(total, w)}{!cambio && metaEnTexto(w, w.indicador) && `. Meta: ${metaEnTexto(w, w.indicador)}`}</small></div>}</td>)}</tr></tfoot></table></div>
        {tonos && <p className="escala-tono"><span>{cambio ? "Menor cambio" : "Cifra más baja"} de cada indicador</span><i aria-hidden /><span>{cambio ? "Mayor" : "Más alta"}</span></p>}
        <p className="apagado">{pocos ? `"Pocos casos": menos de ${POCOS} con dato. No entran en la escala. ` : ""}La meta es del total. Las diferencias entre categorías no llevan prueba de significancia.</p>
      </section>
    </div>
  );
}
