// Una sección del formulario: su título se escribe ahí mismo y sus ajustes van al panel.
import { ChevronDown, ChevronRight, GitBranch, TriangleAlert } from "lucide-react";
import { nombreSeccion, saltosDe } from "../../../dominio/medicion/estandar.js";
import { contar } from "../../../textos/formatos.js";
import { Boton, cx } from "../../../ui/piezas.jsx";
import { Asa } from "./arrastre.jsx";
import { soloSi } from "./control.jsx";

/** El título de una sección o de un cuadro. */
export const NombreDeSeccion = ({ s, elegir, acciones: a, vacio }) => <input type="text" className="seccion__escribir" aria-label="Nombre de la sección" placeholder={vacio} value={s.nombre} autoFocus={a.abrir === `seccion:${s.id}`} onFocus={() => { elegir({ tipo: "s", id: s.id }); if (a.abrir === `seccion:${s.id}`) a.yaAbierta(); }} onChange={(x) => a.seccion(s.id, { nombre: x.target.value })} onKeyDown={(x) => { if (x.key === "Enter") { x.preventDefault(); x.currentTarget.closest("li")?.querySelector(":scope > .boton--plano, .cuadro__texto .preg__escribir")?.focus(); } }} />;
export const PieDeSeccion = ({ e, s, fallas }) => <>{saltosDe(s).length > 0 && <p className="preg__condicion"><GitBranch size={14} aria-hidden />{soloSi(e, s)}</p>}{fallas.map((t) => <p key={t} className="preg__falla"><TriangleAlert size={14} aria-hidden />{t}</p>)}</>;

export function Seccion({ e, s, abierta, elegir, acciones: a, arrastre, clase, cerrada, plegar, cuantas, fallas, children }) {
  const n = nombreSeccion(s), motivo = arrastre.donde?.destino === `s:${s.id}` && arrastre.donde.motivo;
  return <li className={cx("seccion", abierta && "seccion--abierta", clase)} data-fila={`s:${s.id}`}>{motivo && <p className="fila__motivo">{motivo}</p>}
    <div className="seccion__cabeza"><Asa alIniciar={arrastre.iniciar(`s:${s.id}`)} /><Boton tipo="icono" className="seccion__plegar" aria-expanded={!cerrada} aria-label={`${cerrada ? "Expandir" : "Contraer"} la sección ${n}`} title={cerrada ? "Expandir" : "Contraer"} onClick={plegar}>{cerrada ? <ChevronRight size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}</Boton><NombreDeSeccion s={s} elegir={elegir} acciones={a} vacio="Nombre de la sección" /><small>{contar(cuantas, "pregunta", "preguntas")}</small></div>
    <PieDeSeccion e={e} s={s} fallas={fallas} />{!cerrada && children}</li>;
}
