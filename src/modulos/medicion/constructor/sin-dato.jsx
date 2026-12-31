// Respuestas que dicen que no se sabe y cuentan como sin dato. Vale para las preguntas del registro y para las que se repiten.
import { codigosSinDato, conOpciones, diceNoSabe } from "../../../dominio/medicion/estandar.js";
import { Campo, CampoNumero } from "../../../ui/piezas.jsx";

/** @param usada si una condición usa esa opción */
export function SinDato({ v, usada, alMarcar }) {
  const l = conOpciones(v) ? v.opciones.filter((o) => o.sinDato || diceNoSabe(o.rotulo)) : [];
  return l.length > 0 && <fieldset className="casillas"><legend>Cuentan como sin dato</legend>{l.map((o) => { const usa = !o.sinDato && usada(o.valor); return <label key={o.valor} className="casilla"><input type="checkbox" checked={Boolean(o.sinDato)} disabled={usa} title={usa ? "La usa una condición" : undefined} onChange={(x) => alMarcar(o.valor, x.target.checked)} /><span>{o.rotulo}<small>{usa ? "La usa una condición" : o.sinDato ? "No suma ni resta. La cifra dice cuántos son" : "Ahora es una respuesta más y entra a la base"}</small></span></label>; })}</fieldset>;
}
export function CodigoNoSabe({ v, alCambiar }) {
  const uno = (k, rotulo, vacio, cambio) => { const n = v[k] ?? null, mal = n === null ? "" : n >= v.minimo && n <= v.maximo ? `Debe quedar fuera de ${v.minimo} a ${v.maximo}` : k === "noResponde" && n === v.noSabe ? "Es igual al otro código" : ""; return <Campo rotulo={rotulo} error={mal} nota={n === null ? vacio : "Se lee como sin dato"}><CampoNumero valor={v[k]} alCambiar={(x) => alCambiar(cambio(x ?? undefined))} /></Campo>; };
  return <>{uno("noSabe", "Código si no se sabe", "Opcional, como 999", (x) => (x === undefined && v.noResponde !== undefined ? { noSabe: v.noResponde, noResponde: undefined } : { noSabe: x }))}
    {codigosSinDato(v).length > 0 && uno("noResponde", "Código si no responde", "Opcional, como 998", (x) => ({ noResponde: x }))}</>;
}
