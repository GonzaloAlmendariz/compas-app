// Fichas por categoría de un cruce: vista previa, impresión y descarga en un documento o en uno por categoría.
import { Download, FolderDown, Printer } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { colorLegible, urlDeLogo } from "../../datos/aspecto.js";
import { comprimir } from "../../datos/comprimir.js";
import { enVisor } from "../../datos/descargas.js";
import { altoDeBarras, comparativo, notaComparativo, escribirFichas, fichasSueltas, filasDeFicha, NOTA_FICHA, textoDeBarras } from "../../datos/fichas-docx.js";
import { graficoBarras } from "../../datos/ooxml.js";
import { barrasDeFicha, crucesDeFichas, fichas } from "../../dominio/medicion/fichas.js";
import { informe } from "../../dominio/medicion/informe.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Vacio } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";
import { Aspecto } from "./aspecto.jsx";
import { Indice, Figura, Lista, paginaDe, Tabla } from "./impreso.jsx";
import { tonos } from "./vista-informe.jsx";

/** F: objeto de fichas() */
function Hoja({ F, hoy }) {
  const propia = F.aspecto.color ? { "--i-marca": `#${colorLegible(F.aspecto.color)}` } : {}, fin = F.dos ? `, ${F.mediciones.at(-1).toLowerCase()}` : "";
  return (
    <article className="impreso" style={{ ...tonos(F.aspecto), ...propia }}>
      <header className="impreso__portada">{F.aspecto.logo && <img src={urlDeLogo(F.aspecto)} alt="Logo de la organización" />}<p className="impreso__tipo">{F.tipo}</p><h2>{F.estudio}</h2><p>{[F.autor, fecha(hoy), F.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". ")}</p></header><Indice />
      <section><h3>Cifras por {F.cruce.toLowerCase()}{fin}</h3>{comparativo(F).map((t, i) => <Tabla key={i} filas={t} />)}{notaComparativo(F) && <p className="nota">{notaComparativo(F)}</p>}</section>
      {F.fichas.map((x) => { const b = barrasDeFicha(x); return (
        <section className="pagina" key={x.nombre}><h3>{x.nombre}</h3><Tabla filas={filasDeFicha(F, x)} anchos={F.dos ? [25, 13, 13, 10, 13, 12, 14] : [34, 16, 16, 16, 18]} /><p className="nota">{NOTA_FICHA(F)}</p>
          {b && <><h4>Indicadores en porcentaje{fin}</h4><Figura g={graficoBarras(b.filas, "Indicador", b.series)} w={642} h={altoDeBarras(b) * 37.8} texto={textoDeBarras(b)} /></>}
          {x.limites.length > 0 && <><h4>Límites de estas cifras</h4><Lista de={x.limites} /></>}</section>); })}
    </article>
  );
}

export function Fichas({ estudio: e, orden }) {
  const M = useMemo(() => informe(e, orden, hoyIso()), [e, orden]), cruces = M ? crucesDeFichas(M) : [];
  return cruces.length ? <ConDatos e={e} M={M} cruces={cruces} /> : <Vacio titulo="Todavía no hay registros con dato en un cruce para armar las fichas." />;
}
function ConDatos({ e, M, cruces }) {
  const hoy = hoyIso(), hoja = useRef(null), [elegido, elegir] = useState(null);
  const id = cruces.some((c) => c.id === elegido) ? elegido : cruces.find((c) => c.id !== "grupo")?.id ?? cruces[0].id, F = useMemo(() => fichas(M, id), [M, id]), nombre = `resultados-por-${idDesde(F.cruce)}-${idDesde(e.nombre)}-${hoy}`;
  return (
    <div className="dos-columnas informes">
      <section className="bloque informes__previa"><div className="bloque__titulo"><h2>Vista previa</h2><p>Todas las fichas</p></div><div className="impreso-marco" ref={hoja}><Hoja F={F} hoy={hoy} /></div></section>
      <div className="columna">
        <section className="bloque">
          <div className="bloque__titulo"><h2>{F.tipo}</h2><p>Una tabla que compara y una hoja por categoría, con sus indicadores frente al total del estudio.</p></div>
          {cruces.length > 1 && <Campo rotulo="Una ficha por"><select value={id} onChange={(x) => elegir(x.target.value)}>{cruces.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></Campo>}
          <div className="botones"><Boton tipo="principal" icono={Download} onClick={() => bajar(`${nombre}.docx`, escribirFichas(F, hoy), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}>Descargar fichas</Boton>
            {!enVisor() && <Boton icono={Printer} onClick={() => globalThis.print()}>Imprimir o guardar como PDF</Boton>}<Boton icono={Download} onClick={() => bajar(`${nombre}.html`, paginaDe(hoja.current.querySelector(".impreso"), `${F.estudio}. ${F.tipo}`), "text/html")}>Descargar página para imprimir</Boton>
            {F.fichas.length > 1 && <Boton icono={FolderDown} onClick={() => bajar(`${nombre}.zip`, comprimir(fichasSueltas(F, hoy)), "application/zip")}>Descargar {F.fichas.length} archivos</Boton>}</div>
          {F.fichas.length > 1 && <p className="apagado">Los {F.fichas.length} archivos van en un .zip. Cada uno lleva solo las cifras de una categoría y las del total.</p>}
        </section>
        <Aspecto aspecto={F.aspecto} conLogo alCambiar={(x) => cambiarEstudio((y) => ({ informe: { ...y.informe, aspecto: { ...y.informe?.aspecto, ...x } } }))} />
      </div>
    </div>
  );
}
