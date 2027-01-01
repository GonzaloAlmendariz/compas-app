import { EnIngles, FaltaIngles, TextosEnIngles } from "./ingles.jsx";
import { archivoEnIngles, hojasEnIngles, paginaEnIngles } from "../../datos/en-ingles.js";
import { cambiosDesdeInforme, IDIOMAS_INFORME, idiomaDelInforme, paraInforme, registrarInforme } from "../../dominio/medicion/idiomas-informe.js";
import { Imagenes } from "./imagenes.jsx";
import { Portada } from "./portada.jsx";
import { ordenar, porResolver } from "../../dominio/medicion/ordenar.js";
import { ChartColumn, Download, FolderDown, Printer } from "lucide-react";
import { useDeferredValue, useMemo, useRef } from "react";
import { comprimir } from "../../datos/comprimir.js";
import { imagenesDe } from "../../ui/imagenes.js";
import { escribirInforme, escribirResumen } from "../../datos/docx.js";
import { escribirLectura } from "../../datos/lectura-html.js";
import { escribirPresentacion } from "../../datos/pptx.js";
import { pintar, temaDe } from "../../datos/aspecto.js";
import { hojasDeSeguimiento } from "../../datos/seguimiento-xlsx.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { CON_CITAS, citasDe, conTextos, mismasCifras, enTablas, soloEnTabla, PARTES, partesDe, partesFuera, faltanTextos, incluidos, informe, personalesEnTextos, TEXTOS, USA } from "../../dominio/medicion/informe.js";
import { buscador } from "../../dominio/medicion/personales.js";
import { enLista, nombreIndicador } from "../../dominio/medicion/estandar.js";
import { crucesDe, medicionesConDatos } from "../../dominio/medicion/indicador.js";
import { completos } from "../../dominio/medicion/evaluar.js";
import { idDesde } from "../../dominio/util.js";
import { cifrasDe } from "../../dominio/citas.js";
import { CampoConCifras } from "../../ui/campo-cifras.jsx";
import { useSesion, dejarEnSesion } from "../../estado/sesion.js";
import { ultimaInformada } from "../../dominio/medicion/informadas.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { fecha, hoyIso } from "../../textos/formatos.js";
import { Agrupados, Boton, Campo, Resultado, Vacio, Plegable } from "../../ui/piezas.jsx";
import { Segmentado, SegmentadoEnGrupos } from "../../ui/segmentado.jsx";
import { bajar } from "../descargas.jsx";
import { enVisor } from "../../datos/descargas.js";
import { medicionDelAvance } from "../../dominio/medicion/avance.js";
import { Avance } from "./avance.jsx";
import { Fichas } from "./fichas.jsx";
import { Manual } from "./manual.jsx";
import { Plan } from "./plan.jsx";
import { Aspecto } from "./aspecto.jsx";
import { conReferencias } from "../../dominio/medicion/referencias.js";
import { Recomendaciones } from "./recomendaciones.jsx";
import { Referencias } from "./referencias.jsx";
import { Evaluacion } from "./evaluacion.jsx";
import { preguntasDeEvaluacion } from "../../dominio/medicion/evaluacion.js";
import { AbiertasDelInforme } from "./abiertas-informe.jsx";
import { PreguntasDelInforme } from "./preguntas-informe.jsx";
import { Muestra } from "./muestra.jsx";
import { pasoElegido, pasosPosibles } from "../../dominio/medicion/informe-periodos.js";
import { Marco, Impreso, paginaDe } from "./impreso.jsx";
import { Presentar } from "./presentar.jsx";
import { Tabulados } from "./tabulados.jsx";
import { Laminas, PaginaDeResumen, PaginaDelIndicador, Seguimiento } from "./vista-informe.jsx";

const WORD = { programa: "Word", ext: "docx", tipo: "vnd.openxmlformats-officedocument.wordprocessingml.document" };
const ARCHIVOS = {
  word: { nombre: "Informe", titulo: "Informe de resultados", detalle: "Resultados por indicador y por pregunta, con sus gráficos, la metodología y las limitaciones.", vista: "Informe completo", archivo: "informe", ...WORD, escribir: escribirInforme },
  resumen: { nombre: "Resumen", titulo: "Resumen en Word", detalle: "Primero las cifras y después hallazgos, método y limitaciones, en dos o tres páginas. Los gráficos se editan en Word.", vista: "Primera página", archivo: "resumen", ...WORD, escribir: escribirResumen },
  presentacion: { nombre: "Presentación", titulo: "Presentación en PowerPoint", detalle: "Los gráficos se editan en PowerPoint. Las notas de cada lámina dicen cómo se calculó su cifra y qué la limita.", vista: "Todas las láminas", archivo: "presentacion", programa: "PowerPoint", ext: "pptx", tipo: "vnd.openxmlformats-officedocument.presentationml.presentation", escribir: escribirPresentacion },
  lectura: { nombre: "Página", titulo: "Página de resultados", detalle: "Un archivo que se abre en cualquier navegador, también sin conexión. Quien lo recibe elige el indicador y el cruce. Lleva cifras de conjunto, sin códigos ni registros.", vista: "Página completa", archivo: "resultados", ext: "html", tipo: "", escribir: escribirLectura },
  seguimiento: { nombre: "Seguimiento", titulo: "Tabla de seguimiento en Excel", boton: "tabla", detalle: "Por indicador, una fila para el total y otra por categoría. El cambio y los avances son fórmulas.", vista: "Total y categorías", archivo: "seguimiento", programa: "Excel", ext: "xlsx", tipo: "vnd.openxmlformats-officedocument.spreadsheetml.sheet", escribir: (m, _, traducir) => escribirXlsx(traducir ? hojasEnIngles(hojasDeSeguimiento(m), traducir) : hojasDeSeguimiento(m), (x) => pintar(x, temaDe(m.aspecto))) },
};
const faltante = (archivo, faltan) => {
  const n = faltan.length, lista = enLista(faltan.map((t) => t.nombre.toLowerCase()));
  if (archivo === "seguimiento") return "Sin comentario del resultado. La columna \"Motivo de la diferencia\" queda vacía.";
  if (archivo === "lectura") return `Sin texto de ${lista}. La página omite ${n === 1 ? "esa parte" : "esas partes"}.`;
  if (archivo !== "presentacion") return `${n === 1 ? "Falta 1 texto" : `Faltan ${n} textos`} del equipo. En el archivo ${n === 1 ? "queda señalado como pendiente" : "quedan señalados como pendientes"}.`;
  return `Sin texto de ${lista}. La presentación omite ${n === 1 ? "esa lámina" : "esas láminas"}.`;
};

const OPCIONES = [...Object.entries(ARCHIVOS).map(([id, x]) => ({ id, nombre: x.nombre })), { id: "tabulados", nombre: "Tabulados" }, { id: "fichas", nombre: "Fichas" }, { id: "avance", nombre: "Avance" }, { id: "plan", nombre: "Plan" }, { id: "manual", nombre: "Manual" }];
const APARTE = { plan: 0, manual: 0, avance: 1 }, GRUPOS = ["Preparación", "Recolección", "Resultados"].map((nombre, i) => [nombre, (id) => (APARTE[id] ?? 2) === i]); // en el orden del estudio
/** Los archivos que corresponden al estudio. La tabla de seguimiento es de indicadores. */
const archivosDe = (hayIndicadores) => Object.keys(ARCHIVOS).filter((id) => id !== "seguimiento" || hayIndicadores);
/** El plan solo necesita un indicador completo, y el de avance, una fuente prevista o recibida. Los demás se arman con las cifras. */
export function Informes(p) {
  const [archivo, elegir] = useSesion("entregas.informe", "word"), { estudio: e, orden } = p, hay = { tabulados: Boolean(orden?.registros.some((r) => !r.apartado)), seguimiento: completos(e).length > 0, fichas: Boolean(orden) && completos(e).length > 0 && crucesDe(e).length > 0 && medicionesConDatos(e).length > 0, avance: orden && medicionDelAvance(e), plan: completos(e).length > 0, manual: completos(e).length > 0 }, aparte = !ARCHIVOS[archivo];
  return <>{(hay.tabulados || hay.fichas || hay.avance || hay.plan) && <SegmentadoEnGrupos rotulo="Informe" grupos={GRUPOS.map(([nombre, ids]) => ({ nombre, opciones: OPCIONES.filter((o) => ids(o.id) && hay[o.id] !== false && hay[o.id] !== null) }))} valor={hay[archivo] === false || (aparte && !hay[archivo]) ? "word" : archivo} alElegir={elegir} />}{archivo === "tabulados" && hay.tabulados ? <Tabulados estudio={e} orden={orden} /> : archivo === "fichas" && hay.fichas ? <Fichas estudio={e} orden={orden} /> : archivo === "avance" && hay.avance ? <Avance estudio={e} orden={orden} /> : archivo === "plan" && hay.plan ? <Plan estudio={e} orden={orden} /> : archivo === "manual" && hay.manual ? <Manual estudio={e} ir={p.ir} /> : <DeResultados {...p} archivo={aparte || hay[archivo] === false ? "word" : archivo} />}</>;
}

/** El archivo de un informe. Con traducir, sale en inglés. */
const escribir = (id, m, hoy, traducir) => { const x = ARCHIVOS[id].escribir(m, hoy, traducir); return !traducir || id === "seguimiento" ? x : id === "lectura" ? paginaEnIngles(x, traducir) : archivoEnIngles(x, traducir); };

/** Si las cifras del informe son las mismas de la última vez que se informaron. */
const yaInformadas = (e, M) => M.indicadores.every((m) => m.mediciones.every((x) => { const y = ultimaInformada(e, m.id, x.id); return x.cifra === null || (y && y.cifra.toFixed(1) === x.cifra.toFixed(1)); }));

/** Informes que se arman con los resultados. La cifra y sus límites salen del cálculo; la interpretación la escribe el equipo. */
function DeResultados({ estudio: e, orden, rev, ir, archivo }) {
  const a = ARCHIVOS[archivo], hoy = hoyIso(), hoja = useRef(null);
  // Escribir un texto no repite el cálculo, y la vista previa lo alcanza cuando puede. Las cifras nunca van con retraso
  const base = useRef(e); if (base.current !== e && !mismasCifras(base.current, e)) base.current = e;
  const fijo = base.current, fuera = partesFuera(e, archivo), quita = fuera.join();
  const completo = useMemo(() => (orden ? informe(fijo, orden, hoyIso()) : null), [fijo, orden]);
  const cifras = useMemo(() => (completo && quita ? informe(fijo, orden, hoyIso(), quita.split(",")) : completo), [completo, quita]);
  const citas = useMemo(() => (cifras ? citasDe(cifras) : []), [cifras]), todas = useMemo(() => (completo ? [...cifrasDe(completo)] : []), [completo]);
  const vigente = useMemo(() => cifras && { cifras, m: conTextos(cifras, e) }, [cifras, e]), antes = useDeferredValue(vigente), m = vigente && (antes?.cifras === cifras ? antes : vigente).m;
  const buscar = useMemo(() => orden && buscador(fijo, orden), [fijo, orden]), personales = useMemo(() => (buscar ? personalesEnTextos(e, orden, buscar) : {}), [e, buscar]);
  // En inglés el informe se calcula con los mismos registros y las mismas reglas, sobre el estudio con sus textos señalados. Al escribir una traducción no se repite el cálculo, salvo en una nota cualitativa, que va dentro de las cifras
  const en = idiomaDelInforme(e) === "en", P = useMemo(() => (en ? paraInforme(e) : null), [e, en]), traducir = P?.traducir, notasEn = P ? JSON.stringify(P.estudio.notas ?? []) : "", x0 = useMemo(() => { if (!en || !orden) return null; const { estudio } = paraInforme(e); return { estudio, orden: ordenar(estudio) }; }, [fijo, orden, en, notasEn]);
  const cifrasEn = useMemo(() => x0 && informe(x0.estudio, x0.orden, hoyIso(), quita ? quita.split(",") : []), [x0, quita]), mEn = useMemo(() => cifrasEn && P && conTextos(cifrasEn, P.estudio), [cifrasEn, P]);
  if (!m) return <Vacio titulo="Todavía no hay registros con dato para armar un informe."><Boton onClick={() => ir("fuentes")}>Cargar una fuente</Boton></Vacio>;
  const sinIndicadores = !m.indicadores.length;
  if (sinIndicadores && archivo === "seguimiento") return <Vacio titulo="Ningún indicador tiene todavía registros con dato."><Boton onClick={() => ir("fuentes")}>Cargar una fuente</Boton></Vacio>;
  const posibles = completos(e), van = incluidos(e).map((i) => i.id);
  const incluir = (id, si) => cambiarEstudio((x) => ({ informe: { ...x.informe, incluye: posibles.map((i) => i.id).filter((i) => (i === id ? si : van.includes(i))) } }));
  const partes = partesDe({ ...completo, evaluacion: preguntasDeEvaluacion(e), referencias: conReferencias(completo, e) }, archivo, fuera), poner = (id, si) => cambiarEstudio((x) => ({ informe: { ...x.informe, fuera: PARTES.map((p) => p.id).filter((p) => (p === id ? !si : x.informe?.fuera?.includes(p))) } }));
  const faltan = faltanTextos(e, archivo), hechos = [[archivo, "Última descarga"], ...(archivo === "word" ? [["impreso", "Última versión para imprimir"]] : [])].filter(([id]) => e.informe?.[id]).map(([id, rotulo]) => ({ id, rotulo, fecha: e.informe[id].fecha, cambios: cambiosDesdeInforme(e, id) })), pendientes = porResolver(rev);
  const anotarTexto = (id, texto) => cambiarEstudio((x) => ({ informe: { ...x.informe, textos: { ...x.informe?.textos, [id]: texto } } }));
  const comentar = (id, texto) => cambiarEstudio((x) => ({ informe: { ...x.informe, comentarios: { ...x.informe?.comentarios, [id]: texto } } })), crudo = (id) => e.informe?.comentarios?.[id] ?? (e.indicadores[0]?.id === id ? e.informe?.textos?.comentario : "") ?? "";
  const anotar = (id = archivo) => cambiarEstudio((x) => ({ informe: registrarInforme(x, id, hoy) }));
  const M = mEn ?? m, visto = M.indicadores.find((x) => x.id === e.indicador?.id) ?? M.indicadores[0], T = traducir ?? ((t) => t), sufijo = `${idDesde(e.nombre)}-${hoy}${en ? "-en" : ""}`;
  const imprimir = () => { anotar("impreso"); setTimeout(() => globalThis.print()); }, pagina = () => { bajar(`${a.archivo}-${sufijo}.html`, paginaDe(hoja.current.querySelector(".impreso"), T(`${M.estudio}. ${M.tipo}`), en ? "en" : "es"), "text/html"); anotar("impreso"); };
  const graficos = async () => bajar(`graficos-${sufijo}.zip`, comprimir(await imagenesDe(hoja.current.querySelector(".impreso"), m.ejemplo ? T("Datos inventados.") : "")), "application/zip");
  const nombreDe = (x) => `${x.archivo}-${sufijo}.${x.ext}`, descargar = () => { bajar(nombreDe(a), escribir(archivo, mEn ?? vigente.m, hoy, traducir), a.tipo ? `application/${a.tipo}` : "text/html"); anotar(); };
  const ids = archivosDe(!sinIndicadores), todos = () => {
    bajar(`informes-${sufijo}.zip`, comprimir(ids.map((id) => [nombreDe(ARCHIVOS[id]), escribir(id, en ? informe(P.estudio, x0.orden, hoy, partesFuera(e, id)) : informe(e, orden, hoy, partesFuera(e, id)), hoy, traducir)])), "application/zip");
    cambiarEstudio((x) => ({ informe: ids.reduce((y, id) => ({ ...y, informe: registrarInforme(y, id, hoy) }), x).informe }));
  };
  return (
    <div className="dos-columnas informes">
      <section className="bloque informes__previa" data-ayuda="previa">
        <div className="bloque__titulo"><h2>Vista previa</h2><p>{a.vista}</p></div>
        <EnIngles key={`${archivo}-${en}`} traducir={traducir}>{archivo === "word" ? <Marco hoja={hoja}><Impreso m={M} hoy={hoy} /></Marco> : archivo === "presentacion" ? <Laminas m={M} hoy={hoy} /> : archivo === "lectura" ? <iframe className="informes__pagina" title="Página de resultados" sandbox="allow-scripts" srcDoc={escribir("lectura", M, hoy, traducir)} /> : archivo === "seguimiento" ? <Seguimiento m={M} /> : archivo === "resumen" && (m.varias || sinIndicadores) ? <PaginaDeResumen m={M} hoy={hoy} /> : <PaginaDelIndicador M={M} m={visto} hoy={hoy} breve={archivo === "resumen"} />}</EnIngles>
      </section>
      <div className="columna">
        <section className="bloque" data-ayuda="descarga">
          <div className="bloque__titulo"><h2>{a.titulo}</h2><p>{archivo !== "lectura" ? a.detalle : a.detalle.replace("elige el indicador", sinIndicadores ? "elige la pregunta" : "elige el indicador").replace("Lleva cifras de conjunto", m.abiertas.some((q) => q.citas.length) ? "Lleva cifras de conjunto y las respuestas abiertas elegidas" : "Lleva cifras de conjunto")}</p></div>
          <Segmentado rotulo="Idioma del informe" opciones={IDIOMAS_INFORME.map((l) => ({ id: l.codigo, nombre: l.nombre }))} valor={en ? "en" : ""} alElegir={(l) => cambiarEstudio((x) => { const { idioma: _, ...resto } = x.informe ?? {}; return { informe: { ...resto, ...(l && { idioma: l }) } }; })} />
          {en && <FaltaIngles estudio={e} archivo={archivo} ir={ir} />}
          {pendientes > 0 && <div className="aviso aviso--medio"><div><p>{pendientes === 1 ? "Queda 1 dato" : `Quedan ${pendientes} datos`} por revisar. {sinIndicadores ? "El archivo dice cuántos faltan en cada pregunta." : "El archivo muestra el rango de la cifra."}</p><Boton tipo="enlace" onClick={() => ir("decisiones")}>Ver Revisión</Boton></div></div>}
          {faltan.length > 0 && <p className="apagado">{faltante(archivo, faltan)}</p>}
          <div className="botones"><Boton tipo="principal" icono={Download} onClick={descargar}>Descargar {a.boton ?? a.nombre.toLowerCase()}</Boton>
            {archivo === "presentacion" && <Presentar estudio={e} orden={orden} />}
            {archivo === "word" && <>{enVisor() ? <Boton icono={Download} onClick={pagina}>Descargar página para imprimir</Boton> : <Boton icono={Printer} onClick={imprimir}>Imprimir o guardar como PDF</Boton>}<Boton icono={ChartColumn} onClick={graficos}>Descargar gráficos en PNG</Boton></>}</div>
          {hechos.map(({ id, rotulo, fecha: dia, cambios }) => <div key={id} className="vigencia"><Resultado r={cambios.length ? { tono: "medio", nombre: "Desactualizado" } : { tono: "bien", nombre: "Vigente" }} /><p>{rotulo}: {fecha(dia)}.{cambios.length > 0 && ` Después ${cambios.length > 1 || cambios[0].startsWith("l") ? "cambiaron" : "cambió"} ${enLista(cambios)}.`}</p></div>)}
          {archivo === "word" && e.informe?.word && <p className="apagado">Al abrirlo en Word, el índice muestra los números de página con clic derecho y "Actualizar campos".</p>}
          {hechos.length > 0 && !yaInformadas(e, m) && <div><Boton tipo="enlace" onClick={() => { dejarEnSesion("entregas.informada", { documento: m.tipo, autor: e.revisor }); ir("entregas"); }}>Registrar sus cifras como informadas</Boton></div>}
        </section>
        <Plegable abierto ayuda="textos" clase="informes__textos" titulo="Textos del equipo" estado={faltan.length ? `${faltan.length === 1 ? "Falta" : "Faltan"} ${faltan.length}` : "Completos"}>
          {TEXTOS.filter((t) => USA[archivo].includes(t.id)).flatMap((t) => t.id === "comentario" ? m.indicadores.map((x) => { const nombre = archivo === "seguimiento" ? "Motivo de la diferencia" : t.nombre, clave = `comentario:${x.id}`; return <CampoConCifras key={clave} citas={citas} cifras={todas} rotulo={m.varias ? `${nombre}: ${x.indicador}` : nombre} nota={personales[clave] ? `Posible dato personal: ${enLista(personales[clave])}.` : archivo === "seguimiento" && !m.varias ? "Es el comentario del resultado del informe." : ""} valor={crudo(x.id)} alCambiar={(y) => comentar(x.id, y)} />; }) : [<CampoConCifras key={t.id} rotulo={t.nombre} citas={CON_CITAS.has(t.id) ? citas : undefined} cifras={todas} nota={personales[t.id] ? `Posible dato personal: ${enLista(personales[t.id])}.` : ""} valor={e.informe?.textos?.[t.id] ?? ""} alCambiar={(x) => anotarTexto(t.id, x)} />])}
        </Plegable>
        {en && <TextosEnIngles estudio={e} archivo={archivo} citas={citas} cifras={todas} />}
        <Agrupados ayuda="contenido" titulo="Contenido" clase="informes__textos">
          {archivo !== "seguimiento" && <Recomendaciones estudio={e} personales={personales} />}
          {["word", "presentacion", "lectura"].includes(archivo) && <Evaluacion estudio={e} conRespuesta citas={citas} cifras={todas} personales={personales} />}
          {["word", "presentacion", "lectura"].includes(archivo) && <AbiertasDelInforme estudio={e} orden={orden} archivo={archivo} />}
          {archivo !== "seguimiento" && <Referencias estudio={e} personales={personales} />}
          {["word", "presentacion"].includes(archivo) && <Imagenes estudio={e} personales={personales} />}
          {["word", "seguimiento"].includes(archivo) && <Muestra estudio={e} />}
        </Agrupados>
        <Agrupados ayuda="formato" titulo="Formato">
          {posibles.length > 1 && <Plegable titulo="Indicadores incluidos" estado={`${van.length} de ${posibles.length}`}><fieldset className="casillas" aria-label="Indicadores incluidos">{posibles.map((i) => <label key={i.id} className="casilla"><input type="checkbox" checked={van.includes(i.id)} disabled={van.length === 1 && van[0] === i.id} title={van.length === 1 && van[0] === i.id ? "El informe necesita al menos un indicador" : undefined} onChange={(x) => incluir(i.id, x.target.checked)} />{nombreIndicador(i)}</label>)}</fieldset></Plegable>}
          {!(archivo === "seguimiento" || (archivo === "resumen" && !sinIndicadores)) && <PreguntasDelInforme estudio={e} m={m} archivo={archivo} sola={!posibles.length} citas={citas} cifras={todas} personales={personales} />}
          {(!sinIndicadores || m.solas.some((q) => q.evolucion)) && pasosPosibles(completo.alcance).length > 1 && <Plegable titulo="Periodo de la evolución" estado={pasosPosibles(completo.alcance).find((p) => p.id === pasoElegido(e, completo.alcance))?.nombre ?? "Automático"}><Campo rotulo="Periodo"><select value={pasoElegido(e, completo.alcance)} onChange={({ target: { value: p } }) => cambiarEstudio((x) => { const { periodo: _, ...resto } = x.informe ?? {}; return { informe: { ...resto, ...(p && { periodo: p }) } }; })}><option value="">Automático</option>{pasosPosibles(completo.alcance).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></Campo></Plegable>}
          {partes.length > 0 && <Plegable titulo="Partes incluidas" estado={`${partes.filter((p) => !fuera.includes(p.id)).length} de ${partes.length}`}><fieldset className="casillas" aria-label="Partes incluidas">{archivo === "word" && <label className="casilla"><input type="checkbox" checked={Boolean(e.informe?.numerar)} onChange={(x) => cambiarEstudio((y) => ({ informe: { ...y.informe, numerar: x.target.checked } }))} />Numerar tablas y gráficos</label>}{partes.map((p) => <label key={p.id} className="casilla"><input type="checkbox" checked={!fuera.includes(p.id)} onChange={(x) => poner(p.id, x.target.checked)} />{p.nombre}</label>)}{archivo === "presentacion" && enTablas(m) && <p className="apagado">Con más de 4 indicadores, los cruces van en tablas que los reúnen y no en una lámina por indicador.</p>}{archivo === "presentacion" && !enTablas(m) && m.indicadores[0]?.cruces.some((c) => soloEnTabla(m, c)) && <p className="apagado">Un cruce con más de 12 categorías va solo en la tabla que reúne los indicadores. El informe en Word lo muestra completo.</p>}</fieldset></Plegable>}
          {archivo !== "seguimiento" && <Portada portada={e.informe?.portada} revisor={e.revisor} alCambiar={(x) => cambiarEstudio((y) => ({ informe: { ...y.informe, portada: { ...y.informe?.portada, ...x } } }))} />}
          <Aspecto aspecto={e.informe?.aspecto ?? {}} conLogo={archivo !== "seguimiento"} alCambiar={(x) => cambiarEstudio((y) => ({ informe: { ...y.informe, aspecto: { ...y.informe?.aspecto, ...x } } }))} />
        </Agrupados>
        <Plegable titulo="Informes descargados" estado={`${ids.filter((id) => e.informe?.[id]).length} de ${ids.length}`}>
          <ul className="informes__estado">{ids.map((id) => { const x = e.informe?.[id], cambios = x ? cambiosDesdeInforme(e, id) : []; return <li key={id}><span>{ARCHIVOS[id].nombre}</span>{x ? <Resultado r={cambios.length ? { tono: "medio", nombre: "Desactualizado" } : { tono: "bien", nombre: "Vigente" }} /> : <span className="apagado">Sin descargar</span>}</li>; })}</ul>
          <Boton icono={FolderDown} onClick={todos}>Descargar los {ids.length} en un .zip</Boton></Plegable>
      </div>
    </div>
  );
}
