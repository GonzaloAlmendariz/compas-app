export function Segmentado({ rotulo, opciones, valor, alElegir }) {
  return <div className="segmentado" role="group" aria-label={rotulo}>{opciones.map((o) => <button key={o.id} type="button" aria-pressed={o.id === valor} onClick={() => alElegir(o.id)}>{o.nombre}</button>)}</div>;
}
