import { Copy, Download, PencilLine, Plus, Trash2 } from "lucide-react";
import { Fragment, useState } from "react";
import { hojasDePlantilla } from "../../datos/plantilla.js";
import { nuevaLlave, sePuedeCifrar } from "../../datos/cifrado.js";
import { paginaDeEntrega, programaAbierto } from "../../datos/pagina-entrega.js";
import { paraPagina } from "../../dominio/medicion/encargo.js";
import { comprimir } from "../../datos/comprimir.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { MEDICIONES, medicionesPara, primeraMedicion, enLista, nombreIndicador, nombreMedicion, nombreVariable, medicionAparte } from "../../dominio/medicion/estandar.js";
import { ESTADO_PEDIDO, agregarPedido, cambiarPedido, casosParaPlantilla, cargoEnTexto, faltaEnPedido, mensajeDe, partesDe, preguntasDelPedido, sinFuente, porRepetir, repetirPedidos } from "../../dominio/medicion/pedidos.js";
import { completos } from "../../dominio/medicion/evaluar.js";
import { idDesde } from "../../dominio/util.js";
import { useSesion } from "../../estado/sesion.js";
import { avisar, cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha } from "../../textos/formatos.js";
import { Boton, Campo, Resultado, cx } from "../../ui/piezas.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";
import { bajar } from "../descargas.jsx";

const ENVIOS = [{ id: "plantilla", nombre: "Plantilla de Excel" }, { id: "pagina", nombre: "Página de entrega" }];
const TONO = { recibida: "bien", pendiente: "incompleto", vencida: "medio" }, NUEVO = { nombre: "", responsable: "", medicion: "base", limite: "", parte: null, indicadores: null };

/** Se escribe en la misma tabla: con una fuente por región hay que completar muchos. */
function Responsable({ p }) {
  const [texto, poner] = useState(""), guardar = () => { const t = texto.trim(); if (t) cambiarEstudio((s) => cambiarPedido(s, p.id, { responsable: t }), `Responsable de "${p.nombre}": ${t}`); };
  return <input type="text" aria-label={`Responsable de ${p.nombre}`} placeholder="Sin responsable" value={texto} onChange={(x) => poner(x.target.value)} onBlur={guardar} onKeyDown={(x) => { if (x.key === "Enter") x.target.blur(); }} />;
}

/** Lo que otras personas tienen que entregar. Reciben una plantilla de Excel y no necesitan la app. */
export function Pedidos({ e, orden, pedidos, aparte }) {
  const [nuevo, poner] = useSesion("fuentes.pedido", null), [conCasos, marcar] = useState(true), [copiado, copiar] = useState(null);
  const [repite, repetir] = useState(null), conPrevistas = MEDICIONES.filter((m) => pedidos.some((p) => p.medicion === m.id)), nRepite = repite ? porRepetir(e, repite.de, repite.a).length : 0, faltaRepetir = nRepite ? "" : repite?.de === repite?.a ? "Falta elegir otra medición" : `${nombreMedicion(repite?.a)} ya tiene esas fuentes`;
  const falta = nuevo ? faltaEnPedido(e, nuevo) : "", recibidas = pedidos.filter((p) => p.estado === "recibida").length;
  const editando = nuevo?.id && pedidos.find((p) => p.id === nuevo.id), faltan = pedidos.filter((p) => p.estado !== "recibida"), partes = partesDe(e), listos = completos(e);
  const [envio, elegirEnvio] = useSesion("fuentes.envio", "plantilla"), pagina = envio === "pagina" && Boolean(programaAbierto()), que = pagina ? "página" : "plantilla";
  const archivo = (p) => (pagina ? [`entregar-${idDesde(p.nombre)}-${p.medicion}.html`, new TextEncoder().encode(paginaDeEntrega(paraPagina(e, orden, p, conCasos), programaAbierto()))] : [`plantilla-${idDesde(p.nombre)}-${p.medicion}.xlsx`, escribirXlsx(hojasDePlantilla(e, p, conCasos ? casosParaPlantilla(e, orden, p.medicion, p.parte) : []))]), plantilla = (p) => bajar(...archivo(p), pagina ? "text/html" : undefined);
  const todas = () => bajar(`${que === "página" ? "paginas" : "plantillas"}-pendientes.zip`, comprimir([...faltan.map(archivo), ["mensajes.txt", faltan.map((p) => `${p.nombre}\n\n${mensajeDe(e, p, fecha, pagina)}`).join("\n\n----------\n\n")]]), "application/zip");
  const guardar = () => { const { id, nombre, responsable, medicion, limite, parte, indicadores } = nuevo, limpio = { nombre: nombre.trim(), responsable: responsable.trim(), medicion, limite, parte, indicadores: indicadores?.length ? indicadores : null }; cambiarEstudio((s) => (id ? cambiarPedido(s, id, limpio) : agregarPedido(s, nuevo)), id ? `"${limpio.nombre}" actualizada` : parte?.cada ? `Fuentes previstas de "${limpio.nombre}" agregadas` : `Fuente prevista: ${limpio.nombre}`); poner(null); };
  // Activarlo crea la llave una sola vez. Al desactivarlo se conserva, para abrir lo que ya se envió
  const cifrarEntregas = async (si) => { const llaves = si && !e.llaves?.length ? [await nuevaLlave()] : null; if (llaves) cambiarEstudio({ llaves }); cambiarEstudio({ cifrar: si }, si ? "Las páginas devolverán archivos cifrados" : "Las páginas devolverán archivos sin cifrar"); };
  const mensaje = async (p) => { const t = mensajeDe(e, p, fecha, pagina); try { await navigator.clipboard.writeText(t); avisar("Mensaje copiado"); copiar(null); } catch { copiar({ id: p.id, texto: t }); } };
  return (
    <section className={cx("bloque", aparte && "secundaria")} aria-label="Fuentes previstas" data-ayuda="previstas">
      <div className="bloque__titulo bloque__titulo--accion"><div><h2>Fuentes previstas</h2><p>{pedidos.length ? `${recibidas} de ${contar(pedidos.length, "recibida", "recibidas")}` : "Cada responsable recibe una plantilla de Excel con las preguntas del estándar. Al devolverla, sus columnas ya están emparejadas."}</p></div>
        {!nuevo && !repite && <div className="botones">{faltan.length > 1 && <Boton icono={Download} onClick={todas}>Descargar {faltan.length} {que}s</Boton>}<Boton icono={Plus} onClick={() => poner({ ...NUEVO, medicion: primeraMedicion(e) })}>Añadir fuente prevista</Boton></div>}</div>
      {repite && <form className="pedido-nuevo" aria-label="Fuentes para otra medición" onSubmit={(x) => { x.preventDefault(); if (faltaRepetir) return; cambiarEstudio((s) => repetirPedidos(s, repite.de, repite.a, repite.limite), `${contar(nRepite, "fuente prevista agregada", "fuentes previstas agregadas")} en ${nombreMedicion(repite.a).toLowerCase()}`); repetir(null); }}>
        <div className="rejilla rejilla--justa">
          <Campo rotulo="Fuentes de"><select value={repite.de} onChange={(x) => repetir({ ...repite, de: x.target.value })}>{conPrevistas.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></Campo>
          <Campo rotulo="Medición nueva"><select value={repite.a} onChange={(x) => repetir({ ...repite, a: x.target.value })}>{medicionesPara(e, repite.a).map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></Campo>
          <Campo rotulo="Fecha límite"><input type="date" value={repite.limite} onChange={(x) => repetir({ ...repite, limite: x.target.value })} /></Campo>
        </div>
        <p className="apagado">Se copian el nombre, el responsable, los registros y los indicadores a su cargo.</p>
        <div className="botones"><Boton type="submit" tipo="principal" motivo={faltaRepetir}>{nRepite ? `Añadir ${contar(nRepite, "fuente", "fuentes")}` : "Añadir"}</Boton><Boton onClick={() => repetir(null)}>Cancelar</Boton></div>
      </form>}
      {nuevo && <form className="pedido-nuevo" onSubmit={(x) => { x.preventDefault(); if (!falta) guardar(); }}>
        <div className="rejilla rejilla--justa">
          <Campo rotulo="Fuente"><input type="text" autoFocus value={nuevo.nombre} onChange={(x) => poner({ ...nuevo, nombre: x.target.value })} /></Campo>
          {partes.length > 0 && !editando?.fuente && <Campo rotulo="Registros a su cargo"><select value={nuevo.parte ? JSON.stringify(nuevo.parte) : ""} onChange={(x) => poner({ ...nuevo, parte: x.target.value ? JSON.parse(x.target.value) : null })}><option value="">Todos</option>{partes.map((v) => <optgroup key={v.id} label={nombreVariable(v)}>{!nuevo.id && <option value={JSON.stringify({ variable: v.id, cada: true })}>Una fuente por cada opción ({v.opciones.length})</option>}{v.opciones.map((o) => <option key={o.valor} value={JSON.stringify({ variable: v.id, valor: o.valor })}>{nombreVariable(v)}: {o.rotulo}</option>)}</optgroup>)}</select></Campo>}
          <Campo rotulo="Responsable" nota={nuevo.parte?.cada ? "Se puede completar después en cada fuente" : undefined}><input type="text" value={nuevo.responsable} onChange={(x) => poner({ ...nuevo, responsable: x.target.value })} /></Campo>
          <Campo rotulo="Medición"><select value={nuevo.medicion} onChange={(x) => poner({ ...nuevo, medicion: x.target.value })}>{medicionesPara(e, nuevo.medicion).map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></Campo>
          <Campo rotulo="Fecha límite"><input type="date" value={nuevo.limite} onChange={(x) => poner({ ...nuevo, limite: x.target.value })} /></Campo>
        </div>
        {listos.length > 1 && !editando?.fuente && <fieldset className="casillas"><legend>Indicadores a su cargo</legend>{listos.map((i) => <label key={i.id} className="casilla"><input type="checkbox" checked={!nuevo.indicadores || nuevo.indicadores.includes(i.id)} onChange={(x) => { const l = listos.map((y) => y.id).filter((y) => (y === i.id ? x.target.checked : !nuevo.indicadores || nuevo.indicadores.includes(y))); poner({ ...nuevo, indicadores: l.length === e.indicadores.length ? null : l }); }} />{nombreIndicador(i)}</label>)}
          <p className="apagado">{nuevo.indicadores?.length === 0 ? "Falta elegir un indicador." : `Preguntas de la plantilla: ${preguntasDelPedido(e, { ...nuevo, parte: nuevo.parte?.cada ? { variable: nuevo.parte.variable } : nuevo.parte }).map(nombreVariable).join(", ")}.`}</p></fieldset>}
        <div className="botones"><Boton type="submit" tipo="principal" motivo={falta}>{nuevo.id ? "Guardar" : "Añadir"}</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div>
      </form>}
      {pedidos.length > 0 && <>
        <table className="tabla tabla--apila tabla--pedidos"><thead><tr><th scope="col">Fuente</th><th scope="col">Responsable</th><th scope="col">Fecha límite</th><th scope="col">Estado</th><th scope="col"><span className="oculto">Acciones</span></th></tr></thead><tbody>
          {pedidos.map((p) => <Fragment key={p.id}><tr><td><b>{p.nombre}</b><small>{[medicionAparte(p.medicion), cargoEnTexto(e, p)].filter(Boolean).join(". ")}</small></td><td data-r="Responsable">{p.responsable || <Responsable p={p} />}</td><td data-r="Fecha límite">{fecha(p.limite) || <span className="apagado">Sin fecha</span>}</td>
            <td data-r="Estado"><Resultado r={{ tono: TONO[p.estado], nombre: ESTADO_PEDIDO[p.estado] }} />{p.estado === "recibida" && <small>{contar(p.registros, "registro", "registros")}{p.porRevisar > 0 && `, ${p.porRevisar} por revisar`}</small>}</td>
            <td><div className="botones botones--fila"><Boton icono={Download} className="boton--compacto" aria-label={`Descargar la ${que} de ${p.nombre}`} onClick={() => plantilla(p)}>{pagina ? "Página" : "Plantilla"}</Boton><Boton icono={Copy} className="boton--compacto" aria-label={`Copiar el mensaje de ${p.nombre}`} onClick={() => mensaje(p)}>Mensaje</Boton><Boton tipo="icono" aria-label={`Editar ${p.nombre}`} title="Editar" onClick={() => poner({ ...NUEVO, ...p })}><PencilLine size={16} aria-hidden /></Boton><Boton tipo="icono" aria-label={`Quitar ${p.nombre} de las previstas`} title="Quitar de las previstas" onClick={() => cambiarEstudio((s) => ({ pedidos: s.pedidos.filter((x) => x.id !== p.id) }), `"${p.nombre}" sale de las previstas`)}><Trash2 size={16} aria-hidden /></Boton></div></td></tr>
            {copiado?.id === p.id && <tr className="tabla__ancha"><td colSpan={5}><Campo rotulo={`Mensaje de ${p.nombre}`}><textarea readOnly rows={11} value={copiado.texto} onFocus={(x) => x.target.select()} /></Campo></td></tr>}</Fragment>)}
        </tbody></table>
        {sinFuente(e).map((x) => <p key={x.medicion.id} className="falta">Ninguna fuente de {x.medicion.nombre.toLowerCase()} trae {enLista(x.preguntas.map((v) => `"${nombreVariable(v)}"`))}.</p>)}
        {!nuevo && !repite && <div className="botones"><Boton tipo="enlace" onClick={() => { const de = conPrevistas.at(-1).id; repetir({ de: conPrevistas[0].id, a: medicionesPara(e).find((m) => !conPrevistas.includes(m))?.id ?? de, limite: "" }); }}>Repetir en otra medición</Boton></div>}
        {faltan.length > 0 && programaAbierto() && <div className="barra"><span className="apagado">Se envía</span><Segmentado rotulo="Qué se envía al responsable" opciones={ENVIOS} valor={envio} alElegir={elegirEnvio} /></div>}
        {faltan.length > 0 && <p className="apagado">{pagina ? "Quien ya tiene su información en una hoja la carga en la página, empareja sus columnas, corrige lo que no cumple el estándar y devuelve un archivo. No necesita internet ni una cuenta." : "Quien va a escribir la información la llena en Excel, con listas de respuesta."}</p>}
        {faltan.length > 0 && pagina && (sePuedeCifrar() || e.cifrar) && <label className="casilla"><input type="checkbox" checked={Boolean(e.cifrar)} onChange={(x) => cifrarEntregas(x.target.checked)} />Cifrar el archivo que devuelve cada página</label>}
        {pagina && e.cifrar && <p className="apagado">Vale para las páginas que descargues desde ahora. Esos archivos solo se abren en este estudio, así que guarda una copia de él. La página enviada y las plantillas de Excel no van cifradas.</p>}
        {e.padron.length > 0 && <label className="casilla"><input type="checkbox" checked={conCasos} onChange={(x) => marcar(x.target.checked)} />Escribir en la plantilla de Excel los códigos del padrón que faltan en esa medición</label>}
      </>}
    </section>
  );
}
