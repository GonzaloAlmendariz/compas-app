import { ClipboardList, Download, FileUp, Plus, Target } from "lucide-react";
import { escribirXlsx } from "../../datos/xlsx.js";
import { enFormulario, esAuto } from "../../dominio/medicion/estandar.js";
import { xlsform } from "../../dominio/medicion/xlsform.js";
import { idDesde } from "../../dominio/util.js";
import { contar, hoyIso } from "../../textos/formatos.js";
import { Boton } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";

/** Lo que se puede hacer con los indicadores ya definidos y sin registros todavía. */
export function Siguientes({ e, ir }) {
  const preguntas = enFormulario(e).filter((v) => v.clase !== "calculada" && !v.resume && !esAuto(v)).length;
  const descargar = () => bajar(`formulario-${idDesde(e.nombre)}.xlsx`, escribirXlsx(xlsform(e, hoyIso().replaceAll("-", ""))));
  return <section className="siguientes" aria-label="Pasos siguientes">
    <div className="siguiente"><ClipboardList size={20} aria-hidden /><h2>Formulario de Kobo</h2><p>{contar(preguntas, "pregunta", "preguntas")}, con sus validaciones. Se sube a Kobo como XLSForm.</p><div className="botones"><Boton tipo="principal" icono={Download} onClick={descargar}>Descargar formulario</Boton><Boton tipo="enlace" onClick={() => ir("estandar", "formulario")}>Ver preguntas</Boton></div></div>
    <div className="siguiente"><FileUp size={20} aria-hidden /><h2>Registros</h2><p>La descarga de Kobo o las hojas que ya existen. Aquí se relacionan con el formulario.</p><div className="botones"><Boton icono={FileUp} onClick={() => ir("fuentes")}>Cargar registros</Boton></div></div>
    <div className="siguiente"><Target size={20} aria-hidden /><h2>Más indicadores</h2><p>{contar(e.indicadores.length, "definido", "definidos")}. Cada uno agrega al formulario solo las preguntas que necesita.</p><div className="botones"><Boton icono={Plus} onClick={() => ir("estandar")}>Agregar indicador</Boton></div></div>
  </section>;
}
