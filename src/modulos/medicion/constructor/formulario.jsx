// Preguntas del estudio, con indicadores o sin ellos: orden y texto de las preguntas, prueba de llenado y XLSForm.
import { Fragment, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Dices, Download, FileText, Link2, ListChecks, Plus, Trash2, Search } from "lucide-react";
import { escribirCuestionario } from "../../../datos/cuestionario-docx.js";
import { escribirXlsx } from "../../../datos/xlsx.js";
import { colocar, colocarSeccion, moverSeccion, motivoMover, saltosDeSeccion } from "../../../dominio/medicion/editar.js";
import { enLista, baseQueUsa, deOtraBase, porCondiciones, esAuto, esFecha, aDato, admite, condicionesDe, nombreIndicador, nombreSeccion, nombreVariable, reglaDe, reglaNumero, respuesta, saltosDe, usos, variableDe } from "../../../dominio/medicion/estandar.js";
import { citasSinLugar, conCitas, enCitas, nombreCitado } from "../../../dominio/medicion/citas.js";
import { campoDe, laQuePide, preguntaDe } from "../../../dominio/medicion/especificar.js";
import { opcionesPara } from "../../../dominio/medicion/listas.js";
import { coherente, enRegla, mensajeDe, vigentes } from "../../../dominio/medicion/reglas.js";
import { conLugar, consentimientoDe, enSuLugar } from "../../../dominio/medicion/control.js";
import { conResumenes, repeticionesDe, resumenEnTexto } from "../../../dominio/medicion/repeticiones.js";
import { enIdioma } from "../../../dominio/medicion/idiomas.js";
import { corresponde, papelEnTexto } from "../../../dominio/medicion/evaluar.js";
import { ayudaDe, bloques, enTabla, enUnaPantalla, filasDeTabla, LISTA_LARGA, seRepiteEn, xlsform } from "../../../dominio/medicion/xlsform.js";
import { cuestionario } from "../../../dominio/medicion/cuestionario.js";
import { clave, idDesde } from "../../../dominio/util.js";
import { useSesion } from "../../../estado/sesion.js";
import { contar, hoyIso } from "../../../textos/formatos.js";
import { CampoFecha, Boton, Campo, CampoNumero, cx } from "../../../ui/piezas.jsx";
import { Segmentado } from "../../../ui/segmentado.jsx";
import { Varias } from "../../../ui/varias.jsx";
import { bajar } from "../../descargas.jsx";
import { Asa, claseArrastre, useArrastre } from "./arrastre.jsx";
import { Control, EnTelefono, FilasDeControl, anadirControl, soloSi } from "./control.jsx";
import { EditorVariable } from "./editores.jsx";
import { TraerPreguntas, PreguntasLeidas } from "./importar.jsx";
import { Idiomas, VerEnIdioma } from "./idiomas.jsx";
import { EnLote } from "./lote.jsx";
import { NuevaVariable, iconoDe } from "./mapa.jsx";
import { useExamen } from "./simulacro.jsx";
import { registroSimulado } from "../../../dominio/medicion/simulacro.js";
import { Repeticion, RepetidasEnTelefono } from "./repetir.jsx";
import { Reglas } from "./reglas.jsx";
import { Observaciones } from "./observa.jsx";
import { VariablesSinUso } from "./usar.jsx";
import { Condiciones, formula } from "./ranura.jsx";

const CARAS = [{ id: "llenado", nombre: "Prueba de llenado" }, { id: "idiomas", nombre: "Idiomas" }, { id: "archivo", nombre: "XLSForm" }];

/** Una respuesta como se lee en el formulario: de una opción, su texto. */
const decir = (e, id, x) => { const v = [...e.variables, ...(e.repeticiones ?? []).flatMap((r) => r.preguntas)].find((y) => y.id === id); return v?.clase === "opciones" ? v.opciones.find((o) => o.valor === x)?.rotulo ?? String(x) : String(x); };
export function Formulario({ e, errores, sel, acciones: a }) {
  const mias = e.variables.filter((v) => !deOtraBase(e, v)), ajenas = e.variables.filter((v) => v.base); // lo que viene de otra base no se pregunta
  const u = usos(e), propios = usos(e, false), dentro = mias.filter((v) => u.get(v.id).length), conSitio = mias.filter((v) => u.get(v.id).length || v.seccion), fuera = mias.filter((v) => !conSitio.includes(v)), vacias = (e.secciones ?? []).filter((s) => !conSitio.some((v) => v.seccion === s.id));
  const { donde, iniciar } = useArrastre((id, d, lado) => (id.startsWith("s:") ? colocarSeccion(e, id.slice(2), d, lado) : colocar(e, id, d, lado)), a.colocar), arrastre = { donde, iniciar }, [cerradas, cerrar] = useSesion("formulario.cerradas", [], true), plegado = { cerradas, cerrar };
  const [lote, enLote] = useState(null), [texto, buscar] = useSesion("formulario.buscar", ""), k = e.variables.length > 16 ? clave(texto) : "", halladas = k ? mias.filter((v) => sel?.id === v.id || clave(`${v.pregunta} ${v.nombre} ${v.id} ${(v.opciones ?? []).map((o) => o.rotulo).join(" ")}`).includes(k)) : [], todasCerradas = (e.secciones ?? []).every((s) => cerradas.includes(s.id));
  const [control, abrirControl] = useState(null), lugar = enSuLugar(e), deControl = (al, v) => <FilasDeControl e={e} lista={lugar(al, v.id)} abierto={control} abrir={abrirControl} />;
  const preguntaAbierta = (seccion) => { const l = conLugar(e).filter((v) => (v.seccion ?? null) === (seccion ?? null)), de = l.at(-1); abrirControl(anadirControl("texto", seccion && de ? { al: "tras", de: de.id } : { al: "final" })); };
  const lista = (vs) => vs.map((v) => <Pregunta key={v.id} antes={deControl("antes", v)} tras={deControl("tras", v)} arrastre={arrastre} e={e} v={v} abierta={sel?.id === v.id} usos={u.get(v.id)} propios={propios.get(v.id)} acciones={a} />);
  const [cara, ver] = useSesion("formulario.cara", "llenado", true), [crudas, poner] = useSesion("formulario.prueba", {}), r = conResumenes(e, crudas), [archivo, abrir] = useState(null), [idioma, enCual] = useSesion("formulario.verEn", ""), ei = enIdioma(e, idioma);
  // Una cita muestra lo que ya se respondió, como en Kobo
  const et = conCitas(ei, (id) => (r[id] === undefined || r[id] === "" ? nombreCitado(ei, id) : decir(ei, id, r[id]))), sinLugar = citasSinLugar(e);
  // La pregunta que se edita a la izquierda queda a la vista en la prueba de llenado
  const vista = useRef(null), abierta = sel?.tipo === "v" ? sel.id : control;
  useEffect(() => { const caja = vista.current, q = abierta && caja?.querySelector(`[data-llenado="${abierta}"]`); if (!q || getComputedStyle(caja).overflowY !== "auto") return; caja.scrollTop += q.getBoundingClientRect().top - caja.getBoundingClientRect().top - 48; }, [abierta, cara]);
  useEffect(() => { const s = abierta && e.variables.find((v) => v.id === abierta)?.seccion; if (s && cerradas.includes(s)) cerrar(cerradas.filter((x) => x !== s)); }, [abierta]); // la pregunta elegida no queda dentro de una sección contraída
  const hojas = errores.length ? null : xlsform(e, hoyIso().replaceAll("-", ""));
  return <div className="constructor__formulario">
    <section aria-label="Preguntas"><header><h2>{contar(dentro.filter((v) => !esAuto(v) && v.clase !== "calculada" && !v.resume).length, "pregunta", "preguntas")}</h2><div className="botones"><TraerPreguntas e={e} alLeer={abrir} />{mias.length > 3 && !lote && <Boton icono={ListChecks} onClick={() => { a.elegir(null); enLote("todas"); }}>Elegir varias</Boton>}<Boton icono={Plus} onClick={() => { enLote(null); a.nuevaSeccion(); }}>Sección</Boton><NuevaVariable e={e} a={a} texto="Pregunta" abierta={() => preguntaAbierta()} /></div></header>
      {archivo && <PreguntasLeidas key={archivo.archivo} e={e} {...archivo} cerrar={() => abrir(null)} />}
      {lote ? <EnLote e={e} soloSueltas={lote === "sueltas"} cerrar={() => enLote(null)} /> : <>
      {e.variables.length > 16 && <div className="formulario__barra"><label className="buscar"><Search size={16} aria-hidden /><input type="search" aria-label="Buscar en las preguntas" placeholder="Buscar pregunta u opción" value={texto} onChange={(x) => buscar(x.target.value)} /></label>
        {!k && (e.secciones?.length ?? 0) > 1 && <Boton tipo="enlace" onClick={() => cerrar(todasCerradas ? [] : e.secciones.map((s) => s.id))}>{todasCerradas ? "Expandir secciones" : "Contraer secciones"}</Boton>}{k && <span className="apagado" role="status">{halladas.length ? contar(halladas.length, "pregunta", "preguntas") : "Ninguna coincide"}</span>}</div>}
      {k ? <ol>{halladas.map((v) => <Pregunta key={v.id} e={e} v={v} abierta={sel?.id === v.id} usos={u.get(v.id)} propios={propios.get(v.id)} acciones={a} />)}</ol> : <>
      {!archivo && !k && <>{e.indicadores.length > 0 && <VariablesSinUso e={e} elegir={() => { a.elegir(null); enLote("sueltas"); }} />}<Observaciones e={e} abrir={a.elegir} /></>}
      <ol className={cx(donde && "lista--arrastre")}>{bloques(e, conSitio).map((b) => (b.seccion ? <Seccion key={b.seccion.id} abierta={preguntaAbierta} plegado={plegado} arrastre={arrastre} e={e} s={b.seccion} acciones={a} otras={dentro.filter((v) => v.clase !== "codigo" && v.seccion !== b.seccion.id)}><ol>{lista(b.variables)}</ol></Seccion> : lista(b.variables)))}
        {vacias.map((s) => <Seccion key={s.id} plegado={plegado} arrastre={arrastre} e={e} s={s} acciones={a} otras={dentro.filter((v) => v.clase !== "codigo")}><p className="apagado">Sin preguntas. No entra al formulario.</p></Seccion>)}</ol>
      {!archivo && !e.indicadores.length && <VariablesSinUso e={e} />}
      {fuera.length > 0 && <><h3>Fuera del formulario</h3><p className="apagado">No las usa ningún indicador ni cruce. Para preguntarlas, ábrelas y marca "Incluir en el formulario".</p><ol>{fuera.map((v) => <Pregunta key={v.id} e={e} v={v} abierta={sel?.id === v.id} usos={[]} acciones={a} />)}</ol></>}
      {ajenas.length > 0 && <p className="formulario__ajenas"><Link2 size={16} aria-hidden /><span>{(e.bases ?? []).map((b) => `De ${b.nombre}: ${enLista(ajenas.filter((v) => v.base === b.id).map(nombreVariable))}`).join(". ")}. No se preguntan aquí.</span></p>}
      </>}</>}
      <Reglas e={e} dentro={dentro} acciones={a} /><Control e={e} abierto={control} abrir={abrirControl} /></section>
    <section aria-label="Formulario de Kobo" className={cx(cara === "llenado" && "vista-fija")}><header><Segmentado rotulo="Vista del formulario" opciones={CARAS} valor={cara} alElegir={ver} /><div className="botones"><Boton icono={FileText} disabled={!hojas} title={hojas ? undefined : `${errores[0].texto}.`} onClick={() => bajar(`cuestionario-${idDesde(e.nombre)}.docx`, escribirCuestionario(cuestionario(cara === "llenado" ? ei : e), { hoy: hoyIso(), aspecto: e.informe?.aspecto, ejemplo: e.ejemplo }), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}>Cuestionario en Word</Boton><Boton tipo="principal" icono={Download} motivo={errores[0] && `${errores[0].texto}.`} onClick={() => bajar(`formulario-${idDesde(e.nombre)}.xlsx`, escribirXlsx(hojas))}>Descargar XLSForm</Boton></div></header>
      {cara === "llenado" ? <div className="llenado" ref={vista} tabIndex={-1}><div>{ei !== e || e.idiomas?.length ? <p className="llenado__idioma"><VerEnIdioma e={e} valor={ei === e ? "" : idioma} alElegir={enCual} rotulo="Idioma de la prueba de llenado" /></p> : null}{sinLugar.length > 0 && <div className="llenado__citas">{sinLugar.map((c) => <p key={`${c.texto} ${c.cita}`}>"{c.texto}" cita una respuesta que no entra al formulario. En su lugar dirá {c.cita}.</p>)}</div>}<Telefono e={et} preguntas={dentro.map((v) => variableDe(et, v.id))} r={r} poner={poner} elegida={abierta} /></div><Papeles e={e} r={r} poner={poner} /></div>
        : cara === "idiomas" ? <Idiomas e={e} />
        : !hojas ? <ul className="errores">{errores.map((x) => <li key={x.texto}>{x.texto}.</li>)}</ul>
          : hojas.map((h) => <div key={h.nombre} className="tabla-caja tabla-caja--libre hoja-xls" tabIndex={0} role="region" aria-label={`Hoja ${h.nombre}`}><h3><code>{h.nombre}</code></h3><table className="tabla tabla--codigo"><thead><tr>{h.filas[0].map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{h.filas.slice(1).map((f, k) => <tr key={k}>{f.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>)}
    </section>
  </div>;
}

/** Grupo de preguntas con su nombre y la condición que lo abre. */
function Seccion({ e, s, otras, acciones: a, arrastre, plegado, abierta, children }) {
  const n = nombreSeccion(s), { cerradas, cerrar } = plegado, cerrada = cerradas.includes(s.id), preguntas = e.variables.filter((v) => v.seccion === s.id).length, repite = seRepiteEn(e, s), pantalla = enUnaPantalla(e, s), nueva = a.abrir === `seccion:${s.id}`;
  const [editada, editar] = useState(nueva || !s.nombre.trim()), abrir = (si) => { editar(si); if (si && cerrada) cerrar(cerradas.filter((x) => x !== s.id)); };
  useEffect(() => { if (nueva) editar(true); }, [nueva]);
  const apoyo = [preguntas ? contar(preguntas, "pregunta", "preguntas") : "Sin preguntas", saltosDe(s).length > 0 && soloSi(e, s), enTabla(e, s) ? "En una tabla" : pantalla && "En una pantalla"].filter(Boolean).join(". ");
  return <li className={cx("seccion", claseArrastre(arrastre.donde, `s:${s.id}`))} data-fila={`s:${s.id}`}>{arrastre.donde?.destino === `s:${s.id}` && arrastre.donde.motivo && <Motivo texto={arrastre.donde.motivo} />}
    <div className="seccion__cabeza"><Asa alIniciar={arrastre.iniciar(`s:${s.id}`)} /><Boton tipo="icono" className="seccion__plegar" aria-expanded={!cerrada} aria-label={`${cerrada ? "Expandir" : "Contraer"} la sección ${n}`} title={cerrada ? "Expandir" : "Contraer"} onClick={() => cerrar(cerrada ? cerradas.filter((x) => x !== s.id) : [...cerradas, s.id])}>{cerrada ? <ChevronRight size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}</Boton>
      <button type="button" className="seccion__titulo" aria-expanded={editada && !cerrada} title="Editar la sección" onClick={() => abrir(!editada || cerrada)}><span>{n}</span><small>{apoyo}</small></button>
      <div className="seccion__botones">{[-1, 1].map((p) => { const m = moverSeccion(e, s.id, p).motivo, t = `${p < 0 ? "Subir" : "Bajar"} la sección ${n}`; return <Boton key={p} tipo="icono" disabled={Boolean(m)} title={m || t} aria-label={t} onClick={() => a.moverSeccion(s.id, p)}>{p < 0 ? <ArrowUp size={16} aria-hidden /> : <ArrowDown size={16} aria-hidden />}</Boton>; })}</div></div>
    {!cerrada && <>{editada && <div className="seccion__editor"><Campo rotulo="Nombre de la sección"><input type="text" value={s.nombre} autoFocus={nueva} onFocus={a.yaAbierta} onChange={(x) => a.seccion(s.id, { nombre: x.target.value })} /></Campo>
      <p className="frase">Se abre <Condiciones e={e} de={s} saltos={saltosDeSeccion(e, s.id)} rotulo={`Condición de la sección ${n}`} alCambiar={({ si, ademas, abren }) => a.seccion(s.id, { si, ademas, abren })} /></p>
      <label className="casilla"><input type="checkbox" checked={pantalla} disabled={repite} title={repite ? "La sección tiene preguntas que se repiten" : undefined} onChange={(x) => a.seccion(s.id, { pantalla: x.target.checked || undefined })} /><span>Todas sus preguntas en una pantalla{repite && <small>No se puede: tiene preguntas que se repiten</small>}</span></label>
      {pantalla && (s.tabla || filasDeTabla(e, s).length > 0) && <label className="casilla"><input type="checkbox" checked={Boolean(s.tabla)} onChange={(x) => a.seccion(s.id, { tabla: x.target.checked || undefined })} /><span>En una tabla, con una columna por respuesta{s.tabla && !enTabla(e, s) && <small>Por ahora van una debajo de otra: hacen falta dos preguntas o más, con las mismas respuestas y sin condición</small>}</span></label>}
      <Boton icono={Trash2} title="Sus preguntas se conservan" onClick={() => a.retirarSeccion(s)}>Quitar sección</Boton></div>}
    {children}
    <NuevaVariable e={e} a={a} abierta={abierta && (() => abierta(s.id))} seccion={s.id} texto="Pregunta" clase="boton boton--borde boton--compacto" existentes={otras} /></>}</li>;
}

const Motivo = ({ texto }) => <p className="fila__motivo">{texto}</p>;
function Pregunta({ antes, tras, ...x }) { return <>{antes}<Reactivo {...x} />{tras}</>; }
/** Para qué se usa una pregunta. Varios indicadores se cuentan, para que la fila no crezca. */
const paraQue = (u) => { const l = u.filter((x) => x.tipo === "indicador"), otros = u.filter((x) => x.tipo !== "indicador").map((x) => x.nombre); return [...(l.length > 1 ? [`${l.length} indicadores`] : l.map((x) => x.nombre)), ...(otros.length > 2 ? [otros[0], `y ${otros.length - 1} usos más`] : otros)].join(", ").replace(", y ", " y "); };
function Reactivo({ e, v, abierta, usos: u, propios, acciones: a, arrastre }) {
  const I = iconoDe(v), apoyo = v.clase === "calculada" ? `Calculada: ${formula(e, v)}` : v.resume ? resumenEnTexto(e, v) : esAuto(v) ? "Automático: no se pregunta" : !u.length ? "Sin uso: no entra al formulario" : v.si ? soloSi(e, v) : !propios?.length ? (e.indicadores.length ? "Sin indicador" : reglaDe(v)) : paraQue(u);
  return <li className={cx("reactivo", !u.length && "reactivo--suelto", abierta && "reactivo--abierto", claseArrastre(arrastre?.donde, v.id))} data-fila={arrastre && v.id}>
    {arrastre?.donde?.destino === v.id && arrastre.donde.motivo && <Motivo texto={arrastre.donde.motivo} />}
    <div className="reactivo__fila">{arrastre && <Asa alIniciar={arrastre.iniciar(v.id)} />}<button type="button" className="reactivo__texto" aria-expanded={abierta} onClick={() => a.elegir(abierta ? null : { tipo: "v", id: v.id })}><I size={16} aria-hidden /><span>{v.clase === "calculada" || v.resume ? v.nombre || "Resumen sin nombre" : esAuto(v) ? nombreVariable(v) : enCitas(v.pregunta, (id) => nombreCitado(e, id)) || "Sin pregunta"}<small>{apoyo}</small></span></button>
      {[-1, 1].map((p) => { const m = motivoMover(e, v.id, p), t = `${p < 0 ? "Subir" : "Bajar"} ${nombreVariable(v)}`; return <Boton key={p} tipo="icono" disabled={Boolean(m)} title={m || t} aria-label={t} onClick={() => a.mover(v.id, p)}>{p < 0 ? <ArrowUp size={16} aria-hidden /> : <ArrowDown size={16} aria-hidden />}</Boton>; })}</div>
    {abierta && <EditorVariable e={e} v={v} acciones={a} />}{repeticionesDe(e).filter((r) => r.veces === v.id).map((r) => <Repeticion key={r.id} e={e} r={r} acciones={a} />)}</li>;
}

/** El registro de prueba, con la forma de uno ya llevado al estándar. */
const registro = (e, r) => ({ codigo: "prueba", valores: Object.fromEntries(Object.entries(r).map(([id, x]) => { const v = variableDe(e, id); return [id, v ? aDato(v, x) : x]; })) });
function Telefono({ e, preguntas, r, poner, elegida }) {
  const lugar = enSuLugar(e), toca = (x) => !condicionesDe(e, x).length || corresponde(e, registro(e, r), x) === true, datos = (al, v) => <EnTelefono lista={lugar(al, v?.id).filter((c) => toca({ ...c, seccion: v?.seccion }))} r={r} responder={responder} />;
  const hacen = preguntas.filter((v) => v.clase !== "calculada" && !v.resume && !esAuto(v)), visibles = hacen.filter((v) => (!condicionesDe(e, v).length || corresponde(e, registro(e, r), v) === true)), responder = (id, x) => { const y = { ...r, [id]: x }; for (const v of e.variables) if (v.segun === id && y[v.id] !== undefined) y[v.id] = String(y[v.id]).split(" ").filter((z) => opcionesPara(e, v, y).some((o) => o.valor === z)).join(" ") || undefined; poner(y); }, orden = preguntas.map((v) => v.id);
  const si = consentimientoDe(e), sigue = !si || r[si.id] === "si", inicio = lugar("inicio"), antes = inicio.slice(0, si ? inicio.indexOf(si) + 1 : 0);
  const choca = (v) => vigentes(e).filter((x) => { const [a, b] = enRegla(x); return v.id === (orden.indexOf(a) > orden.indexOf(b) ? a : b) && coherente(e, registro(e, r), x) === false; }); // en Kobo, la restricción va en la segunda de las dos
  return <div className="telefono" role="group" aria-label="Prueba de llenado"><h3>{e.nombre}</h3><EnTelefono lista={antes} r={r} responder={responder} />{!sigue && r[si.id] === "no" && <p className="apagado">El formulario termina aquí.</p>}{sigue && <><EnTelefono lista={inicio.filter((c) => !antes.includes(c))} r={r} responder={responder} />{bloques(e, hacen).map((b) => <Fragment key={b.seccion?.id ?? b.variables[0].id}>{b.seccion && b.variables.some((v) => visibles.includes(v)) && <h4>{nombreSeccion(b.seccion)}</h4>}{enTabla(e, b.seccion) ? <>{b.variables.some((v) => visibles.includes(v)) && <TablaEnTelefono e={e} l={b.variables.filter((v) => visibles.includes(v))} r={r} responder={responder} elegida={elegida} />}{b.variables.map((v) => <Fragment key={v.id}>{datos("antes", v)}{datos("tras", v)}</Fragment>)}</> : b.variables.map((v) => <Fragment key={v.id}>{datos("antes", v)}{visibles.includes(v) && <><fieldset data-llenado={v.id} className={cx(v.id === elegida && "telefono__elegida")}><legend>{v.pregunta || "Sin pregunta"}</legend>{ayudaDe(e, v) && <p className="apagado">{ayudaDe(e, v)}</p>}
    {v.opciones && !opcionesPara(e, v, r).length ? <p className="apagado">Aparecen al responder "{nombreVariable(variableDe(e, v.segun))}".</p> : v.clase === "opciones" && v.opciones.length > LISTA_LARGA ? <select aria-label={v.pregunta || nombreVariable(v)} value={r[v.id] ?? ""} onChange={(x) => responder(v.id, x.target.value || undefined)}><option value="">Elegir</option>{opcionesPara(e, v, r).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo || "Sin texto"}</option>)}</select>
      : v.clase === "opciones" ? opcionesPara(e, v, r).map((o) => <label key={o.valor} className="casilla"><input type="radio" name={`prueba-${v.id}`} checked={r[v.id] === o.valor} onChange={() => responder(v.id, o.valor)} /><span>{o.rotulo || "Sin texto"}</span></label>)
      : v.clase === "multiple" ? <Varias v={v} ver={opcionesPara(e, v, r)} valor={r[v.id]} alCambiar={(x) => responder(v.id, x)} />
      : esFecha(v) ? <><CampoFecha aria-label={v.pregunta || nombreVariable(v)} valor={r[v.id]} alCambiar={(n) => responder(v.id, n ?? undefined)} />{typeof r[v.id] === "number" && !admite(v, r[v.id]) && <p className="falta">Elige {reglaNumero(v)}.</p>}</>
      : v.clase === "entero" ? <><CampoNumero aria-label={v.pregunta || nombreVariable(v)} valor={r[v.id]} alCambiar={(n) => responder(v.id, n)} unidad={v.unidad} />{typeof r[v.id] === "number" && !admite(v, r[v.id]) && <p className="falta">Escribe {reglaNumero(v)}.</p>}</>
        : <input type="text" aria-label={v.pregunta || nombreVariable(v)} value={r[v.id] ?? ""} onChange={(x) => responder(v.id, x.target.value)} />}{laQuePide(v) && String(r[v.id] ?? "").split(" ").includes(laQuePide(v).valor) && <label className="telefono__cual"><span>{preguntaDe(e, laQuePide(v))}</span><input type="text" value={r[campoDe(e, v)] ?? ""} onChange={(x) => responder(campoDe(e, v), x.target.value)} /></label>}{choca(v).map((x) => <p key={x.id} className="falta">{mensajeDe(e, x)}</p>)}</fieldset><RepetidasEnTelefono e={e} v={v} r={r} responder={responder} /></>}{datos("tras", v)}</Fragment>)}</Fragment>)}{datos("final")}</>}</div>;
}
/** Preguntas con las mismas respuestas: una columna por respuesta, como las muestra Kobo. */
function TablaEnTelefono({ e, l, r, responder, elegida }) {
  const ops = l[0].opciones, ayudas = [...new Set(l.map((v) => ayudaDe(e, v)).filter(Boolean))];
  return <div className="telefono__tabla" style={{ "--n": ops.length }}>{ayudas.map((t) => <p key={t} className="apagado">{t}</p>)}<div className="telefono__columnas" aria-hidden>{ops.map((o) => <span key={o.valor}>{o.rotulo || "Sin texto"}</span>)}</div>
    {l.map((v) => <fieldset key={v.id} data-llenado={v.id} className={cx(v.id === elegida && "telefono__elegida")}><legend>{v.pregunta || "Sin pregunta"}</legend><div className="telefono__columnas">{ops.map((o) => <label key={o.valor} title={o.rotulo}><input type="radio" aria-label={o.rotulo} name={`prueba-${v.id}`} checked={r[v.id] === o.valor} onChange={() => responder(v.id, o.valor)} /></label>)}</div></fieldset>)}</div>;
}
/** Lo que haría este registro en cada indicador. */
function Papeles({ e, r, poner }) {
  const fallas = useExamen(e), simular = (i, hace) => { const x = registroSimulado(e, Math.floor(Math.random() * 1e6), i, hace); if (x) poner({ ...x, ...(consentimientoDe(e) && { [consentimientoDe(e).id]: "si" }) }); };
  return <div className="papeles"><h3>Efecto de este registro</h3><ul>{e.indicadores.map((i) => { const b = baseQueUsa(e, i); if (b) return <li key={i.id}><span>{nombreIndicador(i)}</span><span className="apagado">Depende de {b.nombre}</span></li>; const p = papelEnTexto(e, registro(e, r), i); return <li key={i.id}><span>{nombreIndicador(i)}</span><div className="papeles__fila"><b className={`papel papel--${p.clase}`}>{p.texto}</b>{porCondiciones(i) && p.texto !== "Suma" && p.clase !== "pendiente" && !fallas.some((x) => x.indicador === i.id && /^Ning/.test(x.texto)) && <Boton tipo="enlace" aria-label={`Ver caso que suma en ${nombreIndicador(i)}`} onClick={() => simular(i, "suma")}>Ver caso que suma</Boton>}</div></li>; })}</ul>{fallas.length > 0 && <div className="aviso aviso--medio aviso--lista"><p>En registros simulados:</p><ul>{fallas.map((x) => <li key={x.texto}>{x.texto}.</li>)}</ul></div>}<div className="botones"><Boton icono={Dices} onClick={() => simular(null)}>Llenar al azar</Boton><Boton tipo="enlace" onClick={() => poner({})}>Vaciar respuestas</Boton></div></div>;
}
