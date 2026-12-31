// Variables de varios indicadores a la vez, para los que llegan de una matriz solo con su nombre.
import { Link2 } from "lucide-react";
import { useState } from "react";
import { porCondiciones, nombreVariable } from "../../../dominio/medicion/estandar.js";
import { caben, conUniones, respuestasDe, sinVariables, sugeridas, unionesDe } from "../../../dominio/medicion/sugeridas.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { contar } from "../../../textos/formatos.js";
import { Boton, Dialogo } from "../../../ui/piezas.jsx";

/** Aparece bajo los indicadores cuando dos o más no tienen ninguna variable. */
export function IndicadoresSinVariables({ e }) {
  const [abierto, abrir] = useState(false), n = sinVariables(e).length;
  if (n < 2 && !abierto) return null;
  return <div className="sin-uso"><p>{contar(n, "indicador", "indicadores")} sin variables.</p><Boton icono={Link2} onClick={() => abrir(true)}>Elegir sus variables</Boton>{abierto && <Unir e={e} cerrar={() => abrir(false)} />}</div>;
}

function Unir({ e, cerrar }) {
  const [uniones, poner] = useState(() => unionesDe(e)), cambiar = (id, c) => poner(uniones.map((u) => (u.i === id ? { ...u, ...c } : u))), van = uniones.filter((u) => u.v), nombre = (id) => nombreVariable(e.variables.find((v) => v.id === id));
  const guardar = () => { cambiarEstudio((x) => conUniones(x, uniones), van.length === 1 ? "1 indicador unido" : `${van.length} indicadores unidos`); cerrar(); };
  return <Dialogo titulo="Variables de los indicadores" alCerrar={cerrar} acciones={<><Boton onClick={cerrar}>Cancelar</Boton><Boton tipo="principal" motivo={van.length ? "" : "Falta elegir una variable"} onClick={guardar}>{van.length ? `Unir ${contar(van.length, "indicador", "indicadores")}` : "Unir"}</Boton></>}>
    <p>Se propone la variable que comparte palabras con el nombre del indicador.</p>
    <ul className="uniones" tabIndex={0} aria-label="Indicadores sin variables">{uniones.map((u) => { const i = e.indicadores.find((x) => x.id === u.i), v = e.variables.find((x) => x.id === u.v), todas = caben(e, i), cerca = sugeridas(e, i, todas);
      return <li key={u.i}><b>{i.nombre}</b>
        <select aria-label={`Variable de ${i.nombre}`} value={u.v} onChange={(x) => cambiar(u.i, { v: x.target.value, vals: respuestasDe(e.variables.find((y) => y.id === x.target.value)) })}><option value="">Sin unir</option>
          {cerca.length > 0 && <optgroup label="Parecidas">{cerca.map((id) => <option key={id} value={id}>{nombre(id)}</option>)}</optgroup>}
          <optgroup label={cerca.length ? "Las demás" : "Variables"}>{todas.filter((y) => !cerca.includes(y.id)).map((y) => <option key={y.id} value={y.id}>{nombreVariable(y)}</option>)}</optgroup></select>
        {v && (u.vals ? <fieldset><legend>Respuestas que cuentan</legend>{v.opciones.filter((o) => !o.sinDato).map((o) => <label key={o.valor} className="casilla"><input type="checkbox" checked={u.vals.includes(o.valor)} onChange={(y) => cambiar(u.i, { vals: v.opciones.map((z) => z.valor).filter((z) => (z === o.valor ? y.target.checked : u.vals.includes(z))) })} /><span>{o.rotulo || "Sin texto"}</span></label>)}</fieldset>
          : porCondiciones(i) ? <small>El límite se escribe después en la frase.</small> : i.tipo === "razon" ? <small>Es la cantidad de arriba. El divisor se elige después en la frase.</small> : null)}</li>; })}</ul></Dialogo>;
}
