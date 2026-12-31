// Respuesta de una pregunta de varias opciones. El valor son los nombres elegidos, separados por espacio. Una opción "sola" retira a las demás.
import { juntarVarias } from "../dominio/medicion/ordenar.js";

export function Varias({ v, ver = v.opciones, valor, alCambiar, rotulo, nombre, error, sinDato }) {
  const elegidas = valor && valor !== sinDato ? valor.split(" ") : [], sola = (x) => v.opciones.find((o) => o.valor === x)?.sola;
  const marcar = (o, si) => alCambiar(juntarVarias(v, !si ? elegidas.filter((x) => x !== o.valor) : o.sola ? [o.valor] : [...elegidas.filter((x) => !sola(x)), o.valor]));
  return <fieldset className="casillas varias" aria-label={nombre}>{rotulo && <legend>{rotulo}</legend>}
    {ver.map((o) => <label key={o.valor} className="casilla"><input type="checkbox" checked={elegidas.includes(o.valor)} onChange={(x) => marcar(o, x.target.checked)} /><span>{o.rotulo || "Sin texto"}</span></label>)}
    {sinDato && <label className="casilla"><input type="checkbox" checked={valor === sinDato} onChange={(x) => alCambiar(x.target.checked ? sinDato : "")} /><span>Sin dato</span></label>}
    {error && <p className="falta" role="alert">{error}</p>}</fieldset>;
}
