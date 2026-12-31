// Las opciones de una pregunta, editadas como lista.
import { leerLista, listaEnTexto, listaSegun } from "../../../dominio/medicion/listas.js";
import { useState } from "react";
import { guardarListas, leerListas } from "../../../datos/listas-guardadas.js";
import { LISTAS, conLista, listaPropia } from "../../../dominio/medicion/banco-de-listas.js";
import { conOpciones, nombreVariable } from "../../../dominio/medicion/estandar.js";
import { clave } from "../../../dominio/util.js";
import { contar } from "../../../textos/formatos.js";
import { Boton, Campo } from "../../../ui/piezas.jsx";
import { Ranura } from "./ranura.jsx";

/** Las opciones como texto, una por línea: para pegarlas de una hoja, ordenarlas o tomar las de otra pregunta. */
export function ListaDeOpciones({ e, v, alGuardar }) {
  const otras = [...new Map(e.variables.filter((x) => x !== v && conOpciones(x)).map((x) => [x.opciones.map((o) => o.rotulo).join(", "), x])).values()];
  return <Ranura rotulo="Opciones como lista" vacio="Editar como lista" clase="boton boton--enlace">{(cerrar) => <Lista e={e} v={v} otras={otras} alGuardar={(t) => { alGuardar(t); cerrar(); }} />}</Ranura>;
}
function Lista({ e, v, otras, alGuardar }) {
  const otra = listaSegun(e, v), [guardadas, ponerGuardadas] = useState(leerListas), [nombre, nombrar] = useState(null), [aviso, avisar] = useState(""), [tomada, tomar] = useState(false);
  const [texto, poner] = useState(listaEnTexto(e, v)), lineas = leerLista(texto, otra), distintas = new Set(lineas.map((l) => clave(l.rotulo))).size, fallas = [...new Set(lineas.map((l) => l.falla).filter(Boolean))];
  const usar = (id) => { const [de, k] = [id.slice(0, 2), id.slice(2)], r = de === "q:" ? otras.find((y) => y.id === k).opciones.map((o) => o.rotulo) : de === "g:" ? guardadas[Number(k)].rotulos : LISTAS.find((x) => x.id === k).rotulos; poner(r.join("\n")); tomar(true); avisar(""); };
  const propia = listaPropia(nombre ?? "", lineas.map((l) => l.rotulo)), cambiar = (l, t) => { ponerGuardadas(l); avisar(guardarListas(l) ? t : "No se pudo guardar en este equipo."); }, grupos = [...new Set(LISTAS.map((x) => x.grupo))];
  const igual = guardadas.find((x) => x.rotulos.map(clave).join("|") === [...new Set(lineas.map((l) => clave(l.rotulo)))].join("|"));
  return <div className="lista-opciones"><select aria-label="Usar una lista" value="" onChange={(x) => x.target.value && usar(x.target.value)}><option value="">Usar una lista</option>{otras.length > 0 && <optgroup label="De otra pregunta">{otras.map((x) => <option key={x.id} value={`q:${x.id}`}>{nombreVariable(x)}</option>)}</optgroup>}{guardadas.length > 0 && <optgroup label="Guardadas">{guardadas.map((x, k) => <option key={x.nombre} value={`g:${k}`}>{x.nombre}</option>)}</optgroup>}{grupos.map((g) => <optgroup key={g} label={g}>{LISTAS.filter((x) => x.grupo === g).map((x) => <option key={x.id} value={`b:${x.id}`}>{x.nombre}</option>)}</optgroup>)}</select>
    <Campo rotulo={otra ? `Una opción por línea y su respuesta de "${nombreVariable(otra)}"` : "Una opción por línea"} nota={otra ? "Separadas por punto y coma, o copiadas de dos columnas de una hoja" : ""} error={fallas.length ? `No está en "${nombreVariable(otra)}": ${fallas.slice(0, 3).join(", ")}${fallas.length > 3 ? ` y ${fallas.length - 3} más` : ""}` : ""}><textarea rows={nombre === null ? 8 : 5} value={texto} onChange={(x) => { poner(x.target.value); avisar(""); }} /></Campo>
    {nombre === null ? <p className="lista-opciones__guardar">{igual ? <><span>Guardada como "{igual.nombre}"</span><Boton tipo="enlace" onClick={() => cambiar(guardadas.filter((x) => x !== igual), `"${igual.nombre}" ya no está entre las guardadas. Las preguntas que la usan no cambian.`)}>Quitar de guardadas</Boton></> : distintas > 1 && <Boton tipo="enlace" onClick={() => { nombrar(tomada ? "" : nombreVariable(v)); avisar(""); }}>Guardar para otros estudios</Boton>}</p>
      : <div className="lista-opciones__nombre"><Campo rotulo="Nombre de la lista"><input type="text" autoFocus value={nombre} onChange={(x) => nombrar(x.target.value)} /></Campo><div className="botones"><Boton motivo={propia ? "" : distintas < 2 ? "Hacen falta dos opciones" : "Falta el nombre"} onClick={() => { cambiar(conLista(guardadas, propia), guardadas.some((x) => clave(x.nombre) === clave(propia.nombre)) ? `Se reemplazó "${propia.nombre}".` : "Lista guardada en este equipo."); nombrar(null); }}>Guardar lista</Boton><Boton tipo="enlace" onClick={() => nombrar(null)}>Cancelar</Boton></div></div>}
    {aviso && <p className="apagado" role="status">{aviso}</p>}
    <div className="con-motivo"><Boton tipo="principal" motivo={distintas < 2 ? "Hacen falta dos opciones" : ""} onClick={() => alGuardar(lineas)}>Usar {contar(distintas, "opción", "opciones")}</Boton></div></div>;
}
