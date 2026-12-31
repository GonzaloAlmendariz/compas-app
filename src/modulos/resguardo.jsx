import { ESTE } from "../textos/lugar.js";
import { Download, FolderOpen, House, Undo2 } from "lucide-react";
import { Component } from "react";
import { TIPO_ESTUDIO } from "../datos/cifrado.js";
import { conservarEstudio } from "../datos/estudios.js";
import { idDesde } from "../dominio/util.js";
import { ESTUDIO_EJEMPLO } from "../ejemplo/estudio.js";
import { olvidarSesion } from "../estado/sesion.js";
import { ENCARGO, cambiar, deshacer, leerEstado } from "../estado/tienda.js";
import { hoyIso } from "../textos/formatos.js";
import { Boton } from "../ui/piezas.jsx";
import { bajar } from "./descargas.jsx";

/** Si una pantalla falla al dibujarse, muestra qué hacer en lugar de una página en blanco. No borra nada. clave: al cambiar, se intenta otra vez. */
export class Resguardo extends Component {
  state = { error: null, lleno: false };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidUpdate(antes) { if (this.state.error && (antes.clave !== this.props.clave || antes.datos !== this.props.datos)) this.setState({ error: null }); }
  render() {
    const { error } = this.state; if (!error) return this.props.children;
    const { pila, trabajo } = leerEstado(), e = trabajo.estudio, otra = () => this.setState({ error: null }), copia = () => bajar(`estudio-${idDesde(e.nombre ?? "")}-${hoyIso()}.json`, JSON.stringify({ tipo: TIPO_ESTUDIO, formato: 1, estudio: e }), "application/json");
    const apartar = () => { if (e.ejemplo || conservarEstudio(e, e.semilla, new Date().toISOString())) { olvidarSesion(); cambiar({ estudio: structuredClone(ESTUDIO_EJEMPLO) }, "Estudio de ejemplo abierto"); location.hash = "#inicio"; otra(); } else this.setState({ lleno: true }); };
    return (
      <div className="vista" role="alert">
        <h1>No se pudo mostrar esta pantalla</h1>
        <p>El trabajo sigue guardado en {ESTE}. Antes de continuar, guarda una copia en un archivo.</p>
        <div className="botones"><Boton icono={Download} tipo="principal" onClick={copia}>Guardar una copia</Boton>
          {pila.length > 0 && <Boton icono={Undo2} onClick={() => { deshacer(); otra(); }}>Deshacer el último cambio</Boton>}
          {!ENCARGO && !this.props.raiz && <Boton icono={House} onClick={() => { location.hash = "#inicio"; }}>Ir a Inicio</Boton>}
          {!ENCARGO && this.props.raiz && <Boton icono={FolderOpen} onClick={apartar}>Abrir el estudio de ejemplo</Boton>}</div>
        {!ENCARGO && this.props.raiz && <p className="apagado">{this.state.lleno ? "No hay espacio en el navegador para conservar el estudio actual, así que no se abrió otro." : "El estudio actual queda en la lista de estudios de Inicio."}</p>}
        <details><summary>Detalle técnico</summary><p className="apagado">{String(error?.message ?? error)}</p></details>
      </div>
    );
  }
}
