import { useMemo, useState } from "react";
import { useSesion } from "../../estado/sesion.js";
import { cifraEnTexto, conIndicador, cuenta, enLista, escalaDe, faltaEn, hayMeta, llega, metaEnTexto, nombreIndicador, nombreMedicion, nombreVariable } from "../../dominio/medicion/estandar.js";
import { avance, calcular, comparar, contraFijada, crucesDe, cruzar, efectos, equivalencia, loQueFalta, medicionesConDatos, noAportan } from "../../dominio/medicion/indicador.js";
import { PASOS, seguidos } from "../../dominio/medicion/seguidos.js";
import { Rango, conUnidad } from "../../ui/rango.jsx";
import { contar, decimal } from "../../textos/formatos.js";
import { Boton, DePersona, Encabezado, Resultado, Vacio } from "../../ui/piezas.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";

const signo = (x) => `${x > 0.049 ? "+" : x < -0.049 ? "\u2212" : ""}${decimal(Math.abs(x))}`;

/** Si la cifra llega a la meta, y si eso puede cambiar con lo que falta revisar. */
const fraseMeta = (i, c) => { const si = llega(i, c.cifra), firme = !c.pendientes || (llega(i, c.minimo) === si && llega(i, c.maximo) === si); return `La cifra ${si ? "la alcanza" : "no la alcanza"}${firme ? "" : ", y los datos por revisar pueden cambiarlo"}.`; };

/** Todos los indicadores de una medición. Al pulsar uno se abre su detalle debajo. */
function Resumen({ e, orden, m, elegir }) {
  return (
    <section className="bloque" aria-label="Indicadores del estudio" data-ayuda="resumen">
      <div className="bloque__titulo"><h2>Indicadores, {nombreMedicion(m).toLowerCase()}</h2></div>
      <ul className="indicadores">{e.indicadores.map((x) => {
        const w = conIndicador(e, x.id), i = w.indicador, c = calcular(w, orden, m), falta = faltaEn(e, x), base = i.tipo === "porcentaje" ? `${c.si} de ${c.conDato}` : contar(c.conDato, e.uno, e.varios);
        return <li key={x.id}><button type="button" aria-pressed={x.id === e.indicador.id} disabled={Boolean(falta)} title={falta || undefined} onClick={() => elegir(x.id)}>
          <b>{nombreIndicador(x)}</b><span className="indicadores__barra"><Rango e={e} c={c} i={i} escala={escalaDe(e, i, [c.maximo, c.cifra, i.meta])} /></span>
          <strong>{falta ? "" : conUnidad(e, i, c.cifra)}</strong><small>{falta || (c.total ? `${base}${c.pendientes ? `, ${loQueFalta(c)}` : ""}` : "Ninguna fuente lo trae")}</small></button></li>; })}</ul>
    </section>
  );
}

export function Indicador({ estudio: e, orden, elemento, ir, elegirIndicador }) {
  const ms = medicionesConDatos(e), m = ms.find((x) => x.id === elemento)?.id ?? ms[0]?.id;
  const [cruce, elegir] = useSesion("resultados.cruce", "", true);
  const ef = useMemo(() => (m ? efectos(e, orden, m) : []), [e, orden, m]);
  const fijada = useMemo(() => (m ? contraFijada(e, m) : null), [e, m]);
  if (!m) return <div className="vista"><Encabezado titulo="Resultados" detalle={e.nombre} /><Vacio titulo="Todavía no hay registros para calcular."><Boton onClick={() => ir("fuentes")}>Cargar una fuente</Boton></Vacio></div>;
  const c = calcular(e, orden, m), i = e.indicador, { uno, varios } = e, pc = (x) => cifraEnTexto(i, x), es = i.tipo === "porcentaje", acota = c.minimo !== null && c.maximo !== null, sin = noAportan(e, m), cs = crucesDe(e), cual = cs.find((x) => x.id === cruce) ?? cs[0];
  const porCruce = cual ? cruzar(e, orden, m, cual.id) : [], escala = escalaDe(e, i, [c.maximo, c.cifra, i.meta, ...ef.flatMap((x) => [x.maximo]), ...porCruce.flatMap((x) => [x.maximo, x.cifra])]);
  return (
    <div className="vista">
      <Encabezado titulo="Resultados" detalle={e.nombre} recorrido="indicador" ofrecer>{ms.length > 1 && <Segmentado rotulo="Medición" opciones={ms} valor={m} alElegir={(x) => ir("indicador", x)} />}</Encabezado>
      {e.indicadores.length > 1 && <Resumen e={e} orden={orden} m={m} elegir={elegirIndicador} />}
      <section className="bloque" aria-label="Cifra del indicador" data-ayuda="cifra">
        <div className="bloque__titulo"><h2>{nombreIndicador(i)}</h2></div>
        <div className="cifra"><b>{conUnidad(e, i, c.cifra)}</b><div><p><strong>{es ? `${c.si} de ` : ""}{contar(c.conDato, uno, varios)}</strong> con dato, {nombreMedicion(m).toLowerCase()}</p>
          {!c.total ? <p>Ninguna fuente de esta medición trae todas sus preguntas.</p> : c.pendientes > 0 ? <p>Con {loQueFalta(c)}, {acota ? `la cifra quedaría entre ${pc(c.minimo)} y ${pc(c.maximo)}` : "la cifra no se puede acotar"}.{c.pendientes > c.sinDato && <> <Boton tipo="enlace" onClick={() => ir("decisiones")}>Ver Revisión</Boton></>}</p> : <p>Ningún dato queda por revisar.</p>}</div></div>
        <Rango e={e} c={c} i={i} escala={escala} grande />
        {c.pendientes > 0 && acota && <ul className="leyenda"><li><i className="muestra rango__firme" />Mínimo con lo ya revisado</li><li><i className="muestra rango__abierto" />Depende de los datos {c.sinDato === c.pendientes ? "que faltan" : c.sinDato ? "por revisar o que faltan" : "por revisar"}</li></ul>}
        {hayMeta(i) && c.cifra !== null && <p>Meta: {metaEnTexto(e, i)}. {fraseMeta(i, c)}</p>}
        <p className="apagado">{cuenta(e)}.{!es && c.cifra !== null && ` ${decimal(c.totales[0])} entre ${i.tipo === "razon" ? decimal(c.totales[1]) : contar(c.conDato, uno, varios)}.`}</p>
        {c.total > 0 && sin.length > 0 && <p className="apagado">No entran en esta cifra: {enLista(sin.map((x) => `"${x.fuente.nombre}", que no trae ${enLista(x.faltan.map((v) => nombreVariable(v).toLowerCase()))}`))}.</p>}
        {fijada ? <div className="aviso aviso--medio"><div><p>La definición cambió después de fijarse. Con la definición fijada, la cifra sería {pc(fijada.cifra)}.</p></div></div>
          : !e.fijada && <div className="aviso aviso--medio"><div><p>La definición no está fijada.</p><Boton tipo="enlace" onClick={() => ir("estandar")}>Fijarla en Estándar</Boton></div></div>}
      </section>
      <section className="bloque" aria-label="Efecto de cada decisión" data-ayuda="efecto">
        <div className="bloque__titulo"><h2>Efecto de cada decisión</h2><p>Cifra que resultaría si esa decisión hubiera sido otra. La línea vertical es la cifra actual, {pc(c.cifra)}.</p></div>
        {!ef.length ? <p className="apagado">Ninguna decisión tomada afecta esta medición.</p> : <Efectos ef={ef} c={c} e={e} escala={escala} />}
      </section>
      {cual && <section className="bloque" aria-label="Resultados por cruce" data-ayuda="cruce">
        <div className="bloque__titulo bloque__titulo--accion"><h2>Resultados por {cual.nombre.toLowerCase()}</h2>{cs.length > 1 && <Segmentado rotulo="Cruce" opciones={cs} valor={cual.id} alElegir={elegir} />}</div>
        <table className="tabla tabla--rango"><thead><tr><th scope="col">{cual.nombre}</th><th scope="col" className="ancho">De {escala.minimo} a {escala.maximo}</th><th scope="col" className="num">Cifra</th><th scope="col" className="num">Base</th><th scope="col" className="num">Falta</th></tr></thead><tbody>
          {porCruce.map((x) => <tr key={x.nombre ?? "-"}><td>{x.nombre ?? <span className="apagado">Sin {cual.nombre.toLowerCase()}</span>}</td><td className="ancho"><Rango e={e} c={x} i={i} escala={escala} /></td><td className="num"><b>{pc(x.cifra)}</b></td><td className="num" data-r="Base">{x.conDato}</td><td className="num" data-r="Falta">{x.pendientes}</td></tr>)}
        </tbody></table>
      </section>}
      {ms.length > 1 && <Comparacion e={e} orden={orden} a={ms[0]} b={ms.at(-1)} />}
      {ms.length > 1 && <Seguidos e={e} orden={orden} a={ms[0]} b={ms.at(-1)} ir={ir} />}
      {e.padron.length > 0 && <Muestra a={avance(e, orden, m)} e={e} />}
    </div>
  );
}

function Efectos({ ef, c, e, escala }) {
  const pc = (x) => cifraEnTexto(e.indicador, x), en = (x) => (100 * (x - escala.minimo)) / (escala.maximo - escala.minimo);
  const [todos, ver] = useState(false), visibles = todos ? ef : ef.slice(0, 8);
  return <><table className="tabla tabla--rango tabla--efecto"><thead><tr><th scope="col">Decisión</th><th scope="col" className="ancho">De {escala.minimo} a {escala.maximo}</th><th scope="col" className="num">Con otra respuesta</th></tr></thead><tbody>
    {visibles.map((x) => { const a = en(Math.min(x.minimo ?? c.cifra, c.cifra)), b = en(Math.max(x.maximo ?? c.cifra, c.cifra)); return <tr key={x.clave}><td><b>{x.nombre}</b> <DePersona>{x.elegido}</DePersona><small>{contar(x.registros, x.tipo === "repetido" ? "registro" : e.uno, x.tipo === "repetido" ? "registros" : e.varios)}{x.variable && e.indicador.cond.length + e.indicador.base.length !== 1 && `, ${x.variable.toLowerCase()}`}{x.fuente && `, ${x.fuente}`}</small></td>
      <td className="ancho"><div className="efecto" aria-hidden><i style={{ left: `${a}%`, width: `${b - a}%` }} /><b style={{ left: `${en(c.cifra)}%` }} /></div></td>
      <td className="num">{x.mueve ? (x.maximo - x.minimo > 0.05 ? `${decimal(x.minimo)} a ${pc(x.maximo)}` : pc(x.minimo)) : "No cambia"}</td></tr>; })}
  </tbody></table>{ef.length > 8 && <Boton tipo="enlace" onClick={() => ver(!todos)}>{todos ? "Mostrar las ocho con más efecto" : `Mostrar las ${ef.length}`}</Boton>}</>;
}

const NIVEL = { comparable: { tono: "bien", nombre: "Comparable" }, reservas: { tono: "medio", nombre: "Comparable con reservas" }, no: { tono: "bajo", nombre: "No comparable" } };
function Comparacion({ e, orden, a, b }) {
  const pc = (x) => cifraEnTexto(e.indicador, x), es = e.indicador.tipo === "porcentaje", c = comparar(e, orden, a.id, b.id), no = c.nivel === "no", filas = [...c.grupos, c.total];
  const dif = (x) => (x ? <><b>{signo(x.valor)}</b>{x.minimo !== null && <small>{signo(x.minimo)} a {signo(x.maximo)}</small>}</> : "Sin dato");
  return (
    <section className="bloque" aria-label="Comparación entre mediciones" data-ayuda="comparacion">
      <div className="bloque__titulo bloque__titulo--accion"><h2>{a.nombre} y {b.nombre.toLowerCase()}</h2><Resultado r={NIVEL[c.nivel]} /></div>
      {c.razones.length > 0 && <ul className="aviso aviso--medio aviso--lista">{c.razones.map((r) => <li key={r.texto}>{r.texto}.</li>)}</ul>}
      <table className="tabla tabla--comparacion"><thead><tr><th scope="col">Grupo</th><th scope="col" className="num">{a.nombre}</th><th scope="col" className="num">{b.nombre}</th>{!no && <th scope="col" className="num">{es ? "Cambio, en puntos" : "Cambio"}</th>}</tr></thead>
        <tbody>{filas.map((f) => <tr key={f.nombre}><td>{f.nombre}</td>{[[f.antes, a], [f.despues, b]].map(([x, m]) => <td key={m.id} className="num" data-r={m.nombre}><b>{pc(x.cifra)}</b><small>{es ? `${x.si} de ${x.conDato}` : contar(x.conDato, e.uno, e.varios)}</small></td>)}{!no && <td className="num" data-r="Cambio">{dif(f.cambio)}</td>}</tr>)}</tbody></table>
      {!no && c.entre && <p>El cambio de "{c.grupos[0].nombre}" y el de "{c.grupos[1].nombre}" difieren en <b>{signo(c.entre.valor)}{es && " puntos"}</b>{c.entre.minimo !== null && `, con un rango de ${signo(c.entre.minimo)} a ${signo(c.entre.maximo)} por los datos por revisar`}.</p>}
      <p className="apagado">{contar(c.enAmbas, e.uno, e.varios)} en ambas mediciones. El rango cubre los datos por revisar, no el error de muestreo. Compás no estima el efecto causal.</p>
    </section>
  );
}

/** El cambio de cada caso que está en ambas mediciones, y cuánto cambia la cifra si solo se cuentan esos casos. */
function Seguidos({ e, orden, a, b, ir }) {
  const s = useMemo(() => seguidos(e, orden, a.id, b.id), [e, orden, a.id, b.id]), [abierta, abrir] = useState("");
  if (!s || equivalencia(e, a.id, b.id).nivel === "no") return null;
  const pc = (x) => cifraEnTexto(e.indicador, x), { uno, varios } = e, filas = [...s.grupos, s.total], todos = [a, b].map((m) => calcular(e, orden, m.id)), mueve = (x, y) => (x.cifra === null || y.cifra === null ? "Sin dato" : signo(y.cifra - x.cifra));
  const solos = [[a, s.solo.antes], [b, s.solo.despues]].filter(([, x]) => x.codigos.length);
  return (
    <section className="bloque" aria-label="Mismos casos en ambas mediciones">
      <div className="bloque__titulo"><h2>{`${varios.charAt(0).toUpperCase()}${varios.slice(1)} en ambas mediciones: ${s.mismos.n}`}</h2></div>
      {s.casillas.length > 0 && <table className="tabla tabla--casillas"><thead><tr><th scope="col">Grupo</th>{s.casillas.map((k) => <th key={k} scope="col" className="num">{PASOS[k]}</th>)}<th scope="col" className="num">Total</th></tr></thead>
        <tbody>{filas.map((f) => <tr key={f.nombre}><td>{f.nombre}</td>{s.casillas.map((k) => { const n = f.casos[k].length, id = `${f.nombre}|${k}`; return <td key={k} className="num" data-r={PASOS[k]}>{n ? <button type="button" className="boton boton--borde boton--compacto" aria-expanded={abierta === id} aria-label={`${f.nombre}, ${PASOS[k].toLowerCase()}: ${n}`} onClick={() => abrir(abierta === id ? "" : id)}>{n}</button> : <span className="apagado">0</span>}</td>; })}<td className="num" data-r="Total"><b>{f.total}</b></td></tr>)}</tbody></table>}
      {filas.map((f) => s.casillas.map((k) => abierta === `${f.nombre}|${k}` && f.casos[k].length > 0 && <div key={abierta} className="casos" role="region" aria-label="Casos elegidos"><p><b>{PASOS[k]}</b>, {f.nombre.toLowerCase()}</p><ul>{f.casos[k].slice(0, 60).map((c) => <li key={c}><Boton className="boton--compacto" onClick={() => ir("base", orden.registros.find((r) => r.codigo === c && r.medicion === b.id && !r.apartado).id)}>{c}</Boton></li>)}</ul>{f.casos[k].length > 60 && <p className="apagado">y {f.casos[k].length - 60} más</p>}</div>))}
      <table className="tabla tabla--comparacion"><thead><tr><th scope="col">Registros que se cuentan</th><th scope="col" className="num">{a.nombre}</th><th scope="col" className="num">{b.nombre}</th><th scope="col" className="num">{e.indicador.tipo === "porcentaje" ? "Cambio, en puntos" : "Cambio"}</th></tr></thead><tbody>
        {[[`En ambas mediciones, ${s.mismos.n}`, s.mismos.antes, s.mismos.despues], ["Todos", ...todos]].map(([n, x, y]) => <tr key={n}><td>{n}</td>{[[x, a], [y, b]].map(([z, m]) => <td key={m.id} className="num" data-r={m.nombre}><b>{pc(z.cifra)}</b><small>{z.conDato} con dato</small></td>)}<td className="num" data-r="Cambio"><b>{mueve(x, y)}</b></td></tr>)}</tbody></table>
      {solos.map(([m, x]) => <p key={m.id} className="apagado">{contar(x.codigos.length, uno, varios)} solo en {m.nombre.toLowerCase()}: {x.codigos.length > 8 ? `${x.codigos.slice(0, 8).join(", ")} y ${x.codigos.length - 8} más` : enLista(x.codigos)}.{x.cifra !== null && ` Su cifra es ${pc(x.cifra)}.`}</p>)}
    </section>
  );
}

function Muestra({ a, e }) {
  const muchos = a.faltan.length > 12;
  return (
    <section className="bloque" aria-label="Avance de la muestra">
      <div className="bloque__titulo"><h2>Avance de la muestra</h2></div>
      <div className="avance"><progress max={a.previstos} value={a.recibidos} aria-label="Recibidos" /><b>{a.recibidos} de {contar(a.previstos, `${e.uno} previsto`, `${e.varios} en el padrón`)}</b></div>
      <p>{a.faltan.length ? `${a.faltan.length === 1 ? "Falta" : "Faltan"} ${muchos ? `${a.faltan.length}. Los primeros: ${a.faltan.slice(0, 12).join(", ")}` : enLista(a.faltan)}.` : "No falta ninguno."}{a.fuera.length > 0 && ` Fuera del padrón: ${a.fuera.slice(0, 12).join(", ")}${a.fuera.length > 12 ? ` y ${a.fuera.length - 12} más` : ""}.`}</p>
    </section>
  );
}
