import { Archive, CircleAlert, ClipboardList, ListChecks, MapPinned, TriangleAlert, Undo2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DESTINOS, direccion, leerDireccion } from "./navegacion.js";
import { calculo as calcular, cerrarAviso, deshacer, useEstado } from "./estado/tienda.js";
import { Archivo } from "./modulos/archivo.jsx";
import { Ficha } from "./modulos/ficha.jsx";
import { Regiones } from "./modulos/regiones.jsx";
import { Reporte } from "./modulos/reporte/reporte.jsx";
import { Resultados } from "./modulos/resultados.jsx";
import { Revision } from "./modulos/revision.jsx";
import { Boton, Vacio, Encabezado } from "./ui/piezas.jsx";

const ICONOS = { resultados: ListChecks, revision: TriangleAlert, regiones: MapPinned, ficha: ClipboardList, archivo: Archive };
const VISTAS = { resultados: Resultados, revision: Revision, regiones: Regiones, ficha: Ficha, archivo: Archivo, reporte: Reporte };

export function App() {
  const { trabajo, guardado, aviso } = useEstado();
  const [lugar, poner] = useState(() => leerDireccion(location.hash));
  useEffect(() => { const f = () => poner(leerDireccion(location.hash)); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const ir = (vista, elemento = "") => { poner({ vista, elemento }); if (location.hash !== direccion(vista, elemento)) location.hash = direccion(vista, elemento); };
  const calculo = useMemo(() => calcular(trabajo), [trabajo]);
  useEffect(() => { if (!aviso) return; const t = setTimeout(cerrarAviso, 12000); return () => clearTimeout(t); }, [aviso]);
  const Vista = VISTAS[lugar.vista];
  const actual = lugar.vista === "reporte" ? "resultados" : lugar.vista;
  const sinFicha = calculo.errores.length > 0 && !["ficha", "archivo"].includes(lugar.vista);

  return (
    <div className="app">
      <header className="cabecera">
        <a className="marca" href="#resultados" onClick={(e) => { e.preventDefault(); ir("resultados"); }}><svg viewBox="0 0 28 28" width="28" height="28" aria-hidden><rect width="28" height="28" rx="7" fill="var(--marca)" /><path d="M6 11h9M6 17h13" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><path d="M21.5 7v14" stroke="#8fc0cf" strokeWidth="2" strokeLinecap="round" /></svg>Cotejo</a>
        <nav aria-label="Principal">{DESTINOS.map((d) => { const I = ICONOS[d.id]; const n = d.id === "revision" ? calculo.abiertos.length : 0; return (
          <a key={d.id} href={direccion(d.id)} aria-current={actual === d.id ? "page" : undefined} onClick={(e) => { e.preventDefault(); ir(d.id); }}><I size={18} aria-hidden /><span>{d.nombre}</span>{n > 0 && <b className="contador" aria-label={`${n} pendientes`}>{n}</b>}</a>); })}</nav>
        <p className="guardado" role="status">{guardado === "si" ? "Guardado en este navegador" : <span className="guardado--no"><CircleAlert size={14} aria-hidden />Sin guardar: descarga una copia</span>}</p>
      </header>
      {trabajo.archivo?.ejemplo && lugar.vista !== "reporte" && <p className="ejemplo">Datos de ejemplo: personas, regiones y criterios inventados.{lugar.vista !== "archivo" && <Boton tipo="enlace" onClick={() => ir("archivo")}>Cargar un archivo</Boton>}</p>}
      <main>
        {sinFicha ? <div className="vista"><Encabezado titulo={DESTINOS.find((d) => d.id === actual).nombre} /><Vacio titulo={`La ficha tiene errores y no se puede calcular. ${calculo.errores[0].texto}.`}><Boton onClick={() => ir("ficha")}>Corregir la ficha</Boton></Vacio></div>
          : <Vista calculo={calculo} elemento={lugar.elemento} ir={ir} />}
      </main>
      {aviso && <div className="emergente" role="status" key={aviso.id}><p>{aviso.texto}</p>{aviso.deshacer && <button type="button" className="boton boton--emergente" onClick={deshacer}><Undo2 size={16} aria-hidden />Deshacer</button>}<button type="button" className="boton boton--emergente boton--icono" aria-label="Cerrar el aviso" onClick={cerrarAviso}><X size={16} aria-hidden /></button></div>}
    </div>
  );
}
