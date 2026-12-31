// Formulario que resulta de los indicadores: orden y texto de las preguntas, prueba de llenado y XLSForm.
import { ArrowDown, ArrowUp, Download } from "lucide-react";
import { escribirXlsx } from "../../../datos/xlsx.js";
import { motivoMover } from "../../../dominio/medicion/editar.js";
import { cifraEnTexto, faltaEn, nombreIndicador, nombreVariable, respuesta, usos, variableDe } from "../../../dominio/medicion/estandar.js";
import { cumple, papel, valorDe } from "../../../dominio/medicion/evaluar.js";
import { xlsform } from "../../../dominio/medicion/xlsform.js";
import { idDesde } from "../../../dominio/util.js";
import { useSesion } from "../../../estado/sesion.js";
import { hoyIso } from "../../../textos/formatos.js";
import { Boton, CampoNumero, cx } from "../../../ui/piezas.jsx";
import { Segmentado } from "../../../ui/segmentado.jsx";
import { bajar } from "../../descargas.jsx";
import { EditorVariable } from "./editores.jsx";
import { ICONO, NuevaVariable } from "./mapa.jsx";
import { formula } from "./ranura.jsx";

const CARAS = [{ id: "llenado", nombre: "Prueba de llenado" }, { id: "archivo", nombre: "XLSForm" }];

export function Formulario({ e, errores, sel, acciones: a }) {
  const u = usos(e), dentro = e.variables.filter((v) => u.get(v.id).length), fuera = e.variables.filter((v) => !u.get(v.id).length);
  const [cara, ver] = useSesion("formulario.cara", "llenado", true), [r, poner] = useSesion("formulario.prueba", {});
  const hojas = errores.length ? null : xlsform(e, hoyIso().replaceAll("-", ""));
  return <div className="constructor__formulario">
    <section aria-label="Preguntas"><header><h2>Preguntas</h2><NuevaVariable e={e} a={a} /></header>
      <ol>{dentro.map((v) => <Pregunta key={v.id} e={e} v={v} abierta={sel?.id === v.id} usos={u.get(v.id)} acciones={a} />)}</ol>
      {fuera.length > 0 && <><h3>Fuera del formulario</h3><p className="apagado">Ningún indicador ni cruce las usa.</p><ol>{fuera.map((v) => <Pregunta key={v.id} e={e} v={v} abierta={sel?.id === v.id} usos={[]} acciones={a} />)}</ol></>}</section>
    <section aria-label="Formulario de Kobo"><header><Segmentado rotulo="Vista del formulario" opciones={CARAS} valor={cara} alElegir={ver} /><Boton tipo="principal" icono={Download} motivo={errores[0] && `${errores[0].texto}.`} onClick={() => bajar(`formulario-${idDesde(e.nombre)}.xlsx`, escribirXlsx(hojas))}>Descargar XLSForm</Boton></header>
      {cara === "llenado" ? <div className="llenado"><Telefono e={e} preguntas={dentro} r={r} poner={poner} /><Papeles e={e} r={r} limpiar={() => poner({})} /></div>
        : !hojas ? <ul className="errores">{errores.map((x) => <li key={x.texto}>{x.texto}.</li>)}</ul>
          : hojas.map((h) => <div key={h.nombre} className="tabla-caja tabla-caja--libre hoja-xls" tabIndex={0} role="region" aria-label={`Hoja ${h.nombre}`}><h3><code>{h.nombre}</code></h3><table className="tabla tabla--codigo"><thead><tr>{h.filas[0].map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{h.filas.slice(1).map((f, k) => <tr key={k}>{f.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>)}
    </section>
  </div>;
}

function Pregunta({ e, v, abierta, usos: u, acciones: a }) {
  const I = ICONO[v.clase], apoyo = v.clase === "calculada" ? `Calculada: ${formula(e, v)}` : v.si ? `Solo si ${nombreVariable(variableDe(e, v.si.v))} es ${respuesta(e, v.si) || "(falta la respuesta)"}` : u.map((x) => x.nombre).join(", ") || "Sin uso";
  return <li className={cx("reactivo", abierta && "reactivo--abierto")}>
    <div className="reactivo__fila"><button type="button" className="reactivo__texto" aria-expanded={abierta} onClick={() => a.elegir(abierta ? null : { tipo: "v", id: v.id })}><I size={16} aria-hidden /><span>{v.clase === "calculada" ? nombreVariable(v) : v.pregunta || "Sin pregunta"}<small>{apoyo}</small></span></button>
      {[-1, 1].map((p) => { const m = motivoMover(e, v.id, p), t = `${p < 0 ? "Subir" : "Bajar"} ${nombreVariable(v)}`; return <Boton key={p} tipo="icono" disabled={Boolean(m)} title={m || t} aria-label={t} onClick={() => a.mover(v.id, p)}>{p < 0 ? <ArrowUp size={16} aria-hidden /> : <ArrowDown size={16} aria-hidden />}</Boton>; })}</div>
    {abierta && <EditorVariable e={e} v={v} acciones={a} />}</li>;
}

/** El registro de prueba, con la forma de uno ya llevado al estándar. */
const registro = (r) => ({ codigo: "prueba", valores: r });
function Telefono({ e, preguntas, r, poner }) {
  const visibles = preguntas.filter((v) => v.clase !== "calculada" && (!v.si || cumple(e, registro(r), v.si) === true)), responder = (id, x) => poner({ ...r, [id]: x });
  return <div className="telefono" role="group" aria-label="Prueba de llenado"><h3>{e.nombre}</h3>{visibles.map((v) => <fieldset key={v.id}><legend>{v.pregunta || "Sin pregunta"}</legend>{v.ayuda && <p className="apagado">{v.ayuda}</p>}
    {v.clase === "opciones" ? v.opciones.map((o) => <label key={o.valor} className="casilla"><input type="radio" name={`prueba-${v.id}`} checked={r[v.id] === o.valor} onChange={() => responder(v.id, o.valor)} /><span>{o.rotulo || "Sin texto"}</span></label>)
      : v.clase === "entero" ? <><CampoNumero aria-label={v.pregunta || nombreVariable(v)} valor={r[v.id]} alCambiar={(n) => responder(v.id, n)} unidad={v.unidad} />{typeof r[v.id] === "number" && (!Number.isInteger(r[v.id]) || r[v.id] < v.minimo || r[v.id] > v.maximo) && <p className="falta">Escribe un número entero de {v.minimo} a {v.maximo}.</p>}</>
        : <input type="text" aria-label={v.pregunta || nombreVariable(v)} value={r[v.id] ?? ""} onChange={(x) => responder(v.id, x.target.value)} />}</fieldset>)}</div>;
}
const PAPEL = { suma: ["si", "Suma"], no: ["no", "Está en la base y no suma"], fuera: ["no", "Fuera de la base"], revisar: ["falta", "Falta un dato"] };
/** Lo que haría este registro en cada indicador. */
function Papeles({ e, r, limpiar }) {
  const de = (i) => { if (faltaEn(e, i)) return ["pendiente", "Indicador incompleto"]; const p = papel(e, registro(r), i); if (p !== "valor") return PAPEL[p]; const x = [i.num, i.tipo === "razon" && i.den].filter(Boolean).map((id) => cifraEnTexto(i, valorDe(e, registro(r), id).x)); return ["si", i.tipo === "razon" ? `Suma ${x[0]} y ${x[1]}` : `Aporta ${x[0]}`]; };
  return <div className="papeles"><h3>Efecto de este registro</h3><ul>{e.indicadores.map((i) => { const [c, t] = de(i); return <li key={i.id}><span>{nombreIndicador(i)}</span><b className={`papel papel--${c}`}>{t}</b></li>; })}</ul><Boton tipo="enlace" onClick={limpiar}>Vaciar respuestas</Boton></div>;
}
