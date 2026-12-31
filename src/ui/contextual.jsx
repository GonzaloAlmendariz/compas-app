// Menú del clic derecho. Repite acciones que ya están a la vista, nunca es la única forma de hacer algo.
import { useEffect, useLayoutEffect, useRef, useState } from "react";

let mostrar = () => {};
/** Para onContextMenu. acciones: lista de { texto, hacer, icono, motivo }, o "-" para separar. */
export const conMenu = (acciones) => (x) => {
  if (x.defaultPrevented || x.target.closest("input, textarea, select") || String(getSelection?.() ?? "")) return; // ahí sirve el menú del sistema, para copiar y pegar
  const l = acciones().filter(Boolean); if (!l.length) return;
  x.preventDefault(); const r = x.currentTarget.getBoundingClientRect(), teclado = !x.clientX && !x.clientY;
  mostrar({ x: teclado ? r.left + 24 : x.clientX, y: teclado ? r.top + 24 : x.clientY, l, vuelve: document.activeElement });
};
export const copiar = (texto) => navigator.clipboard?.writeText(texto).catch(() => {});

export function Contextual() {
  const [m, poner] = useState(null), caja = useRef(null), cerrar = () => { poner(null); m?.vuelve?.focus?.({ preventScroll: true }); };
  useEffect(() => { mostrar = poner; return () => { mostrar = () => {}; }; }, []);
  useLayoutEffect(() => {
    const c = caja.current; if (!m || !c) return;
    const { offsetWidth: w, offsetHeight: h } = c; c.style.left = `${Math.max(8, Math.min(m.x, innerWidth - w - 8))}px`; c.style.top = `${m.y + h > innerHeight - 8 ? Math.max(8, m.y - h) : m.y}px`;
    c.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
  }, [m]);
  useEffect(() => {
    if (!m) return; const fuera = (x) => { if (!caja.current?.contains(x.target)) poner(null); }, ido = () => poner(null);
    addEventListener("pointerdown", fuera, true); addEventListener("resize", ido); addEventListener("blur", ido); addEventListener("wheel", fuera, { passive: true });
    return () => { removeEventListener("pointerdown", fuera, true); removeEventListener("resize", ido); removeEventListener("blur", ido); removeEventListener("wheel", fuera); };
  }, [m]);
  if (!m) return null;
  const teclas = (x) => {
    x.stopPropagation(); if (x.key === "Escape" || x.key === "Tab") { x.preventDefault(); return cerrar(); }
    const p = { ArrowDown: 1, ArrowUp: -1 }[x.key]; if (!p) return; x.preventDefault();
    const l = [...caja.current.querySelectorAll("button:not(:disabled)")]; l[(l.indexOf(document.activeElement) + p + l.length) % l.length]?.focus();
  };
  return <div ref={caja} className="contextual" role="menu" aria-label="Acciones" onKeyDown={teclas} onContextMenu={(x) => x.preventDefault()}>{m.l.map((a, k) => a === "-" ? <hr key={k} /> : <button key={a.texto} type="button" role="menuitem" disabled={Boolean(a.motivo)} title={a.motivo || undefined} onClick={() => { cerrar(); a.hacer(); }}>{a.icono ? <a.icono size={16} aria-hidden /> : <i />}<span>{a.texto}</span></button>)}</div>;
}
