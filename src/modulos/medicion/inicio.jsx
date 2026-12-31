import { useMemo } from "react";
import { asuntos, cifrasPorMedicion } from "../../dominio/medicion/atencion.js";
import { cifraEnTexto, hayMeta, metaEnTexto, nombreIndicador } from "../../dominio/medicion/estandar.js";
import { loQueFalta } from "../../dominio/medicion/indicador.js";
import { contar, hoyIso } from "../../textos/formatos.js";
import { Boton, Encabezado, IconoTono, Resultado } from "../../ui/piezas.jsx";
import { conUnidad } from "../../ui/rango.jsx";
import { Estudios } from "./estudios.jsx";

const TONO = { alto: "critico", medio: "medio", bajo: "incompleto" }, META = { Alcanzada: "bien", "No alcanzada": "bajo", "Por confirmar": "medio" };

/** Lo que falta atender, la cifra de cada indicador y el estudio abierto. Funciona también con el estándar incompleto. */
export function Inicio({ estudio: e, orden, rev, errores, ir, elegirIndicador }) {
  const hoy = hoyIso(), l = useMemo(() => asuntos(e, { orden, rev, errores, hoy }), [e, orden, rev, errores, hoy]), p = useMemo(() => cifrasPorMedicion(e, orden), [e, orden]);
  const abrir = (i) => { elegirIndicador(i.id); ir("indicador", p.mediciones.at(-1)?.id); };
  return (
    <div className="vista">
      <Encabezado titulo="Inicio" detalle={e.nombre} />
      <section className="bloque" aria-label="Por atender">
        <div className="bloque__titulo"><h2>Por atender</h2></div>
        {l.length ? <ul className="asuntos">{l.map((x) => <li key={x.id}><IconoTono tono={TONO[x.nivel]} /><div><b>{x.texto}</b>{x.detalle && <p>{x.detalle}</p>}</div>{x.accion && <Boton onClick={() => ir(...x.ir)} aria-label={`${x.accion}: ${x.texto}`}>{x.accion}</Boton>}</li>)}</ul>
          : <p className="apagado">No queda nada por atender.</p>}
      </section>
      {p.mediciones.length > 0 && <section className="bloque" aria-label="Indicadores">
        <div className="bloque__titulo"><h2>Indicadores</h2></div>
        <table className="tabla tabla--inicio"><thead><tr><th scope="col">Indicador</th>{p.mediciones.map((m) => <th key={m.id} scope="col" className="num">{m.nombre}</th>)}<th scope="col">Meta</th></tr></thead>
          <tbody>{p.filas.map(({ indicador: i, falta, vista, valores, meta }) => <tr key={i.id}>
            <td>{falta ? <>{nombreIndicador(i)}<small>{falta}</small></> : <button type="button" className="fila__nombre" onClick={() => abrir(i)}>{nombreIndicador(i)}</button>}</td>
            {valores.map((c, k) => <td key={p.mediciones[k].id} className="num" data-r={p.mediciones[k].nombre}>{!c ? <span className="apagado">Sin datos</span> : <><b>{conUnidad(vista, vista.indicador, c.cifra)}</b><small>{i.tipo === "porcentaje" ? `${c.si} de ${c.conDato}` : contar(c.conDato, e.uno, e.varios)}{!c.pendientes ? "" : c.minimo !== null && c.maximo !== null ? `, entre ${cifraEnTexto(vista.indicador, c.minimo)} y ${cifraEnTexto(vista.indicador, c.maximo)}` : `, con ${loQueFalta(c)}`}</small></>}</td>)}
            <td data-r="Meta">{meta ? <><Resultado r={{ tono: META[meta], nombre: meta }} /><small>{metaEnTexto(vista, vista.indicador)}</small></> : <span className="apagado">{!falta && hayMeta(i) ? metaEnTexto(e, i) : "Sin meta"}</span>}</td></tr>)}</tbody></table>
      </section>}
      <Estudios e={e} ir={ir} />
    </div>
  );
}
