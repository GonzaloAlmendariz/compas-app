// Informe completo en la página, para imprimirlo, guardarlo como PDF o descargarlo. Mismo contenido que el informe en Word.
import { tablaDeRecomendaciones } from "../../dominio/medicion/recomendaciones.js";
import { filasDeReferencias, NOTA_REFERENCIA } from "../../dominio/medicion/referencias.js";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { enPortada, TITULO_CAMBIO, filasDeDefinicion, cambioPorGrupo, barrasDe, piezasDeBarras, cifrasDePregunta, criterioDe, tituloDePregunta, NOTAS_CUALITATIVAS, NOTA_AVANCE, NOTA_FUENTES, NOTA_INFORMADAS, NOTA_INICIO, fijadosEnTexto, filasDeFuentes, filasDeGrupos, filasDeInicio, filasDeMuestreo, filasDeMismos, filasDeSeguimiento, filasPorFuente, hayAvance, masEfecto, notaDeOmitidas, porBase, repartirCruces, resumenDe, soloRepite, tablaInformadas, textoDecisiones, textoGrupos, tituloDeInicio, tituloDeMismos, tituloDePerdidos } from "../../datos/docx.js";
import { ANEXO_ABIERTAS, EN_ANEXO, NOTA_ANEXO_ABIERTAS, TITULO_ABIERTAS, entreComillas, filasDePreguntas, tituloDePreguntas } from "../../datos/preguntas-informe.js";
import { notaDePanorama, tablasDePanorama, tituloDePanorama } from "../../datos/panorama.js";
import { detalleEnAnexo, limitesAparte, notaDeRedondeo, preguntasSinRepetir, tituloDeAnexo } from "../../dominio/medicion/notas-de-informe.js";
import { enLugar, fuenteDeImagen, tituloDeImagen } from "../../dominio/medicion/imagenes.js";
import { colorLegible, urlDeImagen } from "../../datos/aspecto.js";
import { COLOR as C, graficoEvolucion, graficoCruce, graficoPregunta, notaPregunta, periodosLeidos } from "../../datos/ooxml.js";
import { TEXTOS } from "../../dominio/medicion/informe.js";
import { fecha } from "../../textos/formatos.js";
import { DePregunta, Evolucion, Grafico, tinte, tonos, Membrete } from "./vista-informe.jsx";
import estilos from "./impreso.css";

/** Marco de la vista previa. Lo que no entra en un ancho angosto se desplaza de costado, y solo entonces recibe el foco para verlo con el teclado. */
export function Marco({ hoja, children }) {
  useEffect(() => {
    const medir = () => hoja.current?.querySelectorAll(".impreso__tabla, .impreso figure").forEach((x) => {
      const tabla = x.localName === "div"; if (x.scrollWidth <= x.clientWidth + 1) { x.removeAttribute("tabindex"); if (tabla) { x.removeAttribute("role"); x.removeAttribute("aria-label"); } return; }
      x.tabIndex = 0; if (tabla) { x.setAttribute("role", "region"); x.setAttribute("aria-label", `Tabla. ${x.querySelector("th")?.textContent ?? ""}`); }
    });
    medir(); if (typeof ResizeObserver === "undefined") return undefined; const ro = new ResizeObserver(medir); ro.observe(hoja.current); return () => ro.disconnect();
  });
  // Los números van escritos en cada pieza. Un contador de CSS vuelve a 1 dentro de un contenedor con medida propia
  useEffect(() => { const h = hoja.current?.querySelector(".impreso--numerado"); if (!h) return; for (const [nombre, que] of [["Tabla", ".impreso__tabla:has(thead)"], ["Gráfico", "figure:not(.impreso__imagen)"], ["Imagen", ".impreso__imagen figcaption"]]) h.querySelectorAll(que).forEach((x, i) => { x.dataset.n = `${nombre} ${i + 1}`; }); });
  return <div className="impreso-marco" ref={hoja}>{children}</div>;
}
export const Texto = ({ t, id, nombre = TEXTOS.find((x) => x.id === id).nombre.toLowerCase() }) => (t ? t.split(/\n+/).map((x, i) => <p key={i}>{x}</p>) : <p><span className="pendiente">[Pendiente: {nombre}]</span></p>);
/** filas: textos, la primera es la cabecera. Lo que va después de un salto de línea es detalle de la celda. */
export function Tabla({ filas: [cab, ...filas], lineas, anchos, fondo }) {
  // Las cifras no se parten en dos líneas si el nombre conserva espacio
  const mide = (k) => Math.max(0, ...filas.map((f) => Math.max(...String(f[k] ?? "").split("\n").map((x) => x.length)))), largos = (cab ?? []).slice(1).map((_, k) => mide(k + 1)), cabe = !lineas && !anchos && largos.length > 0 && largos.every((x) => x <= 24) && largos.reduce((s, x) => s + x * 6 + 14, 0) <= 450;
  const celda = (t) => { const [a, ...b] = String(t).split("\n"); return <>{a}{b.map((x, i) => (lineas ? <div key={i}>{x}</div> : <span key={i}>{x}</span>))}</>; };
  return <div className={`impreso__tabla${(cab ?? filas[0] ?? []).length < 3 ? " impreso__tabla--angosta" : ""}`}><table className={cabe ? "impreso__cifras-juntas" : undefined} style={anchos && { tableLayout: "fixed" }}>{anchos && <colgroup>{anchos.map((x, i) => <col key={i} style={{ width: `${x}%` }} />)}</colgroup>}{cab && <thead><tr>{cab.map((c, i) => <th key={i} scope="col" style={fondo && i ? { paddingLeft: 8 } : undefined}>{celda(c)}</th>)}</tr></thead>}<tbody>{filas.map((f, i) => <tr key={i}>{f.map((c, k) => (k ? <td key={k} style={fondo && { background: fondo(i + 1, k) && tinte(fondo(i + 1, k)), paddingLeft: 8 }}>{celda(c)}</td> : <th key={k} scope="row">{celda(c)}</th>))}</tr>)}</tbody></table></div>;
}
export const Lista = ({ de }) => <ul>{de.map((x) => <li key={x}>{x}</li>)}</ul>;
export const Figura = ({ texto, ...g }) => <figure role="img" aria-label={texto}><div aria-hidden="true"><Grafico {...g} /></div></figure>;

const Imagenes = ({ m, lugar }) => enLugar(m, lugar).map((x) => <figure key={x.id} className="impreso__imagen"><figcaption>{x.titulo || <span className="pendiente">{tituloDeImagen(x)}</span>}</figcaption><img src={urlDeImagen(x)} alt={x.titulo || "Imagen sin título"} />{x.fuente && <p className="nota">{fuenteDeImagen(x)}</p>}</figure>);

/** Índice con enlaces, tomado de los títulos que ya están en el informe. En el PDF y en la página descargada los enlaces funcionan solos. En la vista previa se desplaza sin cambiar la dirección de la app. */
export function Indice() {
  const nav = useRef(null), [titulos, poner] = useState([]), de = () => [...nav.current.closest(".impreso").querySelectorAll("section h3")];
  useLayoutEffect(() => { const l = de().map((h, i) => { h.id = `parte-${i + 1}`; return h.textContent; }); if (l.join("\n") !== titulos.join("\n")) poner(l); });
  const llevar = (x, i) => { x.preventDefault(); const h = de()[i]; h.tabIndex = -1; h.scrollIntoView({ block: "start" }); h.focus({ preventScroll: true }); };
  return <nav ref={nav} className="impreso__indice" aria-label="Índice del informe" hidden={titulos.length < 4}><p>Índice</p><ol>{titulos.map((t, i) => <li key={i}><a href={`#parte-${i + 1}`} onClick={(x) => llevar(x, i)}>{t}</a></li>)}</ol></nav>;
}

/** Efecto de cada fuente, pasos de la cuenta y los mismos casos. Con varios indicadores van en el anexo. */
function Detalle({ m }) {
  const nombres = m.dos ? [m.primera.nombre, m.ultima.nombre] : [m.primera.nombre], mismos = m.mismos && filasDeMismos(m, nombres);
  return <>
    {m.grupos && <><h4>Comparación entre grupos</h4><Tabla filas={[["Grupo", ...nombres, m.pct ? "Cambio, en puntos" : "Cambio", "Rango del cambio"], ...filasDeGrupos(m)]} />{textoGrupos(m) && <p className="nota">{textoGrupos(m)}</p>}</>}
    {m.porFuente.length > 0 && <><h4>Efecto de cada fuente en la cifra</h4><Tabla filas={filasPorFuente(m)} />{soloRepite(m) && <p className="nota">{NOTA_FUENTES}</p>}</>}
    {m.pasos && <><h4>Registros en cada paso de la cuenta</h4><Tabla filas={[["Paso", ...m.pasos.mediciones], ...m.pasos.filas]} /></>}
    {mismos && <><h4>{tituloDeMismos(m)}</h4>{mismos.casos && <Tabla filas={mismos.casos} />}{mismos.cifras && <Tabla filas={mismos.cifras} />}{mismos.notas.map((t) => <p key={t} className="nota">{t}</p>)}</>}
  </>;
}
function DelIndicador({ M, m, varias }) {
  const { cifras, pie } = resumenDe(m), nombres = m.dos ? [m.primera.nombre, m.ultima.nombre] : [m.primera.nombre];
  return (
    <section className="pagina"><h3>{m.indicador}</h3>
      <div className="impreso__cifras">{cifras.map(([n, v, nota]) => <p key={n}><span>{n}</span><b>{v}</b><span>{nota || "\u00a0"}</span></p>)}</div>
      {m.periodos && <Evolucion M={M} m={m} figura={Figura} clase="impreso__leyenda" texto={periodosLeidos(m)} />}
      {m.mediciones.length > 2 && <><h4>Evolución</h4><Figura g={graficoEvolucion(m.mediciones, m.meta, m.cambio !== null, 9, m.escala)} w={642} h={151} texto={m.mediciones.map((x) => `${x.nombre}: ${m.pc(x.cifra)}`).join("; ")} /></>}
      {preguntasSinRepetir(M, m).nuevas.map((q) => <div key={q.pregunta}><h4>{q.pregunta}</h4><Figura g={graficoPregunta(q).g} w={642} h={graficoPregunta(q).px} texto={q.distribucion.map((d) => `${d.nombre}: ${d.partes.map((x) => `${x.rotulo}, ${x.n}`).join("; ")}`).join(". ")} /><p className="nota">{notaPregunta(q, m.varios)}</p></div>)}{preguntasSinRepetir(M, m).nota && <p className="nota">{preguntasSinRepetir(M, m).nota}</p>}
      {m.cruces.length > 0 && (m.dos || m.metaDeGrupos !== null) && <p className="impreso__leyenda">{m.dos && nombres.map((n, i) => <span key={n}><i style={{ background: tinte(i === nombres.length - 1 ? C.marca : C.base) }} />{n}</span>)}{m.metaDeGrupos !== null && <span><i className="discontinua" />Meta {m.metaTexto}</span>}</p>}
      <div className="impreso__cruces">{repartirCruces(m.cruces).flatMap((f) => f.map((c) => <div key={c.nombre} className={f.length > 1 ? "" : "ancha"}><h4>{c.nombre}</h4><Figura g={graficoCruce(c, nombres, m).g} w={f.length > 1 ? 306 : 642} h={graficoCruce(c, nombres, m).px} texto={c.filas.map((x) => `${x.nombre}: ${x.valores.map((v) => m.pc(v.cifra)).join(" y ")}`).join("; ")} /><p className="nota">{porBase(m, c)}</p></div>))}</div>
      <div className="impreso__pie">{pie.map(([n, v]) => <p key={n}><b>{n}</b>{v}</p>)}</div>
      <h4>Comentario</h4><Texto t={m.comentario} id="comentario" />
      {varias && limitesAparte(m).length > 0 && <><h4>Límites de esta cifra</h4><Lista de={limitesAparte(m)} /></>}
      {!varias && <Detalle m={m} />}
      {m.notas.length > 0 && <><h4>{NOTAS_CUALITATIVAS}</h4>{m.notas.map((n, i) => <blockquote key={i} className="impreso__junto"><p>{n.texto}</p><footer>{n.origen}. {n.relacion}.</footer></blockquote>)}</>}
      {detalleEnAnexo(M, m) && <p className="nota">{detalleEnAnexo(M, m)}</p>}
    </section>
  );
}

function GruposAlInicio({ m }) {
  const { grupos, perdidos } = filasDeInicio(m.inicio, m.uno, m.varios);
  const abre = m.panorama.length || m.periodos.length || !grupos ? undefined : "pagina";
  return <>{perdidos && <section className={abre}><h3>{tituloDePerdidos(m.inicio, m.varios)}</h3><Tabla filas={perdidos} /></section>}
    {grupos && <section className={perdidos ? undefined : abre}><h3>{tituloDeInicio(m.inicio)}</h3><Tabla filas={grupos} />{m.inicio.grupos.length === 2 && <p className="nota">{NOTA_INICIO}</p>}</section>}</>;
}

/** m: objeto de informe() */
export function Impreso({ m, hoy }) {
  const t = m.textos, porGrupo = cambioPorGrupo(m), recs = tablaDeRecomendaciones(m.recomendaciones), L = m.indicadores, porcentajes = barrasDe(m), barras = porcentajes && piezasDeBarras(porcentajes), definiciones = filasDeDefinicion(m), propia = m.aspecto.color ? { "--i-marca": `#${colorLegible(m.aspecto.color)}` } : {};
  return (
    <article className={`impreso${m.numerar ? " impreso--numerado" : ""}`} style={{ ...tonos(m.aspecto), ...propia }}>
      <header className="impreso__portada"><Membrete aspecto={m.aspecto} /><p className="impreso__tipo">{m.tipo}</p><h2>{m.estudio}</h2>{enPortada(m).map((x) => <p key={x}>{x}</p>)}{m.creditos.length > 1 && m.creditos.map((x) => <p key={x}>{x}</p>)}<p>{[m.creditos.length > 1 ? "" : m.autor, fecha(hoy), m.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". ")}</p></header><Indice />
      <section><h3>Resumen ejecutivo</h3>{!m.varias && <p>{m.oraciones.join(" ")}</p>}<Tabla filas={L.length ? filasDeSeguimiento(m) : filasDePreguntas(m)} />{notaDeOmitidas(m) && <p className="nota">{notaDeOmitidas(m)}</p>}{hayAvance(m) && <p className="nota">{NOTA_AVANCE}</p>}{notaDeRedondeo(m) && <p className="nota">{notaDeRedondeo(m)}</p>}{barras && <><h4>Indicadores en porcentaje</h4>{barras.map((b, i) => <Figura key={i} g={b.g} w={642} h={b.px} texto={b.texto} />)}<p className="nota">{porcentajes.nota}</p></>}<Texto t={t.resumen} id="resumen" />{m.referencias?.length > 0 && <><h4>Valores de referencia</h4><Tabla filas={filasDeReferencias(m.referencias)} /><p className="nota">{NOTA_REFERENCIA}</p></>}</section>
      <section><h3>Objetivos y alcance</h3><Texto t={t.objetivos} id="objetivos" /><Imagenes m={m} lugar="objetivos" /></section>
      <section><h3>Metodología</h3><h4>Ficha técnica</h4><Tabla lineas filas={[null, ...m.tecnica]} />
        {definiciones && <><h4>Indicadores</h4><Tabla filas={definiciones} /></>}{(definiciones ? [] : L).map((x) => <div key={x.id}><h4>{m.varias ? x.indicador : "Indicador"}</h4><Tabla lineas filas={[null, ...(m.varias ? x.definicion.slice(1) : x.definicion).map(([k, v]) => [k, k === "Definición" && x.fijadaEl ? `${v}, el ${fecha(x.fijadaEl)}` : v])]} /></div>)}
        <h4>Fuentes</h4><Tabla filas={filasDeFuentes(m)} />{m.uniones && <p className="nota">{m.uniones}</p>}
        {m.fijados.length > 0 && <><h4>Datos fijados</h4><Lista de={fijadosEnTexto(m)} /></>}
        {m.porRecibir.length > 0 && <><h4>Fuentes por recibir</h4><Tabla filas={[["Fuente", "Medición", "Responsable", "Fecha límite"], ...m.porRecibir.map((q) => [q.nombre, q.medicion, q.responsable, q.limite ? `${fecha(q.limite)}${q.vencida ? "\nVencida" : ""}` : "Sin fecha"])]} /></>}
        <h4>Muestra y trabajo de campo</h4>{m.seleccion && <p>{m.seleccion}</p>}<Texto t={t.campo} id="campo" /><Imagenes m={m} lugar="campo" />
        {m.muestreo && <><h4>Error de muestreo</h4><Tabla filas={filasDeMuestreo(m)} /><p className="nota">{m.muestreo.nota}</p></>}</section>
      {[...m.periodos, ...m.panorama].map((P, k) => <section key={P.id} className={k ? undefined : "pagina"}><h3>{tituloDePanorama(P)}</h3>{tablasDePanorama(P).map((x, i) => <Tabla key={i} filas={x.filas} fondo={x.fondo} />)}<p className="nota">{notaDePanorama(P)}</p></section>)}
      {m.inicio && <GruposAlInicio m={m} />}
      {porGrupo && <section><h3>{TITULO_CAMBIO}</h3><Tabla filas={porGrupo.filas} /><p className="nota">{porGrupo.nota}</p></section>}
      {L.map((x) => <DelIndicador key={x.id} M={m} m={x} varias={m.varias} />)}
      {m.solas.length > 0 && <section className="pagina"><h3>{tituloDePreguntas(m)}</h3>{m.solas.map((q) => <DePregunta key={q.id} M={m} q={q} figura={Figura} tabla={(f, i) => <Tabla key={i} filas={f} />} />)}</section>}
      {m.abiertas.length > 0 && <section><h3>{TITULO_ABIERTAS}</h3>{m.abiertas.map((q) => <div key={q.id} className="impreso__abiertas"><h4>{q.pregunta}</h4><p>{q.respondieron.join(" ")}</p>{q.citas.map((c) => <blockquote key={c.medicion + c.k} className="impreso__junto"><p>{entreComillas(c.texto)}</p>{c.medicion && <footer>{c.medicion}</footer>}</blockquote>)}<p className="nota">{[q.nota, q.anexo.length ? EN_ANEXO : ""].filter(Boolean).join(" ")}</p></div>)}</section>}
      {m.evaluacion?.length > 0 && <section className="pagina"><h3>Preguntas de evaluación</h3>{m.evaluacion.map((q) => <div key={q.id}><h4>{tituloDePregunta(q)}</h4>{q.criterio && <p className="nota">{criterioDe(q)}</p>}{q.van.length > 0 && <Tabla filas={filasDeSeguimiento(cifrasDePregunta(m, q))} />}{q.nota && <p className="nota">{q.nota}</p>}<Texto t={q.respuesta} nombre="respuesta" /></div>)}</section>}
      <section className="pagina"><h3>Limitaciones</h3>{m.varias && <p className="nota">Las que afectan a una sola cifra están en la parte de su indicador.</p>}<Lista de={m.varias ? m.generales : m.limitaciones} /><Texto t={t.limitaciones} id="limitaciones" /></section>
      <section><h3>Conclusiones</h3><Texto t={t.conclusiones} id="conclusiones" /></section><section><h3>Recomendaciones</h3>{(t.recomendaciones || !recs) && <Texto t={t.recomendaciones} id="recomendaciones" />}{recs && <Tabla filas={recs.filas} anchos={recs.anchos} lineas />}</section>
      {enLugar(m, "anexo").length > 0 && <section className="pagina"><h3>Anexo. Imágenes</h3><Imagenes m={m} lugar="anexo" /></section>}
      {m.variables.length > 0 && <section className="pagina"><h3>Anexo. Preguntas y valores</h3><p className="nota">La base, el libro de códigos y el registro de decisiones están en el expediente en Excel.</p><Tabla anchos={[18, 27, 27, 28]} filas={[["Variable", "Pregunta", "Valores", "Uso"], ...m.variables.map((v) => [v.nombre, v.pregunta, v.valores, v.uso])]} /></section>}
      {m.completitud && <section><h3>Anexo. Datos por pregunta</h3><p>{m.completitud.nota}</p><Tabla filas={m.completitud.filas} /></section>}
      {m.abiertas.some((q) => q.anexo.length) && <section className="pagina"><h3>{ANEXO_ABIERTAS}</h3><p className="nota">{NOTA_ANEXO_ABIERTAS}</p>{m.abiertas.filter((q) => q.anexo.length).map((q) => <div key={q.id}><h4>{q.pregunta}</h4>{q.anexo.map((x) => <div key={x.medicion}>{x.medicion && <p><b>{x.medicion}</b></p>}<Lista de={x.textos} /></div>)}</div>)}</section>}
      {L.filter((x) => detalleEnAnexo(m, x)).map((x, i) => <section key={x.id} className={i ? undefined : "pagina"}><h3>{tituloDeAnexo(x)}</h3><Detalle m={x} /></section>)}
      {m.informadas.length > 0 && <section><h3>Anexo. Cifras informadas antes</h3><p>{NOTA_INFORMADAS}</p><Tabla filas={tablaInformadas(m)} /></section>}
      {m.decisiones.conEfecto.length > 0 && <section><h3>Anexo. Decisiones con efecto en la cifra</h3><p>{textoDecisiones(m)}</p><Tabla filas={[[m.varias ? "Indicador" : "Medición", "Como llegó", "Se registró como", "Registros", "Cifra con otra respuesta"], ...masEfecto(m).map((x) => [m.varias ? `${x.indicador}\n${x.medicion}` : x.medicion, x.nombre + (x.fuente ? `\n${x.fuente}` : ""), x.elegido, x.registros, x.otra])]} /></section>}
    </article>
  );
}

const escapar = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** Archivo de una sola página con el informe que está en pantalla. React ya escapó su contenido. */
export const paginaDe = (articulo, titulo, idioma = "es") => `<!DOCTYPE html>
<html lang="${idioma}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(titulo)}</title>
<style>${estilos}
body{margin:0;background:#f2f2f6;padding:16px}.impreso{margin:0 auto;padding:clamp(20px,6vw,56px)}@media print{body{background:none;padding:0}.impreso{padding:0}}</style></head>
<body>${articulo.outerHTML}</body></html>`;
