// Cómo se reparten las respuestas de cada pregunta. Es lo que un estudio muestra mientras no tiene indicadores.
import { Plus } from "lucide-react";
import { useMemo } from "react";
import { fechaDelRegistro, nombreMedicion } from "../../dominio/medicion/estandar.js";
import { medicionesConDatos } from "../../dominio/medicion/indicador.js";
import { tabular } from "../../dominio/medicion/tabulados.js";
import { contar } from "../../textos/formatos.js";
import { Boton, Encabezado, Vacio } from "../../ui/piezas.jsx";

const cifra = (x) => (typeof x === "string" ? x : x.toLocaleString("en-US", { maximumFractionDigits: 1 }));
/** q: una pregunta de tabular(). breve: solo casos, o el promedio de un número. */
export function RepartoDe({ q, breve }) {
  if (q.clase === "numero") return <dl className="reparto-numero">{q.filas.slice(0, breve ? 1 : undefined).map((f) => <div key={f.nombre}><dt>{f.nombre}</dt><dd>{cifra(f.valores[0])} {q.unidad}</dd></div>)}</dl>;
  return <ul className="reparto">{q.filas.map((f) => <li key={f.nombre}><span>{f.nombre}</span><i style={{ "--parte": `${f.valores[0]}%` }} aria-hidden /><b>{f.casos[0]}{!breve && <small>{f.valores[0].toFixed(1)}&nbsp;%</small>}</b></li>)}</ul>;
}

/** Las respuestas de todas las preguntas en la última medición con datos. */
export function Respuestas({ estudio: e, orden, titulo, ir }) {
  const m = medicionesConDatos(e).at(-1), t = useMemo(() => m && tabular(e, orden, m.id), [e, orden, m?.id]), fecha = fechaDelRegistro(e)?.id, l = t?.preguntas.filter((q) => q.id !== fecha) ?? [];
  if (!t) return <div className="vista"><Encabezado titulo={titulo} /><Vacio titulo="Todavía no hay respuestas."><Boton tipo="principal" onClick={() => ir("fuentes")}>Cargar respuestas</Boton></Vacio></div>;
  return <div className="vista"><Encabezado titulo={titulo} detalle={`${contar(t.registros, "registro", "registros")}${e.continuo ? "" : `, ${nombreMedicion(m.id).toLowerCase()}`}`}><Boton icono={Plus} onClick={() => ir("estandar")}>Definir indicador</Boton></Encabezado>
    <div className="respuestas-lista">{l.map((q) => <section key={q.id} className="bloque" aria-label={q.pregunta}><div className="bloque__titulo"><h2>{q.pregunta}</h2><p>{[`Base: ${contar(q.base[0], "respuesta", "respuestas")}`, q.clase === "varias" && "se elige más de una", q.sinDato > 0 && `${q.sinDato} sin dato o por revisar`].filter(Boolean).join(", ")}.</p></div><RepartoDe q={q} /></section>)}</div>
  </div>;
}
