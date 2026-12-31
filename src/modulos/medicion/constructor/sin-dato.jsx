// Respuestas que dicen que no se sabe y cuentan como sin dato. Vale para las preguntas del registro y para las que se repiten.
import { useState } from "react";
import { cifraEnTexto, codigosSinDato, conIndicador, conOpciones, diceNoSabe, enLista, faltaEn, impiden, nombreIndicador, nombreVariable } from "../../../dominio/medicion/estandar.js";
import { calcular, medicionesConDatos } from "../../../dominio/medicion/indicador.js";
import { COMO, cifrasQueCambian, comoCuenta, contarNoSabe, opcionesNoSabe } from "../../../dominio/medicion/no-sabe.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { ordenar } from "../../../dominio/medicion/ordenar.js";
import { contar } from "../../../textos/formatos.js";
import { Boton, Campo, CampoNumero } from "../../../ui/piezas.jsx";

/** @param usada si una condición usa esa opción */
export function SinDato({ v, usada, alMarcar }) {
  const l = conOpciones(v) ? v.opciones.filter((o) => o.sinDato || diceNoSabe(o.rotulo)) : [];
  return l.length > 0 && <fieldset className="casillas"><legend>Cuentan como sin dato</legend>{l.map((o) => { const usa = !o.sinDato && usada(o.valor); return <label key={o.valor} className="casilla"><input type="checkbox" checked={Boolean(o.sinDato)} disabled={usa} title={usa ? "La usa una condición o una regla" : undefined} onChange={(x) => alMarcar(o.valor, x.target.checked)} /><span>{o.rotulo}<small>{usa ? "La usa una condición o una regla" : o.sinDato ? "No suma ni resta. La cifra dice cuántos son" : "Ahora es una respuesta más y entra a la base"}</small></span></label>; })}</fieldset>;
}
export function CodigoNoSabe({ v, alCambiar }) {
  const uno = (k, rotulo, vacio, cambio) => { const n = v[k] ?? null, mal = n === null ? "" : n >= v.minimo && n <= v.maximo ? `Debe quedar fuera de ${v.minimo} a ${v.maximo}` : k === "noResponde" && n === v.noSabe ? "Es igual al otro código" : ""; return <Campo rotulo={rotulo} error={mal} nota={n === null ? vacio : "Se lee como sin dato"}><CampoNumero valor={v[k]} alCambiar={(x) => alCambiar(cambio(x ?? undefined))} /></Campo>; };
  return <>{uno("noSabe", "Código si no se sabe", "Opcional, como 999", (x) => (x === undefined && v.noResponde !== undefined ? { noSabe: v.noResponde, noResponde: undefined } : { noSabe: x }))}
    {codigosSinDato(v).length > 0 && uno("noResponde", "Código si no responde", "Opcional, como 998", (x) => ({ noResponde: x }))}</>;
}

/** Cifra de cada indicador en cada medición con datos. */
function cifrasDe(e) {
  if (!e.fuentes.length || impiden(e).length) return {}; const orden = ordenar(e);
  return Object.fromEntries(medicionesConDatos(e).flatMap((m) => e.indicadores.filter((i) => !faltaEn(e, i)).map((i) => [`${i.id}|${m.id}`, { nombre: nombreIndicador(i), medicion: m.nombre, texto: cifraEnTexto(i, calcular(conIndicador(e, i.id), orden, m.id).cifra) }])));
}
const EFECTO = { respuesta: "Entra en el total de registros con respuesta", sinDato: "No suma ni resta. La cifra dice cuántos son" };
/** Cómo cuenta "No sabe" en todo el estudio. Antes de cambiarlo se ve en qué preguntas y cifras se nota. */
export function NoSabeDelEstudio({ e }) {
  const [elegido, elegir] = useState(null), como = comoCuenta(e), otro = elegido && elegido !== como ? contarNoSabe(e, elegido) : null, cifras = otro?.cambian.length ? cifrasQueCambian(e, otro.e, cifrasDe) : [];
  const l = opcionesNoSabe(e), distintas = [...new Set(l.filter((x) => x.sinDato !== (como === "sinDato") && !x.pedida).map((x) => nombreVariable(x.v)))];
  const aplicar = (r, texto) => { cambiarEstudio(() => ({ variables: r.e.variables, ...(r.e.repeticiones && { repeticiones: r.e.repeticiones }), noSabe: r.e.noSabe }), texto); elegir(null); };
  const poner = (k) => { if (k === como) return elegir(null); const r = contarNoSabe(e, k); if (r.cambian.length || r.pedidas.length) elegir(k); else aplicar(r, `"No sabe" ${k === "sinDato" ? "cuenta como sin dato" : "cuenta como respuesta"}`); };
  return <fieldset className="casillas no-sabe"><legend>Respuesta "No sabe"</legend>
    {["respuesta", "sinDato"].map((k) => <label key={k} className="casilla"><input type="radio" name="no-sabe" checked={(elegido ?? como) === k} onChange={() => poner(k)} /><span>{COMO[k]}<small>{EFECTO[k]}</small></span></label>)}
    {otro && <div className="no-sabe__cambio" role="status">
      <p>{otro.cambian.length ? <>Cambia en {contar(otro.cambian.length, "pregunta", "preguntas")}: {enLista(otro.cambian.slice(0, 5).map((n) => `"${n}"`))}{otro.cambian.length > 5 && ` y ${otro.cambian.length - 5} más`}.</> : "No cambia ninguna pregunta de las que ya están."}</p>
      {otro.pedidas.length > 0 && <p>En {enLista(otro.pedidas.map((n) => `"${n}"`))} una condición o una regla la usa y sigue como respuesta.</p>}
      {otro.cambian.length > 0 && medicionesConDatos(e).length > 0 && (cifras.length ? <ul>{cifras.map((c) => <li key={`${c.nombre} ${c.medicion}`}>{c.nombre}<small>{c.medicion}: de {c.texto} a {c.despues}</small></li>)}</ul> : <p>Ninguna cifra cambia.</p>)}
      <div className="botones"><Boton tipo="principal" onClick={() => aplicar(otro, `"No sabe" ${elegido === "sinDato" ? "cuenta como sin dato" : "cuenta como respuesta"}`)}>Aplicar</Boton><Boton onClick={() => elegir(null)}>Cancelar</Boton></div></div>}
    {!otro && distintas.length > 0 && <p className="apagado">{enLista(distintas.slice(0, 5).map((n) => `"${n}"`))}{distintas.length > 5 && ` y ${distintas.length - 5} más`} {distintas.length === 1 ? "la cuenta" : "la cuentan"} de la otra forma. <Boton tipo="enlace" onClick={() => { const r = contarNoSabe(e, como, true); aplicar(r, `${contar(r.cambian.length, "pregunta igualada", "preguntas igualadas")} al estudio`); }}>Igualar al estudio</Boton></p>}
  </fieldset>;
}
