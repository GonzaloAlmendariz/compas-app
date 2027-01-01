// Lienzo: una superficie que se desplaza y se acerca, con el mapa pequeño, sus controles y sus teclas. No conoce qué se dibuja en él.
import { Maximize, Minus, Plus } from "lucide-react";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { acercar, aLaVista, aLienzo, ajustar, deRueda, inicial, mostrar, sujetar } from "../dominio/lienzo/camara.js";
import { useSesion } from "../estado/sesion.js";
import { escribiendo } from "./atajos.jsx";
import { cx } from "./piezas.jsx";

const FIJO = "button, a, input, select, textarea, label, summary, [data-fijo]", suave = () => !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
/**
 * @param caja { x, y, w, h } de todo lo dibujado
 * @param cajas lo que se ve en el mapa pequeño: [{ id, x, y, w, h, clase }]
 * @param memoria nombre con el que se recuerda la cámara
 * @param margen del primer encuadre
 * @param tapado ancho que ocupa un panel sobre la derecha
 * @param sinPequeno cuando el contenido siempre cabe a lo ancho y basta con bajar
 * @param nota una línea en la franja de los controles
 * @param encima controles y paneles que no se mueven con la cámara
 * La referencia da: mundo(clientX, clientY), escala(), visible(), ver(caja), ajustar(), empujar(clientX, clientY)
 */
const PIE = 44; // alto de la franja de los controles de acercar: lo dibujado termina donde ella empieza
export const Lienzo = forwardRef(function Lienzo({ rotulo, caja, cajas = [], memoria, margen = 32, tapado = 0, sinPequeno, nota, encima, alFondo, alTeclear, clase, ayuda, children }, ref) {
  const raiz = useRef(null), [guardada, guardar] = useSesion(`${memoria}.camara`, null), [ventana, medir] = useState(null), [camara, poner] = useState(guardada), [mueve, mover] = useState(false), vivo = useRef({}), [agarra, agarrar] = useState(false);
  const c = camara ?? { x: 32, y: 32, z: 1 }; vivo.current = { ...vivo.current, camara: c, ventana, caja, tapado, tocada: vivo.current.tocada ?? Boolean(guardada) };
  const cambiar = useCallback((f, lento) => {
    const v = vivo.current; if (!v.ventana) return; v.tocada = true; const n = sujetar(f(v.camara, v.ventana), v.ventana, v.caja); v.camara = n;
    mover(Boolean(lento) && suave()); poner(n); clearTimeout(v.reloj); v.reloj = setTimeout(() => guardar(n), 250);
  }, []);
  useEffect(() => () => clearTimeout(vivo.current.reloj), []);
  useLayoutEffect(() => {
    const r = raiz.current, f = () => medir((a) => { const w = r.clientWidth, h = Math.max(0, r.clientHeight - PIE); return a?.w === w && a.h === h ? a : { w, h }; }); f();
    if (typeof ResizeObserver === "undefined") return; const ro = new ResizeObserver(f); ro.observe(r); return () => ro.disconnect();
  }, []);
  // Hasta que la persona mueve la cámara, el encuadre sigue al contenido
  useLayoutEffect(() => { if (ventana?.w && !vivo.current.tocada) poner(inicial(ventana, caja, { margen })); }, [ventana, caja.x, caja.y, caja.w, caja.h]);
  useLayoutEffect(() => { if (document.querySelector(".globo")) raiz.current.dispatchEvent(new Event("scroll")); }, [c.x, c.y, c.z]); // un globo abierto sigue a su botón
  const local = (x, y) => { const r = raiz.current.getBoundingClientRect(); return [x - r.left, y - r.top]; }, centro = () => [((ventana?.w ?? 0) - tapado) / 2, (ventana?.h ?? 0) / 2];
  const paso = (k) => cambiar((a) => acercar(a, k, ...centro()), true), entero = () => cambiar((a, v) => ajustar(v, vivo.current.caja, { tapado: vivo.current.tapado }), true);
  useImperativeHandle(ref, () => ({
    raiz: () => raiz.current, escala: () => vivo.current.camara.z, ajustar: entero, visible: () => aLaVista(vivo.current.camara, { w: (vivo.current.ventana?.w ?? 0) - vivo.current.tapado, h: vivo.current.ventana?.h ?? 0 }),
    mundo: (x, y) => aLienzo(vivo.current.camara, ...local(x, y)),
    ver: (b, lento = true) => { const v = vivo.current; if (v.ventana && mostrar(v.camara, v.ventana, b, { tapado: v.tapado }) !== v.camara) cambiar((a, w) => mostrar(a, w, b, { tapado: v.tapado }), lento); },
    /** Al arrastrar cerca del borde, el lienzo avanza. */
    empujar: (x, y) => { const [a, b] = local(x, y), v = vivo.current.ventana, eje = (p, largo) => (p < 36 ? 9 : p > largo - 36 ? -9 : 0), dx = eje(a, v?.w ?? 0), dy = eje(b, v?.h ?? 0); if (!v || (!dx && !dy)) return false; cambiar((k) => ({ ...k, x: k.x + dx, y: k.y + dy })); return true; },
  }));
  useEffect(() => { // React registra la rueda como pasiva y no deja evitar que la página se amplíe
    const r = raiz.current, f = (x) => { if (x.target.closest("[data-quieto]")) return; x.preventDefault(); const p = deRueda(x); cambiar((a) => (p.factor ? acercar(a, p.factor, ...local(x.clientX, x.clientY)) : { ...a, x: a.x + p.dx, y: a.y + p.dy })); };
    r.addEventListener("wheel", f, { passive: false }); return () => r.removeEventListener("wheel", f);
  }, []);
  const bajar = (x) => {
    const medio = x.button === 1; if (!medio && (x.button || x.target.closest(FIJO))) return;
    if (medio) x.preventDefault(); let xa = x.clientX, ya = x.clientY, lejos = 0; const id = x.pointerId;
    const sigue = (m) => { if (m.pointerId !== id) return; const dx = m.clientX - xa, dy = m.clientY - ya; lejos += Math.hypot(dx, dy); if (lejos < 4) return; xa = m.clientX; ya = m.clientY; agarrar(true); cambiar((a) => ({ ...a, x: a.x + dx, y: a.y + dy })); };
    const fin = (m) => { if (m.pointerId !== id) return; removeEventListener("pointermove", sigue); removeEventListener("pointerup", fin); removeEventListener("pointercancel", fin); agarrar(false); if (lejos < 4 && !medio) alFondo?.(); };
    addEventListener("pointermove", sigue); addEventListener("pointerup", fin); addEventListener("pointercancel", fin);
  };
  const teclas = (x) => {
    if (escribiendo(x) || x.ctrlKey || x.metaKey || x.altKey || x.defaultPrevented) return; if (alTeclear?.(x)) return x.preventDefault();
    const flecha = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[x.key];
    if (flecha && x.target === raiz.current) cambiar((a) => ({ ...a, x: a.x + flecha[0], y: a.y + flecha[1] }), true);
    else if (x.key === "+" || x.key === "=") paso(1.25); else if (x.key === "-") paso(0.8); else if (x.key === "0") cambiar((a) => acercar(a, 1 / a.z, ...centro()), true); else if (x.key === "f" || x.key === "F") entero(); else return;
    x.preventDefault();
  };
  // Con Tab se puede llegar a algo que no está a la vista: el lienzo va hasta ahí y no se desplaza por su cuenta
  const aSuSitio = () => { const r = raiz.current; if (r.scrollLeft || r.scrollTop) { r.scrollLeft = 0; r.scrollTop = 0; } };
  const enfoca = (x) => { const r = raiz.current; aSuSitio(); if (x.target === r || x.target.closest("[data-fijo]") || !x.target.matches(":focus-visible")) return; const b = x.target.getBoundingClientRect(), p = aLienzo(vivo.current.camara, ...local(b.left, b.top)), z = vivo.current.camara.z; const n = mostrar(vivo.current.camara, vivo.current.ventana ?? { w: 0, h: 0 }, { ...p, w: b.width / z, h: b.height / z }, { tapado }); if (n !== vivo.current.camara) cambiar(() => n, true); };
  const vista = ventana && aLaVista(c, { w: ventana.w - tapado, h: ventana.h }), cabe = !vista || sinPequeno || (caja.w < vista.w * 1.4 && caja.h < vista.h * 1.4 && caja.x < vista.x + vista.w && caja.x + caja.w > vista.x && caja.y < vista.y + vista.h && caja.y + caja.h > vista.y);
  return <div ref={raiz} className={cx("superficie", agarra && "superficie--agarra", clase)} role="group" aria-label={rotulo} data-ayuda={ayuda} tabIndex={0} style={{ "--z": c.z, "--ventana": `${ventana?.w || 800}px`, backgroundPosition: `${c.x}px ${c.y}px`, backgroundSize: `${24 * Math.max(c.z, 0.5)}px ${24 * Math.max(c.z, 0.5)}px` }} onPointerDown={bajar} onKeyDown={teclas} onFocus={enfoca} onScroll={aSuSitio}>
    <div className={cx("superficie__mundo", mueve && "superficie__mundo--suave")} style={{ transform: `translate(${c.x}px, ${c.y}px) scale(${c.z})` }} onTransitionEnd={(x) => { if (x.target === x.currentTarget) mover(false); }}>{children}</div>
    <div className="superficie__pie" data-fijo>{nota}
      {!cabe && vista && <Pequeno tapado={tapado} caja={caja} cajas={cajas} vista={vista} irA={(px, py) => cambiar((a, v) => ({ ...a, x: (v.w - tapado) / 2 - px * a.z, y: v.h / 2 - py * a.z }))} />}
      <div className="superficie__zoom" role="group" aria-label="Tamaño"><button type="button" aria-label="Alejar" title="Alejar (-)" onClick={() => paso(0.8)}><Minus size={16} aria-hidden /></button><button type="button" className="superficie__valor" title="Tamaño real (0)" onClick={() => cambiar((a) => acercar(a, 1 / a.z, ...centro()), true)}>{Math.round(c.z * 100)} %</button><button type="button" aria-label="Acercar" title="Acercar (+)" onClick={() => paso(1.25)}><Plus size={16} aria-hidden /></button><button type="button" aria-label="Ver todo" title="Ver todo (F)" onClick={entero}><Maximize size={16} aria-hidden /></button></div>
    </div>
    {encima}
  </div>;
});

/** El mapa pequeño: dónde está lo que se ve. Se pulsa o se arrastra para ir a otra parte. Las teclas del lienzo hacen lo mismo. */
function Pequeno({ caja, cajas, vista, tapado, irA }) {
  const m = 40, x = Math.min(caja.x, vista.x) - m, y = Math.min(caja.y, vista.y) - m, w = Math.max(caja.x + caja.w, vista.x + vista.w) + m - x, h = Math.max(caja.y + caja.h, vista.y + vista.h) + m - y, svg = useRef(null);
  const ir = (ev) => { const r = svg.current.getBoundingClientRect(), k = Math.min(r.width / w, r.height / h); irA(x + w / 2 + (ev.clientX - r.left - r.width / 2) / k, y + h / 2 + (ev.clientY - r.top - r.height / 2) / k); };
  return <svg ref={svg} className="superficie__pequeno" style={{ right: tapado + 12 }} viewBox={`${x} ${y} ${w} ${h}`} aria-hidden onPointerDown={(p) => { if (p.button) return; p.currentTarget.setPointerCapture(p.pointerId); ir(p); }} onPointerMove={(p) => { if (p.buttons === 1) ir(p); }}>
    {cajas.map((b) => <rect key={b.id} className={b.clase} x={b.x} y={b.y} width={b.w} height={b.h} rx={w / 60} />)}<rect className="es-vista" x={vista.x} y={vista.y} width={vista.w} height={vista.h} rx={w / 80} /></svg>;
}

/**
 * Unir arrastrando. Lo que recibe lleva data-soltar="id". Un toque sin mover queda como clic.
 * @param alSoltar (origen, destino, { x, y } de la ventana)
 * @returns [union, empezar] union: { id, x, y en el lienzo, cx, cy en la ventana, sobre }
 */
export function useUnir(lienzo, alSoltar) {
  const [union, poner] = useState(null), limpiar = useRef(null), vigente = useRef(null); vigente.current = alSoltar;
  useEffect(() => () => limpiar.current?.(), []);
  const empezar = (id) => (ev) => {
    if (ev.button || limpiar.current) return;
    const x0 = ev.clientX, y0 = ev.clientY, puntero = ev.pointerId, destino = (x, y) => document.elementFromPoint(x, y)?.closest("[data-soltar]")?.dataset.soltar;
    let movio = false, xa = x0, ya = y0, cuadro = 0;
    const seguir = () => poner({ id, ...lienzo.current.mundo(xa, ya), cx: xa, cy: ya, sobre: destino(xa, ya) }), correr = () => { if (lienzo.current?.empujar(xa, ya)) seguir(); cuadro = requestAnimationFrame(correr); };
    const cerrar = () => { cancelAnimationFrame(cuadro); removeEventListener("pointermove", mover); removeEventListener("pointerup", fin); removeEventListener("pointercancel", cerrar); removeEventListener("keydown", tecla, true); limpiar.current = null; poner(null); };
    const mover = (x) => { if (x.pointerId !== puntero || (!movio && Math.hypot(x.clientX - x0, x.clientY - y0) < 6)) return; if (!movio) cuadro = requestAnimationFrame(correr); movio = true; x.preventDefault(); xa = x.clientX; ya = x.clientY; seguir(); };
    const fin = (x) => {
      if (x.pointerId !== puntero) return; const d = movio && destino(x.clientX, x.clientY); cerrar(); if (!movio) return;
      const anular = (c) => { c.stopPropagation(); c.preventDefault(); }; addEventListener("click", anular, true); setTimeout(() => removeEventListener("click", anular, true), 50); // el clic que sigue al arrastre no elige nada
      if (d) vigente.current(id, d, { x: x.clientX, y: x.clientY });
    };
    const tecla = (k) => { if (k.key === "Escape") { k.preventDefault(); k.stopPropagation(); cerrar(); } };
    addEventListener("pointermove", mover, { passive: false }); addEventListener("pointerup", fin); addEventListener("pointercancel", cerrar); addEventListener("keydown", tecla, true); limpiar.current = cerrar;
  };
  return [union, empezar];
}

/** Mover una caja arrastrándola. @param alMover (id, dx, dy, termino) en medidas del lienzo */
export function useMover(lienzo, alMover) {
  const vigente = useRef(null); vigente.current = alMover;
  return (id) => (ev) => {
    if (ev.button) return; const x0 = ev.clientX, y0 = ev.clientY, puntero = ev.pointerId, z = lienzo.current.escala(); let movio = false;
    const mover = (x) => { if (x.pointerId !== puntero || (!movio && Math.hypot(x.clientX - x0, x.clientY - y0) < 6)) return; movio = true; vigente.current(id, (x.clientX - x0) / z, (x.clientY - y0) / z, false); };
    const fin = (x) => { if (x.pointerId !== puntero) return; removeEventListener("pointermove", mover); removeEventListener("pointerup", fin); removeEventListener("pointercancel", fin); if (!movio) return;
      const anular = (c) => { c.stopPropagation(); c.preventDefault(); }; addEventListener("click", anular, true); setTimeout(() => removeEventListener("click", anular, true), 50); vigente.current(id, (x.clientX - x0) / z, (x.clientY - y0) / z, true); };
    addEventListener("pointermove", mover); addEventListener("pointerup", fin); addEventListener("pointercancel", fin);
  };
}
