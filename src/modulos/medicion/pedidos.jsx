import { Copy, Download, PencilLine, Plus, Trash2 } from "lucide-react";
import { Fragment, useState } from "react";
import { hojasDePlantilla } from "../../datos/plantilla.js";
import { comprimir } from "../../datos/comprimir.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { MEDICIONES, nombreMedicion, nombreVariable } from "../../dominio/medicion/estandar.js";
import { ESTADO_PEDIDO, agregarPedido, cambiarPedido, casosParaPlantilla, faltaEnPedido, mensajeDe, parteEnTexto, partesDe } from "../../dominio/medicion/pedidos.js";
import { idDesde } from "../../dominio/util.js";
import { useSesion } from "../../estado/sesion.js";
import { avisar, cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha } from "../../textos/formatos.js";
import { Boton, Campo, Resultado } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";

const TONO = { recibida: "bien", pendiente: "incompleto", vencida: "medio" }, NUEVO = { nombre: "", responsable: "", medicion: "base", limite: "", parte: null };

/** Lo que otras personas tienen que entregar. Reciben una plantilla de Excel y no necesitan la app. */
export function Pedidos({ e, orden, pedidos }) {
  const [nuevo, poner] = useSesion("fuentes.pedido", null), [conCasos, marcar] = useState(true), [copiado, copiar] = useState(null);
  const falta = nuevo ? faltaEnPedido(e, nuevo) : "", recibidas = pedidos.filter((p) => p.estado === "recibida").length;
  const editando = nuevo?.id && pedidos.find((p) => p.id === nuevo.id), faltan = pedidos.filter((p) => p.estado !== "recibida"), partes = partesDe(e);
  const archivo = (p) => [`plantilla-${idDesde(p.nombre)}-${p.medicion}.xlsx`, escribirXlsx(hojasDePlantilla(e, p, conCasos ? casosParaPlantilla(e, orden, p.medicion, p.parte) : []))], plantilla = (p) => bajar(...archivo(p));
  const todas = () => bajar("plantillas-pendientes.zip", comprimir([...faltan.map(archivo), ["mensajes.txt", faltan.map((p) => `${p.nombre}\n\n${mensajeDe(e, p, fecha)}`).join("\n\n----------\n\n")]]), "application/zip");
  const guardar = () => { const { id, nombre, responsable, medicion, limite, parte } = nuevo, limpio = { nombre: nombre.trim(), responsable: responsable.trim(), medicion, limite, parte }; cambiarEstudio((s) => (id ? cambiarPedido(s, id, limpio) : agregarPedido(s, nuevo)), id ? `"${limpio.nombre}" actualizada` : parte?.cada ? `Fuentes previstas de "${limpio.nombre}" agregadas` : `Fuente prevista: ${limpio.nombre}`); poner(null); };
  const mensaje = async (p) => { const t = mensajeDe(e, p, fecha); try { await navigator.clipboard.writeText(t); avisar("Mensaje copiado"); copiar(null); } catch { copiar({ id: p.id, texto: t }); } };
  return (
    <section className="bloque" aria-label="Fuentes previstas">
      <div className="bloque__titulo bloque__titulo--accion"><div><h2>Fuentes previstas</h2><p>{pedidos.length ? `${recibidas} de ${contar(pedidos.length, "recibida", "recibidas")}` : "Cada responsable recibe una plantilla de Excel con las preguntas del estándar. Al devolverla, sus columnas ya están emparejadas."}</p></div>
        {!nuevo && <div className="botones">{faltan.length > 1 && <Boton icono={Download} onClick={todas}>Descargar {faltan.length} plantillas</Boton>}<Boton icono={Plus} onClick={() => poner(NUEVO)}>Agregar fuente prevista</Boton></div>}</div>
      {nuevo && <form className="pedido-nuevo" onSubmit={(x) => { x.preventDefault(); if (!falta) guardar(); }}>
        <div className="rejilla rejilla--justa">
          <Campo rotulo="Fuente"><input type="text" autoFocus value={nuevo.nombre} onChange={(x) => poner({ ...nuevo, nombre: x.target.value })} /></Campo>
          {partes.length > 0 && !editando?.fuente && <Campo rotulo="Registros a su cargo"><select value={nuevo.parte ? JSON.stringify(nuevo.parte) : ""} onChange={(x) => poner({ ...nuevo, parte: x.target.value ? JSON.parse(x.target.value) : null })}><option value="">Todos</option>{partes.map((v) => <optgroup key={v.id} label={nombreVariable(v)}>{!nuevo.id && <option value={JSON.stringify({ variable: v.id, cada: true })}>Una fuente por cada opción ({v.opciones.length})</option>}{v.opciones.map((o) => <option key={o.valor} value={JSON.stringify({ variable: v.id, valor: o.valor })}>{nombreVariable(v)}: {o.rotulo}</option>)}</optgroup>)}</select></Campo>}
          <Campo rotulo="Responsable" nota={nuevo.parte?.cada ? "Se puede completar después en cada fuente" : undefined}><input type="text" value={nuevo.responsable} onChange={(x) => poner({ ...nuevo, responsable: x.target.value })} /></Campo>
          <Campo rotulo="Medición"><select value={nuevo.medicion} onChange={(x) => poner({ ...nuevo, medicion: x.target.value })}>{MEDICIONES.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></Campo>
          <Campo rotulo="Fecha límite"><input type="date" value={nuevo.limite} onChange={(x) => poner({ ...nuevo, limite: x.target.value })} /></Campo>
        </div>
        <div className="botones"><Boton type="submit" tipo="principal" motivo={falta}>{nuevo.id ? "Guardar" : "Agregar"}</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div>
      </form>}
      {pedidos.length > 0 && <>
        <table className="tabla tabla--apila tabla--pedidos"><thead><tr><th scope="col">Fuente</th><th scope="col">Responsable</th><th scope="col">Fecha límite</th><th scope="col">Estado</th><th scope="col"><span className="oculto">Acciones</span></th></tr></thead><tbody>
          {pedidos.map((p) => <Fragment key={p.id}><tr><td><b>{p.nombre}</b><small>{[nombreMedicion(p.medicion), parteEnTexto(e, p)].filter(Boolean).join(". ")}</small></td><td data-r="Responsable">{p.responsable || <span className="apagado">Sin responsable</span>}</td><td data-r="Fecha límite">{fecha(p.limite) || <span className="apagado">Sin fecha</span>}</td>
            <td data-r="Estado"><Resultado r={{ tono: TONO[p.estado], nombre: ESTADO_PEDIDO[p.estado] }} />{p.estado === "recibida" && <small>{contar(p.registros, "registro", "registros")}{p.porRevisar > 0 && `, ${p.porRevisar} por revisar`}</small>}</td>
            <td><div className="botones botones--fila"><Boton icono={Download} className="boton--compacto" aria-label={`Descargar la plantilla de ${p.nombre}`} onClick={() => plantilla(p)}>Plantilla</Boton><Boton icono={Copy} className="boton--compacto" aria-label={`Copiar el mensaje de ${p.nombre}`} onClick={() => mensaje(p)}>Mensaje</Boton><Boton tipo="icono" aria-label={`Editar ${p.nombre}`} title="Editar" onClick={() => poner({ ...NUEVO, ...p })}><PencilLine size={16} aria-hidden /></Boton><Boton tipo="icono" aria-label={`Quitar ${p.nombre} de las previstas`} title="Quitar de las previstas" onClick={() => cambiarEstudio((s) => ({ pedidos: s.pedidos.filter((x) => x.id !== p.id) }), `"${p.nombre}" sale de las previstas`)}><Trash2 size={16} aria-hidden /></Boton></div></td></tr>
            {copiado?.id === p.id && <tr className="tabla__ancha"><td colSpan={5}><Campo rotulo={`Mensaje de ${p.nombre}`}><textarea readOnly rows={11} value={copiado.texto} onFocus={(x) => x.target.select()} /></Campo></td></tr>}</Fragment>)}
        </tbody></table>
        {e.padron.length > 0 && <label className="casilla"><input type="checkbox" checked={conCasos} onChange={(x) => marcar(x.target.checked)} />Escribir en la plantilla los códigos del padrón que faltan en esa medición</label>}
      </>}
    </section>
  );
}
