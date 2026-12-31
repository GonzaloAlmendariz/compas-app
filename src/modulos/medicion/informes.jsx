import { Download } from "lucide-react";
import { useMemo, useState } from "react";
import { escribirInforme } from "../../datos/docx.js";
import { escribirPresentacion } from "../../datos/pptx.js";
import { cambiosDesdeInforme, faltanTextos, informe, registrarInforme, TEXTOS, USA } from "../../dominio/medicion/informe.js";
import { enLista } from "../../dominio/medicion/estandar.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Resultado, Vacio } from "../../ui/piezas.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";
import { bajar } from "../descargas.jsx";
import { Laminas, PaginaDelIndicador } from "./vista-informe.jsx";

const ARCHIVOS = {
  word: { nombre: "Word", titulo: "Informe en Word", boton: "Descargar informe", ext: "docx", tipo: "vnd.openxmlformats-officedocument.wordprocessingml.document", escribir: escribirInforme },
  presentacion: { nombre: "PowerPoint", titulo: "Presentación en PowerPoint", boton: "Descargar presentación", ext: "pptx", tipo: "vnd.openxmlformats-officedocument.presentationml.presentation", escribir: escribirPresentacion },
};
const faltante = (archivo, faltan) => {
  const n = faltan.length, lista = enLista(faltan.map((t) => t.nombre.toLowerCase()));
  if (archivo === "word") return `${n === 1 ? "Falta 1 texto" : `Faltan ${n} textos`} del equipo. En el informe ${n === 1 ? "queda señalado como pendiente" : "quedan señalados como pendientes"}.`;
  return `Sin texto de ${lista}. La presentación omite ${n === 1 ? "esa lámina" : "esas láminas"}.`;
};

/** Informes que se arman con los resultados. La cifra y sus límites salen del cálculo; la interpretación la escribe el equipo. */
export function Informes({ estudio: e, orden, rev, ir }) {
  const [archivo, elegir] = useState("word"), a = ARCHIVOS[archivo], hoy = hoyIso();
  const m = useMemo(() => (orden ? informe(e, orden) : null), [e, orden]);
  if (!m) return <Vacio titulo="Todavía no hay registros con dato para armar un informe."><Boton onClick={() => ir("fuentes")}>Cargar una fuente</Boton></Vacio>;
  const faltan = faltanTextos(e, archivo), hecho = e.informe?.[archivo], cambios = cambiosDesdeInforme(e, archivo), pendientes = rev.pendientes.length + rev.repetidos.length;
  const escribir = (id, texto) => cambiarEstudio((x) => ({ informe: { ...x.informe, textos: { ...x.informe?.textos, [id]: texto } } }));
  const descargar = () => { bajar(`${archivo === "word" ? "informe" : "presentacion"}-${idDesde(e.nombre)}-${hoy}.${a.ext}`, a.escribir(m, hoy), `application/${a.tipo}`); cambiarEstudio((x) => ({ informe: registrarInforme(x, archivo, hoy) })); };
  return (
    <>
    <Segmentado rotulo="Archivo" opciones={Object.entries(ARCHIVOS).map(([id, x]) => ({ id, nombre: x.nombre }))} valor={archivo} alElegir={elegir} />
    <div className="dos-columnas informes">
      <section className="bloque informes__previa">
        <div className="bloque__titulo"><h2>Vista previa</h2><p>{archivo === "word" ? "Página del indicador" : "Todas las láminas"}</p></div>
        {archivo === "word" ? <PaginaDelIndicador m={m} /> : <Laminas m={m} hoy={hoy} />}
      </section>
      <div className="columna">
        <section className="bloque">
          <div className="bloque__titulo"><h2>{a.titulo}</h2><p>{archivo === "word" ? "Portada, resumen, metodología, seguimiento, página del indicador, limitaciones, conclusiones y anexo. " : ""}Los gráficos se editan en {a.nombre}.</p></div>
          {pendientes > 0 && <div className="aviso aviso--medio"><div><p>{pendientes === 1 ? "Queda 1 dato" : `Quedan ${pendientes} datos`} por revisar. El archivo muestra el rango de la cifra.</p><Boton tipo="enlace" onClick={() => ir("decisiones")}>Ver Revisión</Boton></div></div>}
          {faltan.length > 0 && <p className="apagado">{faltante(archivo, faltan)}</p>}
          <div className="botones"><Boton tipo="principal" icono={Download} onClick={descargar}>{a.boton}</Boton></div>
          {hecho && <div className="vigencia"><Resultado r={cambios.length ? { tono: "medio", nombre: "Desactualizado" } : { tono: "bien", nombre: "Vigente" }} /><p>Última descarga: {fecha(hecho.fecha)}.{cambios.length > 0 && ` Después ${cambios.length > 1 || cambios[0].startsWith("l") ? "cambiaron" : "cambió"} ${enLista(cambios)}.`}</p></div>}
        </section>
        <section className="bloque informes__textos">
          <div className="bloque__titulo"><h2>Textos del equipo</h2></div>
          {TEXTOS.filter((t) => USA[archivo].includes(t.id)).map((t) => <Campo key={t.id} rotulo={t.nombre}><textarea rows={3} value={e.informe?.textos?.[t.id] ?? ""} onChange={(x) => escribir(t.id, x.target.value)} /></Campo>)}
        </section>
      </div>
    </div>
    </>
  );
}
