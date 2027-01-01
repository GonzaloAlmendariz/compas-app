// Respuestas de un registro que no cumplen una regla de coherencia, en Revisión: se corrige una o se confirman las dos.
import { useState } from "react";
import { esFecha, nombreVariable, variableDe } from "../../dominio/medicion/estandar.js";
import { claveCorreccion, enPantalla, valorDecidido } from "../../dominio/medicion/ordenar.js";
import { enRegla, mensajeDe, reglaEnTexto } from "../../dominio/medicion/reglas.js";
import { useSesion } from "../../estado/sesion.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { Boton, Campo } from "../../ui/piezas.jsx";
import { Varias } from "../../ui/varias.jsx";
import { Firma } from "./decisiones.jsx";

const AMBAS = "ambas", SIN_DATO = "sin-dato";
export function Contradicciones({ e, rev, seguir, firma, conPersona }) {
  const mantener = (x, motivo) => { seguir(); cambiarEstudio((s) => ({ mantenidos: { ...s.mantenidos, [x.clave]: firma(motivo) } }), `Las dos respuestas de ${x.registro.codigo} se mantienen`); };
  const corregir = (x, v, valor, motivo) => { seguir(); cambiarEstudio((s) => ({ valores: { ...s.valores, [claveCorreccion(v, x.registro.fuente.id, x.registro.fila)]: { valor, ...firma(motivo) } } }), `${nombreVariable(v)} de ${x.registro.codigo} corregido`); };
  if (!rev.contradicciones.length) return null;
  return <section className="grupo"><h2>Respuestas que se contradicen <span className="apagado">{rev.contradicciones.length}</span></h2>
    {rev.contradicciones.map((x) => <Contradiccion key={x.clave} x={x} e={e} mantener={conPersona(mantener)} corregir={conPersona(corregir)} />)}</section>;
}
/** Las que una persona confirmó, en la lista de resueltos. */
export const Mantenidas = ({ e, rev, retirar }) => rev.mantenidas.map((x) => <li key={x.clave} className="lista__fila lista__fila--fija"><b>{x.registro.codigo}<span>{enRegla(x.regla).map((id) => `${nombreVariable(variableDe(e, id))}: ${enPantalla(variableDe(e, id), x.registro.valores[id])}`).join(", ")}</span></b><Firma d={x.decision}>Las dos respuestas se mantienen. {x.decision.motivo}</Firma><Boton tipo="enlace" onClick={() => retirar("mantenidos", x.clave)} aria-label={`Retirar la decisión sobre ${x.registro.codigo}`}>Retirar</Boton></li>);

function Contradiccion({ x, e, mantener, corregir }) {
  const r = x.registro, vs = enRegla(x.regla).map((id) => variableDe(e, id)), [cual, elegir] = useSesion(`contra.${x.clave}`, ""), [valor, poner] = useState(""), [motivo, escribir] = useSesion(`motivo.${x.clave}`, ""), [error, ponerError] = useState("");
  const v = vs.find((y) => y.id === cual), falta = !cual ? "Falta elegir qué se corrige" : v && !valor ? "Falta el valor correcto" : !motivo.trim() ? "Falta el motivo" : "";
  const guardar = () => { if (!v) return mantener(x, motivo.trim()); const y = valor === SIN_DATO ? { valor: null } : valorDecidido(v, valor); if (y.error) return ponerError(y.error); corregir(x, v, y.valor, motivo.trim()); };
  const opcion = (id, titulo, detalle) => <label key={id} className="opcion"><input type="radio" name={x.clave} checked={cual === id} onChange={() => { elegir(id); poner(""); ponerError(""); }} /><span><b>{titulo}</b><span>{detalle}</span></span></label>;
  return (
    <fieldset className="bloque repetido" data-pendiente tabIndex={-1}><legend className="oculto">{r.codigo}, respuestas que se contradicen</legend>
      <div className="bloque__titulo"><h3>{r.codigo}, {r.fuente.nombre}</h3><p>{x.regla.mensaje ? mensajeDe(e, x.regla) : `${reglaEnTexto(e, x.regla)}.`}</p></div>
      <div className="opciones opciones--fila">{vs.map((y) => opcion(y.id, `Corregir ${nombreVariable(y).toLowerCase()}`, `Dice ${enPantalla(y, r.valores[y.id])}`))}{opcion(AMBAS, "Mantener las dos", "Son correctas aunque no cumplan la regla")}</div>
      <div className={v ? "repetido__pie repetido__pie--valor" : "repetido__pie"}>
        {v && (v.clase === "multiple" ? <Varias v={v} rotulo="Valor correcto" valor={valor} sinDato={SIN_DATO} error={error} alCambiar={(y) => { poner(y); ponerError(""); }} /> : <Campo rotulo="Valor correcto" error={error}>{(a) => v.opciones ? <select {...a} value={valor} onChange={(y) => { poner(y.target.value); ponerError(""); }}><option value="">Elegir</option>{v.opciones.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}<option value={SIN_DATO}>Sin dato</option></select> : <input type={esFecha(v) ? "date" : "text"} {...a} inputMode="decimal" value={valor} onChange={(y) => { poner(y.target.value); ponerError(""); }} />}</Campo>)}
        <Campo rotulo="Motivo"><input type="text" value={motivo} onChange={(y) => escribir(y.target.value)} /></Campo>
        <div className="con-motivo"><Boton data-accion motivo={falta} onClick={guardar}>{v ? "Guardar corrección" : "Mantener las dos"}</Boton></div></div>
    </fieldset>
  );
}
