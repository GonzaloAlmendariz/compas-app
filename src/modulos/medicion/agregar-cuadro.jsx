// Ventana para agregar un cuadro: se elige un dato y se ven sus cuadros ya hechos, con las cifras del estudio. Nadie tiene que saber qué gráfico corresponde.
import { Search, Target, Type, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { calculables } from "../../dominio/medicion/crear-indicador.js";
import { cuadro } from "../../dominio/medicion/cuadros.js";
import { faltaEn, nombreIndicador, nombreVariable } from "../../dominio/medicion/estandar.js";
import { sugerencias } from "../../dominio/medicion/tableros.js";
import { clave } from "../../dominio/util.js";
import { Boton, Dialogo } from "../../ui/piezas.jsx";
import { iconoDePregunta } from "./constructor/paleta.jsx";
import { Cuadro } from "./cuadro.jsx";
import { tonos } from "./vista-informe.jsx";

export function Agregar({ e, orden, op, aspecto, cerrar, alElegir }) {
  const varios = (e.varios || "registros").replace(/^./, (c) => c.toUpperCase()), [dato, elegir] = useState({ clase: "registros", de: "" }), [texto, buscar] = useState(""), k = clave(texto), pasa = (...t) => !k || clave(t.join(" ")).includes(k);
  const indicadores = e.indicadores.filter((i) => !faltaEn(e, i) && pasa(nombreIndicador(i))), preguntas = useMemo(() => calculables(e), [e]).filter((v) => pasa(v.nombre, v.pregunta)), general = [pasa(varios) && ["registros", "", varios, Users], pasa("Texto") && ["texto", "", "Texto", Type]].filter(Boolean);
  const vistas = useMemo(() => (dato.clase === "texto" ? [] : sugerencias(e, orden, dato, op)), [e, orden, dato, op.medicion, op.filtro]);
  const fila = ([clase, de, nombre, I]) => <li key={`${clase}${de}`}><button type="button" aria-pressed={dato.clase === clase && dato.de === de} onClick={() => elegir({ clase, de })}><I size={16} aria-hidden /><span>{nombre}</span></button></li>, grupo = (titulo, l) => l.length > 0 && <section><h3>{titulo}</h3><ul>{l.map(fila)}</ul></section>;
  return <Dialogo titulo="Agregar cuadro" clase="agregar-t" alCerrar={cerrar} acciones={<Boton onClick={cerrar}>Cancelar</Boton>}>
    <div className="agregar-t__datos"><label className="buscar"><Search size={16} aria-hidden /><input type="search" aria-label="Buscar dato" placeholder="Buscar dato" value={texto} onChange={(x) => buscar(x.target.value)} /></label>
      <div tabIndex={0} role="region" aria-label="Datos del estudio">{grupo("General", general)}{grupo("Indicadores", indicadores.map((i) => ["indicador", i.id, nombreIndicador(i), Target]))}{grupo("Preguntas", preguntas.map((v) => ["pregunta", v.id, nombreVariable(v), iconoDePregunta(v)]))}{!general.length && !indicadores.length && !preguntas.length && <p className="apagado">Nada coincide con "{texto}".</p>}</div></div>
    <div className="agregar-t__vistas" tabIndex={0} role="region" aria-label="Cuadros con ese dato" style={tonos(aspecto)}>{dato.clase === "texto" ? <ul><li><button type="button" className="ofrecido" onClick={() => alElegir({ clase: "texto", titulo: "", texto: "" })}><b>Título y párrafos</b><span className="celda-t"><span className="celda-t__base">Para explicar un resultado o escribir un mensaje. En la presentación ocupa su propia lámina.</span></span></button></li></ul>
      : vistas.length ? <ul>{vistas.map(({ frase, cuadro: b }) => <li key={frase}><button type="button" className="ofrecido" onClick={() => alElegir(b)}><b>{frase}</b><span className="celda-t"><Cuadro e={e} x={cuadro(e, orden, b, op)} b={b} aspecto={aspecto} quieto /></span></button></li>)}</ul> : <p>Todavía no hay respuestas con las que mostrar este dato.</p>}</div>
  </Dialogo>;
}
