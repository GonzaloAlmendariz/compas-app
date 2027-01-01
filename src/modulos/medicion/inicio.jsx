import { Check } from "lucide-react";
import { useMemo } from "react";
import { asuntos, cifrasPorMedicion } from "../../dominio/medicion/atencion.js";
import { camino } from "../../dominio/medicion/camino.js";
import { CONTINUO, cifraEnTexto, hayMeta, metaEnTexto, nombreIndicador } from "../../dominio/medicion/estandar.js";
import { casosEnTexto, loQueFalta, rangoEnTexto } from "../../dominio/medicion/indicador.js";
import { hoyIso } from "../../textos/formatos.js";
import { Boton, Encabezado, IconoTono, Resultado } from "../../ui/piezas.jsx";
import { conUnidad } from "../../ui/rango.jsx";
import { CopiaDelEstudio } from "./estudios.jsx";
import { Siguientes } from "./siguientes.jsx";
import { POR_ALCANZAR } from "./tablero.jsx";

const TONO = { alto: "critico", medio: "medio", bajo: "incompleto" }, META = { Alcanzada: "bien", "No alcanzada": "bajo", "Por confirmar": "medio" };

/** En una tabla el rango va en corto: la frase completa está en el tablero y en Resultados. */
const entre = (i, c) => <span title={rangoEnTexto(i, c) || undefined}>{loQueFalta(c)}{rangoEnTexto(i, c) && c.minimo !== null && c.maximo !== null && <><br />{cifraEnTexto(i, c.minimo)} a {cifraEnTexto(i, c.maximo)}</>}</span>;

/** Lo que falta atender, la cifra de cada indicador y el estudio abierto. Funciona también con el estándar incompleto. */
export function Inicio({ estudio: e, orden, rev, errores, ir, elegirIndicador }) {
  const hoy = hoyIso(), empieza = !e.fuentes.length && !errores.length, l = useMemo(() => asuntos(e, { orden, rev, errores, hoy }).filter((x) => x.id !== "copia" && !(empieza && x.id === "sin-fuentes")) /* la copia tiene su propio panel */, [e, orden, rev, errores, hoy]), p = useMemo(() => cifrasPorMedicion(e, orden), [e, orden]);
  const abrir = (i) => { elegirIndicador(i.id); ir("indicador", p.mediciones.at(-1)?.id); };
  return (
    <div className="vista vista--dos">
      <Encabezado titulo="Inicio" />
      <ol className="camino" aria-label="Pasos del estudio">{camino(e, { orden, rev, errores }).map((x, k) => <li key={x.id} className={`es-${x.estado}`}><button type="button" aria-current={x.estado === "sigue" ? "step" : undefined} onClick={() => ir(...x.ir)}><i>{x.estado === "hecho" ? <Check size={14} aria-label="Hecho" /> : k + 1}</i><b>{x.nombre}</b><small>{x.detalle}</small></button></li>)}</ol>
      {empieza && <Siguientes e={e} ir={ir} />}
      <div className="vista__columna">{(l.length > 0 || !empieza) && <section className="bloque" aria-label="Por atender">
        <div className="bloque__titulo"><h2>Por atender</h2></div>
        {l.length ? <ul className="asuntos">{l.map((x) => <li key={x.id}><IconoTono tono={TONO[x.nivel]} /><div><b>{x.texto}</b>{x.detalle && <p>{x.detalle}</p>}</div>{x.accion && <Boton onClick={() => ir(...x.ir)} aria-label={`${x.accion}: ${x.texto}`}>{x.accion}</Boton>}</li>)}</ul>
          : <p className="apagado">No queda nada por atender.</p>}
      </section>}
      {p.mediciones.length > 0 && e.indicadores.length > 0 && <section className="bloque" aria-label="Indicadores">
        <div className="bloque__titulo bloque__titulo--accion"><h2>Indicadores</h2><Boton onClick={() => ir("tablero")}>Ver tablero</Boton></div>
        <table className="tabla tabla--inicio"><thead><tr><th scope="col">Indicador</th>{p.mediciones.map((m) => <th key={m.id} scope="col" className="num">{m.id === CONTINUO ? "Cifra" : m.nombre}</th>)}<th scope="col">Meta</th></tr></thead>
          <tbody>{p.filas.map(({ indicador: i, falta, vista, valores, meta }) => <tr key={i.id}>
            <td>{falta ? <>{nombreIndicador(i)}<small>{falta}</small></> : <button type="button" className="fila__nombre" onClick={() => abrir(i)}>{nombreIndicador(i)}</button>}</td>
            {valores.map((c, k) => <td key={p.mediciones[k].id} className="num" data-r={p.mediciones[k].id === CONTINUO ? "Cifra" : p.mediciones[k].nombre}>{!c ? <span className="apagado">Sin datos</span> : <><b>{conUnidad(vista, vista.indicador, c.cifra)}</b><small>{i.tipo === "conteo" && !i.cond.length ? "" : casosEnTexto(e, i, c)}</small>{c.pendientes > 0 && <small>{entre(vista.indicador, c)}</small>}</>}</td>)}
            <td data-r="Meta">{meta ? <><Resultado r={e.continuo && meta === "No alcanzada" ? POR_ALCANZAR : { tono: META[meta], nombre: meta }} /><small>{metaEnTexto(vista, vista.indicador)}</small></> : <span className="apagado">{!falta && hayMeta(i) ? metaEnTexto(e, i) : "Sin meta"}</span>}</td></tr>)}</tbody></table>
      </section>}
      {orden && e.fuentes.length > 0 && !e.indicadores.length && <section className="bloque" aria-label="Indicadores"><div className="bloque__titulo"><h2>Indicadores</h2><p>Ninguno todavía. Con las respuestas cargadas se puede calcular, por ejemplo, un porcentaje o un promedio.</p></div><div className="botones"><Boton tipo="principal" onClick={() => ir("estandar")}>Definir indicador</Boton><Boton onClick={() => ir("tablero")}>Ver respuestas</Boton></div></section>}
      </div>
      <CopiaDelEstudio e={e} ir={ir} />
    </div>
  );
}
