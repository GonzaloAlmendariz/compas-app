// El informe en inglés dentro de la pantalla Informes: la vista previa ya traducida y los textos que no están en el formulario.
import { useEffect, useLayoutEffect, useRef } from "react";
import { vistaEnIngles } from "../../datos/en-ingles.js";
import { traduccion } from "../../dominio/medicion/idiomas.js";
import { delFormulario, faltaTraducir, textosDeInforme } from "../../dominio/medicion/idiomas-informe.js";
import { enLista } from "../../dominio/medicion/estandar.js";
import { EnIdioma } from "./vista-informe.jsx";
import { cambiarEstudio } from "../../estado/tienda.js";
import { dejarEnSesion } from "../../estado/sesion.js";
import { fijoEnIngles } from "../../textos/traductor.js";
import { CampoConCifras } from "../../ui/campo-cifras.jsx";
import { Boton, Campo, Plegable } from "../../ui/piezas.jsx";

/** Una vista previa con sus textos en inglés. Sin traducir la deja como está. */
export function EnIngles({ traducir, children }) {
  const raiz = useRef(null), hechos = useRef(new WeakMap()), pasar = () => { if (traducir) vistaEnIngles(raiz.current, traducir, hechos.current); };
  useLayoutEffect(pasar); useEffect(pasar); // el segundo alcanza los números de tabla, que se escriben después de dibujar
  return <div ref={raiz} className="en-ingles" lang={traducir ? "en" : undefined}>{traducir ? <EnIdioma.Provider value={traducir}>{children}</EnIdioma.Provider> : children}</div>;
}

const cuantos = (n, que) => `${n} ${n === 1 ? "texto" : "textos"} ${que}`;
/** Lo que falta para que el informe salga completo en inglés, con el lugar donde se escribe. */
export function FaltaIngles({ estudio: e, archivo, ir }) {
  const f = faltaTraducir(e, "en", archivo), partes = [f.formulario && cuantos(f.formulario, "del formulario"), f.informe && cuantos(f.informe, "del informe")].filter(Boolean);
  if (!partes.length && !f.revisar) return null;
  return <div className="aviso aviso--medio"><div>
    {partes.length > 0 && <p>Sin traducir: {enLista(partes)}. En el archivo salen en español.{f.informe > 0 && " Los del informe se escriben en \"Textos en inglés\"."}</p>}
    {f.revisar > 0 && <p>{f.revisar === 1 ? "1 traducción es" : `${f.revisar} traducciones son`} de un texto que después cambió en español.</p>}
    {(f.formulario > 0 || delFormulario(e).some((t) => traduccion(t, "en").estado === "revisar")) && <Boton tipo="enlace" onClick={() => { dejarEnSesion("formulario.cara", "idiomas"); dejarEnSesion("formulario.idioma", "en"); ir("estandar", "formulario"); }}>Traducir preguntas y respuestas en Formulario</Boton>}
  </div></div>;
}

function Texto({ t, citas, cifras }) {
  const { texto, estado } = traduccion(t, "en"), poner = (x) => cambiarEstudio((y) => t.poner(y, "en", x)), revisar = estado === "revisar", nota = `${revisar ? "El español cambió: " : "Español: "}${t.texto}`;
  return <div>{t.largo ? <CampoConCifras rotulo={t.lugar} nota={nota} citas={t.citas ? citas : undefined} cifras={cifras} valor={texto} alCambiar={poner} />
    : <Campo rotulo={t.lugar} nota={nota}><input value={texto} placeholder={fijoEnIngles(t.texto) ?? ""} onChange={(x) => poner(x.target.value)} /></Campo>}
    {revisar && <Boton tipo="enlace" onClick={() => poner(texto)}>La traducción sigue vigente</Boton>}</div>;
}
/** Textos del informe que no están en el formulario, cada uno con su español debajo. Una palabra corriente trae su traducción y se puede cambiar. */
export function TextosEnIngles({ estudio: e, archivo, citas, cifras }) {
  const n = faltaTraducir(e, "en", archivo).informe;
  return <Plegable ayuda="ingles" clase="informes__textos" titulo="Textos en inglés" estado={n ? `${n === 1 ? "Falta" : "Faltan"} ${n}` : "Completos"}>{textosDeInforme(e, archivo).map((t) => <Texto key={t.id} t={t} citas={citas} cifras={cifras} />)}</Plegable>;
}
