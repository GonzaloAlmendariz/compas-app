// Manual de aplicación: vista previa, impresión y descarga. No necesita registros.
import { Download, Printer } from "lucide-react";
import { useMemo, useRef } from "react";
import { colorLegible, urlDeLogo } from "../../datos/aspecto.js";
import { enVisor } from "../../datos/descargas.js";
import { CABEZA_MANUAL, controlEnTabla, escribirManual } from "../../datos/manual-docx.js";
import { enLista } from "../../dominio/medicion/estandar.js";
import { manualDeAplicacion, TEXTOS_MANUAL } from "../../dominio/medicion/manual.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";
import { Aspecto } from "./aspecto.jsx";
import { Lista, paginaDe, Tabla, Texto } from "./impreso.jsx";
import { tonos } from "./vista-informe.jsx";

/** P: objeto de manualDeAplicacion() */
function Hoja({ P, hoy }) {
  const propia = P.aspecto.color ? { "--i-marca": `#${colorLegible(P.aspecto.color)}` } : {};
  return (
    <article className="impreso" style={{ ...tonos(P.aspecto), ...propia }}>
      <header className="impreso__portada">{P.aspecto.logo && <img src={urlDeLogo(P.aspecto)} alt="Logo de la organización" />}<p className="impreso__tipo">{P.tipo}</p><h2>{P.estudio}</h2><p>{[P.autor, fecha(hoy), P.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". ")}</p></header>
      <section><h3>Presentación y consentimiento</h3><Texto t={P.textos.consentimiento} nombre="presentación y consentimiento" /></section>
      <section><h3>Identificación del caso</h3><Lista de={P.identificacion} /></section>
      <section><h3>Indicaciones generales</h3><Lista de={P.generales} /></section>
      <section><h3>Muestra y trabajo de campo</h3><Texto t={P.textos.campo} id="campo" /></section>
      {P.control.length > 0 && <section><h3>Datos de control</h3><Tabla filas={controlEnTabla(P)} /></section>}
      <section className="pagina"><h3>Preguntas</h3>{P.secciones.map((s, k) => <div key={k}>{s.nombre && <h4>{s.nombre}</h4>}{s.cuando && <p className="nota">{s.cuando}.</p>}
        <div className="impreso__tabla impreso__manual"><table><colgroup>{[6, 42, 32, 20].map((x) => <col key={x} style={{ width: `${x}%` }} />)}</colgroup><thead><tr>{CABEZA_MANUAL.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{s.preguntas.map((q) => <tr key={q.n}><td><b>{q.n}</b></td><td>{q.cuando && <em>{q.cuando}.</em>}<b>{q.texto}</b>{q.ayuda && <p>{q.ayuda}</p>}</td><td>{q.registro}</td><td>{q.uso}</td></tr>)}</tbody></table></div></div>)}</section>
      {P.comprobaciones.length > 0 && <section><h3>Comprobaciones antes de terminar</h3><Lista de={P.comprobaciones} /></section>}
    </article>
  );
}

export function Manual({ estudio: e, ir }) {
  const hoy = hoyIso(), hoja = useRef(null), P = useMemo(() => manualDeAplicacion(e), [e]), nombre = `manual-${idDesde(e.nombre)}-${hoy}`, n = P.sinAyuda.length;
  const informe = (campo, x) => cambiarEstudio((y) => ({ informe: { ...y.informe, [campo]: { ...y.informe?.[campo], ...x } } }));
  return (
    <div className="dos-columnas informes">
      <section className="bloque informes__previa"><div className="bloque__titulo"><h2>Vista previa</h2><p>Manual completo</p></div><div className="impreso-marco" ref={hoja}><Hoja P={P} hoy={hoy} /></div></section>
      <div className="columna">
        <section className="bloque">
          <div className="bloque__titulo"><h2>Manual de aplicación</h2><p>Para quien aplica el formulario: identificación del caso, registro de cada pregunta y comprobaciones. Los números son los del cuestionario en papel.</p></div>
          {n > 0 && <div className="aviso aviso--medio"><div><p>{n === 1 ? `La pregunta ${P.sinAyuda[0]} no tiene ayuda` : `Las preguntas ${enLista(P.sinAyuda.map(String))} no tienen ayuda`} para quien registra.</p><Boton tipo="enlace" onClick={() => ir("estandar")}>Ver Estándar</Boton></div></div>}
          <div className="botones"><Boton tipo="principal" icono={Download} onClick={() => bajar(`${nombre}.docx`, escribirManual(P, hoy), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}>Descargar manual</Boton>
            {!enVisor() && <Boton icono={Printer} onClick={() => globalThis.print()}>Imprimir o guardar como PDF</Boton>}<Boton icono={Download} onClick={() => bajar(`${nombre}.html`, paginaDe(hoja.current.querySelector(".impreso"), `${P.estudio}. ${P.tipo}`), "text/html")}>Descargar página para imprimir</Boton></div>
        </section>
        <section className="bloque informes__textos"><div className="bloque__titulo"><h2>Textos del equipo</h2></div>
          {TEXTOS_MANUAL.map((t) => <Campo key={t.id} rotulo={t.nombre} nota={t.id === "campo" ? "Es el mismo texto del informe y del plan." : undefined}><textarea rows={5} value={e.informe?.textos?.[t.id] ?? ""} onChange={(x) => informe("textos", { [t.id]: x.target.value })} /></Campo>)}</section>
        <Aspecto aspecto={P.aspecto} conLogo alCambiar={(x) => informe("aspecto", x)} />
      </div>
    </div>
  );
}
