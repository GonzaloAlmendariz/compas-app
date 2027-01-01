// Varios archivos a la vez. Los que no dejan dudas se cargan juntos. Los demás se revisan uno por uno.
import { Check, Eye, X } from "lucide-react";
import { useMemo } from "react";
import { CONTINUO, medicionesPara, nombreMedicion, nombreVariable } from "../../dominio/medicion/estandar.js";
import { contar } from "../../textos/formatos.js";
import { Boton, Campo } from "../../ui/piezas.jsx";
import { alCargar, dudasDelLote, mismasDudas, motivosDelLote } from "./previa.js";

export const PREGUNTA = [["sin_confirmar", "Sin confirmar"], ["igual", "Equivalente"], ["distinta", "No equivalente"]];

export function Lote({ e, lote, poner, cargar, revisar, cerrar }) {
  const motivos = useMemo(() => motivosDelLote(e, lote), [e, lote]), listos = lote.filter((_, k) => !motivos[k]), filas = listos.reduce((n, x) => n + x.previa.hoja.filas.length - 1, 0);
  const iguales = useMemo(() => mismasDudas(e, lote), [e, lote]), dudas = useMemo(() => dudasDelLote(e, lote), [e, lote]), nuevos = listos.filter((x) => !x.previa.reemplaza), actualizan = listos.length - nuevos.length, preguntan = nuevos.filter((x) => x.previa.pregunta !== "igual" || x.previa.elegida);
  const conMedicion = !e.continuo || lote.some((x) => x.previa && x.previa.medicion !== CONTINUO), verbo = !actualizan ? "Cargar" : nuevos.length ? "Cargar y actualizar" : "Actualizar", confirmar = (g) => poner(lote.map((x, k) => (g.cuales.includes(k) ? { ...x, previa: { ...x.previa, vistas: true } } : x)));
  const cambiar = (k, medicion) => poner(lote.map((x, j) => (j === k ? { ...x, previa: { ...x.previa, medicion } } : x)));
  return (
    <div className="previa" role="region" aria-label="Archivos elegidos">
      <h3>{contar(lote.length, "archivo", "archivos")}</h3><p>{listos.length ? `${contar(listos.length, "archivo listo", "archivos listos")}, con ${contar(filas, "registro", "registros")}.` : "Ningún archivo se puede cargar sin revisarlo."}{lote.length > listos.length && ` ${contar(lote.length - listos.length, "archivo necesita", "archivos necesitan")} revisión.`}</p>
      {iguales.map((g) => <section key={g.cuales.join()} className="misma-plantilla" aria-label="Columnas por confirmar"><div><h4>{contar(g.cuales.length, "archivo tiene", "archivos tienen")} las mismas columnas</h4>
        <ul>{g.dudosas.map(({ v, columna, valores }) => <li key={v.id}>"{columna}" se usa para <b>{nombreVariable(v)}</b>.{valores.length > 0 && <small>Trae {valores.join(", ")}</small>}</li>)}
          {g.faltan && <li>Sin columna: <b>{g.faltan.preguntas.map(nombreVariable).join(", ")}</b>.<small>Columnas sin usar: {g.faltan.columnas.join(", ")}. Si alguna corresponde, ábrela en "Revisar" y lo elegido pasa a los demás.</small></li>}</ul></div>
        <Boton tipo="principal" icono={Check} onClick={() => confirmar(g)}>Confirmar en {g.cuales.length} archivos</Boton></section>)}
      <table className="tabla tabla--apila tabla--lote"><thead><tr><th scope="col">Archivo</th>{conMedicion && <th scope="col">Medición</th>}<th scope="col" className="num">Registros</th><th scope="col" className="num">Por revisar</th><th scope="col">Estado</th><th scope="col"><span className="oculto">Acciones</span></th></tr></thead><tbody>
        {lote.map((x, k) => { const p = x.previa; return <tr key={`${x.archivo}|${k}`}>
          <td><b>{p?.nombre ?? x.archivo}</b>{p && <small>{x.archivo}</small>}</td>
          {conMedicion && <td data-r="Medición">{p && (p.pedido || p.reemplaza || p.corte ? nombreMedicion(p.medicion) || "Varias" : <select aria-label={`Medición de ${x.archivo}`} value={p.medicion} onChange={(y) => cambiar(k, y.target.value)}>{!p.medicion && <option value="">Elegir</option>}{medicionesPara(e, p.medicion).map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>)}</td>}
          <td data-r="Registros" className="num">{p ? p.hoja.filas.length - 1 : ""}</td>
          <td data-r="Por revisar" className="num">{dudas[k] === null ? <span className="apagado">Sin calcular</span> : dudas[k]}</td>
          <td data-r="Estado">{motivos[k] ? <span className={x.error ? "tono--bajo" : "tono--medio"}>{motivos[k]}</span> : p.reemplaza ? <Cambia e={e} previa={p} /> : "Listo"}</td>
          <td><span className="pareja">{p && <Boton className="boton--compacto" icono={Eye} aria-label={`Revisar ${x.archivo}`} onClick={() => revisar(k)}>Revisar</Boton>}<Boton tipo="icono" aria-label={`Omitir ${x.archivo}`} title="Omitir el archivo" onClick={() => poner(lote.filter((_, j) => j !== k))}><X size={16} aria-hidden /></Boton></span></td></tr>; })}
      </tbody></table>
      {preguntan.length > 0 && <div className="rejilla rejilla--justa"><Campo rotulo="Preguntas del estudio" nota="Si la pregunta se hizo igual que en el estándar. Se puede cambiar después en cada fuente"><select value={preguntan[0].previa.pregunta} onChange={(x) => poner(lote.map((y) => (y.previa && !y.previa.reemplaza && (y.previa.pregunta !== "igual" || y.previa.elegida) ? { ...y, previa: { ...y.previa, pregunta: x.target.value, elegida: true } } : y)))}>{PREGUNTA.map(([y, t]) => <option key={y} value={y}>{t}</option>)}</select></Campo></div>}
      <div className="botones"><Boton tipo={iguales.length ? "borde" : "principal"} motivo={listos.length ? "" : "Falta revisar cada archivo"} onClick={() => cargar(motivos)}>{listos.length ? `${verbo} ${contar(listos.length, "archivo", "archivos")}` : "Cargar"}</Boton><Boton onClick={cerrar}>Cancelar</Boton></div>
    </div>
  );
}

/** Un archivo que ya se había cargado: qué trae de nuevo. */
function Cambia({ e, previa }) {
  const { f, resumen: r } = useMemo(() => alCargar(e, previa, ""), [e, previa]), que = [r.nuevas && contar(r.nuevas, "nuevo", "nuevos"), r.cambiadas && `${r.cambiadas} con cambios`].filter(Boolean).join(", ");
  return <>{que ? `Actualiza: ${que}` : "Sin cambios"}{f.nombre !== previa.nombre && <small>{f.nombre}</small>}</>;
}
