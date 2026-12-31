// Plan de mejora de una persona: criterios por cumplir, acción, responsable y plazo. En la evaluación siguiente se ve qué pasó con cada mejora.
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { conMejoras, ESTADO_MEJORA, faltaEnMejora, mejorables, personaDe } from "../dominio/mejoras.js";
import { resultadosPosibles } from "../dominio/resumen.js";
import { limpio } from "../dominio/util.js";
import { cambiar } from "../estado/tienda.js";
import { decimal, fecha } from "../textos/formatos.js";
import { Boton, Campo, Resultado } from "../ui/piezas.jsx";
import { puntajeEnTexto, usePeriodo } from "./periodo.jsx";

const TONO = { cumplida: "bien", avance: "medio", igual: "bajo", vencida: "bajo", sinDato: "incompleto", plazo: "incompleto", sinPlazo: "incompleto" };
export const estadoDeMejora = (m) => ({ tono: TONO[m.estado], nombre: ESTADO_MEJORA[m.estado] });
const suma = (x) => (x.critico ? "crítico incumplido" : `suma ${decimal(x.suma)}`);

function Lista({ plan, editar, quitar }) {
  return <ul className="lista mejoras">{plan.map((m) => <li key={m.id}><div><p><b>{m.accion}</b></p><p className="cuenta__respuesta">{m.texto} {m.respuesta}{editar && (m.suma > 0 || m.critico) ? `, ${suma(m)}` : ""}</p>
    <p className="cuenta__respuesta">{[m.responsable && `Responsable: ${m.responsable}`, m.plazo && `Plazo: ${fecha(m.plazo)}`].filter(Boolean).join(". ") || "Sin responsable ni plazo"}</p></div>
    <div className="mejoras__lado"><Resultado r={estadoDeMejora(m)} />{editar && <span><Boton tipo="icono" icono={Pencil} aria-label={`Editar la mejora: ${m.accion}`} title="Editar" onClick={() => editar(m)} /><Boton tipo="icono" icono={Trash2} aria-label={`Quitar la mejora: ${m.accion}`} title="Quitar" onClick={() => quitar(m)} /></span>}</div></li>)}</ul>;
}

export function Mejoras({ productor: p, calculo, ficha }) {
  const { periodos } = usePeriodo(calculo), [m, poner] = useState(null), posibles = p.codigo ? mejorables(p) : [], libres = posibles.filter((x) => x.criterio.id === m?.criterio || !p.plan.some((y) => y.criterio === x.criterio.id));
  const previo = p.anterior?.plan ?? [], nombre = periodos.find((x) => x.id === p.anterior?.periodo)?.nombre;
  if (!posibles.length && !p.plan.length && !previo.length) return null;
  const pasa = p.plan.length > 0 && conMejoras(ficha, p, p.plan.map((x) => x.criterio)), posible = pasa && resultadosPosibles(ficha).find((r) => r.id === pasa.resultado), falta = m ? faltaEnMejora(m) : "";
  const guardar = () => {
    const { nueva, ...x } = m, y = { id: x.id, persona: personaDe(p), fecha: x.fecha ?? p.fecha, criterio: x.criterio, accion: limpio(x.accion), responsable: limpio(x.responsable), plazo: x.plazo };
    cambiar((t) => ({ mejoras: nueva ? [...(t.mejoras ?? []), y] : t.mejoras.map((z) => (z.id === y.id ? y : z)) }), nueva ? "Mejora añadida" : "Mejora guardada"); poner(null);
  };
  const quitar = (x) => { cambiar((t) => ({ mejoras: t.mejoras.filter((y) => y.id !== x.id) }), "Mejora retirada"); if (m?.id === x.id) poner(null); };
  return (
    <section className="historia">
      {previo.length > 0 && <><h3>Mejoras acordadas en {nombre}</h3><Lista plan={previo} /></>}
      {(posibles.length > 0 || p.plan.length > 0) && <><h3>Plan de mejora</h3>
        {p.plan.length > 0 && <Lista plan={p.plan} editar={(x) => poner({ ...x })} quitar={quitar} />}
        {pasa && pasa.evaluacion.minimo !== null && <p className="mejoras__total">Puntaje si se cumplen: <b>{puntajeEnTexto(pasa)}</b> <Resultado r={posible} /></p>}
        {m ? <form className="mejora" onSubmit={(x) => { x.preventDefault(); if (!falta) guardar(); }}>
          <Campo rotulo="Criterio"><select value={m.criterio} onChange={(x) => poner({ ...m, criterio: x.target.value })}>{!m.criterio && <option value="">Elegir</option>}{libres.map((x) => <option key={x.criterio.id} value={x.criterio.id}>{x.criterio.texto} {x.respuesta}, {suma(x)}</option>)}{!m.nueva && !libres.some((x) => x.criterio.id === m.criterio) && <option value={m.criterio}>{m.texto}</option>}</select></Campo>
          <Campo rotulo="Acción"><textarea rows={2} value={m.accion} onChange={(x) => poner({ ...m, accion: x.target.value })} /></Campo>
          <Campo rotulo="Responsable"><input type="text" value={m.responsable} onChange={(x) => poner({ ...m, responsable: x.target.value })} /></Campo>
          <Campo rotulo="Plazo"><input type="date" value={m.plazo} onChange={(x) => poner({ ...m, plazo: x.target.value })} /></Campo>
          <div className="botones"><Boton tipo="principal" type="submit" motivo={falta}>Guardar mejora</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div></form>
          : libres.length > 0 && <Boton icono={Plus} onClick={() => poner({ nueva: true, id: `m${Date.now().toString(36)}`, criterio: "", accion: "", responsable: "", plazo: "" })}>Añadir mejora</Boton>}</>}
    </section>
  );
}
