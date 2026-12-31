// Las opciones de una pregunta, editadas como lista.
import { leerLista, listaEnTexto, listaSegun } from "../../../dominio/medicion/listas.js";
import { useState } from "react";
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
  const otra = listaSegun(e, v);
  const [texto, poner] = useState(listaEnTexto(e, v)), lineas = leerLista(texto, otra), distintas = new Set(lineas.map((l) => clave(l.rotulo))).size, fallas = [...new Set(lineas.map((l) => l.falla).filter(Boolean))];
  return <div className="lista-opciones"><Campo rotulo={otra ? `Una opción por línea y su respuesta de "${nombreVariable(otra)}"` : "Una opción por línea"} nota={otra ? "Separadas por punto y coma, o copiadas de dos columnas de una hoja" : ""} error={fallas.length ? `No está en "${nombreVariable(otra)}": ${fallas.slice(0, 3).join(", ")}${fallas.length > 3 ? ` y ${fallas.length - 3} más` : ""}` : ""}><textarea rows={8} value={texto} onChange={(x) => poner(x.target.value)} /></Campo>
    {otras.length > 0 && <select aria-label="Copiar las opciones de otra pregunta" value="" onChange={(x) => x.target.value && poner(otras.find((y) => y.id === x.target.value).opciones.map((o) => o.rotulo).join("\n"))}><option value="">Copiar de otra pregunta</option>{otras.map((x) => <option key={x.id} value={x.id}>{nombreVariable(x)}</option>)}</select>}
    <div className="con-motivo"><Boton tipo="principal" motivo={distintas < 2 ? "Hacen falta dos opciones" : ""} onClick={() => alGuardar(lineas)}>Usar {contar(distintas, "opción", "opciones")}</Boton></div></div>;
}
