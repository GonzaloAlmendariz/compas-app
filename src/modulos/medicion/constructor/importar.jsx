// Preguntas de un XLSForm que ya existe: qué entra, con qué reparos, y qué no se puede calcular.
import { FileUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { leerArchivo } from "../../../datos/kobo.js";
import { leerXlsform, traerPreguntas } from "../../../datos/leer-xlsform.js";
import { bloqueada, enLista, identificacion, nombreSeccion, nombreVariable, reglaDe } from "../../../dominio/medicion/estandar.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { contar } from "../../../textos/formatos.js";
import { Boton } from "../../../ui/piezas.jsx";

/** Botón que abre el archivo. alLeer recibe lo leído. */
export function AbrirXlsform({ alLeer }) {
  const entrada = useRef(null);
  const abrir = async (f) => { try { alLeer({ archivo: f.name, leido: leerXlsform(leerArchivo(f.name, new Uint8Array(await f.arrayBuffer()))) }); } catch (x) { alLeer({ archivo: f.name, error: `${f.name}: ${x.message}.` }); } };
  return <><input ref={entrada} type="file" accept=".xlsx" hidden aria-label="XLSForm existente" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0]); x.target.value = ""; }} /><Boton icono={FileUp} onClick={() => entrada.current.click()}>Abrir XLSForm</Boton></>;
}

export function PreguntasLeidas({ e, archivo, leido, error, cerrar }) {
  const ya = new Set(e.variables.map((v) => v.id)), nuevas = leido?.preguntas.filter((p) => !ya.has(p.variable.id)) ?? [], [elegidas, elegir] = useState(() => nuevas.map((p) => p.variable.id)), id = identificacion(e);
  const libre = leido?.codigo && !bloqueada(e, id.id) && !e.variables.some((v) => v !== id && v.id === leido.codigo.id), [codigo, usarCodigo] = useState(Boolean(libre)), [conControl, traerControl] = useState(true), yaHay = new Set([...(e.control ?? []), ...e.variables, ...e.indicadores].map((x) => x.id)), deControl = leido?.control.filter((c) => !yaHay.has(c.id)) ?? [], caja = useRef(null);
  useEffect(() => { caja.current?.focus({ preventScroll: true }); }, [archivo]);
  if (error) return <div className="aviso aviso--critico-suave" role="alert"><div><p>{error}</p><Boton tipo="enlace" onClick={cerrar}>Cerrar</Boton></div></div>;
  const r = traerPreguntas(e, leido, elegidas, codigo && libre, conControl), deMas = r.nuevas - elegidas.length, deRegla = (r.estudio.reglas?.length ?? 0) - (e.reglas?.length ?? 0), seccion = (v) => { const s = leido.secciones.find((x) => x.id === v.seccion); return s ? nombreSeccion(s) : ""; };
  const guardar = () => { cambiarEstudio(() => ({ variables: r.estudio.variables, secciones: r.estudio.secciones, ...(r.estudio.control && { control: r.estudio.control }), ...(r.estudio.reglas && { reglas: r.estudio.reglas }), ...(r.estudio.idiomas && { idiomas: r.estudio.idiomas }) }), `${contar(r.nuevas, "pregunta añadida", "preguntas añadidas")}`); cerrar(); };
  return <section className="bloque leidas" ref={caja} tabIndex={-1} aria-label={`Preguntas de ${archivo}`}>
    <div className="bloque__titulo"><h2>Preguntas de {archivo}</h2><p>Entran al estándar y quedan sin uso hasta unirlas a un indicador o marcarlas como cruce.</p></div>
    {libre && <label className="casilla"><input type="checkbox" checked={codigo} onChange={(x) => usarCodigo(x.target.checked)} /><span>Usar "{leido.codigo.pregunta || leido.codigo.original}" como código del registro</span></label>}
    {nuevas.length > 0 ? <ul className="leidas__lista">{nuevas.map(({ variable: v, avisos }) => <li key={v.id}><label className="casilla"><input type="checkbox" checked={elegidas.includes(v.id)} onChange={(x) => elegir(x.target.checked ? [...elegidas, v.id] : elegidas.filter((y) => y !== v.id))} /><span>{v.pregunta || nombreVariable(v)}<small>{[reglaDe(v), seccion(v)].filter(Boolean).join(", ")}</small>{avisos.map((a) => <small key={a} className="tono--medio">{a}.</small>)}</span></label></li>)}</ul> : <p>Todas sus preguntas ya están en el estándar.</p>}
    {nuevas.length > 0 && nuevas.length < leido.preguntas.length && <p className="apagado">{contar(leido.preguntas.length - nuevas.length, "pregunta ya está", "preguntas ya están")} en el estándar y no cambia{leido.preguntas.length - nuevas.length === 1 ? "" : "n"}.</p>}
    {deControl.length > 0 && <><label className="casilla"><input type="checkbox" checked={conControl} onChange={(x) => traerControl(x.target.checked)} /><span>Traer {contar(deControl.length, "dato de control", "datos de control")}<small>No se calculan: {enLista(deControl.map((c) => c.pregunta))}</small></span></label>{conControl && deControl.some((c) => c.avisos.length) && <p className="tono--medio">{contar(deControl.filter((c) => c.avisos.length).length, "tenía una condición y se pedirá siempre", "tenían una condición y se pedirán siempre")}.</p>}</>}
    {leido.omitidas.length > 0 && <details><summary>No entran <span className="apagado">{leido.omitidas.length}</span></summary><ul className="leidas__fuera">{leido.omitidas.map((o, k) => <li key={k}><span>{o.nombre}</span><span className="apagado">{o.motivo}</span></li>)}</ul></details>}
    {deMas > 0 && <p className="apagado">{deMas === 1 ? "Se añade 1 más, porque" : `Se añaden ${deMas} más, porque`} las elegidas dependen de {deMas === 1 ? "ella" : "ellas"}.</p>}
    {leido.idiomas.length > 0 && <p className="apagado">Sus textos en {enLista(leido.idiomas.map((l) => l.nombre.toLowerCase()))} entran como traducción.</p>}
    {deRegla > 0 && <p className="apagado">{deRegla === 1 ? "Con ellas entra 1 regla" : `Con ellas entran ${deRegla} reglas`} de coherencia.</p>}
    <div className="botones"><Boton tipo="principal" motivo={!r.nuevas && !(codigo && libre) && !(conControl && deControl.length) ? "Falta elegir una pregunta" : ""} onClick={guardar}>{r.nuevas ? `Añadir ${contar(r.nuevas, "pregunta", "preguntas")}` : codigo && libre ? "Usar el código" : "Añadir datos de control"}</Boton><Boton onClick={cerrar}>Cancelar</Boton></div>
  </section>;
}
