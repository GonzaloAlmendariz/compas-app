// Elección de varias preguntas para cambiarlas juntas: sección, respuesta, cruce o retiro.
import { Pin, Trash2 } from "lucide-react";
import { useState } from "react";
import { comoCruce, conRespuesta, conservar, elegibles, llevarVarias, retirarVarias } from "../../../dominio/medicion/en-lote.js";
import { comoCuenta } from "../../../dominio/medicion/no-sabe.js";
import { enLista, nombreSeccion, nombreVariable, usos } from "../../../dominio/medicion/estandar.js";
import { bloques } from "../../../dominio/medicion/xlsform.js";
import { avisar, cambiarEstudio } from "../../../estado/tienda.js";
import { contar } from "../../../textos/formatos.js";
import { Boton, Campo } from "../../../ui/piezas.jsx";
import { comoSeResponde, iconoDePregunta } from "./paleta.jsx";
import { Menu, Ranura } from "./ranura.jsx";

const preguntas = (n) => contar(n, "pregunta", "preguntas");
/** @param soloSueltas muestra solo las que nada usa, para decidir cuáles quedan */
export function EnLote({ e, cerrar, soloSueltas }) {
  const u = usos(e, false), [marcadas, marcar] = useState([]), todas = elegibles(e).filter((v) => !soloSueltas || !u.get(v.id).length), ids = marcadas.filter((id) => todas.some((v) => v.id === id)), de = todas.filter((v) => ids.includes(v.id)), usadas = de.filter((v) => u.get(v.id).length).length, sueltas = de.filter((v) => !u.get(v.id).length), fija = sueltas.some((v) => !v.conserva);
  const alternar = (l) => marcar(l.every((id) => ids.includes(id)) ? ids.filter((id) => !l.includes(id)) : [...new Set([...ids, ...l])]), falta = ids.length ? "" : "Falta elegir una pregunta", conOps = de.filter((v) => v.opciones).length, unas = de.filter((v) => v.clase === "opciones"), si = !unas.length || unas.some((v) => !v.cruce);
  const guardar = (r, texto) => (r.n ? cambiarEstudio(() => r.e, texto) : avisar("Ninguna pregunta cambió."));
  const llevar = (s) => { const r = llevarVarias(e, ids, s || null); if (!r.n && r.motivos.length) return avisar(`${r.motivos[0]}.`); guardar(r, `${preguntas(r.n)} ${r.n === 1 ? "cambió" : "cambiaron"} de sección${r.motivos.length ? `. Las demás no: ${r.motivos[0]}` : ""}`); };
  const retirar = () => { const r = retirarVarias(e, ids); guardar(r, `${preguntas(r.n)} ${r.n === 1 ? "retirada" : "retiradas"}${r.ademas.length ? `, con ${enLista(r.ademas.map((x) => `"${x}"`))}` : ""}`); marcar([]); };
  const casilla = (l, texto, clase) => <label className={clase}><input type="checkbox" checked={l.length > 0 && l.every((id) => ids.includes(id))} ref={(x) => { if (x) x.indeterminate = l.some((id) => ids.includes(id)) && !l.every((id) => ids.includes(id)); }} onChange={() => alternar(l)} />{texto}</label>;
  const fila = (v) => { const I = iconoDePregunta(v); return <li key={v.id}>{casilla([v.id], <><I size={16} aria-hidden /><span>{v.pregunta || nombreVariable(v)}<small>{[comoSeResponde(v), v.cruce && "Cruce", !u.get(v.id).length && (v.conserva ? "Sin indicador" : "Fuera del formulario")].filter(Boolean).join(". ")}</small></span></>, "casilla lote__fila")}</li>; };
  return <div className="lote" role="group" aria-label="Elección de preguntas">
    <div className="lote__barra"><div><b role="status">{ids.length ? `${preguntas(ids.length)} ${ids.length === 1 ? "elegida" : "elegidas"}` : "Ninguna elegida"}</b><Boton tipo="enlace" onClick={cerrar}>Terminar</Boton></div>
      <div className="botones">
        <Ranura rotulo="Sección" vacio="Mover a sección" clase="boton boton--borde boton--compacto" motivo={falta}>{(c) => <Menu e={e} rotulo="Sección de destino" opciones={[...(e.secciones ?? []).map((s) => ({ id: s.id, nombre: nombreSeccion(s) })), { id: "", nombre: "Sin sección" }]} alElegir={(s) => { c(); llevar(s); }} />}</Ranura>
        <Ranura rotulo="Respuesta" vacio="Añadir respuesta" clase="boton boton--borde boton--compacto" motivo={falta || (conOps ? "" : "Ninguna tiene opciones")}>{(c) => <Respuesta n={conOps} como={comoCuenta(e)} alAñadir={(t, sinDato) => { c(); const r = conRespuesta(e, ids, t, sinDato); guardar(r, `"${t}" añadida a ${preguntas(r.n)}`); }} />}</Ranura>
        <Boton tipo="borde" className="boton--compacto" disabled={!unas.length} title={unas.length ? undefined : falta || "Un cruce necesita preguntas de una opción"} onClick={() => { const r = comoCruce(e, ids, si); guardar(r, `${preguntas(r.n)} ${si ? "como cruce" : "sin cruce"}`); }}>{si ? "Usar como cruce" : "Quitar cruce"}</Boton>
        <Boton tipo="borde" className="boton--compacto" icono={Pin} disabled={!sueltas.length} title={sueltas.length ? "Siguen en el estudio" : falta || "Las elegidas ya se usan"} onClick={() => { const r = conservar(e, sueltas.map((v) => v.id), fija); guardar(r, `${preguntas(r.n)} ${fija ? "en el formulario" : "fuera del formulario"}`); }}>{fija || !sueltas.length ? "Incluir en el formulario" : "Excluir del formulario"}</Boton>
        <Boton tipo="borde" className="boton--compacto" icono={Trash2} disabled={!ids.length} title={falta || undefined} onClick={retirar}>Retirar</Boton></div>
      {usadas > 0 && <p>{usadas === 1 ? "1 se usa" : `${usadas} se usan`} en un indicador, un cruce o una condición.</p>}</div>
    {todas.length > 0 && casilla(todas.map((v) => v.id), <span>{soloSueltas ? "Todas las que no tienen indicador" : "Todas"}</span>, "casilla lote__todas")}
    {!todas.length && <p className="apagado">Todas las preguntas tienen un indicador o un cruce.</p>}
    <ul>{bloques(e, todas).map((b) => (b.seccion ? <li key={b.seccion.id}>{casilla(b.variables.map((v) => v.id), <b>{nombreSeccion(b.seccion)}</b>, "casilla lote__seccion")}<ul>{b.variables.map(fila)}</ul></li> : b.variables.map(fila)))}</ul></div>;
}
function Respuesta({ n, como, alAñadir }) {
  const [texto, poner] = useState("No sabe"), [sinDato, marcar] = useState(como === "sinDato"), falta = texto.trim() ? "" : "Falta el texto";
  return <form className="nueva" onSubmit={(x) => { x.preventDefault(); if (!falta) alAñadir(texto.trim(), sinDato); }}><Campo rotulo={`Respuesta para ${preguntas(n)} con opciones`}><input type="text" value={texto} onChange={(x) => poner(x.target.value)} /></Campo>
    <label className="casilla"><input type="checkbox" checked={sinDato} onChange={(x) => marcar(x.target.checked)} /><span>Contar como sin dato</span></label><Boton type="submit" motivo={falta}>Añadir respuesta</Boton></form>;
}
