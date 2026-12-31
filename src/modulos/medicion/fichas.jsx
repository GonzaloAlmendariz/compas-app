// Fichas por categoría de un cruce: vista previa, impresión y descarga en un documento o en uno por categoría.
import { Download, FolderDown, Printer } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { colorLegible, urlDeLogo } from "../../datos/aspecto.js";
import { comprimir } from "../../datos/comprimir.js";
import { enVisor } from "../../datos/descargas.js";
import { altoDeBarras, comparativo, notaComparativo, escribirDevolucion, escribirFichas, devolucionesSueltas, fichasSueltas, filasDeFicha, NOTA_FICHA, textoDeBarras } from "../../datos/fichas-docx.js";
import { graficoBarras } from "../../datos/ooxml.js";
import { barrasDeFicha, crucesDeFichas, fichas } from "../../dominio/medicion/fichas.js";
import { DEVOLUCION, devolucion, entregasDe, hayResponsables } from "../../dominio/medicion/devolucion.js";
import { informe } from "../../dominio/medicion/informe.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Vacio } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";
import { Aspecto } from "./aspecto.jsx";
import { NOTA_RANGOS, TITULO_RANGOS } from "../../datos/docx.js";
import { Marco, Indice, Figura, Lista, paginaDe, Tabla } from "./impreso.jsx";
import { tonos } from "./vista-informe.jsx";

const TablaDe = ({ t, titulo: T = "h4" }) => <><T>{t.titulo}</T><Tabla filas={t.filas} anchos={t.anchos} />{t.nota && <p className="nota">{t.nota}</p>}</>;
/** F: objeto de fichas() o de devolucion() */
function Hoja({ F, hoy }) {
  const propia = F.aspecto.color ? { "--i-marca": `#${colorLegible(F.aspecto.color)}` } : {}, fin = F.dos ? `, ${F.mediciones.at(-1).toLowerCase()}` : "";
  return (
    <article className="impreso" style={{ ...tonos(F.aspecto), ...propia }}>
      <header className="impreso__portada">{F.aspecto.logo && <img src={urlDeLogo(F.aspecto)} alt="Logo de la organización" />}<p className="impreso__tipo">{F.tipo}</p><h2>{F.estudio}</h2><p>{[F.autor, fecha(hoy), F.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". ")}</p></header><Indice />
      {F.resumen ? <section><TablaDe t={F.resumen} titulo="h3" /></section> : <section><h3>Cifras por {F.cruce.toLowerCase()}{fin}</h3>{comparativo(F).map((t, i) => <Tabla key={i} filas={t} />)}{notaComparativo(F) && <p className="nota">{notaComparativo(F)}</p>}</section>}
      {F.fichas.map((x) => { if (x.tablas) return <section className="pagina" key={x.nombre}><h3>{x.nombre}</h3>{x.tablas.map((t) => <TablaDe key={t.titulo} t={t} />)}</section>; const b = barrasDeFicha(x); return (
        <section className="pagina" key={x.nombre}><h3>{x.nombre}</h3><Tabla filas={filasDeFicha(F, x)} anchos={F.dos ? [25, 13, 13, 10, 13, 12, 14] : [34, 16, 16, 16, 18]} /><p className="nota">{NOTA_FICHA(F)}</p>
          {b && <><h4>Indicadores en porcentaje{fin}</h4><Figura g={graficoBarras(b.filas, "Indicador", b.series)} w={642} h={altoDeBarras(b) * 37.8} texto={textoDeBarras(b)} /></>}
          {x.limites.length > 0 && <><h4>Límites de estas cifras</h4><Lista de={x.limites} /></>}
          {x.rangos && <><h4>{TITULO_RANGOS}</h4><Tabla filas={x.rangos} /><p className="nota">{NOTA_RANGOS}</p></>}</section>); })}
    </article>
  );
}

export function Fichas({ estudio: e, orden }) {
  const M = useMemo(() => informe(e, orden, hoyIso()), [e, orden]), cruces = M ? [...crucesDeFichas(M), ...(entregasDe(e).length > 1 ? [{ id: DEVOLUCION, nombre: hayResponsables(e) ? "Responsable de la entrega" : "Fuente" }] : [])] : [];
  return cruces.length ? <ConDatos e={e} orden={orden} M={M} cruces={cruces} /> : <Vacio titulo="Todavía no hay registros con dato en un cruce para armar las fichas." />;
}
function ConDatos({ e, orden, M, cruces }) {
  const hoy = hoyIso(), hoja = useRef(null), [elegido, elegir] = useState(null);
  const id = cruces.some((c) => c.id === elegido) ? elegido : cruces.find((c) => c.id !== "grupo")?.id ?? cruces[0].id, suya = id === DEVOLUCION, F = useMemo(() => (suya ? devolucion(e, orden, M) : fichas(M, id)), [e, orden, M, id, suya]), nombre = `${suya ? "devolucion" : "resultados"}-por-${idDesde(F.cruce)}-${idDesde(e.nombre)}-${hoy}`;
  return (
    <div className="dos-columnas informes">
      <section className="bloque informes__previa"><div className="bloque__titulo"><h2>Vista previa</h2><p>Todas las fichas</p></div><Marco hoja={hoja}><Hoja F={F} hoy={hoy} /></Marco></section>
      <div className="columna">
        <section className="bloque">
          <div className="bloque__titulo"><h2>{F.tipo}</h2><p>{suya ? "Una hoja para quien entregó la información: lo que llegó, lo que falta completar, cómo se registraron sus respuestas y sus cifras frente al total." : "Una tabla que compara y una hoja por categoría, con sus indicadores frente al total del estudio."}</p></div>
          {cruces.length > 1 && <Campo rotulo="Una ficha por"><select value={id} onChange={(x) => elegir(x.target.value)}>{cruces.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></Campo>}
          <div className="botones"><Boton tipo="principal" icono={Download} onClick={() => bajar(`${nombre}.docx`, (suya ? escribirDevolucion : escribirFichas)(F, hoy), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}>Descargar fichas</Boton>
            {enVisor() ? <Boton icono={Download} onClick={() => bajar(`${nombre}.html`, paginaDe(hoja.current.querySelector(".impreso"), `${F.estudio}. ${F.tipo}`), "text/html")}>Descargar página para imprimir</Boton> : <Boton icono={Printer} onClick={() => globalThis.print()}>Imprimir o guardar como PDF</Boton>}
            {F.fichas.length > 1 && <Boton icono={FolderDown} onClick={() => bajar(`${nombre}.zip`, comprimir((suya ? devolucionesSueltas : fichasSueltas)(F, hoy)), "application/zip")}>Descargar {F.fichas.length} archivos</Boton>}</div>
          {F.fichas.length > 1 && <p className="apagado">Los {F.fichas.length} archivos van en un .zip. {suya ? "Cada uno lleva solo lo que entregó esa persona o fuente, y las cifras del total." : "Cada uno lleva solo las cifras de una categoría y las del total."}</p>}
        </section>
        <Aspecto aspecto={F.aspecto} conLogo alCambiar={(x) => cambiarEstudio((y) => ({ informe: { ...y.informe, aspecto: { ...y.informe?.aspecto, ...x } } }))} />
      </div>
    </div>
  );
}
