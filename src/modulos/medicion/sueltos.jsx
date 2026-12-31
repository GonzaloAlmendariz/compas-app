import { useId, useState } from "react";
import { corregirLiga, seCorrigeEnLaBase, uniones } from "../../dominio/medicion/bases.js";
import { nombreVariable, variableDe } from "../../dominio/medicion/estandar.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { useSesion } from "../../estado/sesion.js";
import { clave, limpio } from "../../dominio/util.js";
import { contar } from "../../textos/formatos.js";
import { Boton, Campo } from "../../ui/piezas.jsx";

/** Códigos de los registros que la base relacionada no tiene: se corrigen o se deja constancia de que no están. */
export function Sueltos({ l, e, orden, firma, conPersona, seguir }) {
  if (!l.length) return null;
  const codigos = new Map(uniones(e, orden).map((u) => [u.base.id, u.codigos])), grupos = [...new Set(l.map((x) => x.base.id))].map((id) => l.filter((x) => x.base.id === id));
  return grupos.map((g) => <section key={g[0].base.id} className="grupo" aria-label={`Sin encontrar en ${g[0].base.nombre}`}><h2>Sin encontrar en {g[0].base.nombre} <span className="apagado">{g.length}</span></h2>
    <ul className="lista">{g.map((x) => <Suelto key={x.clave} x={x} e={e} codigos={codigos.get(x.base.id)} firma={firma} conPersona={conPersona} seguir={seguir} />)}</ul></section>);
}
function Suelto({ x, e, codigos, firma, conPersona, seguir }) {
  const lista = useId(), p = x.propuesta, [codigo, poner] = useSesion(`suelto.${x.clave}`, p?.codigo ?? ""), [motivo, escribir] = useSesion(`motivo.suelto.${x.clave}`, ""), [sin, dejar] = useSesion(`suelto.sin.${x.clave}`, false), [error, ponerError] = useState("");
  const igual = !sin && p && codigo === p.codigo, fuentes = [...new Set(x.registros.map((r) => r.fuente.nombre))].join(", "), enBase = seCorrigeEnLaBase(e, x.base), falta = !sin && !limpio(codigo) ? enBase ? "Falta el nombre" : "Falta el código" : !igual && !motivo.trim() ? "Falta el motivo" : "";
  const guardar = conPersona(() => {
    if (sin) { seguir(); return cambiarEstudio((y) => ({ sueltos: { ...y.sueltos, [x.clave]: firma(motivo.trim()) } }), `"${x.codigo}" queda sin ${x.base.uno} en la base`); }
    const cual = codigos.find((c) => clave(c) === clave(codigo)); if (!cual) return ponerError(`No está en ${x.base.nombre}`);
    seguir(); cambiarEstudio((y) => corregirLiga(y, x, cual, firma(igual ? p.motivo : motivo.trim())), enBase ? `"${cual}" pasa a "${x.codigo}" en ${x.base.nombre}` : `"${x.codigo}" pasa a "${cual}" en ${contar(x.registros.length, e.uno, e.varios)}`);
  });
  return (
    <li className="lectura" data-pendiente tabIndex={-1}>
      <div className="lectura__dato"><b>{x.codigo}</b><span>{contar(x.registros.length, e.uno, e.varios)}, {fuentes}</span></div>
      <div className="suelto"><Campo rotulo={enBase ? `Cómo está escrito en ${x.base.nombre}` : `${nombreVariable(variableDe(e, x.base.liga))} correcto`} error={error} nota={igual ? `Propuesta: ${p.motivo.charAt(0).toLowerCase()}${p.motivo.slice(1)}` : ""}>{(a) => <input type="text" {...a} list={lista} autoComplete="off" disabled={sin} title={sin ? "No está en la base" : undefined} value={sin ? "" : codigo} onChange={(y) => { poner(y.target.value); ponerError(""); }} />}</Campo><datalist id={lista}>{codigos.slice(0, 500).map((c) => <option key={c} value={c} />)}</datalist>
        <label className="casilla"><input type="checkbox" checked={sin} onChange={(y) => { dejar(y.target.checked); ponerError(""); }} />No está en la base</label></div>
      {igual ? <span className="lectura__espacio" /> : <Campo rotulo="Motivo"><input type="text" value={motivo} onChange={(y) => escribir(y.target.value)} onKeyDown={(y) => { if (y.key === "Enter" && !falta) guardar(); }} /></Campo>}
      <div className="lectura__accion con-motivo"><Boton data-accion motivo={falta} onClick={guardar} aria-label={`${igual ? "Aceptar" : "Guardar"} ${x.codigo}`}>{igual ? "Aceptar" : "Guardar"}</Boton></div>
    </li>
  );
}
