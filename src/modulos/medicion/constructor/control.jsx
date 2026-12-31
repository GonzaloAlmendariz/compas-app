// Datos de control: lo que el formulario pide para identificar o verificar cada registro y no entra en las cuentas.
import { useState } from "react";
import { ArrowDown, ArrowUp, Camera, CalendarDays, ChevronDown, ChevronRight, Clock, File, FileSignature, MapPin, MessageSquareText, Mic, Plus, Route, ScanBarcode, SquareCheckBig, SquareDashed, Trash2, Type, Video } from "lucide-react";
import { enCitas, nombreCitado } from "../../../dominio/medicion/citas.js";
import { CONTROLES, TOMA_EL_TELEFONO, conLugar, consentimientoDe, controlNuevo, controlesDe, enSuLugar, erroresDeControl, moverControl, saltosDeControl } from "../../../dominio/medicion/control.js";
import { bastaUna, enLista, nombreVariable, respuesta, saltosDe, variableDe } from "../../../dominio/medicion/estandar.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { Boton, Campo } from "../../../ui/piezas.jsx";
import { Condiciones, Menu, Ranura } from "./ranura.jsx";

const ICONO = { consentimiento: FileSignature, texto: Type, fecha: CalendarDays, hora: Clock, ubicacion: MapPin, recorrido: Route, area: SquareDashed, foto: Camera, audio: Mic, video: Video, archivo: File, barras: ScanBarcode, confirmacion: SquareCheckBig, nota: MessageSquareText };
/** @param lugar { al, de } si no va en su lugar de siempre */
export const anadirControl = (clase, lugar) => { let id; cambiarEstudio((x) => { const c = { ...controlNuevo(x, clase), ...lugar }; id = c.id; return { control: clase === "consentimiento" ? [c, ...controlesDe(x)] : [...controlesDe(x), c] }; }, `${CONTROLES[clase].nombre}: dato de control añadido`); return id; };
/** Opciones del menú de datos de control. */
export const opcionesDeControl = (e, sin = []) => Object.entries(CONTROLES).filter(([id]) => !sin.includes(id)).map(([id, c]) => ({ id, nombre: c.nombre, detalle: c.detalle, motivo: id === "consentimiento" && consentimientoDe(e) ? "Ya está en el formulario" : "" }));

/** Los que van al inicio y al final. Los demás se ven junto a su pregunta. */
export function Control({ e, abierto, abrir }) {
  const lugar = enSuLugar(e), dentro = controlesDe(e).length - lugar("inicio").length - lugar("final").length;
  return <section className="reglas control" aria-label="Datos de control"><div className="linea"><h3>Datos de control</h3>
    <Ranura rotulo="Dato de control nuevo" vacio={<><Plus size={16} aria-hidden /> Dato</>} clase="boton boton--borde boton--compacto">{(cerrar) => <Menu rotulo="Dato de control nuevo" opciones={opcionesDeControl(e)} alElegir={(c) => { cerrar(); abrir(anadirControl(c)); }} />}</Ranura></div>
    <p className="apagado">Identifican o verifican cada registro. Quedan en Kobo: no se cargan en la base ni entran en las cuentas.{dentro > 0 && ` ${dentro === 1 ? "Uno va" : `${dentro} van`} entre las preguntas.`}</p>
    {["inicio", "final"].map((al) => lugar(al).length > 0 && <div key={al}><h4>{al === "inicio" ? "Al inicio del formulario" : "Al final"}</h4><FilasDeControl e={e} lista={lugar(al)} abierto={abierto} abrir={abrir} /></div>)}
  </section>;
}
export const FilasDeControl = ({ e, lista, abierto, abrir }) => lista.length > 0 && <ul className="control__lista">{lista.map((c) => <Fila key={c.id} e={e} c={c} abierta={abierto === c.id} abrir={abrir} />)}</ul>;

export const soloSi = (e, v) => `Solo si ${enLista(saltosDe(v).map((c) => `${nombreVariable(variableDe(e, c.v))} es ${respuesta(e, c) || "(falta la respuesta)"}`), bastaUna(v) ? "o" : "y")}`;
function Fila({ e, c, abierta, abrir }) {
  const I = ICONO[c.clase], F = abierta ? ChevronDown : ChevronRight, n = CONTROLES[c.clase].nombre, poner = (x) => cambiarEstudio((y) => ({ control: y.control.map((z) => (z.id === c.id ? { ...z, ...x } : z)) }), "", `control:${c.id}:${Object.keys(x)[0]}`), saltos = saltosDeControl(e, c), [nueva] = useState(!c.pregunta.trim()), problema = c.pregunta.trim() && erroresDeControl({ ...e, control: [c] })[0];
  const lugares = [{ id: "inicio", nombre: "Al inicio" }, ...conLugar(e).map((v) => ({ id: `tras ${v.id}`, nombre: `Después de ${nombreVariable(v)}` })), { id: "final", nombre: "Al final" }], texto = c.al === "antes" || c.al === "tras" ? variableDe(e, c.de) && `${c.al === "antes" ? "antes" : "después"} de ${nombreVariable(variableDe(e, c.de))}` : c.al === "final" ? "al final" : "al inicio";
  return <li className="reactivo reactivo--control"><div className="reactivo__fila"><button type="button" className="reactivo__texto" aria-expanded={abierta} onClick={() => abrir(abierta ? null : c.id)}><I size={16} aria-hidden /><span>{enCitas(c.pregunta, (id) => nombreCitado(e, id)) || `${n} sin texto`}<small>{n}, sin cálculo{saltosDe(c).length > 0 && `. ${soloSi(e, c)}`}</small>{problema && <small className="falta">{problema}</small>}</span><F size={16} aria-hidden /></button>
    {[-1, 1].map((p) => { const r = moverControl(e, c.id, p), t = `${p < 0 ? "Subir" : "Bajar"}: ${c.pregunta || n}`; return <Boton key={p} tipo="icono" disabled={!r} title={r ? t : c.clase === "consentimiento" ? "Va antes de las preguntas" : saltosDe(c).length && p < 0 ? "Va después de la pregunta que decide si se pide" : p < 0 ? "Es el primero" : "Es el último"} aria-label={t} onClick={() => cambiarEstudio({ control: r })}>{p < 0 ? <ArrowUp size={16} aria-hidden /> : <ArrowDown size={16} aria-hidden />}</Boton>; })}</div>
    {abierta && <div className="control__detalle">
      <Campo rotulo={c.clase === "nota" ? "Texto" : "Pregunta"}><textarea rows={2} autoFocus={nueva} value={c.pregunta} onChange={(x) => poner({ pregunta: x.target.value.replace(/\n/g, " ") })} /></Campo>
      {c.clase !== "nota" && <Campo rotulo="Ayuda"><textarea rows={1} value={c.ayuda} onChange={(x) => poner({ ayuda: x.target.value.replace(/\n/g, " ") })} /></Campo>}
      {c.clase !== "consentimiento" && <p className="frase">Va <Ranura rotulo="Lugar" texto={texto} vacio="elegir lugar">{(cerrar) => <Menu e={e} rotulo="Lugar" valor={c.al === "tras" ? `tras ${c.de}` : c.al} opciones={lugares} alElegir={(id) => { cerrar(); const [al, de] = id.split(" "); cambiarEstudio((y) => ({ control: y.control.map((z) => { if (z.id !== c.id) return z; const { de: _, ...w } = z; return { ...w, al, ...(de && { de }), ...(al === "inicio" && { si: undefined, ademas: undefined, abren: undefined }) }; }) }), "Lugar cambiado"); }} />}</Ranura>{saltos.length > 0 && <> y se pide <Condiciones e={e} de={c} saltos={saltos} rotulo={`Condición de ${c.pregunta || n}`} alCambiar={({ si, ademas, abren }) => poner({ si, ademas, abren })} /></>}.</p>}
      <div className="linea">{c.clase !== "nota" && c.clase !== "consentimiento" ? <label className="casilla"><input type="checkbox" checked={Boolean(c.obligatorio)} onChange={(x) => poner({ obligatorio: x.target.checked })} /><span>Obligatorio</span></label> : <span />}
        <Boton tipo="enlace" icono={Trash2} onClick={() => { abrir(null); cambiarEstudio((x) => ({ control: x.control.filter((y) => y.id !== c.id) }), `${n}: dato de control retirado`); }}>Retirar</Boton></div>
    </div>}</li>;
}

const POR_ESCRITO = { texto: "text", fecha: "date", hora: "time" }, TOMA = { ubicacion: "La registra el teléfono", recorrido: "Se registra caminando con el teléfono", area: "Se registra caminando el contorno", foto: "Se toma con el teléfono", audio: "Se graba con el teléfono", video: "Se graba con el teléfono", archivo: "Se elige en el teléfono", barras: "Se lee con la cámara" };
/** Los mismos datos en la prueba de llenado. */
export const EnTelefono = ({ lista, r, responder }) => lista.map((c) => <fieldset key={c.id} data-llenado={c.id}><legend>{c.pregunta || CONTROLES[c.clase].nombre}</legend>{c.ayuda && <p className="apagado">{c.ayuda}</p>}
  {c.opciones ? c.opciones.map((o) => <label key={o.valor} className="casilla"><input type="radio" name={`prueba-${c.id}`} checked={r[c.id] === o.valor} onChange={() => responder(c.id, o.valor)} /><span>{o.rotulo}</span></label>)
    : POR_ESCRITO[c.clase] ? <input type={POR_ESCRITO[c.clase]} aria-label={c.pregunta || CONTROLES[c.clase].nombre} value={r[c.id] ?? ""} onChange={(x) => responder(c.id, x.target.value)} />
      : c.clase === "confirmacion" ? <label className="casilla"><input type="checkbox" checked={r[c.id] === "OK"} onChange={(x) => responder(c.id, x.target.checked ? "OK" : undefined)} /><span>Confirmado</span></label>
      : TOMA_EL_TELEFONO.has(c.clase) ? <p className="apagado">{TOMA[c.clase]}</p> : null}</fieldset>);
