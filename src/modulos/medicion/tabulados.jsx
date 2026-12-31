// Tabulados: respuestas de cada pregunta, en el total y por cruce. Se ve una medición y un cruce; el archivo lleva todos.
import { Download } from "lucide-react";
import { useMemo, useState } from "react";
import { pintar, temaDe } from "../../datos/aspecto.js";
import { deTodo, hojasDeTabulados } from "../../datos/tabulados-xlsx.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { enLista } from "../../dominio/medicion/estandar.js";
import { medicionesConDatos } from "../../dominio/medicion/indicador.js";
import { POCOS } from "../../dominio/medicion/informe-panorama.js";
import { paresDe, tabular } from "../../dominio/medicion/tabulados.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { useSesion } from "../../estado/sesion.js";
import { hoyIso } from "../../textos/formatos.js";
import { Boton, Campo } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";
import { Aspecto } from "./aspecto.jsx";

const NINGUNO = "Solo el total", nombreDe = (q) => (["Se calcula", "Indicador"].includes(q.pregunta) ? q.nombre : q.pregunta);
/** l: tabulados de cada medición. x: lo que va en las notas del archivo. antes: controles propios de quien lo usa */
export function VistaTabulados({ l, x, nombre, detalle, aspecto, poner, deFicha = false, antes, inicial = null }) {
  const [cual, setCual] = useState(null), [cruce, setCruce] = useState(null);
  const T = l.find((y) => y.medicion === cual) ?? l.at(-1), cruces = [...new Set(T.columnas.map((c) => c.cruce).filter(Boolean))], por = cruce === NINGUNO ? "" : cruces.includes(cruce) ? cruce : cruces.includes(inicial) ? inicial : cruces[0] ?? "";
  const ver = T.columnas.map((c, k) => ({ ...c, k })).filter((c) => !c.cruce || c.cruce === por), cifra = (q, v) => (v === null ? "" : typeof v === "string" ? v : `${v.toFixed(1)}${q.clase === "numero" ? "" : "\u00a0%"}`);
  const descargar = () => bajar(nombre, escribirXlsx(hojasDeTabulados(l, x), (y) => pintar(y, temaDe(aspecto))), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  return (
    <div className="dos-columnas informes">
      <section className="bloque informes__previa"><div className="bloque__titulo"><h2>Vista previa</h2><p>{T.medicion}{por ? `, por ${por.toLowerCase()}` : ""}{T.fecha ? `. ${T.fecha}` : ""}</p></div>
        {deTodo(T).map((q) => <div key={q.id} className="tabulado"><h3>{nombreDe(q)}</h3>
          <div className="tabla-marco seguimiento" tabIndex={0} role="region" aria-label={nombreDe(q)}><table className="tabla"><thead><tr><th scope="col">{q.pregunta === "Indicador" ? `Indicador${q.unidad ? `, en ${q.unidad}` : ""}` : q.clase === "numero" ? `Valor${q.unidad ? `, en ${q.unidad}` : ""}` : "Respuesta"}</th>{ver.map((c) => <th key={c.k} scope="col">{c.nombre}</th>)}</tr></thead>
            <tbody>{q.filas.map((f, i) => <tr key={i}><th scope="row">{f.nombre}</th>{ver.map((c) => <td key={c.k}>{cifra(q, f.valores[c.k])}</td>)}</tr>)}<tr className="seguimiento__total"><th scope="row">Base</th>{ver.map((c) => <td key={c.k}>{q.base[c.k]}{q.base[c.k] < POCOS ? " *" : ""}</td>)}</tr></tbody></table></div>
          {(q.clase === "varias" || q.sinDato > 0 || q.noCorresponde > 0 || ver.some((c) => q.base[c.k] < POCOS)) && <p className="nota">{[q.clase === "varias" && "Se elige más de una respuesta.", q.sinDato > 0 && `Sin dato o por revisar: ${q.sinDato}.`, q.noCorresponde > 0 && `No les corresponde: ${q.noCorresponde}.`, ver.some((c) => q.base[c.k] < POCOS) && `* Menos de ${POCOS} casos.`].filter(Boolean).join(" ")}</p>}
        </div>)}
      </section>
      <div className="columna">
        <section className="bloque">
          <div className="bloque__titulo"><h2>Tabulados en Excel</h2><p>{detalle}</p></div>
          {antes}
          {l.length > 1 && <Campo rotulo="Medición a la vista"><select value={T.medicion} onChange={(y) => setCual(y.target.value)}>{l.map((y) => <option key={y.medicion}>{y.medicion}</option>)}</select></Campo>}
          {cruces.length > 0 && <Campo rotulo="Cruce a la vista"><select value={por || NINGUNO} onChange={(y) => setCruce(y.target.value)}>{cruces.map((c) => <option key={c}>{c}</option>)}<option>{NINGUNO}</option></select></Campo>}
          {T.sinPreguntar.length > 0 && <p className="apagado">{deFicha ? "Sin ninguna respuesta" : "Sin datos en esta medición"}: {enLista(T.sinPreguntar)}.</p>}
          <div className="botones"><Boton tipo="principal" icono={Download} onClick={descargar}>Descargar tabulados</Boton></div>
        </section>
        <Aspecto deFicha={deFicha} aspecto={aspecto} conLogo={deFicha} alCambiar={poner} />
      </div>
    </div>
  );
}

export function Tabulados({ estudio: e, orden }) {
  const [doble, combinar] = useSesion("tabulados.par", ""), pares = paresDe(e), par = pares.find((x) => x.id === doble) ?? null;
  const l = useMemo(() => medicionesConDatos(e).map((m) => tabular(e, orden, m.id, par)).filter(Boolean), [e, orden, par?.id]);
  return <VistaTabulados key={par?.id ?? ""} l={l} inicial={par?.nombre} antes={pares.length > 0 && <Campo rotulo="Cruce doble" nota={par ? "Se añade a los demás, también en el archivo." : undefined}><select value={par?.id ?? ""} onChange={(y) => combinar(y.target.value)}><option value="">Ninguno</option>{pares.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo>} x={{ estudio: e.nombre, ejemplo: e.ejemplo, varios: e.varios }} nombre={`tabulados-${idDesde(e.nombre)}-${hoyIso()}.xlsx`} aspecto={e.informe?.aspecto ?? {}} poner={(x) => cambiarEstudio((y) => ({ informe: { ...y.informe, aspecto: { ...y.informe?.aspecto, ...x } } }))}
    detalle="Los indicadores y las respuestas de cada pregunta, en porcentajes y en casos, con su base. El archivo lleva todas las mediciones y todos los cruces, sin códigos." />;
}
