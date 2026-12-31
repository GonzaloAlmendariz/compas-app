// Panel de detalle del constructor: la frase de un indicador con su resultado, y los datos de una variable.
import { nombrePropuesto, preguntaPropuesta } from "../../../dominio/medicion/proponer-texto.js";
import { listaSegun } from "../../../dominio/medicion/listas.js";
import { laQuePide } from "../../../dominio/medicion/especificar.js";
import { ChevronDown, Copy, Plus, Repeat2, Trash2 } from "lucide-react";
import { useState } from "react";
import { tienePuntos } from "../../../dominio/medicion/puntos.js";
import { contables, relacionaCon, CONTINUO, esAuto, esFecha, esTiempo, fechasDe, conFijo, enCondiciones, OPERACIONES, ORIGENES, TIPOS, bloqueada, cifraEnTexto, conIndicador, conOpciones, errorDeNombre, escalaDe, esConteo, esTotal, esNumero, esPct, porCondiciones, seAcumula, unidadDe, tipoDe, faltaEn, quedaria, nombreIndicador, nombreSeccion, nombreVariable, operandos, conPeso, pesoDe, soloPesos, sumables, respuesta, usos, variableDe, variablesDe } from "../../../dominio/medicion/estandar.js";
import { conectar, posiblesSaltos, retirarOpcion } from "../../../dominio/medicion/editar.js";
import { casosEnTexto, loQueFalta, calcular, crucesDe, cruzar, medicionesConDatos, pasos } from "../../../dominio/medicion/indicador.js";
import { enDatos } from "../../../dominio/medicion/en-datos.js";
import { useSesion } from "../../../estado/sesion.js";
import { contar, corto, decimal } from "../../../textos/formatos.js";
import { Segmentado } from "../../../ui/segmentado.jsx";
import { CampoFecha, Boton, Campo, CampoNumero } from "../../../ui/piezas.jsx";
import { Rango, conUnidad } from "../../../ui/rango.jsx";
import { ElegirVariable } from "./elegir.jsx";
import { CodigoNoSabe, SinDato } from "./sin-dato.jsx";
import { ListaDeOpciones } from "./opciones.jsx";
import { Resumen } from "./repetir.jsx";
import { EnSimulados } from "./simulacro.jsx";
import { Condiciones, Menu, Ranura, RanuraRespuesta, formula } from "./ranura.jsx";
import { TIEMPOS, TIEMPO_EN_TEXTO, fechaEnTexto } from "../../../dominio/medicion/fechas.js";

/** La definición de un indicador como una oración que se edita por partes. */
export function Frase({ i, e, acciones: a }) {
  const n = i.cond.length, varias = i.une === "minimo", union = (texto) => <Ranura rotulo="Unión de condiciones" texto={texto} clase={varias ? "" : "ranura--union"}>{(cerrar) => <><Menu rotulo="Unión de condiciones" valor={i.une} opciones={[{ id: "todas", nombre: "y", detalle: "Se cumplen todas" }, { id: "alguna", nombre: "o", detalle: "Se cumple al menos una" }, ...(n > 2 || varias ? [{ id: "minimo", nombre: "al menos", detalle: "Se cumple un número de condiciones" }] : [])]} alElegir={(une) => { a.indicador(i.id, { une, ...(une === "minimo" && { cuantas: Math.min(i.cuantas ?? 2, n) }) }, `une:${i.id}`); if (une !== "minimo") cerrar(); }} />
    {varias && <div className="comparador"><CampoNumero aria-label="Condiciones que deben cumplirse" valor={i.cuantas} alCambiar={(cuantas) => a.indicador(i.id, { cuantas })} unidad={`de ${n}`} /></div>}</>}</Ranura>;
  const condiciones = (en) => i[en].map((c, k) => <span key={c.id}>{k > 0 && (en !== "cond" ? " y " : varias ? (k === n - 1 ? " y " : ", ") : <> {union(i.une === "todas" ? "y" : "o")} </>)}
    <button type="button" className="frase__variable" title="Abrir la variable" onClick={() => a.elegir({ tipo: "v", id: c.v })}>{nombreVariable(variableDe(e, c.v))}</button> es <RanuraRespuesta e={e} c={c} abierta={a.abrir === `frase:${c.id}`} alCerrar={a.yaAbierta} alCambiar={(x) => a.condicion(i.id, en, x)} alQuitar={() => a.quitar(i.id, en, c.id)} /></span>);
  const anadir = (en, rotulo, texto, vacia) => <ElegirVariable e={e} i={i} lugar={en} rotulo={rotulo} vacio={texto} clase={vacia ? "" : "ranura--mas"} donde="frase" acciones={a} />;
  const numerica = (en, rotulo) => <ElegirVariable e={e} i={i} lugar={en} rotulo={rotulo} vacio="elegir variable" donde="frase" acciones={a} />;
  const quienes = i.tipo === "conteo" ? contables(e) : [], que = quienes.length > 0 && <>de <Ranura rotulo="Qué se cuenta" texto={quienes.find((x) => x.id === i.distintos)?.nombre ?? e.varios}>{(cerrar) => <Menu rotulo="Qué se cuenta" valor={i.distintos ?? ""} opciones={[{ id: "", nombre: e.varios, detalle: `Cada ${e.uno} cuenta una vez` }, ...quienes]} alElegir={(id) => { a.indicador(i.id, { distintos: id || undefined }); cerrar(); }} />}</Ranura>{" "}</>;
  const tipo = <Ranura rotulo="Tipo de cuenta" texto={{ porcentaje: `Porcentaje de ${e.varios}`, promedio: i.mediana ? "Mediana" : "Promedio", conteo: quienes.length ? "Número" : `Número de ${e.varios}`, suma: "Suma", razon: i.pct ? "Porcentaje que representa" : "Total" }[i.tipo]}>{(cerrar) => <Menu rotulo="Tipo de cuenta" valor={tipoDe(i)} opciones={TIPOS} alElegir={(x) => { a.tipoDeCuenta(i.id, x); cerrar(); }} />}</Ranura>;
  return <div className="definicion"><p className="frase">
    {tipo}{" "}{que}
    {i.tipo === "conteo" && !i.cond.length && anadir("cond", "Primera condición", "Contar solo los que cumplen una condición")}{(i.tipo === "porcentaje" || (i.tipo === "conteo" && i.cond.length > 0)) && <>donde {varias && <>se cumplen {union(`al menos ${i.cuantas ?? "?"} de ${n}`)}: </>}{i.cond.length ? condiciones("cond") : anadir("cond", "Primera condición", "elegir variable", true)}</>}
    {i.tipo === "promedio" && <>de {numerica("num", i.mediana ? "Variable de la mediana" : "Variable que se promedia")}</>}
    {i.tipo === "suma" && <>de {numerica("num", "Variable que se suma")}</>}
    {i.tipo === "razon" && <>{i.pct ? "" : "de "}{numerica("num", "Variable del total")} {i.pct ? "en" : "entre"} el total de {numerica("den", "Variable del divisor")}</>}
    {", "}{i.base.length ? <>solo entre {e.varios} donde {condiciones("base")}</> : <>{i.mediana ? "en" : seAcumula(i) ? "en todos los registros de" : "entre el total de"} {e.varios} con dato</>}.
  </p><p className="definicion__mas">{porCondiciones(i) && i.cond.length > 0 && anadir("cond", "Añadir condición", "Añadir condición")}{anadir("base", "Limitar la base", "Limitar la base")}</p></div>;
}

/** Cifra corta de un indicador en la última medición con datos. */
export function Cuanto({ e, i, orden, conBarra }) {
  const falta = faltaEn(e, i), m = medicionesConDatos(e).at(-1);
  if (falta) return <p className="falta">{falta}</p>;
  if (!orden || !m) return <p className="apagado">Sin datos cargados</p>;
  const w = conIndicador(e, i.id), c = calcular(w, orden, m.id);
  if (c.cifra === null) return <p className="apagado">{c.total ? "Sin datos para la cuenta" : `${m.id === CONTINUO ? "N" : `${m.nombre}: n`}inguna fuente lo trae`}</p>;
  return <div className="cuanto"><b>{conUnidad(w, i, c.cifra)}</b><span>{[m.id !== CONTINUO && m.nombre, casosEnTexto(e, i, c)].filter(Boolean).join(", ")}</span>{conBarra && i.tipo === "porcentaje" && <Rango e={e} c={c} i={i} escala={escalaDe(e, i, [])} />}</div>;
}

const textoDelPaso = (e, i, x) => ({ todos: `Total de ${e.varios}`, base: "Dentro del límite de la base", dato: "Con dato" })[x.id] ?? (x.alMenos ? `Al menos ${x.alMenos} de ${i.cond.length}` : null) ?? `${i.une === "alguna" && x.condicion !== i.cond[0] ? "O " : ""}${nombreVariable(variableDe(e, x.condicion.v))}: ${respuesta(e, x.condicion)}`;
function ResultadoDelIndicador({ e, i, orden }) {
  const [cual, elegir] = useState(""), m = medicionesConDatos(e).at(-1)?.id, w = conIndicador(e, i.id);
  if (faltaEn(e, i) || !orden || !m) return <Cuanto e={e} i={i} orden={orden} />;
  const c = calcular(w, orden, m), p = pasos(w, orden, m), cs = crucesDe(w), cruce = cs.find((x) => x.id === cual) ?? cs[0], filas = cruce ? cruzar(w, orden, m, cruce.id) : [], escala = escalaDe(e, i, filas.map((f) => f.cifra));
  if (c.cifra === null) return <Cuanto e={e} i={i} orden={orden} />;
  const ancho = (x) => `${Math.max(0, Math.min(100, (100 * (x - escala.minimo)) / (escala.maximo - escala.minimo)))}%`;
  return <>
    <Cuanto e={e} i={i} orden={orden} conBarra />
    {c.pendientes > 0 && <p className="apagado">{loQueFalta(c).replace(/^./, (x) => x.toUpperCase())}. {c.minimo === null || c.maximo === null ? "La cifra no se puede acotar." : `La cifra ${quedaria((x) => cifraEnTexto(i, x), c)}.`}</p>}
    {p.length > 1 && <section><h3>Cuenta por pasos</h3><ol className="pasos">{p.map((x, k) => <li key={x.id ?? k} className={k === p.length - 1 ? "pasos--suma" : ""}><span>{textoDelPaso(e, i, x)}</span><b>{x.n}</b><i style={{ width: `${(100 * x.n) / (p[0].n || 1)}%` }} /></li>)}</ol></section>}
    {cruce && filas.length > 0 && <section><div className="linea"><h3>{cs.length > 1 ? "Resultado por" : `Resultado por ${cruce.nombre.toLowerCase()}`}</h3>{cs.length > 1 && <select aria-label="Cruce del resultado" value={cruce.id} onChange={(x) => elegir(x.target.value)}>{cs.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>}</div>
      <ol className="pasos">{filas.map((f) => <li key={f.nombre ?? "sin"} className="pasos--suma"><span>{f.nombre ?? "Sin dato"}</span><b>{cifraEnTexto(i, f.cifra)}<small>{casosEnTexto(e, i, f)}</small></b><i style={{ width: ancho(f.cifra ?? escala.minimo) }} /></li>)}</ol></section>}
  </>;
}

export const Propuesto = ({ texto, usar }) => texto && <Boton tipo="enlace" className="propuesto" onClick={(x) => { x.currentTarget.previousElementSibling?.querySelector("textarea")?.focus(); usar(texto); }}>Usar "{texto}"</Boton>;

export function EditorIndicador({ e, i, orden, acciones: a }) {
  const poner = (c) => a.indicador(i.id, c, `${Object.keys(c)[0]}:${i.id}`);
  return <div className="editor">
    <Campo rotulo="Indicador"><textarea rows={2} value={i.nombre} placeholder="Nombre del indicador" onChange={(x) => poner({ nombre: x.target.value.replace(/\n/g, " ") })} /></Campo>
    {!i.nombre.trim() && <Propuesto texto={nombrePropuesto(e, i)} usar={(nombre) => poner({ nombre })} />}
    {i.definicion !== undefined && <Campo rotulo="Datos de la matriz"><textarea rows={3} value={i.definicion} onChange={(x) => poner({ definicion: x.target.value })} /></Campo>}
    <Frase e={e} i={i} acciones={a} />
    <EnSimulados e={e} indicador={i.id} />
    <ResultadoDelIndicador e={e} i={i} orden={orden} />
    <Campo rotulo="Origen de la definición"><select value={i.origen} onChange={(x) => poner({ origen: x.target.value })}>{ORIGENES.map((o) => <option key={o}>{o}</option>)}</select></Campo>
    <div className="linea linea--campos"><Campo rotulo="Meta"><CampoNumero valor={i.meta} maximo={i.tipo === "porcentaje" ? 100 : undefined} alCambiar={(n) => poner({ meta: n })} unidad={esPct(i) ? "%" : i.tipo === "razon" ? "" : unidadDe(e, i)} /></Campo>
      <Campo rotulo="Sentido de la meta"><select value={i.sentido ?? "sube"} onChange={(x) => poner({ sentido: x.target.value })}><option value="sube">o más</option><option value="baja">o menos</option></select></Campo></div>
    <NombreEnBase key={i.id} e={e} x={i} rotulo="Columna en la base" renombrar={(id) => a.renombrarIndicador(i.id, id)} />
    <div className="editor__pie"><Boton tipo="enlace" icono={Copy} onClick={() => a.duplicarIndicador(i.id)}>Duplicar</Boton><Boton tipo="enlace" icono={Trash2} onClick={() => a.retirarIndicador(i)}>Retirar indicador</Boton></div>
  </div>;
}

/** Cuántas condiciones se cumplen en cada registro. Cada una usa una pregunta anterior. */
function Conteo({ e, v, saltos, acciones: a }) {
  const poner = (cuentan) => a.variable(v.id, { cuentan }, `cuentan:${v.id}`), libres = saltos.filter((x) => !esConteo(x) && !v.cuentan.some((c) => c.v === x.id));
  return <div className="definicion"><p className="frase">Cuántas de estas condiciones se cumplen: {v.cuentan.map((c, k) => <span key={c.id}>{k > 0 && (k === v.cuentan.length - 1 ? " y " : ", ")}<button type="button" className="frase__variable" title="Abrir la variable" onClick={() => a.elegir({ tipo: "v", id: c.v })}>{nombreVariable(variableDe(e, c.v))}</button> es <RanuraRespuesta e={e} c={c} abierta={a.abrir === `conteo:${c.id}`} alCerrar={a.yaAbierta} alCambiar={(x) => poner(v.cuentan.map((y) => (y.id === c.id ? x : y)))} alQuitar={() => poner(v.cuentan.filter((y) => y.id !== c.id))} /></span>)}{v.cuentan.length > 0 && "."}</p>
    <p className="definicion__mas"><Ranura rotulo="Condición que se cuenta" vacio={v.cuentan.length ? "Añadir condición" : "elegir variable"} clase={v.cuentan.length ? "ranura--mas" : ""}>{(cerrar) => <Menu e={e} rotulo="Condición que se cuenta" opciones={libres.map((x) => ({ id: x.id, nombre: nombreVariable(x), detalle: x.nombre ? x.pregunta : "" }))} alElegir={(id) => { cerrar(); a.contar(v.id, id); }} />}</Ranura></p></div>;
}

/** Los puntos de cada respuesta de una pregunta, contraídos hasta que se piden. */
export function Puntos({ v, titulo, acciones: a }) {
  const l = v.opciones.filter((o) => !o.sinDato), p = l.map((o) => o.puntos), todos = p.every((x) => typeof x === "number");
  return <details className="escala-puntos"><summary><span>{titulo}</span><small className={todos ? undefined : "es-aviso"}>{!todos ? "Falta un valor" : v.clase === "multiple" ? "Suma lo marcado" : `De ${Math.min(...p)} a ${Math.max(...p)}`}</small><ChevronDown size={16} aria-hidden /></summary>
    <ul>{l.map((o) => <li key={o.valor}><label><span>{o.rotulo || "Sin texto"}</span><CampoNumero aria-label={`Puntos de ${o.rotulo || "la opción sin texto"} en ${nombreVariable(v)}`} valor={o.puntos} alCambiar={(n) => a.puntos(v.id, o.valor, n)} /></label></li>)}</ul></details>;
}

/** El tiempo de una fecha a otra. Al cambiar de días a años, la unidad cambia si era la propuesta. */
function Tiempo({ e, v, poner }) {
  const fechas = fechasDe(e), cual = (k, rotulo) => <Ranura rotulo={rotulo} texto={variableDe(e, v[k]) ? nombreVariable(variableDe(e, v[k])) : ""} vacio="elegir fecha">{(cerrar) => <Menu e={e} rotulo={rotulo} valor={v[k]} opciones={fechas.map((x) => ({ id: x.id, nombre: nombreVariable(x) }))} alElegir={(id) => { const otra = k === "a" ? "b" : "a"; poner(v[otra] === id ? { [k]: id, [otra]: v[k] } : { [k]: id }); cerrar(); }} />}</Ranura>;
  return <div className="definicion"><p className="frase">Se calcula en <Ranura rotulo="Unidad de tiempo" texto={TIEMPO_EN_TEXTO[v.op]}>{(cerrar) => <Menu rotulo="Unidad de tiempo" valor={v.op} opciones={Object.entries(TIEMPO_EN_TEXTO).map(([id, nombre]) => ({ id, nombre }))} alElegir={(op) => { poner({ op, ...((v.unidad ?? "") === TIEMPOS[v.op] && { unidad: TIEMPOS[op] }) }); cerrar(); }} />}</Ranura> de {cual("a", "Primera fecha")} a {cual("b", "Segunda fecha")}</p>
    <p className="apagado">Si la primera fecha es posterior a la segunda, el formulario no deja seguir.</p></div>;
}

/** Cuánto pesa cada parte de un total o de un promedio. */
function Pesos({ e, v, acciones: a }) {
  const l = v.suman.map((id) => pesoDe(v, id)), bien = l.every((w) => w > 0);
  return <details className="escala-puntos"><summary><span>Pesos</span><small className={bien ? undefined : "es-aviso"}>{!bien ? "Falta un valor" : l.every((w) => w === l[0]) ? "Iguales" : l.length > 4 ? "Distintos" : l.join(" + ")}</small><ChevronDown size={16} aria-hidden /></summary>
    <ul>{v.suman.map((id) => <li key={id}><label><span>{nombreVariable(variableDe(e, id))}</span><CampoNumero aria-label={`Peso de ${nombreVariable(variableDe(e, id))}`} valor={pesoDe(v, id)} alCambiar={(n) => a.variable(v.id, { pesos: soloPesos(v, v.suman, { ...v.pesos, [id]: n }) }, `peso:${v.id}:${id}`)} /></label></li>)}</ul></details>;
}

/** La suma o el promedio de varios números de un registro. Una pregunta de opciones entra por los puntos de su respuesta. */
function Total({ e, v, acciones: a }) {
  const poner = (suman) => a.variable(v.id, { suman, pesos: soloPesos(v, suman) }, `suman:${v.id}`), libres = sumables(e, v.id).filter((x) => !v.suman.includes(x.id)), conSusPuntos = v.suman.map((id) => variableDe(e, id)).filter(conOpciones), que = (x) => (conOpciones(x) ? "Por los puntos de cada respuesta" : x.nombre ? x.pregunta : "");
  return <div className="definicion"><p className="frase"><Ranura rotulo="Cálculo" texto={v.media ? "Promedio" : "Suma"} >{(cerrar) => <Menu rotulo="Cálculo" valor={v.media ? "media" : "suma"} opciones={[{ id: "suma", nombre: "Suma" }, { id: "media", nombre: "Promedio", detalle: "La suma entre las respuestas que correspondían" }]} alElegir={(x) => { cerrar(); a.variable(v.id, { media: x === "media" || undefined }); }} />}</Ranura> de {v.suman.map((id, k) => <span key={id}>{k > 0 && (k === v.suman.length - 1 ? " y " : ", ")}<Ranura rotulo="Número que se suma" texto={conPeso(e, v, id)}>{(cerrar) => <Menu rotulo="Número que se suma" valor={id} opciones={[{ id: "", nombre: "Quitar" }, variableDe(e, id), ...libres].map((x) => ({ id: x.id, nombre: x.id ? nombreVariable(x) : x.nombre }))} alElegir={(y) => { cerrar(); if (y === id) return; if (y && conOpciones(variableDe(e, y))) a.sumar(v.id, y, id); else poner(y ? v.suman.map((z) => (z === id ? y : z)) : v.suman.filter((z) => z !== id)); }} />}</Ranura></span>)}{v.suman.length > 1 && "."}</p>
    {libres.length > 0 && <p className="definicion__mas"><Ranura rotulo="Número que se añade" vacio={v.suman.length ? "Añadir" : "elegir número o pregunta"} clase={v.suman.length ? "ranura--mas" : ""}>{(cerrar) => <Menu e={e} rotulo="Número que se añade" opciones={libres.map((x) => ({ id: x.id, nombre: nombreVariable(x), detalle: que(x) }))} alElegir={(id) => { cerrar(); a.sumar(v.id, id); }} />}</Ranura></p>}
    {v.suman.length > 1 && <Pesos e={e} v={v} acciones={a} />}
    {conSusPuntos.length > 0 && <div className="escala-lista"><p className="campo__rotulo">Puntos de cada respuesta</p>{conSusPuntos.map((x) => <Puntos key={x.id} v={x} titulo={nombreVariable(x)} acciones={a} />)}</div>}
    <p className="apagado">{v.media ? v.pesos ? "Una pregunta que no correspondía no entra al promedio, y se divide entre los pesos de las demás. Si falta una respuesta, no hay promedio." : "Una pregunta que no correspondía no entra al promedio. Si falta una respuesta, no hay promedio." : "Una pregunta que no correspondía suma cero. Si falta una respuesta, no hay total."}</p></div>;
}

/** El nombre se guarda al salir del campo y solo si sirve: a medio escribir puede coincidir con otro. */
export function NombreEnBase({ e, x, rotulo, renombrar }) {
  const [id, poner] = useState(x.id), usado = bloqueada(e, x.id), error = id === x.id ? "" : errorDeNombre(e, x, id);
  return <Campo rotulo={rotulo} nota={usado ? "No cambia: hay datos o una definición fijada" : ""} error={error}>{(p) => <input type="text" {...p} className="codigo" value={id} readOnly={usado} onChange={(y) => poner(y.target.value.toLowerCase().replace(/\s/g, "_"))} onBlur={() => { if (id !== x.id && !error) renombrar(id); }} onKeyDown={(y) => { if (y.key === "Enter") y.currentTarget.blur(); }} />}</Campo>;
}

export function Tramos({ v, poner }) {
  const [texto, escribir] = useState((v.tramos ?? []).slice(1).join(", "));
  return <Campo rotulo="Inicio de cada tramo siguiente" nota={`El primero empieza en ${v.minimo ?? "el mínimo"}. Por ejemplo: 4, 6`}><input type="text" inputMode="numeric" value={texto} onChange={(x) => { escribir(x.target.value); poner({ tramos: [v.minimo, ...x.target.value.split(/[,;\s]+/).filter(Boolean).map((t) => (/^\d+$/.test(t) ? Number(t) : null))] }); }} /></Campo>;
}

/** Lo que respondió cada registro ya cargado. Con dos mediciones, se elige cuál. */
export function Respuestas({ e, v, orden }) {
  const con = orden ? medicionesConDatos(e).map((m) => ({ m, d: enDatos(e, orden, m.id, v) })).filter((x) => x.d.con + x.d.falta + x.d.no) : [], [cual, elegir] = useSesion("variable.medicion", ""); if (!con.length) return null;
  const { d } = con.find((x) => x.m.id === cual) ?? con[0], n = corto, rotulo = (r) => (typeof r === "object" ? (r.menos ? `${n(r.de)} a menos de ${n(r.a)}` : r.de === r.a ? n(r.de) : `${n(r.de)} a ${n(r.a)}`) : typeof r === "number" ? n(r) : r || "Sin texto"), mas = Math.max(...d.filas.map((x) => x.pct ?? 0), 1);
  const fuera = [d.falta && `${d.falta} sin dato o por revisar`, d.no && `a ${d.no} no les correspondía`].filter(Boolean).join(" y ");
  return <details className="escala-puntos en-datos"><summary><span>Respuestas cargadas</span><small>{contar(d.con, "con dato", "con dato")}</small><ChevronDown size={16} aria-hidden /></summary>
    {con.length > 1 && <Segmentado rotulo="Medición de las respuestas" opciones={con.map((x) => ({ id: x.m.id, nombre: x.m.nombre }))} valor={(con.find((x) => x.m.id === cual) ?? con[0]).m.id} alElegir={elegir} />}
    {d.con > 0 ? <table><thead className="oculto"><tr><th scope="col">Respuesta</th><th scope="col">Registros</th><th scope="col">Porcentaje</th></tr></thead><tbody>{d.filas.map((x) => <tr key={rotulo(x.rotulo)}><th scope="row">{rotulo(x.rotulo)}<i aria-hidden style={{ width: `${(x.pct / mas) * 100}%` }} /></th><td>{x.n}</td><td>{decimal(x.pct)} %</td></tr>)}</tbody></table> : <p className="apagado">Ningún registro tiene dato.</p>}
    {d.fechas && <p>Del {fechaEnTexto(d.fechas.minimo)} al {fechaEnTexto(d.fechas.maximo)}.</p>}
    {d.numero && <p>Mediana {n(d.numero.mediana)} y promedio {n(d.numero.promedio)}. De {n(d.numero.minimo)} a {n(d.numero.maximo)}.</p>}
    {v.clase === "multiple" && <p>Cada registro puede dar varias, por eso suman más de 100 %.</p>}{fuera && <p>{fuera.replace(/^./, (x) => x.toUpperCase())}.</p>}</details>;
}

/** Qué indicadores y cruces usan una pregunta, y con qué respuesta. */
export function Usos({ e, v, acciones: a }) {
  const u = usos(e, false).get(v.id), poner = (c) => a.variable(v.id, c, `${Object.keys(c)[0]}:${v.id}`);
  return <section><h3>Usos</h3>{u.length ? <ul className="usos">{u.map((x, k) => <li key={k}>{x.tipo === "indicador" ? <button type="button" className="frase__variable" title="Abrir el indicador" onClick={() => a.elegir({ tipo: "i", id: x.id })}>{x.nombre}</button> : x.nombre}{x.tipo === "indicador" && ["cond", "base"].flatMap((en) => e.indicadores.find((i) => i.id === x.id)[en].filter((c) => c.v === v.id).map((c) => <span key={c.id} className="usos__respuesta">{en === "base" ? "Limita la base: " : "Suma con: "}<RanuraRespuesta e={e} c={c} rotulo={`Respuesta en ${x.nombre}`} alCambiar={(y) => a.condicion(x.id, en, y)} /></span>))}</li>)}</ul> : <p className={v.conserva ? "apagado" : "falta"}>{v.conserva ? "Sus respuestas se muestran por sí solas, sin un indicador." : "Ningún indicador ni cruce la usa, y no entra al formulario."}</p>}
      {!u.length && !v.base && <label className="casilla"><input type="checkbox" checked={Boolean(v.conserva)} onChange={(x) => poner({ conserva: x.target.checked || undefined })} /><span>Incluir en el formulario</span></label>}
      {v.clase !== "codigo" && !esFecha(v) && e.indicadores.length > 0 && <p><Ranura rotulo="Unir a un indicador" vacio="Unir a un indicador" clase="ranura--mas">{(cerrar) => <Menu rotulo="Unir a un indicador" opciones={e.indicadores.map((i) => ({ id: i.id, nombre: nombreIndicador(i), motivo: variablesDe(i).includes(v.id) ? "Ya la usa" : conectar(e, i, v.id).motivo ?? "" }))} alElegir={(id) => { cerrar(); a.conectar(v.id, id, undefined, "variable"); }} />}</Ranura></p>}</section>;
}
const CLASES = { codigo: "Identificación", opciones: "Una opción", multiple: "Varias opciones", entero: "Número", calculada: "Calculada" };
/** Lo que casi nunca se toca. Se abre solo si algo ya está puesto. */
export function MasAjustes({ abiertos, children }) { const [ver, poner] = useState(abiertos); return <details className="mas-ajustes" open={ver} onToggle={(x) => poner(x.currentTarget.open)}><summary>Más ajustes</summary><div>{children}</div></details>; }
export function EditorVariable({ e, v, orden, acciones: a }) {
  const poner = (c) => a.variable(v.id, c, `${Object.keys(c)[0]}:${v.id}`), saltos = posiblesSaltos(e, v.id), numericas = operandos(e, v.id), nombre = nombreVariable(v), entero = v.clase === "entero" && !esFecha(v);
  return <div className="editor">
    {conOpciones(v) && bloqueada(e, v.id) ? <p className="apagado">{CLASES[v.clase]}. No cambia: hay datos o una definición fijada</p> : conOpciones(v) ? <Campo rotulo="Respuesta">{(p) => <select {...p} value={v.clase} onChange={(x) => a.clase(v.id, x.target.value)}>{["opciones", "multiple"].map((c) => <option key={c} value={c}>{CLASES[c]}</option>)}</select>}</Campo> : <p className="apagado">{esConteo(v) ? "Conteo" : esTotal(v) ? (v.media ? "Promedio" : "Total") : v.resume ? "Resumen" : esFecha(v) ? "Fecha" : esTiempo(v) ? "Tiempo entre dos fechas" : CLASES[v.clase]}</p>}
    <Campo rotulo="Nombre de la variable"><input type="text" autoFocus={a.abrir === `variable:${v.id}`} onFocus={a.yaAbierta} value={v.nombre} placeholder={v.pregunta} onChange={(x) => poner({ nombre: x.target.value })} onBlur={() => a.nombrarColumna(v)} /></Campo>
    {v.base ? <p className="apagado">Viene de {e.bases.find((b) => b.id === v.base).nombre}. No se pregunta en el formulario.</p> : <EnSimulados e={e} variable={v.id} />}
    {v.clase !== "codigo" && <Respuestas e={e} v={v} orden={orden} />}
    {esConteo(v) ? <Conteo e={e} v={v} saltos={saltos} acciones={a} /> : esTotal(v) ? <Total e={e} v={v} acciones={a} /> : esTiempo(v) ? <Tiempo e={e} v={v} poner={poner} /> : v.clase === "calculada" ? <p className="frase">Se calcula como {["a", "op", "b"].map((k) => (k === "op" ? <Ranura key={k} rotulo="Operación" texto={OPERACIONES[v.op]}>{(cerrar) => <Menu rotulo="Operación" valor={v.op} opciones={[["div", "dividido entre"], ["por", "por"], ["mas", "más"], ["menos", "menos"]].map(([id, detalle]) => ({ id, nombre: OPERACIONES[id], detalle }))} alElegir={(op) => { poner({ op }); cerrar(); }} />}</Ranura>
      : <span key={k}> {k === "b" && conFijo(v) ? <Ranura rotulo="Número fijo" texto={typeof v.b === "number" ? String(v.b) : ""} vacio="escribir número">{(cerrar) => <><div className="comparador"><CampoNumero aria-label="Número fijo" valor={v.b} alCambiar={(n) => poner({ b: n ?? null })} onKeyDown={(x) => x.key === "Enter" && cerrar()} /></div><div className="globo__pie"><Boton tipo="enlace" onClick={() => { poner({ b: v.a }); cerrar(); }}>Usar una variable</Boton><Boton className="boton--compacto" onClick={cerrar}>Listo</Boton></div></>}</Ranura>
        : <Ranura rotulo="Variable numérica" texto={variableDe(e, v[k]) ? nombreVariable(variableDe(e, v[k])) : ""}>{(cerrar) => <><Menu e={e} rotulo="Variable numérica" valor={v[k]} opciones={numericas.map((x) => ({ id: x.id, nombre: nombreVariable(x) }))} alElegir={(id) => { poner({ [k]: id }); cerrar(); }} />{k === "b" && <div className="globo__pie"><Boton tipo="enlace" onClick={() => { poner({ b: null }); cerrar(); }}>Usar un número fijo</Boton></div>}</>}</Ranura>} </span>))}</p>
      : v.resume ? <Resumen e={e} v={v} acciones={a} /> : esAuto(v) || v.base ? null : <><Campo rotulo="Pregunta"><textarea rows={2} value={v.pregunta} onChange={(x) => poner({ pregunta: x.target.value.replace(/\n/g, " ") })} /></Campo>{!v.pregunta.trim() && <Propuesto texto={preguntaPropuesta(v)} usar={(pregunta) => poner({ pregunta })} />}
        <Campo rotulo="Texto de ayuda"><input type="text" value={v.ayuda} onChange={(x) => poner({ ayuda: x.target.value })} /></Campo></>}
    {conOpciones(v) && <fieldset className="opciones-editor"><legend>Opciones</legend>{v.opciones.map((o, k) => <div key={k} className="opciones-editor__fila"><input type="text" aria-label={`Opción ${k + 1} de ${nombre}`} value={o.rotulo} onChange={(x) => a.opcion(v.id, o.valor, x.target.value)} />
      <Boton tipo="icono" aria-label={`Quitar la opción ${o.rotulo || k + 1}`} disabled={v.opciones.length < 3} title={v.opciones.length < 3 ? "Hacen falta dos opciones" : "Quitar la opción"} onClick={() => a.cambiar((x) => retirarOpcion(x, v.id, o.valor), "Opción retirada")}><Trash2 size={16} aria-hidden /></Boton>
      {listaSegun(e, v) && <select className="opciones-editor__de" aria-label={`Con qué respuesta aparece ${o.rotulo || `la opción ${k + 1}`}`} value={o.de ?? ""} onChange={(x) => a.aparece(v.id, o.valor, x.target.value)}><option value="">{o.especifica || o.sola ? "Aparece siempre" : `Elegir de "${nombreVariable(listaSegun(e, v))}"`}</option>{listaSegun(e, v).opciones.map((x) => <option key={x.valor} value={x.valor}>{x.rotulo || "Sin texto"}</option>)}</select>}
      {v.clase === "multiple" && <label className="casilla opciones-editor__sola"><input type="checkbox" checked={Boolean(o.sola)} onChange={(x) => a.sola(v.id, o.valor, x.target.checked)} /><span>No se combina con otras</span></label>}</div>)}
      <div className="botones"><Boton tipo="enlace" icono={Plus} onClick={() => a.nuevaOpcion(v.id)}>Añadir opción</Boton><ListaDeOpciones e={e} v={v} alGuardar={(t) => a.listaDeOpciones(v.id, t)} /></div></fieldset>}
    {tienePuntos(v) && <Puntos v={v} titulo="Puntos de cada respuesta" acciones={a} />}
    {e.variables.includes(v) && <SinDato v={v} usada={(x) => enCondiciones(e, v.id, x)} alMarcar={(x, si) => a.sinDato(v.id, x, si)} />}
    {esFecha(v) && <div className="linea linea--campos"><Campo rotulo="Primera fecha"><CampoFecha valor={v.minimo} alCambiar={(minimo) => poner({ minimo })} /></Campo><Campo rotulo="Última fecha"><CampoFecha valor={v.maximo} alCambiar={(maximo) => poner({ maximo })} /></Campo></div>}
    {entero && <div className="linea linea--campos"><Campo rotulo="Mínimo"><CampoNumero valor={v.minimo} alCambiar={(minimo) => poner({ minimo, tramos: [minimo, ...(v.tramos ?? []).slice(1)] })} /></Campo><Campo rotulo="Máximo"><CampoNumero valor={v.maximo} alCambiar={(maximo) => poner({ maximo })} /></Campo></div>}
    {esNumero(v) && !esTiempo(v) && <Campo rotulo="Unidad"><input type="text" value={v.unidad ?? ""} onChange={(x) => poner({ unidad: x.target.value })} /></Campo>}
    {v.clase === "codigo" && <>{v.enlaza ? <p className="apagado">{relacionaCon(e, v)}. Dice a cuál corresponde cada {e.uno || "registro"}.</p> : <><label className="casilla"><input type="checkbox" checked={esAuto(v)} onChange={(x) => a.variable(v.id, x.target.checked ? { auto: true, prefijo: "", cifras: 0 } : { auto: undefined }, `auto:${v.id}`)} /><span>Automático</span></label><p className="apagado">{esAuto(v) ? "No se pregunta. Se toma del envío de Kobo o se asigna al cargar cada registro." : "Lo escribe quien registra. Hace falta para relacionar bases por caso o comparar dos mediciones."}</p></>}</>}
    {v.clase === "codigo" && !esAuto(v) && <div className="linea linea--campos"><Campo rotulo="Prefijo"><input type="text" value={v.prefijo} onChange={(x) => poner({ prefijo: x.target.value.toUpperCase().replace(/[^A-Z]/g, "") })} /></Campo><Campo rotulo="Cifras" nota="0 si no hay formato fijo"><CampoNumero valor={v.cifras} alCambiar={(cifras) => poner({ cifras })} /></Campo></div>}
    {v.clase !== "codigo" && !v.base && (e.secciones?.length > 0) && <Campo rotulo="Sección"><select value={v.seccion ?? ""} onChange={(x) => a.llevar(v.id, x.target.value || null)}><option value="">Sin sección</option>{e.secciones.map((s) => <option key={s.id} value={s.id}>{nombreSeccion(s)}</option>)}</select></Campo>}
    {(conOpciones(v) || v.clase === "entero") && <>
      {entero && !v.base && !v.resume && !v.decimales && !e.repeticiones?.some((r) => r.veces === v.id) && <p><Boton tipo="enlace" icono={Repeat2} onClick={() => a.repetir(v.id)}>Preguntar por cada uno</Boton></p>}
      {!v.resume && !v.base && <p className="frase">Se pregunta <Condiciones e={e} de={v} saltos={saltos} rotulo="Condición de la pregunta" alCambiar={({ si, ademas, abren }) => a.variable(v.id, { si, ademas, abren }, `si:${v.id}`)} /></p>}
      {v.clase !== "multiple" && !esFecha(v) && <label className="casilla"><input type="checkbox" checked={Boolean(v.cruce)} onChange={(x) => poner({ cruce: x.target.checked })} /><span>Usar como cruce de resultados</span></label>}
      {v.cruce && v.clase === "entero" && <Tramos key={v.id} v={v} poner={poner} />}</>}
    {!v.base && <MasAjustes key={`ajustes:${v.id}`} abiertos={Boolean(v.segun || laQuePide(v) || v.decimales || (v.noSabe ?? v.noResponde ?? null) !== null)}>
      {conOpciones(v) && e.variables.includes(v) && (v.segun || saltos.some((x) => x.clase === "opciones")) && <Campo rotulo="Lista según otra respuesta" nota={v.segun ? "" : "Por ejemplo, los distritos de la región elegida"}><select value={v.segun ?? ""} onChange={(x) => a.segun(v.id, x.target.value)}><option value="">No depende</option>{saltos.filter((x) => x.clase === "opciones").map((x) => <option key={x.id} value={x.id}>{nombreVariable(x)}</option>)}</select></Campo>}
      {conOpciones(v) && e.variables.includes(v) && <Campo rotulo="Opción que pide especificar"><select value={laQuePide(v)?.valor ?? ""} onChange={(x) => a.especifica(v.id, x.target.value)}><option value="">Ninguna</option>{v.opciones.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo || "Sin texto"}</option>)}</select></Campo>}
      {entero && <label className="casilla"><input type="checkbox" checked={Boolean(v.decimales)} onChange={(x) => poner({ decimales: x.target.checked || undefined })} /><span>Admite decimales</span></label>}
      {entero && !v.resume && e.variables.includes(v) && !e.repeticiones?.some((r) => r.veces === v.id) && <CodigoNoSabe v={v} alCambiar={poner} />}
      <NombreEnBase key={v.id} e={e} x={v} rotulo="Columna en la base" renombrar={(id) => a.renombrarVariable(v.id, id)} />
    </MasAjustes>}
    <Usos e={e} v={v} acciones={a} />
    {v.clase !== "codigo" && <div className="editor__pie">{!v.base && <Boton tipo="enlace" icono={Copy} onClick={() => a.duplicarVariable(v.id)}>Duplicar</Boton>}<Boton tipo="enlace" icono={Trash2} onClick={() => a.retirarVariable(v)}>Retirar variable</Boton></div>}
  </div>;
}
