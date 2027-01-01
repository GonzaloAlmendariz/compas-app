// Un tablero propio: se ve, se presenta y se cambia en la misma pantalla. A la izquierda la hoja como queda y a la derecha los ajustes de lo elegido.
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChartBarStacked, ChartColumn, ChartBar, ChartLine, Copy, Hash, Pencil, Plus, Presentation, Table2, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { escribirTablero, presentacionDeTablero } from "../../datos/tablero-pptx.js";
import { FORMAS, MEDICION, REPARTO, SERIES, TIEMPO, cuadro, cuadroCon, cuentasDe, gruposPara } from "../../dominio/medicion/cuadros.js";
import { conOpciones, esNumero, nombreIndicador, nombreVariable, variableDe } from "../../dominio/medicion/estandar.js";
import { categoriasDe } from "../../dominio/medicion/indicador.js";
import { PASOS, filtrosDe } from "../../dominio/medicion/tablero.js";
import { COLUMNAS } from "../../dominio/medicion/tableros-guardados.js";
import { automatico, conCuadro, copiaDe, desdeAutomatico, enCuadro, llevar, mover, moverSeccion, nombreDeTablero, nombreLibre, sinCuadro } from "../../dominio/medicion/tableros.js";
import { cambiarEstudio, idNuevo } from "../../estado/tienda.js";
import { hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, CampoNumero, Dialogo, Encabezado, Panel, Vacio, cx } from "../../ui/piezas.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";
import { conMenu, copiar } from "../../ui/contextual.jsx";
import { bajar } from "../descargas.jsx";
import { tonos } from "./vista-informe.jsx";
import { Agregar } from "./agregar-cuadro.jsx";
import { Cuadro, enUnaLinea, sobreMarca } from "./cuadro.jsx";
import { Presentar } from "./presentar.jsx";
import { Filtro } from "./preguntas.jsx";

const PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation", archivo = (t) => `${t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tablero"}.pptx`;

/** Crea un tablero propio, desde el automático o en blanco. */
export function CrearTablero({ e, orden, op, cerrar, alCrear }) {
  const [nombre, poner] = useState(() => nombreLibre(e)), [de, elegir] = useState("automatico");
  const crear = () => { const id = idNuevo().slice(0, 8), secciones = de === "automatico" ? desdeAutomatico(automatico(e, orden, op), idNuevo) : [{ id: idNuevo(), titulo: "", columnas: 3, cuadros: [] }]; cambiarEstudio((x) => ({ tableros: [...(x.tableros ?? []), { id, nombre: nombre.trim(), secciones }] }), "Tablero creado"); cerrar(); alCrear(id); };
  return <Dialogo titulo="Tablero nuevo" alCerrar={cerrar} acciones={<><Boton onClick={cerrar}>Cancelar</Boton><Boton tipo="principal" motivo={nombre.trim() ? "" : "Falta el nombre"} onClick={crear}>Crear tablero</Boton></>}>
    <Campo rotulo="Nombre">{(p) => <input {...p} value={nombre} autoFocus onFocus={(x) => x.target.select()} onChange={(x) => poner(x.target.value)} />}</Campo>
    <fieldset className="opciones"><legend>Comienzo</legend>
      {[["automatico", "Con una copia del automático", "Trae todos los resultados. Quitas lo que no necesitas y cambias lo demás."], ["blanco", "En blanco", "Añades cada cuadro. Sirve para mostrar pocas cosas o armar una presentación."]].map(([id, n, d]) => <label key={id} className="opcion"><input type="radio" name="comienzo" checked={de === id} onChange={() => elegir(id)} /><span>{n}<span>{d}</span></span></label>)}</fieldset>
  </Dialogo>;
}

const ICONOS = { cifra: Hash, barras: ChartBar, columnas: ChartColumn, linea: ChartLine, apiladas: ChartBarStacked, tabla: Table2 };
/** Todo lo que se puede cambiar de un cuadro. Solo aparece lo que corresponde a su dato. */
function Ajustes({ e, b, x, cambiar }) {
  const v = b.clase === "pregunta" ? variableDe(e, b.de) : null, cuentas = cuentasDe(e, b), poner = (c) => cambiar((y) => { const z = { ...y, ...c }; for (const k of Object.keys(z)) if (z[k] === undefined) delete z[k]; return z; }), escribir = (c, k) => cambiar((y) => ({ ...y, ...c }), k), grupos = gruposPara(e).filter((g) => g.id !== b.de), filtros = useMemo(() => filtrosDe(e), [e]), hayFecha = e.variables.some((y) => y.fecha), medida = b.cuenta !== REPARTO;
  if (b.clase === "texto") return <div className="ajustes-t"><Campo rotulo="Título"><input value={b.titulo ?? ""} onChange={(y) => escribir({ titulo: y.target.value }, "titulo")} /></Campo><Campo rotulo="Texto"><textarea rows={10} value={b.texto ?? ""} onChange={(y) => escribir({ texto: y.target.value }, "texto")} /></Campo></div>;
  const conCuenta = (cuenta) => { const n = cuadroCon(e, { clase: b.clase, de: b.de, cuenta }); poner({ vals: undefined, op: undefined, n: undefined, serie: undefined, forma: undefined, orden: undefined, ...n, por: cuenta === REPARTO && v && !conOpciones(v) ? "" : b.por }); };
  const pocas = grupos.filter((g) => categoriasDe(e, g.id).length <= SERIES && g.id !== b.por), actual = b.clase === "registros" ? "registros" : `${b.clase} ${b.de}`;
  const conDato = (t) => { const [clase, ...de] = t.split(" "); cambiar((y) => ({ ...cuadroCon(e, { clase, de: de.join(" ") }), id: y.id })); };
  return <div className="ajustes-t">
    <Campo rotulo="Título"><input value={b.titulo ?? ""} placeholder={x.propio ? "" : x.titulo} onChange={(y) => escribir({ titulo: y.target.value }, "titulo")} /></Campo>
    <Campo rotulo="Dato"><select value={actual} onChange={(y) => conDato(y.target.value)}><option value="registros">{(e.varios || "registros").replace(/^./, (c) => c.toUpperCase())}</option>{e.indicadores.length > 0 && <optgroup label="Indicadores">{e.indicadores.map((i) => <option key={i.id} value={`indicador ${i.id}`}>{nombreIndicador(i)}</option>)}</optgroup>}<optgroup label="Preguntas">{e.variables.filter((y) => conOpciones(y) || esNumero(y)).map((y) => <option key={y.id} value={`pregunta ${y.id}`}>{nombreVariable(y)}</option>)}</optgroup>{x.falta && !cuentas.length && b.clase !== "registros" && !e.indicadores.some((i) => i.id === b.de) && <option value={actual}>Ya no está en el estudio</option>}</select></Campo>
    {cuentas.length > 1 && <Campo rotulo="Qué se cuenta"><select value={b.cuenta} onChange={(y) => conCuenta(y.target.value)}>{cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></Campo>}
    {v && conOpciones(v) && (b.cuenta === "porcentaje" || b.cuenta === "conteo") && <fieldset><legend>Respuestas que cuentan</legend>{v.opciones.filter((o) => !o.sinDato).map((o) => <label key={o.valor} className="casilla"><input type="checkbox" checked={(b.vals ?? []).includes(o.valor)} onChange={(y) => poner({ vals: v.opciones.map((z) => z.valor).filter((z) => (z === o.valor ? y.target.checked : (b.vals ?? []).includes(z))) })} />{o.rotulo}</label>)}</fieldset>}
    {v && esNumero(v) && b.cuenta === "porcentaje" && <fieldset><legend>Límite</legend><div className="limite"><select aria-label="Sentido del límite" value={b.op ?? ">="} onChange={(y) => poner({ op: y.target.value })}><option value=">=">Ese número o más</option><option value="<=">Ese número o menos</option></select><CampoNumero aria-label="Número del límite" valor={b.n ?? null} alCambiar={(n) => escribir({ n }, "n")} /></div></fieldset>}
    {(medida || (v && conOpciones(v))) && <Campo rotulo="Separar por"><select value={b.por === TIEMPO ? `${TIEMPO} ${b.paso ?? ""}` : b.por ?? ""} onChange={(y) => { const [por, paso] = y.target.value.startsWith(TIEMPO) ? [TIEMPO, y.target.value.slice(TIEMPO.length + 1)] : [y.target.value]; poner({ por, paso: paso || undefined, forma: undefined, orden: undefined, ...((!por || por === b.serie) && { serie: undefined }) }); }}>
      <option value="">Nada, solo el total</option>{hayFecha && <optgroup label="Tiempo"><option value={`${TIEMPO} `}>Periodo automático</option>{PASOS.map((p) => <option key={p.id} value={`${TIEMPO} ${p.id}`}>{p.nombre}</option>)}</optgroup>}{!e.continuo && <option value={MEDICION}>Medición</option>}{grupos.length > 0 && <optgroup label="Grupo">{grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}</optgroup>}</select></Campo>}
    {medida && b.por && pocas.length > 0 && <Campo rotulo="Comparar" nota={`Un color por grupo, hasta ${SERIES}.`}>{(p) => <select {...p} value={b.serie ?? ""} onChange={(y) => poner({ serie: y.target.value || undefined, forma: undefined })}><option value="">Sin comparación</option>{pocas.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}</select>}</Campo>}
    {x.formas?.length > 1 && <fieldset><legend>Forma</legend><div className="formas-t" role="group" aria-label="Forma">{x.formas.map((f) => { const I = ICONOS[f]; return <button key={f} type="button" aria-pressed={x.forma === f} onClick={() => poner({ forma: f })}><I size={20} aria-hidden />{FORMAS[f]}</button>; })}</div></fieldset>}
    {x.ordenable && x.eje.length > 1 && <Campo rotulo="Orden"><select value={b.orden ?? ""} onChange={(y) => poner({ orden: y.target.value || undefined })}><option value="">Como en la pregunta</option><option value="mayor">De mayor a menor</option><option value="menor">De menor a mayor</option></select></Campo>}
    {x.puedeAcumular && <label className="casilla"><input type="checkbox" checked={b.acumula !== false} onChange={(y) => poner({ acumula: y.target.checked ? undefined : false })} />Sumar lo de los periodos anteriores</label>}
    {filtros.length > 0 && <Filtro filtros={filtros} valor={b.solo ?? null} alElegir={(solo) => poner({ solo: solo ?? undefined })} />}
    <Campo rotulo="Nota al pie"><textarea rows={2} value={b.nota ?? ""} onChange={(y) => escribir({ nota: y.target.value }, "nota")} /></Campo>
  </div>;
}

/** @param T el tablero @param op medicion y filtro que se están viendo @param barra los controles comunes del tablero */
export function TableroPropio({ e, orden, T, op, ir, cuales, barra }) {
  const [edita, editar] = useState(() => !T.secciones.some((s) => s.cuadros.length)), [elegido, elegir] = useState(null), [agrega, agregar] = useState(null), [lleva, llevarse] = useState(null), [ante, sobre] = useState(null), aspecto = e.informe?.aspecto;
  const guardar = (f, texto, junto) => cambiarEstudio((x) => ({ tableros: x.tableros.map((t) => (t.id === T.id ? { ...t, ...f(t) } : t)) }), texto, junto), enSecciones = (f, texto, junto) => guardar((t) => ({ secciones: f(t.secciones) ?? t.secciones }), texto, junto), enSeccion = (id, c, junto) => enSecciones((l) => l.map((s) => (s.id === id ? { ...s, ...c } : s)), undefined, junto);
  const b = edita && T.secciones.flatMap((s) => s.cuadros).find((x) => x.id === elegido), xs = useMemo(() => new Map(T.secciones.flatMap((s) => s.cuadros).map((c) => [c.id, cuadro(e, orden, c, op)])), [e, orden, T, op.medicion, op.filtro]), propia = (hoy) => presentacionDeTablero(e, orden, T, op, hoy), vacio = !T.secciones.some((s) => s.cuadros.length);
  const soltar = (x, seccion, de) => { x.preventDefault(); x.stopPropagation(); if (lleva) enSecciones((l) => llevar(l, lleva, seccion, de), "Cuadro movido"); llevarse(null); sobre(null); };
  useEffect(() => { if (elegido) document.querySelector(".celda-t--elegido")?.scrollIntoView({ block: "nearest" }); }, [elegido]);
  const mudar = (d) => b && mover(T.secciones, b.id, d), duplicar = () => { const id = idNuevo(), s = T.secciones.find((y) => y.cuadros.includes(b)); enSecciones((l) => conCuadro(l, s.id, { ...b, id }, b.id), "Cuadro duplicado"); elegir(id); };
  const copia = () => { const id = idNuevo().slice(0, 8); cambiarEstudio((x) => ({ tableros: [...x.tableros, { ...T, id, nombre: nombreLibre(x, nombreDeTablero(T)), secciones: copiaDe(T.secciones, idNuevo) }] }), "Tablero duplicado"); ir("tablero", id); };
  const quitar = () => { ir("tablero"); cambiarEstudio((x) => ({ tableros: x.tableros.filter((t) => t.id !== T.id) }), `Tablero "${nombreDeTablero(T)}" quitado`); };
  const hoja = <div className={cx("secciones", edita && "secciones--edita")} style={tonos(aspecto)}>
    {T.secciones.map((s, n) => (!edita && !s.cuadros.length ? null : <section key={s.id} className="seccion-t" aria-label={s.titulo || `Sección ${n + 1}`}>
      {edita ? <div className="seccion-t__ajustes"><input aria-label={`Título de la sección ${n + 1}`} placeholder="Sección sin título" value={s.titulo} onChange={(x) => enSeccion(s.id, { titulo: x.target.value }, `titulo-${s.id}`)} /><div className="columnas-e"><span>Columnas</span><Segmentado rotulo={`Columnas de la sección ${n + 1}`} opciones={[...COLUMNAS.map((c) => ({ id: c, nombre: String(c) })), { id: "destaca", nombre: "Uno grande" }]} valor={s.destaca ? "destaca" : s.columnas} alElegir={(c) => enSeccion(s.id, c === "destaca" ? { destaca: true } : { columnas: c, destaca: false })} /></div>
        <div className="botones"><Boton tipo="icono" icono={ArrowUp} aria-label="Subir la sección" title="Subir la sección" disabled={!n} onClick={() => enSecciones((l) => moverSeccion(l, s.id, -1))} /><Boton tipo="icono" icono={ArrowDown} aria-label="Bajar la sección" title="Bajar la sección" disabled={n === T.secciones.length - 1} onClick={() => enSecciones((l) => moverSeccion(l, s.id, 1))} /><Boton tipo="icono" icono={Trash2} aria-label="Quitar la sección" title="Quitar la sección" onClick={() => enSecciones((l) => l.filter((y) => y.id !== s.id), "Sección quitada")} /></div></div> : s.titulo && <h2>{s.titulo}</h2>}
      <ul className={cx("celdas-t", s.destaca && s.cuadros.length > 1 && "celdas-t--destaca")} data-columnas={s.columnas} style={{ "--otros": s.cuadros.length - 1 + (edita ? 1 : 0) }}>{s.cuadros.map((c, q) => { const x = xs.get(c.id); return <li key={c.id} className={cx("celda-t", s.destaca && !q && s.cuadros.length > 1 && sobreMarca(x) && "en-marca", edita && "celda-t--edita", edita && c.id === elegido && "celda-t--elegido", c.id === lleva && "celda-t--lleva", c.id === ante && lleva && lleva !== c.id && "celda-t--ante")} onDragOver={edita ? (y) => { y.preventDefault(); sobre(c.id); } : undefined} onDrop={edita ? (y) => soltar(y, s.id, c.id) : undefined}
        onContextMenu={edita ? undefined : conMenu(() => [!x.falta && !x.texto && { texto: "Copiar las cifras", icono: Copy, hacer: () => copiar(enUnaLinea(x)) }, { texto: "Cambiar el cuadro", icono: Pencil, hacer: () => { editar(true); elegir(c.id); } }])}>
        <Cuadro e={e} x={x} b={c} aspecto={aspecto} quieto={edita} grande={s.destaca && !q && s.cuadros.length > 1} />{edita && <button type="button" className="celda-t__elegir" draggable aria-label={`Cambiar "${x.titulo || "Texto"}"`} aria-pressed={c.id === elegido} onClick={() => elegir(c.id === elegido ? null : c.id)} onDragStart={(y) => { y.dataTransfer.effectAllowed = "move"; y.dataTransfer.setData("text/plain", x.titulo); llevarse(c.id); }} onDragEnd={() => { llevarse(null); sobre(null); }} />}</li>; })}
        {edita && <li style={{ display: "grid" }}><button type="button" className={cx("celda-t celda-t--agregar", lleva && ante === s.id && "celda-t--encima")} onClick={() => agregar(s.id)} onDragOver={(x) => { x.preventDefault(); sobre(s.id); }} onDrop={(x) => soltar(x, s.id, null)}><Plus size={20} aria-hidden />Agregar cuadro</button></li>}</ul>
    </section>))}
    {edita && <div><Boton icono={Plus} onClick={() => enSecciones((l) => [...l, { id: idNuevo(), titulo: "", columnas: 3, cuadros: [] }])}>Agregar sección</Boton></div>}
  </div>;
  return <div className={cx("vista vista--lista vista--tablero", edita && "con-panel")}>
    <div className="vista__principal">
      <Encabezado titulo="Tablero">{!vacio && <Presentar estudio={e} orden={orden} propia={propia} />}{edita ? <Boton tipo="principal" onClick={() => { editar(false); elegir(null); }}>Terminar</Boton> : <Boton icono={Pencil} onClick={() => editar(true)}>Editar</Boton>}</Encabezado>
      <div className="desplaza desplaza--tablero">{cuales}{barra}{vacio && !edita ? <Vacio titulo="Este tablero todavía no tiene cuadros."><Boton tipo="principal" onClick={() => editar(true)}>Agregar cuadros</Boton></Vacio> : hoja}</div>
    </div>
    {edita && (b ? <Panel id={b.id} titulo="Cuadro" alCerrar={() => elegir(null)} pie={null}>
      <Ajustes key={b.id} e={e} b={b} x={xs.get(b.id)} cambiar={(f, campo) => enSecciones((l) => enCuadro(l, b.id, f), undefined, campo && `${campo}-${b.id}`)} />
      <div className="panel__pie--celda" style={{ gap: "var(--e-2)" }}><Boton icono={ArrowLeft} disabled={!mudar(-1)} title={mudar(-1) ? undefined : "Ya es el primero"} onClick={() => enSecciones(() => mudar(-1))}>Antes</Boton><Boton icono={ArrowRight} disabled={!mudar(1)} title={mudar(1) ? undefined : "Ya es el último"} onClick={() => enSecciones(() => mudar(1))}>Después</Boton><Boton icono={Copy} onClick={duplicar}>Duplicar</Boton><Boton icono={Trash2} onClick={() => { elegir(null); enSecciones((l) => sinCuadro(l, b.id), "Cuadro quitado"); }}>Quitar</Boton></div>
    </Panel> : <aside className="panel" aria-label="Ajustes del tablero"><header className="panel__cabeza"><div><h2>Ajustes del tablero</h2></div></header><div className="panel__cuerpo"><div className="ajustes-t">
      <Campo rotulo="Nombre"><input value={T.nombre} onChange={(x) => guardar(() => ({ nombre: x.target.value }), undefined, `nombre-${T.id}`)} /></Campo>
      <p className="apagado">Pulsa un cuadro para cambiarlo, o arrástralo a otro lugar. Al presentar, cada fila de gráficos es una lámina.</p>
      <div className="botones botones--parejos" data-columna="iconos"><Boton icono={Presentation} motivo={vacio ? "Falta agregar un cuadro" : ""} onClick={() => bajar(archivo(nombreDeTablero(T)), escribirTablero(e, orden, T, op, hoyIso()), PPTX)}>Descargar en PowerPoint</Boton><Boton icono={Copy} onClick={copia}>Duplicar el tablero</Boton><Boton icono={Trash2} onClick={quitar}>Quitar el tablero</Boton></div>
    </div></div></aside>)}
    {agrega && <Agregar e={e} orden={orden} op={op} aspecto={aspecto} cerrar={() => agregar(null)} alElegir={(c) => { const id = idNuevo(); enSecciones((l) => conCuadro(l, agrega, { ...c, id }), "Cuadro agregado"); agregar(null); elegir(id); }} />}
  </div>;
}
