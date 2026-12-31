// Lo que dicen los registros simulados sobre la definición, sin tener datos todavía.
import { useEffect, useState } from "react";
import { validarEstandar } from "../../../dominio/medicion/estandar.js";
import { examinar } from "../../../dominio/medicion/simulacro.js";

let ultimo = { clave: "", fallas: [] };
/** Fallas de la definición vigente. Se buscan cuando se deja de escribir, porque llenar cientos de registros toma una fracción de segundo. */
export function useExamen(e) {
  const clave = JSON.stringify([e.variables, e.indicadores.map(({ meta, sentido, origen, ...i }) => i), e.reglas, e.secciones, e.repeticiones]), [hallado, poner] = useState(ultimo);
  useEffect(() => {
    if (ultimo.clave === clave) return poner(ultimo);
    const t = setTimeout(() => { let fallas = []; try { fallas = validarEstandar(e).length ? [] : examinar(e); } catch { /* una definición a medio escribir no se puede simular: no hay nada que decir */ } ultimo = { clave, fallas }; poner(ultimo); }, 500);
    return () => clearTimeout(t);
  }, [clave]);
  return hallado.clave === clave ? hallado.fallas : [];
}

/** Lo que toca a un indicador o a una variable, junto a su definición. */
export function EnSimulados({ e, indicador, variable }) {
  const l = useExamen(e).filter((x) => (indicador ? x.indicador === indicador : x.variable === variable));
  return l.length > 0 && <div className="aviso aviso--medio aviso--lista"><p>En registros simulados:</p><ul>{l.map((x) => <li key={x.texto}>{x.texto}.</li>)}</ul></div>;
}
/** Todas, con enlace a lo que hay que revisar. */
export function Simulados({ e, elegir, ir }) {
  const l = useExamen(e);
  return l.length > 0 && <section><h3>En registros simulados</h3><ul className="errores">{l.map((x) => <li key={x.texto}><button type="button" className="boton boton--enlace" onClick={() => (x.indicador ? elegir({ tipo: "i", id: x.indicador }) : x.variable ? elegir({ tipo: "v", id: x.variable }) : ir("estandar", "formulario"))}>{x.texto}</button></li>)}</ul></section>;
}
