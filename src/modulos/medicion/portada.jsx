// Datos de la portada: versión, entregable, quién lo elaboró y para quién. La usan los informes del estudio y los de la ficha.
import { CAMPOS_PORTADA, VERSIONES } from "../../dominio/medicion/portada.js";
import { Campo, Plegable } from "../../ui/piezas.jsx";

/** alCambiar recibe solo lo que cambia. revisor: nombre que va si no se escribe quién lo elaboró */
export function Portada({ portada: x = {}, revisor = "", alCambiar }) {
  const version = VERSIONES.find((v) => v.id === x.version) ?? VERSIONES[0];
  return (
    <Plegable titulo="Portada" estado={version.nombre}>
      <Campo rotulo="Versión" nota={version.id === "preliminar" ? "También se indica al pie de cada página y de cada lámina." : undefined}><select value={version.id} onChange={(y) => alCambiar({ version: y.target.value })}>{VERSIONES.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}</select></Campo>
      {CAMPOS_PORTADA.map((c) => <Campo key={c.id} rotulo={c.nombre} nota={c.id === "elaborado" && !x.elaborado && revisor ? `Sin otro nombre, va "${revisor}".` : undefined}><input value={x[c.id] ?? ""} placeholder={c.ejemplo} onChange={(y) => alCambiar({ [c.id]: y.target.value })} /></Campo>)}
    </Plegable>
  );
}
