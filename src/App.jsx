import { Archive, Check, ChartNoAxesColumn, CircleAlert, ClipboardList, Database, FileStack, House, ListChecks, MapPinned, PackageCheck, Ruler, Search, TriangleAlert, Undo2, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CASOS, DESTINOS, direccion, leerDireccion } from "./navegacion.js";
import { dejarEnSesion, useSesion } from "./estado/sesion.js";
import { calculo as calcular, cerrarAviso, deshacer, ordenDe, useEstado } from "./estado/tienda.js";
import { conIndicador, faltaEn } from "./dominio/medicion/estandar.js";
import { abiertosDe } from "./dominio/medicion/fijados.js";
import { codigosParecidos } from "./dominio/medicion/parecidos.js";
import { porResolver, revision } from "./dominio/medicion/ordenar.js";
import { Archivo } from "./modulos/archivo.jsx";
import { Buscador, entradasDe } from "./modulos/buscador.jsx";
import { Ficha } from "./modulos/ficha.jsx";
import { Base } from "./modulos/medicion/base.jsx";
import { DesdeArchivo } from "./modulos/medicion/desde-archivo.jsx";
import { Decisiones } from "./modulos/medicion/decisiones.jsx";
import { Entregas } from "./modulos/medicion/entregas.jsx";
import { Estandar } from "./modulos/medicion/estandar.jsx";
import { Fuentes } from "./modulos/medicion/fuentes.jsx";
import { Inicio } from "./modulos/medicion/inicio.jsx";
import { Indicador } from "./modulos/medicion/indicador.jsx";
import { InformesFicha } from "./modulos/informes-ficha.jsx";
import { Regiones } from "./modulos/regiones.jsx";
import { Reporte } from "./modulos/reporte/reporte.jsx";
import { Resguardo } from "./modulos/resguardo.jsx";
import { Resultados } from "./modulos/resultados.jsx";
import { Revision } from "./modulos/revision.jsx";
import { Nombre } from "./ui/nombre.jsx";
import { Boton, Vacio, Encabezado } from "./ui/piezas.jsx";

const ICONOS = { inicio: House, estandar: Ruler, fuentes: FileStack, decisiones: TriangleAlert, base: Database, indicador: ChartNoAxesColumn, entregas: PackageCheck, resultados: ListChecks, revision: TriangleAlert, regiones: MapPinned, informes: PackageCheck, ficha: ClipboardList, archivo: Archive };
const VISTAS = { inicio: Inicio, estandar: Estandar, fuentes: Fuentes, decisiones: Decisiones, base: Base, indicador: Indicador, entregas: Entregas, resultados: Resultados, revision: Revision, regiones: Regiones, informes: InformesFicha, ficha: Ficha, archivo: Archivo, reporte: Reporte };
const ANGOSTO = matchMedia("(max-width: 760px)");
const MAC = /Mac|iPhone|iPad/.test(navigator.platform ?? "");
const SIN_CALCULO = new Set(["inicio", "ficha", "archivo", "estandar"]);

export function App() {
  const { trabajo, guardado, aviso } = useEstado();
  const [lugar, poner] = useState(() => leerDireccion(location.hash));
  useEffect(() => { const f = () => poner(leerDireccion(location.hash)); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const ir = (vista, elemento = "") => { poner({ vista, elemento }); if (location.hash !== direccion(vista, elemento)) location.hash = direccion(vista, elemento); };
  const actual = lugar.vista === "reporte" ? "resultados" : lugar.vista;
  const destino = DESTINOS.find((d) => d.id === actual), { caso } = destino;
  const medicion = caso === "medicion";
  const calculo = useMemo(() => (medicion ? null : calcular(trabajo)), [trabajo, medicion]);
  const { orden, errores, todos } = medicion ? ordenDe(trabajo.estudio) : { orden: null, errores: calculo.errores };
  const [cual, elegirIndicador] = useSesion("indicador", "", true); // el mismo indicador en Resultados e Informes
  const estudio = useMemo(() => { const e = trabajo.estudio, listo = (i) => !faltaEn(e, i); return conIndicador(e, (e.indicadores.find((i) => i.id === cual && listo(i)) ?? e.indicadores.find(listo))?.id); }, [trabajo.estudio, cual]);
  const rev = useMemo(() => (orden ? abiertosDe(trabajo.estudio, revision(trabajo.estudio, orden)) : null), [orden, trabajo.estudio.fijados]);
  const parecidos = useMemo(() => (medicion ? codigosParecidos(trabajo.estudio, orden).length : 0), [orden, trabajo.estudio.distintos]);
  const pendientes = medicion ? (rev ? porResolver(rev) + parecidos : 0) : calculo.abiertos.length;
  const [buscando, abrirBuscador] = useState(false), [vez, otraVez] = useState(0);
  const entradas = useMemo(() => (buscando ? entradasDe({ caso, estudio, orden, calculo }) : []), [buscando, caso, estudio, orden, calculo]);
  const hallado = (x) => { abrirBuscador(false); if (x.indicador) elegirIndicador(x.indicador); if (x.elegido) dejarEnSesion("estandar.elegido", x.elegido); ir(...x.ir); otraVez((n) => n + 1); };
  useEffect(() => {
    const f = (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); if (!document.querySelector("dialog[open]")) abrirBuscador(true); } };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  }, []);
  // El aviso con "Deshacer" se queda mientras sea el último cambio
  useEffect(() => { if (!aviso || aviso.deshacer) return; const t = setTimeout(cerrarAviso, 6000); return () => clearTimeout(t); }, [aviso]);
  useEffect(() => {
    const f = (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !e.target.closest?.("input, textarea, select, dialog")) { e.preventDefault(); deshacer(); } };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  }, []);
  // Cada pantalla recuerda hasta dónde se había bajado. En el teléfono, un detalle ocupa la pantalla: empieza arriba y al cerrarlo se vuelve a la lista
  const alturas = useRef({}), tapado = Boolean(lugar.elemento) && !SIN_CALCULO.has(lugar.vista) && ANGOSTO.matches;
  useLayoutEffect(() => {
    const m = document.querySelector("main"); m?.scrollTo?.(0, tapado ? 0 : alturas.current[lugar.vista] ?? 0); if (tapado) return;
    const f = () => { alturas.current[lugar.vista] = m.scrollTop; }; m?.addEventListener("scroll", f, { passive: true }); return () => m?.removeEventListener("scroll", f);
  }, [lugar.vista, tapado && lugar.elemento]);
  const Vista = VISTAS[lugar.vista];
  const conErrores = errores.length > 0 && !SIN_CALCULO.has(lugar.vista), corregir = medicion ? "estandar" : "ficha";
  const ejemplo = medicion ? trabajo.estudio.ejemplo : trabajo.archivo?.ejemplo;

  return (
    <div className="app">
      <header className="cabecera">
        <a className="marca" href={direccion(CASOS[0].inicio)} aria-label="Compás" onClick={(e) => { e.preventDefault(); ir(CASOS.find((c) => c.id === caso).inicio); }}><Nombre /></a>
        <label className="caso"><span className="oculto">Caso</span><select value={caso} onChange={(e) => ir(CASOS.find((c) => c.id === e.target.value).inicio)}>{CASOS.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
        <nav aria-label="Principal">{DESTINOS.filter((d) => d.caso === caso).map((d) => { const I = ICONOS[d.id]; const n = d.id === "revision" || d.id === "decisiones" ? pendientes : 0; return (
          <a key={d.id} href={direccion(d.id)} aria-current={actual === d.id ? "page" : undefined} onClick={(e) => { e.preventDefault(); ir(d.id); }}><I size={18} aria-hidden /><span>{d.nombre}</span>{n > 0 && <b className="contador" aria-label={`${n} pendientes`}>{n}</b>}</a>); })}</nav>
        <button type="button" className="abre-buscador" aria-label="Buscar" title={`Buscar (${MAC ? "⌘" : "Ctrl"} K)`} onClick={() => abrirBuscador(true)}><Search size={18} aria-hidden /><kbd>{MAC ? "⌘" : "Ctrl"} K</kbd></button>
        <p className="guardado" role="status">{guardado === "si" ? <><Check size={16} aria-hidden /><span>Guardado</span></> : <span className="guardado--no"><CircleAlert size={14} aria-hidden />Sin guardar: descarga una copia</span>}</p>
      </header>
      {ejemplo && lugar.vista !== "reporte" && <p className="ejemplo"><span>Datos de ejemplo<span className="solo-ancho">, todos inventados</span></span>{lugar.vista !== "archivo" && lugar.vista !== "inicio" && <Boton tipo="enlace" onClick={() => ir(medicion ? "inicio" : "archivo")}>{medicion ? "Crear o abrir un estudio" : "Cargar un archivo"}</Boton>}</p>}
      <main>
        <Resguardo clave={`${lugar.vista}-${lugar.elemento}`} datos={trabajo} key={medicion ? "medicion" : "ficha"}>{conErrores && lugar.vista === "fuentes" && !trabajo.estudio.fuentes.length ? <DesdeArchivo e={trabajo.estudio} ir={ir} />
          : conErrores ? <div className="vista"><Encabezado titulo={destino.nombre} /><Vacio titulo={medicion ? `El estándar está incompleto. ${errores[0].texto}.` : `La ficha tiene errores y no se puede calcular. ${errores[0].texto}.`}><Boton onClick={() => ir(corregir)}>{medicion ? "Completar el estándar" : "Corregir la ficha"}</Boton></Vacio></div>
          : medicion ? <Vista key={vez} estudio={estudio} orden={orden} errores={todos} rev={rev} elegirIndicador={elegirIndicador} elemento={lugar.elemento} ir={ir} /> : <Vista calculo={calculo} elemento={lugar.elemento} ir={ir} />}</Resguardo>
      </main>
      {buscando && <Buscador entradas={entradas} alElegir={hallado} alCerrar={() => abrirBuscador(false)} />}
      {aviso && <div className="emergente" role="status" key={aviso.id}><p>{aviso.texto}</p>{aviso.deshacer && <button type="button" className="boton boton--emergente" onClick={deshacer}><Undo2 size={16} aria-hidden />Deshacer</button>}<button type="button" className="boton boton--emergente boton--icono" aria-label="Cerrar el aviso" onClick={cerrarAviso}><X size={16} aria-hidden /></button></div>}
    </div>
  );
}
