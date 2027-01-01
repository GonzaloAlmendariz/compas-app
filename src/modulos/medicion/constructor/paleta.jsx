// Lo que se puede añadir al formulario, y el índice de lo que ya tiene. Un tipo se pulsa o se arrastra hasta su lugar.
import { AlignLeft, Asterisk, Calculator, CalendarClock, CalendarDays, Camera, ChevronRight, CircleDot, Clock, File, FileSignature, Gauge, GitBranch, Hash, ListChecks, ListOrdered, ListTree, MapPin, MessageSquareText, Mic, Plus, Route, Rows3, ScanBarcode, ShieldCheck, Sigma, SlidersHorizontal, SquareCheck, SquareCheckBig, SquareDashed, Star, Table2, Target, ToggleLeft, TriangleAlert, Type, Video } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CALCULOS, FRECUENTES, TIPOS_DE_PREGUNTA, faltaParaCalculo, tipoDePregunta } from "../../../dominio/medicion/armar.js";
import { CONTROLES, consentimientoDe } from "../../../dominio/medicion/control.js";
import { esTiempo, esTotal, esConteo, reglaDe } from "../../../dominio/medicion/estandar.js";
import { useSesion } from "../../../estado/sesion.js";
import { cx } from "../../../ui/piezas.jsx";
import { Segmentado } from "../../../ui/segmentado.jsx";
import { claseArrastre } from "./arrastre.jsx";
import { Ranura } from "./ranura.jsx";

export const ICONO_DE_TIPO = { sino: ToggleLeft, opciones: CircleDot, multiple: SquareCheck, escala: Gauge, cuadro: Table2, entero: Hash, puntuacion: SlidersHorizontal, estrellas: Star, fecha: CalendarDays, calculada: Calculator, total: Sigma, tiempo: CalendarClock, conteo: ListOrdered, ListTree, seccion: Rows3,
  texto: AlignLeft, nota: MessageSquareText, consentimiento: FileSignature, hora: Clock, ubicacion: MapPin, recorrido: Route, area: SquareDashed, foto: Camera, audio: Mic, video: Video, archivo: File, barras: ScanBarcode, ShieldCheck, confirmacion: SquareCheckBig };
export const iconoDePregunta = (v) => (v.clase === "codigo" ? Type : v.resume || esTotal(v) ? Sigma : esConteo(v) ? ListOrdered : esTiempo(v) ? CalendarClock : ICONO_DE_TIPO[tipoDePregunta(v) ?? v.clase] ?? Calculator);

const DE_REGISTRO = ["consentimiento", "ubicacion", "foto", "hora", "confirmacion", "barras", "audio", "video", "archivo", "recorrido", "area"];
/** Los grupos de lo que se añade: { nombre, plegado, piezas: [{ id, nombre, detalle, motivo, icono }] }. */
function gruposDe(e) {
  const de = (g) => TIPOS_DE_PREGUNTA.filter((t) => t.grupo === g);
  return [
    { nombre: "Opciones", piezas: de("Opciones") }, { nombre: "Número y fecha", piezas: de("Número y fecha") },
    { nombre: "Texto", piezas: [{ id: "c:texto", nombre: "Respuesta abierta", detalle: "Se lee en Kobo y no entra en las cuentas" }, { id: "c:nota", nombre: "Texto informativo", detalle: "Se lee, sin respuesta" }, { id: "seccion", nombre: "Sección", detalle: "Agrupa preguntas con un título" }] },
    { nombre: "Preguntas frecuentes", plegado: true, piezas: FRECUENTES.map((f) => ({ id: `f:${f.id}`, nombre: f.nombre, detalle: f.datos.pregunta })) },
    { nombre: "Datos del registro", plegado: true, piezas: DE_REGISTRO.map((id) => ({ id: `c:${id}`, nombre: CONTROLES[id].nombre, detalle: CONTROLES[id].detalle, motivo: id === "consentimiento" && consentimientoDe(e) ? "Ya está en el formulario" : "" })) },
    { nombre: "Cálculos", plegado: true, piezas: CALCULOS.map((c) => ({ ...c, motivo: faltaParaCalculo(e, c.id) })) },
  ];
}
const iconoDePieza = (id) => ICONO_DE_TIPO[id.startsWith("f:") ? FRECUENTES.find((f) => f.id === id.slice(2)).tipo : id.replace("c:", "")];

function Pieza({ p, elegir, iniciar }) {
  const I = iconoDePieza(p.id);
  return <button type="button" className="pieza" disabled={Boolean(p.motivo)} title={p.motivo || p.detalle || undefined} onPointerDown={iniciar && !p.motivo ? iniciar(`nuevo:${p.id}`) : undefined} onClick={() => elegir(p.id)}><I size={16} aria-hidden /><span>{p.nombre}{p.motivo && <small>{p.motivo}</small>}</span></button>;
}
/** @param iniciar si se da, cada pieza también se arrastra */
export function Piezas({ e, elegir, iniciar }) {
  const [abiertos, abrir] = useSesion("paleta.abiertos", []);
  return gruposDe(e).map((g) => { const si = !g.plegado || abiertos.includes(g.nombre), lista = <div className="piezas">{g.piezas.map((p) => <Pieza key={p.id} p={p} elegir={elegir} iniciar={iniciar} />)}</div>;
    return <section key={g.nombre} className="tipos__grupo" aria-label={g.nombre}>{g.plegado ? <button type="button" className="tipos__plegar" aria-expanded={si} onClick={() => abrir(si ? abiertos.filter((x) => x !== g.nombre) : [...abiertos, g.nombre])}><ChevronRight size={14} aria-hidden />{g.nombre}</button> : <h3>{g.nombre}</h3>}{si && lista}</section>; });
}
/** "Escala de 5", "Una opción de 3" */
export const comoSeResponde = (v) => (tipoDePregunta(v) === "escala" ? `Escala de ${v.opciones.filter((o) => !o.sinDato).length}` : reglaDe(v));
/** Botón que abre los mismos tipos en un globo. */
export function Anadir({ e, elegir, rotulo = "Añadir al formulario", texto = "Añadir pregunta", clase = "boton boton--borde" }) {
  return <Ranura rotulo={rotulo} vacio={<><Plus size={16} aria-hidden />{texto}</>} clase={clase}>{(cerrar) => <div className="tipos tipos--globo"><Piezas e={e} elegir={(id) => { cerrar(); elegir(id); }} /></div>}</Ranura>;
}

const TABS = [{ id: "tipos", nombre: "Añadir" }, { id: "indice", nombre: "Índice" }];
/** @param indice [{ clave, id, n, texto, seccion, dentro, marcas, falla, elegida, abrir }] @param arrastre { donde, iniciar } @param mover (id, paso) */
export function Lateral({ e, elegir, iniciar, indice, arrastre, mover }) {
  const [cual, ver] = useSesion("paleta.cara", "tipos");
  return <aside className="tipos" data-ayuda="tipos" aria-label="Añadir e índice"><Segmentado rotulo="Panel izquierdo" opciones={TABS} valor={cual} alElegir={ver} />
    {cual === "tipos" ? <Piezas e={e} elegir={elegir} iniciar={iniciar} /> : indice.length ? <Indice indice={indice} arrastre={arrastre} mover={mover} /> : <p className="apagado">Sin preguntas todavía.</p>}
  </aside>;
}

const MARCAS = { obligatoria: ["Obligatoria", Asterisk], condicion: ["Con condición", GitBranch], lista: ["Lista según otra respuesta", ListTree], regla: ["Con una regla", ShieldCheck], calculo: ["Cálculo", Calculator], indicador: ["La usa un indicador", Target], falla: ["Por completar", TriangleAlert] };
/** El formulario completo de un vistazo: qué lleva cada pregunta, y su orden, que se cambia arrastrando o con Alt y las flechas. */
function Indice({ indice, arrastre: { donde, iniciar }, mover }) {
  const [filtro, filtrar] = useSesion("indice.filtro", ""), lista = useRef(null), con = (x, m) => (m === "falla" ? Boolean(x.falla) : x.marcas.includes(m)), hay = Object.keys(MARCAS).filter((m) => indice.some((x) => con(x, m))), f = hay.includes(filtro) ? filtro : "", total = indice.filter((x) => !x.seccion).length;
  const cumple = new Set(indice.filter((x) => !f || con(x, f))), conCumple = new Set(); let cabeza = null;
  for (const x of indice) { if (x.seccion) cabeza = x; else if (x.dentro && cumple.has(x)) conCumple.add(cabeza); } // el título de una sección queda si dentro hay algo que ver
  const ven = indice.filter((x) => cumple.has(x) || conCumple.has(x));
  // Al cambiar el orden, cada fila se desliza desde donde estaba
  const antes = useRef(new Map()), orden = indice.map((x) => x.clave).join();
  useLayoutEffect(() => {
    const filas = [...lista.current.querySelectorAll("[data-indice]")], quieto = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches, ya = new Map();
    for (const x of filas) { const y = x.offsetTop, y0 = antes.current.get(x.dataset.indice); ya.set(x.dataset.indice, y); if (!quieto && y0 !== undefined && y0 !== y && x.animate) x.animate([{ transform: `translateY(${y0 - y}px)` }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(.23, 1, .32, 1)" }); }
    antes.current = ya;
  }, [orden, f]);
  useEffect(() => { lista.current?.querySelector("[aria-current]")?.scrollIntoView?.({ block: "nearest" }); }, [indice.find((x) => x.elegida)?.clave]);
  const teclas = (x) => {
    const paso = { ArrowUp: -1, ArrowDown: 1 }[x.key], fila = x.target.closest("[data-indice]"); if (!paso || !fila || x.ctrlKey || x.metaKey) return; x.preventDefault(); x.stopPropagation();
    if (x.altKey) return mover(fila.dataset.indice, paso);
    const l = [...lista.current.querySelectorAll("[data-indice] > button")]; l[l.indexOf(x.target) + paso]?.focus();
  };
  return <>{hay.length > 0 && <div className="indice__filtro"><select aria-label="Ver en el índice" value={f} onChange={(x) => filtrar(x.target.value)}><option value="">Todas las preguntas</option>{hay.map((m) => <option key={m} value={m}>{MARCAS[m][0]}</option>)}</select>{f && <span role="status">{[...cumple].filter((x) => !x.seccion).length} de {total}</span>}</div>}
    <ol className={cx("indice", donde && "lista--arrastre")} ref={lista} onKeyDown={teclas}>{ven.map((x) => <li key={x.clave} data-indice={x.id || undefined} className={cx(x.id && claseArrastre(donde, x.id), !cumple.has(x) && "indice--contexto")}><button type="button" className={cx(x.seccion && "indice__seccion", x.dentro && "indice__dentro")} aria-current={x.elegida ? "true" : undefined} title={x.id ? "Arrastra para cambiar el orden, o Alt con las flechas" : undefined} onPointerDown={x.id ? iniciar(x.id) : undefined} onClick={x.abrir}>
      {x.n && <i>{x.n}</i>}<span>{x.texto}</span><em className="indice__marcas">{x.marcas.filter((m) => m !== "indicador").map((m) => { const [t, I] = MARCAS[m]; return <I key={m} size={13} role="img" aria-label={t}><title>{t}</title></I>; })}{x.falla && <b title={x.falla} aria-label={x.falla} />}</em></button></li>)}</ol></>;
}
