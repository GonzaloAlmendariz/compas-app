// Respuestas que dicen que no se sabe y cuentan como sin dato. Vale para las preguntas del registro y para las que se repiten.
import { conOpciones, diceNoSabe } from "../../../dominio/medicion/estandar.js";
import { Campo, CampoNumero } from "../../../ui/piezas.jsx";

/** @param usada si una condición usa esa opción */
export function SinDato({ v, usada, alMarcar }) {
  const l = conOpciones(v) ? v.opciones.filter((o) => o.sinDato || diceNoSabe(o.rotulo)) : [];
  return l.length > 0 && <fieldset className="casillas"><legend>Cuentan como sin dato</legend>{l.map((o) => { const usa = !o.sinDato && usada(o.valor); return <label key={o.valor} className="casilla"><input type="checkbox" checked={Boolean(o.sinDato)} disabled={usa} title={usa ? "La usa una condición" : undefined} onChange={(x) => alMarcar(o.valor, x.target.checked)} /><span>{o.rotulo}<small>{usa ? "La usa una condición" : o.sinDato ? "No suma ni resta. La cifra dice cuántos son" : "Ahora es una respuesta más y entra a la base"}</small></span></label>; })}</fieldset>;
}
export function CodigoNoSabe({ v, alCambiar }) {
  const n = v.noSabe ?? null;
  return <Campo rotulo="Código si no se sabe" error={n !== null && n >= v.minimo && n <= v.maximo ? `Debe quedar fuera de ${v.minimo} a ${v.maximo}` : ""} nota={n === null ? "Opcional, como 999" : "Se lee como sin dato"}><CampoNumero valor={v.noSabe} alCambiar={(x) => alCambiar(x ?? undefined)} /></Campo>;
}
