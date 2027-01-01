import { ClipboardList, FileUp, QrCode, Plus, Target } from "lucide-react";
import { cuantasPreguntas } from "../../dominio/medicion/control.js";
import { contar } from "../../textos/formatos.js";
import { Boton } from "../../ui/piezas.jsx";
import { AcercaDeKobo } from "./kobo.jsx";

/** Lo que se puede hacer con las preguntas ya definidas y sin registros todavía. */
export function Siguientes({ e, ir }) {
  const preguntas = cuantasPreguntas(e);
  return <section className="siguientes" aria-label="Pasos siguientes">
    <div className="siguiente"><ClipboardList size={20} aria-hidden /><h2>Formulario</h2><p>{preguntas ? `${contar(preguntas, "pregunta", "preguntas")}, con sus validaciones. Se publica con Kobo y se responde desde un celular o una computadora, con un enlace o un código QR.` : "Sin preguntas todavía. Con ellas se arma el formulario, que se responde desde un celular o una computadora."}</p><div className="botones">{preguntas ? <><Boton tipo="principal" icono={QrCode} onClick={() => ir("publicacion")}>Publicar</Boton><Boton tipo="enlace" onClick={() => ir("estandar", "formulario")}>Ver preguntas</Boton></> : <Boton tipo="principal" icono={Plus} onClick={() => ir("estandar", "formulario")}>Añadir preguntas</Boton>}<AcercaDeKobo /></div></div>
    <div className="siguiente"><FileUp size={20} aria-hidden /><h2>Registros</h2><p>Las respuestas descargadas de Kobo o un Excel que ya existe. Compás relaciona sus columnas con las preguntas.</p><div className="botones"><Boton icono={FileUp} onClick={() => ir("fuentes")}>Cargar registros</Boton></div></div>
    <div className="siguiente"><Target size={20} aria-hidden /><h2>Indicadores</h2><p>{e.indicadores.length ? `${contar(e.indicadores.length, "definido", "definidos")}.` : "Ninguno todavía."} Son las cifras que se calculan con las respuestas. Se definen antes o después de recogerlas.</p><div className="botones"><Boton icono={Plus} onClick={() => ir("estandar")}>Añadir indicador</Boton></div></div>
  </section>;
}
