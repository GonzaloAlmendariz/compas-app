// Publicación: del formulario a un código QR que se imprime. Compás no publica la encuesta: dice cómo hacerlo y prepara lo que se muestra al público.
import { Download, ExternalLink, FileUp, Printer, QrCode } from "lucide-react";
import { useMemo } from "react";
import { cartel, codigoQr, leerEnlace } from "../../datos/cartel.js";
import { enVisor } from "../../datos/descargas.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { conDescarga } from "../../dominio/medicion/comparar-formulario.js";
import { cuantasPreguntas } from "../../dominio/medicion/control.js";
import { duracionDe, duracionEnTexto } from "../../dominio/medicion/duracion.js";
import { enFormulario, validarEstandar } from "../../dominio/medicion/estandar.js";
import { xlsform } from "../../dominio/medicion/xlsform.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Encabezado } from "../../ui/piezas.jsx";
import { enPng } from "../../ui/png.js";
import { bajar } from "../descargas.jsx";
import { Aspecto } from "./aspecto.jsx";
import { AcercaDeKobo, PasosDeKobo } from "./kobo.jsx";
import { ConCuenta, EN_LINEA, TraerRespuestas } from "./cuenta-kobo.jsx";

const INDICACION = "Escanee el código con la cámara de su celular";
const enUrl = (t) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(t)}`;

const bajarX = (e, nombre) => { const hojas = xlsform(e, hoyIso().replaceAll("-", "")); bajar(`formulario-${nombre}.xlsx`, escribirXlsx(hojas)); cambiarEstudio((x) => conDescarga(x, hojas, new Date().toISOString())); };
export function Publicacion({ estudio: e, ir }) {
  const p = e.publicacion ?? {}, preguntas = cuantasPreguntas(e), falta = !preguntas ? "Falta escribir las preguntas" : validarEstandar(e)[0]?.texto ?? "", { url, error, aviso } = leerEnlace(p.enlace), sinEnlace = url ? "" : "Falta el enlace de la encuesta";
  const poner = (x) => cambiarEstudio((y) => ({ publicacion: { ...y.publicacion, ...x } })), aspecto = e.informe?.aspecto ?? {}, titulo = p.titulo ?? e.nombre, indicacion = p.indicacion ?? INDICACION;
  const dura = useMemo(() => { const d = preguntas ? duracionDe(e, enFormulario(e)) : null; return d ? duracionEnTexto(d) : ""; }, [e.variables, e.control, e.secciones, e.indicadores, preguntas]), conDuracion = p.duracion !== false;
  const imagen = useMemo(() => cartel({ url, titulo, indicacion, duracion: conDuracion && dura ? `Toma ${dura}` : "", aspecto }), [url, titulo, indicacion, conDuracion, dura, aspecto]), nombre = idDesde(e.nombre);
  const descargar = falta ? <Boton onClick={() => ir("estandar", "formulario")}>Ver preguntas</Boton> : <Boton tipo={url || EN_LINEA ? undefined : "principal"} icono={Download} onClick={() => bajarX(e, nombre)}>Descargar formulario</Boton>;
  return <div className="vista vista--dos publicacion">
    <Encabezado titulo="Publicación" />
    <div className="columna">
      <section className="bloque"><div className="bloque__titulo"><div className="titulo-con-enlace"><h2>Formulario en Kobo</h2><AcercaDeKobo /></div><p>{preguntas ? `${contar(preguntas, "pregunta", "preguntas")}${dura ? `. Responder toma ${dura}, según una estimación` : ""}.` : "Sin preguntas todavía."} Kobo es el servicio en línea que muestra la encuesta y guarda las respuestas.</p></div>
        {EN_LINEA ? <ConCuenta e={e} falta={falta}>{descargar}</ConCuenta> : <><PasosDeKobo hasta={3} /><div className="botones botones--parejos">{descargar}</div></>}</section>
      <section className="bloque"><div className="bloque__titulo"><h2>Enlace y código QR</h2></div>
        <Campo rotulo="Enlace de la encuesta" error={error} nota={aviso || "El que da Kobo. También sirve el de otro formulario en línea."}>{(a) => <input {...a} type="url" inputMode="url" spellCheck={false} autoComplete="off" value={p.enlace ?? ""} placeholder="https://" onChange={(x) => poner({ enlace: x.target.value })} />}</Campo>
        <div className="botones botones--parejos">{url && <a className="boton" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden />Abrir la encuesta</a>}<Boton icono={QrCode} motivo={sinEnlace} onClick={async () => bajar(`codigo-qr-${nombre}.png`, await enPng(codigoQr(url), 1200), "image/png")}>Descargar código QR</Boton></div></section>
      <section className="bloque"><div className="bloque__titulo"><div className="titulo-con-enlace"><h2>Respuestas</h2>{e.fuentes.length > 0 && <Boton tipo="enlace" onClick={() => ir("tablero")}>Ver tablero</Boton>}</div><p>{p.kobo?.enlace && EN_LINEA ? "Quedan en Kobo y Compás las trae cuando lo pides. Las correcciones hechas aquí se conservan." : `Quedan en Kobo. Para ver los resultados al día, descárgalas en "Data" y "Downloads" como XLS y cárgalas aquí. La siguiente vez se usa "Actualizar con otro archivo", que conserva las correcciones.`}</p></div>
        <div className="botones botones--parejos"><TraerRespuestas e={e} /><Boton icono={FileUp} onClick={() => ir("fuentes")}>{p.kobo?.enlace && EN_LINEA ? "Cargar un archivo" : e.fuentes.length ? "Actualizar respuestas" : "Cargar respuestas"}</Boton></div></section>
    </div>
    <div className="vista__columna">
      <section className="bloque"><div className="bloque__titulo"><h2>Cartel</h2><p>Una hoja A4 para la salida o la entrada.</p></div>
        <div className="publicacion__hoja"><img src={enUrl(imagen)} alt={`Cartel: ${titulo}. ${indicacion}.${url ? ` Código QR de ${url}` : " Sin código todavía"}`} /></div>
        <div className="botones botones--parejos"><Boton tipo={url ? "principal" : undefined} icono={enVisor() ? Download : Printer} motivo={sinEnlace} onClick={async () => (enVisor() ? bajar(`cartel-${nombre}.png`, await enPng(imagen, 2480), "image/png") : globalThis.print())}>{enVisor() ? "Descargar cartel" : "Imprimir o PDF"}</Boton>{!enVisor() && url && <Boton icono={Download} onClick={async () => bajar(`cartel-${nombre}.png`, await enPng(imagen, 2480), "image/png")}>Descargar imagen</Boton>}</div>
        <Campo rotulo="Título"><textarea rows={2} value={titulo} onChange={(x) => poner({ titulo: x.target.value })} /></Campo>
        <Campo rotulo="Indicación"><input type="text" value={indicacion} onChange={(x) => poner({ indicacion: x.target.value })} /></Campo>
        {dura && <label className="casilla"><input type="checkbox" checked={conDuracion} onChange={(x) => poner({ duracion: x.target.checked })} />Duración estimada</label>}</section>
      <Aspecto aspecto={aspecto} conLogo alCambiar={(x) => cambiarEstudio((y) => ({ informe: { ...y.informe, aspecto: { ...y.informe?.aspecto, ...x } } }))} />
    </div>
  </div>;
}
