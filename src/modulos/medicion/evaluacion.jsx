// Preguntas de evaluación: se escriben en el plan y se responden en el informe.
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { enLista, nombreIndicador } from "../../dominio/medicion/estandar.js";
import { completos } from "../../dominio/medicion/evaluar.js";
import { conPregunta, CRITERIOS, nuevaPregunta } from "../../dominio/medicion/evaluacion.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { CampoConCifras } from "../../ui/campo-cifras.jsx";
import { Boton, Campo, Plegable } from "../../ui/piezas.jsx";

/** conRespuesta: en el informe se responden. En el plan solo se definen. */
export function Evaluacion({ estudio: e, conRespuesta, citas = [], cifras = [], personales = {} }) {
  const [abierta, abrir] = useState(""), [retirada, retirar] = useState(null), lista = e.informe?.evaluacion ?? [], posibles = completos(e);
  const guardar = (f) => cambiarEstudio((x) => ({ informe: { ...x.informe, evaluacion: f(x.informe?.evaluacion ?? []) } })), poner = (id, x) => guardar((l) => conPregunta(l, id, x));
  const anadir = () => { const l = nuevaPregunta(lista); guardar(() => l); abrir(l.at(-1).id); };
  const quitar = (q) => { retirar({ q, lugar: lista.indexOf(q) }); guardar((l) => l.filter((x) => x.id !== q.id)); };
  const devolver = () => { guardar((l) => [...l.slice(0, retirada.lugar), retirada.q, ...l.slice(retirada.lugar)]); retirar(null); };
  return (
    <Plegable clase="informes__textos" titulo="Preguntas de evaluación" estado={Object.keys(personales).some((k) => k.startsWith("evaluacion:")) ? "Posible dato personal" : !lista.length ? "Ninguna" : conRespuesta ? `${lista.filter((q) => q.respuesta?.trim()).length} de ${lista.length} con respuesta` : lista.length}><p className="apagado">{conRespuesta ? "El informe pone bajo cada pregunta las cifras de sus indicadores y tu respuesta." : "El plan muestra con qué indicadores se responde cada una. La respuesta se escribe en el informe."}</p>
      {lista.map((q) => <details key={q.id} className="matriz" open={abierta === q.id} onToggle={(x) => { if (x.currentTarget.open) abrir(q.id); else if (abierta === q.id) abrir(""); }}>
        <summary>{q.texto || "Pregunta sin escribir"}<span className="apagado">{[q.criterio, conRespuesta && (q.respuesta?.trim() ? "Con respuesta" : "Sin respuesta")].filter(Boolean).join(". ") || "Sin criterio"}</span></summary>
        <div role="group" aria-label={q.texto || "Pregunta sin escribir"}>
          <Campo rotulo="Pregunta" nota={personales[`evaluacion:${q.id}`] ? `Posible dato personal: ${enLista(personales[`evaluacion:${q.id}`])}.` : undefined}><textarea rows={2} value={q.texto} onChange={(x) => poner(q.id, { texto: x.target.value })} /></Campo>
          <Campo rotulo="Criterio"><select value={q.criterio} onChange={(x) => poner(q.id, { criterio: x.target.value })}><option value="">Sin criterio</option>{CRITERIOS.map((c) => <option key={c}>{c}</option>)}</select></Campo>
          {posibles.length > 0 && <fieldset className="casillas"><legend>Indicadores que la responden</legend>{posibles.map((i) => <label key={i.id} className="casilla"><input type="checkbox" checked={q.indicadores.includes(i.id)} onChange={(x) => poner(q.id, { indicadores: x.target.checked ? [...q.indicadores, i.id] : q.indicadores.filter((y) => y !== i.id) })} />{nombreIndicador(i)}</label>)}</fieldset>}
          {conRespuesta && <CampoConCifras rotulo="Respuesta" citas={citas} cifras={cifras} valor={q.respuesta ?? ""} alCambiar={(x) => poner(q.id, { respuesta: x })} />}
          <div className="botones"><Boton icono={Trash2} onClick={() => quitar(q)}>Quitar pregunta</Boton></div></div></details>)}
      {retirada && <p className="apagado" role="status">Pregunta retirada. <Boton tipo="enlace" onClick={devolver}>Deshacer</Boton></p>}
      <div className="botones"><Boton icono={Plus} onClick={anadir}>Añadir pregunta</Boton></div></Plegable>
  );
}
