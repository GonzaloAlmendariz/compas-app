import { Download } from "lucide-react";
import { useState } from "react";
import { avisar, leerEstado } from "../estado/tienda.js";
import { descargar } from "../datos/descargas.js";
import { hojasDeResultados } from "../datos/resultados-xlsx.js";
import { escribirSav } from "../datos/sav.js";
import { baseDeFicha } from "../dominio/base-ficha.js";
import { escribirXlsx } from "../datos/xlsx.js";
import { contar, hoyIso } from "../textos/formatos.js";
import { Boton, Dialogo } from "../ui/piezas.jsx";
import { documento } from "./reporte/documento.js";

export async function bajar(nombre, datos, tipo) {
  const r = await descargar(nombre, datos, tipo);
  if (r === "no") avisar("Esta vista no permite descargar archivos. Abre la app en una computadora o desde su archivo app.html.");
  else if (r === "listo") avisar(`Descarga enviada: ${nombre}`);
  return r;
}
export const bajarReportes = (lista, nombre) => { const { ficha, informeFicha } = leerEstado().trabajo; return bajar(nombre, documento(lista, ficha, hoyIso(), informeFicha?.aspecto), "text/html"); };

export function MenuDescargas({ lista, hayFiltros, periodo, ir }) {
  const [abierto, abrir] = useState(false);
  const motivo = lista.length ? "" : "No hay evaluaciones en la lista";
  const cuantas = contar(lista.length, "evaluación", "evaluaciones");
  return (
    <>
      <Boton icono={Download} onClick={() => abrir(true)}>Descargar resultados</Boton>
      {abierto && (
        <Dialogo titulo="Descargar resultados" alCerrar={() => abrir(false)} acciones={<Boton onClick={() => abrir(false)}>Cerrar</Boton>}>
          <p>{periodo && `Periodo: ${periodo}. `}{hayFiltros ? `Se incluyen las ${cuantas} que quedan con los filtros puestos.` : `Se incluyen todas: ${cuantas}.`}</p>
          <div className="opciones-descarga">
            <div><h3>Tabla en Excel</h3><p>Una hoja con los resultados, otra con el cálculo por criterio y otra con los datos por revisar.</p>
              <Boton motivo={motivo} onClick={() => bajar(`resultados-${hoyIso()}.xlsx`, escribirXlsx(hojasDeResultados(lista, leerEstado().trabajo.ficha, leerEstado().trabajo.periodos)))}>Descargar tabla</Boton></div>
            <div><h3>Base para SPSS</h3><p>Una fila por evaluación, con la respuesta y los puntos de cada criterio como números con etiqueta. Lleva el código y no el nombre. También se abre en Stata y R.</p>
              <Boton motivo={motivo} onClick={() => bajar(`base-${hoyIso()}.sav`, escribirSav(baseDeFicha(lista, leerEstado().trabajo.ficha, leerEstado().trabajo.periodos), { titulo: leerEstado().trabajo.ficha.nombre }), "application/x-spss-sav")}>Descargar base</Boton></div>
            <div><h3>Informe y presentación</h3><p>Resultados de conjunto en Word, PDF o PowerPoint, con vista previa y los textos del equipo.</p>
              <Boton motivo={motivo} onClick={() => ir("informes")}>Abrir Informes</Boton></div>
            <div><h3>Reportes para imprimir</h3><p>Un solo archivo con todos los reportes. Cada uno empieza en una hoja nueva. Se abre en el navegador y desde ahí se imprime o se guarda como PDF.</p>
              <Boton motivo={motivo} onClick={() => bajarReportes(lista, `reportes-${hoyIso()}.html`)}>Descargar reportes</Boton></div>
          </div>
        </Dialogo>
      )}
    </>
  );
}
