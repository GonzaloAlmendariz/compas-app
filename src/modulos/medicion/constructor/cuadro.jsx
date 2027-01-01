// Cuadro: varias preguntas con las mismas respuestas, en una tabla que se escribe ahí mismo.
import { Plus, Trash2 } from "lucide-react";
import { nombreVariable } from "../../../dominio/medicion/estandar.js";
import { Boton, cx } from "../../../ui/piezas.jsx";
import { Asa } from "./arrastre.jsx";
import { NombreDeSeccion, PieDeSeccion } from "./seccion.jsx";
import { Opciones, Titulo } from "./tarjeta.jsx";

/** Lo que ocupa la palabra más larga de las respuestas, para que no se parta. Con muchas respuestas hay un tope. */
const anchoDe = (ops) => Math.min(ops.length > 6 ? 56 : 92, Math.max(36, ...ops.map((o) => Math.max(0, ...o.rotulo.split(/\s+/).map((x) => x.length)) * 5.7 + 2)));

/** @param filas sus preguntas @param fila la que está elegida */
export function Cuadro({ e, s, abierta, elegir, acciones: a, arrastre, clase, n, filas, fila, fallas, compacta, children }) {
  const mia = filas.includes(fila) ? fila : null, abierto = abierta || Boolean(mia), ops = filas[0].opciones, errores = abierto ? [] : [...fallas("seccion", s.id), ...new Set(filas.flatMap((v) => fallas("variable", v.id)))];
  const pegar = (x, v) => { const t = x.clipboardData.getData("text").split(/\r?\n/).map((y) => y.replace(/^\s*(?:[-•*]|\d{1,2}[.)]|[a-z][.)])\s+/i, "").trim()).filter(Boolean); if (t.length < 2) return; x.preventDefault(); if (v.pregunta.trim()) a.nuevaFila(v.id, t); else a.nuevaFila(v.id, t.slice(1), t[0]); };
  return <li className={cx("cuadro", abierto && "cuadro--abierto", clase)} data-fila={`s:${s.id}`}>
    <div className="seccion__cabeza"><Asa alIniciar={arrastre.iniciar(`s:${s.id}`)} /><NombreDeSeccion s={s} elegir={elegir} acciones={a} vacio="Título del cuadro" /></div>
    <PieDeSeccion e={e} s={s} fallas={errores} />
    <div className="cuadro__tabla" style={{ "--n": ops.length, "--ancho": `${anchoDe(ops)}px` }} role="group" aria-label={`Preguntas de ${s.nombre || "el cuadro"}`}>
      <div className="cuadro__cabeza" aria-hidden><span />{ops.map((o) => <span key={o.valor} className={o.rotulo ? undefined : "falta"}>{o.rotulo || "Sin texto"}</span>)}<span /></div>
      {filas.map((v, k) => <div key={v.id} className={cx("cuadro__fila", v === mia && "cuadro__fila--elegida")} onFocus={() => { if (v !== mia) elegir({ tipo: "v", id: v.id }); }} onPaste={(x) => pegar(x, v)} onKeyDown={(x) => { if (x.key === "Enter") { x.preventDefault(); x.stopPropagation(); if (filas[k + 1] && !filas[k + 1].pregunta) { elegir({ tipo: "v", id: filas[k + 1].id }); a.abrirEn(`titulo:${filas[k + 1].id}`); } else a.nuevaFila(v.id); } else if (x.altKey && /^Arrow(Up|Down)$/.test(x.key)) { x.preventDefault(); a.mover(v.id, x.key === "ArrowUp" ? -1 : 1); } }}>
        <div className="cuadro__texto"><span className="preg__n">{n.get(v.id)}</span><Titulo valor={v.pregunta} nuevo={a.abrir === `titulo:${v.id}`} alEnfocar={a.yaAbierta} vacio={`Pregunta ${k + 1} del cuadro`} rotulo={`Pregunta ${k + 1} del cuadro`} alCambiar={(pregunta) => a.variable(v.id, { pregunta }, `pregunta:${v.id}`)} />{v.obligatoria && <em title="Obligatoria" aria-label="Obligatoria">*</em>}</div>
        {ops.map((o) => <i key={o.valor} aria-hidden />)}
        <Boton tipo="icono" disabled={filas.length < 3} title={filas.length < 3 ? "Un cuadro tiene dos preguntas o más" : "Quitar"} aria-label={`Quitar ${nombreVariable(v)}`} onClick={() => a.retirarVariable(v)}><Trash2 size={16} aria-hidden /></Boton></div>)}
    </div>
    <Boton tipo="enlace" icono={Plus} onClick={() => a.nuevaFila(filas.at(-1).id)}>Añadir fila</Boton>
    {abierto && !compacta && <div className="cuadro__respuestas"><h4>Respuestas de todas las filas</h4><Opciones e={e} v={filas[0]} acciones={a} fila /></div>}
    {children && <ol>{children}</ol>}</li>;
}
