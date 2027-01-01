// Informe consolidado y presentación de la evaluación con ficha: vista previa, textos del equipo y descarga.
import { Portada } from "./medicion/portada.jsx";
import { ChartColumn, Download, FolderDown, Printer } from "lucide-react";
import { imagenesDe } from "../ui/imagenes.js";
import { cifrasDe } from "../dominio/citas.js";
import { CampoConCifras } from "../ui/campo-cifras.jsx";
import { memo, useDeferredValue, useMemo, useRef } from "react";
import { comprimir } from "../datos/comprimir.js";
import { colorLegible } from "../datos/aspecto.js";
import { barrasDeCriterios, barrasDeSecciones, barrasDelConsolidado, cifrasDelConsolidado, escribirConsolidado, NOTAS, piezasDelCambio, piezasDelPlan, tablasDelConsolidado, porTipo, porRegion, columnaTipo } from "../datos/consolidado-docx.js";
import { escribirPresentacionConsolidada, laminasDelConsolidado } from "../datos/consolidado-pptx.js";
import { escribirLecturaFicha } from "../datos/lectura-ficha-html.js";
import { enVisor } from "../datos/descargas.js";
import { citasDeFicha, conTextosDeFicha, consolidado, personalesEnFicha, TEXTOS_FICHA } from "../dominio/consolidado.js";
import { concordancia, concordanciaEnTexto } from "../dominio/concordancia.js";
import { enPeriodo } from "../dominio/periodos.js";
import { enLista } from "../dominio/medicion/estandar.js";
import { resultadosPosibles } from "../dominio/resumen.js";
import { useSesion } from "../estado/sesion.js";
import { cambiar, filtrar, useEstado } from "../estado/tienda.js";
import { contar, fecha, hoyIso } from "../textos/formatos.js";
import { Agrupados, Boton, Campo, Encabezado, Vacio } from "../ui/piezas.jsx";
import { Segmentado } from "../ui/segmentado.jsx";
import { bajar } from "./descargas.jsx";
import { Aspecto } from "./medicion/aspecto.jsx";
import { ManualDeFicha } from "./medicion/manual.jsx";
import { Marco, Indice, Figura, Lista, paginaDe, Tabla, Texto } from "./medicion/impreso.jsx";
import { Laminas, tonos, Membrete } from "./medicion/vista-informe.jsx";
import { FiltroPeriodo, usePeriodo } from "./periodo.jsx";
import { filtrarLista } from "./resultados.jsx";
import { nombresDe } from "../dominio/ficha.js";
import { tabularFicha } from "../dominio/tabulados-ficha.js";
import { VistaTabulados } from "./medicion/tabulados.jsx";

const OOXML = "application/vnd.openxmlformats-officedocument.";
const ARCHIVOS = {
  word: { nombre: "Informe", titulo: "Informe consolidado", detalle: "Resultados por tipo y lugar, criterios incumplidos y con menor puntaje, y un anexo por código, sin nombres.", vista: "Informe completo", boton: "Descargar informe", archivo: "informe-consolidado", ext: "docx", tipo: `${OOXML}wordprocessingml.document`, escribir: escribirConsolidado, textos: ["resumen", "conclusiones", "recomendaciones"] },
  presentacion: { nombre: "Presentación", titulo: "Presentación en PowerPoint", detalle: "Los resultados de conjunto en láminas, sin códigos ni nombres. Los gráficos se editan en PowerPoint. Las notas de las láminas dicen cómo se calcularon las cifras.", vista: "Todas las láminas", boton: "Descargar presentación", archivo: "presentacion-consolidada", ext: "pptx", tipo: `${OOXML}presentationml.presentation`, escribir: escribirPresentacionConsolidada, textos: ["conclusiones", "recomendaciones"] },
  lectura: { nombre: "Página", titulo: "Página de resultados", detalle: "Un archivo que se abre en cualquier navegador, también sin conexión. Lleva cifras de conjunto, sin códigos ni nombres.", vista: "Página completa", boton: "Descargar página", archivo: "resultados-evaluacion", ext: "html", tipo: "text/html", escribir: escribirLecturaFicha, textos: ["resumen", "conclusiones", "recomendaciones"] },
};
/** Los filtros puestos, en palabras. El texto buscado no se copia: puede ser un nombre. */
export const filtrosEnTexto = ({ region, tipo, resultado, texto } = {}, ficha) => [region && `${nombresDe(ficha).region}: ${region}`, tipo && `${nombresDe(ficha).tipo}: ${tipo}`, resultado && `Resultado: ${resultadosPosibles(ficha).find((r) => r.id === resultado)?.nombre ?? resultado}`, texto && "Búsqueda por nombre o código"].filter(Boolean).join(". ");

function Cruce({ T, columna, filas }) {
  return <>{barrasDelConsolidado(filas, columna).map((b, i) => <Figura key={i} g={b.g} w={642} h={b.px} texto={b.texto} />)}<p className="nota">{NOTAS.cruce(filas)}</p><Tabla filas={T.cruce(columna, filas)} /></>;
}
/** El anexo tiene una fila por evaluación: solo se dibuja otra vez si cambian los casos. */
const Casos = memo(({ filas }) => <Tabla filas={filas} />, (a, b) => a.de === b.de);
/** m: objeto de consolidado() */
const Hoja = memo(function Hoja({ m, hoy }) {
  const X = m.cambio && piezasDelCambio(m.cambio), plan = piezasDelPlan(m), T = tablasDelConsolidado(m), propia = m.aspecto.color ? { "--i-marca": `#${colorLegible(m.aspecto.color)}` } : {}, b = m.bajos.length ? barrasDeCriterios(m) : null, [primera, ...resto] = cifrasDelConsolidado(m);
  return (
    <article className="impreso" style={{ ...tonos(m.aspecto), ...propia }}>
      <header className="impreso__portada"><Membrete aspecto={m.aspecto} /><p className="impreso__tipo">{m.tipo}</p><h2>{m.estudio}</h2><p>Ficha, versión {m.version}{m.periodo && `. Periodo: ${m.periodo}`}{m.filtros && `. ${m.filtros}`}</p>{m.creditos.map((x) => <p key={x}>{x}</p>)}<p>{fecha(hoy)}{m.ejemplo && ". Datos inventados"}</p></header><Indice />
      <section><h3>Resumen ejecutivo</h3><div className="impreso__cifras">{[primera, ...resto].map(([n, v, nota]) => <p key={n}><span>{n}</span><b>{v}</b><span>{nota}</span></p>)}</div><p>{m.oraciones.join(" ")}</p><Texto t={m.textos.resumen} nombre="resumen ejecutivo" /></section>
      {m.tipos.length > 1 && <section><h3>{porTipo(m)}</h3><Cruce T={T} columna={columnaTipo(m)} filas={m.tipos} /></section>}
      <section className="pagina"><h3>{porRegion(m)}</h3><Cruce T={T} columna={m.nombres.region} filas={m.regiones} /></section>
      <section><h3>Criterios críticos incumplidos</h3>{T.criticos ? <Tabla filas={T.criticos} /> : <p>{NOTAS.sinCriticos}</p>}</section>
      {m.secciones.length > 1 && <section><h3>Puntaje por sección</h3>{barrasDeSecciones(m).map((x, i) => <Figura key={i} g={x.g} w={642} h={x.px} texto={x.texto} />)}<p className="nota">{NOTAS.secciones(m)}</p></section>}
      {b && <section><h3>Criterios con menor puntaje</h3><Figura g={b.g} w={642} h={b.px} texto={b.texto} /><p className="nota">{NOTAS.bajos(m)}</p></section>}
      {X && <section className="pagina"><h3>{X.titulo}</h3><p>{X.base}</p>{barrasDelConsolidado(X.partes, "Periodo").map((y, i) => <Figura key={i} g={y.g} w={642} h={y.px} texto={y.texto} />)}<p className="nota">Porcentaje de evaluaciones. Base en cada periodo: {m.cambio.n}.</p><p>{X.puntaje}</p>
        <h4>Paso de un resultado a otro</h4><Tabla filas={X.pasos} /><p className="nota">{X.notaPasos}</p>
        {X.criterios && <><h4>Criterios que más cambian</h4><Tabla filas={X.criterios} anchos={[56, 11, 11, 11, 11]} /><p className="nota">{X.notaCriterios}</p></>}</section>}
      {plan && <section><h3>Plan de mejora</h3>{plan.textos.map((x) => <p key={x}>{x}</p>)}{plan.tabla && <Tabla filas={plan.tabla} anchos={[84, 16]} />}</section>}
      <section><h3>Conclusiones</h3><Texto t={m.textos.conclusiones} nombre="conclusiones" /></section>
      <section><h3>Recomendaciones</h3><Texto t={m.textos.recomendaciones} nombre="recomendaciones" /></section>
      <section><h3>Alcance y limitaciones</h3>{m.desde && <p>{NOTAS.fechas(m)}</p>}<Lista de={m.limitaciones} /></section>
      <section className="pagina"><h3>Anexo. Ficha de evaluación</h3><Tabla filas={T.ficha} /><p className="nota">{NOTAS.pesos}</p><h4>Niveles</h4><Tabla filas={T.niveles} /><p className="nota">{NOTAS.niveles}</p>{m.prueba && <><h4>Prueba de la ficha</h4><p>{m.prueba}</p></>}</section>
      <section className="pagina"><h3>Anexo. Resultado por código</h3><Casos filas={T.casos} de={m.casos} /></section>
    </article>
  );
});

const poner = (campo, x) => cambiar((t) => ({ informeFicha: { ...t.informeFicha, [campo]: { ...t.informeFicha?.[campo], ...x } } }));
export function InformesFicha({ calculo, ir }) {
  const { trabajo: { ficha, archivo, informeFicha, prueba } } = useEstado(), { periodos, visto, nombre: nombrePeriodo, filtros } = usePeriodo(calculo), [cual, elegir] = useSesion("informes.ficha", "word"), a = ARCHIVOS[cual] ?? ARCHIVOS.word, hoy = hoyIso(), hoja = useRef(null), { textos = {}, aspecto = {} } = informeFicha ?? {};
  const lista = useMemo(() => filtrarLista(calculo.productores, filtros), [calculo, visto, filtros.region, filtros.tipo, filtros.resultado, filtros.texto]), puestos = filtrosEnTexto(filtros, ficha), quitarFiltros = () => filtrar({ texto: "", region: "", tipo: "", resultado: "", periodo: "" });
  // El periodo anterior con evaluaciones. Con un filtro por resultado o por nombre no se compara: elegiría a quienes comparar por su resultado de hoy
  const antes = useMemo(() => { const i = periodos.findIndex((p) => p.id === visto), q = i > 0 && !filtros.resultado && !filtros.texto ? periodos.slice(0, i).findLast((p) => calculo.productores.some((x) => x.periodo === p.id)) : null; return q ? { nombre: q.nombre, lista: filtrarLista(calculo.productores, { ...filtros, periodo: q.id }) } : null; }, [calculo, periodos, visto, filtros.region, filtros.tipo, filtros.resultado, filtros.texto]);
  // Escribir un texto no repite el cálculo, y la vista previa lo alcanza cuando puede. Las cifras nunca van con retraso
  const cifras = useMemo(() => consolidado(ficha, lista, { filtros: puestos, ejemplo: archivo?.ejemplo, hoy, periodo: nombrePeriodo, antes, prueba: prueba ? concordanciaEnTexto(concordancia(ficha, prueba.registros)) : "", sinPeriodo: periodos.length && visto ? calculo.productores.filter((p) => !p.periodo).length : 0 }), [ficha, lista, puestos, archivo, hoy, antes, nombrePeriodo, prueba]);
  const citas = useMemo(() => (cifras ? citasDeFicha(cifras) : []), [cifras]), todas = useMemo(() => (cifras ? [...cifrasDe(cifras)] : []), [cifras]);
  const m = useMemo(() => cifras && conTextosDeFicha(cifras, informeFicha), [cifras, informeFicha]), retraso = useDeferredValue(m), previa = retraso?.casos === m?.casos ? retraso : m, escritos = useDeferredValue(informeFicha?.textos);
  const personales = useMemo(() => personalesEnFicha(escritos ?? {}, calculo.productores), [escritos, calculo]);
  const enElPeriodo = calculo.productores.filter((p) => enPeriodo(p, visto)).length;
  const faltan = TEXTOS_FICHA.filter((t) => a.textos.includes(t.id) && !textos[t.id]?.trim()).map((t) => t.nombre.toLowerCase());
  const cabeza = <><Encabezado titulo="Informes" recorrido={m && ARCHIVOS[cual] ? "informesFicha" : undefined} /><Segmentado rotulo="Informe" opciones={[...Object.entries(ARCHIVOS).map(([id, x]) => ({ id, nombre: x.nombre })), { id: "tabulados", nombre: "Tabulados" }, { id: "manual", nombre: "Manual" }]} valor={cual} alElegir={elegir} /></>;
  if (cual === "manual") return <div className="vista">{cabeza}<ManualDeFicha ficha={ficha} informe={informeFicha} poner={poner} ir={ir} /></div>;
  if (!m) return <div className="vista">{cabeza}<Vacio titulo={calculo.productores.length ? "Ninguna evaluación cumple los filtros." : "Todavía no hay registros cargados."}>{calculo.productores.length ? <Boton onClick={quitarFiltros}>Quitar filtros</Boton> : <Boton onClick={() => ir("archivo")}>Cargar registros</Boton>}</Vacio></div>;
  const alcance = <>{periodos.length > 0 && <Campo rotulo="Periodo"><FiltroPeriodo calculo={calculo} /></Campo>}
    <p>{puestos ? `Incluye ${contar(lista.length, "evaluación", "evaluaciones")} de ${enElPeriodo}. ${puestos}.` : `Incluye todas: ${contar(lista.length, "evaluación", "evaluaciones")}.`}</p>
    {puestos && <Boton tipo="enlace" onClick={quitarFiltros}>Quitar filtros</Boton>}</>;
  if (cual === "tabulados") return <div className="vista">{cabeza}<VistaTabulados deFicha l={[tabularFicha(lista, ficha, visto ? nombrePeriodo : undefined)]} x={{ deFicha: true, estudio: ficha.nombre, ejemplo: archivo?.ejemplo, varios: "evaluaciones", filtros: puestos }} nombre={`tabulados-evaluacion-${hoy}.xlsx`} aspecto={aspecto} poner={(x) => poner("aspecto", x)} antes={alcance}
    detalle="Respuestas de cada criterio en porcentajes y en casos, con su base, por región y por tipo. Sin códigos ni nombres." /></div>;
  return (
    <div className="vista">
      {cabeza}
      <div className="dos-columnas informes">
        <section className="bloque informes__previa" data-ayuda="previa"><div className="bloque__titulo"><h2>Vista previa</h2><p>{a.vista}</p></div>
          {cual === "word" ? <Marco hoja={hoja}><Hoja m={previa} hoy={hoy} /></Marco> : cual === "lectura" ? <iframe className="informes__pagina" title="Página de resultados" sandbox="allow-scripts" srcDoc={escribirLecturaFicha(previa, hoy)} /> : <Laminas m={previa} hoy={hoy} de={laminasDelConsolidado} />}</section>
        <div className="columna">
          <section className="bloque" data-ayuda="descarga">
            <div className="bloque__titulo"><h2>{a.titulo}</h2><p>{a.detalle}</p></div>
            {alcance}
            {faltan.length > 0 && <p className="apagado">{cual === "word" ? `Sin texto de ${enLista(faltan)}. En el archivo queda señalado como pendiente.` : cual === "lectura" ? `Sin texto de ${enLista(faltan)}. La página omite ${faltan.length === 1 ? "esa parte" : "esas partes"}.` : `Sin texto de ${enLista(faltan)}. La presentación omite ${faltan.length === 1 ? "esa lámina" : "esas láminas"}.`}</p>}
            <div className="botones"><Boton tipo="principal" icono={Download} onClick={() => bajar(`${a.archivo}-${hoy}.${a.ext}`, a.escribir(m, hoy), a.tipo)}>{a.boton}</Boton>
              {cual === "word" && <>{enVisor() ? <Boton icono={Download} onClick={() => bajar(`${a.archivo}-${hoy}.html`, paginaDe(hoja.current.querySelector(".impreso"), `${m.estudio}. ${m.tipo}`), "text/html")}>Descargar página para imprimir</Boton> : <Boton icono={Printer} onClick={() => globalThis.print()}>Imprimir o guardar como PDF</Boton>}<Boton icono={ChartColumn} onClick={async () => bajar(`graficos-evaluacion-${hoy}.zip`, comprimir(await imagenesDe(hoja.current.querySelector(".impreso"), m.ejemplo ? "Datos inventados." : "")), "application/zip")}>Descargar gráficos en PNG</Boton></>}
              <Boton icono={FolderDown} onClick={() => bajar(`informes-evaluacion-${hoy}.zip`, comprimir(Object.values(ARCHIVOS).map((x) => [`${x.archivo}-${hoy}.${x.ext}`, x.escribir(m, hoy)])), "application/zip")}>Descargar los {Object.keys(ARCHIVOS).length} en un .zip</Boton></div>
            {a.archivo === "informe-consolidado" && <p className="apagado">Al abrirlo en Word, el índice muestra los números de página con clic derecho y "Actualizar campos".</p>}
          </section>
          <section className="bloque informes__textos" data-ayuda="textos"><div className="bloque__titulo"><h2>Textos del equipo</h2></div>
            {TEXTOS_FICHA.filter((t) => a.textos.includes(t.id)).map((t) => <CampoConCifras key={t.id} rotulo={t.nombre} filas={4} citas={citas} cifras={todas} nota={personales[t.id] ? `Posible dato personal: ${enLista(personales[t.id])}.` : ""} valor={textos[t.id] ?? ""} alCambiar={(x) => poner("textos", { [t.id]: x })} />)}</section>
          <Agrupados titulo="Formato"><Portada portada={informeFicha?.portada} alCambiar={(x) => poner("portada", x)} />
          <Aspecto deFicha aspecto={aspecto} conLogo alCambiar={(x) => poner("aspecto", x)} /></Agrupados>
        </div>
      </div>
    </div>
  );
}
