import { Check, X } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { OPERACIONES, SIGNOS, esNumero, respuesta, variable } from "./modelo.js";

export function Boton({ icono: I, tipo = "borde", motivo, children, ...p }) {
  return <button type="button" className={`boton boton--${tipo}`} disabled={Boolean(motivo)} title={motivo || p.title} {...p}>{I && <I size={16} aria-hidden />}{children}</button>;
}
export function Segmentado({ rotulo, opciones, valor, alElegir }) {
  return <div className="segmentado" role="group" aria-label={rotulo}>{opciones.map((o) => <button key={o.id} type="button" aria-pressed={o.id === valor} onClick={() => alElegir(o.id)}>{o.icono && <o.icono size={16} aria-hidden />}{o.nombre}</button>)}</div>;
}
export function Campo({ rotulo, children }) {
  const id = useId();
  return <div className="campo"><label htmlFor={id}>{rotulo}</label>{children(id)}</div>;
}
/** Número que se puede dejar vacío mientras se escribe. */
export function Numero({ valor, alCambiar, ...p }) {
  return <input type="text" inputMode="numeric" className="numero" value={valor ?? ""} onChange={(x) => { const t = x.target.value.replace(/\D/g, "").slice(0, 6); alCambiar(t === "" ? null : Number(t)); }} {...p} />;
}

/** Parte editable de una frase: un botón con su valor y un panel con las opciones. */
export function Ranura({ rotulo, texto, vacio = "elegir", abierta = false, alCerrar, clase = "", children }) {
  const [abierto, abrir] = useState(abierta), [lugar, ubicar] = useState(null), boton = useRef(null), panel = useRef(null);
  const cerrar = useCallback((foco) => { abrir(false); ubicar(null); alCerrar?.(); if (foco) boton.current?.focus({ preventScroll: true }); }, [alCerrar]);
  useLayoutEffect(() => {
    if (!abierto) return;
    const poner = () => {
      if (innerWidth <= 760) return ubicar({ hoja: true });
      const r = boton.current.getBoundingClientRect(), p = panel.current, alto = p?.offsetHeight ?? 200, ancho = p?.offsetWidth ?? 260;
      ubicar({ left: Math.max(8, Math.min(r.left, innerWidth - ancho - 8)), top: r.bottom + 6 + alto > innerHeight && r.top - alto - 6 > 8 ? r.top - alto - 6 : Math.min(r.bottom + 6, Math.max(8, innerHeight - alto - 8)) });
    };
    poner();
    panel.current?.querySelector("[aria-checked=true], button, input")?.focus({ preventScroll: true });
    addEventListener("scroll", poner, true); addEventListener("resize", poner);
    return () => { removeEventListener("scroll", poner, true); removeEventListener("resize", poner); };
  }, [abierto]);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e) => { if (!panel.current?.contains(e.target) && !boton.current?.contains(e.target)) cerrar(false); };
    addEventListener("pointerdown", fuera, true);
    return () => removeEventListener("pointerdown", fuera, true);
  }, [abierto, cerrar]);
  return <>
    <button ref={boton} type="button" className={`ranura ${texto ? "" : "ranura--vacia"} ${clase}`} aria-haspopup="dialog" aria-expanded={abierto} aria-label={`${rotulo}: ${texto || "sin definir"}`} onClick={(e) => { e.stopPropagation(); abierto ? cerrar(true) : abrir(true); }}>{texto || vacio}</button>
    {abierto && createPortal(<div className={lugar?.hoja ? "velo" : undefined}><div ref={panel} className={`globo ${lugar?.hoja ? "globo--hoja" : ""}`} role="dialog" aria-label={rotulo} style={lugar?.hoja ? undefined : { left: lugar?.left ?? 0, top: lugar?.top ?? 0, visibility: lugar ? "visible" : "hidden" }}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(true); } }}>
      <div className="globo__titulo"><b>{rotulo}</b><button type="button" className="boton boton--icono" aria-label="Cerrar" onClick={() => cerrar(true)}><X size={16} aria-hidden /></button></div>
      {children(() => cerrar(true))}
    </div></div>, document.body)}
  </>;
}
export function Menu({ opciones, valor, alElegir }) {
  return <div className="menu" role="radiogroup">{opciones.map((o) => <button key={o.id} type="button" role="radio" aria-checked={o.id === valor} disabled={Boolean(o.motivo)} title={o.motivo} onClick={() => alElegir(o.id)}>
    <span>{o.nombre}{(o.motivo || o.detalle) && <small>{o.motivo || o.detalle}</small>}</span>{o.id === valor && <Check size={16} aria-hidden />}</button>)}</div>;
}
export function Casillas({ opciones, elegidas, alCambiar }) {
  return <div className="menu">{opciones.map((o) => <label key={o.valor}><input type="checkbox" checked={elegidas.includes(o.valor)} onChange={(x) => alCambiar(opciones.map((y) => y.valor).filter((y) => (y === o.valor ? x.target.checked : elegidas.includes(y))))} /><span>{o.rotulo || "Sin texto"}</span></label>)}</div>;
}

/** Respuesta que pide una condición. Se usa igual en las tres vistas. */
export function RanuraRespuesta({ e, c, alCambiar, alQuitar, abierta, alCerrar, clase, rotulo }) {
  const v = variable(e, c.v);
  return <Ranura rotulo={rotulo ?? v.nombre} texto={respuesta(e, c)} vacio="elegir respuesta" abierta={abierta} alCerrar={alCerrar} clase={clase}>{(cerrar) => <>
    {esNumero(v) ? <div className="regla"><select aria-label="Comparación" value={c.op} onChange={(x) => alCambiar({ ...c, op: x.target.value })}>{Object.entries(SIGNOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><Numero aria-label="Valor" valor={c.n} alCambiar={(n) => alCambiar({ ...c, n })} onKeyDown={(x) => x.key === "Enter" && cerrar()} /><span>{v.unidad}</span></div>
      : <Casillas opciones={v.opciones} elegidas={c.vals} alCambiar={(vals) => alCambiar({ ...c, vals })} />}
    {alQuitar && <div className="globo__pie"><Boton tipo="enlace" onClick={() => { cerrar(); alQuitar(); }}>Quitar variable</Boton></div>}
  </>}</Ranura>;
}
export const formula = (e, v) => `${variable(e, v.a)?.nombre ?? "?"} ${OPERACIONES[v.op]} ${variable(e, v.b)?.nombre ?? "?"}`;
