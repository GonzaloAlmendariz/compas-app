// Cambios del formulario frente a una versión anterior: una que se descargó de aquí o el XLSForm que ya está en Kobo.
import { ArrowRight, FileUp, TriangleAlert } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { leerArchivo } from "../../../datos/kobo.js";
import { compararFormularios, formaDeHojas } from "../../../dominio/medicion/comparar-formulario.js";
import { contar, dia } from "../../../textos/formatos.js";
import { Boton } from "../../../ui/piezas.jsx";

const hora = (f) => `${dia(f)}, ${new Date(f).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false })}`, clases = { seccion: "Sección", repeticion: "Grupo que se repite" };
/** @param hojas las del formulario de hoy @param abrir (id) lleva a esa pregunta o sección, si existe */
export function Comparar({ e, hojas, abrir }) {
  const entrada = useRef(null), l = [...(e.descargas ?? [])].reverse(), [archivo, abrirlo] = useState(null), [cual, elegir] = useState(null), [falla, avisar] = useState(""), desde = cual ?? (archivo ? "archivo" : l[0]?.fecha ?? null);
  const antes = desde === "archivo" ? archivo?.hojas : l.find((x) => x.fecha === desde)?.hojas, r = useMemo(() => (antes ? compararFormularios(antes, hojas) : null), [antes, hojas]);
  const leer = async (f) => { try { const h = leerArchivo(f.name, new Uint8Array(await f.arrayBuffer())); formaDeHojas(h); abrirlo({ nombre: f.name, hojas: h }); elegir("archivo"); avisar(""); } catch (x) { avisar(`${f.name}: ${x.message}.`); } };
  const boton = <><input ref={entrada} type="file" accept=".xlsx" hidden aria-label="XLSForm para comparar" onChange={(x) => { if (x.target.files[0]) leer(x.target.files[0]); x.target.value = ""; }} /><Boton icono={FileUp} onClick={() => entrada.current.click()}>Abrir un XLSForm</Boton></>;
  return <div className="compara">
    <div className="compara__barra">{(l.length > 0 || archivo) && <label className="campo"><span>Comparar con</span><select value={desde} onChange={(x) => elegir(x.target.value)}>{archivo && <option value="archivo">{archivo.nombre}</option>}{l.map((x) => <option key={x.fecha} value={x.fecha}>Descargado el {hora(x.fecha)}</option>)}</select></label>}{boton}</div>
    {falla && <p className="falta" role="alert">{falla}</p>}
    {!r ? <p className="apagado">Todavía no hay una versión anterior. Se guarda una cada vez que se descarga el formulario. Si ya está en Kobo, descárgalo de ahí como XLSForm y ábrelo aquí.</p> : !r.total ? <p className="compara__igual" role="status">Sin cambios.</p> : <Resultado r={r} abrir={abrir} />}
  </div>;
}
function Resultado({ r, abrir }) {
  const partes = [r.nuevas.length && contar(r.nuevas.length, "nueva", "nuevas"), r.retiradas.length && contar(r.retiradas.length, "retirada", "retiradas"), r.cambian.length && `${r.cambian.length} con cambios`, r.movidas && contar(r.movidas, "cambió de lugar", "cambiaron de lugar")].filter(Boolean);
  const nombre = (x) => x.texto || x.id, ir = (x) => <Boton tipo="enlace" onClick={() => abrir(x)}>{nombre(x)}</Boton>;
  return <><p className="compara__suma" role="status">{partes.join(", ")}</p>
    {r.datos > 0 && <div className="aviso aviso--medio"><TriangleAlert size={16} aria-hidden /><p>{r.datos === 1 ? "Una pregunta deja" : `${r.datos} preguntas dejan`} de coincidir con los registros ya recogidos. Si el formulario está en uso, revisa esos cambios antes de subirlo.</p></div>}
    {r.cambian.length > 0 && <section><h3>Con cambios</h3><ul className="compara__lista">{r.cambian.map(({ a, cambios }) => <li key={a.id}><h4>{ir(a)}{clases[a.clase] && <small>{clases[a.clase]}</small>}</h4><dl>{cambios.map((c, k) => <div key={k}><dt>{c.que}{c.datos && <TriangleAlert size={14} role="img" aria-label="Afecta los registros ya recogidos"><title>Afecta los registros ya recogidos</title></TriangleAlert>}</dt><dd>{[c.antes, c.ahora].some((x) => x === undefined) ? <Valor c={c} x={c.antes ?? c.ahora} clase={c.antes === undefined ? "ins" : "del"} /> : <><Valor c={c} x={c.antes} clase="del" /><ArrowRight size={14} role="img" aria-label="pasa a" /><Valor c={c} x={c.ahora} clase="ins" /></>}</dd></div>)}</dl></li>)}</ul></section>}
    {r.nuevas.length > 0 && <section><h3>Nuevas</h3><ul className="compara__simple">{r.nuevas.map((x) => <li key={x.id}>{ir(x)}{clases[x.clase] && <small>{clases[x.clase]}</small>}</li>)}</ul></section>}
    {r.retiradas.length > 0 && <section><h3>Retiradas</h3><ul className="compara__simple">{r.retiradas.map((x) => <li key={x.id}><span>{nombre(x)}</span><small>{clases[x.clase] ?? x.id}</small></li>)}</ul></section>}
  </>;
}
const Valor = ({ c, x, clase: C }) => (x === "" ? <span className="apagado">ninguna</span> : <C>{c.codigo ? <code>{x}</code> : x}</C>);
