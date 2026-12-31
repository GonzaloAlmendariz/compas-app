// Formulario que resulta de los indicadores: orden y texto de las preguntas, prueba de llenado y XLSForm.
import { ArrowDown, ArrowUp, Download } from "lucide-react";
import { useState } from "react";
import { descargar } from "../../src/datos/descargas.js";
import { escribirXlsx } from "../../src/datos/xlsx.js";
import { hoyIso } from "../../src/textos/formatos.js";
import { cumple, entra, errores, falta, motivoMover, suma, usos, valor, variable, xlsform } from "./modelo.js";
import { EditorVariable, dec } from "./partes.jsx";
import { Boton, Numero, Segmentado, formula } from "./piezas.jsx";
import { ICONO, NuevaVariable } from "./vistas.jsx";

const CARA = [{ id: "llenado", nombre: "Prueba de llenado" }, { id: "archivo", nombre: "XLSForm" }];
export function Formulario({ e, sel, acciones: a }) {
  const u = usos(e), dentro = e.variables.filter((v) => u.get(v.id).length), fuera = e.variables.filter((v) => !u.get(v.id).length), [cara, ver] = useState("llenado"), [r, poner] = useState({}), malos = errores(e);
  const hojas = xlsform(e, e.titulo, hoyIso().replaceAll("-", ""));
  const bajar = async () => { const x = await descargar("formulario-agua.xlsx", escribirXlsx(hojas)); if (x === "no") a.avisar("Esta vista no permite descargar archivos."); else if (x === "listo") a.avisar("Descarga enviada: formulario-agua.xlsx"); };
  const fila = (v) => { const I = ICONO[v.clase], abierta = sel?.id === v.id, k = e.variables.indexOf(v);
    return <li key={v.id} className={abierta ? "pregunta pregunta--abierta" : "pregunta"}>
      <div className="pregunta__fila"><button type="button" aria-expanded={abierta} onClick={() => a.elegir(abierta ? null : { tipo: "v", id: v.id })}><I size={16} aria-hidden /><span>{v.clase === "calculada" ? v.nombre : v.pregunta || "Sin pregunta"}<small>{v.clase === "calculada" ? `Calculada: ${formula(e, v)}` : v.si ? `Solo si ${variable(e, v.si.v).nombre} es ${v.si.vals.map((x) => variable(e, v.si.v).opciones.find((y) => y.valor === x)?.rotulo).join(" o ") || "(falta la respuesta)"}` : u.get(v.id).map((x) => x.nombre).join(", ") || "Sin uso"}</small></span></button>
        {[-1, 1].map((p) => { const m = motivoMover(e, v.id, p); return <Boton key={p} tipo="icono" motivo={m} aria-label={`${p < 0 ? "Subir" : "Bajar"} ${v.nombre}`} onClick={() => a.cambiar((x) => { const l = [...x.variables]; [l[k], l[k + p]] = [l[k + p], l[k]]; return { ...x, variables: l }; })}>{p < 0 ? <ArrowUp size={16} aria-hidden /> : <ArrowDown size={16} aria-hidden />}</Boton>; })}</div>
      {abierta && <EditorVariable e={e} v={v} acciones={a} />}</li>; };
  return <section className="formulario" aria-label="Formulario">
    <div className="formulario__lista"><header><h2>Preguntas</h2><NuevaVariable a={a} /></header><ol>{dentro.map(fila)}</ol>
      {fuera.length > 0 && <><h3>Fuera del formulario</h3><p className="nota">Ningún indicador ni cruce las usa.</p><ol>{fuera.map(fila)}</ol></>}</div>
    <div className="formulario__cara"><header><Segmentado rotulo="Cara del formulario" opciones={CARA} valor={cara} alElegir={ver} /><Boton tipo="principal" icono={Download} motivo={malos[0]} onClick={bajar}>Descargar XLSForm</Boton></header>
      {malos.length > 0 && <ul className="pendientes">{malos.map((m) => <li key={m}>{m}.</li>)}</ul>}
      {cara === "llenado" ? <div className="llenado"><Telefono e={e} vs={dentro} r={r} poner={poner} /><Efecto e={e} r={r} limpiar={() => poner({})} /></div>
        : hojas.map((h) => <div key={h.nombre} className="hoja-calculo" tabIndex={0} role="region" aria-label={`Hoja ${h.nombre}`}><h3><code>{h.nombre}</code></h3><table><thead><tr>{h.filas[0].map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{h.filas.slice(1).map((f, k) => <tr key={k}>{f.map((c, n) => <td key={n}>{c}</td>)}</tr>)}</tbody></table></div>)}
    </div>
  </section>;
}
function Telefono({ e, vs, r, poner }) {
  const visibles = vs.filter((v) => v.clase !== "calculada" && (!v.si || cumple(e, r, v.si) === true));
  return <div className="telefono"><h3>{e.titulo}</h3>{visibles.map((v) => <fieldset key={v.id}><legend>{v.pregunta || "Sin pregunta"}</legend>{v.ayuda && <p className="nota">{v.ayuda}</p>}
    {v.clase === "opciones" ? v.opciones.map((o) => <label key={o.valor} className="casilla"><input type="radio" name={`p-${v.id}`} checked={r[v.id] === o.valor} onChange={() => poner({ ...r, [v.id]: o.valor })} /><span>{o.rotulo || "Sin texto"}</span></label>)
      : v.clase === "entero" ? <><Numero aria-label={v.pregunta} valor={r[v.id]} alCambiar={(n) => poner({ ...r, [v.id]: n })} />{typeof r[v.id] === "number" && (r[v.id] < v.minimo || r[v.id] > v.maximo) && <p className="pendiente">Escribe un número entero de {v.minimo} a {v.maximo}.</p>}</>
        : <input type="text" aria-label={v.pregunta} value={r[v.id] ?? ""} onChange={(x) => poner({ ...r, [v.id]: x.target.value })} />}</fieldset>)}</div>;
}
function Efecto({ e, r, limpiar }) {
  const estado = (i) => { if (falta(e, i)) return ["pendiente", "Indicador incompleto"]; const b = entra(e, r, i); if (b === false) return ["fuera", "Fuera de la base"];
    if (i.tipo !== "porcentaje") { const x = valor(e, r, i.num); return b === null || x.estado !== "dato" ? ["falta", "Falta dato"] : ["si", dec(x.x)]; }
    const s = suma(e, r, i); return b === null || s === null ? ["falta", "Falta dato"] : s ? ["si", "Suma"] : ["no", "No suma"]; };
  return <div className="efecto"><h3>Efecto de este registro</h3><ul>{e.indicadores.map((i) => { const [c, t] = estado(i); return <li key={i.id}><span>{i.nombre || "Indicador sin nombre"}</span><b className={`estado estado--${c}`}>{t}</b></li>; })}</ul><Boton tipo="enlace" onClick={limpiar}>Vaciar respuestas</Boton></div>;
}
