// La cuenta de Kobo de la institución, en el programa de escritorio: publicar la encuesta y traer sus respuestas sin pasar por archivos.
// La clave queda en el programa, cifrada. Aquí solo se sabe si hay una cuenta y de quién es.
import { CloudDownload, KeyRound, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { hojasDeRespuestas, huellaDe } from "../../datos/kobo-en-linea.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { conservarEstudio, traerEstudio } from "../../datos/estudios.js";
import { actualizarFuente } from "../../dominio/medicion/actualizar.js";
import { conDescarga } from "../../dominio/medicion/comparar-formulario.js";
import { CONTINUO, primeraMedicion } from "../../dominio/medicion/estandar.js";
import { repeticionesDe } from "../../dominio/medicion/repeticiones.js";
import { xlsform } from "../../dominio/medicion/xlsform.js";
import { avisar, cambiarEstudio, leerEstado } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Dialogo } from "../../ui/piezas.jsx";
import { alCargar, leerPrevia } from "./previa.js";

const PROGRAMA = globalThis.compasEscritorio;
export const EN_LINEA = Boolean(PROGRAMA?.kobo);
/** @throws con el motivo que da el programa */
async function pedir(que, x) { const r = await PROGRAMA.kobo(que, x); if (r.error) throw Object.assign(new Error(r.error), { uid: r.uid }); return r.dato; }
const SERVIDORES = [["global", "Global (kf.kobotoolbox.org)"], ["europa", "Unión Europea (eu.kobotoolbox.org)"]];
const Fuera = ({ a, children }) => <a href={a} target="_blank" rel="noreferrer">{children}</a>;
const ahora = () => { const d = new Date(); return `${hoyIso()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; }, cuando = (t) => `${fecha(t.slice(0, 10))}, ${t.slice(11)}`;

const abierto = () => leerEstado().trabajo.estudio;
function enSuEstudio(e, cambio, texto) {
  if (abierto().semilla === e.semilla) return cambiarEstudio(cambio, texto);
  const y = traerEstudio(e.semilla); if (!conservarEstudio({ ...y, ...cambio(y) }, e.semilla, new Date().toISOString())) throw new Error(`No hay espacio para guardar el enlace de "${e.nombre}"`);
  if (texto) avisar(`${texto}: "${e.nombre}"`);
}

/** Conectar la cuenta y publicar la encuesta. falta: motivo por el que el formulario todavía no se puede publicar. children: el botón que acompaña al principal. */
export function ConCuenta({ e, falta, children }) {
  const [cuenta, poner] = useState(undefined), [servidor, elegir] = useState("global"), [clave, escribir] = useState(""), [haciendo, hacer] = useState(""), [error, ponerError] = useState(""), [confirma, confirmar] = useState(false);
  useEffect(() => { let vive = true; pedir("cuenta").then((c) => vive && poner(c)).catch(() => vive && poner(null)); return () => { vive = false; }; }, []);
  const k = e.publicacion?.kobo, hojas = falta ? null : xlsform(e, "0"), cambio = k?.enlace && hojas && huellaDe(hojas) !== k.huella, ajeno = k?.uid && cuenta && (k.usuario !== cuenta.usuario || k.servidor !== cuenta.servidor);
  const intentar = async (que, f) => { ponerError(""); hacer(que); try { await f(); } catch (x) { ponerError(`${x.message}.`.replace(/\.\.$/, ".")); } finally { hacer(""); } };
  const conectar = () => intentar("conectar", async () => { poner(await pedir("conectar", { servidor, clave })); escribir(""); });
  const publicar = () => { confirmar(false); return intentar("publicar", async () => {
    // Si mientras Kobo respondía se abrió otro estudio, el resultado va al que se publicó, que quedó conservado
    const anotar = (x, texto) => enSuEstudio(e, (y) => ({ ...(x.enlace && conDescarga(y, hojas, new Date().toISOString())), publicacion: { ...y.publicacion, ...(x.enlace && { enlace: x.enlace }), kobo: { ...y.publicacion?.kobo, servidor: cuenta.servidor, usuario: cuenta.usuario, ...x } } }), texto);
    try { const r = await pedir("publicar", { nombre: e.nombre, datos: escribirXlsx(xlsform(e, hoyIso().replaceAll("-", ""))), uid: k?.uid ?? "" }); anotar({ ...r, fecha: hoyIso(), huella: huellaDe(hojas) }, k?.enlace ? "Encuesta actualizada en Kobo" : "Encuesta publicada en Kobo"); }
    catch (x) { if (x.uid && x.uid !== k?.uid) anotar({ uid: x.uid }); throw x; }
  }); };
  if (cuenta === undefined) return null;
  if (!cuenta) return <form className="cuenta-kobo" onSubmit={(x) => { x.preventDefault(); conectar(); }}>
    <ol className="pasos-kobo"><li><b>Cuenta</b><span>Crea una cuenta en <Fuera a="https://www.kobotoolbox.org">kobotoolbox.org</Fuera>. Se hace una sola vez.</span></li><li><b>Clave</b><span>En Kobo pulsa tu icono, "Account Settings" y "Security". Junto a "API Key" pulsa "Display" y copia la clave.</span></li><li><b>Conexión</b><span>Pega la clave aquí. Da acceso a toda la cuenta, así que se guarda cifrada en este equipo y no entra en el archivo del estudio.</span></li></ol>
    <div className="cuenta-kobo__campos"><Campo rotulo="Servidor"><select value={servidor} onChange={(x) => elegir(x.target.value)}>{SERVIDORES.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Campo>
      <Campo rotulo="Clave de la cuenta" error={error}>{(a) => <input {...a} type="password" autoComplete="off" spellCheck={false} value={clave} onChange={(x) => escribir(x.target.value)} />}</Campo></div>
    <div className="botones botones--parejos"><Boton tipo="principal" icono={KeyRound} motivo={haciendo ? "Conectando con Kobo" : clave.trim() ? "" : "Falta la clave"} onClick={conectar}>Conectar cuenta</Boton>{children}</div></form>;
  const motivo = haciendo ? "Publicando en Kobo" : e.ejemplo ? "Es un ejemplo. Crea tu estudio para publicarlo" : ajeno ? `La encuesta está en la cuenta "${k.usuario}"` : falta;
  return <div className="cuenta-kobo">
    <p>Cuenta de Kobo: <b>{cuenta.usuario}</b>. <Boton tipo="enlace" onClick={() => intentar("salir", async () => poner(await pedir("desconectar")))}>Desconectar</Boton></p>
    {k?.enlace && <p>{cambio ? "Las preguntas cambiaron después de publicar. Quien abra el enlace ve todavía la versión anterior." : `Publicada el ${fecha(k.fecha)}, con las preguntas de ahora.`}</p>}
    {error && <p className="fallo" role="alert">{error}</p>}
    <div className="botones botones--parejos">{(!k?.enlace || cambio) && <Boton tipo="principal" icono={Send} motivo={motivo} onClick={() => confirmar(true)}>{k?.enlace ? "Actualizar encuesta" : "Publicar encuesta"}</Boton>}{children}</div>
    {confirma && <Dialogo titulo={k?.enlace ? "Actualizar la encuesta en Kobo" : "Publicar la encuesta en Kobo"} alCerrar={() => confirmar(false)} acciones={<><Boton onClick={() => confirmar(false)}>Cancelar</Boton><Boton tipo="principal" onClick={publicar}>{k?.enlace ? "Actualizar encuesta" : "Publicar encuesta"}</Boton></>}>
      <p>{k?.enlace ? "El enlace y el código QR siguen siendo los mismos, y las respuestas recibidas se conservan. Si se retiró una pregunta, las nuevas ya no la traen." : `Se crea el proyecto "${e.nombre}" en la cuenta "${cuenta.usuario}". Cualquier persona con el enlace podrá responder, sin usuario ni contraseña.`}</p></Dialogo>}
  </div>;
}

/** Trae las respuestas nuevas y las relaciona con las preguntas, como al actualizar un archivo. */
export function TraerRespuestas({ e: visto }) {
  const [trae, traer] = useState(false), [error, ponerError] = useState(""), k = visto.publicacion?.kobo; if (!EN_LINEA || !k?.enlace) return null;
  const hacer = async () => {
    ponerError(""); traer(true);
    try {
      const c = await pedir("cuenta"); if (!c) throw new Error("Falta conectar la cuenta de Kobo en Publicación"); if (c.usuario !== k.usuario || c.servidor !== k.servidor) throw new Error(`La encuesta está en la cuenta "${k.usuario}"`);
      const l = await pedir("respuestas", k.uid), { estudio: e } = leerEstado().trabajo; if (e.semilla !== visto.semilla) return; // se abrió otro estudio mientras llegaban
      const anterior = e.fuentes.find((f) => f.id === k.fuente), anota = (x) => ({ publicacion: { ...e.publicacion, kobo: { ...k, ...x, traida: ahora() } } });
      if (!l.length && anterior?.filas.length) { // se borraron todas en Kobo: aquí también se retiran, y se puede deshacer
        const { resumen: r, ...cambio } = actualizarFuente(e, anterior, { ...anterior, filas: [], cargada: hoyIso() }); return cambiarEstudio({ ...cambio, ...anota({}) }, contar(r.retiradas, "respuesta retirada en Kobo", "respuestas retiradas en Kobo"));
      }
      if (!l.length) { cambiarEstudio(anota({})); avisar("Todavía no hay respuestas en Kobo"); return; }
      const datos = escribirXlsx(hojasDeRespuestas(l)), previa = await leerPrevia(e, { name: "Respuestas de Kobo.xlsx", arrayBuffer: async () => datos }, anterior?.id); if (abierto().semilla !== e.semilla) return;
      const { f, cambio, resumen: r } = alCargar(e, { ...previa, pregunta: "igual", medicion: anterior?.medicion ?? (e.continuo ? CONTINUO : previa.medicion || primeraMedicion(e)) }, hoyIso());
      const texto = !r ? `${contar(f.filas.length, "respuesta traída", "respuestas traídas")} de Kobo` : r.nuevas || r.cambiadas || r.retiradas ? [r.nuevas && contar(r.nuevas, "respuesta nueva", "respuestas nuevas"), r.cambiadas && `${r.cambiadas} con cambios`, r.retiradas && contar(r.retiradas, "retirada en Kobo", "retiradas en Kobo")].filter(Boolean).join(", ") : "No hay respuestas nuevas";
      cambiarEstudio({ ...cambio, ...anota({ fuente: f.id }) }, texto);
    } catch (x) { ponerError(`${x.message}.`.replace(/\.\.$/, ".")); } finally { traer(false); }
  };
  const motivo = trae ? "Trayendo las respuestas" : repeticionesDe(visto).length ? "Con integrantes o partes que se repiten, las respuestas se cargan desde el Excel de Kobo" : "";
  return <span className="desde-kobo"><Boton tipo="principal" icono={CloudDownload} motivo={motivo} onClick={hacer}>Traer respuestas</Boton>{error ? <span className="fallo" role="alert">{error}</span> : k.traida && <small className="apagado">{cuando(k.traida)}</small>}</span>;
}
