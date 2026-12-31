// Informe de avance de una medición: vista previa, impresión y descarga.
import { Download, Printer } from "lucide-react";
import { useMemo, useRef } from "react";
import { cifrasDeAvance, escribirAvance, graficoDeAvance, PENDIENTE_AVANCE, tablasDeAvance } from "../../datos/avance-docx.js";
import { colorLegible } from "../../datos/aspecto.js";
import { enVisor } from "../../datos/descargas.js";
import { NOTA_COMPLETITUD } from "../../dominio/medicion/completitud.js";
import { informeDeAvance, medicionDelAvance, medicionesEnCurso } from "../../dominio/medicion/avance.js";
import { buscador } from "../../dominio/medicion/personales.js";
import { enLista } from "../../dominio/medicion/estandar.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";
import { Marco, Figura, Lista, Tabla, Texto, paginaDe } from "./impreso.jsx";
import { tonos } from "./vista-informe.jsx";

/** A: objeto de informeDeAvance() */
function Hoja({ A, hoy }) {
  const t = tablasDeAvance(A), g = graficoDeAvance(A), propia = A.aspecto.color ? { "--i-marca": `#${colorLegible(A.aspecto.color)}` } : {};
  return (
    <article className="impreso" style={{ ...tonos(A.aspecto), ...propia }}>
      <header className="impreso__portada"><p className="impreso__tipo">{A.tipo}. {A.medicion}</p><h2>{A.estudio}</h2><p>{[A.autor, fecha(hoy), A.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". ")}</p></header>
      <section className="impreso__cifras impreso__cifras--solas">{cifrasDeAvance(A).map(([n, v, nota]) => <p key={n}><span>{n}</span><b>{v}</b><span>{nota}</span></p>)}</section>
      {g && <section><h3>Registros recibidos</h3><Figura g={g.g} w={642} h={g.px} texto={g.texto} /><p className="nota">Porcentaje de {A.varios} del padrón.</p>{t.grupos && <Tabla filas={t.grupos} />}</section>}
      <section><h3>Fuentes</h3><Tabla filas={t.fuentes} /></section>
      {t.revisar && <section><h3>Datos por revisar</h3><Tabla filas={t.revisar} /></section>}
      {t.faltantes && <section><h3>Datos que faltan por pregunta</h3><p>{NOTA_COMPLETITUD}</p><Tabla filas={t.faltantes} /></section>}
      <section><h3>Situación y próximos pasos</h3><Texto t={A.texto} nombre={PENDIENTE_AVANCE} /></section>
      <section><h3>Alcance</h3><Lista de={A.notas} /></section>
      {t.codigos && <section><h3>Anexo. Códigos por recibir</h3><Tabla filas={t.codigos} /></section>}
    </article>
  );
}

export function Avance({ estudio: e, orden }) {
  const hoy = hoyIso(), hoja = useRef(null), medicion = medicionDelAvance(e), l = medicionesEnCurso(e), A = useMemo(() => informeDeAvance(e, orden, medicion, hoyIso()), [e, orden, medicion]), texto = e.informe?.textos?.avance ?? "";
  const personales = useMemo(() => [...new Set(buscador(e, orden)(texto).map((h) => h.texto))], [e, orden, texto]), nombre = `avance-${idDesde(e.nombre)}-${medicion}-${hoy}`;
  const poner = (x) => cambiarEstudio((y) => ({ informe: { ...y.informe, avance: { ...y.informe?.avance, ...x } } }));
  return (
    <div className="dos-columnas informes">
      <section className="bloque informes__previa"><div className="bloque__titulo"><h2>Vista previa</h2><p>Informe completo</p></div><Marco hoja={hoja}><Hoja A={A} hoy={hoy} /></Marco></section>
      <div className="columna">
        <section className="bloque">
          <div className="bloque__titulo"><h2>Informe de avance</h2><p>Registros recibidos, fuentes con su responsable y datos por revisar de una medición. No da cifras de los indicadores.</p></div>
          {l.length > 1 && <Campo rotulo="Medición"><select value={medicion} onChange={(x) => poner({ medicion: x.target.value })}>{l.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></Campo>}
          {A.casos && A.casos.recibidos < A.casos.previstos && <label className="casilla"><input type="checkbox" checked={A.conCodigos} onChange={(x) => poner({ sinCodigos: !x.target.checked })} />Anexo con los códigos por recibir</label>}
          <div className="botones"><Boton tipo="principal" icono={Download} onClick={() => bajar(`${nombre}.docx`, escribirAvance(A, hoy), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}>Descargar informe</Boton>
            {!enVisor() && <Boton icono={Printer} onClick={() => globalThis.print()}>Imprimir o guardar como PDF</Boton>}<Boton icono={Download} onClick={() => bajar(`${nombre}.html`, paginaDe(hoja.current.querySelector(".impreso"), `${A.estudio}. ${A.tipo}`), "text/html")}>Descargar página para imprimir</Boton></div>
        </section>
        <section className="bloque informes__textos"><div className="bloque__titulo"><h2>Texto del equipo</h2></div>
          <Campo rotulo="Situación y próximos pasos" nota={personales.length ? `Posible dato personal: ${enLista(personales)}.` : undefined}><textarea rows={4} value={texto} onChange={(x) => cambiarEstudio((y) => ({ informe: { ...y.informe, textos: { ...y.informe?.textos, avance: x.target.value } } }))} /></Campo></section>
      </div>
    </div>
  );
}
