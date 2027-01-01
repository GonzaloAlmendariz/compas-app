import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { nombreVariable } from "../../dominio/medicion/estandar.js";
import { enPantalla } from "../../dominio/medicion/ordenar.js";
import { contar } from "../../textos/formatos.js";
import { useSesion } from "../../estado/sesion.js";
import { Boton } from "../../ui/piezas.jsx";
import { deCuales } from "./decisiones.jsx";

const TOPE = 200;
/** Las propuestas juntas, para verlas antes de aceptarlas. Las menos seguras llegan sin marcar. l: lecturas con propuesta, las iguales en una sola fila. */
export function Propuestas({ l, e, aceptar, cerrar }) {
  const [cambiadas, cambiar] = useSesion("decisiones.propuestas", {}), vistas = [...l].sort((a, b) => b.registros.length - a.registros.length).slice(0, TOPE);
  const va = (x) => cambiadas[x.clave] ?? !x.propuesta.duda, van = vistas.filter(va), todas = van.length === vistas.length;
  const poner = (xs, si) => cambiar({ ...cambiadas, ...Object.fromEntries(xs.map((x) => [x.clave, si])) });
  const caja = useRef(null); useEffect(() => { if (document.activeElement === document.body) caja.current.focus(); }, []); // el botón que la abrió ya no está
  return <section className="bloque propuestas" aria-label="Propuestas" ref={caja} tabIndex={-1}>
    <div className="grupo__cabeza"><h2>Propuestas <span className="apagado">{l.length}</span></h2><Boton tipo="enlace" onClick={() => poner(vistas, !todas)}>{todas ? "Quitar todas" : "Marcar todas"}</Boton></div>
    {l.length > TOPE && <p className="apagado">Se muestran las {TOPE} con más {e.varios || "registros"}. Las demás aparecen al aceptar estas.</p>}
    <table className="tabla tabla--apila"><thead><tr><th scope="col">Llegó</th><th scope="col">Quedaría</th><th scope="col">Motivo</th><th scope="col">Fuente</th></tr></thead><tbody>
      {vistas.map((x) => <tr key={x.clave}><td><label className="casilla"><input type="checkbox" checked={va(x)} onChange={(y) => poner([x], y.target.checked)} /><span><b>{x.crudo}</b><small>{nombreVariable(x.variable)}</small></span></label></td>
        <td data-r="Quedaría">{x.propuesta.valor === null ? "Sin dato" : enPantalla(x.variable, x.propuesta.valor)}</td><td data-r="Motivo">{x.propuesta.motivo}</td>
        <td data-r="Fuente">{x.fuentes?.length > 1 ? <span title={deCuales(x)}>{contar(x.registros.length, e.uno || "registro", e.varios || "registros")} de {x.fuentes.length} fuentes<small>{deCuales(x, 2)}</small></span> : <>{x.fuente.nombre}, {x.registros.length === 1 ? x.registros[0].codigo ?? `registro ${x.registros[0].fila + 1}` : contar(x.registros.length, e.uno || "registro", e.varios || "registros")}</>}</td></tr>)}
    </tbody></table>
    <div className="botones"><div className="con-motivo"><Boton tipo="principal" icono={Check} motivo={van.length ? "" : "Falta marcar una propuesta"} onClick={() => aceptar(van)}>Aceptar {contar(van.length, "propuesta", "propuestas")}</Boton></div><Boton onClick={cerrar}>Cerrar</Boton></div>
  </section>;
}
