import { ClipboardList, Download, FileUp, Plus, Target } from "lucide-react";
import { escribirXlsx } from "../../datos/xlsx.js";
import { enFormulario, esAuto } from "../../dominio/medicion/estandar.js";
import { xlsform } from "../../dominio/medicion/xlsform.js";
import { idDesde } from "../../dominio/util.js";
import { contar, hoyIso } from "../../textos/formatos.js";
import { Boton } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";
import { AcercaDeKobo } from "./kobo.jsx";

/** Lo que se puede hacer con las preguntas ya definidas y sin registros todavía. */
export function Siguientes({ e, ir }) {
  const preguntas = enFormulario(e).filter((v) => v.clase !== "calculada" && !v.resume && !esAuto(v)).length;
  const descargar = () => bajar(`formulario-${idDesde(e.nombre)}.xlsx`, escribirXlsx(xlsform(e, hoyIso().replaceAll("-", ""))));
  return <section className="siguientes" aria-label="Pasos siguientes">
    <div className="siguiente"><ClipboardList size={20} aria-hidden /><h2>Formulario</h2><p>{contar(preguntas, "pregunta", "preguntas")}, con sus validaciones. El archivo se sube a Kobo, donde se llena desde un celular o una computadora.</p><div className="botones"><Boton tipo="principal" icono={Download} onClick={descargar}>Descargar formulario</Boton><Boton tipo="enlace" onClick={() => ir("estandar", "formulario")}>Ver preguntas</Boton><AcercaDeKobo /></div></div>
    <div className="siguiente"><FileUp size={20} aria-hidden /><h2>Registros</h2><p>Las respuestas descargadas de Kobo o un Excel que ya existe. Compás relaciona sus columnas con las preguntas.</p><div className="botones"><Boton icono={FileUp} onClick={() => ir("fuentes")}>Cargar registros</Boton></div></div>
    <div className="siguiente"><Target size={20} aria-hidden /><h2>Indicadores</h2><p>{e.indicadores.length ? `${contar(e.indicadores.length, "definido", "definidos")}.` : "Ninguno todavía."} Son las cifras que se calculan con las respuestas. Se definen antes o después de recogerlas.</p><div className="botones"><Boton icono={Plus} onClick={() => ir("estandar")}>Agregar indicador</Boton></div></div>
  </section>;
}
