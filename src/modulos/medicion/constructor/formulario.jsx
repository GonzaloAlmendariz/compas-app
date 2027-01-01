// Preguntas del estudio, con indicadores o sin ellos. Cinco vistas: armar el formulario, sus condiciones en un mapa, probarlo, sus idiomas y el archivo de Kobo.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Download, FileText, Link2, ListChecks, QrCode, Rows2, Search, X } from "lucide-react";
import { escribirCuestionario } from "../../../datos/cuestionario-docx.js";
import { escribirXlsx } from "../../../datos/xlsx.js";
import { FRECUENTES, conColumnas, sinBlancos } from "../../../dominio/medicion/armar.js";
import { enCitas, nombreCitado } from "../../../dominio/medicion/citas.js";
import { conDescarga } from "../../../dominio/medicion/comparar-formulario.js";
import { CONTROLES } from "../../../dominio/medicion/control.js";
import { cuestionario } from "../../../dominio/medicion/cuestionario.js";
import { colocar, colocarSeccion, renombrar } from "../../../dominio/medicion/editar.js";
import { deOtraBase, enLista, esAuto, sinPreguntar, nombreSeccion, nombreVariable, saltosDe, usos, variableDe, variablesDe } from "../../../dominio/medicion/estandar.js";
import { enOrden } from "../../../dominio/medicion/en-orden.js";
import { enRegla, vigentes } from "../../../dominio/medicion/reglas.js";
import { enIdioma } from "../../../dominio/medicion/idiomas.js";
import { enTabla, filasDeTabla, xlsform } from "../../../dominio/medicion/xlsform.js";
import { clave, idDesde, limpio } from "../../../dominio/util.js";
import { useSesion } from "../../../estado/sesion.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { contar, hoyIso } from "../../../textos/formatos.js";
import { Boton, Encabezado, cx } from "../../../ui/piezas.jsx";
import { Segmentado } from "../../../ui/segmentado.jsx";
import { bajar } from "../../descargas.jsx";
import { AjustesPregunta, AjustesSeccion, DelFormulario } from "./ajustes.jsx";
import { claseArrastre, useArrastre } from "./arrastre.jsx";
import { anadirControl } from "./control.jsx";
import { Comparar } from "./comparar.jsx";
import { Cuadro } from "./cuadro.jsx";
import { Idiomas } from "./idiomas.jsx";
import { PreguntasLeidas, TraerPreguntas } from "./importar.jsx";
import { EnLote } from "./lote.jsx";
import { MapaLogica } from "./mapa-logica.jsx";
import { Anadir, Lateral } from "./paleta.jsx";
import { Prueba } from "./prueba.jsx";
import { Seccion } from "./seccion.jsx";
import { AjustesControl, Tarjeta, TarjetaControl } from "./tarjeta.jsx";

const MODOS = [{ id: "armar", nombre: "Armar" }, { id: "condiciones", nombre: "Condiciones" }, { id: "probar", nombre: "Probar" }, { id: "idiomas", nombre: "Idiomas" }, { id: "archivo", nombre: "XLSForm" }], WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function Formulario({ e, orden, errores, sel, acciones: a, partes, ir }) {
  const [modo, ver] = useSesion("formulario.modo", "armar"), [archivo, leer] = useState(null), [idioma] = useSesion("formulario.verEn", "");
  // Al dejar una pregunta, o la pantalla, su columna toma el nombre de su texto
  const dejar = useRef(null); dejar.current = a.alDejar;
  useEffect(() => { const id = sel?.tipo === "v" ? sel.id : undefined; dejar.current(id); }, [sel?.id]);
  useEffect(() => () => dejar.current(), []);
  const falta = errores[0] && `${errores[0].texto}.`, listo = () => conColumnas(sinBlancos(e), renombrar).e, hojasDeHoy = () => xlsform(listo(), hoyIso().replaceAll("-", "")), bajarX = () => { const hojas = hojasDeHoy(); a.alDejar(); bajar(`formulario-${idDesde(e.nombre)}.xlsx`, escribirXlsx(hojas)); cambiarEstudio((x) => conDescarga(x, hojas, new Date().toISOString())); };
  const [cara, verCara] = useSesion("formulario.hojas", "hojas"), hojas = useMemo(() => (errores.length || (modo !== "archivo" && !e.descargas?.length) ? null : hojasDeHoy()), [e, errores.length, modo === "archivo"]), irDesdeCambios = (x) => { ver("armar"); a.elegir(lugarDe(e, x)); };
  const bajarW = () => bajar(`cuestionario-${idDesde(e.nombre)}.docx`, escribirCuestionario(cuestionario(modo === "probar" ? enIdioma(e, idioma) : e), { hoy: hoyIso(), aspecto: e.informe?.aspecto, ejemplo: e.ejemplo }), WORD);
  return <>
    <Encabezado titulo="Preguntas" recorrido={modo === "armar" ? "formulario" : undefined}>{partes}<Segmentado ayuda="modos" rotulo="Vista del formulario" opciones={MODOS} valor={modo} alElegir={ver} /><TraerPreguntas e={e} alLeer={(x) => { ver("armar"); a.elegir(null); leer(x); }} />{modo !== "archivo" && <Boton icono={FileText} disabled={Boolean(falta)} title={falta || undefined} onClick={bajarW}><span>Cuestionario<span className="sobra sobra--antes"> en Word</span></span></Boton>}{modo === "archivo" && <Boton icono={Download} disabled={Boolean(falta)} title={falta || "Archivo que se sube a Kobo"} onClick={bajarX}><span>Descargar<span className="sobra"> XLSForm</span></span></Boton>}<Boton tipo="principal" icono={QrCode} disabled={Boolean(falta)} title={falta || "Formulario, enlace y código QR"} onClick={() => ir("publicacion")}>Publicar</Boton></Encabezado>
    {modo === "condiciones" ? <MapaLogica e={e} sel={sel} acciones={a} abrirEnArmar={(x) => { a.elegir(x); ver("armar"); }} /> : modo === "probar" ? <Prueba e={e} sel={sel} editar={(x) => { a.elegir(x); ver("armar"); }} /> : modo === "idiomas" ? <Idiomas e={e} /> : modo === "archivo" ? <Archivo e={e} errores={errores} hojas={hojas} cara={cara} verCara={verCara} abrir={irDesdeCambios} /> : <Armar e={e} orden={orden} errores={errores} sel={sel} acciones={a} archivo={archivo} cerrarArchivo={() => leer(null)} hojas={hojas} verCambios={() => { verCara("cambios"); ver("archivo"); }} />}
  </>;
}

/** Lo que corresponde en Armar a una fila del XLSForm: una pregunta, una sección o un dato de control. */
function lugarDe(e, x) {
  const s = x.clase === "seccion" && (e.secciones ?? []).find((y) => limpio(y.nombre) === x.texto); return s ? { tipo: "s", id: s.id } : variableDe(e, x.id) ? { tipo: "v", id: x.id } : e.control?.some((c) => c.id === x.id) ? { tipo: "c", id: x.id } : null;
}
const CARAS = [{ id: "hojas", nombre: "Hojas" }, { id: "cambios", nombre: "Cambios" }];
/** Las hojas que recibe Kobo, y lo que cambió desde una versión anterior. */
/** Una hoja como se ve en el Excel, con el número de fila que Kobo cita en sus avisos. */
const HojaXls = ({ h }) => <div key={h.nombre} className="tabla-caja hoja-xls" tabIndex={0} role="region" aria-label={`Hoja ${h.nombre}`}><table className="tabla tabla--codigo"><thead><tr><th scope="col" aria-label="Fila">1</th>{h.filas[0].map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{h.filas.slice(1).map((f, k) => <tr key={k}><th scope="row">{k + 2}</th>{f.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;

function Archivo({ e, errores, hojas, cara, verCara, abrir }) {
  const [cual, verHoja] = useSesion("formulario.hoja", "survey");
  if (errores.length || !hojas) return <section className="bloque"><h2>Por completar</h2><ul className="errores">{errores.map((x) => <li key={x.texto}>{x.texto}.</li>)}</ul></section>;
  return <div className="hojas"><div className="hojas__cara"><Segmentado rotulo="Contenido del XLSForm" opciones={CARAS} valor={cara} alElegir={verCara} />{cara === "hojas" && <Segmentado rotulo="Hoja" opciones={hojas.map((h) => ({ id: h.nombre, nombre: h.nombre }))} valor={hojas.some((h) => h.nombre === cual) ? cual : hojas[0].nombre} alElegir={verHoja} />}{cara === "hojas" && <p className="apagado">XLSForm es el Excel con que Kobo crea el formulario. Se descarga y se sube en Kobo, sin editarlo.</p>}</div>
    {cara === "cambios" ? <Comparar e={e} hojas={hojas} abrir={abrir} /> : <HojaXls h={hojas.find((h) => h.nombre === cual) ?? hojas[0]} />}</div>;
}

function Armar({ e, orden, errores, sel, acciones: a, archivo, cerrarArchivo, hojas, verCambios }) {
  const mias = e.variables.filter((v) => !deOtraBase(e, v)), ajenas = e.variables.filter((v) => v.base), u = usos(e), preguntas = mias.filter((v) => !(v.clase === "codigo" && esAuto(v))), conSitio = preguntas.filter((v) => u.get(v.id).length || v.seccion), fuera = preguntas.filter((v) => !conSitio.includes(v)), { filas, n } = enOrden(e, conSitio), vacio = !filas.some((f) => f.c || f.s || (f.v && f.v.clase !== "codigo" && f.v.id !== e.fecha)); // la fecha viene puesta en todo estudio nuevo
  const [lote, enLote] = useState(null), [compacta, compactar] = useSesion("formulario.compacta", false), [cerradas, cerrar] = useSesion("formulario.cerradas", []), [texto, buscar] = useSesion("formulario.buscar", ""), larga = e.variables.length > 16, k = larga ? clave(texto) : "", todas = (e.secciones ?? []).every((x) => cerradas.includes(x.id));
  const v = sel?.tipo === "v" && variableDe(e, sel.id), s = sel?.tipo === "s" && e.secciones?.find((x) => x.id === sel.id), c = sel?.tipo === "c" && e.control?.find((x) => x.id === sel.id), panel = useRef(null), lienzo = useRef(null);
  const tabla = (x) => { const y = x?.seccion && e.secciones?.find((z) => z.id === x.seccion); return y && enTabla(e, y) ? y : null; };
  /** Añade lo elegido en la paleta. Sin lugar, después de lo que está abierto. */
  const anadir = (id, donde) => {
    const de = donde ?? (v && !v.base && conSitio.includes(v) ? { tras: v.id } : s ? { seccion: s.id } : c?.de && c.al !== "antes" ? { tras: c.de } : undefined), junto = tabla(variableDe(e, de?.tras ?? de?.antes)) ?? (de?.seccion && e.secciones.find((x) => x.id === de.seccion && enTabla(e, x))), lugar = junto ? { tras: `s:${junto.id}` } : de; // en un cuadro solo van sus filas
    enLote(null); if (k) buscar("");
    if (id === "seccion") return a.nuevaSeccion(donde?.tras);
    const f = id.startsWith("f:") && FRECUENTES.find((x) => x.id === id.slice(2)), clase = f ? f.tipo === "texto" && "texto" : id.startsWith("c:") && id.slice(2);
    if (!clase) return a.nuevaPregunta(f ? f.tipo : id, lugar, f || undefined);
    const ancla = lugar?.tras?.startsWith("s:") ? mias.findLast((x) => x.seccion === junto.id)?.id : lugar?.tras ?? mias.findLast((x) => lugar?.seccion && x.seccion === lugar.seccion)?.id, sitio = clase === "consentimiento" ? undefined : lugar?.antes ? { al: "antes", de: lugar.antes } : ancla ? { al: "tras", de: ancla } : { al: "final" };
    const nuevo = anadirControl(clase, { ...sitio, ...(f && f.datos) }); a.elegir({ tipo: "c", id: nuevo }); a.abrirEn(`titulo:${nuevo}`);
  };
  const esNuevo = (id) => id.startsWith("nuevo:"), { donde, iniciar } = useArrastre((id, d, lado) => (esNuevo(id) || d === "vacio" ? {} : id.startsWith("s:") ? colocarSeccion(e, id.slice(2), d, lado) : colocar(e, id, d, lado)), (id, d, lado) => (!esNuevo(id) ? a.colocar(id, d, lado) : anadir(id.slice(6), d === "vacio" ? undefined : d.startsWith("s:") ? { seccion: d.slice(2) } : { [lado === "antes" ? "antes" : "tras"]: d }))), arrastre = { donde, iniciar };
  const elegir = (x) => { if (x?.tipo === "v" || x?.tipo === "s") { const de = x.tipo === "s" ? x.id : variableDe(e, x.id)?.seccion; if (de && cerradas.includes(de)) cerrar(cerradas.filter((y) => y !== de)); } a.elegir(x); };
  /** Desde el índice o el panel: la abre y la deja a la vista. */
  const irA = (x) => { enLote(null); if (k) buscar(""); elegir(x); setTimeout(() => lienzo.current?.querySelector(".preg--abierta, .seccion--abierta, .cuadro--abierto")?.scrollIntoView?.({ block: "nearest" }), 40); };
  useEffect(() => { panel.current?.scrollTo?.(0, 0); }, [sel?.id]);
  useEffect(() => { if (!sel) return; const f = (x) => { if (x.key === "Escape" && !x.defaultPrevented && !document.querySelector(".globo, dialog[open]")) a.elegir(null); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); });
  const fallas = (que, id) => errores.filter((x) => x[que] === id).map((x) => x.texto), otraIgual = (x) => a.nuevaPregunta(x.clase === "opciones" && x.forma === undefined && x.opciones.some((o) => typeof o.puntos === "number") ? "escala" : x.clase === "entero" && x.fecha ? "fecha" : x.clase, { tras: x.id });
  const tarjeta = (x, suelta) => <Tarjeta key={x.id} e={e} v={x} n={n.get(x.id)} abierta={v === x} compacta={compacta} fallas={v === x ? [] : fallas("variable", x.id)} uso={u.get(x.id)} acciones={a} arrastre={suelta ? undefined : arrastre} elegir={elegir} otraIgual={otraIgual} orden={orden} />;
  const entre = (x) => <Anadir e={e} rotulo={`Añadir después de ${nombreVariable(x)}`} texto="" clase="entre__mas" elegir={(id) => anadir(id, { tras: x.id })} />;
  const fila = (f, k2, l) => (f.c ? <TarjetaControl key={f.c.id} e={e} c={f.c} n={n.get(f.c.id)} abierta={c === f.c} compacta={compacta} elegir={elegir} acciones={a} /> : <Fragment key={f.v.id}>{tarjeta(f.v)}{f.v.clase !== "codigo" && k2 < l.length - 1 && <li className={cx("entre", v === f.v && "entre--visto")}>{entre(f.v)}</li>}</Fragment>);
  const bloque = (f, k2, l) => { if (!f.s) return fila(f, k2, l); const x = f.s, comun = { e, s: x, abierta: s === x, elegir, acciones: a, arrastre, clase: claseArrastre(donde, `s:${x.id}`) };
    return enTabla(e, x) ? <Cuadro key={x.id} {...comun} n={n} fila={v} fallas={fallas} filas={filasDeTabla(e, x)} compacta={compacta}>{f.dentro.filter((y) => !filasDeTabla(e, x).includes(y.v)).map((y) => (y.c ? fila(y) : tarjeta(y.v)))}</Cuadro>
      : <Seccion key={x.id} {...comun} cerrada={cerradas.includes(x.id)} plegar={() => cerrar(cerradas.includes(x.id) ? cerradas.filter((y) => y !== x.id) : [...cerradas, x.id])} cuantas={f.dentro.filter((y) => n.has((y.v ?? y.c).id)).length} fallas={s === x ? [] : fallas("seccion", x.id)}>{f.dentro.length ? <ol>{f.dentro.map(fila)}</ol> : <p className="apagado">Sin preguntas. No entra al formulario.</p>}<Anadir e={e} rotulo={`Añadir en ${nombreSeccion(x)}`} texto="Añadir pregunta" clase="boton boton--plano boton--compacto" elegir={(id) => anadir(id, { seccion: x.id })} /></Seccion>; };
  const dice = (x) => (x.v ? x.v.clase === "calculada" || x.v.resume || sinPreguntar(x.v) ? nombreVariable(x.v) : enCitas(x.v.pregunta, (id) => nombreCitado(e, id)) || "Sin pregunta" : x.c.pregunta || CONTROLES[x.c.clase].nombre);
  const enReglas = new Set(vigentes(e).filter((x) => x.tipo !== "pertenece").flatMap(enRegla)), marcas = (x, y) => [(y.obligatoria || y.obligatorio) && "obligatoria", saltosDe(y).length && "condicion", y.segun && "lista", x.v && enReglas.has(y.id) && "regla", x.v && (y.clase === "calculada" || y.resume) && "calculo", x.v && e.indicadores.some((i) => variablesDe(i).includes(y.id)) && "indicador"].filter(Boolean);
  const delIndice = useArrastre((id, d, lado) => (id.startsWith("s:") ? colocarSeccion(e, id.slice(2), d, lado) : colocar(e, id, d, lado)), (id, d, lado) => a.colocar(id, d, lado), "indice");
  const entrada = (x, dentro) => { const y = x.v ?? x.c, t = x.v ? "v" : "c"; return { clave: y.id, id: x.v && x.v.clase !== "codigo" ? y.id : "", n: n.get(y.id), texto: dice(x), dentro, marcas: marcas(x, y), falla: fallas(x.v ? "variable" : "control", y.id)[0], elegida: sel?.tipo === t && sel.id === y.id, abrir: () => irA({ tipo: t, id: y.id }) }; }, indice = filas.flatMap((f) => (f.s ? [{ clave: `s:${f.s.id}`, id: `s:${f.s.id}`, texto: nombreSeccion(f.s), seccion: true, marcas: saltosDe(f.s).length ? ["condicion"] : [], elegida: s === f.s, falla: fallas("seccion", f.s.id)[0], abrir: () => irA({ tipo: "s", id: f.s.id }) }, ...f.dentro.map((x) => entrada(x, true))] : [entrada(f)]));
  const halladas = k ? mias.filter((x) => v === x || clave(`${x.pregunta} ${x.nombre} ${x.id} ${(x.opciones ?? []).map((o) => o.rotulo).join(" ")}`).includes(k)) : [];
  return <div className="armar">
    <Lateral e={e} elegir={(id) => anadir(id)} iniciar={iniciar} indice={indice} arrastre={delIndice} mover={(id, paso) => (id.startsWith("s:") ? a.moverSeccion(id.slice(2), paso) : a.mover(id, paso))} />
    <section className="planilla" data-ayuda="planilla" aria-label="Formulario" ref={lienzo} onPointerDown={(x) => { if (x.target.matches(".planilla, .planilla__lista, .planilla__cabeza")) a.elegir(null); }}>
      <div className="planilla__cabeza"><input type="text" className="planilla__nombre" aria-label="Nombre del formulario" placeholder="Nombre del formulario" value={e.nombre} onChange={(x) => cambiarEstudio({ nombre: x.target.value }, "", "estudio:nombre")} />
        <div className="planilla__barra">{!vacio && <span className="apagado">{contar(n.size, "pregunta", "preguntas")}</span>}{larga && <label className="buscar"><Search size={16} aria-hidden /><input type="search" aria-label="Buscar en las preguntas" placeholder="Buscar" value={texto} onChange={(x) => buscar(x.target.value)} /></label>}{k && <span className="apagado" role="status">{halladas.length ? contar(halladas.length, "coincide", "coinciden") : "Ninguna coincide"}</span>}
          {larga && !k && !lote && (e.secciones?.length ?? 0) > 1 && <Boton className="boton--compacto" onClick={() => cerrar(todas ? [] : e.secciones.map((x) => x.id))} title={todas ? "Expandir secciones" : "Contraer secciones"}>{todas ? "Expandir" : "Contraer"}</Boton>}
          {mias.length > 3 && !lote && <Boton className="boton--compacto" icono={ListChecks} onClick={() => { a.elegir(null); enLote("todas"); }}>Elegir varias</Boton>}{mias.length > 3 && !lote && <Boton className="boton--compacto" icono={Rows2} aria-pressed={compacta} onClick={() => compactar(!compacta)}>Compacta</Boton>}</div></div>
      {archivo && <PreguntasLeidas key={archivo.archivo} e={e} {...archivo} cerrar={cerrarArchivo} />}
      {lote ? <EnLote e={e} soloSueltas={lote === "sueltas"} cerrar={() => enLote(null)} /> : k ? <ol className="planilla__lista">{halladas.map((x) => tarjeta(x, true))}</ol> : <>
        <ol className={cx("planilla__lista", donde && "lista--arrastre")}>{filas.map(bloque)}{vacio && !archivo && <li className={cx("planilla__vacio", donde?.destino === "vacio" && "fila--dentro")} data-fila="vacio"><b>Escribe la primera pregunta</b><p>Elige un tipo de respuesta. También se puede traer un cuestionario en Word o un XLSForm.</p></li>}</ol>
        <div className="planilla__fin"><Anadir e={e} elegir={(id) => anadir(id, {})} /></div>
        {fuera.length > 0 && <section className="planilla__fuera"><h3>Fuera del formulario</h3><p className="apagado">No las usa ningún indicador ni cruce. Para preguntarlas, ábrelas y marca "Incluir en el formulario".</p><ol className="planilla__lista">{fuera.map((x) => tarjeta(x, true))}</ol></section>}
        {ajenas.length > 0 && <p className="formulario__ajenas"><Link2 size={16} aria-hidden /><span>{(e.bases ?? []).map((b) => `De ${b.nombre}: ${enLista(ajenas.filter((x) => x.base === b.id).map(nombreVariable))}`).join(". ")}. No se preguntan aquí.</span></p>}</>}
    </section>
    <aside ref={panel} data-ayuda="ajustes" className={cx("detalle", sel && "detalle--abierto")} aria-label={v ? "Ajustes de la pregunta" : s ? "Ajustes de la sección" : c ? "Ajustes del dato" : "Ajustes del formulario"}>
      {sel && <button type="button" className="boton boton--icono detalle__cerrar" aria-label="Cerrar los ajustes" title="Cerrar los ajustes" onClick={() => a.elegir(null)}><X size={18} aria-hidden /></button>}
      {v ? <AjustesPregunta key={v.id} e={e} v={v} orden={orden} acciones={a} /> : s ? <AjustesSeccion key={s.id} e={e} s={s} acciones={a} /> : c ? <AjustesControl key={c.id} e={e} c={c} /> : <DelFormulario hojas={hojas} verCambios={verCambios} e={e} orden={orden} errores={errores} elegir={irA} quitar={() => { a.elegir(null); enLote("sueltas"); }} acciones={a} />}
    </aside>
  </div>;
}
