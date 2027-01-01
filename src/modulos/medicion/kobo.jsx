// Kobo para quien no lo conoce: qué es, cómo se usa el formulario que sale de Compás y qué hacer sin él.
import { useState } from "react";
import { Boton, Dialogo } from "../../ui/piezas.jsx";

const Fuera = ({ a, children }) => <a href={a} target="_blank" rel="noreferrer">{children}</a>;
/** Los nombres entre comillas son los de Kobo en inglés, según su documentación (31 dic 2026). */
const PASOS = [
  ["Cuenta", <>Crea una cuenta en <Fuera a="https://www.kobotoolbox.org">kobotoolbox.org</Fuera>. Se hace una sola vez.</>],
  ["Formulario", <>Descárgalo de Compás. En Kobo pulsa "New", después "Upload an XLSForm", y elige ese archivo.</>],
  ["Publicación", <>Pulsa "Deploy" y copia el enlace que aparece en "Collect data". Para que respondan sin una cuenta, activa los envíos sin usuario ni contraseña.</>],
  ["Respuestas", <>Las personas abren el enlace en su celular o computadora, o se llena con ellas.</>],
  ["Resultados", <>En Kobo entra a "Data" y "Downloads", descarga las respuestas como XLS y carga ese archivo en Compás.</>],
];

/** Los primeros pasos, a la vista. */
export const PasosDeKobo = ({ hasta = PASOS.length }) => <ol className="pasos-kobo">{PASOS.slice(0, hasta).map(([n, t]) => <li key={n}><b>{n}</b><span>{t}</span></li>)}</ol>;

export function AcercaDeKobo({ tipo = "enlace" }) {
  const [abierto, abrir] = useState(false), cerrar = () => abrir(false);
  return <><Boton tipo={tipo} onClick={() => abrir(true)}>¿Qué es Kobo?</Boton>
    {abierto && <Dialogo titulo="Kobo" alCerrar={cerrar} acciones={<Boton tipo="principal" onClick={cerrar}>Cerrar</Boton>}>
      <p>Kobo (KoboToolbox) es un servicio en línea para llenar formularios desde un celular o una computadora, también sin conexión. Compás prepara el formulario, Kobo recibe las respuestas y Compás calcula los resultados.</p>
      <PasosDeKobo />
      <p>Lo administra otra organización y las respuestas se guardan en su servidor. Tiene un <Fuera a="https://www.kobotoolbox.org/pricing">plan gratuito</Fuera> para organizaciones sin fines de lucro, entidades públicas e instituciones educativas.</p>
      <p>Sin Kobo, Compás también recibe un Excel o las respuestas de un formulario en papel.</p>
    </Dialogo>}</>;
}
