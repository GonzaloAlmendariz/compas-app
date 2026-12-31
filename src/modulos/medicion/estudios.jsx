import { Combine, Download, FilePlus2, FileUp, FolderOpen, LockKeyhole, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { olvidarSinAbrir, revisarEstudio, sinAbrir } from "../../datos/almacen.js";
import { MINIMO, TIPO_CIFRADO, TIPO_ESTUDIO as TIPO, cifrar, descifrar, sePuedeCifrar } from "../../datos/cifrado.js";
import { conservarEstudio, listarEstudios, quitarEstudio, traerEstudio } from "../../datos/estudios.js";
import { enLista } from "../../dominio/medicion/estandar.js";
import { cambiosDesdeCopia, registrarCopia } from "../../dominio/medicion/entregas.js";
import { idDesde } from "../../dominio/util.js";
import { ESTUDIO_EJEMPLO, estudioInicial, estudioVacio } from "../../ejemplo/estudio.js";
import { olvidarSesion } from "../../estado/sesion.js";
import { avisar, cambiar, cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Dialogo, Resultado } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";
import { unirCopia } from "../../dominio/medicion/unir.js";
import { Union } from "./union.jsx";

const semilla = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("");

/** El estudio abierto, su copia en un archivo y los demás estudios de este navegador. */
export function Estudios({ e: vista, ir }) {
  const { indicador: _elegido, ...e } = vista; // el indicador elegido es de la pantalla, no del estudio
  const [confirmar, pedir] = useState(null), [error, ponerError] = useState(""), [otros, listar] = useState(listarEstudios), entrada = useRef(null), [perdido, ponerPerdido] = useState(sinAbrir), [union, juntar] = useState(null), segunda = useRef(null), [protegido, conClave] = useState(null);
  const copia = cambiosDesdeCopia(e), visibles = otros.filter((x) => x.id !== e.semilla);
  const registrar = () => cambiarEstudio((x) => ({ copia: registrarCopia(x, hoyIso()) })), archivo = (con) => `estudio-${idDesde(e.nombre)}-${hoyIso()}${con}.json`, sobre = () => ({ tipo: TIPO, formato: 1, estudio: e });
  const guardar = async () => { if ((await bajar(archivo(""), JSON.stringify(sobre()), "application/json")) === "listo") registrar(); };
  const guardarConClave = async (clave) => { if ((await bajar(archivo("-con-contrasena"), JSON.stringify(await cifrar(sobre(), clave)), "application/json")) === "listo") { registrar(); conClave(null); } };
  // El ejemplo se puede volver a abrir siempre. Los demás se conservan antes de abrir otro
  const pasarA = (c, sinConservar) => {
    if (!e.ejemplo && !sinConservar && !conservarEstudio(e, c.estudio.semilla === e.semilla ? `${e.semilla}-${Date.now()}` : e.semilla, new Date().toISOString())) return pedir({ ...c, lleno: true });
    olvidarSesion(); cambiar({ estudio: c.estudio }, c.texto); pedir(null); listar(listarEstudios()); if (c.ir) ir(c.ir);
  };
  const usar = { abrir: (x) => pasarA({ estudio: revisarEstudio(x.estudio), texto: `"${x.estudio.nombre}" abierto` }), unir: (x, nombre) => { const otra = revisarEstudio(x.estudio), r = unirCopia(e, otra); if (r.error) throw new Error(r.error); juntar({ archivo: nombre, otra }); } };
  const abrir = async (f, para) => {
    ponerError(""); juntar(null);
    try {
      const x = JSON.parse(await f.text());
      if (x?.tipo === TIPO_CIFRADO) return conClave({ archivo: f.name, cifrado: x, para });
      if (x?.tipo !== TIPO) throw new Error("El archivo no es un estudio de Compás");
      usar[para](x, f.name);
    } catch (x) { ponerError(`${f.name}: ${x instanceof SyntaxError ? "el archivo no es un estudio de Compás" : x.message}.`); }
  };
  const abrirConClave = async (clave) => {
    const { archivo: nombre, cifrado, para } = protegido, x = await descifrar(cifrado, clave);
    conClave(null);
    try { if (x?.tipo !== TIPO) throw new Error("el archivo no es un estudio de Compás"); usar[para](x, nombre); } catch (y) { ponerError(`${nombre}: ${y.message}.`); }
  };
  const traer = (x) => { try { pasarA({ estudio: traerEstudio(x.id), texto: `"${x.nombre}" abierto` }); } catch { ponerError(`"${x.nombre}" no se puede leer.`); } };
  return (
    <section className="bloque" aria-label="Estudio">
      <div className="bloque__titulo"><h2>Estudio</h2><p>El trabajo se guarda solo en este navegador. El archivo lleva el estándar, las fuentes y las decisiones a otro equipo, con los códigos de los casos.</p></div>
      <div className="botones">
        <Boton icono={Download} onClick={guardar}>Guardar en un archivo</Boton>
        <Boton icono={LockKeyhole} motivo={sePuedeCifrar() ? "" : "Este navegador no puede cifrar desde esta página"} onClick={() => conClave({ para: "guardar" })}>Guardar con contraseña</Boton>
        <input ref={entrada} type="file" accept=".json" hidden aria-label="Archivo de un estudio" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0], "abrir"); x.target.value = ""; }} />
        <Boton icono={FolderOpen} onClick={() => entrada.current.click()}>Abrir un archivo</Boton>
        <input ref={segunda} type="file" accept=".json" hidden aria-label="Copia para unir" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0], "unir"); x.target.value = ""; }} />
        <Boton icono={Combine} onClick={() => segunda.current.click()}>Unir otra copia</Boton>
        <Boton icono={FilePlus2} onClick={() => pasarA({ estudio: estudioInicial(semilla()), texto: "Estudio creado", ir: "estandar" })}>Crear estudio</Boton>
        <Boton icono={FileUp} onClick={() => pasarA({ estudio: estudioVacio(semilla()), texto: "Estudio creado", ir: "fuentes" })}>Crear desde una hoja</Boton>
        {!e.ejemplo && <Boton onClick={() => pasarA({ estudio: structuredClone(ESTUDIO_EJEMPLO), texto: "Ejemplo abierto" })}>Abrir el ejemplo</Boton>}
      </div>
      {!e.ejemplo && <div className="vigencia"><Resultado r={!e.copia || copia.length ? { tono: "medio", nombre: e.copia ? "Copia desactualizada" : "Sin copia" } : { tono: "bien", nombre: "Copia al día" }} /><p>{e.copia ? `Última copia en un archivo: ${fecha(e.copia.fecha)}.${copia.length ? ` Después ${copia.length > 1 || /^l[ao]s/.test(copia[0]) ? "cambiaron" : "cambió"} ${enLista(copia)}.` : ""}` : "Si se borran los datos del navegador, el estudio se pierde."}</p></div>}
      {perdido && <div className="aviso aviso--medio"><div><p>El trabajo guardado antes en este navegador no se pudo abrir. Se conserva para recuperarlo.</p><div className="botones"><Boton tipo="enlace" onClick={() => bajar(`compas-sin-abrir-${hoyIso()}.json`, perdido, "application/json")}>Descargarlo</Boton><Boton tipo="enlace" onClick={() => { olvidarSinAbrir(); ponerPerdido(null); }}>Descartarlo</Boton></div></div></div>}
      {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
      {union && <Union e={e} {...union} cerrar={() => juntar(null)} />}
      {visibles.length > 0 && <div><h3 className="subtitulo">Otros estudios en este navegador</h3><ul className="lista">{visibles.map((x) => <li key={x.id} className="lista__fila lista__fila--fija"><b>{x.nombre || "Sin nombre"}</b><span className="apagado">{contar(x.fuentes, "fuente", "fuentes")}, {fecha(x.fecha)}</span><div className="botones botones--fila"><Boton className="boton--compacto" aria-label={`Abrir ${x.nombre}`} onClick={() => traer(x)}>Abrir</Boton><Boton tipo="icono" aria-label={`Borrar ${x.nombre}`} title="Borrar de este navegador" onClick={() => pedir({ borrar: x })}><Trash2 size={16} aria-hidden /></Boton></div></li>)}</ul></div>}
      {protegido && <Clave nuevo={protegido.para === "guardar"} titulo={protegido.para === "guardar" ? "Guardar con contraseña" : protegido.archivo} cerrar={() => conClave(null)} aceptar={protegido.para === "guardar" ? guardarConClave : abrirConClave} />}
      {confirmar?.borrar && <Dialogo titulo={`Borrar "${confirmar.borrar.nombre}"`} alCerrar={() => pedir(null)} acciones={<><Boton onClick={() => pedir(null)}>Cancelar</Boton><Boton tipo="principal" onClick={() => { quitarEstudio(confirmar.borrar.id); listar(listarEstudios()); pedir(null); avisar(`"${confirmar.borrar.nombre}" borrado`); }}>Borrar estudio</Boton></>}>
        <p>Se borra de este navegador con {contar(confirmar.borrar.fuentes, "fuente", "fuentes")} y sus decisiones. No se puede deshacer.</p></Dialogo>}
      {confirmar?.lleno && <Dialogo titulo="Sin espacio en el navegador" alCerrar={() => pedir(null)} acciones={<><Boton onClick={() => pedir(null)}>Cancelar</Boton><Boton onClick={guardar}>Guardar en un archivo</Boton><Boton tipo="principal" onClick={() => pasarA(confirmar, true)}>Reemplazar</Boton></>}>
        <p>"{e.nombre}" no cabe junto a los demás. Al reemplazarlo deja de estar en este navegador. Guárdalo antes en un archivo.</p></Dialogo>}
    </section>
  );
}

/** Pide la contraseña de un archivo. Al guardar se escribe dos veces, porque un error al escribirla dejaría el archivo sin poder abrirse. */
function Clave({ nuevo, titulo, cerrar, aceptar }) {
  const [clave, poner] = useState(""), [otra, ponerOtra] = useState(""), [error, ponerError] = useState(""), [enCurso, esperar] = useState(false);
  const falta = !clave ? "Falta la contraseña" : !nuevo ? "" : [...clave].length < MINIMO ? `La contraseña necesita ${MINIMO} caracteres o más` : clave !== otra ? "Las dos contraseñas no coinciden" : "";
  const enviar = async (x) => { x?.preventDefault(); if (falta || enCurso) return; esperar(true); ponerError(""); try { await aceptar(clave); } catch (y) { ponerError(`No se pudo ${nuevo ? "guardar" : "abrir"}: ${y.message}.`); } esperar(false); };
  return (
    <Dialogo titulo={titulo} alCerrar={cerrar} acciones={<><Boton onClick={cerrar}>Cancelar</Boton><Boton tipo="principal" motivo={falta} aria-busy={enCurso} onClick={() => enviar()}>{nuevo ? "Guardar archivo" : "Abrir archivo"}</Boton></>}>
      <form className="clave" onSubmit={enviar}>
        <p>{nuevo ? "Sin la contraseña, el archivo no se puede abrir. Compás no la guarda ni puede recuperarla. Envíala por un medio distinto al del archivo." : "Este estudio está protegido con una contraseña."}</p>
        <Campo rotulo="Contraseña"><input type="password" autoComplete={nuevo ? "new-password" : "off"} autoFocus value={clave} onChange={(x) => { poner(x.target.value); ponerError(""); }} /></Campo>
        {nuevo && <Campo rotulo="Repetir la contraseña"><input type="password" autoComplete="new-password" value={otra} onChange={(x) => ponerOtra(x.target.value)} /></Campo>}
        <button type="submit" hidden />
        {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
      </form>
    </Dialogo>
  );
}
