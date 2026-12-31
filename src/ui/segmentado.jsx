import { useEffect, useId, useRef } from "react";

/** Muchas opciones repartidas en grupos con nombre. grupos: [{ nombre, opciones }]. Un grupo sin opciones no aparece. */
export function SegmentadoEnGrupos({ rotulo, grupos, valor, alElegir }) {
  const caja = useRef(null), id = useId();
  useEffect(() => { const c = caja.current, b = c.querySelector("[aria-pressed=true]"); if (b && c.scrollWidth > c.clientWidth) c.scrollLeft = b.getBoundingClientRect().left - c.getBoundingClientRect().left + c.scrollLeft - (c.clientWidth - b.offsetWidth) / 2; }, [valor]);
  return <div className="grupos" data-ayuda="etapas" ref={caja} role="group" aria-label={rotulo}>{grupos.filter((g) => g.opciones.length).map((g, i) => <div key={g.nombre} role="group" aria-labelledby={`${id}-${i}`}><p id={`${id}-${i}`}>{g.nombre}</p><Segmentado opciones={g.opciones} valor={valor} alElegir={alElegir} /></div>)}</div>;
}

export function Segmentado({ rotulo, opciones, valor, alElegir, ayuda }) {
  const caja = useRef(null);
  // En el teléfono la fila se desplaza: la opción elegida queda a la vista
  useEffect(() => { const c = caja.current, b = c.querySelector("[aria-pressed=true]"); if (b && c.scrollWidth > c.clientWidth) c.scrollLeft = b.offsetLeft - (c.clientWidth - b.offsetWidth) / 2; }, [valor]);
  return <div className="segmentado" data-ayuda={ayuda} ref={caja} role="group" aria-label={rotulo}>{opciones.map((o) => <button key={o.id} type="button" aria-pressed={o.id === valor} onClick={() => alElegir(o.id)}>{o.nombre}</button>)}</div>;
}
