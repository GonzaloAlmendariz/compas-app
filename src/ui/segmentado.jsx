import { useEffect, useRef } from "react";

export function Segmentado({ rotulo, opciones, valor, alElegir }) {
  const caja = useRef(null);
  // En el teléfono la fila se desplaza: la opción elegida queda a la vista
  useEffect(() => { const c = caja.current, b = c.querySelector("[aria-pressed=true]"); if (b && c.scrollWidth > c.clientWidth) c.scrollLeft = b.offsetLeft - (c.clientWidth - b.offsetWidth) / 2; }, [valor]);
  return <div className="segmentado" ref={caja} role="group" aria-label={rotulo}>{opciones.map((o) => <button key={o.id} type="button" aria-pressed={o.id === valor} onClick={() => alElegir(o.id)}>{o.nombre}</button>)}</div>;
}
