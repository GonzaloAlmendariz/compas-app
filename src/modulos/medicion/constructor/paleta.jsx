// Lo que se puede añadir al formulario, y el índice de lo que ya tiene. Un tipo se pulsa o se arrastra hasta su lugar.
import { AlignLeft, Calculator, CalendarClock, CalendarDays, Camera, ChevronRight, CircleDot, Clock, File, FileSignature, Gauge, Hash, ListChecks, ListOrdered, MapPin, MessageSquareText, Mic, Plus, Route, Rows3, ScanBarcode, Sigma, SlidersHorizontal, SquareCheck, SquareCheckBig, SquareDashed, Star, Table2, ToggleLeft, Type, Video } from "lucide-react";
import { useState } from "react";
import { CALCULOS, FRECUENTES, TIPOS_DE_PREGUNTA, faltaParaCalculo, tipoDePregunta } from "../../../dominio/medicion/armar.js";
import { CONTROLES, consentimientoDe } from "../../../dominio/medicion/control.js";
import { esTiempo, esTotal, esConteo } from "../../../dominio/medicion/estandar.js";
import { useSesion } from "../../../estado/sesion.js";
import { cx } from "../../../ui/piezas.jsx";
import { Segmentado } from "../../../ui/segmentado.jsx";
import { Ranura } from "./ranura.jsx";

export const ICONO_DE_TIPO = { sino: ToggleLeft, opciones: CircleDot, multiple: SquareCheck, escala: Gauge, cuadro: Table2, entero: Hash, puntuacion: SlidersHorizontal, estrellas: Star, fecha: CalendarDays, calculada: Calculator, total: Sigma, tiempo: CalendarClock, conteo: ListOrdered, seccion: Rows3,
  texto: AlignLeft, nota: MessageSquareText, consentimiento: FileSignature, hora: Clock, ubicacion: MapPin, recorrido: Route, area: SquareDashed, foto: Camera, audio: Mic, video: Video, archivo: File, barras: ScanBarcode, confirmacion: SquareCheckBig };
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
/** Botón que abre los mismos tipos en un globo. */
export function Anadir({ e, elegir, rotulo = "Añadir al formulario", texto = "Añadir pregunta", clase = "boton boton--borde" }) {
  return <Ranura rotulo={rotulo} vacio={<><Plus size={16} aria-hidden />{texto}</>} clase={clase}>{(cerrar) => <div className="tipos tipos--globo"><Piezas e={e} elegir={(id) => { cerrar(); elegir(id); }} /></div>}</Ranura>;
}

const TABS = [{ id: "tipos", nombre: "Añadir" }, { id: "indice", nombre: "Índice" }];
/** @param indice [{ clave, n, texto, seccion, falla, elegida, abrir }] */
export function Lateral({ e, elegir, iniciar, indice }) {
  const [cual, ver] = useSesion("paleta.cara", "tipos");
  return <aside className="tipos" data-ayuda="tipos" aria-label="Añadir e índice"><Segmentado rotulo="Panel izquierdo" opciones={TABS} valor={cual} alElegir={ver} />
    {cual === "tipos" ? <Piezas e={e} elegir={elegir} iniciar={iniciar} /> : indice.length ? <ol className="indice">{indice.map((x) => <li key={x.clave}><button type="button" className={cx(x.seccion && "indice__seccion", x.dentro && "indice__dentro")} aria-current={x.elegida ? "true" : undefined} onClick={x.abrir}>{x.n && <i>{x.n}</i>}<span>{x.texto}</span>{x.falla && <b title={x.falla} aria-label={x.falla} />}</button></li>)}</ol> : <p className="apagado">Sin preguntas todavía.</p>}
  </aside>;
}
