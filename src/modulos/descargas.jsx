import { Download } from "lucide-react";
import { useState } from "react";
import { avisar, leerEstado } from "../estado/tienda.js";
import { descargar } from "../datos/descargas.js";
import { escribirConsolidado } from "../datos/consolidado-docx.js";
import { escribirPresentacionConsolidada } from "../datos/consolidado-pptx.js";
import { hojasDeResultados } from "../datos/resultados-xlsx.js";
import { escribirXlsx } from "../datos/xlsx.js";
import { consolidado } from "../dominio/consolidado.js";
import { resultadosPosibles } from "../dominio/resumen.js";
import { contar, hoyIso } from "../textos/formatos.js";
import { Boton, Dialogo } from "../ui/piezas.jsx";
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
const bajarConsolidado = (lista, laminas) => { const { trabajo, filtros } = leerEstado(), hoy = hoyIso(); const m = consolidado(trabajo.ficha, lista, { filtros: filtrosEnTexto(filtros, trabajo.ficha), ejemplo: trabajo.archivo?.ejemplo, hoy }); return laminas ? bajar(`presentacion-consolidada-${hoy}.pptx`, escribirPresentacionConsolidada(m, hoy), `${OOXML}presentationml.presentation`) : bajar(`informe-consolidado-${hoy}.docx`, escribirConsolidado(m, hoy), `${OOXML}wordprocessingml.document`); };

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
            <div><h3>Reportes para imprimir</h3><p>Un solo archivo con todos los reportes. Cada uno empieza en una hoja nueva. Se abre en el navegador y desde ahí se imprime o se guarda como PDF.</p>
              <Boton motivo={motivo} onClick={() => bajarReportes(lista, `reportes-${hoyIso()}.html`)}>Descargar reportes</Boton></div>
          </div>
        </Dialogo>
      )}
    </>
  );
}
