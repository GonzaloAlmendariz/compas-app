import { opcionesPara } from "../../dominio/medicion/listas.js";
import { juntas, laQuePide, partes, preguntaDe } from "../../dominio/medicion/especificar.js";
import { FileImage, PencilLine, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { esAuto, esFecha, medicionesPara, primeraMedicion, fijosEnTexto, identificacion, nombreSeccion, nombreVariable, reglaConCodigos, enunciado, admite, reglaNumero, medicionAparte } from "../../dominio/medicion/estandar.js";
import { comoTexto, incluyeOtro, juntarVarias, leer } from "../../dominio/medicion/ordenar.js";
import { coherente, enRegla, mensajeDe, vigentes } from "../../dominio/medicion/reglas.js";
import { CampoEdad, correspondeAdentro } from "./constructor/repetir.jsx";
import { enBase, nombreRepeticion, resumenEnTexto } from "../../dominio/medicion/repeticiones.js";
import { conTablas, paraEdades, vecesEn, avisoDe, blancosDe, crearTranscripcion, guardarRegistro, porResponder, quitarRegistro, registroDe, tablasDe } from "../../dominio/medicion/transcripcion.js";
import { bloques } from "../../dominio/medicion/xlsform.js";
import { clave, limpio } from "../../dominio/util.js";
import { useSesion } from "../../estado/sesion.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, CampoNumero, Encabezado, cx } from "../../ui/piezas.jsx";
import { Varias } from "../../ui/varias.jsx";

const VACIO = { respuestas: {}, enBlanco: [], documento: "", fila: null, repetidas: {} }, OTRA = "=otra";

/** Nombre y medición de la nueva transcripción. */
export function NuevaTranscripcion({ e, libres, ir, cerrar }) {
  const [n, poner] = useState(() => { const hay = e.fuentes.filter((f) => f.transcripcion).length; return { nombre: `Documentos transcritos${hay ? ` ${hay + 1}` : ""}`, medicion: primeraMedicion(e), pedido: "" }; }), falta = !limpio(n.nombre) ? "Falta el nombre" : e.fuentes.some((f) => clave(f.nombre) === clave(n.nombre)) ? "Ya hay una fuente con ese nombre" : "";
  const prevista = libres.find((q) => q.id === n.pedido);
  const crear = () => { const f = crearTranscripcion(e, { ...n, pedido: prevista, fecha: hoyIso() }); cambiarEstudio((s) => ({ fuentes: [...s.fuentes, f], ...(prevista && { pedidos: s.pedidos.map((p) => (p.id === prevista.id ? { ...p, fuente: f.id } : p)) }) }), `"${f.nombre}" lista para transcribir`); cerrar(); ir("fuentes", f.id); };
  return (
    <form className="previa" aria-label="Nueva transcripción" onSubmit={(x) => { x.preventDefault(); if (!falta) crear(); }}>
      <h3>Transcripción de documentos</h3><p>Cada documento se registra con las preguntas del formulario. Lo que no encaje en el estándar pasa a Revisión.</p>
      <div className="rejilla rejilla--justa">{libres.length > 0 && <Campo rotulo="Fuente prevista"><select value={n.pedido} onChange={(x) => { const q = libres.find((y) => y.id === x.target.value); poner({ ...n, pedido: x.target.value, ...(q && { nombre: q.nombre, medicion: q.medicion }) }); }}><option value="">Ninguna</option>{libres.map((q) => <option key={q.id} value={q.id}>{q.nombre}{q.responsable && `, ${q.responsable}`}</option>)}</select></Campo>}<Campo rotulo="Nombre de la transcripción"><input type="text" autoFocus value={n.nombre} onChange={(x) => poner({ ...n, nombre: x.target.value })} /></Campo>
        <Campo rotulo="Medición de los documentos"><select value={n.medicion} onChange={(x) => poner({ ...n, medicion: x.target.value })}>{medicionesPara(e, n.medicion).map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></Campo></div>
      <div className="botones"><Boton type="submit" tipo="principal" motivo={falta}>Empezar</Boton><Boton onClick={cerrar}>Cancelar</Boton></div>
    </form>
  );
}

export function Transcripcion({ e, f, ir }) {
  const [t, poner] = useSesion(`transcripcion.${f.id}`, VACIO, true), [persona, firmar] = useSesion("transcripcion.persona", e.revisor, true), [docs, ponerDocs] = useState([]), [cual, elegir] = useState(0), form = useRef(null), entrada = useRef(null);
  const { enBlanco, fila, repetidas = {} } = t, { respuestas: r, calculadas } = conTablas(e, t.respuestas, repetidas), id = identificacion(e), tocan = porResponder(e, r, f), sin = tocan.filter((v) => limpio(r[v.id]) === "" && !enBlanco.includes(v.id) && v !== id), registro = registroDe(e, r, f), codigo = leer(id, r[id.id] ?? "").valor;
  const repetida = codigo ? f.filas.findIndex((x, i) => i !== fila && leer(id, x[id.id]).valor === codigo) : -1, falta = !persona.trim() ? "Falta la persona que transcribe" : !esAuto(id) && limpio(r[id.id]) === "" ? "Falta el código" : "";
  const responder = (v, x) => poner({ ...t, respuestas: { ...t.respuestas, [v.id]: x }, enBlanco: enBlanco.filter((y) => y !== v.id) }), primero = () => setTimeout(() => form.current?.querySelector(".transcribir__fila :is(input, select)")?.focus(), 0);
  const blanco = (v, si) => poner({ ...t, respuestas: { ...t.respuestas, [v.id]: "" }, enBlanco: si ? [...enBlanco, v.id] : enBlanco.filter((y) => y !== v.id) });
  const guardar = () => {
    cambiarEstudio((s) => guardarRegistro(s, s.fuentes.find((x) => x.id === f.id), { respuestas: t.respuestas, repetidas, enBlanco, documento: t.documento || docs[cual]?.nombre || "", persona, fecha: hoyIso(), fila }), `${limpio(r[id.id]) || "Registro"} ${fila === null ? "registrado" : "corregido"}`);
    poner(VACIO); if (fila === null && cual < docs.length - 1) elegir(cual + 1); primero(); form.current?.scrollIntoView?.({ block: "nearest" });
  };
  const editar = (i) => { poner({ respuestas: Object.fromEntries(Object.entries(f.filas[i]).filter(([k, x]) => x !== "" && !k.startsWith("rep:"))), enBlanco: blancosDe(e, f, i), documento: f.transcripcion?.[i]?.documento ?? "", repetidas: tablasDe(e, f.filas[i]), fila: i }); primero(); };
  const quitar = (i) => { cambiarEstudio((s) => quitarRegistro(s, s.fuentes.find((x) => x.id === f.id), i), `${limpio(f.filas[i][id.id]) || "Registro"} retirado`); if (fila !== null) poner(VACIO); };
  const abrir = (l) => { const n = [...l].map((a) => ({ nombre: a.name, url: URL.createObjectURL(a), imagen: a.type.startsWith("image/") })); ponerDocs([...docs, ...n]); if (!docs.length) elegir(0); };
  const actuales = useRef(docs); actuales.current = docs;
  useEffect(() => () => actuales.current.forEach((d) => URL.revokeObjectURL(d.url)), []);
  const chocan = (v) => vigentes(e).filter((x) => { const [a, b] = enRegla(x), orden = tocan.map((y) => y.id); return v.id === (orden.indexOf(a) > orden.indexOf(b) ? a : b) && coherente(e, registro, x) === false; });
  return (
    <div className="vista">
      <Encabezado titulo={f.nombre} detalle={`${[medicionAparte(f.medicion), ...fijosEnTexto(e, f), contar(f.filas.length, "registro", "registros")].filter(Boolean).join(", ")}`}><Boton onClick={() => ir("fuentes")}>Volver a Fuentes</Boton></Encabezado>
      <div className={cx("transcribir", docs.length > 0 && "transcribir--doble")}>
        {docs.length > 0 && <Documento d={docs[cual]} i={cual} n={docs.length} elegir={elegir} cerrar={() => { docs.forEach((d) => URL.revokeObjectURL(d.url)); ponerDocs([]); }} />}
        <form ref={form} className="bloque" aria-label="Registro" onSubmit={(x) => { x.preventDefault(); if (!falta) guardar(); }}>
          <div className="bloque__titulo bloque__titulo--accion"><h2>{fila === null ? `Registro ${f.filas.length + 1}` : `Corrección de ${limpio(f.filas[fila]?.[id.id])}`}</h2>
            <input ref={entrada} type="file" hidden aria-label="Documentos para transcribir" accept="image/*,application/pdf" multiple onChange={(x) => { if (x.target.files.length) abrir(x.target.files); x.target.value = ""; }} /><Boton icono={FileImage} onClick={() => entrada.current.click()}>Abrir documentos</Boton></div>
          {bloques(e, tocan).map((b) => <Fragment key={b.seccion?.id ?? b.variables[0].id}>{b.seccion && <h3 className="transcribir__seccion">{nombreSeccion(b.seccion)}</h3>}
            {b.variables.map((v) => <Fragment key={v.id}><Pregunta e={e} v={v} ver={limpio(r[v.segun]) === "" ? v.opciones : opcionesPara(e, v, registro.valores)} resumen={v.resume && resumenEnTexto(e, v)} calculada={calculadas.includes(v.id)} x={r[v.id]} vacia={enBlanco.includes(v.id)} esCodigo={v === id} responder={responder} blanco={blanco} avisos={[avisoDe(v, r[v.id]), ...(v === id && repetida >= 0 ? [`Ya está en el registro ${repetida + 1}. Quedará como repetido`] : []), ...chocan(v).map((y) => mensajeDe(e, y))].filter(Boolean)} />
              {enBase(e).filter((g) => g.veces === v.id).map((g) => <TablaRepetida key={g.id} g={g} respuestas={paraEdades(e, g, r)} n={vecesEn(e, g, r)} filas={repetidas[g.id] ?? []} alCambiar={(l) => poner({ ...t, repetidas: { ...repetidas, [g.id]: l } })} />)}</Fragment>)}</Fragment>)}
          <div className="rejilla rejilla--justa transcribir__pie"><Campo rotulo="Documento" nota="Folio, número o nombre del archivo"><input type="text" value={t.documento} placeholder={docs[cual]?.nombre} onChange={(x) => poner({ ...t, documento: x.target.value })} /></Campo><Campo rotulo="Persona que transcribe"><input type="text" value={persona} onChange={(x) => firmar(x.target.value)} /></Campo></div>
          {sin.length > 0 && Object.keys(r).length > 0 && <p className="apagado">{sin.length === 1 ? "1 pregunta sin respuesta irá" : `${sin.length} preguntas sin respuesta irán`} a Revisión. <Boton tipo="enlace" onClick={() => poner({ ...t, enBlanco: [...enBlanco, ...sin.map((v) => v.id)] })}>Marcar en blanco en el documento</Boton></p>}
          <div className="botones"><Boton type="submit" tipo="principal" motivo={falta}>{fila === null ? "Guardar y seguir" : "Guardar corrección"}</Boton>{(fila !== null || Object.keys(r).length > 0) && <Boton onClick={() => { poner(VACIO); primero(); }}>{fila === null ? "Vaciar" : "Cancelar"}</Boton>}</div>
        </form>
      </div>
      {f.filas.length > 0 && <section className="bloque" aria-label="Registros transcritos"><div className="bloque__titulo"><h2>Registros transcritos</h2></div>
        <table className="tabla tabla--apila"><thead><tr><th scope="col">Código</th><th scope="col">Documento</th><th scope="col">Transcribió</th><th scope="col"><span className="oculto">Acciones</span></th></tr></thead><tbody>
          {f.filas.map((x, i) => [x, i]).reverse().slice(0, 100).map(([x, i]) => { const m = f.transcripcion?.[i], c = limpio(x[id.id]) || `Registro ${i + 1}`; return <tr key={i} className={cx(i === fila && "es-actual")}><td><b>{c}</b></td><td data-r="Documento">{m?.documento || <span className="apagado">Sin indicar</span>}</td><td data-r="Transcribió">{m ? `${m.persona}, ${fecha(m.fecha)}` : ""}</td><td><div className="botones botones--fila"><Boton tipo="icono" aria-label={`Corregir la transcripción de ${c}`} title="Corregir la transcripción" onClick={() => editar(i)}><PencilLine size={16} aria-hidden /></Boton><Boton tipo="icono" aria-label={`Quitar ${c}`} title="Quitar el registro" onClick={() => quitar(i)}><Trash2 size={16} aria-hidden /></Boton></div></td></tr>; })}
        </tbody></table>{f.filas.length > 100 && <p className="apagado">Se muestran los últimos 100. Todos están en Registros.</p>}</section>}
    </div>
  );
}

/** Una fila por cada integrante, como en el cuestionario en papel. */
function TablaRepetida({ g, respuestas, n, filas, alCambiar }) {
  const poner = (k, id, x) => alCambiar(Array.from({ length: Math.max(n, filas.length) }, (_, j) => (j === k ? { ...filas[j], [id]: x } : filas[j] ?? {}))), uno = nombreRepeticion(g).replace(/^./, (x) => x.toUpperCase());
  return !n ? null : <div className="tabla-caja tabla-caja--libre" tabIndex={0} role="region" aria-label={`Respuestas por cada ${nombreRepeticion(g)}`}><table className="tabla"><thead><tr><th scope="col">{uno}</th>{g.preguntas.map((p) => <th key={p.id} scope="col">{p.pregunta}</th>)}</tr></thead><tbody>
    {Array.from({ length: n }, (_, k) => <tr key={k}><th scope="row">{k + 1}</th>{g.preguntas.map((p) => { const x = filas[k]?.[p.id], rotulo = `${nombreVariable(p)}, ${k + 1}`; const toca = correspondeAdentro(g, filas[k], p, respuestas); if (toca !== true && limpio(x) === "") return <td key={p.id} className="apagado">{toca === false && "No corresponde"}</td>; return <td key={p.id}>{p.clase === "multiple" ? <Varias v={p} nombre={rotulo} valor={x} alCambiar={(y) => poner(k, p.id, y || undefined)} /> : p.opciones ? <select aria-label={rotulo} value={x ?? ""} onChange={(y) => poner(k, p.id, y.target.value || undefined)}><option value="">Elegir</option>{p.opciones.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select>
      : p.nace ? <CampoEdad p={p} respuestas={respuestas} aria-label={rotulo} valor={x} onChange={(y) => poner(k, p.id, y)} />
      : <><CampoNumero aria-label={rotulo} valor={x} alCambiar={(y) => poner(k, p.id, y)} unidad={p.unidad} />{typeof x === "number" && !admite(p, x) && <small className="tono--medio">Debe ser {reglaNumero(p)}</small>}</>}</td>; })}</tr>)}</tbody></table></div>;
}

function Pregunta({ e, v, ver, x: todo, resumen, calculada, vacia, esCodigo, responder, blanco, avisos }) {
  const cual = partes(v, todo, incluyeOtro), x = cual ? (v.clase === "opciones" ? laQuePide(v).rotulo : cual.antes) : todo, pide = laQuePide(v) && incluyeOtro(v, limpio(x)); // "Otro: cisterna" se escribe en dos campos
  const n = nombreVariable(v), conocida = v.clase === "opciones" && v.opciones.find((o) => o.rotulo === x), [libre, abrir] = useState(false), otra = libre || (v.clase === "opciones" && limpio(x) !== "" && !conocida);
  const marcar = <Boton tipo="enlace" aria-pressed={vacia} aria-label={`${n}: en blanco en el documento`} onClick={() => { abrir(false); blanco(v, !vacia); }}>{vacia ? "En blanco en el documento. Retirar" : "En blanco"}</Boton>;
  const campo = v.clase === "opciones" && !otra ? <select aria-label={n} value={x ?? ""} disabled={vacia} title={vacia ? "Marcada en blanco" : undefined} onChange={(y) => (y.target.value === OTRA ? abrir(true) : responder(v, y.target.value))}><option value="">Elegir</option>{v.opciones.filter((o) => ver.includes(o) || o.rotulo === x).map((o) => <option key={o.valor} value={o.rotulo}>{o.rotulo}</option>)}<option value={OTRA}>Otra respuesta</option></select>
    : v.clase === "multiple" ? <Varias v={v} valor={leer(v, x ?? "").valor ?? ""} alCambiar={(y) => responder(v, cual && incluyeOtro(v, y) ? juntas(juntarVarias(v, y.split(" ")), cual.texto) : juntarVarias(v, y.split(" ")))} />
      : esFecha(v) && (limpio(x) === "" || leer(v, x).valor !== undefined) ? <input type="date" aria-label={n} disabled={vacia} title={vacia ? "Marcada en blanco" : undefined} value={limpio(x) === "" ? "" : comoTexto(v, leer(v, x).valor)} onChange={(y) => responder(v, y.target.value)} />
      : <input type="text" aria-label={n} autoFocus={libre} inputMode={v.clase === "entero" ? "decimal" : undefined} autoComplete="off" disabled={vacia} title={vacia ? "Marcada en blanco" : undefined} value={x ?? ""} onChange={(y) => responder(v, y.target.value)} />;
  if (calculada) return <div className="transcribir__fila" role="group" aria-label={n}><div><b>{n}</b><small>{resumen}</small></div><div><b>{limpio(x) || "Falta una respuesta en la tabla"}</b></div><div /></div>;
  return (
    <div className="transcribir__fila" role="group" aria-label={n}>
      <div><b>{v.pregunta || n}</b>{resumen && <small>{resumen}</small>}{!v.opciones && <small>{reglaConCodigos(v)}{v.unidad && ` ${v.unidad}`}</small>}</div>
      <div>{campo}{pide && !otra && <Campo rotulo={preguntaDe(e, laQuePide(v))}><input type="text" autoComplete="off" value={cual?.texto ?? ""} onChange={(y) => responder(v, juntas(x, y.target.value))} /></Campo>}{otra && <Boton tipo="enlace" onClick={() => { abrir(false); responder(v, ""); }}>Elegir de la lista</Boton>}{avisos.map((a) => <small key={a} className="tono--medio">{a}</small>)}</div>
      <div>{!esCodigo && (vacia || limpio(x) === "") && marcar}</div>
    </div>
  );
}

function Documento({ d, i, n, elegir, cerrar }) {
  const [zoom, poner] = useState(1);
  return (
    <section className="bloque documento" aria-label="Documento">
      <div className="bloque__titulo bloque__titulo--accion"><div><h2>{d.nombre}</h2>{n > 1 && <p>{i + 1} de {n}</p>}</div><div className="botones">
        {n > 1 && <><Boton className="boton--compacto" disabled={!i} title={i ? undefined : "Es el primero"} onClick={() => elegir(i - 1)}>Anterior</Boton><Boton className="boton--compacto" disabled={i === n - 1} title={i === n - 1 ? "Es el último" : undefined} onClick={() => elegir(i + 1)}>Siguiente</Boton></>}
        {d.imagen && <><Boton tipo="icono" aria-label="Alejar" title="Alejar" onClick={() => poner(Math.max(1, zoom - 0.5))}><ZoomOut size={16} aria-hidden /></Boton><Boton tipo="icono" aria-label="Acercar" title="Acercar" onClick={() => poner(Math.min(4, zoom + 0.5))}><ZoomIn size={16} aria-hidden /></Boton></>}
        <Boton className="boton--compacto" onClick={cerrar}>Cerrar</Boton></div></div>
      <div className="documento__hoja" tabIndex={0} role="region" aria-label="Imagen del documento">{d.imagen ? <img src={d.url} alt={d.nombre} style={{ width: `${zoom * 100}%` }} /> : <iframe src={d.url} title={d.nombre} />}</div>
      <p className="apagado">El documento se ve solo mientras se transcribe. No se guarda en el estudio.</p>
    </section>
  );
}
