import { Combine, Download, FilePlus2, FileUp, FolderOpen, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { olvidarSinAbrir, revisarEstudio, sinAbrir } from "../../datos/almacen.js";
import { conservarEstudio, listarEstudios, quitarEstudio, traerEstudio } from "../../datos/estudios.js";
import { enLista } from "../../dominio/medicion/estandar.js";
import { cambiosDesdeCopia, registrarCopia } from "../../dominio/medicion/entregas.js";
import { idDesde } from "../../dominio/util.js";
import { ESTUDIO_EJEMPLO, estudioInicial, estudioVacio } from "../../ejemplo/estudio.js";
import { olvidarSesion } from "../../estado/sesion.js";
import { avisar, cambiar, cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Dialogo, Resultado } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";
import { unirCopia } from "../../dominio/medicion/unir.js";
import { Union } from "./union.jsx";

const TIPO = "compas-estudio", semilla = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("");

/** El estudio abierto, su copia en un archivo y los demás estudios de este navegador. */
export function Estudios({ e: vista, ir }) {
  const { indicador: _elegido, ...e } = vista; // el indicador elegido es de la pantalla, no del estudio
  const [confirmar, pedir] = useState(null), [error, ponerError] = useState(""), [otros, listar] = useState(listarEstudios), entrada = useRef(null), [perdido, ponerPerdido] = useState(sinAbrir), [union, juntar] = useState(null), segunda = useRef(null);
  const copia = cambiosDesdeCopia(e), visibles = otros.filter((x) => x.id !== e.semilla);
  const guardar = () => { bajar(`estudio-${idDesde(e.nombre)}-${hoyIso()}.json`, JSON.stringify({ tipo: TIPO, formato: 1, estudio: e }), "application/json"); cambiarEstudio((x) => ({ copia: registrarCopia(x, hoyIso()) })); };
  // El ejemplo se puede volver a abrir siempre. Los demás se conservan antes de abrir otro
  const pasarA = (c, sinConservar) => {
    if (!e.ejemplo && !sinConservar && !conservarEstudio(e, c.estudio.semilla === e.semilla ? `${e.semilla}-${Date.now()}` : e.semilla, new Date().toISOString())) return pedir({ ...c, lleno: true });
    olvidarSesion(); cambiar({ estudio: c.estudio }, c.texto); pedir(null); listar(listarEstudios()); if (c.ir) ir(c.ir);
  };
  const abrir = async (f) => {
    ponerError("");
    try { const x = JSON.parse(await f.text()); if (x.tipo !== TIPO) throw new Error("El archivo no es un estudio de Compás"); pasarA({ estudio: revisarEstudio(x.estudio), texto: `"${x.estudio.nombre}" abierto` }); }
    catch (x) { ponerError(`${f.name}: ${x instanceof SyntaxError ? "el archivo no es un estudio de Compás" : x.message}.`); }
  };
  const leerOtra = async (f) => {
    ponerError(""); juntar(null);
    try { const x = JSON.parse(await f.text()); if (x.tipo !== TIPO) throw new Error("El archivo no es un estudio de Compás"); const otra = revisarEstudio(x.estudio), r = unirCopia(e, otra); if (r.error) throw new Error(r.error); juntar({ archivo: f.name, otra }); }
    catch (x) { ponerError(`${f.name}: ${x instanceof SyntaxError ? "el archivo no es un estudio de Compás" : x.message}.`); }
  };
  const traer = (x) => { try { pasarA({ estudio: traerEstudio(x.id), texto: `"${x.nombre}" abierto` }); } catch { ponerError(`"${x.nombre}" no se puede leer.`); } };
  return (
    <section className="bloque" aria-label="Estudio">
      <div className="bloque__titulo"><h2>Estudio</h2><p>El trabajo se guarda solo en este navegador. El archivo lleva el estándar, las fuentes y las decisiones a otro equipo, con los códigos de los casos.</p></div>
      <div className="botones">
        <Boton icono={Download} onClick={guardar}>Guardar en un archivo</Boton>
        <input ref={entrada} type="file" accept=".json" hidden aria-label="Archivo de un estudio" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0]); x.target.value = ""; }} />
        <Boton icono={FolderOpen} onClick={() => entrada.current.click()}>Abrir un archivo</Boton>
        <input ref={segunda} type="file" accept=".json" hidden aria-label="Copia para unir" onChange={(x) => { if (x.target.files[0]) leerOtra(x.target.files[0]); x.target.value = ""; }} />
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
      {confirmar?.borrar && <Dialogo titulo={`Borrar "${confirmar.borrar.nombre}"`} alCerrar={() => pedir(null)} acciones={<><Boton onClick={() => pedir(null)}>Cancelar</Boton><Boton tipo="principal" onClick={() => { quitarEstudio(confirmar.borrar.id); listar(listarEstudios()); pedir(null); avisar(`"${confirmar.borrar.nombre}" borrado`); }}>Borrar estudio</Boton></>}>
        <p>Se borra de este navegador con {contar(confirmar.borrar.fuentes, "fuente", "fuentes")} y sus decisiones. No se puede deshacer.</p></Dialogo>}
      {confirmar?.lleno && <Dialogo titulo="Sin espacio en el navegador" alCerrar={() => pedir(null)} acciones={<><Boton onClick={() => pedir(null)}>Cancelar</Boton><Boton onClick={guardar}>Guardar en un archivo</Boton><Boton tipo="principal" onClick={() => pasarA(confirmar, true)}>Reemplazar</Boton></>}>
        <p>"{e.nombre}" no cabe junto a los demás. Al reemplazarlo deja de estar en este navegador. Guárdalo antes en un archivo.</p></Dialogo>}
    </section>
  );
}
