// Arrastre de preguntas y secciones en la lista del formulario. Las flechas de cada fila hacen lo mismo sin arrastrar.
import { GripVertical } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { avisar } from "../../../estado/tienda.js";
import { cx } from "../../../ui/piezas.jsx";

/**
 * Cada fila que recibe lleva data-fila="id". El destino es el borde más cercano de la fila que está bajo el puntero.
 * @param probar función (id, destino, "antes" | "despues") → { variables } o { motivo }
 * @param marca nombre del atributo de cada fila, si no es data-fila
 * @returns {{ asa, donde }} asa: propiedades del botón que inicia el arrastre. donde: { id, destino, lado, motivo } mientras se arrastra
 */
export function useArrastre(probar, soltar, marca = "fila") {
  const [donde, poner] = useState(null), vigente = useRef(null), limpiar = useRef(null);
  vigente.current = { probar, soltar };
  useEffect(() => () => limpiar.current?.(), []);
  const iniciar = (id) => (ev) => {
    if (ev.button || limpiar.current) return;
    ev.preventDefault();
    const y0 = ev.clientY, puntero = ev.pointerId; let ultimo = null, x = ev.clientX, y = y0, movio = false, cuadro = 0;
    const buscar = () => {
      const cerca = document.elementFromPoint(x, y)?.closest(`[data-${marca}]`), fila = (id.startsWith("s:") && cerca?.closest(".seccion")) || cerca, destino = fila?.dataset[marca];
      if (!destino || destino === id) { ultimo = null; poner({ id }); return; }
      const r = (fila.querySelector(":scope > .reactivo__fila, :scope > .preg__caja") ?? fila).getBoundingClientRect(), lado = y < r.top + r.height / 2 ? "antes" : "despues";
      if (ultimo?.destino !== destino || ultimo.lado !== lado) { ultimo = { id, destino, lado, motivo: vigente.current.probar(id, destino, lado).motivo ?? "" }; poner(ultimo); }
    };
    const lateral = marca === "indice" && ev.currentTarget.closest(".tipos"), caja = lateral || (document.querySelector("main") ?? document.documentElement), borde = lateral ? lateral.getBoundingClientRect() : { top: 0, bottom: innerHeight }, correr = () => { const paso = y < borde.top + (lateral ? 36 : 110) ? -10 : y > borde.bottom - (lateral ? 36 : 72) ? 10 : 0; if (paso && movio) { caja.scrollTop += paso; buscar(); } cuadro = requestAnimationFrame(correr); }; // cerca del borde, la página avanza
    const mover = (m) => { if (m.pointerId !== puntero) return; x = m.clientX; y = m.clientY; if (!movio && Math.abs(y - y0) < 5) return; movio = true; m.preventDefault(); buscar(); };
    const cerrar = () => { cancelAnimationFrame(cuadro); removeEventListener("pointermove", mover); removeEventListener("pointerup", fin); removeEventListener("pointercancel", cerrar); removeEventListener("keydown", tecla, true); limpiar.current = null; poner(null); };
    const fin = (m) => { if (m.pointerId !== puntero) return; const u = ultimo; cerrar(); if (u) { if (u.motivo) avisar(`${u.motivo}.`); else vigente.current.soltar(u.id, u.destino, u.lado); } };
    const tecla = (k) => { if (k.key === "Escape") { k.preventDefault(); k.stopPropagation(); cerrar(); } };
    addEventListener("pointermove", mover, { passive: false }); addEventListener("pointerup", fin); addEventListener("pointercancel", cerrar); addEventListener("keydown", tecla, true);
    cuadro = requestAnimationFrame(correr); limpiar.current = cerrar;
  };
  return { donde, iniciar };
}

/** Clase de una fila mientras algo se arrastra: la que se lleva, o el borde donde caería. */
export const claseArrastre = (d, id) => cx(d?.id === id && "fila--llevada", d?.destino === id && `fila--${id.startsWith("s:") && !d.id.startsWith("s:") ? "dentro" : d.lado}`, d?.destino === id && d.motivo && "fila--no");
/** No es un botón: para el teclado y los lectores de pantalla están las flechas. */
export const Asa = ({ alIniciar, clase = "" }) => <span className={cx("asa", clase)} aria-hidden title="Arrastrar" onPointerDown={alIniciar}><GripVertical size={16} /></span>;
