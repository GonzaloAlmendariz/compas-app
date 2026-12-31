import { useMemo, useState } from "react";
import { useSesion } from "../../estado/sesion.js";
import { cuenta, enLista, nombreMedicion } from "../../dominio/medicion/estandar.js";
import { avance, calcular, comparar, contraFijada, crucesDe, cruzar, efectos, medicionesConDatos } from "../../dominio/medicion/indicador.js";
import { contar, decimal } from "../../textos/formatos.js";
import { Boton, DePersona, Encabezado, Resultado, Vacio, cx } from "../../ui/piezas.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";

const pc = (x) => (x === null ? "Sin dato" : `${decimal(x)}\u00a0%`);
const signo = (x) => `${x > 0.049 ? "+" : x < -0.049 ? "\u2212" : ""}${decimal(Math.abs(x))}`;

const lado = (x) => (x > 84 ? "a-la-izquierda" : x < 12 ? "a-la-derecha" : "");
/** Barra de 0 a 100 con la cifra, el tramo que dejan los datos por revisar y la meta. */
function Rango({ c, meta, grande }) {
  if (c.cifra === null) return <div className="rango" />;
  return (
    <div className={cx("rango", grande && "rango--grande")} role="img" aria-label={`${pc(c.cifra)}, entre ${pc(c.minimo)} y ${pc(c.maximo)}${meta === null || meta === undefined ? "" : `. Meta: ${meta} %`}`}>
      <div className="rango__pista"><i className="rango__firme" style={{ width: `${c.minimo}%` }} />{c.pendientes > 0 && <i className="rango__abierto" style={{ width: `${c.maximo - c.minimo}%` }} />}</div>
      <b className="rango__cifra" style={{ left: `${c.cifra}%` }}>{grande && <span className={lado(c.cifra)}>Cifra</span>}</b>
      {meta !== null && meta !== undefined && <b className="rango__meta" style={{ left: `${meta}%` }}>{grande && <span className={lado(meta)}>Meta {meta} %</span>}</b>}
      {grande && <div className="rango__fin" aria-hidden><span>{meta === null || meta === undefined || meta > 14 ? 0 : ""}</span><span>{meta === null || meta === undefined || meta < 86 ? 100 : ""}</span></div>}
    </div>
  );
}

export function Indicador({ estudio: e, orden, elemento, ir }) {
  const ms = medicionesConDatos(e), m = ms.find((x) => x.id === elemento)?.id ?? ms[0]?.id;
  const [cruce, elegir] = useSesion("resultados.cruce", "", true);
  const ef = useMemo(() => (m ? efectos(e, orden, m) : []), [e, orden, m]);
  const fijada = useMemo(() => (m ? contraFijada(e, m) : null), [e, m]);
  if (!m) return <div className="vista"><Encabezado titulo="Resultados" detalle={e.indicador.nombre} /><Vacio titulo="Todavía no hay registros para calcular."><Boton onClick={() => ir("fuentes")}>Cargar una fuente</Boton></Vacio></div>;
  const c = calcular(e, orden, m), { uno, varios, meta } = e.indicador, cs = crucesDe(e), cual = cs.find((x) => x.id === cruce) ?? cs[0];
  return (
    <div className="vista">
      <Encabezado titulo="Resultados" detalle={e.indicador.nombre} recorrido="indicador" ofrecer>{ms.length > 1 && <Segmentado rotulo="Medición" opciones={ms} valor={m} alElegir={(x) => ir("indicador", x)} />}</Encabezado>
      <section className="bloque" aria-label="Cifra del indicador" data-ayuda="cifra">
        <div className="cifra"><b>{pc(c.cifra)}</b><div><p><strong>{c.si} de {contar(c.conDato, uno, varios)}</strong> con dato, {nombreMedicion(m).toLowerCase()}</p>
          {c.pendientes > 0 ? <p>Con {c.pendientes} por revisar, la cifra quedaría entre {pc(c.minimo)} y {pc(c.maximo)}. <Boton tipo="enlace" onClick={() => ir("decisiones")}>Ver Revisión</Boton></p> : <p>Ningún dato queda por revisar.</p>}</div></div>
        <Rango c={c} meta={meta} grande />
        {c.pendientes > 0 && <ul className="leyenda"><li><i className="muestra rango__firme" />Mínimo con lo ya revisado</li><li><i className="muestra rango__abierto" />Depende de los datos por revisar</li></ul>}
        <p className="apagado">{cuenta(e)}.</p>
        {fijada ? <div className="aviso aviso--medio"><div><p>La definición cambió después de fijarse. Con la definición fijada, la cifra sería {pc(fijada.cifra)}.</p></div></div>
          : !e.fijada && <div className="aviso aviso--medio"><div><p>La definición no está fijada.</p><Boton tipo="enlace" onClick={() => ir("estandar")}>Fijarla en Estándar</Boton></div></div>}
      </section>
      <section className="bloque" aria-label="Efecto de cada decisión" data-ayuda="efecto">
        <div className="bloque__titulo"><h2>Efecto de cada decisión</h2><p>Cifra que resultaría si esa decisión hubiera sido otra. La línea vertical es la cifra actual, {pc(c.cifra)}.</p></div>
        {!ef.length ? <p className="apagado">Ninguna decisión tomada afecta esta medición.</p> : <Efectos ef={ef} c={c} e={e} />}
      </section>
      {cual && <section className="bloque" aria-label="Resultados por cruce" data-ayuda="cruce">
        <div className="bloque__titulo bloque__titulo--accion"><h2>Resultados por {cual.nombre.toLowerCase()}</h2>{cs.length > 1 && <Segmentado rotulo="Cruce" opciones={cs} valor={cual.id} alElegir={elegir} />}</div>
        <table className="tabla tabla--rango"><thead><tr><th scope="col">{cual.nombre}</th><th scope="col" className="ancho">De 0 a 100</th><th scope="col" className="num">Cifra</th><th scope="col" className="num">Base</th><th scope="col" className="num">Por revisar</th></tr></thead><tbody>
          {cruzar(e, orden, m, cual.id).map((x) => <tr key={x.nombre ?? "-"}><td>{x.nombre ?? <span className="apagado">Sin {cual.nombre.toLowerCase()}</span>}</td><td className="ancho"><Rango c={x} meta={meta} /></td><td className="num"><b>{pc(x.cifra)}</b></td><td className="num" data-r="Base">{x.conDato}</td><td className="num" data-r="Por revisar">{x.pendientes}</td></tr>)}
        </tbody></table>
      </section>}
      {ms.length > 1 && <Comparacion e={e} orden={orden} a={ms[0]} b={ms.at(-1)} />}
      {e.padron.length > 0 && <Muestra a={avance(e, orden, m)} e={e} />}
    </div>
  );
}

function Efectos({ ef, c, e }) {
  const [todos, ver] = useState(false), visibles = todos ? ef : ef.slice(0, 8);
  return <><table className="tabla tabla--rango tabla--efecto"><thead><tr><th scope="col">Decisión</th><th scope="col" className="ancho">De 0 a 100</th><th scope="col" className="num">Con otra respuesta</th></tr></thead><tbody>
    {visibles.map((x) => { const a = Math.min(x.minimo ?? c.cifra, c.cifra), b = Math.max(x.maximo ?? c.cifra, c.cifra); return <tr key={x.clave}><td><b>{x.nombre}</b> <DePersona>{x.elegido}</DePersona><small>{contar(x.registros, x.tipo === "repetido" ? "registro" : e.indicador.uno, x.tipo === "repetido" ? "registros" : e.indicador.varios)}{x.fuente && `, ${x.fuente}`}</small></td>
      <td className="ancho"><div className="efecto" aria-hidden><i style={{ left: `${a}%`, width: `${b - a}%` }} /><b style={{ left: `${c.cifra}%` }} /></div></td>
      <td className="num">{x.mueve ? (x.maximo - x.minimo > 0.05 ? `${decimal(x.minimo)} a ${pc(x.maximo)}` : pc(x.minimo)) : "No cambia"}</td></tr>; })}
  </tbody></table>{ef.length > 8 && <Boton tipo="enlace" onClick={() => ver(!todos)}>{todos ? "Mostrar las ocho con más efecto" : `Mostrar las ${ef.length}`}</Boton>}</>;
}

const NIVEL = { comparable: { tono: "bien", nombre: "Comparable" }, reservas: { tono: "medio", nombre: "Comparable con reservas" }, no: { tono: "bajo", nombre: "No comparable" } };
function Comparacion({ e, orden, a, b }) {
  const c = comparar(e, orden, a.id, b.id), no = c.nivel === "no", filas = [...c.grupos, c.total];
  const dif = (x) => (x ? <><b>{signo(x.valor)}</b><small>{signo(x.minimo)} a {signo(x.maximo)}</small></> : "Sin dato");
  return (
    <section className="bloque" aria-label="Comparación entre mediciones" data-ayuda="comparacion">
      <div className="bloque__titulo bloque__titulo--accion"><h2>{a.nombre} y {b.nombre.toLowerCase()}</h2><Resultado r={NIVEL[c.nivel]} /></div>
      {c.razones.length > 0 && <ul className="aviso aviso--medio aviso--lista">{c.razones.map((r) => <li key={r.texto}>{r.texto}.</li>)}</ul>}
      <table className="tabla tabla--comparacion"><thead><tr><th scope="col">Grupo</th><th scope="col" className="num">{a.nombre}</th><th scope="col" className="num">{b.nombre}</th>{!no && <th scope="col" className="num">Cambio, en puntos</th>}</tr></thead>
        <tbody>{filas.map((f) => <tr key={f.nombre}><td>{f.nombre}</td>{[[f.antes, a], [f.despues, b]].map(([x, m]) => <td key={m.id} className="num" data-r={m.nombre}><b>{pc(x.cifra)}</b><small>{x.si} de {x.conDato}</small></td>)}{!no && <td className="num" data-r="Cambio">{dif(f.cambio)}</td>}</tr>)}</tbody></table>
      {!no && c.entre && <p>El cambio de "{c.grupos[0].nombre}" y el de "{c.grupos[1].nombre}" difieren en <b>{signo(c.entre.valor)} puntos</b>, con un rango de {signo(c.entre.minimo)} a {signo(c.entre.maximo)} por los datos por revisar.</p>}
      <p className="apagado">{contar(c.enAmbas, e.indicador.uno, e.indicador.varios)} en ambas mediciones. El rango cubre los datos por revisar, no el error de muestreo. Compás no estima el efecto causal.</p>
    </section>
  );
}

function Muestra({ a, e }) {
  const muchos = a.faltan.length > 12;
  return (
    <section className="bloque" aria-label="Avance de la muestra">
      <div className="bloque__titulo"><h2>Avance de la muestra</h2></div>
      <div className="avance"><progress max={a.previstos} value={a.recibidos} aria-label="Recibidos" /><b>{a.recibidos} de {contar(a.previstos, `${e.indicador.uno} previsto`, `${e.indicador.varios} en el padrón`)}</b></div>
      <p>{a.faltan.length ? `${a.faltan.length === 1 ? "Falta" : "Faltan"} ${muchos ? `${a.faltan.length}. Los primeros: ${a.faltan.slice(0, 12).join(", ")}` : enLista(a.faltan)}.` : "No falta ninguno."}{a.fuera.length > 0 && ` Fuera del padrón: ${a.fuera.slice(0, 12).join(", ")}${a.fuera.length > 12 ? ` y ${a.fuera.length - 12} más` : ""}.`}</p>
    </section>
  );
}
