import { FileSpreadsheet } from "lucide-react";
import { columnaEnTexto, hojasDeBaseIntegrada } from "../../datos/base-integrada.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { esAuto, nombreVariable, preguntasDe } from "../../dominio/medicion/estandar.js";
import { idDesde } from "../../dominio/util.js";
import { hoyIso } from "../../textos/formatos.js";
import { Boton } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";

/** Qué columna de cada fuente responde cada pregunta, y la base que sale de todas. */
export function Correspondencia({ e, orden, rev }) {
  const preguntas = preguntasDe(e);
  return (
    <section className="bloque" aria-labelledby="correspondencia"><div className="bloque__titulo bloque__titulo--accion"><div><h2 id="correspondencia">Columnas por fuente</h2><p>La base integrada reúne todos los registros en un Excel, con el archivo, la hoja y la fila de cada uno. Lleva los códigos de los casos.</p></div>
      <div className="botones"><Boton icono={FileSpreadsheet} onClick={() => bajar(`base-integrada-${idDesde(e.nombre)}-${hoyIso()}.xlsx`, escribirXlsx(hojasDeBaseIntegrada(e, orden, rev)))}>Descargar base integrada</Boton></div></div>
      <div className="tabla-caja tabla-caja--libre integrar__caja" tabIndex={0} role="region" aria-label="Columnas de cada fuente"><table className="tabla tabla--correspondencia"><thead><tr><th scope="col">Pregunta</th>{e.fuentes.map((f) => <th key={f.id} scope="col">{f.nombre}</th>)}</tr></thead><tbody>
        {preguntas.map((v) => <tr key={v.id}><th scope="row">{nombreVariable(v)}</th>{e.fuentes.map((f) => <td key={f.id}>{columnaEnTexto(f, v) || <span className="apagado">{esAuto(v) ? "Automático" : "Sin columna"}</span>}</td>)}</tr>)}
      </tbody></table></div></section>
  );
}
