// Datos de control: lo que el formulario pide para identificar o verificar cada registro y no entra en las cuentas.
import { CONTROLES, TOMA_EL_TELEFONO, controlNuevo, controlesDe } from "../../../dominio/medicion/control.js";
import { bastaUna, enLista, nombreVariable, respuesta, saltosDe, variableDe } from "../../../dominio/medicion/estandar.js";
import { cambiarEstudio } from "../../../estado/tienda.js";

/** @param lugar { al, de } si no va en su lugar de siempre */
export const anadirControl = (clase, lugar) => { let id; cambiarEstudio((x) => { const c = { ...controlNuevo(x, clase), ...(clase === "texto" && { guarda: true }), ...lugar }; id = c.id; return { control: clase === "consentimiento" ? [c, ...controlesDe(x)] : [...controlesDe(x), c] }; }, `${CONTROLES[clase].nombre} en el formulario`); return id; };
export const soloSi = (e, v) => `Solo si ${enLista(saltosDe(v).map((c) => `${nombreVariable(variableDe(e, c.v))} es ${respuesta(e, c) || "(falta la respuesta)"}`), bastaUna(v) ? "o" : "y")}`;
const POR_ESCRITO = { texto: "text", fecha: "date", hora: "time" }, TOMA = { ubicacion: "La registra el teléfono", recorrido: "Se registra caminando con el teléfono", area: "Se registra caminando el contorno", foto: "Se toma con el teléfono", audio: "Se graba con el teléfono", video: "Se graba con el teléfono", archivo: "Se elige en el teléfono", barras: "Se lee con la cámara" };
/** Los mismos datos en la prueba de llenado. */
export const EnTelefono = ({ lista, r, responder, faltan = [] }) => lista.map((c) => <fieldset key={c.id} data-llenado={c.id} className={faltan.includes(c.id) ? "telefono__falta" : undefined}><legend>{c.pregunta || CONTROLES[c.clase].nombre}{c.obligatorio && c.clase !== "nota" && <em title="Obligatoria" aria-label=", obligatoria">*</em>}</legend>{c.ayuda && <p className="apagado">{c.ayuda}</p>}
  {c.opciones ? c.opciones.map((o) => <label key={o.valor} className="casilla"><input type="radio" name={`prueba-${c.id}`} checked={r[c.id] === o.valor} onChange={() => responder(c.id, o.valor)} /><span>{o.rotulo}</span></label>)
    : POR_ESCRITO[c.clase] ? <input type={POR_ESCRITO[c.clase]} aria-label={c.pregunta || CONTROLES[c.clase].nombre} value={r[c.id] ?? ""} onChange={(x) => responder(c.id, x.target.value)} />
      : c.clase === "confirmacion" ? <label className="casilla"><input type="checkbox" checked={r[c.id] === "OK"} onChange={(x) => responder(c.id, x.target.checked ? "OK" : undefined)} /><span>Confirmado</span></label>
      : TOMA_EL_TELEFONO.has(c.clase) ? <p className="apagado">{TOMA[c.clase]}</p> : null}</fieldset>);
