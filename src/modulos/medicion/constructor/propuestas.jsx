// Controles que la app propone para que el formulario no deje entrar un dato mal escrito. Van en la pregunta abierta y juntos en el panel del formulario. Cada uno se añade o se omite.
import { useMemo } from "react";
import { Plus } from "lucide-react";
import { aceptar, aceptarVarias, fueraDe, propuestas } from "../../../dominio/medicion/propuestas.js";
import { nombreVariable, variableDe } from "../../../dominio/medicion/estandar.js";
import { repeticionesDe } from "../../../dominio/medicion/repeticiones.js";
import { useSesion } from "../../../estado/sesion.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { contar } from "../../../textos/formatos.js";
import { Boton } from "../../../ui/piezas.jsx";

const marca = (p) => `${p.pregunta ?? p.id}|${p.texto}`; // por el texto de la pregunta: su columna cambia de nombre al cerrarla
function usePropuestas(e, orden) {
  const [omitidas, omitir] = useSesion("formulario.omitidas", []), todas = useMemo(() => propuestas(e), [e]), l = todas.filter((p) => !omitidas.includes(marca(p)));
  return { l, fuera: todas.length - l.length, anadir: (p) => cambiarEstudio((x) => aceptar(x, p), `Control añadido: ${p.texto.replace(/^./, (c) => c.toLowerCase())}`), todas: () => cambiarEstudio((x) => aceptarVarias(x, l), `${contar(l.length, "control añadido", "controles añadidos")}`),
    omitir: (p) => omitir([...omitidas, marca(p)]), mostrar: () => omitir(omitidas.filter((o) => !todas.some((p) => marca(p) === o))), porRevisar: (p) => fueraDe(p, orden?.registros ?? []) };
}
const Motivo = ({ e, p, n }) => <small>{p.motivo}.{n > 0 && ` ${contar(n, `${e.uno} que ya llegó quedaría`, `${e.varios} que ya llegaron quedarían`)} por revisar.`}</small>;

/** Las de la pregunta abierta. */
export function PropuestasDe({ e, v, orden }) {
  const { l, anadir, omitir, porRevisar } = usePropuestas(e, orden), suyas = l.filter((p) => p.variable === v.id && !(p.varias > 1));
  return suyas.length > 0 && <ul className="propone" aria-label="Controles propuestos">{suyas.map((p) => <li key={p.id}><div><b>{p.texto}</b><Motivo e={e} p={p} n={porRevisar(p)} /></div><Boton className="boton--compacto" icono={Plus} aria-label={`Añadir: ${p.texto}`} onClick={() => anadir(p)}>Añadir</Boton><Boton tipo="enlace" aria-label={`Omitir: ${p.texto}`} onClick={() => omitir(p)}>Omitir</Boton></li>)}</ul>;
}

/** Todas, con la pregunta a la que corresponde cada una. */
export function Propuestas({ e, orden, abrir }) {
  const { l, fuera, anadir, todas, omitir, mostrar, porRevisar } = usePropuestas(e, orden);
  if (!l.length && !fuera) return null;
  const de = (id) => { const v = variableDe(e, id); if (v) return { v, abre: id }; const r = repeticionesDe(e).find((x) => x.preguntas.some((p) => p.id === id)); return { v: r.preguntas.find((p) => p.id === id), abre: r.veces }; };
  return <section className="propuestas" aria-label="Controles propuestos"><div className="linea"><h3>Controles propuestos</h3>{l.length > 1 && <Boton className="boton--compacto" onClick={todas}>Añadir los {l.length}</Boton>}</div>
    {l.length > 0 && <p className="apagado">Evitan que entre un dato mal escrito.</p>}
    {l.length > 0 && <ul className="propone">{l.map((p) => { const { v, abre } = de(p.variable); return <li key={p.id}><div>{!(p.varias > 1) && <button type="button" className="boton boton--enlace" title="Abrir la pregunta" onClick={() => abrir({ tipo: "v", id: abre })}>{nombreVariable(v)}</button>}<b>{p.texto}</b><Motivo e={e} p={p} n={porRevisar(p)} /></div><Boton className="boton--compacto" icono={Plus} aria-label={`Añadir en ${nombreVariable(v)}: ${p.texto}`} onClick={() => anadir(p)}>Añadir</Boton><Boton tipo="enlace" aria-label={`Omitir en ${nombreVariable(v)}: ${p.texto}`} onClick={() => omitir(p)}>Omitir</Boton></li>; })}</ul>}
    {fuera > 0 && <p><Boton tipo="enlace" onClick={mostrar}>Mostrar {contar(fuera, "omitido", "omitidos")}</Boton></p>}</section>;
}
