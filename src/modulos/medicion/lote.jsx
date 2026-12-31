// Varios archivos a la vez. Los que no dejan dudas se cargan juntos. Los demás se revisan uno por uno.
import { Eye, X } from "lucide-react";
import { useMemo } from "react";
import { medicionesPara, nombreMedicion } from "../../dominio/medicion/estandar.js";
import { contar } from "../../textos/formatos.js";
import { Boton } from "../../ui/piezas.jsx";
import { motivosDelLote } from "./previa.js";

export function Lote({ e, lote, poner, cargar, revisar, cerrar }) {
  const motivos = useMemo(() => motivosDelLote(e, lote), [e, lote]), listos = lote.filter((_, k) => !motivos[k]), filas = listos.reduce((n, x) => n + x.previa.hoja.filas.length - 1, 0);
  const cambiar = (k, medicion) => poner(lote.map((x, j) => (j === k ? { ...x, previa: { ...x.previa, medicion } } : x)));
  return (
    <div className="previa" role="region" aria-label="Archivos elegidos">
      <h3>{contar(lote.length, "archivo", "archivos")}</h3><p>{listos.length ? `${contar(listos.length, "archivo listo", "archivos listos")}, con ${contar(filas, "registro", "registros")}.` : "Ningún archivo se puede cargar sin revisarlo."}{lote.length > listos.length && ` ${contar(lote.length - listos.length, "archivo necesita", "archivos necesitan")} revisión.`}</p>
      <table className="tabla tabla--apila"><thead><tr><th scope="col">Archivo</th><th scope="col">Medición</th><th scope="col" className="num">Registros</th><th scope="col">Estado</th><th scope="col"><span className="oculto">Acciones</span></th></tr></thead><tbody>
        {lote.map((x, k) => { const p = x.previa; return <tr key={`${x.archivo}|${k}`}>
          <td><b>{p?.nombre ?? x.archivo}</b>{p && <small>{x.archivo}</small>}</td>
          <td data-r="Medición">{p && (p.pedido || p.reemplaza || p.corte ? nombreMedicion(p.medicion) || "Varias" : <select aria-label={`Medición de ${x.archivo}`} value={p.medicion} onChange={(y) => cambiar(k, y.target.value)}>{!p.medicion && <option value="">Elegir</option>}{medicionesPara(e, p.medicion).map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>)}</td>
          <td data-r="Registros" className="num">{p ? p.hoja.filas.length - 1 : ""}</td>
          <td data-r="Estado">{motivos[k] ? <span className={x.error ? "tono--bajo" : "tono--medio"}>{motivos[k]}</span> : "Listo"}</td>
          <td><span className="pareja">{p && <Boton className="boton--compacto" icono={Eye} aria-label={`Revisar ${x.archivo}`} onClick={() => revisar(k)}>Revisar</Boton>}<Boton tipo="icono" aria-label={`Omitir ${x.archivo}`} title="Omitir el archivo" onClick={() => poner(lote.filter((_, j) => j !== k))}><X size={16} aria-hidden /></Boton></span></td></tr>; })}
      </tbody></table>
      <div className="botones"><Boton tipo="principal" motivo={listos.length ? "" : "Falta revisar cada archivo"} onClick={() => cargar(motivos)}>{listos.length ? `Cargar ${contar(listos.length, "archivo", "archivos")}` : "Cargar"}</Boton><Boton onClick={cerrar}>Cancelar</Boton></div>
    </div>
  );
}
