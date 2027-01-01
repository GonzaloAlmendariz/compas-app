// Panel derecho del formulario: los ajustes de la pregunta o la sección elegida. Sin nada elegido, los del formulario.
import { ArrowDown, ArrowUp, Repeat2, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { TIPOS_DE_PREGUNTA, motivoDeTipo, sePregunta, tipoDePregunta } from "../../../dominio/medicion/armar.js";
import { moverSeccion, posiblesSaltos, saltosDeSeccion } from "../../../dominio/medicion/editar.js";
import { conOpciones, enFormulario, esFecha, esAuto, esDelDia, fechaDelRegistro, enCondiciones, nombreSeccion, nombreVariable } from "../../../dominio/medicion/estandar.js";
import { compararFormularios } from "../../../dominio/medicion/comparar-formulario.js";
import { RITMO, duracionDe, duracionEnTexto, enMinutos } from "../../../dominio/medicion/duracion.js";
import { formaDe, formasDe } from "../../../dominio/medicion/formas.js";
import { laQuePide } from "../../../dominio/medicion/especificar.js";
import { listaSegun } from "../../../dominio/medicion/listas.js";
import { tienePuntos } from "../../../dominio/medicion/puntos.js";
import { enTabla, enUnaPantalla, filasDeTabla, seRepiteEn } from "../../../dominio/medicion/xlsform.js";
import { contar } from "../../../textos/formatos.js";
import { Boton, Campo, CampoNumero } from "../../../ui/piezas.jsx";
import { Historia, SolicitudesDe } from "../cambios.jsx";
import { MasAjustes, NombreEnBase } from "./editor-comun.jsx";
import { EditorVariable, Puntos, Respuestas, Tramos, Usos } from "./editores.jsx";
import { AcercaDeKobo } from "../kobo.jsx";
import { Observaciones } from "./observa.jsx";
import { Propuestas } from "./propuestas.jsx";
import { avisoDeLimite } from "../../../dominio/medicion/avisos.js";
import { Condiciones, Ranura } from "./ranura.jsx";
import { Reglas } from "./reglas.jsx";
import { CodigoNoSabe, SinDato } from "./sin-dato.jsx";
import { EnSimulados } from "./simulacro.jsx";
import { VariablesSinUso } from "./usar.jsx";

/** La fecha del registro puede ponerla el formulario. Con una fecha que se pregunta, quien llena la escribe. */
function FechaAutomatica({ v, acciones: a }) {
  return <><label className="casilla"><input type="checkbox" checked={esDelDia(v)} onChange={(x) => a.variable(v.id, x.target.checked ? { auto: true, obligatoria: undefined, si: undefined, ademas: undefined, abren: undefined } : { auto: undefined, obligatoria: true }, `auto:${v.id}`)} /><span>Fecha automática</span></label>
    <p className="apagado">{esDelDia(v) ? "El formulario registra el día en que se llena, sin preguntarlo. Si se llena después de la visita o la actividad, desmarca la casilla para que se escriba la fecha." : "La escribe quien llena el formulario."}</p></>;
}
export function AjustesPregunta({ e, v, orden, acciones: a }) {
  if (esDelDia(v)) return <div className="editor"><h2>Fecha</h2><FechaAutomatica v={v} acciones={a} />
    <Campo rotulo="Nombre corto" nota="Aparece en los resultados y los informes"><input type="text" value={v.nombre} placeholder={v.pregunta} onChange={(x) => a.variable(v.id, { nombre: x.target.value }, `nombre:${v.id}`)} /></Campo></div>;
  if (!sePregunta(v)) return <EditorVariable e={e} v={v} orden={orden} acciones={a} />;
  const poner = (c) => a.variable(v.id, c, `${Object.keys(c)[0]}:${v.id}`), tipo = tipoDePregunta(v), formas = formasDe(v), entero = v.clase === "entero" && !esFecha(v), veces = (e.repeticiones ?? []).some((r) => r.veces === v.id), depende = listaSegun(e, v), saltos = posiblesSaltos(e, v.id), cuadro = enTabla(e, e.secciones?.find((s) => s.id === v.seccion));
  return <div className="editor"><h2>Pregunta</h2>
    <SolicitudesDe e={e} clase="variables" id={v.id} orden={orden} />
    <Campo rotulo="Tipo de respuesta">{(p) => <select {...p} value={tipo} onChange={(x) => a.cambiarTipo(v.id, x.target.value)}>{TIPOS_DE_PREGUNTA.filter((t) => t.id !== "cuadro").map((t) => { const m = motivoDeTipo(e, v.id, t.id); return <option key={t.id} value={t.id} disabled={Boolean(m)}>{m ? `${t.nombre} (${m.replace(/^./, (y) => y.toLowerCase())})` : t.nombre}</option>; })}</select>}</Campo>
    {formas.length > 1 && !cuadro && <Campo rotulo="Presentación">{(p) => <select {...p} value={formaDe(v)} onChange={(x) => poner({ forma: x.target.value || undefined })}>{formas.map((f) => <option key={f.id} value={f.id} disabled={Boolean(f.motivo)}>{f.motivo ? `${f.nombre} (${f.motivo.replace(/^./, (y) => y.toLowerCase())})` : f.nombre}</option>)}</select>}</Campo>}
    {cuadro && <label className="casilla"><input type="checkbox" checked={Boolean(v.obligatoria)} onChange={(x) => poner({ obligatoria: x.target.checked || undefined })} /><span>Obligatoria</span></label>}
    {fechaDelRegistro(e) === v && <section><h3>Llenado</h3><FechaAutomatica v={v} acciones={a} /></section>}
    <section><h3>Condición</h3><p className="frase">Se pregunta <Condiciones e={e} de={v} saltos={saltos} rotulo="Condición de la pregunta" alCambiar={({ si, ademas, abren }) => a.variable(v.id, { si, ademas, abren }, `si:${v.id}`)} /></p>
      {e.secciones?.length > 0 && <Campo rotulo="Sección"><select value={v.seccion ?? ""} onChange={(x) => a.llevar(v.id, x.target.value || null)}><option value="">Sin sección</option>{e.secciones.map((s) => <option key={s.id} value={s.id}>{nombreSeccion(s)}</option>)}</select></Campo>}
      {entero && !v.decimales && !veces && !formaDe(v) && <p><Boton tipo="enlace" icono={Repeat2} onClick={() => a.repetir(v.id)}>Preguntar por cada uno</Boton></p>}</section>
    {(v.clase === "entero" || v.clase === "multiple") && <section><h3>Control de la respuesta</h3>
      {v.clase === "multiple" && <Campo rotulo="Máximo de respuestas" nota={v.tope ? "" : "En blanco, se pueden marcar todas"}><CampoNumero valor={v.tope} alCambiar={(n) => poner({ tope: n ?? undefined })} /></Campo>}
      {v.clase === "multiple" && <fieldset className="casillas"><legend>No se combinan con otras</legend>{v.opciones.map((o) => <label key={o.valor} className="casilla"><input type="checkbox" checked={Boolean(o.sola)} onChange={(x) => a.sola(v.id, o.valor, x.target.checked)} /><span>{o.rotulo || "Sin texto"}</span></label>)}</fieldset>}
      {avisoDeLimite(e, v) && <Campo rotulo="Mensaje de error" nota="Lo lee quien registra si la respuesta no se admite"><textarea rows={2} value={v.mensaje ?? ""} placeholder={avisoDeLimite(e, { ...v, mensaje: "" })} onChange={(x) => poner({ mensaje: x.target.value.replace(/\n/g, " ") || undefined })} /></Campo>}</section>}
    <section><h3>Resultados</h3>
      <Campo rotulo="Nombre corto" nota="Aparece en los resultados y los informes"><input type="text" value={v.nombre} placeholder={v.pregunta} onChange={(x) => poner({ nombre: x.target.value })} /></Campo>
      {(v.clase === "opciones" || entero) && <label className="casilla"><input type="checkbox" checked={Boolean(v.cruce)} onChange={(x) => poner({ cruce: x.target.checked })} /><span>Separar los resultados por esta pregunta</span></label>}
      {v.clase === "entero" && v.cruce && !esFecha(v) && <Tramos v={v} poner={poner} />}
      {tienePuntos(v) && <Puntos v={v} titulo="Puntos de cada respuesta" acciones={a} />}
      <SinDato v={v} usada={(x) => enCondiciones(e, v.id, x)} alMarcar={(x, si) => a.sinDato(v.id, x, si)} />
      <Respuestas e={e} v={v} orden={orden} /></section>
    <EnSimulados e={e} variable={v.id} />
    {(e.indicadores.length > 0 || !v.conserva) && <Usos e={e} v={v} acciones={a} />}
    <MasAjustes abiertos={Boolean(depende || v.noSabe !== undefined || v.noResponde !== undefined)}>
      {entero && <label className="casilla"><input type="checkbox" checked={Boolean(v.decimales)} onChange={(x) => poner({ decimales: x.target.checked || undefined })} /><span>Admite decimales</span></label>}
      {entero && !veces && !formaDe(v) && <CodigoNoSabe v={v} alCambiar={poner} />}
      {conOpciones(v) && (v.segun || saltos.some((x) => x.clase === "opciones")) && <Campo rotulo="Lista según otra respuesta" nota={v.segun ? "" : "Por ejemplo, los distritos de la región elegida"}><select value={v.segun ?? ""} onChange={(x) => a.segun(v.id, x.target.value)}><option value="">No depende</option>{saltos.filter((x) => x.clase === "opciones").map((x) => <option key={x.id} value={x.id}>{nombreVariable(x)}</option>)}</select></Campo>}
      {conOpciones(v) && <Campo rotulo="Opción que pide especificar"><select value={laQuePide(v)?.valor ?? ""} onChange={(x) => a.especifica(v.id, x.target.value)}><option value="">Ninguna</option>{v.opciones.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo || "Sin texto"}</option>)}</select></Campo>}
      {depende && <ul className="aparecen">{v.opciones.map((o, k) => <li key={o.valor}><span>{o.rotulo || "Sin texto"}</span><select aria-label={`Con qué respuesta aparece ${o.rotulo || `la opción ${k + 1}`}`} value={o.de ?? ""} onChange={(x) => a.aparece(v.id, o.valor, x.target.value)}><option value="">{o.especifica || o.sola ? "Aparece siempre" : `Elegir de "${nombreVariable(depende)}"`}</option>{depende.opciones.map((x) => <option key={x.valor} value={x.valor}>{x.rotulo || "Sin texto"}</option>)}</select></li>)}</ul>}
      <NombreEnBase key={v.id} e={e} x={v} rotulo="Columna en la base" renombrar={(id) => a.renombrarVariable(v.id, id)} />
    </MasAjustes>
    <Historia e={e} clase="variables" id={v.id} />
  </div>;
}

export function AjustesSeccion({ e, s, acciones: a }) {
  const n = nombreSeccion(s), repite = seRepiteEn(e, s), l = e.variables.filter((v) => v.seccion === s.id && sePregunta(v)), pantalla = enUnaPantalla(e, s);
  return <div className="editor"><h2>{enTabla(e, s) ? "Cuadro" : "Sección"}</h2>
    {l.length > 0 && <label className="casilla"><input type="checkbox" checked={l.every((v) => v.obligatoria)} onChange={(x) => a.obligatorias(x.target.checked, s.id)} /><span>Todas sus preguntas son obligatorias</span></label>}
    <section><h3>Condición</h3><p className="frase">Se abre <Condiciones e={e} de={s} saltos={saltosDeSeccion(e, s.id)} rotulo={`Condición de la sección ${n}`} alCambiar={({ si, ademas, abren }) => a.seccion(s.id, { si, ademas, abren })} /></p></section>
    <section><h3>Presentación</h3><label className="casilla"><input type="checkbox" checked={pantalla} disabled={repite} title={repite ? "La sección tiene preguntas que se repiten" : undefined} onChange={(x) => a.seccion(s.id, { pantalla: x.target.checked || undefined, ...(!x.target.checked && { tabla: undefined }) })} /><span>Todas sus preguntas en una pantalla{repite && <small>No se puede: tiene preguntas que se repiten</small>}</span></label>
      {pantalla && (s.tabla || filasDeTabla(e, s).length > 0) && <label className="casilla"><input type="checkbox" checked={Boolean(s.tabla)} onChange={(x) => a.seccion(s.id, { tabla: x.target.checked || undefined })} /><span>En una tabla, con una columna por respuesta{s.tabla && !enTabla(e, s) && <small>Por ahora van una debajo de otra: hacen falta dos preguntas o más, con las mismas respuestas y sin condición</small>}</span></label>}</section>
    <section><h3>Orden</h3><div className="botones">{[-1, 1].map((p) => { const m = moverSeccion(e, s.id, p).motivo; return <Boton key={p} className="boton--compacto" icono={p < 0 ? ArrowUp : ArrowDown} disabled={Boolean(m)} title={m} aria-label={`${p < 0 ? "Subir" : "Bajar"} la sección ${n}`} onClick={() => a.moverSeccion(s.id, p)}>{p < 0 ? "Subir" : "Bajar"}</Boton>; })}<Boton className="boton--compacto" icono={Trash2} title="Sus preguntas se conservan" onClick={() => a.retirarSeccion(s)}>{enTabla(e, s) ? "Quitar cuadro" : "Quitar sección"}</Boton></div></section>
  </div>;
}

/** El formulario completo: lo que falta, lo que conviene revisar y sus reglas. */
export function DelFormulario({ e, hojas, verCambios, orden, errores, elegir, quitar, acciones: a }) {
  const l = enFormulario(e).filter((v) => sePregunta(v)), datos = (e.control ?? []).filter((c) => !["nota", "consentimiento"].includes(c.clase)), si = l.filter((v) => v.obligatoria).length, auto = e.variables.find((v) => v.clase === "codigo" && esAuto(v)), lugar = (x) => (x.variable ? { tipo: "v", id: x.variable } : x.seccion ? { tipo: "s", id: x.seccion } : x.control ? { tipo: "c", id: x.control } : null);
  const dura = useMemo(() => (errores.length ? null : duracionDe(e, enFormulario(e))), [e.variables, e.secciones, e.repeticiones, e.control, e.reglas, errores.length]), ultima = e.descargas?.at(-1), cambios = useMemo(() => (hojas && ultima ? compararFormularios(ultima.hojas, hojas).total : null), [hojas, ultima]);
  return <div className="editor"><h2>Formulario</h2>
    <p><AcercaDeKobo /></p>
    <dl className="datos"><div><dt>Obligatorias</dt><dd>{si + datos.filter((c) => c.obligatorio).length} de {l.length + datos.length}</dd></div>{auto && <div><dt>Código del registro</dt><dd><button type="button" className="boton boton--enlace" title="Cambiar el código" onClick={() => elegir({ tipo: "v", id: auto.id })}>Automático</button></dd></div>}
      {dura && <div><dt>Duración estimada</dt><dd><Duracion d={dura} /></dd></div>}
      {cambios !== null && <div><dt>Desde la última descarga</dt><dd>{cambios ? <button type="button" className="boton boton--enlace" onClick={verCambios}>{contar(cambios, "cambio", "cambios")}</button> : "Sin cambios"}</dd></div>}</dl>
    {l.length > 0 && <div className="botones">{si < l.length && <Boton tipo="enlace" onClick={() => a.obligatorias(true)}>Todas obligatorias</Boton>}{si > 0 && <Boton tipo="enlace" onClick={() => a.obligatorias(false)}>Ninguna obligatoria</Boton>}</div>}
    {errores.length > 0 && <section><h3>Por completar</h3><ul className="errores">{errores.map((x) => <li key={x.texto}>{lugar(x) ? <button type="button" className="boton boton--enlace" onClick={() => elegir(lugar(x))}>{x.texto}</button> : `${x.texto}.`}</li>)}</ul></section>}
    <Propuestas e={e} orden={orden} abrir={elegir} />
    <Observaciones e={e} abrir={elegir} />
    {e.variables.some((v) => v.clase !== "codigo") && <VariablesSinUso e={e} orden={orden} elegir={e.indicadores.length ? quitar : undefined} />}
    <Reglas e={e} dentro={enFormulario(e)} acciones={a} />
    <details className="mas-ajustes"><summary>Atajos del teclado</summary><div><dl className="atajos">{[["Enter", "Siguiente opción"], ["Ctrl Enter", "Otra pregunta del mismo tipo"], ["Alt ↑ ↓", "Mover la pregunta o la opción"], ["Esc", "Cerrar la pregunta"]].map(([t, q]) => <div key={t}><dt>{/Mac/.test(navigator.platform ?? "") ? t.replace("Ctrl", "⌘").replace("Alt", "⌥") : t}</dt><dd>{q}</dd></div>)}</dl></div></details>
  </div>;
}

/** La estimación, con el tiempo de cada sección y sus supuestos. */
function Duracion({ d }) {
  return <Ranura rotulo="Duración estimada" texto={duracionEnTexto(d)} clase="boton boton--enlace">{() => <div className="duracion">{d.partes.length > 1 && <dl>{d.partes.map((p) => <div key={p.id}><dt>{p.nombre}</dt><dd>{enMinutos(p.segundos)}</dd></div>)}</dl>}
    <p>Se calcula con registros simulados, que siguen las condiciones. Supone {RITMO.palabrasPorMinuto} palabras leídas por minuto y entre {RITMO.opciones} y {RITMO.texto} segundos para contestar, según el tipo de pregunta. No incluye la presentación ni las pausas.</p></div>}</Ranura>;
}
