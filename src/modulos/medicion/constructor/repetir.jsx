// Lo que se pregunta por cada integrante, parcela o compra, y las variables que lo resumen para el registro.
import { useState } from "react";
import { CalendarDays, ChevronDown, ChevronRight, CircleDot, Hash, Plus, Repeat2, SquareCheck, Trash2 } from "lucide-react";
import { admite, conOpciones, enFormulario, fechasDe, nombreVariable, reglaNumero, respuesta, saltosDe, variableDe } from "../../../dominio/medicion/estandar.js";
import { datosDeUno, edadDe, enUso, interior, nombreRepeticion, repeticionDe, resumenesDe, usadasEn } from "../../../dominio/medicion/repeticiones.js";
import { avisoDeLimite, noSeAdmite } from "../../../dominio/medicion/avisos.js";
import { corresponde } from "../../../dominio/medicion/evaluar.js";
import { condicionNueva } from "../../../dominio/medicion/editar.js";
import { Boton, Campo, CampoNumero, cx } from "../../../ui/piezas.jsx";
import { TIEMPOS, TIEMPO_EN_TEXTO } from "../../../dominio/medicion/fechas.js";
import { clave, plural } from "../../../dominio/util.js";
import { Varias } from "../../../ui/varias.jsx";
import { ListaDeOpciones } from "./opciones.jsx";
import { CodigoNoSabe, SinDato } from "./sin-dato.jsx";
import { Condiciones, Menu, Ranura, RanuraRespuesta } from "./ranura.jsx";

const TIPOS = [{ id: "opciones", nombre: "Una opción" }, { id: "multiple", nombre: "Varias opciones" }, { id: "entero", nombre: "Número" }, { id: "edad", nombre: "Edad", detalle: "Se cuenta desde la fecha de nacimiento" }];
/** Va debajo de la pregunta que dice cuántas veces se repite. */
export function Repeticion({ e, r, acciones: a }) {
  const suyos = resumenesDe(e, r.id), usadas = usadasEn(r, enFormulario(e)), van = usadasEn(r, enFormulario(e), true), poner = (c) => a.repeticion(r.id, c, `${Object.keys(c)[0]}:${r.id}`), n = nombreRepeticion(r);
  return <div className="repite" role="group" aria-label={`Preguntas por cada ${n}`}>
    <div className="repite__cabeza"><Repeat2 size={16} aria-hidden /><Campo rotulo="Por cada"><input type="text" value={r.uno} placeholder="integrante" autoFocus={a.abrir === `repite:${r.id}`} onFocus={a.yaAbierta} onChange={(x) => poner({ uno: x.target.value })} onBlur={() => { if (r.uno.trim() && !r.varios.trim()) poner({ varios: plural(r.uno.trim()) }); }} /></Campo>
      <Campo rotulo="En plural"><input type="text" value={r.varios} placeholder="integrantes" onChange={(x) => poner({ varios: x.target.value })} /></Campo>
      <Boton tipo="icono" title="Quitar estas preguntas" aria-label={`Quitar las preguntas por cada ${n}`} onClick={() => a.retirarRepeticion(r)}><Trash2 size={16} aria-hidden /></Boton></div>
    {r.preguntas.length > 0 && <ul>{r.preguntas.map((p) => <Pregunta key={p.id} e={e} r={r} p={p} usada={usadas.includes(p)} va={van.includes(p)} acciones={a} />)}</ul>}
    <div className="botones"><Ranura rotulo="Pregunta que se repite" vacio={<><Plus size={16} aria-hidden /> Pregunta</>} clase="boton boton--borde boton--compacto">{(cerrar) => <Menu rotulo="Pregunta que se repite" opciones={TIPOS} alElegir={(c) => { cerrar(); a.nuevaRepetida(r.id, c); }} />}</Ranura>
      <Boton className="boton--compacto" icono={Plus} motivo={r.preguntas.length ? "" : "Falta una pregunta que resumir"} onClick={() => a.nuevoResumen(r.id)}>Resumen</Boton></div>
    {suyos.length > 0 && <p className="apagado">Se resume en {suyos.map((v, k) => <span key={v.id}>{k > 0 && ", "}<button type="button" className="frase__variable" onClick={() => a.elegir({ tipo: "v", id: v.id })}>{v.nombre || "Resumen sin nombre"}</button></span>)}.</p>}
  </div>;
}

function Pregunta({ e, r, p, usada, va, acciones: a }) {
  const poner = (c) => a.repetida(r.id, p.id, c), I = p.clase === "multiple" ? SquareCheck : conOpciones(p) ? CircleDot : p.nace ? CalendarDays : Hash, n = nombreVariable(p);
  const [vista, ver] = useState(!p.pregunta.trim() || a.abrir === `repetida:${p.id}`), abierta = vista || a.abrir === `repetida:${p.id}`, saltos = saltosDe(p).map((c) => `${nombreVariable(variableDe(interior(r), c.v))} ${conOpciones(variableDe(interior(r), c.v)) ? "es" : "de"} ${respuesta(interior(r), c, conOpciones(variableDe(interior(r), c.v))) || "?"}`);
  const detalle = !usada ? (va ? "Sin indicador" : "Sin uso: no entra al formulario") : saltos.length ? `Solo si ${saltos.join(p.abren === "alguna" ? " o " : " y ")}` : conOpciones(p) ? `${p.opciones.slice(0, 4).map((o) => o.rotulo || "Sin texto").join(", ")}${p.opciones.length > 4 ? ` y ${p.opciones.length - 4} más` : ""}` : `${p.nace ? "Edad, de" : "De"} ${p.minimo ?? "?"} a ${p.maximo ?? "?"}${p.unidad ? ` ${p.unidad}` : ""}`, F = abierta ? ChevronDown : ChevronRight;
  const fila = () => <button type="button" className="reactivo__texto" aria-expanded={abierta} onClick={() => { if (abierta) a.yaAbierta?.(); ver(!abierta); }}><I size={16} aria-hidden /><span>{p.pregunta || "Sin pregunta"}<small>{detalle}</small></span><F size={16} aria-hidden /></button>;
  if (!abierta) return <li className={cx("repite__pregunta repite__pregunta--cerrada", !va && "reactivo--suelto")}>{fila()}</li>;
  return <li className={cx("repite__pregunta", !va && "reactivo--suelto")}>{fila()}
    <div className="repite__fila"><Campo rotulo="Dato"><input type="text" value={p.nombre} placeholder={conOpciones(p) ? "Asistencia" : "Edad"} autoFocus={a.abrir === `repetida:${p.id}`} onFocus={a.yaAbierta} onChange={(x) => poner({ nombre: x.target.value })} onBlur={() => a.nombrarRepetida(r, p.id)} /></Campo>
      <Boton tipo="icono" title="Quitar la pregunta" aria-label={`Quitar ${n}`} onClick={() => a.retirarRepetida(r.id, p)}><Trash2 size={16} aria-hidden /></Boton></div>
    <Campo rotulo="Pregunta"><textarea rows={2} value={p.pregunta} onChange={(x) => poner({ pregunta: x.target.value.replace(/\n/g, " ") })} /></Campo>
    {conOpciones(p) ? <p className="repite__opciones">{p.opciones.map((o) => o.rotulo).join(", ")} <ListaDeOpciones e={e} v={p} alGuardar={(t) => a.opcionesRepetidas(r.id, p.id, t)} /></p>
      : <>{p.nace && <p className="frase">Se cuenta en <Ranura rotulo="Unidad de la edad" texto={TIEMPO_EN_TEXTO[p.nace.op]}>{(cerrar) => <Menu rotulo="Unidad de la edad" valor={p.nace.op} opciones={Object.entries(TIEMPO_EN_TEXTO).map(([id, nombre]) => ({ id, nombre }))} alElegir={(op) => { cerrar(); if (op !== p.nace.op) poner({ nace: { ...p.nace, op }, unidad: TIEMPOS[op], minimo: 0, maximo: { anos: 110, meses: 1320, dias: 40000 }[op] }); }} />}</Ranura><span className="oculto">, </span><span className="frase__resto">desde la fecha de nacimiento</span> hasta <Ranura rotulo="Fecha final" texto={variableDe(e, p.nace.hasta) ? nombreVariable(variableDe(e, p.nace.hasta)) : ""} vacio="elegir fecha">{(cerrar) => <Menu rotulo="Fecha final" valor={p.nace.hasta} opciones={fechasDe(e).map((x) => ({ id: x.id, nombre: nombreVariable(x) }))} alElegir={(hasta) => { cerrar(); poner({ nace: { ...p.nace, hasta } }); }} />}</Ranura><span className="oculto">.</span></p>}
        <div className="linea linea--campos"><Campo rotulo={p.nace ? "Edad mínima" : "Mínimo"}><CampoNumero valor={p.minimo} alCambiar={(minimo) => poner({ minimo })} /></Campo><Campo rotulo={p.nace ? "Edad máxima" : "Máximo"}><CampoNumero valor={p.maximo} alCambiar={(maximo) => poner({ maximo })} /></Campo></div>
        {(p.nace || /\bedad(es)?\b/.test(clave(`${p.nombre} ${p.pregunta}`))) && <label className="casilla"><input type="checkbox" checked={Boolean(p.nace)} onChange={(x) => a.porNacimiento(r.id, p, x.target.checked)} /><span>Se contesta con la fecha de nacimiento</span></label>}
        {!p.nace && <><label className="casilla"><input type="checkbox" checked={Boolean(p.decimales)} onChange={(x) => poner({ decimales: x.target.checked || undefined })} /><span>Admite decimales</span></label>
        <CodigoNoSabe v={p} alCambiar={poner} /></>}</>}
    {p.clase === "multiple" && <fieldset className="casillas"><legend>No se combinan con otras</legend>{p.opciones.map((o) => <label key={o.valor} className="casilla"><input type="checkbox" checked={Boolean(o.sola)} onChange={(x) => poner({ opciones: p.opciones.map(({ sola, ...y }) => ({ ...y, ...((y.valor === o.valor ? x.target.checked : sola) && { sola: true }) })) })} /><span>{o.rotulo || "Sin texto"}</span></label>)}</fieldset>}
    <SinDato v={p} usada={(x) => [...resumenesDe(e, r.id).flatMap((s) => s.resume.si ?? []), ...r.preguntas.flatMap(saltosDe)].some((c) => c.v === p.id && c.vals?.includes(x))} alMarcar={(x, si) => poner({ opciones: p.opciones.map(({ sinDato: _, ...o }) => ({ ...o, ...((o.valor === x ? si : _) && { sinDato: true }) })) })} />
    {!usada && <label className="casilla"><input type="checkbox" checked={Boolean(p.conserva)} onChange={(x) => poner({ conserva: x.target.checked || undefined })} /><span>Conservar en el formulario<small>Se pregunta en Kobo y no llega a la base</small></span></label>}
    {r.preguntas.indexOf(p) > 0 && <p className="frase">Se pregunta <Condiciones e={interior(r)} de={p} saltos={r.preguntas.slice(0, r.preguntas.indexOf(p))} rotulo="Condición de la pregunta" alCambiar={({ si, ademas, abren }) => poner({ si, ademas, abren })} /></p>}
</li>;
}

/** Qué lleva un resumen al registro, como oración. */
export function Resumen({ e, v, acciones: a }) {
  const r = repeticionDe(e, v.resume.grupo), poner = (c, x = {}) => a.variable(v.id, { resume: { ...v.resume, ...c }, ...x }, `resume:${v.id}`);
  if (!r) return <p className="falta">Lo que resumía ya no está en el estudio.</p>;
  const d = interior(r), numeros = r.preguntas.filter((p) => p.clase === "entero"), si = v.resume.si ?? [], suma = v.resume.que === "suma", tope = variableDe(e, r.veces)?.maximo ?? 0;
  return <div className="definicion"><p className="frase">Calcula <Ranura rotulo="Resumen" texto={suma ? "Suma" : "Número"}>{(cerrar) => <Menu rotulo="Resumen" valor={v.resume.que} opciones={[{ id: "cumplen", nombre: "Número", detalle: `Cuántos ${r.varios || "elementos"} cumplen una condición` }, { id: "suma", nombre: "Suma", detalle: "Total de una pregunta numérica", motivo: numeros.length ? "" : "Necesita una pregunta numérica" }]} alElegir={(que) => { cerrar(); if (que !== v.resume.que) a.variable(v.id, que === "suma" ? { resume: { grupo: r.id, que, de: null } } : { resume: { grupo: r.id, que, si: [] }, maximo: tope }, `resume:${v.id}`); }} />}</Ranura>
    {suma ? <> de <Ranura rotulo="Pregunta que se suma" texto={variableDe(d, v.resume.de) ? nombreVariable(variableDe(d, v.resume.de)) : ""} vacio="elegir pregunta">{(cerrar) => <Menu rotulo="Pregunta que se suma" valor={v.resume.de} opciones={numeros.map((p) => ({ id: p.id, nombre: nombreVariable(p) }))} alElegir={(de) => { const p = variableDe(d, de); cerrar(); poner({ de }, { maximo: (p.maximo ?? 0) * tope, decimales: p.decimales, unidad: v.unidad || p.unidad }); }} />}</Ranura><span className="oculto">, </span><span className="frase__resto">entre todos los {r.varios || "elementos"}.</span></>
      : <> <span className="frase__resto">de {r.varios || "elementos"} donde</span> {si.map((c, k) => <span key={c.id}>{k > 0 && " y "}<b>{nombreVariable(variableDe(d, c.v))}</b> es <RanuraRespuesta e={d} c={c} abierta={a.abrir === `resumen:${c.id}`} alCerrar={a.yaAbierta} alCambiar={(x) => poner({ si: si.map((y) => (y.id === c.id ? x : y)) })} alQuitar={() => poner({ si: si.filter((y) => y.id !== c.id) })} /></span>)}{si.length > 0 && <span className="oculto">.</span>}</>}</p>
    {!suma && <p className="definicion__mas"><Ranura rotulo="Condición del resumen" vacio={si.length ? "Añadir condición" : "elegir pregunta"} clase={si.length ? "ranura--mas" : ""}>{(cerrar) => <Menu rotulo="Condición del resumen" opciones={r.preguntas.map((p) => ({ id: p.id, nombre: nombreVariable(p) }))} alElegir={(id) => { cerrar(); const c = condicionNueva(variableDe(d, id)); poner({ si: [...si, c] }); a.abrirEn(`resumen:${c.id}`); }} />}</Ranura></p>}
    <p className="apagado">Kobo lo calcula con lo que se pregunta por cada {nombreRepeticion(r)}. En otra fuente se empareja con una columna.</p></div>;
}

/** Si a esa persona le corresponde la pregunta, con lo que ya contestó. null si falta la respuesta que lo decide. */
export const correspondeAdentro = (g, f, p, respuestas) => corresponde(interior(g), { valores: datosDeUno(g, f, respuestas) }, p);
/** Una fecha de nacimiento, con la edad que resulta. */
export function CampoEdad({ p, valor, respuestas, ...x }) {
  const n = edadDe(p, valor, respuestas), hay = valor !== undefined && valor !== "", sinFecha = hay && typeof valor !== "number" && typeof respuestas?.[p.nace.hasta] !== "number";
  return <><input type="date" value={typeof valor === "string" ? valor : ""} {...x} onChange={(e) => x.onChange(e.target.value || undefined)} />{hay && <small className={typeof n === "number" && admite(p, n) ? "apagado" : "falta"}>{sinFecha ? "Falta la fecha hasta la que se cuenta" : typeof n !== "number" ? "Es posterior a la fecha hasta la que se cuenta" : `${n} ${n === 1 ? { anos: "año", meses: "mes", dias: "día" }[p.nace.op] : TIEMPOS[p.nace.op]}${admite(p, n) ? "" : `. Debe ser ${reglaNumero(p)}`}`}</small>}</>;
}
/** Las preguntas repetidas en la prueba de llenado, tantas veces como dice la respuesta. */
export function RepetidasEnTelefono({ e, v, r, responder }) {
  const n = Math.min(typeof r[v.id] === "number" ? r[v.id] : 0, 12);
  return n < 1 ? null : enUso(e).filter((g) => g.veces === v.id).map((g) => { const filas = r[`rep:${g.id}`] ?? [], poner = (k, id, x) => responder(`rep:${g.id}`, Array.from({ length: Math.max(n, filas.length) }, (_, j) => (j === k ? { ...filas[j], [id]: x } : filas[j] ?? {})));
    return Array.from({ length: n }, (_, k) => <div key={`${g.id}${k}`} className="telefono__repite"><h5>{nombreRepeticion(g).replace(/^./, (x) => x.toUpperCase())} {k + 1} de {r[v.id]}</h5>{g.preguntas.filter((p) => correspondeAdentro(g, filas[k], p, r) === true).map((p) => <fieldset key={p.id}><legend>{p.pregunta || "Sin pregunta"}</legend>
      {p.clase === "multiple" ? <Varias v={p} valor={filas[k]?.[p.id]} alCambiar={(x) => poner(k, p.id, x || undefined)} /> : p.opciones ? p.opciones.map((o) => <label key={o.valor} className="casilla"><input type="radio" name={`prueba-${p.id}-${k}`} checked={filas[k]?.[p.id] === o.valor} onChange={() => poner(k, p.id, o.valor)} /><span>{o.rotulo}</span></label>) : p.nace ? <CampoEdad p={p} respuestas={r} aria-label={`${p.pregunta || nombreVariable(p)}, ${k + 1}`} valor={filas[k]?.[p.id]} onChange={(x) => poner(k, p.id, x)} /> : <CampoNumero aria-label={`${p.pregunta || nombreVariable(p)}, ${k + 1}`} valor={filas[k]?.[p.id]} alCambiar={(x) => poner(k, p.id, x)} unidad={p.unidad} />}{!p.nace && noSeAdmite(p, filas[k]?.[p.id]) && <p className="falta" role="alert">{avisoDeLimite(e, p)}</p>}</fieldset>)}</div>); });
}
