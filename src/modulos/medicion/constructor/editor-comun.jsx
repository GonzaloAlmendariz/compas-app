// Piezas que comparten el editor de una variable y el de un indicador.
import { useState } from "react";
import { bloqueada, errorDeNombre } from "../../../dominio/medicion/estandar.js";
import { Boton, Campo } from "../../../ui/piezas.jsx";

/** Un texto que sale de lo ya definido. Se ofrece y no se pone solo. */
export const Propuesto = ({ texto, usar }) => texto && <Boton tipo="enlace" className="propuesto" onClick={(x) => { x.currentTarget.previousElementSibling?.querySelector("textarea")?.focus(); usar(texto); }}>Usar "{texto}"</Boton>;

/** El nombre se guarda al salir del campo y solo si sirve: a medio escribir puede coincidir con otro. */
export function NombreEnBase({ e, x, rotulo, renombrar }) {
  const [id, poner] = useState(x.id), usado = bloqueada(e, x.id), error = id === x.id ? "" : errorDeNombre(e, x, id);
  return <Campo rotulo={rotulo} nota={usado ? "No cambia: hay datos o una definición fijada" : ""} error={error}>{(p) => <input type="text" {...p} className="codigo" value={id} readOnly={usado} onChange={(y) => poner(y.target.value.toLowerCase().replace(/\s/g, "_"))} onBlur={() => { if (id !== x.id && !error) renombrar(id); }} onKeyDown={(y) => { if (y.key === "Enter") y.currentTarget.blur(); }} />}</Campo>;
}

/** Lo que casi nunca se toca. Se abre solo si algo ya está puesto. */
export function MasAjustes({ abiertos, titulo = "Más ajustes", children }) { const [ver, poner] = useState(abiertos); return <details className="mas-ajustes" open={ver} onToggle={(x) => poner(x.currentTarget.open)}><summary>{titulo}</summary><div>{children}</div></details>; }
