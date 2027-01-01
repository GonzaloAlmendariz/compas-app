// Reglas de coherencia entre dos respuestas, como oraciones que se editan por partes.
import { Plus, Trash2 } from "lucide-react";
import { esFecha, conOpciones, nombreVariable, variableDe } from "../../../dominio/medicion/estandar.js";
import { saltoNuevo } from "../../../dominio/medicion/editar.js";
import { COMPARA_FECHAS, reglasDeFechas, COMPARA, enRegla, faltaEnRegla, mensajeDe, reglasDe, reglasDePorcentaje, vigentes } from "../../../dominio/medicion/reglas.js";
import { Boton, Campo } from "../../../ui/piezas.jsx";
import { Menu, Ranura, RanuraRespuesta } from "./ranura.jsx";

const TIPOS = [{ id: "comparar", nombre: "Entre dos números", detalle: "Uno no puede superar al otro, por ejemplo" }, { id: "implica", nombre: "Entre dos respuestas", detalle: "Si una es esta, la otra debe ser aquella" }];

export function Reglas({ e, dentro, acciones: a }) {
  const lista = reglasDe(e), propias = [...reglasDePorcentaje(e), ...reglasDeFechas(e)], rigen = new Set(vigentes(e)), preguntas = dentro.filter((v) => conOpciones(v) || (v.clase === "entero" && !esFecha(v))), numeros = dentro.filter((v) => v.clase === "entero"), fechas = numeros.filter(esFecha).length;
  const motivo = { comparar: Math.max(fechas, numeros.length - fechas) < 2 ? "Hacen falta dos preguntas numéricas, o dos fechas" : "", implica: preguntas.length < 2 ? "Hacen falta dos preguntas" : "" };
  return <section className="reglas" aria-label="Reglas de coherencia"><div className="linea"><h3>Reglas de coherencia</h3>
    <Ranura rotulo="Regla nueva" vacio={<><Plus size={16} aria-hidden /> Regla</>} clase="boton boton--borde boton--compacto">{(cerrar) => <Menu rotulo="Regla nueva" opciones={TIPOS.map((t) => ({ ...t, motivo: motivo[t.id] }))} alElegir={(t) => { cerrar(); a.nuevaRegla(t); }} />}</Ranura></div>
    <p className="apagado">El formulario no deja seguir si una no se cumple. Un registro de otra fuente que no la cumple queda por revisar.</p>
    {lista.length > 0 && <ul>{lista.map((r) => <Regla key={r.id} e={e} r={r} rige={rigen.has(r)} preguntas={r.tipo === "comparar" ? numeros : preguntas} acciones={a} />)}</ul>}
    {propias.length > 0 && <ul>{propias.map((r) => <li key={r.id} className="regla"><p>{mensajeDe(e, r)}<small className="apagado">{r.deFechas ? "La añade el cálculo que usa las dos" : "La añade el indicador que usa las dos"}</small></p></li>)}</ul>}
  </section>;
}

function Regla({ e, r, rige, preguntas, acciones: a }) {
  const falta = faltaEnRegla(e, r), usadas = enRegla(r), signos = usadas.some((id) => esFecha(variableDe(e, id))) ? COMPARA_FECHAS : COMPARA, poner = (c) => a.regla(r.id, c);
  const elegir = (rotulo, id, otra, alElegir) => <Ranura rotulo={rotulo} texto={id ? nombreVariable(variableDe(e, id)) : ""} vacio="elegir variable">{(cerrar) => <Menu e={e} rotulo={rotulo} valor={id} opciones={preguntas.map((v) => ({ id: v.id, nombre: nombreVariable(v), detalle: v.nombre ? v.pregunta : "", motivo: v.id === otra ? "Ya está en la regla" : r.tipo === "comparar" && variableDe(e, otra) && esFecha(v) !== esFecha(variableDe(e, otra)) ? "Una fecha se compara con otra fecha" : "" }))} alElegir={(x) => { cerrar(); if (x !== id) alElegir(x); }} />}</Ranura>;
  const parte = (en, rotulo, otra) => <>{elegir(rotulo, r[en]?.v, otra, (id) => poner({ [en]: saltoNuevo(variableDe(e, id)) }))}{r[en] && <> {en === "si" ? "es" : "debe ser"} <RanuraRespuesta e={e} c={r[en]} rotulo={`Respuesta de ${nombreVariable(variableDe(e, r[en].v))}`} alCambiar={(c) => poner({ [en]: c })} /></>}</>;
  return <li className="regla"><p className="frase">{r.tipo === "comparar"
    ? <>{elegir("Primer número", r.a, r.b, (id) => poner({ a: id }))} debe ser <Ranura rotulo="Comparación" texto={signos[r.op]}>{(cerrar) => <Menu rotulo="Comparación" valor={r.op} opciones={Object.entries(signos).map(([id, nombre]) => ({ id, nombre }))} alElegir={(op) => { cerrar(); poner({ op }); }} />}</Ranura> {elegir("Segundo número", r.b, r.a, (id) => poner({ b: id }))}</>
    : <>Si {parte("si", "Primera pregunta", usadas[1])}<span className="oculto">, </span>{parte("debe", "Segunda pregunta", usadas[0])}</>}</p>
    <Boton tipo="icono" title="Retirar la regla" aria-label="Retirar la regla" onClick={() => a.retirarRegla(r.id)}><Trash2 size={16} aria-hidden /></Boton>
    {falta ? <p className="falta">{falta}</p> : <>{!rige && <p className="falta">Todavía no rige: una de sus preguntas no entra al formulario</p>}
      <Campo rotulo="Mensaje"><input type="text" value={r.mensaje} placeholder={mensajeDe(e, { ...r, mensaje: "" })} onChange={(x) => poner({ mensaje: x.target.value })} /></Campo></>}
  </li>;
}
