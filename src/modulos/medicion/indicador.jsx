import { useMemo, useState } from "react";
import { dejarEnSesion, useSesion } from "../../estado/sesion.js";
import { CONTINUO, periodoDe, cifraEnTexto, conIndicador, cuenta, enLista, escalaDe, faltaEn, hayMeta, llega, metaEnTexto, nombreIndicador, nombreMedicion, nombreVariable } from "../../dominio/medicion/estandar.js";
import { casosEnTexto, rangoEnTexto, avance, calcular, contraFijada, crucesDe, cruzar, efectoFuentes, efectos, loQueFalta, medicionesConDatos, noAportan, sinSuPareja } from "../../dominio/medicion/indicador.js";
import { COMPARACION, Comparaciones, vistasDe } from "./comparacion.jsx";
import { PANORAMA, Panorama } from "./panorama.jsx";
import { PREGUNTAS, PorPregunta } from "./preguntas.jsx";
import { Rango, conUnidad } from "../../ui/rango.jsx";
import { contar, decimal, fecha } from "../../textos/formatos.js";
import { Boton, DePersona, Encabezado, Vacio, cx } from "../../ui/piezas.jsx";
import { ultimaInformada } from "../../dominio/medicion/informadas.js";
import { Notas } from "./notas.jsx";
import { avisoDePesos, tienePesos } from "../../dominio/medicion/pesos.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { Segmentado } from "../../ui/segmentado.jsx";

/** Si la cifra llega a la meta, y si eso puede cambiar con lo que falta revisar. */
const fraseMeta = (i, c) => { const si = llega(i, c.cifra), firme = !c.pendientes || (llega(i, c.minimo) === si && llega(i, c.maximo) === si); return `La cifra ${si ? "la alcanza" : "no la alcanza"}${firme ? "" : `, y los datos ${c.pendientes > c.sinDato ? "por revisar" : "que faltan"} pueden cambiarlo`}.`; };

/** Todos los indicadores de una medición. Al pulsar uno se abre su detalle al lado. Las flechas pasan de uno a otro. */
function Resumen({ e, orden, m, elegir }) {
  return (
    <section className="bloque resumen" aria-label="Indicadores del estudio" data-ayuda="resumen">
      <div className="bloque__titulo"><h2>Indicadores{m !== CONTINUO && `, ${nombreMedicion(m).toLowerCase()}`}</h2></div>
      <ul className="indicadores" data-flechas="button" data-al-pasar="abrir">{e.indicadores.map((x) => {
        const w = conIndicador(e, x.id), i = w.indicador, c = calcular(w, orden, m), falta = faltaEn(e, x), base = casosEnTexto(e, i, c);
        return <li key={x.id}><button type="button" aria-pressed={x.id === e.indicador.id} disabled={Boolean(falta)} title={falta || undefined} onClick={() => elegir(x.id)}>
          <b>{nombreIndicador(x)}</b><span className="indicadores__barra"><Rango e={e} c={c} i={i} escala={escalaDe(e, i, [c.maximo, c.cifra, i.meta])} /></span>
          <strong>{falta ? "" : conUnidad(e, i, c.cifra)}</strong><small>{falta || (c.total ? `${base}${c.pendientes ? `, ${loQueFalta(c)}` : ""}` : "Ninguna fuente lo trae")}</small></button></li>; })}</ul>
    </section>
  );
}

export function Indicador({ estudio: e, orden, elemento, ir, elegirIndicador }) {
  const ms = medicionesConDatos(e), hay = Boolean(e.indicador) && !faltaEn(e, e.indicador), partes = hay ? vistasDe(e, ms) : [], m = ms.find((x) => x.id === elemento)?.id ?? ms[0]?.id;
  const [cruce, elegir] = useSesion("resultados.cruce", "", true);
  const ef = useMemo(() => (m && hay ? efectos(e, orden, m) : []), [e, orden, m]);
  const deFuentes = useMemo(() => (m && hay ? efectoFuentes(e, orden, m) : []), [e, orden, m]);
  const fijada = useMemo(() => (m && hay ? contraFijada(e, m) : null), [e, m]);
  if (elemento === PANORAMA && partes.some((x) => x.id === PANORAMA)) return <Panorama e={e} orden={orden} ms={ms} partes={partes} ir={ir} abrir={(i, por, donde) => { elegirIndicador(i); elegir(por); dejarEnSesion("comparacion.cruce", por); ir("indicador", donde); }} />;
  if (elemento === COMPARACION && partes.some((x) => x.id === COMPARACION)) return <Comparaciones e={e} orden={orden} ms={ms} partes={partes} ir={ir} elegir={elegirIndicador} />;
  if (m && (!hay || elemento === PREGUNTAS)) return <PorPregunta e={e} orden={orden} ms={ms} partes={partes} ir={ir} />;
  if (!m) return <div className="vista"><Encabezado titulo="Resultados" detalle={e.nombre} /><Vacio titulo="Todavía no hay registros para calcular."><Boton onClick={() => ir("fuentes")}>Cargar una fuente</Boton></Vacio></div>;
  const c = calcular(e, orden, m), i = e.indicador, { uno, varios } = e, pc = (x) => cifraEnTexto(i, x), es = i.tipo === "porcentaje", acota = c.minimo !== null && c.maximo !== null, sin = noAportan(e, orden, m), solos = sinSuPareja(e, orden, m), cs = crucesDe(e), cual = cs.find((x) => x.id === cruce) ?? cs[0];
  const antes = ultimaInformada(e, i.id, m);
  const porCruce = cual ? cruzar(e, orden, m, cual.id) : [], escala = escalaDe(e, i, [c.maximo, c.cifra, i.meta, ...ef.flatMap((x) => [x.maximo]), ...porCruce.flatMap((x) => [x.maximo, x.cifra]), ...deFuentes.map((x) => x.propia.cifra)]);
  return (
    <div className={cx("vista", e.indicadores.length > 1 && "vista--lado")}>
      <Encabezado titulo="Resultados" detalle={e.nombre} recorrido="indicador" ofrecer>{partes.length > 1 && <Segmentado rotulo="Resultados" opciones={partes} valor={m} alElegir={(x) => ir("indicador", x)} />}</Encabezado>
      {e.indicadores.length > 1 && <Resumen e={e} orden={orden} m={m} elegir={elegirIndicador} />}
      <div className="vista__columna">
      <section className="bloque" aria-label="Cifra del indicador" data-ayuda="cifra">
        <div className="bloque__titulo"><h2>{nombreIndicador(i)}</h2></div>
        <div className="cifra"><b>{conUnidad(e, i, c.cifra)}</b><div><p><strong>{es && !c.pesada ? `${c.si} de ` : ""}{contar(c.conDato, uno, varios)}</strong> con dato{m !== CONTINUO && `, ${nombreMedicion(m).toLowerCase()}`}{periodoDe(e, m) && ` (${periodoDe(e, m)})`}</p>
          {!c.total ? <p>Ninguna fuente de esta medición trae todas sus preguntas.</p> : c.pendientes > 0 ? <p>{acota ? rangoEnTexto(i, c) || `${loQueFalta(c)}. No cambia la cifra` : `Con ${loQueFalta(c)}, la cifra no se puede acotar`}.{c.pendientes > c.sinDato && <> <Boton tipo="enlace" onClick={() => ir("decisiones")}>Ver Revisión</Boton></>}</p> : <p>Ningún dato queda por revisar.</p>}</div></div>
        <Rango e={e} c={c} i={i} escala={escala} grande />
        {c.pendientes > 0 && acota && <ul className="leyenda"><li><i className="muestra rango__firme" />Mínimo con lo ya revisado</li><li><i className="muestra rango__abierto" />Depende de los datos {c.sinDato === c.pendientes ? "que faltan" : c.sinDato ? "por revisar o que faltan" : "por revisar"}</li></ul>}
        {hayMeta(i) && c.cifra !== null && <p>Meta: {metaEnTexto(e, i)}. {fraseMeta(i, c)}</p>}
        {antes && c.cifra !== null && pc(antes.cifra) !== pc(c.cifra) && <p>Se informó {pc(antes.cifra)} en "{antes.documento}", {fecha(antes.fecha)}. <Boton tipo="enlace" onClick={() => ir("entregas")}>Ver causas del cambio</Boton></p>}
        <p className="apagado">{cuenta(e)}.{!es && i.tipo !== "suma" && c.totales && c.cifra !== null && ` ${decimal(c.totales[0])} entre ${i.tipo === "razon" || c.pesada ? decimal(c.totales[1]) : contar(c.conDato, uno, varios)}.`}{c.pesada && es && c.cifra !== null && ` Con pesos: ${decimal(c.pesada.si)} de ${decimal(c.pesada.conDato)}.`}</p>
        {solos.length > 0 && <p className="apagado">{solos.map((x) => `${contar(x.registros, uno, varios)} de "${x.fuente.nombre}" no ${x.registros === 1 ? "figura" : "figuran"} en otra fuente con ${enLista(x.faltan.map((v) => nombreVariable(v).toLowerCase()))}. ${x.registros === 1 ? "Cuenta" : "Cuentan"} en el rango como sin dato.`).join(" ")}</p>}
        {c.total > 0 && sin.length > 0 && <p className="apagado">No entran en esta cifra: {enLista(sin.map((x) => `"${x.fuente.nombre}", que no trae ${enLista(x.faltan.map((v) => nombreVariable(v).toLowerCase()))}${x.registros < x.de ? `, en ${x.registros} de ${x.de} registros` : ""}`))}.</p>}
        <Pesos e={e} orden={orden} m={m} c={c} />
        {fijada ? <div className="aviso aviso--medio"><div><p>La definición cambió después de fijarse. Con la definición fijada, {fijada.cifra === null ? "no habría cifra" : `la cifra sería ${pc(fijada.cifra)}`}.</p></div></div>
          : !e.fijada && <div className="aviso aviso--medio"><div><p>La definición no está fijada.</p><Boton tipo="enlace" onClick={() => ir("estandar")}>Fijarla en Indicadores</Boton></div></div>}
      </section>
      <section className="bloque" aria-label="Efecto de cada decisión" data-ayuda="efecto">
        <div className="bloque__titulo"><h2>Efecto de cada decisión</h2><p>Cifra que resultaría si esa decisión hubiera sido otra. La línea vertical es la cifra actual, {pc(c.cifra)}.</p></div>
        {!ef.length ? <p className="apagado">Ninguna decisión tomada afecta esta medición.</p> : <Efectos ef={ef} c={c} e={e} escala={escala} />}
      </section>
      {deFuentes.length > 0 && <section className="bloque" aria-label="Efecto de cada fuente">
        <div className="bloque__titulo"><h2>Efecto de cada fuente</h2><p>Cifra que daría cada fuente sola y cifra que quedaría sin ella. La línea vertical es la cifra actual, {pc(c.cifra)}.</p></div>
        <table className="tabla tabla--rango tabla--fuentes"><thead><tr><th scope="col">Fuente</th><th scope="col" className="ancho">De {escala.minimo} a {escala.maximo}</th><th scope="col" className="num">Sola</th><th scope="col" className="num">Base</th><th scope="col" className="num">Sin ella</th></tr></thead><tbody>
          {deFuentes.map((x) => <tr key={x.fuente.id}><td><b>{x.fuente.nombre}</b></td><td className="ancho"><div className="efecto" aria-hidden>{x.propia.cifra !== null && <u style={{ left: `${(100 * (x.propia.cifra - escala.minimo)) / (escala.maximo - escala.minimo)}%` }} />}<b style={{ left: `${(100 * (c.cifra - escala.minimo)) / (escala.maximo - escala.minimo)}%` }} /></div></td>
            <td className="num" data-r="Sola"><b>{pc(x.propia.cifra)}</b></td><td className="num" data-r="Base">{x.propia.conDato}</td><td className="num" data-r="Sin ella">{x.mueve === null ? "Sin dato" : Math.abs(x.mueve) < 0.05 ? "No cambia" : pc(x.sin.cifra)}</td></tr>)}</tbody></table>
        {deFuentes.reduce((n, x) => n + x.propia.conDato, 0) !== c.conDato && <p className="apagado">Las bases no suman {c.conDato} porque hay {varios} en más de una fuente. Cada uno se cuenta una vez, y no se cuenta si sus respuestas difieren y nadie eligió cuál vale.</p>}
      </section>}
      {cual && <section className="bloque" aria-label="Resultados por cruce" data-ayuda="cruce">
        <div className="bloque__titulo bloque__titulo--accion"><h2>Resultados por {cual.nombre.toLowerCase()}</h2>{cs.length > 1 && <Segmentado rotulo="Cruce" opciones={cs} valor={cual.id} alElegir={elegir} />}</div>
        <table className="tabla tabla--rango"><thead><tr><th scope="col">{cual.nombre}</th><th scope="col" className="ancho">De {escala.minimo} a {escala.maximo}</th><th scope="col" className="num">Cifra</th><th scope="col" className="num">Base</th><th scope="col" className="num">Falta</th></tr></thead><tbody>
          {porCruce.map((x) => <tr key={x.nombre ?? "-"}><td>{x.nombre ?? <span className="apagado">Sin {cual.nombre.toLowerCase()}</span>}</td><td className="ancho"><Rango e={e} c={x} i={i} escala={escala} /></td><td className="num"><b>{pc(x.cifra)}</b></td><td className="num" data-r="Base">{x.conDato}</td><td className="num" data-r="Falta">{x.pendientes}</td></tr>)}
        </tbody></table>
      </section>}
      <Notas e={e} m={m} />
      {e.padron.length > 0 && <Muestra a={avance(e, orden, m)} e={e} />}
      </div>
    </div>
  );
}

/** Si la cifra usa los pesos de muestreo de sus fuentes, con la cifra que daría de la otra forma. */
function Pesos({ e, orden, m, c }) {
  const suyas = e.fuentes.filter((f) => f.medicion === m), otra = useMemo(() => (suyas.some(tienePesos) ? calcular({ ...e, ponderar: !e.ponderar }, orden, m) : null), [e, orden, m]), pc = (x) => (x === null ? "sin dato" : cifraEnTexto(e.indicador, x));
  if (!otra) return null;
  const avisos = e.ponderar ? suyas.map((f) => avisoDePesos(e, f)).filter(Boolean) : [], con = e.ponderar ? c : otra, sin = e.ponderar ? otra : c;
  return <div className="pesos" role="group" aria-label="Pesos de muestreo">
    <div className="linea"><b>Pesos de muestreo</b><Segmentado rotulo="Pesos de muestreo" opciones={[{ id: "con", nombre: "Con pesos" }, { id: "sin", nombre: "Sin pesos" }]} valor={e.ponderar ? "con" : "sin"} alElegir={(x) => { if ((x === "con") !== Boolean(e.ponderar)) cambiarEstudio({ ponderar: x === "con" }, x === "con" ? "Las cifras usan los pesos de muestreo" : "Las cifras no usan los pesos de muestreo"); }} /></div>
    <p>{con.cifra === null && sin.cifra === null ? "" : `Con pesos, ${pc(con.cifra)}. Sin pesos, ${pc(sin.cifra)}. `}La elección vale para todos los indicadores del estudio.</p>
    {con.sinPeso > 0 && <p className="aviso aviso--medio">{contar(con.sinPeso, `${e.uno} no tiene`, `${e.varios} no tienen`)} peso y no {con.sinPeso === 1 ? "entra" : "entran"} en la cifra con pesos ni en su rango.</p>}
    {avisos.map((a) => <p key={a} className="aviso aviso--medio">{a}.</p>)}
  </div>;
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
