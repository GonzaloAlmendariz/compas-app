import { Download } from "lucide-react";
import { useState } from "react";
import { avisar, cambiar, leerEstado, useEstado } from "../estado/tienda.js";
import { descargar } from "../datos/descargas.js";
import { escribirConsolidado } from "../datos/consolidado-docx.js";
import { escribirPresentacionConsolidada } from "../datos/consolidado-pptx.js";
import { hojasDeResultados } from "../datos/resultados-xlsx.js";
import { escribirXlsx } from "../datos/xlsx.js";
import { consolidado, personalesEnFicha, TEXTOS_FICHA } from "../dominio/consolidado.js";
import { enLista } from "../dominio/medicion/estandar.js";
import { resultadosPosibles } from "../dominio/resumen.js";
import { contar, hoyIso } from "../textos/formatos.js";
import { Boton, Campo, Dialogo } from "../ui/piezas.jsx";
import { Aspecto } from "./medicion/aspecto.jsx";
import { documento } from "./reporte/documento.js";

export async function bajar(nombre, datos, tipo) {
  const r = await descargar(nombre, datos, tipo);
  if (r === "no") avisar("Esta vista no permite descargar archivos. Abre la app en una computadora o desde su archivo app.html.");
  else if (r === "listo") avisar(`Descarga enviada: ${nombre}`);
  return r;
}
export const bajarReportes = (lista, nombre) => bajar(nombre, documento(lista, leerEstado().trabajo.ficha, hoyIso()), "text/html");

const OOXML = "application/vnd.openxmlformats-officedocument.";
/** Los filtros puestos, en palabras. El texto buscado no se copia: puede ser un nombre. */
export const filtrosEnTexto = ({ region, tipo, resultado, texto } = {}, ficha) => [region && `Región: ${region}`, tipo && `Tipo: ${tipo}`, resultado && `Resultado: ${resultadosPosibles(ficha).find((r) => r.id === resultado)?.nombre ?? resultado}`, texto && "Búsqueda por nombre o código"].filter(Boolean).join(". ");
const bajarConsolidado = (lista, laminas) => { const { trabajo, filtros } = leerEstado(), hoy = hoyIso(); const m = consolidado(trabajo.ficha, lista, { filtros: filtrosEnTexto(filtros, trabajo.ficha), ejemplo: trabajo.archivo?.ejemplo, hoy, ...trabajo.informeFicha }); return laminas ? bajar(`presentacion-consolidada-${hoy}.pptx`, escribirPresentacionConsolidada(m, hoy), `${OOXML}presentationml.presentation`) : bajar(`informe-consolidado-${hoy}.docx`, escribirConsolidado(m, hoy), `${OOXML}wordprocessingml.document`); };

const enInforme = (campo, x) => cambiar((t) => ({ informeFicha: { ...t.informeFicha, [campo]: { ...t.informeFicha?.[campo], ...x } } }));
/** Lo que el equipo añade al informe consolidado y a su presentación. */
function TextosDelConsolidado({ lista }) {
  const { textos = {}, aspecto = {} } = useEstado().trabajo.informeFicha ?? {}, personales = personalesEnFicha(textos, lista);
  return (
    <details className="grupo"><summary>Textos, color y logo del informe</summary>
      <p>El resumen va solo en Word. En Word, un texto vacío queda señalado como pendiente. La presentación lo omite.</p>
      {TEXTOS_FICHA.map((t) => <Campo key={t.id} rotulo={t.nombre} nota={personales[t.id] ? `Posible dato personal: ${enLista(personales[t.id])}.` : undefined}><textarea rows={3} value={textos[t.id] ?? ""} onChange={(x) => enInforme("textos", { [t.id]: x.target.value })} /></Campo>)}
      <Aspecto aspecto={aspecto} conLogo Titulo="h3" className="informes" alCambiar={(x) => enInforme("aspecto", x)} />
    </details>
  );
}

export function MenuDescargas({ lista, hayFiltros }) {
  const [abierto, abrir] = useState(false);
  const motivo = lista.length ? "" : "No hay evaluaciones en la lista";
  const cuantas = contar(lista.length, "evaluación", "evaluaciones");
  return (
    <>
      <Boton icono={Download} onClick={() => abrir(true)}>Descargar resultados</Boton>
      {abierto && (
        <Dialogo titulo="Descargar resultados" alCerrar={() => abrir(false)} acciones={<Boton onClick={() => abrir(false)}>Cerrar</Boton>}>
          <p>{hayFiltros ? `Se incluyen las ${cuantas} que quedan con los filtros puestos.` : `Se incluyen todas: ${cuantas}.`}</p>
          <div className="opciones-descarga">
            <div><h3>Tabla en Excel</h3><p>Una hoja con los resultados, otra con el cálculo por criterio y otra con los datos por revisar.</p>
              <Boton motivo={motivo} onClick={() => bajar(`resultados-${hoyIso()}.xlsx`, escribirXlsx(hojasDeResultados(lista, leerEstado().trabajo.ficha)))}>Descargar tabla</Boton></div>
            <div><h3>Informe consolidado en Word</h3><p>Resultados por tipo y región, criterios incumplidos y con menor puntaje, y un anexo por código, sin nombres. Los gráficos se editan en Word.</p>
              <Boton motivo={motivo} onClick={() => bajarConsolidado(lista)}>Descargar informe</Boton></div>
            <div><h3>Presentación en PowerPoint</h3><p>Los mismos resultados de conjunto en láminas, sin códigos ni nombres. Los gráficos se editan en PowerPoint.</p>
              <Boton motivo={motivo} onClick={() => bajarConsolidado(lista, true)}>Descargar presentación</Boton></div>
            <TextosDelConsolidado lista={lista} />
            <div><h3>Reportes para imprimir</h3><p>Un solo archivo con todos los reportes. Cada uno empieza en una hoja nueva. Se abre en el navegador y desde ahí se imprime o se guarda como PDF.</p>
              <Boton motivo={motivo} onClick={() => bajarReportes(lista, `reportes-${hoyIso()}.html`)}>Descargar reportes</Boton></div>
          </div>
        </Dialogo>
      )}
    </>
  );
}
