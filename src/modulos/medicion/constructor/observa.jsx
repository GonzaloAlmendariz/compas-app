// Lo que conviene corregir en las preguntas antes de salir a campo. Cada una abre su pregunta o se omite.
import { observaciones } from "../../../dominio/medicion/observaciones.js";
import { nombreVariable, variableDe } from "../../../dominio/medicion/estandar.js";
import { repeticionesDe } from "../../../dominio/medicion/repeticiones.js";
import { useSesion } from "../../../estado/sesion.js";
import { contar } from "../../../textos/formatos.js";
import { Boton } from "../../../ui/piezas.jsx";

export function Observaciones({ e, abrir }) {
  const [omitidas, omitir] = useSesion("formulario.omitidas", [], true), todas = observaciones(e), l = todas.filter((x) => !omitidas.includes(`${x.id}|${x.texto}`)), fuera = todas.length - l.length;
  if (!l.length) return null;
  const de = (id) => { const v = variableDe(e, id); if (v) return { v, abre: id }; const r = repeticionesDe(e).find((x) => x.preguntas.some((p) => p.id === id)); return { v: r.preguntas.find((p) => p.id === id), abre: r.veces }; };
  return <details className="mas-ajustes observa"><summary>{contar(l.length, "observación sobre las preguntas", "observaciones sobre las preguntas")}</summary><div><ul>
    {l.map((x) => { const { v, abre } = de(x.variable), n = nombreVariable(v); return <li key={x.id}><button type="button" className="observa__cual" title="Abrir la pregunta" onClick={() => { abrir({ tipo: "v", id: abre }); setTimeout(() => document.querySelector(".reactivo--abierto")?.scrollIntoView({ block: "start" }), 50); }}><b>{n}</b><small>{x.texto}</small></button><Boton tipo="enlace" aria-label={`Omitir la observación de ${n}`} onClick={() => omitir([...omitidas, `${x.id}|${x.texto}`])}>Omitir</Boton></li>; })}</ul>
    {fuera > 0 && <p><Boton tipo="enlace" onClick={() => omitir(omitidas.filter((o) => !todas.some((x) => o === `${x.id}|${x.texto}`)))}>Mostrar {contar(fuera, "omitida", "omitidas")}</Boton></p>}</div></details>;
}
