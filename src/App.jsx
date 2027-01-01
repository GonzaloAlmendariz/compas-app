import { Archive, ArrowLeft, Check, ChartNoAxesColumn, ChevronsUpDown, CircleAlert, ClipboardList, Database, FileStack, Gauge, House, Keyboard, ListChecks, MapPinned, PackageCheck, QrCode, Search, Target, TextCursorInput, TriangleAlert, Undo2, Users, Waypoints, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CASOS, DESTINOS, destinoDe, direccion, leerDireccion, menuDe } from "./navegacion.js";
import { dejarEnSesion, useSesion } from "./estado/sesion.js";
import { PRIMERA_VEZ, calculo as calcular, cerrarAviso, deshacer, ordenDe, useEstado } from "./estado/tienda.js";
import { conIndicador, esAuto, faltaEn, identificacion } from "./dominio/medicion/estandar.js";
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
import { Bases } from "./modulos/medicion/bases.jsx";
import { Publicacion } from "./modulos/medicion/publicacion.jsx";
import { Fuentes } from "./modulos/medicion/fuentes.jsx";
import { Estudios } from "./modulos/medicion/estudios.jsx";
import { Inicio } from "./modulos/medicion/inicio.jsx";
import { Indicador } from "./modulos/medicion/indicador.jsx";
import { InformesFicha } from "./modulos/informes-ficha.jsx";
import { Tablero } from "./modulos/medicion/tablero.jsx";
import { Regiones } from "./modulos/regiones.jsx";
import { Reporte } from "./modulos/reporte/reporte.jsx";
import { Resguardo } from "./modulos/resguardo.jsx";
import { Resultados } from "./modulos/resultados.jsx";
import { Revision } from "./modulos/revision.jsx";
import { ListaDeAtajos, MAC, TECLA_ATAJOS, TECLA_IR, useTeclado } from "./ui/atajos.jsx";
import { Contextual } from "./ui/contextual.jsx";
import { Soltados } from "./ui/soltados.jsx";
import { Inferior, Lateral, useAngosto } from "./ui/menu.jsx";
import { contar, fecha } from "./textos/formatos.js";
import { Nombre } from "./ui/nombre.jsx";
import { Boton, Vacio, Encabezado } from "./ui/piezas.jsx";

const ICONOS = { inicio: House, tablero: Gauge, estandar: Target, formulario: TextCursorInput, padron: Users, publicacion: QrCode, fuentes: FileStack, bases: Waypoints, decisiones: TriangleAlert, base: Database, indicador: ChartNoAxesColumn, entregas: PackageCheck, resultados: ListChecks, revision: TriangleAlert, regiones: MapPinned, informes: PackageCheck, ficha: ClipboardList, archivo: Archive };
const VISTAS = { inicio: Inicio, estudios: Estudios, tablero: Tablero, estandar: Estandar, publicacion: Publicacion, fuentes: Fuentes, bases: Bases, decisiones: Decisiones, base: Base, indicador: Indicador, entregas: Entregas, resultados: Resultados, revision: Revision, regiones: Regiones, informes: InformesFicha, ficha: Ficha, archivo: Archivo, reporte: Reporte };
const SIN_CALCULO = new Set(["inicio", "estudios", "ficha", "archivo", "estandar", "publicacion"]);

export function App() {
  const { trabajo, guardado, aviso } = useEstado();
  const [lugar, poner] = useState(() => { if (PRIMERA_VEZ && !location.hash) history.replaceState(null, "", direccion("estudios")); return leerDireccion(location.hash); });
  useEffect(() => { const f = () => poner(leerDireccion(location.hash)); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const ir = (vista, elemento = "") => { poner({ vista, elemento }); if (location.hash !== direccion(vista, elemento)) location.hash = direccion(vista, elemento); };
  const actual = lugar.vista === "reporte" ? "resultados" : lugar.vista;
  const destino = DESTINOS.find((d) => d.id === actual), { caso } = destino;
  const medicion = caso === "medicion";
  const calculo = useMemo(() => (medicion ? null : calcular(trabajo)), [trabajo, medicion]);
  const { orden, errores, todos } = medicion ? ordenDe(trabajo.estudio) : { orden: null, errores: calculo.errores };
  const [cual, elegirIndicador] = useSesion("indicador", ""); // el mismo indicador en Resultados e Informes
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
  const angosto = useAngosto();
  // El aviso con "Deshacer" se queda mientras sea el último cambio
  const [pasado, pasar] = useState(null); // en computadora, a los diez segundos deja de tapar el contenido y queda en el pie
  useEffect(() => { if (!aviso) return; const t = aviso.deshacer ? !angosto && setTimeout(() => pasar(aviso.id), 10000) : setTimeout(cerrarAviso, 6000); return () => clearTimeout(t); }, [aviso, angosto]);
  useEffect(() => {
    const f = (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !e.target.closest?.("input, textarea, select, dialog")) { e.preventDefault(); deshacer(); } };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  }, []);
  // Cada pantalla recuerda hasta dónde se había bajado. En el teléfono, un detalle ocupa la pantalla: empieza arriba y al cerrarlo se vuelve a la lista
  const alturas = useRef({}), tapado = Boolean(lugar.elemento) && !SIN_CALCULO.has(lugar.vista) && angosto;
  useLayoutEffect(() => {
    const m = document.querySelector("main"); m?.scrollTo?.(0, tapado ? 0 : alturas.current[lugar.vista] ?? 0); if (tapado) return;
    const f = () => { alturas.current[lugar.vista] = m.scrollTop; }; m?.addEventListener("scroll", f, { passive: true }); return () => m?.removeEventListener("scroll", f);
  }, [lugar.vista, tapado && lugar.elemento]);
  const Vista = VISTAS[lugar.vista], portada = lugar.vista === "estudios", [primera, dejarPrimera] = useState(PRIMERA_VEZ);
  useEffect(() => { if (portada) cerrarAviso(); else dejarPrimera(false); }, [portada, lugar.elemento]); // un aviso del estudio anterior taparía los botones de la portada
  const conErrores = errores.length > 0 && !SIN_CALCULO.has(lugar.vista), corregir = medicion ? "estandar" : "ficha";
  const ejemplo = medicion ? trabajo.estudio.ejemplo : trabajo.archivo?.ejemplo;
  const otro = CASOS.find((c) => c.id !== caso), menu = { grupos: menuDe(caso, { sinPadron: medicion && esAuto(identificacion(trabajo.estudio)) && !trabajo.estudio.padron.length }), iconos: ICONOS, actual: destinoDe(lugar), pendientes, ir, tecla: TECLA_IR, otro: { nombre: otro.nombre, ir: () => ir(otro.inicio) } };

  const [atajos, verAtajos] = useState(false), destinos = menu.grupos.flatMap((g) => g.destinos);
  useTeclado({ destinos, ir, verAtajos: () => verAtajos(true) });
  useEffect(() => { const f = (x) => (x.detail === "atajos" ? verAtajos : abrirBuscador)(true); addEventListener("compas:abrir", f); return () => removeEventListener("compas:abrir", f); }, []); // lo pide el menú del programa, también donde no hay un botón
  const ventanas = <>{atajos && <ListaDeAtajos destinos={destinos} conPreguntas={medicion} cerrar={() => verAtajos(false)} />}{buscando && <Buscador entradas={entradas} alElegir={hallado} alCerrar={() => abrirBuscador(false)} />}</>;
  const suman = orden?.registros.filter((r) => !r.apartado).length ?? 0; // los repetidos que no suman no se cuentan, igual que en Inicio
  const estado = <p className="guardado" role="status">{guardado === "si" ? <><Check size={16} aria-hidden /><span>Guardado</span></> : <span className="guardado--no"><CircleAlert size={14} aria-hidden />Sin guardar: descarga una copia</span>}</p>;

  if (portada) return (
    <div className="app app--portada">
      <header className="cabecera"><a className="marca" href={direccion("estudios")} aria-label="Compás" onClick={(e) => { e.preventDefault(); ir("estudios"); }}><Nombre /></a>
        {!primera && <Boton tipo="plano" icono={ArrowLeft} className="volver" onClick={() => ir("inicio")}>Volver a {trabajo.estudio.nombre || "el estudio"}</Boton>}</header>
      <main><Resguardo clave={`estudios-${lugar.elemento}`} datos={trabajo}><Estudios estudio={trabajo.estudio} elemento={lugar.elemento} primera={primera} ir={ir} /></Resguardo></main>
      <Soltados texto="Suelta el archivo para abrirlo o crear un estudio" ir={() => {}} />
      {aviso && <Aviso key={aviso.id} aviso={aviso} />}
      {ventanas}
    </div>
  );
  return (
    <div className="app">
      {!angosto && <Lateral {...menu} inicio={CASOS.find((c) => c.id === caso).inicio} />}
      <header className="cabecera">
        {angosto && <a className="marca" href={direccion(CASOS[0].inicio)} aria-label="Compás" onClick={(e) => { e.preventDefault(); ir(CASOS.find((c) => c.id === caso).inicio); }}><Nombre /></a>}
        <div className="cabecera__estudio">{medicion ? <button type="button" className="cambia-estudio" title={`${trabajo.estudio.nombre}. Cambiar de estudio`} aria-label={`Cambiar de estudio. Abierto: ${trabajo.estudio.nombre}`} onClick={() => ir("estudios")}><b title={trabajo.estudio.nombre}>{trabajo.estudio.nombre || "Sin nombre"}</b><ChevronsUpDown size={16} aria-hidden /></button> : <b>Evaluación con ficha</b>}{ejemplo && <span className="ejemplo">Datos de ejemplo</span>}</div>
        {ejemplo && !angosto && lugar.vista !== "archivo" && lugar.vista !== "reporte" && <Boton tipo="enlace" onClick={() => ir(medicion ? "estudios" : "archivo")}>{medicion ? "Crear mi estudio" : "Cargar un archivo"}</Boton>}
        {angosto && estado}
        <button type="button" className="abre-buscador" aria-label="Buscar" title={`Buscar (${MAC ? "⌘" : "Ctrl"} K)`} onClick={() => abrirBuscador(true)}><Search size={18} aria-hidden /><span className="solo-ancho">Buscar</span><kbd>{MAC ? "⌘" : "Ctrl"} K</kbd></button>
      </header>
      <main>
        <Resguardo clave={`${lugar.vista}-${lugar.elemento}`} datos={trabajo} key={medicion ? "medicion" : "ficha"}>{conErrores && lugar.vista === "fuentes" && !trabajo.estudio.fuentes.length ? <DesdeArchivo e={trabajo.estudio} ir={ir} />
          : conErrores && medicion && trabajo.estudio.indicadores.every((i) => faltaEn(trabajo.estudio, i)) ? <div className="vista"><Encabezado titulo={destino.nombre} /><Vacio titulo={`${destino.nombre}: se llena cuando hay un indicador definido y registros cargados.`}><Boton tipo="principal" onClick={() => ir("estandar")}>Definir un indicador</Boton></Vacio></div>
          : conErrores ? <div className="vista"><Encabezado titulo={destino.nombre} /><Vacio titulo={medicion ? `El estándar está incompleto. ${errores[0].texto}.` : `La ficha tiene errores y no se puede calcular. ${errores[0].texto}.`}><Boton onClick={() => ir(corregir)}>{medicion ? "Completar el estándar" : "Corregir la ficha"}</Boton></Vacio></div>
          : medicion ? <Vista key={vez} estudio={estudio} orden={orden} errores={todos} rev={rev} elegirIndicador={elegirIndicador} elemento={lugar.elemento} ir={ir} /> : <Vista calculo={calculo} elemento={lugar.elemento} ir={ir} />}</Resguardo>
      </main>
      {!angosto && <footer className="pie">{estado}{suman > 0 && <span>{contar(suman, "registro", "registros")}</span>}{medicion && trabajo.estudio.fuentes.length > 0 && <span>Última actualización: {fecha(trabajo.estudio.fuentes.map((f) => f.cargada).sort().at(-1))}</span>}
        {aviso?.deshacer && (aviso.alPie || pasado === aviso.id) && <span className="pie__cambio" role="status">{aviso.texto}<button type="button" onClick={deshacer}><Undo2 size={14} aria-hidden />Deshacer</button></span>}
        <button type="button" className="pie__atajos" onClick={() => verAtajos(true)}><Keyboard size={14} aria-hidden />Atajos<kbd>{TECLA_ATAJOS}</kbd></button></footer>}
      <Contextual />
      <Soltados enFicha={!medicion} texto={medicion ? "Suelta el archivo para abrirlo o cargarlo" : "Suelta los registros de Kobo para cargarlos"} ir={(que) => ir(que === "estudio" ? "inicio" : medicion ? "fuentes" : "archivo")} />
      {angosto && <Inferior {...menu} />}
      {ventanas}
      {aviso && (angosto || !(aviso.alPie || pasado === aviso.id)) && <Aviso key={aviso.id} aviso={aviso} />}
    </div>
  );
}

const Aviso = ({ aviso }) => <div className="emergente" role="status"><p>{aviso.texto}</p>{aviso.deshacer && <button type="button" className="boton boton--emergente" onClick={deshacer}><Undo2 size={16} aria-hidden />Deshacer</button>}<button type="button" className="boton boton--emergente boton--icono" aria-label="Cerrar el aviso" onClick={cerrarAviso}><X size={16} aria-hidden /></button></div>;
