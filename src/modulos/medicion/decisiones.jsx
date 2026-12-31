import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSesion } from "../../estado/sesion.js";
import { nombreMedicion, nombreVariable, preguntasDe, variableDe } from "../../dominio/medicion/estandar.js";
import { enRegla, mensajeDe, reglaEnTexto } from "../../dominio/medicion/reglas.js";
import { claveCorreccion, juntarIguales, mostrar, porResolver, valorDecidido } from "../../dominio/medicion/ordenar.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Varias } from "../../ui/varias.jsx";
import { Boton, Campo, DePersona, Encabezado, Vacio } from "../../ui/piezas.jsx";

const FALTA = { vacio: "Sin respuesta", noReconocido: "No está en el estándar", fueraDeRango: "Fuera de rango" }, TANDA = 60;
const SIN_DATO = "sin-dato", FALTA_PERSONA = "Escribe quién revisa para guardar decisiones";

export function Decisiones({ estudio: e, orden, rev }) {
  const [cuantas, ver] = useState(TANDA), [separadas, separar] = useSesion("decisiones.separadas", []);
  const persona = e.revisor.trim(), firma = (motivo) => ({ autor: persona, fecha: hoyIso(), motivo });
  const conPropuesta = rev.pendientes.filter((l) => l.propuesta), total = porResolver(rev), hechas = rev.resueltas.length + rev.elegidos.length + rev.mantenidas.length;
  // Sin nombre no hay constancia: el botón lleva al campo que falta
  const nombre = useRef(null), [falta, marcar] = useState(false);
  const conPersona = (f) => (...a) => { if (persona) return f(...a); marcar(true); nombre.current?.focus(); };
  // Al resolver un dato, el foco pasa al siguiente
  const lista = useRef(null), puesto = useRef(null);
  const seguir = () => { puesto.current = [...lista.current.querySelectorAll("[data-pendiente]")].findIndex((x) => x.contains(document.activeElement)); };
  useEffect(() => {
    const i = puesto.current; puesto.current = null; if (i === null || i < 0) return;
    const l = [...lista.current.querySelectorAll("[data-pendiente]")], x = l[Math.min(i, l.length - 1)] ?? lista.current.querySelector(".vacio");
    (x?.querySelector("[data-accion]:not(:disabled)") ?? x)?.focus();
  }, [total]);
  const decidir = (l, valor, motivo) => { seguir(); cambiarEstudio((x) => ({ valores: { ...x.valores, ...Object.fromEntries(l.claves.map((k) => [k, { valor, ...firma(motivo) }])) } }), `${l.crudo ? `"${l.crudo}"` : "En blanco"} queda como ${valor === null ? "sin dato" : `"${mostrar(l.variable, valor)}"`}${l.claves.length > 1 ? ` en ${contar(l.registros.length, e.indicador.uno, e.indicador.varios)}` : ""}`); };
  const aceptar = () => { puesto.current = 0; cambiarEstudio((x) => ({ valores: { ...x.valores, ...Object.fromEntries(conPropuesta.map((l) => [l.clave, { valor: l.propuesta.valor, ...firma(l.propuesta.motivo) }])) } }), `${contar(conPropuesta.length, "propuesta aceptada", "propuestas aceptadas")}`); };
  const elegir = (r, registro, motivo) => { seguir(); cambiarEstudio((x) => ({ repetidos: { ...x.repetidos, [r.clave]: { registro, ...firma(motivo) } } }), `Registro elegido para ${r.codigo}`); };
  const mantener = (x, motivo) => { seguir(); cambiarEstudio((s) => ({ mantenidos: { ...s.mantenidos, [x.clave]: firma(motivo) } }), `Las dos respuestas de ${x.registro.codigo} se mantienen`); };
  const corregir = (x, v, valor, motivo) => { seguir(); cambiarEstudio((s) => ({ valores: { ...s.valores, [claveCorreccion(v, x.registro.fuente.id, x.registro.fila)]: { valor, ...firma(motivo) } } }), `${nombreVariable(v)} de ${x.registro.codigo} corregido`); };
  const retirar = (campo, clave) => cambiarEstudio((x) => { const c = { ...x[campo] }; delete c[clave]; return { [campo]: c }; }, "Decisión retirada");
  const juntas = juntarIguales(rev.pendientes, new Set(separadas)), porVariable = preguntasDe(e).map((v) => [v, juntas.filter((l) => l.variable.id === v.id)]).filter(([, l]) => l.length);
  let quedan = cuantas;

  return (
    <div className="vista" ref={lista}>
      <Encabezado titulo="Revisión" recorrido={total ? "decisiones" : undefined} detalle={total ? `${contar(total, "dato por revisar", "datos por revisar")}, ${contar(hechas, "resuelto", "resueltos")}` : ""} />
      {total > 0 && <section className="bloque barra-revision" data-ayuda="persona">
        <Campo rotulo="Persona que revisa" error={falta && !persona ? FALTA_PERSONA : ""} nota={persona ? "" : "Queda en cada decisión"}>{(a) => <input type="text" {...a} ref={nombre} value={e.revisor} onChange={(x) => cambiarEstudio({ revisor: x.target.value })} />}</Campo>
        {conPropuesta.length > 0 && <Boton tipo="principal" icono={Check} onClick={conPersona(aceptar)}>Aceptar {contar(conPropuesta.length, "propuesta", "propuestas")}</Boton>}
      </section>}
      {!total && <Vacio titulo={orden.registros.length ? "No queda ningún dato por revisar." : "Todavía no hay fuentes cargadas."} />}
      {rev.repetidos.length > 0 && <section className="grupo"><h2>Registros repetidos <span className="apagado">{rev.repetidos.length}</span></h2>
        {rev.repetidos.map((r) => <Repetido key={r.clave} r={r} e={e} elegir={conPersona(elegir)} />)}</section>}
      {rev.contradicciones.length > 0 && <section className="grupo"><h2>Respuestas que se contradicen <span className="apagado">{rev.contradicciones.length}</span></h2>
        {rev.contradicciones.map((x) => <Contradiccion key={x.clave} x={x} e={e} mantener={conPersona(mantener)} corregir={conPersona(corregir)} />)}</section>}
      {porVariable.map(([v, l]) => { const parte = l.slice(0, Math.max(0, quedan)); quedan -= parte.length; return parte.length > 0 && <section key={v.id} className="grupo"><h2>{nombreVariable(v)} <span className="apagado">{l.length}</span></h2>
        <ul className="lista">{parte.map((x) => <Lectura key={`${x.clave}/${x.claves.length > 1}`} l={x} separar={x.claves.length > 1 ? () => separar([...separadas, x.grupo]) : null} decidir={conPersona(decidir)} uno={e} />)}</ul></section>; })}
      {juntas.length > cuantas && <div className="botones"><Boton onClick={() => ver(cuantas + TANDA)}>Mostrar {Math.min(TANDA, juntas.length - cuantas)} más</Boton></div>}
      {hechas > 0 && <details className="grupo historial" data-ayuda="resueltos"><summary>Resueltos <span className="apagado">{hechas}</span></summary><ul className="lista">
        {rev.elegidos.map((r) => <li key={r.clave} className="lista__fila lista__fila--fija"><b>{r.codigo}, repetido<span>{nombreMedicion(r.medicion)}</span></b><Firma d={r.decision}>Se usa el registro de "{r.registros.find((x) => x.id === r.decision.registro).fuente.nombre}"</Firma><Boton tipo="enlace" onClick={() => retirar("repetidos", r.clave)} aria-label={`Retirar la decisión sobre ${r.codigo}`}>Retirar</Boton></li>)}
        {rev.mantenidas.map((x) => <li key={x.clave} className="lista__fila lista__fila--fija"><b>{x.registro.codigo}<span>{enRegla(x.regla).map((id) => `${nombreVariable(variableDe(e, id))}: ${mostrar(variableDe(e, id), x.registro.valores[id])}`).join(", ")}</span></b><Firma d={x.decision}>Las dos respuestas se mantienen. {x.decision.motivo}</Firma><Boton tipo="enlace" onClick={() => retirar("mantenidos", x.clave)} aria-label={`Retirar la decisión sobre ${x.registro.codigo}`}>Retirar</Boton></li>)}
        {rev.resueltas.map((l) => <li key={l.clave} className="lista__fila lista__fila--fija"><b><s>{l.crudo || "En blanco"}</s> <DePersona>{l.decision.valor === null ? "Sin dato" : mostrar(l.variable, l.decision.valor)}</DePersona><span>{nombreVariable(l.variable)}, {l.fuente.nombre}</span></b><Firma d={l.decision}>{l.falta === "corregido" && `Corrección en ${l.registros[0].codigo ?? `el registro ${l.registros[0].fila + 1}`}. `}{l.decision.motivo}</Firma><Boton tipo="enlace" onClick={() => retirar("valores", l.clave)} aria-label={`Retirar la decisión sobre ${l.crudo || "un espacio en blanco"} en ${nombreVariable(l.variable)}`}>Retirar</Boton></li>)}
      </ul></details>}
    </div>
  );
}
const Firma = ({ d, children }) => <span>{children}<small className="firma">{d.autor}, {fecha(d.fecha)}</small></span>;

function Lectura({ l, decidir, uno, separar }) {
  const v = l.variable, p = l.propuesta, opciones = v.clase === "opciones";
  const [valor, poner] = useSesion(`lectura.${l.clave}`, p ? String(p.valor) : ""), [motivo, escribir] = useSesion(`motivo.${l.clave}`, ""), [error, ponerError] = useState("");
  const igual = p && valor === String(p.valor), nombre = l.crudo ? `"${l.crudo}"` : "espacio en blanco";
  const falta = !valor ? "Falta el valor" : !igual && !motivo.trim() ? "Falta el motivo" : "";
  const guardar = () => { if (valor === SIN_DATO) return decidir(l, null, motivo.trim()); const r = valorDecidido(v, valor); if (r.error) return ponerError(r.error); decidir(l, r.valor, igual ? p.motivo : motivo.trim()); };
  const donde = l.registros.length === 1 ? `${l.registros[0].codigo ?? `Registro ${l.registros[0].fila + 1}`}, ${l.fuente.nombre}` : `${contar(l.registros.length, uno.uno, uno.varios)}, ${l.fuente.nombre}`;
  return (
    <li className="lectura" data-pendiente data-ayuda="lectura" tabIndex={-1}>
      <div className="lectura__dato"><b>{l.crudo || "En blanco"}</b><span>{FALTA[l.falta]}</span><span>{donde}</span>{separar && <Boton tipo="enlace" onClick={separar} aria-label={`Decidir ${nombre} por separado`}>Decidir por separado</Boton>}</div>
      {v.clase === "multiple" ? <Varias v={v} rotulo={igual ? "En el estándar, propuesto" : "En el estándar"} valor={valor} sinDato={SIN_DATO} error={error} alCambiar={(x) => { poner(x); ponerError(""); }} /> : <Campo rotulo="En el estándar" error={error} nota={igual ? `Propuesta: ${p.motivo.charAt(0).toLowerCase()}${p.motivo.slice(1)}` : ""}>{(a) => opciones || v.clase === "entero" && valor === SIN_DATO ? <select {...a} value={valor} onChange={(x) => { poner(x.target.value); ponerError(""); }}><option value="">Elegir</option>{v.opciones?.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}<option value={SIN_DATO}>Sin dato</option></select> : <input type="text" {...a} value={valor} onChange={(x) => { poner(x.target.value); ponerError(""); }} />}</Campo>}
      {!igual ? <Campo rotulo="Motivo"><input type="text" value={motivo} onChange={(x) => escribir(x.target.value)} onKeyDown={(x) => { if (x.key === "Enter" && !falta) guardar(); }} /></Campo> : <span className="lectura__espacio" />}
      <div className="lectura__accion con-motivo"><Boton data-accion motivo={falta} onClick={guardar} aria-label={`${igual ? "Aceptar" : "Guardar"} ${nombre}`}>{igual ? "Aceptar" : "Guardar"}</Boton></div>
    </li>
  );
}

const AMBAS = "ambas";
/** Dos respuestas de un registro que no cumplen una regla: se corrige una o se confirman las dos. */
function Contradiccion({ x, e, mantener, corregir }) {
  const r = x.registro, vs = enRegla(x.regla).map((id) => variableDe(e, id)), [cual, elegir] = useSesion(`contra.${x.clave}`, ""), [valor, poner] = useState(""), [motivo, escribir] = useSesion(`motivo.${x.clave}`, ""), [error, ponerError] = useState("");
  const v = vs.find((y) => y.id === cual), falta = !cual ? "Falta elegir qué se corrige" : v && !valor ? "Falta el valor correcto" : !motivo.trim() ? "Falta el motivo" : "";
  const guardar = () => { if (!v) return mantener(x, motivo.trim()); const y = valor === SIN_DATO ? { valor: null } : valorDecidido(v, valor); if (y.error) return ponerError(y.error); corregir(x, v, y.valor, motivo.trim()); };
  const opcion = (id, titulo, detalle) => <label key={id} className="opcion"><input type="radio" name={x.clave} checked={cual === id} onChange={() => { elegir(id); poner(""); ponerError(""); }} /><span><b>{titulo}</b><span>{detalle}</span></span></label>;
  return (
    <fieldset className="bloque repetido" data-pendiente tabIndex={-1}><legend className="oculto">{r.codigo}, respuestas que se contradicen</legend>
      <div className="bloque__titulo"><h3>{r.codigo}, {r.fuente.nombre}</h3><p>{x.regla.mensaje ? mensajeDe(e, x.regla) : `${reglaEnTexto(e, x.regla)}.`}</p></div>
      <div className="opciones opciones--fila">{vs.map((y) => opcion(y.id, `Corregir ${nombreVariable(y).toLowerCase()}`, `Dice ${mostrar(y, r.valores[y.id])}`))}{opcion(AMBAS, "Mantener las dos", "Son correctas aunque no cumplan la regla")}</div>
      <div className="repetido__pie">
        {v && (v.clase === "multiple" ? <Varias v={v} rotulo="Valor correcto" valor={valor} sinDato={SIN_DATO} error={error} alCambiar={(y) => { poner(y); ponerError(""); }} /> : <Campo rotulo="Valor correcto" error={error}>{(a) => v.opciones ? <select {...a} value={valor} onChange={(y) => { poner(y.target.value); ponerError(""); }}><option value="">Elegir</option>{v.opciones.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}<option value={SIN_DATO}>Sin dato</option></select> : <input type="text" {...a} inputMode="decimal" value={valor} onChange={(y) => { poner(y.target.value); ponerError(""); }} />}</Campo>)}
        <Campo rotulo="Motivo"><input type="text" value={motivo} onChange={(y) => escribir(y.target.value)} /></Campo>
        <div className="con-motivo"><Boton data-accion motivo={falta} onClick={guardar}>{v ? "Guardar corrección" : "Mantener las dos"}</Boton></div></div>
    </fieldset>
  );
}

function Repetido({ r, e, elegir }) {
  const [cual, poner] = useSesion(`repetido.${r.clave}`, ""), [motivo, escribir] = useSesion(`motivo.${r.clave}`, "");
  return (
    <fieldset className="bloque repetido" data-pendiente data-ayuda="repetido" tabIndex={-1}><legend className="oculto">{r.codigo}, repetido</legend>
      <div className="bloque__titulo"><h3>{r.codigo}</h3><p>{contar(r.registros.length, "registro", "registros")} en {nombreMedicion(r.medicion).toLowerCase()} con respuestas distintas</p></div>
      <div className="opciones opciones--fila">{r.registros.map((x) => <label key={x.id} className="opcion"><input type="radio" name={r.clave} checked={cual === x.id} onChange={() => poner(x.id)} /><span><b>{x.fuente.nombre}</b>{preguntasDe(e).filter((v) => v.clase !== "codigo" && x.fuente.columnas[v.id]).map((v) => <span key={v.id}>{nombreVariable(v)}: {mostrar(v, x.valores[v.id]) || (x.crudo[v.id] ? `"${x.crudo[v.id]}", por revisar` : "sin dato")}</span>)}</span></label>)}</div>
      <div className="repetido__pie"><Campo rotulo={`Motivo de la elección en ${r.codigo}`}><input type="text" value={motivo} onChange={(x) => escribir(x.target.value)} /></Campo>
        <div className="con-motivo"><Boton data-accion motivo={!cual ? "Falta elegir un registro" : !motivo.trim() ? "Falta el motivo" : ""} onClick={() => elegir(r, cual, motivo.trim())}>Usar este registro</Boton></div></div>
    </fieldset>
  );
}
