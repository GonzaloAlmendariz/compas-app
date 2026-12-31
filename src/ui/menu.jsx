// El menú de la app: barra lateral en computadora y tableta, y barra inferior con "Más" en el teléfono. Los dos salen del mismo manifiesto.
import { Ellipsis } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { direccion } from "../navegacion.js";
import { Nombre } from "./nombre.jsx";
import { Boton } from "./piezas.jsx";

const ANGOSTO = matchMedia("(max-width: 760px)");
const alCambiar = (f) => { ANGOSTO.addEventListener?.("change", f); return () => ANGOSTO.removeEventListener?.("change", f); };
export const useAngosto = () => useSyncExternalStore(alCambiar, () => ANGOSTO.matches);

function Destino({ d, icono: I, actual, n, ir, tecla }) {
  return <a href={direccion(d.vista, d.elemento)} aria-current={actual ? "page" : undefined} title={tecla && d.tecla ? `${d.nombre} (${tecla} ${d.tecla})` : undefined} onClick={(x) => { x.preventDefault(); ir(d.vista, d.elemento); }}><I size={18} aria-hidden /><span>{d.nombre}</span>{n > 0 && <b className="contador" aria-label={`${n} pendientes`}>{n}</b>}</a>;
}

/** @param grupos [{ nombre, destinos }] @param actual id del destino abierto @param otro { nombre, ir } el otro caso de la app */
export function Lateral({ grupos, iconos, actual, pendientes, ir, inicio, otro, tecla }) {
  const id = useId();
  return <div className="lateral">
    <a className="marca" href={direccion(inicio)} aria-label="Compás" onClick={(x) => { x.preventDefault(); ir(inicio); }}><Nombre /></a>
    <nav aria-label="Principal" data-flechas="a">{grupos.map((g, k) => <div key={g.nombre || k} className="lateral__grupo" role="group" aria-labelledby={g.nombre ? `${id}-${k}` : undefined}>{g.nombre && <p id={`${id}-${k}`}>{g.nombre}</p>}{g.destinos.map((d) => <Destino key={d.id} d={d} icono={iconos[d.id]} actual={d.id === actual} n={d.pendientes ? pendientes : 0} ir={ir} tecla={tecla} />)}</div>)}</nav>
    <button type="button" className="lateral__otro" onClick={otro.ir}>{otro.nombre}</button>
  </div>;
}

export function Inferior({ grupos, iconos, actual, pendientes, ir, otro }) {
  const [abierto, abrir] = useState(false), todos = grupos.flatMap((g) => g.destinos), diarios = todos.filter((d) => d.diario), fuera = todos.length > diarios.length;
  return <>
    <nav className="inferior" aria-label="Principal">{diarios.map((d) => <Destino key={d.id} d={d} icono={iconos[d.id]} actual={d.id === actual} n={d.pendientes ? pendientes : 0} ir={ir} />)}
      {fuera && <button type="button" aria-haspopup="dialog" aria-expanded={abierto} className={diarios.some((d) => d.id === actual) ? undefined : "es-actual"} onClick={() => abrir(true)}><Ellipsis size={18} aria-hidden /><span>Más</span></button>}</nav>
    {abierto && <Hoja cerrar={() => abrir(false)}><nav aria-label="Todas las pantallas">{grupos.map((g, k) => <div key={g.nombre || k} className="lateral__grupo">{g.nombre && <p>{g.nombre}</p>}{g.destinos.map((d) => <Destino key={d.id} d={d} icono={iconos[d.id]} actual={d.id === actual} n={d.pendientes ? pendientes : 0} ir={(...x) => { abrir(false); ir(...x); }} />)}</div>)}</nav>
      <button type="button" className="lateral__otro" onClick={() => { abrir(false); otro.ir(); }}>{otro.nombre}</button></Hoja>}
  </>;
}
function Hoja({ cerrar, children }) {
  const caja = useRef(null); useEffect(() => { const d = caja.current; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={caja} className="hoja-menu" aria-label="Todas las pantallas" onCancel={(x) => { x.preventDefault(); cerrar(); }} onClick={(x) => { if (x.target === caja.current) cerrar(); }}><div><header><h2>Pantallas</h2><Boton onClick={cerrar}>Cerrar</Boton></header>{children}</div></dialog>;
}
