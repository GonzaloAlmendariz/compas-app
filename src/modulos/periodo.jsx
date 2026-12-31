// Periodos de la evaluación con ficha: el filtro de las pantallas, el historial de una persona y su definición.
import { CalendarRange, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { cambioDe, enOrden, erroresDePeriodos, historialDe, periodoDe, periodoVisto, porAnio, SIN_PERIODO, TODOS } from "../dominio/periodos.js";
import { resultadosPosibles } from "../dominio/resumen.js";
import { cambiar, filtrar, useEstado } from "../estado/tienda.js";
import { RESPUESTA } from "../textos/estados.js";
import { contar, decimal, fecha, hoyIso } from "../textos/formatos.js";
import { Boton, Campo, Resultado } from "../ui/piezas.jsx";

/** Periodo que se muestra y los que hay. */
export function usePeriodo(calculo) {
  const { trabajo: { periodos = [] }, filtros } = useEstado(), visto = periodoVisto(filtros.periodo, periodos, calculo.productores);
  return { periodos, visto, nombre: periodos.find((p) => p.id === visto)?.nombre ?? (visto === SIN_PERIODO ? "Sin periodo" : periodos.length ? "Todos los periodos" : ""), filtros: { ...filtros, periodo: visto } };
}
export function FiltroPeriodo({ calculo, id }) {
  const { periodos, visto } = usePeriodo(calculo);
  if (!periodos.length) return null;
  return <select id={id} aria-label="Periodo" value={visto ?? TODOS} onChange={(e) => filtrar({ periodo: e.target.value })}>{[...periodos].reverse().map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}{calculo.productores.some((p) => !p.periodo) && <option value={SIN_PERIODO}>Sin periodo</option>}{periodos.length > 1 && <option value={TODOS}>Todos los periodos</option>}</select>;
}

const signo = (x) => `${x > 0.049 ? "+" : x < -0.049 ? "\u2212" : ""}${decimal(Math.abs(x))}`;
export const puntajeEnTexto = ({ evaluacion: e }) => (e.minimo === null ? "Sin puntaje" : e.puntaje === null ? `${decimal(e.minimo)} a ${decimal(e.maximo)}` : decimal(e.puntaje));
export const cambioEnTexto = (c) => (c.puntaje !== null ? signo(c.puntaje) : c.minimo === null ? "Sin puntaje" : `De ${signo(c.minimo)} a ${signo(c.maximo)}`);
export const respuestaEnTexto = (x) => (x.estado === "ok" ? x.respuesta : RESPUESTA[x.estado]);

/** Evaluaciones de la persona en cada periodo y qué respuestas cambiaron desde la anterior. */
export function Historial({ productor: p, calculo, ficha, ir }) {
  const { periodos } = usePeriodo(calculo), lista = historialDe(p, calculo.productores);
  if (lista.length < 2) return null;
  const posibles = resultadosPosibles(ficha), nombre = (x) => periodos.find((y) => y.id === x.periodo).nombre, c = p.anterior && cambioDe(p.anterior, p);
  return (
    <section className="historia"><h3>Historial</h3>
      <table className="tabla tabla--historia"><thead><tr><th>Periodo</th><th className="num">Puntaje</th><th className="num">Cambio</th><th>Resultado</th></tr></thead>
        <tbody>{lista.map((x) => <tr key={x.id} className={x === p ? "es-actual" : undefined}><td>{x === p ? <b>{nombre(x)}</b> : <button type="button" className="fila__nombre" onClick={() => ir("resultados", x.id)}>{nombre(x)}</button>}<small>{fecha(x.fecha)}</small></td>
          <td className="num">{puntajeEnTexto(x)}</td><td className="num">{x.anterior ? cambioEnTexto(cambioDe(x.anterior, x)) : ""}</td><td><Resultado r={posibles.find((r) => r.id === x.resultado)} /></td></tr>)}</tbody></table>
      {c && (c.criterios.length ? <details><summary>{contar(c.criterios.length, "respuesta distinta", "respuestas distintas")} desde {nombre(p.anterior)}</summary>
        <ul className="lista">{c.criterios.map((x) => <li key={x.criterio.id}><p>{x.criterio.texto}</p><p className="cuenta__respuesta">Antes: {respuestaEnTexto(x.antes)}. Ahora: {respuestaEnTexto(x.despues)}.</p></li>)}</ul></details> : <p className="apagado">Las respuestas son las mismas que en {nombre(p.anterior)}.</p>)}
    </section>
  );
}

/** Definición de los periodos. Se guardan juntos, después de ver cuántas evaluaciones quedan en cada uno. */
export function Periodos({ calculo }) {
  const { trabajo: { periodos = [] } } = useEstado(), [borrador, poner] = useState(null), l = borrador ?? periodos, errores = erroresDePeriodos(l), orden = enOrden(l), hoy = hoyIso();
  const fechas = calculo.productores.flatMap((p) => p.registros.map((r) => r.fecha)), anios = porAnio(fechas, hoy), cuantos = (p) => fechas.filter((f) => periodoDe(orden, f) === p).length, fuera = fechas.filter((f) => !periodoDe(orden, f)).length;
  const editar = (i, x) => poner(l.map((p, k) => (k === i ? { ...p, ...x } : p))), mal = Object.keys(errores).length > 0;
  const guardar = () => { cambiar({ periodos: orden.map((p) => ({ ...p, nombre: p.nombre.trim() })) }, l.length ? "Periodos guardados" : "Periodos retirados"); filtrar({ periodo: "" }); poner(null); };
  return (
    <section className="bloque" id="periodos">
      <div className="bloque__titulo"><h2>Periodos</h2><p>Con periodos, una persona tiene una evaluación en cada uno y se ve su cambio. Sin ellos, dos evaluaciones del mismo código y tipo son registros repetidos.</p></div>
      {l.length > 0 && <ul className="periodos">{l.map((p, i) => <li key={p.id}><Campo rotulo="Nombre" error={borrador ? errores[i] : ""}>{(a) => <input {...a} type="text" value={p.nombre} onChange={(x) => editar(i, { nombre: x.target.value })} />}</Campo><Campo rotulo="Desde">{(a) => <input {...a} type="date" value={p.desde} onChange={(x) => editar(i, { desde: x.target.value })} />}</Campo>
        <p className="periodos__n">{errores[i] ? "" : contar(cuantos(p), "registro", "registros")}</p><Boton icono={Trash2} aria-label={`Quitar el periodo ${p.nombre}`} title="Quitar el periodo" onClick={() => poner(l.filter((x) => x !== p))} /></li>)}</ul>}
      {l.length > 0 && fuera > 0 && !mal && <p className="apagado">{contar(fuera, "registro queda", "registros quedan")} sin periodo, por falta de fecha o por ser anterior al primero.</p>}
      <div className="botones">{borrador && <><Boton tipo="principal" motivo={mal ? "Falta completar un periodo" : ""} onClick={guardar}>Guardar periodos</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></>}
        <Boton icono={Plus} onClick={() => poner([...l, { id: `p${Date.now().toString(36)}`, nombre: "", desde: "" }])}>Añadir periodo</Boton>{!l.length && anios.length > 0 && <Boton icono={CalendarRange} onClick={() => poner(anios)}>Un periodo por año</Boton>}</div>
    </section>
  );
}
