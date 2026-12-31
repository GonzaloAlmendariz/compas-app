import { useState } from "react";
import { MINIMO } from "../datos/cifrado.js";
import { Boton, Campo, Dialogo } from "./piezas.jsx";

/** Pide la contraseña de un archivo. Al guardar se escribe dos veces, porque un error al escribirla dejaría el archivo sin poder abrirse. */
export function Clave({ nuevo, titulo, que = "Este estudio está protegido", cerrar, aceptar }) {
  const [clave, poner] = useState(""), [otra, ponerOtra] = useState(""), [error, ponerError] = useState(""), [enCurso, esperar] = useState(false);
  const falta = !clave ? "Falta la contraseña" : !nuevo ? "" : [...clave].length < MINIMO ? `La contraseña necesita ${MINIMO} caracteres o más` : clave !== otra ? "Las dos contraseñas no coinciden" : "";
  const enviar = async (x) => { x?.preventDefault(); if (falta || enCurso) return; esperar(true); ponerError(""); try { await aceptar(clave); } catch (y) { ponerError(`No se pudo ${nuevo ? "guardar" : "abrir"}: ${y.message}.`); } esperar(false); };
  return (
    <Dialogo titulo={titulo} alCerrar={cerrar} acciones={<><Boton onClick={cerrar}>Cancelar</Boton><Boton tipo="principal" motivo={falta} aria-busy={enCurso} onClick={() => enviar()}>{nuevo ? "Guardar archivo" : "Abrir archivo"}</Boton></>}>
      <form className="clave" onSubmit={enviar}>
        <p>{nuevo ? "Sin la contraseña, el archivo no se puede abrir. Compás no la guarda ni puede recuperarla. Envíala por un medio distinto al del archivo." : `${que} con una contraseña.`}</p>
        <Campo rotulo="Contraseña"><input type="password" autoComplete={nuevo ? "new-password" : "off"} autoFocus value={clave} onChange={(x) => { poner(x.target.value); ponerError(""); }} /></Campo>
        {nuevo && <Campo rotulo="Repetir la contraseña"><input type="password" autoComplete="new-password" value={otra} onChange={(x) => ponerOtra(x.target.value)} /></Campo>}
        <button type="submit" hidden />
        {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
      </form>
    </Dialogo>
  );
}
