// Panel de detalle del constructor: la frase de un indicador con su resultado, y los datos de una variable.
import { Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { OPERACIONES, ORIGENES, TIPOS, bloqueada, cifraEnTexto, conIndicador, conOpciones, errorDeNombre, escalaDe, esNumero, faltaEn, nombreIndicador, nombreSeccion, nombreVariable, respuesta, usos, variableDe, variablesDe } from "../../../dominio/medicion/estandar.js";
import { conectar, posiblesSaltos, retirarOpcion } from "../../../dominio/medicion/editar.js";
import { loQueFalta, calcular, crucesDe, cruzar, medicionesConDatos, pasos } from "../../../dominio/medicion/indicador.js";
import { clave } from "../../../dominio/util.js";
import { contar } from "../../../textos/formatos.js";
import { Boton, Campo, CampoNumero } from "../../../ui/piezas.jsx";
import { Rango, conUnidad } from "../../../ui/rango.jsx";
import { Condiciones, Menu, Ranura, RanuraRespuesta, formula } from "./ranura.jsx";

const elegibles = (e, filtro, usadas = []) => e.variables.filter((v) => v.clase !== "codigo" && filtro(v)).map((v) => ({ id: v.id, nombre: nombreVariable(v), detalle: v.clase === "calculada" ? formula(e, v) : v.nombre ? v.pregunta : "", motivo: usadas.includes(v.id) ? "Ya está en la frase" : "" }));

/** La definición de un indicador como una oración que se edita por partes. */
export function Frase({ i, e, acciones: a }) {
  const condiciones = (en) => i[en].map((c, k) => <span key={c.id}>{k > 0 && (en === "cond" ? <> <Ranura rotulo="Unión de condiciones" texto={i.une === "todas" ? "y" : "o"} clase="ranura--union">{(cerrar) => <Menu rotulo="Unión de condiciones" valor={i.une} opciones={[{ id: "todas", nombre: "y", detalle: "Se cumplen todas" }, { id: "alguna", nombre: "o", detalle: "Se cumple al menos una" }]} alElegir={(une) => { a.indicador(i.id, { une }); cerrar(); }} />}</Ranura> </> : " y ")}
    <b>{nombreVariable(variableDe(e, c.v))}</b> es <RanuraRespuesta e={e} c={c} abierta={a.abrir === `frase:${c.id}`} alCerrar={a.yaAbierta} alCambiar={(x) => a.condicion(i.id, en, x)} alQuitar={() => a.quitar(i.id, en, c.id)} /></span>);
  const anadir = (en, rotulo, texto, vacia) => <Ranura rotulo={rotulo} vacio={texto} clase={vacia ? "" : "ranura--mas"}>{(cerrar) => <Menu rotulo={rotulo} opciones={elegibles(e, () => true, i[en].map((c) => c.v))} alElegir={(id) => { cerrar(); a.conectar(id, i.id, en === "base" ? "base" : undefined, "frase"); }} />}</Ranura>;
  const numerica = (en, rotulo) => <Ranura rotulo={rotulo} texto={i[en] ? nombreVariable(variableDe(e, i[en])) : ""} vacio="elegir variable">{(cerrar) => <Menu rotulo={rotulo} valor={i[en]} opciones={elegibles(e, esNumero)} alElegir={(id) => { a.indicador(i.id, { [en]: id }); cerrar(); }} />}</Ranura>;
  const tipo = <Ranura rotulo="Tipo de cuenta" texto={{ porcentaje: `Porcentaje de ${e.varios}`, promedio: "Promedio", razon: "Total" }[i.tipo]}>{(cerrar) => <Menu rotulo="Tipo de cuenta" valor={i.tipo} opciones={TIPOS} alElegir={(x) => { a.indicador(i.id, { tipo: x }); cerrar(); }} />}</Ranura>;
  return <div className="definicion"><p className="frase">
    {tipo}{" "}
    {i.tipo === "porcentaje" && <>donde {i.cond.length ? condiciones("cond") : anadir("cond", "Primera condición", "elegir variable", true)}</>}
    {i.tipo === "promedio" && <>de {numerica("num", "Variable que se promedia")}</>}
    {i.tipo === "razon" && <>de {numerica("num", "Variable del total")} entre el total de {numerica("den", "Variable del divisor")}</>}
    {", "}{i.base.length ? <>solo entre {e.varios} donde {condiciones("base")}</> : <>entre el total de {e.varios} con dato</>}.
  </p><p className="definicion__mas">{i.tipo === "porcentaje" && i.cond.length > 0 && anadir("cond", "Añadir condición", "Añadir condición")}{anadir("base", "Limitar la base", "Limitar la base")}</p></div>;
}

/** Cifra corta de un indicador en la última medición con datos. */
export function Cuanto({ e, i, orden, conBarra }) {
  const falta = faltaEn(e, i), m = medicionesConDatos(e).at(-1);
  if (falta) return <p className="falta">{falta}</p>;
  if (!orden || !m) return <p className="apagado">Sin datos cargados</p>;
  const w = conIndicador(e, i.id), c = calcular(w, orden, m.id);
  if (c.cifra === null) return <p className="apagado">{c.total ? "Sin datos para la cuenta" : `${m.nombre}: ninguna fuente lo trae`}</p>;
  return <div className="cuanto"><b>{conUnidad(w, i, c.cifra)}</b><span>{m.nombre}, {i.tipo === "porcentaje" ? `${c.si} de ${c.conDato}` : contar(c.conDato, e.uno, e.varios)}</span>{conBarra && i.tipo === "porcentaje" && <Rango e={e} c={c} i={i} escala={escalaDe(e, i, [])} />}</div>;
}

const textoDelPaso = (e, i, x) => ({ todos: `Total de ${e.varios}`, base: "Dentro del límite de la base", dato: "Con dato" })[x.id] ?? `${i.une === "alguna" && x.condicion !== i.cond[0] ? "O " : ""}${nombreVariable(variableDe(e, x.condicion.v))}: ${respuesta(e, x.condicion)}`;
function ResultadoDelIndicador({ e, i, orden }) {
  const [cual, elegir] = useState(""), m = medicionesConDatos(e).at(-1)?.id, w = conIndicador(e, i.id);
  if (faltaEn(e, i) || !orden || !m) return <Cuanto e={e} i={i} orden={orden} />;
  const c = calcular(w, orden, m), p = pasos(w, orden, m), cs = crucesDe(w), cruce = cs.find((x) => x.id === cual) ?? cs[0], filas = cruce ? cruzar(w, orden, m, cruce.id) : [], escala = escalaDe(e, i, filas.map((f) => f.cifra));
  if (c.cifra === null) return <Cuanto e={e} i={i} orden={orden} />;
  const ancho = (x) => `${Math.max(0, Math.min(100, (100 * (x - escala.minimo)) / (escala.maximo - escala.minimo)))}%`;
  return <>
    <Cuanto e={e} i={i} orden={orden} conBarra />
    {c.pendientes > 0 && <p className="apagado">{loQueFalta(c).replace(/^./, (x) => x.toUpperCase())}. {c.minimo === null || c.maximo === null ? "La cifra no se puede acotar." : `La cifra quedaría entre ${cifraEnTexto(i, c.minimo)} y ${cifraEnTexto(i, c.maximo)}.`}</p>}
    {p.length > 1 && <section><h3>Cuenta por pasos</h3><ol className="pasos">{p.map((x, k) => <li key={x.id ?? k} className={k === p.length - 1 ? "pasos--suma" : ""}><span>{textoDelPaso(e, i, x)}</span><b>{x.n}</b><i style={{ width: `${(100 * x.n) / (p[0].n || 1)}%` }} /></li>)}</ol></section>}
    {cruce && filas.length > 0 && <section><div className="linea"><h3>{cs.length > 1 ? "Resultado por" : `Resultado por ${cruce.nombre.toLowerCase()}`}</h3>{cs.length > 1 && <select aria-label="Cruce del resultado" value={cruce.id} onChange={(x) => elegir(x.target.value)}>{cs.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>}</div>
      <ol className="pasos">{filas.map((f) => <li key={f.nombre ?? "sin"} className="pasos--suma"><span>{f.nombre ?? "Sin dato"}</span><b>{cifraEnTexto(i, f.cifra)}<small>{i.tipo === "porcentaje" ? `${f.si} de ${f.conDato}` : contar(f.conDato, e.uno, e.varios)}</small></b><i style={{ width: ancho(f.cifra ?? escala.minimo) }} /></li>)}</ol></section>}
  </>;
}

export function EditorIndicador({ e, i, orden, acciones: a }) {
  const poner = (c) => a.indicador(i.id, c, `${Object.keys(c)[0]}:${i.id}`);
  return <div className="editor">
    <Campo rotulo="Indicador"><textarea rows={2} value={i.nombre} placeholder="Nombre del indicador" onChange={(x) => poner({ nombre: x.target.value.replace(/\n/g, " ") })} /></Campo>
    <Frase e={e} i={i} acciones={a} />
    <ResultadoDelIndicador e={e} i={i} orden={orden} />
    <Campo rotulo="Origen de la definición"><select value={i.origen} onChange={(x) => poner({ origen: x.target.value })}>{ORIGENES.map((o) => <option key={o}>{o}</option>)}</select></Campo>
    <div className="linea linea--campos"><Campo rotulo="Meta"><CampoNumero valor={i.meta} alCambiar={(n) => poner({ meta: i.tipo === "porcentaje" && n > 100 ? null : n })} unidad={i.tipo === "porcentaje" ? "%" : ""} /></Campo>
      <Campo rotulo="Sentido de la meta"><select value={i.sentido ?? "sube"} onChange={(x) => poner({ sentido: x.target.value })}><option value="sube">o más</option><option value="baja">o menos</option></select></Campo></div>
    <NombreEnBase key={i.id} e={e} x={i} rotulo="Columna en la base" renombrar={(id) => a.renombrarIndicador(i.id, id)} />
    <div className="editor__pie"><Boton tipo="enlace" icono={Copy} onClick={() => a.duplicarIndicador(i.id)}>Duplicar</Boton><Boton tipo="enlace" icono={Trash2} onClick={() => a.retirarIndicador(i)}>Retirar indicador</Boton></div>
  </div>;
}

/** El nombre se guarda al salir del campo y solo si sirve: a medio escribir puede coincidir con otro. */
function NombreEnBase({ e, x, rotulo, renombrar }) {
  const [id, poner] = useState(x.id), usado = bloqueada(e, x.id), error = id === x.id ? "" : errorDeNombre(e, x, id);
  return <Campo rotulo={rotulo} nota={usado ? "No cambia: hay datos o una definición fijada" : ""} error={error}>{(p) => <input type="text" {...p} className="codigo" value={id} readOnly={usado} onChange={(y) => poner(y.target.value.toLowerCase().replace(/\s/g, "_"))} onBlur={() => { if (id !== x.id && !error) renombrar(id); }} onKeyDown={(y) => { if (y.key === "Enter") y.currentTarget.blur(); }} />}</Campo>;
}

function Tramos({ v, poner }) {
  const [texto, escribir] = useState((v.tramos ?? []).slice(1).join(", "));
  return <Campo rotulo="Inicio de cada tramo siguiente" nota={`El primero empieza en ${v.minimo ?? "el mínimo"}. Por ejemplo: 4, 6`}><input type="text" inputMode="numeric" value={texto} onChange={(x) => { escribir(x.target.value); poner({ tramos: [v.minimo, ...x.target.value.split(/[,;\s]+/).filter(Boolean).map((t) => (/^\d+$/.test(t) ? Number(t) : null))] }); }} /></Campo>;
}

/** Las opciones como texto, una por línea: para pegarlas de una hoja, ordenarlas o tomar las de otra pregunta. */
function ListaDeOpciones({ e, v, alGuardar }) {
  const otras = [...new Map(e.variables.filter((x) => x !== v && conOpciones(x)).map((x) => [x.opciones.map((o) => o.rotulo).join(", "), x])).values()];
  return <Ranura rotulo="Opciones como lista" vacio="Editar como lista" clase="boton boton--enlace">{(cerrar) => <Lista v={v} otras={otras} alGuardar={(t) => { alGuardar(t); cerrar(); }} />}</Ranura>;
}
function Lista({ v, otras, alGuardar }) {
  const [texto, poner] = useState(v.opciones.map((o) => o.rotulo).join("\n")), lineas = texto.split("\n").map((t) => t.split("\t")[0].trim()).filter(Boolean), distintas = new Set(lineas.map(clave)).size;
  return <div className="lista-opciones"><Campo rotulo="Una opción por línea"><textarea rows={8} value={texto} onChange={(x) => poner(x.target.value)} /></Campo>
    {otras.length > 0 && <select aria-label="Copiar las opciones de otra pregunta" value="" onChange={(x) => poner(otras.find((y) => y.id === x.target.value).opciones.map((o) => o.rotulo).join("\n"))}><option value="">Copiar de otra pregunta</option>{otras.map((x) => <option key={x.id} value={x.id}>{nombreVariable(x)}</option>)}</select>}
    <div className="con-motivo"><Boton tipo="principal" motivo={distintas < 2 ? "Hacen falta dos opciones" : ""} onClick={() => alGuardar(lineas)}>Usar {contar(distintas, "opción", "opciones")}</Boton></div></div>;
}

const CLASES = { codigo: "Identificación", opciones: "Una opción", multiple: "Varias opciones", entero: "Número", calculada: "Calculada" };
export function EditorVariable({ e, v, acciones: a }) {
  const poner = (c) => a.variable(v.id, c, `${Object.keys(c)[0]}:${v.id}`), u = usos(e).get(v.id), saltos = posiblesSaltos(e, v.id), numericas = e.variables.filter((x) => x.clase === "entero"), nombre = nombreVariable(v);
  return <div className="editor">
    {conOpciones(v) ? <Campo rotulo="Respuesta" nota={bloqueada(e, v.id) ? "No cambia: hay datos o una definición fijada" : ""}>{(p) => <select {...p} value={v.clase} disabled={bloqueada(e, v.id)} title={bloqueada(e, v.id) ? "Hay datos o una definición fijada" : undefined} onChange={(x) => a.clase(v.id, x.target.value)}>{["opciones", "multiple"].map((c) => <option key={c} value={c}>{CLASES[c]}</option>)}</select>}</Campo> : <p className="apagado">{CLASES[v.clase]}</p>}
    <Campo rotulo="Nombre de la variable"><input type="text" autoFocus={a.abrir === `variable:${v.id}`} onFocus={a.yaAbierta} value={v.nombre} placeholder={v.pregunta} onChange={(x) => poner({ nombre: x.target.value })} /></Campo>
    {v.clase === "calculada" ? <p className="frase">Se calcula como {["a", "op", "b"].map((k) => (k === "op" ? <Ranura key={k} rotulo="Operación" texto={OPERACIONES[v.op]}>{(cerrar) => <Menu rotulo="Operación" valor={v.op} opciones={[["div", "dividido entre"], ["por", "por"], ["mas", "más"], ["menos", "menos"]].map(([id, detalle]) => ({ id, nombre: OPERACIONES[id], detalle }))} alElegir={(op) => { poner({ op }); cerrar(); }} />}</Ranura>
      : <span key={k}> <Ranura rotulo="Variable numérica" texto={variableDe(e, v[k]) ? nombreVariable(variableDe(e, v[k])) : ""}>{(cerrar) => <Menu rotulo="Variable numérica" valor={v[k]} opciones={numericas.map((x) => ({ id: x.id, nombre: nombreVariable(x) }))} alElegir={(id) => { poner({ [k]: id }); cerrar(); }} />}</Ranura> </span>))}</p>
      : <><Campo rotulo="Pregunta"><textarea rows={2} value={v.pregunta} onChange={(x) => poner({ pregunta: x.target.value.replace(/\n/g, " ") })} /></Campo>
        <Campo rotulo="Texto de ayuda"><input type="text" value={v.ayuda} onChange={(x) => poner({ ayuda: x.target.value })} /></Campo></>}
    {conOpciones(v) && <fieldset className="opciones-editor"><legend>Opciones</legend>{v.opciones.map((o, k) => <div key={k} className="opciones-editor__fila"><input type="text" aria-label={`Opción ${k + 1} de ${nombre}`} value={o.rotulo} onChange={(x) => a.opcion(v.id, o.valor, x.target.value)} />
      <Boton tipo="icono" aria-label={`Quitar la opción ${o.rotulo || k + 1}`} disabled={v.opciones.length < 3} title={v.opciones.length < 3 ? "Hacen falta dos opciones" : "Quitar la opción"} onClick={() => a.cambiar((x) => retirarOpcion(x, v.id, o.valor), "Opción retirada")}><Trash2 size={16} aria-hidden /></Boton>
      {v.clase === "multiple" && <label className="casilla opciones-editor__sola"><input type="checkbox" checked={Boolean(o.sola)} onChange={(x) => a.sola(v.id, o.valor, x.target.checked)} /><span>No se combina con otras</span></label>}</div>)}
      <div className="botones"><Boton tipo="enlace" icono={Plus} onClick={() => a.nuevaOpcion(v.id)}>Añadir opción</Boton><ListaDeOpciones e={e} v={v} alGuardar={(t) => a.listaDeOpciones(v.id, t)} /></div></fieldset>}
    {v.clase === "entero" && <div className="linea linea--campos"><Campo rotulo="Mínimo"><CampoNumero valor={v.minimo} alCambiar={(minimo) => poner({ minimo, tramos: [minimo, ...(v.tramos ?? []).slice(1)] })} /></Campo><Campo rotulo="Máximo"><CampoNumero valor={v.maximo} alCambiar={(maximo) => poner({ maximo })} /></Campo></div>}
    {v.clase === "entero" && <label className="casilla"><input type="checkbox" checked={Boolean(v.decimales)} onChange={(x) => poner({ decimales: x.target.checked || undefined })} /><span>Admite decimales</span></label>}
    {esNumero(v) && <Campo rotulo="Unidad"><input type="text" value={v.unidad ?? ""} onChange={(x) => poner({ unidad: x.target.value })} /></Campo>}
    {v.clase === "codigo" && <div className="linea linea--campos"><Campo rotulo="Prefijo"><input type="text" value={v.prefijo} onChange={(x) => poner({ prefijo: x.target.value.toUpperCase().replace(/[^A-Z]/g, "") })} /></Campo><Campo rotulo="Cifras" nota="0 si no hay formato fijo"><CampoNumero valor={v.cifras} alCambiar={(cifras) => poner({ cifras })} /></Campo></div>}
    {v.clase !== "codigo" && (e.secciones?.length > 0) && <Campo rotulo="Sección"><select value={v.seccion ?? ""} onChange={(x) => a.llevar(v.id, x.target.value || null)}><option value="">Sin sección</option>{e.secciones.map((s) => <option key={s.id} value={s.id}>{nombreSeccion(s)}</option>)}</select></Campo>}
    {(conOpciones(v) || v.clase === "entero") && <>
      <p className="frase">Se pregunta <Condiciones e={e} de={v} saltos={saltos} rotulo="Condición de la pregunta" alCambiar={({ si, ademas }) => a.variable(v.id, { si, ademas }, `si:${v.id}`)} /></p>
      {v.clase !== "multiple" && <label className="casilla"><input type="checkbox" checked={Boolean(v.cruce)} onChange={(x) => poner({ cruce: x.target.checked })} /><span>Usar como cruce de resultados</span></label>}
      {v.cruce && v.clase === "entero" && <Tramos key={v.id} v={v} poner={poner} />}</>}
    <NombreEnBase key={v.id} e={e} x={v} rotulo="Columna en la base" renombrar={(id) => a.renombrarVariable(v.id, id)} />
    <section><h3>Usos</h3>{u.length ? <ul className="usos">{u.map((x, k) => <li key={k}>{x.nombre}{x.tipo === "indicador" && ["cond", "base"].flatMap((en) => e.indicadores.find((i) => i.id === x.id)[en].filter((c) => c.v === v.id).map((c) => <span key={c.id} className="usos__respuesta">{en === "base" ? "Limita la base: " : "Suma con: "}<RanuraRespuesta e={e} c={c} rotulo={`Respuesta en ${x.nombre}`} alCambiar={(y) => a.condicion(x.id, en, y)} /></span>))}</li>)}</ul> : <p className="falta">Sin uso. No entra al formulario.</p>}
      {v.clase !== "codigo" && e.indicadores.length > 0 && <p><Ranura rotulo="Unir a un indicador" vacio="Unir a un indicador" clase="ranura--mas">{(cerrar) => <Menu rotulo="Unir a un indicador" opciones={e.indicadores.map((i) => ({ id: i.id, nombre: nombreIndicador(i), motivo: variablesDe(i).includes(v.id) ? "Ya la usa" : conectar(e, i, v.id).motivo ?? "" }))} alElegir={(id) => { cerrar(); a.conectar(v.id, id, undefined, "variable"); }} />}</Ranura></p>}</section>
    {v.clase !== "codigo" && <div className="editor__pie"><Boton tipo="enlace" icono={Copy} onClick={() => a.duplicarVariable(v.id)}>Duplicar</Boton><Boton tipo="enlace" icono={Trash2} onClick={() => a.retirarVariable(v)}>Retirar variable</Boton></div>}
  </div>;
}
