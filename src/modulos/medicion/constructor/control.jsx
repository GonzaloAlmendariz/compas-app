// Datos de control: lo que el formulario pide para identificar o verificar cada registro y no entra en las cuentas.
import { ArrowDown, ArrowUp, Camera, CalendarDays, FileSignature, MapPin, MessageSquareText, Plus, Trash2, Type } from "lucide-react";
import { CONTROLES, consentimientoDe, controlNuevo, controlesDe, moverControl } from "../../../dominio/medicion/control.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { Boton, Campo } from "../../../ui/piezas.jsx";
import { Menu, Ranura } from "./ranura.jsx";

const ICONO = { consentimiento: FileSignature, fecha: CalendarDays, ubicacion: MapPin, foto: Camera, texto: Type, nota: MessageSquareText };
export function Control({ e }) {
  const poner = (id, c) => cambiarEstudio((x) => ({ control: x.control.map((y) => (y.id === id ? { ...y, ...c } : y)) }), "", `control:${id}:${Object.keys(c)[0]}`), hay = Boolean(consentimientoDe(e));
  const anadir = (clase) => cambiarEstudio((x) => ({ control: clase === "consentimiento" ? [controlNuevo(x, clase), ...controlesDe(x)] : [...controlesDe(x), controlNuevo(x, clase)] }), `${CONTROLES[clase].nombre}: dato de control añadido`);
  return <section className="reglas control" aria-label="Datos de control"><div className="linea"><h3>Datos de control</h3>
    <Ranura rotulo="Dato de control nuevo" vacio={<><Plus size={16} aria-hidden /> Dato</>} clase="boton boton--borde boton--compacto">{(cerrar) => <Menu rotulo="Dato de control nuevo" opciones={Object.entries(CONTROLES).map(([id, c]) => ({ id, nombre: c.nombre, detalle: c.detalle, motivo: id === "consentimiento" && hay ? "Ya está en el formulario" : "" }))} alElegir={(c) => { cerrar(); anadir(c); }} />}</Ranura></div>
    <p className="apagado">Identifican o verifican cada registro. Quedan en Kobo: no se cargan en la base ni entran en las cuentas.</p>
    {["inicio", "final"].map((al) => { const l = controlesDe(e, al); return l.length > 0 && <div key={al}><h4>{al === "inicio" ? "Al inicio del formulario" : "Al final"}</h4><ul>{l.map((c) => { const I = ICONO[c.clase], n = CONTROLES[c.clase].nombre; return <li key={c.id} className="regla control__fila">
      <div className="control__cabeza"><I size={16} aria-hidden /><b>{n}</b>{[-1, 1].map((p) => { const r = moverControl(e, c.id, p), t = `${p < 0 ? "Subir" : "Bajar"}: ${c.pregunta || n}`; return <Boton key={p} tipo="icono" disabled={!r} title={r ? t : c.clase === "consentimiento" && p > 0 ? "Va antes de las preguntas" : p < 0 ? "Es el primero" : "Es el último"} aria-label={t} onClick={() => cambiarEstudio({ control: r })}>{p < 0 ? <ArrowUp size={16} aria-hidden /> : <ArrowDown size={16} aria-hidden />}</Boton>; })}
        <Boton tipo="icono" title="Retirar" aria-label={`Retirar: ${c.pregunta || n}`} onClick={() => cambiarEstudio((x) => ({ control: x.control.filter((y) => y.id !== c.id) }), `${n}: dato de control retirado`)}><Trash2 size={16} aria-hidden /></Boton></div>
      <Campo rotulo={c.clase === "nota" ? "Texto" : "Pregunta"}><textarea rows={c.clase === "nota" ? 2 : 1} value={c.pregunta} onChange={(x) => poner(c.id, { pregunta: x.target.value.replace(/\n/g, " ") })} /></Campo>
      {c.clase !== "nota" && c.clase !== "consentimiento" && <label className="casilla"><input type="checkbox" checked={Boolean(c.obligatorio)} onChange={(x) => poner(c.id, { obligatorio: x.target.checked })} /><span>Obligatorio</span></label>}</li>; })}</ul></div>; })}
  </section>;
}

/** Los mismos datos en la prueba de llenado. */
export const EnTelefono = ({ lista, r, responder }) => lista.map((c) => <fieldset key={c.id}><legend>{c.pregunta || CONTROLES[c.clase].nombre}</legend>{c.ayuda && <p className="apagado">{c.ayuda}</p>}
  {c.opciones ? c.opciones.map((o) => <label key={o.valor} className="casilla"><input type="radio" name={`prueba-${c.id}`} checked={r[c.id] === o.valor} onChange={() => responder(c.id, o.valor)} /><span>{o.rotulo}</span></label>)
    : c.clase === "texto" || c.clase === "fecha" ? <input type={c.clase === "fecha" ? "date" : "text"} aria-label={c.pregunta || CONTROLES[c.clase].nombre} value={r[c.id] ?? ""} onChange={(x) => responder(c.id, x.target.value)} />
      : c.clase === "nota" ? null : <p className="apagado">{c.clase === "foto" ? "Se toma con el teléfono" : "La registra el teléfono"}</p>}</fieldset>);
