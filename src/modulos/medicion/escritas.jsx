// Respuestas abiertas en Resultados: se leen y se buscan, sin contarlas.
import { useMemo } from "react";
import { Search } from "lucide-react";
import { buscarEscritas, respuestasEscritas } from "../../dominio/medicion/escritas.js";
import { useSesion } from "../../estado/sesion.js";
import { contar } from "../../textos/formatos.js";
import { Boton } from "../../ui/piezas.jsx";

const PRIMERAS = 6;
export function RespuestasAbiertas({ e, orden, m, filtro, ir }) {
  const l = useMemo(() => respuestasEscritas(e, orden, m, { filtro }), [e, orden, m, filtro?.id, filtro?.nombre]);
  if (!l.length) return null;
  return <section className="escritas" aria-label="Respuestas abiertas"><h2>Respuestas abiertas</h2>
    <p className="apagado">Se muestran sin los teléfonos, correos y nombres que se reconocen. Un nombre suelto o en minúsculas puede quedar.</p>
    <ul className="lista-respuestas">{l.map((q) => <Escrita key={q.c.id} e={e} q={q} ir={ir} />)}</ul></section>;
}

function Escrita({ e, q, ir }) {
  const [texto, buscar] = useSesion(`escritas.buscar.${q.c.id}`, ""), [todas, verTodas] = useSesion(`escritas.todas.${q.c.id}`, false, true), van = buscarEscritas(q.textos, texto), ve = todas || texto ? van : van.slice(0, PRIMERAS);
  return <li className="respuestas escrita"><h3>{q.pregunta}</h3>
    <p className="apagado">{q.registros ? `Respondieron ${q.con} de ${contar(q.registros, e.uno || "registro", e.varios || "registros")}.` : "Ninguna fuente cargada trae esta pregunta."}{q.retirados > 0 && ` En ${contar(q.retirados, "respuesta", "respuestas")} se retiró un dato personal.`}</p>
    {q.registros > 0 && q.faltan.length > 0 && <p className="apagado">No la {q.faltan.length === 1 ? "trae" : "traen"}: {q.faltan.join(", ")}.</p>}
    {q.faltan.length > 0 && <Boton tipo="enlace" onClick={() => ir("fuentes")}>Actualizar en Fuentes</Boton>}
    {(q.textos.length > PRIMERAS || texto) && <label className="buscar"><Search size={16} aria-hidden /><input type="search" aria-label={`Buscar en ${q.pregunta}`} placeholder="Buscar una palabra" value={texto} onChange={(x) => buscar(x.target.value)} /></label>}
    {texto && <p className="apagado" role="status">{van.length ? `${van.length} de ${q.textos.length}` : `Ninguna respuesta dice "${texto}".`}</p>}
    {ve.length > 0 && <ol className="escrita__lista">{ve.map((x) => <li key={x.id}><p>{x.texto}</p><small>{x.codigo || "Sin código"}</small></li>)}</ol>}
    {!texto && q.textos.length > PRIMERAS && <Boton tipo="enlace" aria-expanded={todas} onClick={() => verTodas(!todas)}>{todas ? "Ver menos" : `Ver las ${q.textos.length} respuestas`}</Boton>}</li>;
}
