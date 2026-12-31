// Las opciones de una pregunta, editadas como lista.
import { useState } from "react";
import { conOpciones, nombreVariable } from "../../../dominio/medicion/estandar.js";
import { clave } from "../../../dominio/util.js";
import { contar } from "../../../textos/formatos.js";
import { Boton, Campo } from "../../../ui/piezas.jsx";
import { Ranura } from "./ranura.jsx";

/** Las opciones como texto, una por línea: para pegarlas de una hoja, ordenarlas o tomar las de otra pregunta. */
export function ListaDeOpciones({ e, v, alGuardar }) {
  const otras = [...new Map(e.variables.filter((x) => x !== v && conOpciones(x)).map((x) => [x.opciones.map((o) => o.rotulo).join(", "), x])).values()];
  return <Ranura rotulo="Opciones como lista" vacio="Editar como lista" clase="boton boton--enlace">{(cerrar) => <Lista v={v} otras={otras} alGuardar={(t) => { alGuardar(t); cerrar(); }} />}</Ranura>;
}
function Lista({ v, otras, alGuardar }) {
  const [texto, poner] = useState(v.opciones.map((o) => o.rotulo).join("\n")), lineas = texto.split("\n").map((t) => t.split("\t")[0].trim()).filter(Boolean), distintas = new Set(lineas.map(clave)).size;
  return <div className="lista-opciones"><Campo rotulo="Una opción por línea"><textarea rows={8} value={texto} onChange={(x) => poner(x.target.value)} /></Campo>
    {otras.length > 0 && <select aria-label="Copiar las opciones de otra pregunta" value="" onChange={(x) => poner(otras.find((y) => y.id === x.target.value).opciones.map((o) => o.rotulo).join("\n"))}><option value="">Copiar de otra pregunta</option>{otras.map((x) => <option key={x.id} value={x.id}>{nombreVariable(x)}</option>)}</select>}
    <div className="con-motivo"><Boton tipo="principal" motivo={distintas < 2 ? "Hacen falta dos opciones" : ""} onClick={() => alGuardar(lineas)}>Usar {contar(distintas, "opción", "opciones")}</Boton></div></div>;
}
