import { useMemo, useState } from "react";
import { PANORAMA } from "./panorama.jsx";
import { PREGUNTAS } from "./preguntas.jsx";
import { useSesion } from "../../estado/sesion.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { CONTINUO, cifraEnTexto, enunciado, esPct, conIndicador, enLista, faltaEn, nombreIndicador, nombreVariable, periodosEnTexto } from "../../dominio/medicion/estandar.js";
import { parecido, perdidos, quienesSiguen } from "../../dominio/medicion/grupos.js";
import { casosEnTexto, calcular, comparar, crucesDe, equivalencia, gruposDe } from "../../dominio/medicion/indicador.js";
import { PASOS, seguidos } from "../../dominio/medicion/seguidos.js";
import { contar, decimal } from "../../textos/formatos.js";
import { Boton, Encabezado, Resultado, cx } from "../../ui/piezas.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";

export const COMPARACION = "comparacion";
/** Las mediciones con datos y, si hay algo que comparar, la vista que las compara. */
export const vistasDe = (e, ms) => [...ms.map((m) => (m.id === CONTINUO ? { ...m, nombre: "Indicadores" } : m)), ...(ms.length > 1 || (ms.length && gruposDe(e).length > 1) ? [{ id: COMPARACION, nombre: "Comparación" }] : []), ...(ms.length && crucesDe(e).length ? [{ id: PANORAMA, nombre: "Panorama" }] : []), ...(ms.length ? [{ id: PREGUNTAS, nombre: "Por pregunta" }] : [])];
const signo = (x) => `${x > 0.049 ? "+" : x < -0.049 ? "\u2212" : ""}${decimal(Math.abs(x))}`, mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export function Comparaciones({ e, orden, ms, partes, ir, elegir }) {
  const [par, poner] = useSesion("comparacion.par", ["", ""], true), a = ms.find((m) => m.id === par[0] && m !== ms.at(-1)) ?? ms[0], despues = ms.slice(ms.indexOf(a) + 1), b = despues.find((m) => m.id === par[1]) ?? despues.at(-1);
  return (
    <div className="vista">
      <Encabezado titulo="Resultados" detalle={e.nombre} recorrido={b ? "comparacion" : undefined}><Segmentado rotulo="Resultados" opciones={partes} valor={COMPARACION} alElegir={(x) => ir("indicador", x)} /></Encabezado>
      {ms.length > 2 && <div className="barra"><select aria-label="Primera medición" value={a.id} onChange={(x) => poner([x.target.value, ""])}>{ms.slice(0, -1).map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
        <span>y</span><select aria-label="Segunda medición" value={b.id} onChange={(x) => poner([a.id, x.target.value])}>{despues.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></div>}
      {b && e.indicadores.length > 1 && <Cambios e={e} orden={orden} a={a} b={b} elegir={elegir} />}
      {b && <Comparacion e={e} orden={orden} a={a} b={b} />}
      {b && <Seguidos e={e} orden={orden} a={a} b={b} ir={ir} />}
      {b && <Perdidos e={e} orden={orden} a={a} b={b} ir={ir} />}
      <Parecido e={e} orden={orden} a={a} b={b} />
    </div>
  );
}

/** El cambio de cada indicador. Al pulsar uno se abre su comparación debajo. */
function Cambios({ e, orden, a, b, elegir }) {
  return (
    <section className="bloque" aria-label="Cambio de cada indicador">
      <div className="bloque__titulo"><h2>Indicadores</h2></div>
      <table className="tabla tabla--comparacion tabla--elegir"><thead><tr><th scope="col">Indicador</th><th scope="col" className="num">{a.nombre}</th><th scope="col" className="num">{b.nombre}</th><th scope="col" className="num">Cambio</th></tr></thead><tbody>
        {e.indicadores.map((x) => {
          const w = conIndicador(e, x.id), i = w.indicador, falta = faltaEn(e, x), c = falta ? null : comparar(w, orden, a.id, b.id), actual = x.id === e.indicador.id;
          return <tr key={x.id} className={cx("fila", actual && "es-actual")} onClick={() => !falta && elegir(x.id)}><td><button type="button" className="fila__nombre" disabled={Boolean(falta)} title={falta || undefined} aria-pressed={actual}>{nombreIndicador(x)}</button>{(falta || c.nivel !== "comparable") && <small>{falta || NIVEL[c.nivel].nombre}</small>}</td>
            {[["antes", a], ["despues", b]].map(([k, m]) => <td key={k} className="num" data-r={m.nombre}>{c ? cifraEnTexto(i, c.total[k].cifra) : ""}</td>)}
            <td className="num" data-r="Cambio">{!c ? "" : c.nivel === "no" ? <span className="apagado">No se calcula</span> : c.total.cambio ? <b>{signo(c.total.cambio.valor)}{esPct(i) && " puntos"}</b> : "Sin dato"}</td></tr>;
        })}
      </tbody></table>
    </section>
  );
}

const NIVEL = { comparable: { tono: "bien", nombre: "Comparable" }, reservas: { tono: "medio", nombre: "Comparable con reservas" }, no: { tono: "bajo", nombre: "No comparable" } };
function Comparacion({ e, orden, a, b }) {
  const pc = (x) => cifraEnTexto(e.indicador, x), es = esPct(e.indicador), [cruce, elegir] = useSesion("comparacion.cruce", "", true), cs = crucesDe(e), cual = cs.find((x) => x.id === cruce) ?? cs[0], c = comparar(e, orden, a.id, b.id, cual?.id), no = c.nivel === "no", filas = [...c.grupos, c.total];
  const dudas = c.razones.flatMap((r) => r.dudas ?? []), otras = c.razones.filter((r) => !r.dudas);
  const dif = (x) => (x ? <><b>{signo(x.valor)}</b>{x.minimo !== null && x.maximo - x.minimo > 0.049 && <small>{signo(x.minimo)} a {signo(x.maximo)}</small>}</> : "Sin dato");
  return (
    <section className="bloque" aria-label="Comparación entre mediciones" data-ayuda="comparacion">
      <div className="bloque__titulo bloque__titulo--accion"><div><h2>{a.nombre} y {b.nombre.toLowerCase()}</h2>{periodosEnTexto(e, [a, b]) && <p>{periodosEnTexto(e, [a, b])}</p>}</div><Resultado r={NIVEL[c.nivel]} /></div>
      {otras.length > 0 && <ul className="aviso aviso--medio aviso--lista">{otras.map((r) => <li key={r.texto}>{r.texto}.</li>)}</ul>}
      {dudas.length > 0 && <div className="por-confirmar"><h3>Preguntas por confirmar</h3><p className="apagado">La comparación vale si cada fuente preguntó lo mismo que el estándar.</p>
        <table className="tabla tabla--apila"><thead><tr><th scope="col">Pregunta del estándar</th><th scope="col">Columna de la fuente</th><th scope="col" className="num">Equivalencia</th></tr></thead><tbody>{dudas.map(({ fuente: f, variable: v }) => <tr key={`${f.id}|${v.id}`}><td>{enunciado(e, v)}</td><td data-r="Columna de la fuente">{f.columnas[v.id] ?? "Igual en todo el archivo"}<small>{f.nombre}</small></td>
          <td data-r="Equivalencia"><div className="botones botones--fila">{[["igual", "Equivalente"], ["distinta", "No equivalente"]].map(([x, t]) => <Boton key={x} className="boton--compacto" aria-label={`${t}: ${nombreVariable(v)} en ${f.nombre}`} onClick={() => cambiarEstudio((s) => ({ fuentes: s.fuentes.map((y) => (y.id === f.id ? { ...y, preguntas: { ...y.preguntas, [v.id]: x } } : y)) }), `"${nombreVariable(v)}" en "${f.nombre}": ${t.toLowerCase()}`)}>{t}</Boton>)}</div></td></tr>)}</tbody></table></div>}
      {cs.length > 1 && <div className="barra"><Segmentado rotulo="Cruce de la comparación" opciones={cs} valor={cual.id} alElegir={elegir} /></div>}
      <table className="tabla tabla--comparacion"><thead><tr><th scope="col">{cual?.nombre ?? ""}</th><th scope="col" className="num">{a.nombre}</th><th scope="col" className="num">{b.nombre}</th>{!no && <th scope="col" className="num">{esPct(e.indicador) ? "Cambio, en puntos" : "Cambio"}</th>}</tr></thead>
        <tbody>{filas.map((f) => <tr key={f.nombre ?? "-"}><td>{f.nombre ?? <span className="apagado">Sin {cual.nombre.toLowerCase()}</span>}</td>{[[f.antes, a], [f.despues, b]].map(([x, m]) => <td key={m.id} className="num" data-r={m.nombre}><b>{pc(x.cifra)}</b><small>{casosEnTexto(e, e.indicador, x)}</small></td>)}{!no && <td className="num" data-r="Cambio">{dif(f.cambio)}</td>}</tr>)}</tbody></table>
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
    <section className="bloque" aria-label="Mismos casos en ambas mediciones" data-ayuda="mismos">
      <div className="bloque__titulo"><h2>{`${varios.charAt(0).toUpperCase()}${varios.slice(1)} en ambas mediciones: ${s.mismos.n}`}</h2></div>
      {s.casillas.length > 0 && <table className="tabla tabla--casillas"><thead><tr><th scope="col">Grupo</th>{s.casillas.map((k) => <th key={k} scope="col" className="num">{PASOS[k]}</th>)}<th scope="col" className="num">Total</th></tr></thead>
        <tbody>{filas.map((f) => <tr key={f.nombre}><td>{f.nombre}</td>{s.casillas.map((k) => { const n = f.casos[k].length, id = `${f.nombre}|${k}`; return <td key={k} className="num" data-r={PASOS[k]}>{n ? <button type="button" className="boton boton--borde boton--compacto" aria-expanded={abierta === id} aria-label={`${f.nombre}, ${PASOS[k].toLowerCase()}: ${n}`} onClick={() => abrir(abierta === id ? "" : id)}>{n}</button> : <span className="apagado">0</span>}</td>; })}<td className="num" data-r="Total"><b>{f.total}</b></td></tr>)}</tbody></table>}
      {filas.map((f) => s.casillas.map((k) => abierta === `${f.nombre}|${k}` && f.casos[k].length > 0 && <div key={abierta} className="casos" role="region" aria-label="Casos elegidos"><p><b>{PASOS[k]}</b>, {f.nombre.toLowerCase()}</p><ul>{f.casos[k].slice(0, 60).map((c) => <li key={c}><Boton className="boton--compacto" onClick={() => ir("base", orden.registros.find((r) => r.codigo === c && r.medicion === b.id && !r.apartado).id)}>{c}</Boton></li>)}</ul>{f.casos[k].length > 60 && <p className="apagado">y {f.casos[k].length - 60} más</p>}</div>))}
      <table className="tabla tabla--comparacion"><thead><tr><th scope="col">Registros que se cuentan</th><th scope="col" className="num">{a.nombre}</th><th scope="col" className="num">{b.nombre}</th><th scope="col" className="num">{esPct(e.indicador) ? "Cambio, en puntos" : "Cambio"}</th></tr></thead><tbody>
        {[[`En ambas mediciones, ${s.mismos.n}`, s.mismos.antes, s.mismos.despues], ["Todos", ...todos]].map(([n, x, y]) => <tr key={n}><td>{n}</td>{[[x, a], [y, b]].map(([z, m]) => <td key={m.id} className="num" data-r={m.nombre}><b>{pc(z.cifra)}</b><small>{z.conDato} con dato</small></td>)}<td className="num" data-r="Cambio"><b>{mueve(x, y)}</b></td></tr>)}</tbody></table>
      {!s.solo.antes.codigos.length && <p className="apagado">Todos los casos de {a.nombre.toLowerCase()} están también en {b.nombre.toLowerCase()}.</p>}
      {solos.map(([m, x]) => <p key={m.id} className="apagado">{contar(x.codigos.length, uno, varios)} solo en {m.nombre.toLowerCase()}: {x.codigos.length > 8 ? `${x.codigos.slice(0, 8).join(", ")} y ${x.codigos.length - 8} más` : enLista(x.codigos)}.{x.cifra !== null && ` Su cifra es ${pc(x.cifra)}.`}</p>)}
    </section>
  );
}

/** Los casos que no llegaron a la segunda medición. Si un grupo pierde más que el otro, la comparación entre ellos se debilita. */
function Perdidos({ e, orden, a, b, ir }) {
  const p = useMemo(() => perdidos(e, orden, a.id, b.id), [e, orden, a.id, b.id]), [abierta, abrir] = useState(""), filas = [...p.grupos, p.total], [g, h] = p.grupos;
  if (!p.total.codigos.length) return null;
  return (
    <section className="bloque" aria-label="Casos perdidos" data-ayuda="perdidos">
      <div className="bloque__titulo"><h2>{mayuscula(e.varios)} de {a.nombre.toLowerCase()} sin {b.nombre.toLowerCase()}: {p.total.codigos.length}</h2></div>
      <table className="tabla tabla--casillas"><thead><tr><th scope="col">Grupo</th><th scope="col" className="num">{a.nombre}</th><th scope="col" className="num">Siguen</th><th scope="col" className="num">Perdidos</th><th scope="col" className="num">Porcentaje perdido</th></tr></thead><tbody>
        {filas.map((f) => <tr key={f.nombre}><td>{f.nombre}</td><td className="num" data-r={a.nombre}>{f.antes}</td><td className="num" data-r="Siguen">{f.siguen}</td><td className="num" data-r="Perdidos">{f.codigos.length ? <button type="button" className="boton boton--borde boton--compacto" aria-expanded={abierta === f.nombre} aria-label={`${f.nombre}, perdidos: ${f.codigos.length}`} onClick={() => abrir(abierta === f.nombre ? "" : f.nombre)}>{f.codigos.length}</button> : <span className="apagado">0</span>}</td><td className="num" data-r="Porcentaje perdido"><b>{decimal(f.tasa)} %</b></td></tr>)}</tbody></table>
        {filas.filter((f) => f.nombre === abierta).map((f) => <div key={f.nombre} className="casos" role="region" aria-label="Casos elegidos"><p><b>Perdidos</b>, {f.nombre.toLowerCase()}</p><ul>{f.codigos.slice(0, 60).map((c) => <li key={c}><Boton className="boton--compacto" onClick={() => ir("base", orden.registros.find((r) => r.codigo === c && r.medicion === a.id && !r.apartado).id)}>{c}</Boton></li>)}</ul>{f.codigos.length > 60 && <p className="apagado">y {f.codigos.length - 60} más</p>}</div>)}
        {p.grupos.length === 2 && <p>La pérdida de "{g.nombre}" y la de "{h.nombre}" difieren en <b>{decimal(Math.abs(g.tasa - h.tasa))} puntos</b>.</p>}
    </section>
  );
}

/** Qué tan parecidos eran los grupos al inicio, en los cruces y en los indicadores. */
function Parecido({ e, orden, a, b }) {
  const [cuales, poner] = useSesion("comparacion.casos", "todos", true), pierde = useMemo(() => Boolean(b) && perdidos(e, orden, a.id, b.id).total.codigos.length > 0, [e, orden, a, b]), solo = pierde && cuales === "siguen";
  const p = useMemo(() => parecido(e, orden, a.id, solo ? quienesSiguen(orden, a.id, b.id) : null), [e, orden, a, b, solo]);
  if (!p) return null;
  const dos = p.grupos.length === 2, cifra = (x, c) => (c.cifra === null ? "Sin dato" : `${decimal(c.cifra)}${x.pct ? " %" : ""}`);
  return (
    <section className="bloque" aria-label="Grupos al inicio" data-ayuda="parecido">
      <div className="bloque__titulo bloque__titulo--accion"><h2>Grupos en {a.nombre.toLowerCase()}</h2>{pierde && <Segmentado rotulo="Casos que se comparan" opciones={[{ id: "todos", nombre: "Todos" }, { id: "siguen", nombre: `Solo los que siguen en ${b.nombre.toLowerCase()}` }]} valor={cuales} alElegir={poner} />}</div>
      <table className="tabla tabla--comparacion tabla--parecido"><thead><tr><th scope="col">Característica</th>{p.grupos.map((g) => <th key={g.nombre} scope="col" className="num">{g.nombre}<small>{contar(g.n, e.uno, e.varios)}</small></th>)}{dos && <><th scope="col" className="num">Diferencia</th><th scope="col" className="num">Diferencia estandarizada</th></>}</tr></thead><tbody>
        {p.filas.map((x) => <tr key={x.nombre + x.categoria}><td>{x.nombre}{x.categoria ? `: ${x.categoria}` : ""}{!x.pct && x.unidad && <small>Promedio, en {x.unidad}</small>}</td>
          {x.celdas.map((c, k) => <td key={k} className="num" data-r={p.grupos[k].nombre}>{cifra(x, c)}{c.n !== p.grupos[k].n && <small>{c.n} con dato</small>}</td>)}
          {dos && <><td className="num" data-r="Diferencia"><b>{x.diferencia === null ? "Sin dato" : signo(x.diferencia)}</b></td><td className="num" data-r="Estandarizada">{x.estandarizada === null ? <span className="apagado">No se calcula</span> : `${x.estandarizada < -0.005 ? "\u2212" : x.estandarizada > 0.005 ? "+" : ""}${decimal(Math.abs(x.estandarizada), 2)}`}</td></>}</tr>)}
      </tbody></table>
      {dos && <p className="apagado">La diferencia estandarizada divide la diferencia entre la desviación estándar de los grupos, y permite comparar características con unidades distintas. No es una prueba de significancia.</p>}
    </section>
  );
}
