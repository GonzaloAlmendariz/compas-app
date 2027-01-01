// Detalle de un indicador: su definición como una frase que se edita por partes, y su resultado.
import { nombrePropuesto } from "../../../dominio/medicion/proponer-texto.js";
import { Copy, Trash2 } from "lucide-react";
import { useState } from "react";
import { contables, CONTINUO, ORIGENES, TIPOS, cifraEnTexto, conIndicador, escalaDe, esPct, porCondiciones, seAcumula, unidadDe, tipoDe, faltaEn, quedaria, nombreVariable, respuesta, variableDe } from "../../../dominio/medicion/estandar.js";
import { casosEnTexto, loQueFalta, calcular, crucesDe, cruzar, medicionesConDatos, pasos } from "../../../dominio/medicion/indicador.js";
import { Boton, Campo, CampoNumero } from "../../../ui/piezas.jsx";
import { Rango, conUnidad } from "../../../ui/rango.jsx";
import { ElegirVariable } from "./elegir.jsx";
import { Historia, SolicitudesDe } from "../cambios.jsx";
import { EnSimulados } from "./simulacro.jsx";
import { Condiciones, Menu, Ranura, RanuraRespuesta } from "./ranura.jsx";
import { MasAjustes, NombreEnBase, Propuesto } from "./editor-comun.jsx";

/** La definición de un indicador como una oración que se edita por partes. */
export function Frase({ i, e, acciones: a }) {
  const n = i.cond.length, varias = i.une === "minimo", union = (texto) => <Ranura rotulo="Unión de condiciones" texto={texto} clase={varias ? "" : "ranura--union"}>{(cerrar) => <><Menu rotulo="Unión de condiciones" valor={i.une} opciones={[{ id: "todas", nombre: "y", detalle: "Se cumplen todas" }, { id: "alguna", nombre: "o", detalle: "Se cumple al menos una" }, ...(n > 2 || varias ? [{ id: "minimo", nombre: "al menos", detalle: "Se cumple un número de condiciones" }] : [])]} alElegir={(une) => { a.indicador(i.id, { une, ...(une === "minimo" && { cuantas: Math.min(i.cuantas ?? 2, n) }) }, `une:${i.id}`); if (une !== "minimo") cerrar(); }} />
    {varias && <div className="comparador"><CampoNumero aria-label="Condiciones que deben cumplirse" valor={i.cuantas} alCambiar={(cuantas) => a.indicador(i.id, { cuantas })} unidad={`de ${n}`} /></div>}</>}</Ranura>;
  const condiciones = (en) => i[en].map((c, k) => <span key={c.id}>{k > 0 && (en !== "cond" ? " y " : varias ? (k === n - 1 ? " y " : <span className="oculto">, </span>) : <> {union(i.une === "todas" ? "y" : "o")} </>)}
    <button type="button" className="frase__variable" title="Abrir la variable" onClick={() => a.elegir({ tipo: "v", id: c.v })}>{nombreVariable(variableDe(e, c.v))}</button> es <RanuraRespuesta e={e} c={c} abierta={a.abrir === `frase:${c.id}`} alCerrar={a.yaAbierta} alCambiar={(x) => a.condicion(i.id, en, x)} alQuitar={() => a.quitar(i.id, en, c.id)} /></span>);
  const anadir = (en, rotulo, texto, vacia) => <ElegirVariable e={e} i={i} lugar={en} rotulo={rotulo} vacio={texto} clase={vacia ? "" : "ranura--mas"} donde="frase" acciones={a} />;
  const numerica = (en, rotulo) => <ElegirVariable e={e} i={i} lugar={en} rotulo={rotulo} vacio="elegir variable" donde="frase" acciones={a} />;
  const quienes = i.tipo === "conteo" ? contables(e) : [], que = quienes.length > 0 && <>de <Ranura rotulo="Qué se cuenta" texto={quienes.find((x) => x.id === i.distintos)?.nombre ?? e.varios}>{(cerrar) => <Menu rotulo="Qué se cuenta" valor={i.distintos ?? ""} opciones={[{ id: "", nombre: e.varios, detalle: `Cada ${e.uno} cuenta una vez` }, ...quienes]} alElegir={(id) => { a.indicador(i.id, { distintos: id || undefined }); cerrar(); }} />}</Ranura>{" "}</>;
  const tipo = <Ranura rotulo="Tipo de cuenta" texto={{ porcentaje: `Porcentaje de ${e.varios}`, promedio: i.mediana ? "Mediana" : "Promedio", conteo: quienes.length ? "Número" : `Número de ${e.varios}`, suma: "Suma", razon: i.pct ? "Porcentaje que representa" : "Total" }[i.tipo]}>{(cerrar) => <Menu rotulo="Tipo de cuenta" valor={tipoDe(i)} opciones={TIPOS} alElegir={(x) => { a.tipoDeCuenta(i.id, x); cerrar(); }} />}</Ranura>;
  return <div className="definicion"><p className="frase">
    Calcula {tipo}{" "}{que}
    {i.tipo === "conteo" && !i.cond.length && anadir("cond", "Primera condición", "Contar solo los que cumplen una condición")}{(i.tipo === "porcentaje" || (i.tipo === "conteo" && i.cond.length > 0)) && <>donde {varias && <>se cumplen {union(`al menos ${i.cuantas ?? "?"} de ${n}`)}<span className="oculto">: </span></>}{i.cond.length ? condiciones("cond") : anadir("cond", "Primera condición", "elegir variable", true)}</>}
    {i.tipo === "promedio" && <>de {numerica("num", i.mediana ? "Variable de la mediana" : "Variable que se promedia")}</>}
    {i.tipo === "suma" && <>de {numerica("num", "Variable que se suma")}</>}
    {i.tipo === "razon" && <>{i.pct ? "" : "de "}{numerica("num", "Variable del total")} {i.pct ? "en" : "entre"} el total de {numerica("den", "Variable del divisor")}</>}
    <span className="oculto">, </span>{i.base.length ? <><span className="frase__resto">solo entre {e.varios} donde</span> {condiciones("base")}<span className="oculto">.</span></> : <span className="frase__resto">{i.mediana ? "en" : seAcumula(i) ? "en todos los registros de" : "entre el total de"} {e.varios} con dato.</span>}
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

export function EditorIndicador({ e, i, orden, acciones: a }) {
  const poner = (c) => a.indicador(i.id, c, `${Object.keys(c)[0]}:${i.id}`);
  return <div className="editor">
    <SolicitudesDe e={e} clase="indicadores" id={i.id} orden={orden} />
    <Campo rotulo="Indicador"><textarea rows={2} value={i.nombre} placeholder="Nombre del indicador" onChange={(x) => poner({ nombre: x.target.value.replace(/\n/g, " ") })} /></Campo>
    {!i.nombre.trim() && <Propuesto texto={nombrePropuesto(e, i)} usar={(nombre) => poner({ nombre })} />}
    {i.definicion !== undefined && <Campo rotulo="Datos de la matriz"><textarea rows={3} value={i.definicion} onChange={(x) => poner({ definicion: x.target.value })} /></Campo>}
    <Frase e={e} i={i} acciones={a} />
    <EnSimulados e={e} indicador={i.id} />
    <ResultadoDelIndicador e={e} i={i} orden={orden} />
    <div className="linea linea--campos"><Campo rotulo="Meta"><CampoNumero valor={i.meta} maximo={i.tipo === "porcentaje" ? 100 : undefined} alCambiar={(n) => poner({ meta: n })} unidad={esPct(i) ? "%" : i.tipo === "razon" ? "" : unidadDe(e, i)} /></Campo>
      <Campo rotulo="Sentido de la meta"><select value={i.sentido ?? "sube"} onChange={(x) => poner({ sentido: x.target.value })}><option value="sube">o más</option><option value="baja">o menos</option></select></Campo></div>
    <MasAjustes titulo="Origen y columna en la base"><Campo rotulo="Origen de la definición"><select value={i.origen} onChange={(x) => poner({ origen: x.target.value })}>{ORIGENES.map((o) => <option key={o}>{o}</option>)}</select></Campo>
      <NombreEnBase key={i.id} e={e} x={i} rotulo="Columna en la base" renombrar={(id) => a.renombrarIndicador(i.id, id)} /></MasAjustes>
    <Historia e={e} clase="indicadores" id={i.id} />
    <div className="editor__pie"><Boton tipo="enlace" icono={Copy} onClick={() => a.duplicarIndicador(i.id)}>Duplicar</Boton><Boton tipo="enlace" icono={Trash2} onClick={() => a.retirarIndicador(i)}>Retirar indicador</Boton></div>
  </div>;
}
