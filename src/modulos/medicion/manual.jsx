// Manual de aplicación: vista previa, impresión y descarga. No necesita registros.
import { Download, Printer } from "lucide-react";
import { useMemo, useRef } from "react";
import { colorLegible, urlDeLogo } from "../../datos/aspecto.js";
import { enVisor } from "../../datos/descargas.js";
import { cabezaDelManual, controlEnTabla, escribirManual, tituloDePreguntas } from "../../datos/manual-docx.js";
import { enLista } from "../../dominio/medicion/estandar.js";
import { manualDeAplicacion, TEXTOS_MANUAL } from "../../dominio/medicion/manual.js";
import { manualDeFicha, TEXTO_MANUAL_FICHA } from "../../dominio/manual-ficha.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";
import { Aspecto } from "./aspecto.jsx";
import { Indice, Lista, paginaDe, Tabla, Texto } from "./impreso.jsx";
import { tonos } from "./vista-informe.jsx";

/** P: objeto de manualDeAplicacion() */
export function HojaDelManual({ P, hoy }) {
  const propia = P.aspecto.color ? { "--i-marca": `#${colorLegible(P.aspecto.color)}` } : {};
  return (
    <article className="impreso" style={{ ...tonos(P.aspecto), ...propia }}>
      <header className="impreso__portada">{P.aspecto.logo && <img src={urlDeLogo(P.aspecto)} alt="Logo de la organización" />}<p className="impreso__tipo">{P.tipo}</p><h2>{P.estudio}</h2><p>{[P.autor, fecha(hoy), P.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". ")}</p></header><Indice />
      {P.apartados.map((a) => <section key={a.titulo}><h3>{a.titulo}</h3>{a.lista ? <Lista de={a.lista} /> : <Texto t={a.texto} nombre={a.titulo.toLowerCase()} />}</section>)}
      {P.control.length > 0 && <section><h3>Datos de control</h3><Tabla filas={controlEnTabla(P)} /></section>}
      <section className="pagina"><h3>{tituloDePreguntas(P)}</h3>{P.secciones.map((s, k) => <div key={k}>{s.nombre && <h4>{s.nombre}</h4>}{s.cuando && <p className="nota">{s.cuando}.</p>}
        <div className="impreso__tabla impreso__manual"><table><colgroup>{(P.deFicha ? [60, 40] : [6, 42, 32, 20]).map((x) => <col key={x} style={{ width: `${x}%` }} />)}</colgroup><thead><tr>{cabezaDelManual(P).map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{s.preguntas.map((q, i) => <tr key={i}>{!P.deFicha && <td><b>{q.n}</b></td>}<td>{q.cuando && <em>{q.cuando}.</em>}<b>{q.texto}</b>{q.ayuda && <p>{q.ayuda}</p>}</td><td>{q.registro}</td>{!P.deFicha && <td>{q.uso}</td>}</tr>)}</tbody></table></div></div>)}</section>
      {P.comprobaciones.length > 0 && <section><h3>Comprobaciones antes de terminar</h3><Lista de={P.comprobaciones} /></section>}
    </article>
  );
}

export function Manual({ estudio: e, ir }) {
  const P = useMemo(() => manualDeAplicacion(e), [e]), n = P.sinAyuda.length;
  const informe = (campo, x) => cambiarEstudio((y) => ({ informe: { ...y.informe, [campo]: { ...y.informe?.[campo], ...x } } }));
  return <Vista P={P} detalle="Para quien aplica el formulario: identificación del caso, registro de cada pregunta y comprobaciones. Los números son los del cuestionario en papel." sinAyuda={n > 0 && (n === 1 ? `La pregunta ${P.sinAyuda[0]} no tiene ayuda` : `Las preguntas ${enLista(P.sinAyuda.map(String))} no tienen ayuda`)} editar={["Ver Estándar", () => ir("estandar")]}
    campos={TEXTOS_MANUAL.map((t) => ({ ...t, nota: t.id === "campo" ? "Es el mismo texto del informe y del plan." : undefined }))} textos={e.informe?.textos} informe={informe} />;
}

/** El de una evaluación con ficha. poner(campo, valores) guarda en los informes de la ficha. */
export function ManualDeFicha({ ficha, informe, poner, ir }) {
  const P = useMemo(() => manualDeFicha(ficha, informe), [ficha, informe]), n = P.sinAyuda.length;
  return <Vista P={P} deFicha detalle="Para quien evalúa: datos de identificación y registro de cada criterio. No dice los puntos ni qué criterio es crítico." sinAyuda={n > 0 && (n === 1 ? `El criterio "${P.sinAyuda[0]}" no tiene ayuda` : `${n} criterios no tienen ayuda`)} editar={["Ver Ficha", () => ir("ficha")]} campos={[TEXTO_MANUAL_FICHA]} textos={informe?.textos} informe={poner} />;
}

function Vista({ P, deFicha, detalle, sinAyuda, editar: [rotulo, editar], campos, textos, informe }) {
  const hoy = hoyIso(), hoja = useRef(null), nombre = `manual-${idDesde(P.estudio)}-${hoy}`;
  return (
    <div className="dos-columnas informes">
      <section className="bloque informes__previa"><div className="bloque__titulo"><h2>Vista previa</h2><p>Manual completo</p></div><div className="impreso-marco" ref={hoja}><HojaDelManual P={P} hoy={hoy} /></div></section>
      <div className="columna">
        <section className="bloque">
          <div className="bloque__titulo"><h2>Manual de aplicación</h2><p>{detalle}</p></div>
          {sinAyuda && <div className="aviso aviso--medio"><div><p>{sinAyuda} para quien registra.</p><Boton tipo="enlace" onClick={editar}>{rotulo}</Boton></div></div>}
          <div className="botones"><Boton tipo="principal" icono={Download} onClick={() => bajar(`${nombre}.docx`, escribirManual(P, hoy), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}>Descargar manual</Boton>
            {!enVisor() && <Boton icono={Printer} onClick={() => globalThis.print()}>Imprimir o guardar como PDF</Boton>}<Boton icono={Download} onClick={() => bajar(`${nombre}.html`, paginaDe(hoja.current.querySelector(".impreso"), `${P.estudio}. ${P.tipo}`), "text/html")}>Descargar página para imprimir</Boton></div>
        </section>
        <section className="bloque informes__textos"><div className="bloque__titulo"><h2>Textos del equipo</h2></div>
          {campos.map((t) => <Campo key={t.id} rotulo={t.nombre} nota={t.nota}><textarea rows={5} value={textos?.[t.id] ?? ""} onChange={(x) => informe("textos", { [t.id]: x.target.value })} /></Campo>)}</section>
        <Aspecto deFicha={deFicha} aspecto={P.aspecto} conLogo alCambiar={(x) => informe("aspecto", x)} />
      </div>
    </div>
  );
}
