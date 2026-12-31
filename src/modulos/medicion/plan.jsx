// Plan de medición: vista previa, impresión y descarga. No necesita registros.
import { Download, Printer } from "lucide-react";
import { useMemo, useRef } from "react";
import { colorLegible, urlDeLogo } from "../../datos/aspecto.js";
import { enVisor } from "../../datos/descargas.js";
import { definicionFijada, escribirPlan, padronEnTexto, tablasDelPlan } from "../../datos/plan-docx.js";
import { pintar, temaDe } from "../../datos/aspecto.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { enLista, nombreIndicador } from "../../dominio/medicion/estandar.js";
import { hojasDeMatriz, matriz, matrizDe, momentos, resultadosEscritos } from "../../dominio/medicion/matriz.js";
import { incluidos, personalesEnTextos } from "../../dominio/medicion/informe.js";
import { planDeMedicion, TEXTOS_PLAN } from "../../dominio/medicion/plan.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { fecha, hoyIso } from "../../textos/formatos.js";
import { Agrupados, Boton, Campo } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";
import { Aspecto } from "./aspecto.jsx";
import { Evaluacion } from "./evaluacion.jsx";
import { Muestra } from "./muestra.jsx";
import { Marco, Indice, Lista, paginaDe, Tabla, Texto } from "./impreso.jsx";
import { tonos } from "./vista-informe.jsx";

/** P: objeto de planDeMedicion() */
function Hoja({ P, hoy }) {
  const t = tablasDelPlan(P), propia = P.aspecto.color ? { "--i-marca": `#${colorLegible(P.aspecto.color)}` } : {};
  return (
    <article className="impreso" style={{ ...tonos(P.aspecto), ...propia }}>
      <header className="impreso__portada">{P.aspecto.logo && <img src={urlDeLogo(P.aspecto)} alt="Logo de la organización" />}<p className="impreso__tipo">{P.tipo}</p><h2>{P.estudio}</h2><p>{[P.autor, fecha(hoy), P.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". ")}</p></header><Indice />
      <section><h3>Objetivos y alcance</h3><Texto t={P.textos.objetivos} id="objetivos" /></section>
      <section><h3>Indicadores</h3><Tabla filas={t.indicadores} />{P.fijada && <p className="nota">{definicionFijada(P)}</p>}</section>
      {P.evaluacion && <section><h3>Preguntas de evaluación</h3><Tabla lineas filas={P.evaluacion} /></section>}
      <section><h3>Fuentes</h3>{t.fuentes ? <Tabla filas={t.fuentes} /> : <p>No hay fuentes previstas.</p>}</section>
      <section><h3>Muestra y trabajo de campo</h3>{P.seleccion && <p>{P.seleccion}</p>}{P.padron && <p>{padronEnTexto(P)}</p>}{t.padron && <Tabla filas={t.padron} />}<Texto t={P.textos.campo} id="campo" /></section>
      {P.pendientes.length > 0 && <section><h3>Por definir</h3><Lista de={P.pendientes} /></section>}
      <section className="pagina"><h3>Ficha de cada indicador</h3>{P.indicadores.map((i) => <div key={i.nombre} className="impreso__junto"><h4>{i.nombre}</h4><Tabla lineas filas={[null, ...i.ficha]} anchos={[26, 74]} /></div>)}</section>
      <section className="pagina"><h3>Variables</h3><Tabla filas={t.variables} anchos={[18, 28, 26, 28]} />{P.reglas.length > 0 && <><h4>Reglas de coherencia</h4><Lista de={P.reglas} /></>}</section>
    </article>
  );
}

export function Plan({ estudio: e, orden }) {
  const hoy = hoyIso(), hoja = useRef(null), P = useMemo(() => planDeMedicion(e, orden), [e, orden]), nombre = `plan-${idDesde(e.nombre)}-${hoy}`, personales = useMemo(() => (orden ? personalesEnTextos(e, orden) : {}), [e, orden]);
  const informe = (campo, x) => cambiarEstudio((y) => ({ informe: { ...y.informe, [campo]: { ...y.informe?.[campo], ...x } } }));
  return (
    <div className="dos-columnas informes">
      <section className="bloque informes__previa"><div className="bloque__titulo"><h2>Vista previa</h2><p>Plan completo</p></div><Marco hoja={hoja}><Hoja P={P} hoy={hoy} /></Marco></section>
      <div className="columna">
        <section className="bloque">
          <div className="bloque__titulo"><h2>Plan de medición</h2><p>Indicadores con su ficha, variables, fuentes previstas y muestra. No necesita registros.</p></div>
          <div className="botones"><Boton tipo="principal" icono={Download} onClick={() => bajar(`${nombre}.docx`, escribirPlan(P, hoy), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}>Descargar plan</Boton>
            {enVisor() ? <Boton icono={Download} onClick={() => bajar(`${nombre}.html`, paginaDe(hoja.current.querySelector(".impreso"), `${P.estudio}. ${P.tipo}`), "text/html")}>Descargar página para imprimir</Boton> : <Boton icono={Printer} onClick={() => globalThis.print()}>Imprimir o guardar como PDF</Boton>}</div>
        </section>
        <section className="bloque informes__textos"><div className="bloque__titulo"><h2>Matriz de indicadores</h2><p>La cuenta, la línea base, la meta, las fuentes y los responsables salen del estudio. Lo que escribas aquí va también en el plan.</p></div>
          <div className="botones"><Boton icono={Download} onClick={() => bajar(`matriz-${idDesde(e.nombre)}-${hoy}.xlsx`, escribirXlsx(hojasDeMatriz(P, matriz(e, P, orden)), (x) => pintar(x, temaDe(P.aspecto))))}>Descargar matriz en Excel</Boton></div>
          <datalist id="resultados-escritos">{resultadosEscritos(e).map((x) => <option key={x} value={x} />)}</datalist>
          {incluidos(e).map((i) => { const m = matrizDe(e, i.id), n = nombreIndicador(i), escrito = (c) => e.informe?.matriz?.[i.id]?.[c] ?? "", poner = (c) => (x) => informe("matriz", { [i.id]: { ...e.informe?.matriz?.[i.id], [c]: x.target.value } }); return (
            <details key={i.id} className="matriz"><summary>{n}<span className="apagado">{m.resultado || "Sin objetivo o resultado"}</span></summary><div role="group" aria-label={n}>
              <Campo rotulo="Objetivo o resultado"><input type="text" list="resultados-escritos" value={escrito("resultado")} onChange={poner("resultado")} /></Campo>
              <Campo rotulo="Frecuencia"><input type="text" placeholder={momentos(e)} value={escrito("frecuencia")} onChange={poner("frecuencia")} /></Campo>
              <Campo rotulo="Supuestos y riesgos"><textarea rows={2} value={escrito("supuestos")} onChange={poner("supuestos")} /></Campo></div></details>); })}</section>
        <Agrupados titulo="Contenido" clase="informes__textos"><Evaluacion estudio={e} personales={personales} /><Muestra estudio={e} /></Agrupados>
        <section className="bloque informes__textos"><div className="bloque__titulo"><h2>Textos del equipo</h2><p>Son los mismos del informe de resultados.</p></div>
          {TEXTOS_PLAN.map((t) => <Campo key={t.id} rotulo={t.nombre} nota={personales[t.id] ? `Posible dato personal: ${enLista(personales[t.id])}.` : undefined}><textarea rows={4} value={e.informe?.textos?.[t.id] ?? ""} onChange={(x) => informe("textos", { [t.id]: x.target.value })} /></Campo>)}</section>
        <Aspecto aspecto={P.aspecto} conLogo alCambiar={(x) => informe("aspecto", x)} />
      </div>
    </div>
  );
}
