// Resultados de cada pregunta: cuántos registros dan cada respuesta, en el total o separados por un cruce. No necesitan un indicador.
import { useMemo, useState } from "react";
import { filtrosDe } from "../../dominio/medicion/tablero.js";
import { porPregunta, tramoEnTexto } from "../../dominio/medicion/por-pregunta.js";
import { CONTINUO, usos } from "../../dominio/medicion/estandar.js";
import { useSesion } from "../../estado/sesion.js";
import { contar, corto, decimal } from "../../textos/formatos.js";
import { Boton, Encabezado, Vacio, cx } from "../../ui/piezas.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";
import { Evolucion } from "./evolucion.jsx";
import { RespuestasAbiertas } from "./escritas.jsx";
import { CrearIndicador } from "./constructor/crear-indicador.jsx";

export const PREGUNTAS = "preguntas";
const cifra = (q, x) => (x === null ? "Sin dato" : typeof x === "string" ? x : q.clase === "numero" ? decimal(x) : `${decimal(x)} %`);

/** Una pregunta con sus respuestas. crear: además ofrece calcular un indicador con ella. */
export function Respuestas({ e, r, q, crear }) {
  const separa = r.columnas.length > 1, barras = q.clase === "numero" ? q.tramos.map((x) => ({ nombre: tramoEnTexto(x.rotulo), n: x.n, pct: x.pct })) : q.filas.map((f) => ({ nombre: f.nombre, n: f.casos[0], pct: f.valores[0] })), [prom, med, min, max] = q.clase === "numero" ? q.filas.map((f) => f.valores[0]) : [];
  const notas = [q.clase === "varias" && "Cada registro puede dar varias respuestas, por eso suman más de 100\u00a0%.", q.sinDato > 0 && `${contar(q.sinDato, e.uno, e.varios)} sin dato o por revisar.`, q.noCorresponde > 0 && `A ${contar(q.noCorresponde, e.uno, e.varios)} no les correspondía.`].filter(Boolean).join(" ");
  return <li className="respuestas"><div className="respuestas__datos">
    <h3>{q.pregunta === "Se calcula" ? q.nombre : q.pregunta || q.nombre}</h3>
    <p className="apagado">{contar(q.base[0], e.uno, e.varios)} con dato</p>
    {!separa && (q.puntos?.valores[0] ?? null) !== null && <p className="respuestas__cifra"><b>{decimal(q.puntos.valores[0])}</b> de {q.puntos.maximo} puntos, en promedio</p>}
    {!separa && typeof prom === "number" && <p className="respuestas__cifra"><b>{decimal(prom)}</b>{q.unidad && ` ${q.unidad}`} en promedio. Mediana {corto(med, 1)}, de {corto(min, 1)} a {corto(max, 1)}</p>}
    {!separa && q.clase === "numero" && q.filas.length === 2 && <p className="respuestas__cifra">Del {q.filas[0].valores[0]} al {q.filas[1].valores[0]}</p>}
    {!separa && q.evolucion && <Evolucion key={q.evolucion.paso} e={e} x={q.evolucion} />}</div>
    {!separa ? barras.length > 0 && <ul className="barras">{barras.map((b) => <li key={b.nombre}><span>{b.nombre}</span><b>{cifra({}, b.pct)} <small>({b.n})</small></b><i aria-hidden><i style={{ width: `${b.pct ?? 0}%` }} /></i></li>)}</ul>
      : <div className="tabla-caja tabla-caja--libre" tabIndex={0} role="region" aria-label={`Respuestas de ${q.nombre}`}><table className="tabla"><thead><tr><th scope="col">{q.clase === "numero" ? "Valor" : "Respuesta"}</th>{r.columnas.map((c) => <th key={c.nombre} scope="col" className="num">{c.nombre}</th>)}</tr></thead>
        <tbody>{q.filas.map((f) => <tr key={f.nombre}><th scope="row">{f.nombre}</th>{f.valores.map((x, k) => <td key={k} className="num">{cifra(q, x)}</td>)}</tr>)}{q.puntos && <tr><th scope="row">Promedio de puntos</th>{q.puntos.valores.map((x, k) => <td key={k} className="num">{x === null ? "Sin dato" : decimal(x)}</td>)}</tr>}<tr><th scope="row">Con dato</th>{q.base.map((x, k) => <td key={k} className="num">{x}</td>)}</tr></tbody></table></div>}
    {(notas || crear) && <div className="respuestas__pie">{notas && <p className="apagado">{notas}</p>}{crear && !q.v.fecha && <Boton tipo="enlace" onClick={() => crear(q.v.id)}>Calcular un indicador</Boton>}</div>}
  </li>;
}

/** Varias preguntas, con el diálogo que calcula un indicador con una de ellas. */
export function ListaDeRespuestas({ e, orden, r, preguntas = r.preguntas }) {
  const [con, elegir] = useState(null), propios = useMemo(() => usos(e, false), [e]), libre = (v) => !propios.get(v.id)?.some((x) => x.tipo === "indicador");
  return <><ul className={cx("lista-respuestas", preguntas.some((q) => q.evolucion) && "lista-respuestas--filas")}>{preguntas.map((q) => <Respuestas key={q.v.id} e={e} r={r} q={q} crear={libre(q.v) ? elegir : null} />)}</ul>{con && <CrearIndicador e={e} orden={orden} pregunta={con} cerrar={() => elegir(null)} alCrear={(id) => setTimeout(() => document.getElementById(`cifra-${id}`)?.scrollIntoView({ block: "center" }))} />}</>;
}

/** En Resultados: todas las preguntas de una medición. */
export function PorPregunta({ e, orden, ms, partes, ir }) {
  const [cual, elegir] = useSesion("preguntas.medicion", ""), [por, separar] = useSesion("preguntas.por", ""), [filtro, filtrar] = useSesion("preguntas.filtro", null), filtros = useMemo(() => filtrosDe(e), [e]);
  const m = ms.find((x) => x.id === cual)?.id ?? ms.at(-1).id, vigente = filtro && filtros.find((c) => c.id === filtro.id)?.categorias.includes(filtro.nombre) ? filtro : null, cruce = filtros.some((c) => c.id === por) ? por : "";
  const r = useMemo(() => porPregunta(e, orden, m, { filtro: vigente, por: cruce }), [e, orden, m, vigente?.id, vigente?.nombre, cruce]);
  return <div className="vista">
    <Encabezado titulo="Resultados">{partes.length > 1 && <Segmentado rotulo="Resultados" opciones={partes} valor={PREGUNTAS} alElegir={(x) => ir("indicador", x)} />}</Encabezado>
    {(ms.length > 1 || filtros.length > 0) && <div className="tablero__barra">
      {ms.length > 1 && <label className="filtro"><span>Medición</span><select value={m} onChange={(x) => elegir(x.target.value)}>{ms.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>}
      {filtros.length > 0 && <><label className="filtro"><span>Separar por</span><select value={cruce} onChange={(x) => separar(x.target.value)}><option value="">Nada, solo el total</option>{filtros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label><Filtro filtros={filtros} valor={vigente} alElegir={filtrar} /></>}
    </div>}
    <p className="tablero__corte">{contar(r?.registros ?? 0, e.uno || "registro", e.varios || "registros")}{m !== CONTINUO && `, ${ms.find((x) => x.id === m).nombre.toLowerCase()}`}. El porcentaje es sobre quienes tienen dato en cada pregunta.</p>
    {!r ? <Vacio titulo={vigente ? `Ningún registro tiene "${vigente.nombre}".` : "Todavía no hay registros."}>{vigente && <Boton onClick={() => filtrar(null)}>Quitar el filtro</Boton>}</Vacio>
      : r.preguntas.length ? <ListaDeRespuestas e={e} orden={orden} r={r} /> : <Vacio titulo="Ninguna pregunta tiene respuestas que se puedan contar."><Boton onClick={() => ir("estandar", "formulario")}>Ver Preguntas</Boton></Vacio>}
    {r && <RespuestasAbiertas e={e} orden={orden} m={m} filtro={vigente} ir={ir} />}
    {r?.sinPreguntar.length > 0 && <p className="apagado">Sin ninguna respuesta: {r.sinPreguntar.join(", ")}.</p>}
  </div>;
}

/** Elige una parte de los registros: un cruce y una de sus categorías. */
export function Filtro({ filtros, valor, alElegir }) {
  return <label className="filtro"><span>Mostrar</span><select value={valor ? JSON.stringify([valor.id, valor.nombre]) : ""} onChange={(x) => { const [id, nombre] = x.target.value ? JSON.parse(x.target.value) : []; alElegir(id ? { id, nombre } : null); }}><option value="">Todos los registros</option>{filtros.map((c) => <optgroup key={c.id} label={c.nombre}>{c.categorias.map((n) => <option key={n} value={JSON.stringify([c.id, n])}>{n}</option>)}</optgroup>)}</select></label>;
}
