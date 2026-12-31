import { Check } from "lucide-react";
import { useState } from "react";
import { nombreMedicion, nombreVariable } from "../../dominio/medicion/estandar.js";
import { mostrar, valorDecidido } from "../../dominio/medicion/ordenar.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Encabezado, Vacio } from "../../ui/piezas.jsx";

const FALTA = { vacio: "Sin respuesta", noReconocido: "No está en el estándar", fueraDeRango: "Fuera de rango" }, TANDA = 60;
const SIN_DATO = "sin-dato", FALTA_PERSONA = "Falta la persona que revisa";

export function Decisiones({ estudio: e, orden, rev }) {
  const [cuantas, ver] = useState(TANDA);
  const persona = e.revisor.trim(), firma = (motivo) => ({ autor: persona, fecha: hoyIso(), motivo });
  const conPropuesta = rev.pendientes.filter((l) => l.propuesta), total = rev.pendientes.length + rev.repetidos.length, hechas = rev.resueltas.length + rev.elegidos.length;
  const decidir = (l, valor, motivo) => cambiarEstudio((x) => ({ valores: { ...x.valores, [l.clave]: { valor, ...firma(motivo) } } }), `${l.crudo ? `"${l.crudo}"` : "En blanco"} queda como ${valor === null ? "sin dato" : `"${mostrar(l.variable, valor)}"`}`);
  const aceptar = () => cambiarEstudio((x) => ({ valores: { ...x.valores, ...Object.fromEntries(conPropuesta.map((l) => [l.clave, { valor: l.propuesta.valor, ...firma(l.propuesta.motivo) }])) } }), `${contar(conPropuesta.length, "propuesta aceptada", "propuestas aceptadas")}`);
  const elegir = (r, registro, motivo) => cambiarEstudio((x) => ({ repetidos: { ...x.repetidos, [r.clave]: { registro, ...firma(motivo) } } }), `Registro elegido para ${r.codigo}`);
  const retirar = (campo, clave) => cambiarEstudio((x) => { const c = { ...x[campo] }; delete c[clave]; return { [campo]: c }; }, "Decisión retirada");
  const porVariable = e.variables.map((v) => [v, rev.pendientes.filter((l) => l.variable.id === v.id)]).filter(([, l]) => l.length);
  let quedan = cuantas;

  return (
    <div className="vista vista--media">
      <Encabezado titulo="Revisión" detalle={total ? `${contar(total, "dato por revisar", "datos por revisar")}, ${contar(hechas, "resuelto", "resueltos")}` : ""} />
      {total > 0 && <section className="bloque barra-revision">
        <Campo rotulo="Persona que revisa"><input type="text" value={e.revisor} onChange={(x) => cambiarEstudio({ revisor: x.target.value })} /></Campo>
        {conPropuesta.length === 0 && !persona && <p className="motivo">Escribe quién revisa para guardar decisiones</p>}
        {conPropuesta.length > 0 && <div className="con-motivo"><Boton icono={Check} motivo={persona ? "" : `${FALTA_PERSONA} para guardar decisiones`} onClick={aceptar}>Aceptar {contar(conPropuesta.length, "propuesta", "propuestas")}</Boton></div>}
      </section>}
      {!total && <Vacio titulo={orden.registros.length ? "No queda ningún dato por revisar." : "Todavía no hay fuentes cargadas."} />}
      {rev.repetidos.length > 0 && <section className="grupo"><h2>Registros repetidos <span className="apagado">{rev.repetidos.length}</span></h2>
        {rev.repetidos.map((r) => <Repetido key={r.clave} r={r} e={e} persona={persona} elegir={elegir} />)}</section>}
      {porVariable.map(([v, l]) => { const parte = l.slice(0, Math.max(0, quedan)); quedan -= parte.length; return parte.length > 0 && <section key={v.id} className="grupo"><h2>{nombreVariable(v)} <span className="apagado">{l.length}</span></h2>
        <ul className="lista">{parte.map((x) => <Lectura key={x.clave} l={x} persona={persona} decidir={decidir} uno={e.indicador} />)}</ul></section>; })}
      {rev.pendientes.length > cuantas && <div className="botones"><Boton onClick={() => ver(cuantas + TANDA)}>Mostrar {Math.min(TANDA, rev.pendientes.length - cuantas)} más</Boton></div>}
      {hechas > 0 && <details className="grupo historial"><summary>Resueltos <span className="apagado">{hechas}</span></summary><ul className="lista">
        {rev.elegidos.map((r) => <li key={r.clave} className="lista__fila lista__fila--fija"><b>{r.codigo}, repetido<span>{nombreMedicion(r.medicion)}</span></b><Firma d={r.decision}>Se usa el registro de "{r.registros.find((x) => x.id === r.decision.registro).fuente.nombre}"</Firma><Boton tipo="enlace" onClick={() => retirar("repetidos", r.clave)} aria-label={`Retirar la decisión sobre ${r.codigo}`}>Retirar</Boton></li>)}
        {rev.resueltas.map((l) => <li key={l.clave} className="lista__fila lista__fila--fija"><b><s>{l.crudo || "En blanco"}</s> <em className="de-persona">{l.decision.valor === null ? "Sin dato" : mostrar(l.variable, l.decision.valor)}</em><span>{nombreVariable(l.variable)}, {l.fuente.nombre}</span></b><Firma d={l.decision}>{l.decision.motivo}</Firma><Boton tipo="enlace" onClick={() => retirar("valores", l.clave)} aria-label={`Retirar la decisión sobre ${l.crudo || "un espacio en blanco"} en ${nombreVariable(l.variable)}`}>Retirar</Boton></li>)}
      </ul></details>}
    </div>
  );
}
const Firma = ({ d, children }) => <span>{children}<small className="firma">{d.autor}, {fecha(d.fecha)}</small></span>;

function Lectura({ l, persona, decidir, uno }) {
  const v = l.variable, p = l.propuesta, opciones = v.clase === "opciones";
  const [valor, poner] = useState(p ? String(p.valor) : ""), [motivo, escribir] = useState(""), [error, ponerError] = useState("");
  const igual = p && valor === String(p.valor), nombre = l.crudo ? `"${l.crudo}"` : "espacio en blanco";
  const falta = !persona ? FALTA_PERSONA : !valor ? "Falta el valor" : !igual && !motivo.trim() ? "Falta el motivo" : "";
  const guardar = () => { if (valor === SIN_DATO) return decidir(l, null, motivo.trim()); const r = valorDecidido(v, valor); if (r.error) return ponerError(r.error); decidir(l, r.valor, igual ? p.motivo : motivo.trim()); };
  const donde = l.registros.length === 1 ? `${l.registros[0].codigo ?? `Fila ${l.registros[0].fila + 2}`}, ${l.fuente.nombre}` : `${contar(l.registros.length, uno.uno, uno.varios)}, ${l.fuente.nombre}`;
  return (
    <li className="lectura">
      <div className="lectura__dato"><b>{l.crudo || "En blanco"}</b><span>{FALTA[l.falta]}</span><span>{donde}</span></div>
      <Campo rotulo="En el estándar" error={error} nota={igual ? `Propuesta: ${p.motivo.charAt(0).toLowerCase()}${p.motivo.slice(1)}` : ""}>{(a) => opciones || v.clase === "entero" && valor === SIN_DATO ? <select {...a} value={valor} onChange={(x) => { poner(x.target.value); ponerError(""); }}><option value="">Elegir</option>{v.opciones?.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}<option value={SIN_DATO}>Sin dato</option></select> : <input type="text" {...a} value={valor} onChange={(x) => { poner(x.target.value); ponerError(""); }} />}</Campo>
      {!igual ? <Campo rotulo="Motivo"><input type="text" value={motivo} onChange={(x) => escribir(x.target.value)} onKeyDown={(x) => { if (x.key === "Enter" && !falta) guardar(); }} /></Campo> : <span className="lectura__espacio" />}
      <div className="lectura__accion con-motivo"><Boton {...(persona ? { motivo: falta } : { disabled: true, title: FALTA_PERSONA })} onClick={guardar} aria-label={`${igual ? "Aceptar" : "Guardar"} ${nombre}`}>{igual ? "Aceptar" : "Guardar"}</Boton></div>
    </li>
  );
}

function Repetido({ r, e, persona, elegir }) {
  const [cual, poner] = useState(""), [motivo, escribir] = useState("");
  return (
    <fieldset className="bloque repetido"><legend className="oculto">{r.codigo}, repetido</legend>
      <div className="bloque__titulo"><h3>{r.codigo}</h3><p>{contar(r.registros.length, "registro", "registros")} en {nombreMedicion(r.medicion).toLowerCase()} con respuestas distintas</p></div>
      <div className="opciones opciones--fila">{r.registros.map((x) => <label key={x.id} className="opcion"><input type="radio" name={r.clave} checked={cual === x.id} onChange={() => poner(x.id)} /><span><b>{x.fuente.nombre}</b>{e.variables.filter((v) => v.uso !== "identificacion").map((v) => <span key={v.id}>{nombreVariable(v)}: {mostrar(v, x.valores[v.id]) || (x.crudo[v.id] ? `"${x.crudo[v.id]}", por revisar` : "sin dato")}</span>)}</span></label>)}</div>
      <div className="repetido__pie"><Campo rotulo={`Motivo de la elección en ${r.codigo}`}><input type="text" value={motivo} onChange={(x) => escribir(x.target.value)} /></Campo>
        <div className="con-motivo"><Boton {...(!persona && { disabled: true, title: FALTA_PERSONA })} motivo={!persona ? "" : !cual ? "Falta elegir un registro" : !motivo.trim() ? "Falta el motivo" : ""} onClick={() => elegir(r, cual, motivo.trim())}>Usar este registro</Boton></div></div>
    </fieldset>
  );
}
