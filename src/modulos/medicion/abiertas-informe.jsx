// Respuestas abiertas que lleva un informe: se eligen una por una, y el anexo con todas se pide aparte.
import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { buscarEscritas } from "../../dominio/medicion/escritas.js";
import { elegirRespuesta, ponerTodas, respuestasPosibles } from "../../dominio/medicion/informe-abiertas.js";
import { MEDICIONES, nombreMedicion } from "../../dominio/medicion/estandar.js";
import { dejarDeRetirar, retirarTexto } from "../../dominio/medicion/personales.js";
import { clave } from "../../dominio/util.js";
import { useSesion } from "../../estado/sesion.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar } from "../../textos/formatos.js";
import { Boton, Campo, Plegable } from "../../ui/piezas.jsx";

const PRIMERAS = 8;
/** vistos: los que la pantalla ya muestra en otra lista. Retira un nombre o una palabra que la búsqueda no reconoce, de todo lo que sale del estudio. */
export function RetirarTexto({ estudio, vistos }) {
  const [t, poner] = useState(""), va = t.trim(), l = (estudio.retirados ?? []).filter((x) => !vistos?.some((y) => clave(y) === clave(x)));
  return <form className="retirar-texto" onSubmit={(x) => { x.preventDefault(); if (!va) return; cambiarEstudio((e) => retirarTexto(e, va), `"${va}" se retira de las entregas`); poner(""); }}>
    <Campo rotulo="Otro nombre o palabra por retirar" nota="Sale de los informes y del expediente. El estudio no cambia."><input value={t} onChange={(x) => poner(x.target.value)} /></Campo><Boton type="submit" disabled={!va} title={va ? undefined : "Escribe qué se retira"}>Retirar</Boton>
    {l.length > 0 && <ul className="retirar-texto__lista" aria-label={vistos ? "Sin coincidencias" : "Retirados por el equipo"}><li className="apagado">{vistos ? "Sin coincidencias:" : "Retirados:"}</li>{l.map((x) => <li key={x}>{x}<Boton tipo="icono" icono={X} aria-label={`Dejar de retirar ${x}`} title="Dejar de retirar" onClick={() => cambiarEstudio((e) => dejarDeRetirar(e, x), `"${x}" ya no se retira`)} /></li>)}</ul>}</form>;
}

export function AbiertasDelInforme({ estudio: e, orden, archivo }) {
  const l = useMemo(() => respuestasPosibles(e, orden, MEDICIONES).filter((q) => q.textos.length || q.perdidas), [e.control, e.fuentes, e.indicadores, e.variables, e.retirados, e.conservados, e.informe?.abiertas, orden]);
  if (!l.length) return null;
  const n = l.reduce((s, q) => s + q.citas.length, 0), todas = archivo === "word" && l.some((q) => q.todas);
  return <Plegable clase="informes__textos" titulo="Respuestas abiertas" estado={[n ? contar(n, "elegida", "elegidas") : "", todas ? "anexo" : ""].filter(Boolean).join(" y ") || "Ninguna"}>
    <p className="apagado">Ninguna sale sin que la elijas. Van sin los teléfonos, correos y nombres que se reconocen. Lee cada una, porque un nombre suelto o en minúsculas puede quedar.</p>
    {l.map((q) => <DePregunta key={q.id} q={q} conAnexo={archivo === "word"} abierta={l.length === 1} />)}
    <RetirarTexto estudio={e} /></Plegable>;
}

function DePregunta({ q, conAnexo, abierta }) {
  const [busca, buscar] = useSesion(`informe.abiertas.${q.id}`, ""), [ver, verTodas] = useState(false), van = buscarEscritas(q.textos, busca), lista = ver || busca ? van : van.slice(0, PRIMERAS), dos = new Set(q.textos.map((t) => t.medicion)).size > 1;
  return <details className="matriz" open={abierta || undefined}><summary>{q.pregunta}<span className="apagado">{q.citas.length} de {contar(q.textos.length, "respuesta", "respuestas")}</span></summary><div>
    {q.perdidas > 0 && <p className="apagado">{q.perdidas === 1 ? "1 respuesta elegida ya no está en los registros y no sale." : `${q.perdidas} respuestas elegidas ya no están en los registros y no salen.`}</p>}
    {q.textos.length > PRIMERAS && <label className="buscar"><Search size={16} aria-hidden /><input type="search" aria-label={`Buscar en ${q.pregunta}`} placeholder="Buscar una palabra" value={busca} onChange={(x) => buscar(x.target.value)} /></label>}
    {busca && !van.length && <p className="apagado" role="status">Ninguna respuesta dice "{busca}".</p>}
    {lista.length > 0 && <fieldset className="casillas casillas--textos" aria-label={`Respuestas a ${q.pregunta}`}>{lista.map((t) => <label key={`${t.medicion} ${t.k}`} className="casilla"><input type="checkbox" checked={q.citas.includes(t.k)} onChange={(x) => cambiarEstudio((e) => elegirRespuesta(e, q.id, t.k, x.target.checked))} /><span>{t.texto}{(dos || t.veces > 1) && <small className="apagado">{[dos && nombreMedicion(t.medicion), t.veces > 1 && `${t.veces} veces`].filter(Boolean).join(", ")}</small>}</span></label>)}</fieldset>}
    {!busca && q.textos.length > PRIMERAS && <Boton tipo="enlace" aria-expanded={ver} onClick={() => verTodas(!ver)}>{ver ? "Ver menos" : `Ver las ${q.textos.length} respuestas`}</Boton>}
    {conAnexo && q.textos.length > 0 && <label className="casilla"><input type="checkbox" checked={q.todas} onChange={(x) => cambiarEstudio((e) => ponerTodas(e, q.id, x.target.checked))} />Anexo con todas las respuestas</label>}
  </div></details>;
}
