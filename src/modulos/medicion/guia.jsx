// Los datos con que empieza un estudio. Las preguntas se escriben después, en la misma pantalla donde se cambian: Preguntas.
import { useState } from "react";
import { estudioNuevo, plural } from "../../dominio/medicion/comienzo.js";
import { hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Dialogo } from "../../ui/piezas.jsx";

export function EstudioNuevo({ base, crear, cerrar }) {
  const [b, poner] = useState({ estudio: "", uno: "", varios: null }), listo = () => crear(estudioNuevo(base(), b, hoyIso()), ["estandar", "formulario"]);
  const alEntrar = (x) => { if (x.key === "Enter" && x.target.matches("input")) { x.preventDefault(); listo(); } };
  return <Dialogo titulo="Estudio nuevo" alCerrar={cerrar} acciones={<><Boton onClick={cerrar}>Cancelar</Boton><Boton tipo="principal" onClick={listo}>Crear estudio</Boton></>}>
    <div className="estudio-nuevo" onKeyDown={alEntrar}>
      <Campo rotulo="Nombre del estudio"><input type="text" autoFocus placeholder="Satisfacción con el servicio" value={b.estudio} onChange={(x) => poner({ ...b, estudio: x.target.value })} /></Campo>
      <div className="linea linea--campos"><Campo rotulo="Se llena una vez por cada"><input type="text" placeholder="persona" value={b.uno} onChange={(x) => poner({ ...b, uno: x.target.value })} /></Campo>
        <Campo rotulo="En plural"><input type="text" placeholder="personas" value={b.varios ?? plural(b.uno)} onChange={(x) => poner({ ...b, varios: x.target.value })} /></Campo></div>
      <p className="apagado">Después se escriben las preguntas. Los indicadores se definen en cualquier momento, también con las respuestas ya cargadas.</p>
    </div></Dialogo>;
}
