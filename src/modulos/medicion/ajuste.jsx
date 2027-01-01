import { useState } from "react";
import { AJUSTES, ajustado, ajustesDe, faltaEnAjuste, reunirPartes } from "../../dominio/medicion/ajustes.js";
import { conMiles } from "../../dominio/medicion/estandar.js";
import { limpio } from "../../dominio/util.js";
import { Boton, Campo, CampoNumero, Dialogo } from "../../ui/piezas.jsx";

const NUEVO = { factor: (u) => ({ op: "factor", por: null, de: "", a: u ?? "" }), suma: () => ({ op: "suma", con: [] }), junta: () => ({ op: "junta", con: [] }), prefijo: () => ({ op: "prefijo", texto: "" }) };
const sinMarca = (a) => { if (!a) return a; const { propuesto: _, ...x } = a; return x; };
/** Cómo se lleva una columna a la pregunta del estudio, con sus primeros datos antes y después. filas: las de la hoja, sin encabezados. j: la columna principal. */
export function VentanaAjuste({ v, nombre, cab, j, filas, ajuste, guardar, cerrar }) {
  const [a, poner] = useState(sinMarca(ajuste) ?? null), falta = faltaEnAjuste(a), con = (a?.con ?? []).map((t) => cab.indexOf(t)), nombres = cab.map(limpio);
  const muestra = filas.filter((f) => limpio(f[j])).slice(0, 4).map((f) => { const crudo = a?.con ? reunirPartes(a.op, [f[j], ...con.map((k) => f[k])]) : f[j], x = falta ? null : ajustado(a, v, crudo); return [limpio(crudo), falta ? "" : x === undefined ? "Por revisar" : conMiles(limpio(x))]; });
  return (
    <Dialogo titulo={`Ajuste de ${nombre}`} clase="dialogo--ajuste" alCerrar={cerrar} acciones={<><Boton onClick={cerrar}>Cancelar</Boton><Boton tipo="principal" motivo={falta} onClick={() => guardar(a)}>Guardar ajuste</Boton></>}>
      <p>La columna "{nombres[j]}" se guarda como llegó. El ajuste se aplica al leerla.</p>
      <Campo rotulo="Ajuste"><select value={a?.op ?? ""} onChange={(x) => poner(x.target.value ? (sinMarca(ajuste)?.op === x.target.value ? sinMarca(ajuste) : NUEVO[x.target.value](v.unidad)) : null)}><option value="">Ninguno</option>{ajustesDe(v).map((o) => <option key={o} value={o}>{AJUSTES[o]}</option>)}</select></Campo>
      {a?.op === "factor" && <div className="ajuste__factor">
        <Campo rotulo="Multiplicar por"><CampoNumero valor={a.por} alCambiar={(por) => poner((x) => ({ ...x, por }))} /></Campo>
        <Campo rotulo="Unidad del archivo"><input type="text" value={a.de ?? ""} placeholder="sacos" onChange={(x) => poner({ ...a, de: x.target.value })} /></Campo>
        <Campo rotulo="Unidad del estudio"><input type="text" value={a.a ?? ""} placeholder="kg" onChange={(x) => poner({ ...a, a: x.target.value })} /></Campo></div>}
      {a?.op === "prefijo" && <Campo rotulo="Texto delante del código" nota="Para oficinas que numeran cada una desde 1"><input type="text" value={a.texto} placeholder="NORTE" onChange={(x) => poner({ ...a, texto: x.target.value })} /></Campo>}
      {a?.con && <fieldset className="casillas casillas--columnas"><legend>{a.op === "suma" ? "Columnas que se suman a esta" : "Columnas que completan el código"}</legend>{nombres.map((t, k) => k !== j && t && <label key={k} className="casilla"><input type="checkbox" checked={a.con.includes(t)} onChange={(x) => poner({ ...a, con: x.target.checked ? nombres.filter((y, i) => i !== j && (y === t || a.con.includes(y))) : a.con.filter((y) => y !== t) })} />{t}</label>)}</fieldset>}
      {a && <table className="tabla tabla--ajuste"><thead><tr><th scope="col">Llega</th><th scope="col">Se lee</th></tr></thead><tbody>{muestra.map(([x, y], k) => <tr key={k}><td>{x}</td><td>{y || <span className="apagado">Falta completar el ajuste</span>}</td></tr>)}</tbody></table>}
    </Dialogo>
  );
}
