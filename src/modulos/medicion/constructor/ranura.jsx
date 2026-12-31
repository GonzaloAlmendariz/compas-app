// Parte editable de una frase: un botón con su valor y un globo con las opciones. En el teléfono, el globo es una hoja que sube.
import { Check, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { OPERACIONES, SIGNOS, esEstricto, bastaUna, conOpciones, conSaltos, esConteo, esTotal, esNumero, nombreVariable, respuesta, saltosDe, variableDe } from "../../../dominio/medicion/estandar.js";
import { saltoNuevo } from "../../../dominio/medicion/editar.js";
import { Boton, CampoNumero, cx } from "../../../ui/piezas.jsx";

export const formula = (e, v) => esConteo(v) ? (v.cuentan.length ? `cuántas se cumplen de ${v.cuentan.length}` : "sin condiciones") : esTotal(v) ? (v.suman.length > 2 || v.media ? `${v.media ? "promedio" : "suma"} de ${v.suman.length} ${v.suman.some((id) => conOpciones(variableDe(e, id))) ? "respuestas" : "números"}` : v.suman.map((id) => nombreVariable(variableDe(e, id))).join(" + ") || "sin números") : [v.a, v.b].map((id) => (typeof id === "number" ? String(id) : variableDe(e, id) ? nombreVariable(variableDe(e, id)) : "?")).join(` ${OPERACIONES[v.op]} `);

export function Ranura({ rotulo, texto, vacio = "elegir", abierta = false, alCerrar, clase = "", motivo, children }) {
  const [abierto, abrir] = useState(abierta), [lugar, ubicar] = useState(null), boton = useRef(null), globo = useRef(null);
  const cerrar = useCallback((foco) => { abrir(false); ubicar(null); alCerrar?.(); if (foco) boton.current?.focus({ preventScroll: true }); }, [alCerrar]);
  useLayoutEffect(() => {
    if (!abierto) return;
    const poner = () => {
      if (innerWidth <= 760) return ubicar({ hoja: true });
      const r = boton.current.getBoundingClientRect(), alto = globo.current?.offsetHeight ?? 200, ancho = globo.current?.offsetWidth ?? 260, debajo = r.bottom + 6;
      ubicar({ left: Math.max(8, Math.min(r.left, innerWidth - ancho - 8)), top: debajo + alto > innerHeight && r.top - alto - 6 > 8 ? r.top - alto - 6 : Math.min(debajo, Math.max(8, innerHeight - alto - 8)) });
    };
    poner();
    addEventListener("scroll", poner, true); addEventListener("resize", poner);
    return () => { removeEventListener("scroll", poner, true); removeEventListener("resize", poner); };
  }, [abierto]);
  const listo = Boolean(lugar);
  useEffect(() => { if (listo) globo.current?.querySelector("[aria-checked=true], .globo__cuerpo :is(button, input):not(:disabled)")?.focus({ preventScroll: true }); }, [listo]); // oculto no recibe el foco
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e) => { if (!globo.current?.contains(e.target) && !boton.current?.contains(e.target)) cerrar(false); };
    addEventListener("pointerdown", fuera, true);
    return () => removeEventListener("pointerdown", fuera, true);
  }, [abierto, cerrar]);
  return <>
    <button ref={boton} type="button" className={cx("ranura", !texto && "ranura--vacia", clase)} disabled={Boolean(motivo)} title={motivo || undefined} aria-haspopup="dialog" aria-expanded={abierto} aria-label={`${rotulo}: ${texto || "sin definir"}`} onClick={() => (abierto ? cerrar(true) : abrir(true))}>{texto || vacio}</button>
    {abierto && createPortal(<div className={lugar?.hoja ? "velo" : undefined}><div ref={globo} className={cx("globo", lugar?.hoja && "globo--hoja")} role="dialog" aria-label={rotulo} style={lugar?.hoja ? undefined : { left: lugar?.left ?? 0, top: lugar?.top ?? 0, visibility: lugar ? "visible" : "hidden" }}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(true); } }}>
      <div className="globo__titulo"><b>{rotulo}</b><button type="button" className="boton boton--icono" aria-label="Cerrar" onClick={() => cerrar(true)}><X size={16} aria-hidden /></button></div>
      <div className="globo__cuerpo">{children(() => cerrar(true))}</div>
    </div></div>, document.body)}
  </>;
}

/** Lista de una sola elección. Las flechas mueven el foco. */
export function Menu({ rotulo, opciones, valor, alElegir }) {
  const mover = (e) => {
    const paso = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!paso) return;
    e.preventDefault();
    const b = [...e.currentTarget.querySelectorAll("button:not(:disabled)")];
    b[(b.indexOf(document.activeElement) + paso + b.length) % b.length]?.focus();
  };
  if (!opciones.length) return <p className="apagado">No hay variables para elegir.</p>;
  return <div className="menu" role="radiogroup" aria-label={rotulo} onKeyDown={mover}>{opciones.map((o) => <button key={o.id} type="button" role="radio" aria-checked={o.id === valor} disabled={Boolean(o.motivo)} title={o.motivo || undefined} onClick={() => alElegir(o.id)}>
    <span>{o.nombre}{(o.motivo || o.detalle) && <small>{o.motivo || o.detalle}</small>}</span>{o.id === valor && <Check size={16} aria-hidden />}</button>)}</div>;
}

/** "siempre", o las condiciones que abren una pregunta o una sección. Con varias, deben cumplirse todas o basta con una. */
export function Condiciones({ e, de, saltos, alCambiar, rotulo }) {
  const lista = saltosDe(de), une = bastaUna(de) ? "alguna" : "todas", poner = (k, c) => alCambiar(conSaltos(de, c ? lista.toSpliced(k, 1, c) : lista.toSpliced(k, 1)));
  const elegir = (k, c, texto, clase) => <Ranura rotulo={k ? `${rotulo}, ${k + 1}` : rotulo} texto={c ? `si ${nombreVariable(variableDe(e, c.v))}` : texto} vacio="Añadir condición" clase={clase}>{(cerrar) => <Menu rotulo={rotulo} valor={c?.v ?? ""} opciones={[...(c || !k ? [{ id: "", nombre: lista.length > 1 ? "Quitar esta condición" : "Siempre" }] : []), ...saltos.map((x) => ({ id: x.id, nombre: `Según ${nombreVariable(x)}`, detalle: x.nombre ? x.pregunta : "" }))]} alElegir={(id) => { if (id !== (c?.v ?? "")) poner(k, id ? saltoNuevo(variableDe(e, id)) : null); cerrar(); }} />}</Ranura>;
  if (!lista.length) return elegir(0, null, "siempre");
  return <>{lista.map((c, k) => <span key={k}>{k > 1 ? (une === "alguna" ? " o " : " y ") : k === 1 && <> <Ranura rotulo={`${rotulo}, unión`} texto={une === "alguna" ? "o" : "y"} clase="ranura--union">{(cerrar) => <Menu rotulo="Unión de condiciones" valor={une} opciones={[{ id: "todas", nombre: "y", detalle: "Se cumplen todas" }, { id: "alguna", nombre: "o", detalle: "Se cumple al menos una" }]} alElegir={(x) => { alCambiar(conSaltos(de, lista, x === "alguna")); cerrar(); }} />}</Ranura> </>}{elegir(k, c)} es <RanuraRespuesta e={e} c={c} rotulo={`Respuesta de ${nombreVariable(variableDe(e, c.v))}`} alCambiar={(x) => poner(k, x)} /></span>)} {lista.every((c) => respuesta(e, c)) && elegir(lista.length, null, "", "ranura--mas")}</>;
}

/** Respuesta que pide una condición: opciones marcadas, o una comparación con un número. */
export function RanuraRespuesta({ e, c, alCambiar, alQuitar, abierta, alCerrar, rotulo }) {
  const v = variableDe(e, c.v), marcar = (x, si) => alCambiar({ ...c, vals: v.opciones.map((o) => o.valor).filter((y) => (y === x ? si : c.vals.includes(y))) });
  return <Ranura rotulo={rotulo ?? nombreVariable(v)} texto={respuesta(e, c)} vacio="elegir respuesta" abierta={abierta} alCerrar={alCerrar}>{(cerrar) => <>
    {esNumero(v) ? <div className={cx("comparador", esEstricto(c.op) && "comparador--antes")}><CampoNumero aria-label="Valor" valor={c.n} alCambiar={(n) => alCambiar({ ...c, n })} onKeyDown={(x) => x.key === "Enter" && cerrar()} unidad={v.unidad} /><select aria-label="Comparación" value={c.op} onChange={(x) => alCambiar({ ...c, op: x.target.value })}>{Object.entries(SIGNOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
      : <div className="menu">{v.opciones.filter((o) => !o.sinDato || c.vals.includes(o.valor)).map((o) => <label key={o.valor}><input type="checkbox" checked={c.vals.includes(o.valor)} onChange={(x) => marcar(o.valor, x.target.checked)} /><span>{o.rotulo || "Sin texto"}</span></label>)}</div>}
    {v.clase === "multiple" && c.vals.length > 1 && <div className="comparador"><select aria-label="Respuestas necesarias" value={c.todas ? "todas" : "una"} onChange={(x) => { const { todas, ...y } = c; alCambiar(x.target.value === "todas" ? { ...y, todas: true } : y); }}><option value="una">Basta una</option><option value="todas">Hacen falta todas</option></select></div>}
    <div className="globo__pie">{alQuitar && <Boton tipo="enlace" onClick={() => { cerrar(); alQuitar(); }}>Quitar condición</Boton>}<Boton className="boton--compacto" onClick={cerrar}>Listo</Boton></div>
  </>}</Ranura>;
}
