// Publicación: del formulario a un código QR que se imprime. En el programa de escritorio la encuesta se publica desde aquí. En el navegador se dice cómo hacerlo en Kobo.
import { Check, Clock3, Copy, Download, ExternalLink, FileUp, Link2, ListChecks, PencilLine, Printer, QrCode, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { cartel, codigoQr, leerEnlace } from "../../datos/cartel.js";
import { enVisor } from "../../datos/descargas.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { conDescarga } from "../../dominio/medicion/comparar-formulario.js";
import { cuantasPreguntas } from "../../dominio/medicion/control.js";
import { duracionDe, duracionEnTexto } from "../../dominio/medicion/duracion.js";
import { enFormulario, validarEstandar } from "../../dominio/medicion/estandar.js";
import { llegadaDe } from "../../dominio/medicion/evolucion.js";
import { ordenar } from "../../dominio/medicion/ordenar.js";
import { xlsform } from "../../dominio/medicion/xlsform.js";
import { idDesde } from "../../dominio/util.js";
import { avisar, cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, cx, Dialogo, Encabezado } from "../../ui/piezas.jsx";
import { copiar } from "../../ui/contextual.jsx";
import { enPng } from "../../ui/png.js";
import { bajar } from "../descargas.jsx";
import { Aspecto } from "./aspecto.jsx";
import { Barras } from "./evolucion.jsx";
import { AcercaDeKobo, PasosDeKobo } from "./kobo.jsx";
import { EN_LINEA, FormularioCuenta, TraerRespuestas, usarCuenta } from "./cuenta-kobo.jsx";

const INDICACION = "Escanee el código con la cámara de su celular", PASO = { semana: ["semana", "semanas"], mes: ["mes", "meses"], trimestre: ["trimestre", "trimestres"], anio: ["año", "años"] };
const enUrl = (t) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(t)}`, poner = (x) => cambiarEstudio((y) => ({ publicacion: { ...y.publicacion, ...x } }));
const bajarX = (e, nombre) => { const hojas = xlsform(e, hoyIso().replaceAll("-", "")); bajar(`formulario-${nombre}.xlsx`, escribirXlsx(hojas)); cambiarEstudio((x) => conDescarga(x, hojas, new Date().toISOString())); };
const Titulo = ({ texto, children }) => <div className="titulo-con-enlace"><h2>{texto}</h2>{children}</div>;

/** Un enlace que no salió de Compás: el que se copió de Kobo o el de otro formulario. Se usa al confirmarlo, no mientras se escribe. */
function OtroEnlace({ inicial, alUsar }) {
  const [texto, escribir] = useState(inicial ?? ""), { url, error, aviso } = leerEnlace(texto), usar = () => { poner({ enlace: url }); alUsar?.(); };
  return <form className="otro-enlace" onSubmit={(x) => { x.preventDefault(); if (url) usar(); }}><Campo rotulo="Enlace de la encuesta" error={error} nota={aviso || undefined}>{(a) => <input {...a} type="url" inputMode="url" spellCheck={false} autoComplete="off" value={texto} placeholder="https://" onChange={(x) => escribir(x.target.value)} />}</Campo>
    <Boton tipo="principal" icono={QrCode} disabled={!url} title={url ? undefined : "Falta el enlace de la encuesta"} onClick={usar}>Crear código QR</Boton></form>;
}

function Respuestas({ e, ir, enKobo }) {
  const l = useMemo(() => (e.fuentes.length ? llegadaDe(e, ordenar(e).registros) : null), [e]), n = e.fuentes.reduce((t, f) => t + f.filas.length, 0), cargada = e.fuentes.map((f) => f.cargada ?? "").sort().at(-1), k = e.publicacion?.kobo;
  return <section className="bloque"><Titulo texto="Respuestas">{n > 0 && <Boton tipo="enlace" onClick={() => ir("tablero")}>Ver tablero</Boton>}</Titulo>
    <div className={"recibidas"}><div className="recibidas__total"><p className="recibidas__cifra"><b>{n}</b><span>{l ? `en ${contar(l.periodos.length, ...PASO[l.paso])}` : n === 1 ? "respuesta" : "respuestas"}</span></p>
      {enKobo ? <TraerRespuestas e={e} detalle="Actualizado el " /> : <span className="desde-kobo"><Boton icono={FileUp} onClick={() => ir("fuentes")}>{n ? "Actualizar respuestas" : "Cargar respuestas"}</Boton>{cargada && <small className="apagado">Actualizado el {fecha(cargada)}</small>}</span>}</div>
      {l ? <Barras e={e} x={l} /> : !n && <p className="recibidas__vacio">{enKobo ? k.traida ? "Kobo todavía no tiene respuestas." : "Kobo guarda las respuestas. Tráelas para ver los resultados." : 'En Kobo abre "Data" y "Downloads", descarga las respuestas como XLS y carga ese archivo.'}</p>}</div></section>;
}

export function Publicacion({ estudio: e, ir }) {
  const p = e.publicacion ?? {}, k = p.kobo, preguntas = cuantasPreguntas(e), falta = !preguntas ? "Falta escribir las preguntas" : validarEstandar(e)[0]?.texto ?? "", { url, aviso } = leerEnlace(p.enlace), c = usarCuenta(e, falta);
  const aspecto = e.informe?.aspecto ?? {}, titulo = p.titulo ?? e.nombre, indicacion = p.indicacion ?? INDICACION, nombre = idDesde(e.nombre), [abierta, abrir] = useState(""), cerrar = () => abrir("");
  const dura = useMemo(() => { const d = preguntas ? duracionDe(e, enFormulario(e)) : null; return d ? duracionEnTexto(d) : ""; }, [e.variables, e.control, e.secciones, e.indicadores, preguntas]), conDuracion = p.duracion !== false;
  const imagen = useMemo(() => cartel({ url, titulo, indicacion, duracion: conDuracion && dura ? `Toma ${dura}` : "", aspecto }), [url, titulo, indicacion, conDuracion, dura, aspecto]), qr = useMemo(() => (url ? enUrl(codigoQr(url)) : ""), [url]);
  const enKobo = EN_LINEA && Boolean(k?.enlace), publicada = Boolean(k?.enlace) && url === k.enlace, conecta = EN_LINEA && c.cuenta === null && (!url || abierta === "cuenta" || enKobo);
  const bajarCartel = async () => bajar(`cartel-${nombre}.png`, await enPng(imagen, 2480), "image/png"), ver = url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  const Publicar = <Boton icono={Send} motivo={c.motivo} onClick={c.pedirPublicar}>{k?.enlace ? "Actualizar encuesta" : "Publicar encuesta"}</Boton>;
  return <div className="vista publicacion">
    <Encabezado titulo="Publicación" />
    <section className={cx("portada-qr", !url && "portada-qr--sin")}>
      {url ? <img className="portada-qr__codigo" src={qr} alt={`Código QR de ${url}`} /> : <div className="portada-qr__codigo" aria-hidden><QrCode size={72} strokeWidth={1.25} /></div>}
      <div className="portada-qr__datos"><span className="portada-qr__estado">{c.cambio && publicada ? <PencilLine size={14} aria-hidden /> : url ? <Check size={14} aria-hidden /> : null}{c.cambio && publicada ? "Con cambios sin publicar" : publicada ? `Publicada el ${fecha(k.fecha)}` : url ? "Con enlace" : "Sin publicar"}</span>
        <h2>{titulo}</h2>
        <ul><li><ListChecks size={18} aria-hidden />{contar(preguntas, "pregunta", "preguntas")}</li>{dura && <li><Clock3 size={18} aria-hidden />{dura}</li>}</ul>
        {url ? <><div className="portada-qr__enlace"><span title={url}>{ver}</span><button type="button" onClick={() => { copiar(url); avisar("Enlace copiado"); }}><Copy size={16} aria-hidden />Copiar</button><a href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden />Abrir</a></div>
          <div className="portada-qr__acciones">{enVisor() ? <Boton icono={Download} onClick={bajarCartel}>Descargar cartel</Boton> : <Boton icono={Printer} onClick={() => globalThis.print()}>Imprimir cartel</Boton>}<Boton icono={Download} onClick={async () => bajar(`codigo-qr-${nombre}.png`, await enPng(codigoQr(url), 1200), "image/png")}>Descargar código</Boton></div></>
          : !preguntas ? <div className="portada-qr__acciones"><Boton onClick={() => ir("estandar", "formulario")}>Escribir preguntas</Boton></div>
          : c.cuenta ? <div className="portada-qr__acciones">{Publicar}<Boton icono={Link2} onClick={() => abrir("enlace")}>Usar otro enlace</Boton></div>
          : <p>{EN_LINEA ? "El código QR se crea al publicar la encuesta con la cuenta de Kobo de tu institución." : "El código QR se crea con el enlace de la encuesta."}</p>}</div>
    </section>
    {(c.cambio && publicada && c.cuenta || aviso || (c.error && c.cuenta)) && <div className="publicacion__aviso" role={c.error ? "alert" : undefined}><p className={c.error ? "fallo" : undefined}>{c.error || (c.cambio && publicada ? "Las preguntas cambiaron. El enlace todavía muestra la versión anterior." : aviso)}</p>{c.cambio && publicada && c.cuenta && Publicar}</div>}
    {conecta && <section className="bloque"><Titulo texto="Cuenta de Kobo"><AcercaDeKobo /></Titulo><FormularioCuenta c={c} /></section>}
    {!EN_LINEA && !url && preguntas > 0 && <section className="bloque"><Titulo texto="Publicación en Kobo"><AcercaDeKobo /></Titulo><PasosDeKobo hasta={3} />
      <div className="publicacion__a-mano"><div><Boton icono={Download} motivo={falta} onClick={() => bajarX(e, nombre)}>Descargar formulario</Boton></div><OtroEnlace inicial={p.enlace} /></div></section>}
    {(url || e.fuentes.length > 0 || c.cuenta) && preguntas > 0 && <div className={cx("publicacion__dos", !url && !e.fuentes.length && "publicacion__dos--una")}>
      {(url || e.fuentes.length > 0) && <Respuestas e={e} ir={ir} enKobo={enKobo} />}
      <section className="bloque"><Titulo texto="Cartel"><Boton tipo="enlace" onClick={() => abrir("identidad")}>Identidad</Boton></Titulo>
        <div className="cartel"><img src={enUrl(imagen)} alt={`Cartel: ${titulo}. ${indicacion}.${url ? "" : " Sin código todavía"}`} /><div>
          <Campo rotulo="Título"><input type="text" value={titulo} onChange={(x) => poner({ titulo: x.target.value })} /></Campo>
          <Campo rotulo="Indicación"><textarea rows={2} value={indicacion} onChange={(x) => poner({ indicacion: x.target.value })} /></Campo>
          {dura && <label className="casilla"><input type="checkbox" checked={conDuracion} onChange={(x) => poner({ duracion: x.target.checked })} />Duración estimada</label>}</div></div></section></div>}
    {preguntas > 0 && (url || c.cuenta || EN_LINEA) && <footer className="publicacion__pie"><span>{c.cuenta ? <>Cuenta de Kobo: <b>{c.cuenta.usuario}</b></> : EN_LINEA && c.cuenta === null ? "Sin cuenta de Kobo conectada" : ""}</span>
      {EN_LINEA && url && !k?.enlace && !conecta && <Boton tipo="enlace" onClick={() => (c.cuenta ? c.pedirPublicar() : abrir("cuenta"))} disabled={Boolean(c.motivo)} title={c.motivo || undefined}>Publicar en Kobo</Boton>}
      {(url || !c.cuenta) && (url || EN_LINEA) && <Boton tipo="enlace" onClick={() => abrir("enlace")}>{url ? "Cambiar enlace" : "Usar otro enlace"}</Boton>}
      <Boton tipo="enlace" disabled={Boolean(falta)} title={falta || undefined} onClick={() => bajarX(e, nombre)}>Descargar formulario</Boton>{c.cuenta && <Boton tipo="enlace" onClick={c.desconectar}>Desconectar</Boton>}{!conecta && <AcercaDeKobo />}</footer>}
    <img className="publicacion__impresion" src={enUrl(imagen)} alt="" />
    {c.ventana}
    {abierta === "enlace" && <Dialogo titulo={url ? "Cambiar enlace" : "Otro enlace"} alCerrar={cerrar} acciones={<Boton onClick={cerrar}>Cancelar</Boton>}><p>{url ? "El código QR cambia con el enlace. Un cartel ya impreso seguirá abriendo el anterior." : "Sirve el de Kobo o el de otro formulario en línea."}</p><OtroEnlace inicial={p.enlace} alUsar={cerrar} /></Dialogo>}
    {abierta === "identidad" && <Dialogo titulo="Identidad del cartel" alCerrar={cerrar} acciones={<Boton tipo="principal" onClick={cerrar}>Cerrar</Boton>}><Aspecto aspecto={aspecto} conLogo alCambiar={(x) => cambiarEstudio((y) => ({ informe: { ...y.informe, aspecto: { ...y.informe?.aspecto, ...x } } }))} /></Dialogo>}
  </div>;
}
