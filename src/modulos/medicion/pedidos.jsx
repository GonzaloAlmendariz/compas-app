import { Copy, Download, Plus, Trash2 } from "lucide-react";
import { Fragment, useState } from "react";
import { hojasDePlantilla } from "../../datos/plantilla.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { MEDICIONES, nombreMedicion } from "../../dominio/medicion/estandar.js";
import { ESTADO_PEDIDO, agregarPedido, casosParaPlantilla, faltaEnPedido, mensajeDe } from "../../dominio/medicion/pedidos.js";
import { idDesde } from "../../dominio/util.js";
import { useSesion } from "../../estado/sesion.js";
import { avisar, cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha } from "../../textos/formatos.js";
import { Boton, Campo, Resultado } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";

const TONO = { recibida: "bien", pendiente: "incompleto", vencida: "medio" }, NUEVO = { nombre: "", responsable: "", medicion: "base", limite: "" };

/** Lo que otras personas tienen que entregar. Reciben una plantilla de Excel y no necesitan la app. */
export function Pedidos({ e, orden, pedidos }) {
  const [nuevo, poner] = useSesion("fuentes.pedido", null), [conCasos, marcar] = useState(true), [copiado, copiar] = useState(null);
  const falta = nuevo ? faltaEnPedido(e, nuevo) : "", recibidas = pedidos.filter((p) => p.estado === "recibida").length;
  const plantilla = (p) => bajar(`plantilla-${idDesde(p.nombre)}-${p.medicion}.xlsx`, escribirXlsx(hojasDePlantilla(e, p, conCasos ? casosParaPlantilla(e, orden, p.medicion) : [])));
  const mensaje = async (p) => { const t = mensajeDe(e, p, fecha); try { await navigator.clipboard.writeText(t); avisar("Mensaje copiado"); copiar(null); } catch { copiar({ id: p.id, texto: t }); } };
  return (
    <section className="bloque" aria-label="Fuentes previstas">
      <div className="bloque__titulo bloque__titulo--accion"><div><h2>Fuentes previstas</h2><p>{pedidos.length ? `${recibidas} de ${contar(pedidos.length, "recibida", "recibidas")}` : "Cada responsable recibe una plantilla de Excel con las preguntas del estándar. Al devolverla, sus columnas ya están emparejadas."}</p></div>
        {!nuevo && <Boton icono={Plus} onClick={() => poner(NUEVO)}>Agregar fuente prevista</Boton>}</div>
      {nuevo && <form className="pedido-nuevo" onSubmit={(x) => { x.preventDefault(); if (falta) return; cambiarEstudio((s) => agregarPedido(s, nuevo), `Fuente prevista: ${nuevo.nombre.trim()}`); poner(null); }}>
        <div className="rejilla rejilla--justa">
          <Campo rotulo="Fuente"><input type="text" autoFocus value={nuevo.nombre} onChange={(x) => poner({ ...nuevo, nombre: x.target.value })} /></Campo>
          <Campo rotulo="Responsable"><input type="text" value={nuevo.responsable} onChange={(x) => poner({ ...nuevo, responsable: x.target.value })} /></Campo>
          <Campo rotulo="Medición"><select value={nuevo.medicion} onChange={(x) => poner({ ...nuevo, medicion: x.target.value })}>{MEDICIONES.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></Campo>
          <Campo rotulo="Fecha límite"><input type="date" value={nuevo.limite} onChange={(x) => poner({ ...nuevo, limite: x.target.value })} /></Campo>
        </div>
        <div className="botones"><Boton type="submit" tipo="principal" motivo={falta}>Agregar</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div>
      </form>}
      {pedidos.length > 0 && <>
        <table className="tabla tabla--apila tabla--pedidos"><thead><tr><th scope="col">Fuente</th><th scope="col">Responsable</th><th scope="col">Fecha límite</th><th scope="col">Estado</th><th scope="col"><span className="oculto">Acciones</span></th></tr></thead><tbody>
          {pedidos.map((p) => <Fragment key={p.id}><tr><td><b>{p.nombre}</b><small>{nombreMedicion(p.medicion)}</small></td><td data-r="Responsable">{p.responsable}</td><td data-r="Fecha límite">{fecha(p.limite) || <span className="apagado">Sin fecha</span>}</td>
            <td data-r="Estado"><Resultado r={{ tono: TONO[p.estado], nombre: ESTADO_PEDIDO[p.estado] }} />{p.estado === "recibida" && <small>{contar(p.registros, "registro", "registros")}{p.porRevisar > 0 && `, ${p.porRevisar} por revisar`}</small>}</td>
            <td><div className="botones botones--fila"><Boton icono={Download} className="boton--compacto" aria-label={`Descargar la plantilla de ${p.nombre}`} onClick={() => plantilla(p)}>Plantilla</Boton><Boton icono={Copy} className="boton--compacto" aria-label={`Copiar el mensaje para ${p.responsable}`} onClick={() => mensaje(p)}>Mensaje</Boton><Boton tipo="icono" aria-label={`Quitar ${p.nombre} de las previstas`} title="Quitar de las previstas" onClick={() => cambiarEstudio((s) => ({ pedidos: s.pedidos.filter((x) => x.id !== p.id) }), `"${p.nombre}" sale de las previstas`)}><Trash2 size={16} aria-hidden /></Boton></div></td></tr>
            {copiado?.id === p.id && <tr className="tabla__ancha"><td colSpan={5}><Campo rotulo={`Mensaje para ${p.responsable}`}><textarea readOnly rows={11} value={copiado.texto} onFocus={(x) => x.target.select()} /></Campo></td></tr>}</Fragment>)}
        </tbody></table>
        {e.padron.length > 0 && <label className="casilla"><input type="checkbox" checked={conCasos} onChange={(x) => marcar(x.target.checked)} />Escribir en la plantilla los códigos del padrón que faltan en esa medición</label>}
      </>}
    </section>
  );
}
