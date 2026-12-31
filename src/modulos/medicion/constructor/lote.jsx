// Elección de varias preguntas para cambiarlas juntas: sección, respuesta, cruce o retiro.
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { comoCruce, conRespuesta, elegibles, llevarVarias, retirarVarias } from "../../../dominio/medicion/en-lote.js";
import { enLista, nombreSeccion, nombreVariable, reglaDe, usos } from "../../../dominio/medicion/estandar.js";
import { bloques } from "../../../dominio/medicion/xlsform.js";
import { avisar, cambiarEstudio } from "../../../estado/tienda.js";
import { contar } from "../../../textos/formatos.js";
import { Boton, Campo } from "../../../ui/piezas.jsx";
import { iconoDe } from "./mapa.jsx";
import { Menu, Ranura } from "./ranura.jsx";

const preguntas = (n) => contar(n, "pregunta", "preguntas");
export function EnLote({ e, cerrar }) {
  const [marcadas, marcar] = useState([]), todas = elegibles(e), ids = marcadas.filter((id) => todas.some((v) => v.id === id)), de = todas.filter((v) => ids.includes(v.id)), u = usos(e), usadas = de.filter((v) => u.get(v.id).length).length;
  const alternar = (l) => marcar(l.every((id) => ids.includes(id)) ? ids.filter((id) => !l.includes(id)) : [...new Set([...ids, ...l])]), falta = ids.length ? "" : "Falta elegir una pregunta", conOps = de.filter((v) => v.opciones).length, unas = de.filter((v) => v.clase === "opciones"), si = !unas.length || unas.some((v) => !v.cruce);
  const guardar = (r, texto) => (r.n ? cambiarEstudio(() => r.e, texto) : avisar("Ninguna pregunta cambió."));
  const llevar = (s) => { const r = llevarVarias(e, ids, s || null); if (!r.n && r.motivos.length) return avisar(`${r.motivos[0]}.`); guardar(r, `${preguntas(r.n)} ${r.n === 1 ? "cambió" : "cambiaron"} de sección${r.motivos.length ? `. Las demás no: ${r.motivos[0]}` : ""}`); };
  const retirar = () => { const r = retirarVarias(e, ids); guardar(r, `${preguntas(r.n)} ${r.n === 1 ? "retirada" : "retiradas"}${r.ademas.length ? `, con ${enLista(r.ademas.map((x) => `"${x}"`))}` : ""}`); marcar([]); };
  const casilla = (l, texto, clase) => <label className={clase}><input type="checkbox" checked={l.length > 0 && l.every((id) => ids.includes(id))} ref={(x) => { if (x) x.indeterminate = l.some((id) => ids.includes(id)) && !l.every((id) => ids.includes(id)); }} onChange={() => alternar(l)} />{texto}</label>;
  const fila = (v) => { const I = iconoDe(v); return <li key={v.id}>{casilla([v.id], <><I size={16} aria-hidden /><span>{v.pregunta || nombreVariable(v)}<small>{[reglaDe(v), v.cruce && "Cruce", !u.get(v.id).length && "Sin uso"].filter(Boolean).join(". ")}</small></span></>, "casilla lote__fila")}</li>; };
  return <div className="lote" role="group" aria-label="Elección de preguntas">
    <div className="lote__barra"><div><b role="status">{ids.length ? `${preguntas(ids.length)} ${ids.length === 1 ? "elegida" : "elegidas"}` : "Ninguna elegida"}</b><Boton tipo="enlace" onClick={cerrar}>Terminar</Boton></div>
      <div className="botones">
        <Ranura rotulo="Sección" vacio="Mover a sección" clase="boton boton--borde boton--compacto" motivo={falta}>{(c) => <Menu e={e} rotulo="Sección de destino" opciones={[...(e.secciones ?? []).map((s) => ({ id: s.id, nombre: nombreSeccion(s) })), { id: "", nombre: "Sin sección" }]} alElegir={(s) => { c(); llevar(s); }} />}</Ranura>
        <Ranura rotulo="Respuesta" vacio="Añadir respuesta" clase="boton boton--borde boton--compacto" motivo={falta || (conOps ? "" : "Ninguna tiene opciones")}>{(c) => <Respuesta n={conOps} alAñadir={(t, sinDato) => { c(); const r = conRespuesta(e, ids, t, sinDato); guardar(r, `"${t}" añadida a ${preguntas(r.n)}`); }} />}</Ranura>
        <Boton tipo="borde" className="boton--compacto" disabled={!unas.length} title={unas.length ? undefined : falta || "Un cruce necesita preguntas de una opción"} onClick={() => { const r = comoCruce(e, ids, si); guardar(r, `${preguntas(r.n)} ${si ? "como cruce" : "sin cruce"}`); }}>{si ? "Usar como cruce" : "Quitar cruce"}</Boton>
        <Boton tipo="borde" className="boton--compacto" icono={Trash2} disabled={!ids.length} title={falta || undefined} onClick={retirar}>Retirar</Boton></div>
      {usadas > 0 && <p>{usadas === 1 ? "1 se usa" : `${usadas} se usan`} en un indicador, un cruce o una condición.</p>}</div>
    {casilla(todas.map((v) => v.id), <span>Todas</span>, "casilla lote__todas")}
    <ul>{bloques(e, todas).map((b) => (b.seccion ? <li key={b.seccion.id}>{casilla(b.variables.map((v) => v.id), <b>{nombreSeccion(b.seccion)}</b>, "casilla lote__seccion")}<ul>{b.variables.map(fila)}</ul></li> : b.variables.map(fila)))}</ul></div>;
}
function Respuesta({ n, alAñadir }) {
  const [texto, poner] = useState("No sabe"), [sinDato, marcar] = useState(false), falta = texto.trim() ? "" : "Falta el texto";
  return <form className="nueva" onSubmit={(x) => { x.preventDefault(); if (!falta) alAñadir(texto.trim(), sinDato); }}><Campo rotulo={`Respuesta para ${preguntas(n)} con opciones`}><input type="text" value={texto} onChange={(x) => poner(x.target.value)} /></Campo>
    <label className="casilla"><input type="checkbox" checked={sinDato} onChange={(x) => marcar(x.target.checked)} /><span>Contar como sin dato</span></label><Boton type="submit" motivo={falta}>Añadir respuesta</Boton></form>;
}
