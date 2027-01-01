import { ESTE } from "../../textos/lugar.js";
import { Combine, Download, FileUp, FolderOpen, ListChecks, LockKeyhole, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { olvidarSinAbrir, revisarEstudio, sinAbrir } from "../../datos/almacen.js";
import { TIPO_CIFRADO, TIPO_ESTUDIO as TIPO, cifrar, descifrar, sePuedeCifrar } from "../../datos/cifrado.js";
import { conservarEstudio, listarEstudios, quitarEstudio, traerEstudio } from "../../datos/estudios.js";
import { enLista } from "../../dominio/medicion/estandar.js";
import { cambiosDesdeCopia, registrarCopia } from "../../dominio/medicion/entregas.js";
import { idDesde } from "../../dominio/util.js";
import { ESTUDIO_EJEMPLO, estudioInicial, estudioVacio } from "../../ejemplo/estudio.js";
import { ESTUDIO_ASISTENCIAS } from "../../ejemplo/asistencias.js";
import { ESTUDIO_SATISFACCION } from "../../ejemplo/satisfaccion.js";
import { ESTUDIO_TEATRO } from "../../ejemplo/teatro.js";
import { ESTUDIO_TALLERES } from "../../ejemplo/talleres.js";
import { dejarEnSesion, olvidarSesion } from "../../estado/sesion.js";
import { avisar, cambiar, cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Clave } from "../../ui/clave.jsx";
import { Boton, Dialogo, Resultado, cx } from "../../ui/piezas.jsx";
import { useSoltados } from "../../ui/soltados.jsx";
import { bajar } from "../descargas.jsx";
import { unirCopia } from "../../dominio/medicion/unir.js";
import { leerPrevia } from "./desde-archivo.jsx";
import { FORMATOS, alIntegrar, leerTablas } from "./tablas.js";
import { EstudioNuevo } from "./guia.jsx";
import { Union } from "./union.jsx";

const semilla = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("");

/** Un estudio nuevo recibe registros sin fin y no pide un código a nadie. Las dos cosas se cambian en Indicadores. */
const nuevo = (e) => ({ ...e, continuo: true, uno: "registro", varios: "registros", variables: e.variables.map((v) => (v.clase === "codigo" ? { ...v, auto: true, cifras: 0, pregunta: "" } : v)) });
const EJEMPLOS = [ESTUDIO_TALLERES, ESTUDIO_TEATRO, ESTUDIO_SATISFACCION, ESTUDIO_ASISTENCIAS, ESTUDIO_EJEMPLO];

/** Lo que se puede hacer con los estudios de este navegador y sus archivos. ventanas: lo que hay que mostrar en la pantalla que lo use. */
function useEstudios({ e: vista, ir }) {
  const { indicador: _elegido, ...e } = vista; // el indicador elegido es de la pantalla, no del estudio
  const [confirmar, pedir] = useState(null), [error, ponerError] = useState(""), [otros, listar] = useState(listarEstudios), [perdido, ponerPerdido] = useState(sinAbrir), [union, juntar] = useState(null), [protegido, conClave] = useState(null);
  const copia = cambiosDesdeCopia(e), visibles = otros.filter((x) => x.id !== e.semilla);
  const registrar = () => cambiarEstudio((x) => ({ copia: registrarCopia(x, hoyIso()) })), archivo = (con) => `estudio-${idDesde(e.nombre)}-${hoyIso()}${con}.json`, sobre = () => ({ tipo: TIPO, formato: 1, estudio: e });
  const guardar = async () => { if ((await bajar(archivo(""), JSON.stringify(sobre()), "application/json")) === "listo") registrar(); };
  const guardarConClave = async (clave) => { if ((await bajar(archivo("-con-contrasena"), JSON.stringify(await cifrar(sobre(), clave)), "application/json")) === "listo") { registrar(); conClave(null); } };
  // El ejemplo se puede volver a abrir siempre. Los demás se conservan antes de abrir otro
  const pasarA = (c, sinConservar) => {
    if (!e.ejemplo && !sinConservar && !conservarEstudio(e, c.estudio.semilla === e.semilla ? `${e.semilla}-${Date.now()}` : e.semilla, new Date().toISOString())) return pedir({ ...c, lleno: true });
    olvidarSesion(); for (const [k, v] of Object.entries(c.sesion ?? {})) dejarEnSesion(k, v); cambiar({ estudio: c.estudio }, c.texto); pedir(null); listar(listarEstudios()); if (c.ir) ir(...[c.ir].flat());
  };
  const usar = { abrir: (x) => pasarA({ estudio: revisarEstudio(x.estudio), texto: `"${x.estudio.nombre}" abierto`, ir: "inicio" }), unir: (x, nombre) => { const otra = revisarEstudio(x.estudio), r = unirCopia(e, otra); if (r.error) throw new Error(r.error); juntar({ archivo: nombre, otra }); } };
  const abrir = async (f, para) => {
    if (para === "abrir" && globalThis.compasAbrirArchivo) return globalThis.compasAbrirArchivo(f); // el programa recuerda dónde está y si tiene contraseña
    ponerError(""); juntar(null);
    try {
      const x = JSON.parse(await f.text());
      if (x?.tipo === TIPO_CIFRADO) return conClave({ archivo: f.name, cifrado: x, para });
      if (x?.tipo !== TIPO) throw new Error("El archivo no es un estudio de Compás");
      usar[para](x, f.name);
    } catch (x) { ponerError(`${f.name}: ${x instanceof SyntaxError ? "el archivo no es un estudio de Compás" : x.message}.`); }
  };
  useSoltados(([f]) => { abrir(f, "abrir"); }, "estudio");
  const abrirConClave = async (clave) => {
    const { archivo: nombre, cifrado, para } = protegido, x = await descifrar(cifrado, clave);
    conClave(null);
    try { if (x?.tipo !== TIPO) throw new Error("el archivo no es un estudio de Compás"); usar[para](x, nombre); } catch (y) { ponerError(`${nombre}: ${y.message}.`); }
  };
  const traer = (x) => { try { pasarA({ estudio: traerEstudio(x.id), texto: `"${x.nombre}" abierto`, ir: "inicio" }); } catch { ponerError(`"${x.nombre}" no se puede leer.`); } };
  const ventanas = <>
      {protegido && <Clave nuevo={protegido.para === "guardar"} titulo={protegido.para === "guardar" ? "Guardar con contraseña" : protegido.archivo} cerrar={() => conClave(null)} aceptar={protegido.para === "guardar" ? guardarConClave : abrirConClave} />}
      {confirmar?.borrar && <Dialogo titulo={`Borrar "${confirmar.borrar.nombre}"`} alCerrar={() => pedir(null)} acciones={<><Boton onClick={() => pedir(null)}>Cancelar</Boton><Boton tipo="principal" onClick={() => { quitarEstudio(confirmar.borrar.id); listar(listarEstudios()); pedir(null); avisar(`"${confirmar.borrar.nombre}" borrado`); }}>Borrar estudio</Boton></>}>
        <p>Se borra de {ESTE} con {contar(confirmar.borrar.fuentes, "fuente", "fuentes")} y sus decisiones. No se puede deshacer.</p></Dialogo>}
      {confirmar?.lleno && <Dialogo titulo="Sin espacio en el navegador" alCerrar={() => pedir(null)} acciones={<><Boton onClick={() => pedir(null)}>Cancelar</Boton><Boton onClick={guardar}>Guardar en un archivo</Boton><Boton tipo="principal" onClick={() => pasarA(confirmar, true)}>Reemplazar</Boton></>}>
        <p>"{e.nombre}" no cabe junto a los demás. Al reemplazarlo deja de estar en {ESTE}. Guárdalo antes en un archivo.</p></Dialogo>}
  </>;
  const avisos = <>
      {perdido && <div className="aviso aviso--medio"><div><p>El trabajo guardado antes en {ESTE} no se pudo abrir. Se conserva para recuperarlo.</p><div className="botones"><Boton tipo="enlace" onClick={() => bajar(`compas-sin-abrir-${hoyIso()}.json`, perdido, "application/json")}>Descargarlo</Boton><Boton tipo="enlace" onClick={() => { olvidarSinAbrir(); ponerPerdido(null); }}>Descartarlo</Boton></div></div></div>}
      {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
      {union && <Union e={e} {...union} cerrar={() => juntar(null)} />}
  </>;
  return { e, copia, visibles, guardar, conClave, abrir, traer, pasarA, pedir, ponerError, avisos, ventanas };
}

/** Un botón que elige un archivo del equipo. */
function ElegirArchivo({ rotulo, acepta = ".json,.compas", varios, alElegir, ...p }) {
  const entrada = useRef(null);
  return <><input ref={entrada} type="file" accept={acepta} multiple={varios} hidden aria-label={rotulo} onChange={(x) => { if (x.target.files[0]) alElegir(varios ? [...x.target.files] : x.target.files[0]); x.target.value = ""; }} /><Boton {...p} onClick={() => entrada.current.click()} /></>;
}

/** En Inicio: la copia del estudio abierto en un archivo. */
export function CopiaDelEstudio({ e: vista, ir }) {
  const { e, copia, guardar, conClave, abrir, avisos, ventanas } = useEstudios({ e: vista, ir });
  return (
    <section className="bloque secundaria" aria-label="Copia del estudio">
      <div className="bloque__titulo"><h2>Copia del estudio</h2><p>El estudio está únicamente en {ESTE}. La copia lo respalda en un archivo, con los códigos de los casos.</p></div>
      {!e.ejemplo && <div className="vigencia"><Resultado r={!e.copia || copia.length ? { tono: "medio", nombre: e.copia ? "Copia desactualizada" : "Sin copia" } : { tono: "bien", nombre: "Copia al día" }} /><p>{e.copia ? `Última copia en un archivo: ${fecha(e.copia.fecha)}.${copia.length ? ` Después ${copia.length > 1 || /^l[ao]s/.test(copia[0]) ? "cambiaron" : "cambió"} ${enLista(copia)}.` : ""}` : "Si se borran los datos del navegador, el estudio se pierde."}</p></div>}
      <div className="botones botones--iguales">
        <Boton icono={Download} onClick={guardar}>Guardar copia</Boton>
        <Boton icono={LockKeyhole} motivo={sePuedeCifrar() ? "" : "Este navegador no puede cifrar desde esta página"} aria-label="Guardar copia con contraseña" onClick={() => conClave({ para: "guardar" })}>Con contraseña</Boton>
        <ElegirArchivo rotulo="Copia para unir" icono={Combine} alElegir={(f) => abrir(f, "unir")}>Unir copia</ElegirArchivo>
      </div>
      {avisos}{ventanas}
    </section>
  );
}

const TRAMOS = { preguntas: ["Preguntas", "Formulario", "Respuestas", "Resultados"], archivo: ["Archivos", "Variables", "Indicadores", "Resultados"] };
const Tramos = ({ de }) => <ol className="tramos">{TRAMOS[de].map((t) => <li key={t}>{t}</li>)}</ol>;

/** La portada: comenzar un estudio, seguir con otro o ver un ejemplo. primera: todavía no hay nada guardado en este navegador. */
export function Estudios({ estudio, ir, elemento, primera }) {
  const x = useEstudios({ e: estudio, ir }), { e, visibles, abrir, traer, pasarA, pedir, ponerError } = x, [encima, ponerEncima] = useState(false), [leyendo, leer] = useState(false);
  const crear = (estudioNuevo, destino) => pasarA({ estudio: estudioNuevo, texto: "Estudio creado", ir: destino });
  useEffect(() => { document.title = "Estudios | Compás"; }, [elemento]);
  const desdeArchivo = async (l) => {
    const [f] = l; if (!f) return; ponerError(""); if (/\.(json|compas)$/i.test(f.name)) return abrir(f, "abrir");
    leer(true);
    try { const base = nuevo(estudioVacio(semilla())), varias = l.length > 1 ? await leerTablas(base, l) : null, previa = !varias ? await leerPrevia(base, f) : varias.tablas.length ? alIntegrar(base, varias.tablas) : null; if (varias?.fallas.length) avisar(varias.fallas.join(" ")); if (!previa) return ponerError(varias.fallas.join(" ")); pasarA({ estudio: base, texto: "Estudio creado", ir: "fuentes", sesion: { "desde.previa": previa } }); }
    catch (y) { ponerError(`${f.name}: ${y.message}.`); } finally { leer(false); }
  };
  useSoltados((l) => { desdeArchivo(l); });
  return (
    <div className="portada">
      <header className="portada__titulo"><h1>{primera ? "Comenzar un estudio" : "Estudios"}</h1>{primera && <p>Escribe tus preguntas y Compás prepara el formulario. Cuando lleguen las respuestas, calcula los resultados y muestra de dónde sale cada cifra.</p>}</header>
      {(visibles.length > 0 || !e.ejemplo) && <section aria-labelledby="portada-guardados"><h2 id="portada-guardados">En {ESTE}</h2><ul className="lista">
        {!e.ejemplo && <li className="lista__fila lista__fila--fija"><b>{e.nombre || "Sin nombre"}</b><span className="apagado">Abierto, {e.fuentes.length ? contar(e.fuentes.length, "fuente", "fuentes") : "sin registros"}</span><div className="botones botones--fila"><Boton className="boton--compacto" onClick={() => ir("inicio")}>Continuar</Boton></div></li>}
        {visibles.map((y) => <li key={y.id} className="lista__fila lista__fila--fija"><b>{y.nombre || "Sin nombre"}</b><span className="apagado">{contar(y.fuentes, "fuente", "fuentes")}, {fecha(y.fecha)}</span><div className="botones botones--fila"><Boton className="boton--compacto" aria-label={`Abrir ${y.nombre}`} onClick={() => traer(y)}>Abrir</Boton><Boton tipo="icono" aria-label={`Borrar ${y.nombre}`} title={`Borrar de ${ESTE}`} onClick={() => pedir({ borrar: y })}><Trash2 size={16} aria-hidden /></Boton></div></li>)}</ul></section>}
      <div className="entradas">
        <section className="entrada entrada--primera" aria-labelledby="entrada-preguntas"><ListChecks size={24} aria-hidden /><h2 id="entrada-preguntas">Desde preguntas</h2><p>Para una encuesta o un registro nuevo. Todas las personas llenan el mismo formulario, desde un celular o una computadora.</p><Tramos de="preguntas" />
          <Boton tipo="principal" onClick={() => ir("estudios", "nuevo")}>Crear estudio</Boton></section>
        <section className={cx("entrada", encima && "es-encima")} aria-labelledby="entrada-archivo" aria-busy={leyendo} onDragOver={(y) => { y.preventDefault(); ponerEncima(true); }} onDragLeave={() => ponerEncima(false)} onDrop={(y) => { y.preventDefault(); ponerEncima(false); desdeArchivo([...y.dataTransfer.files]); }}><FileUp size={24} aria-hidden /><h2 id="entrada-archivo">Desde tus archivos</h2><p>Para Excel, CSV, SPSS o Stata que ya tienes. Si son de varias fuentes y con columnas distintas, elígelos juntos y Compás los integra.</p><Tramos de="archivo" />
          <ElegirArchivo rotulo="Hoja para el estándar" acepta={FORMATOS} varios alElegir={desdeArchivo} disabled={leyendo}>{leyendo ? "Leyendo los archivos" : "Elegir archivos"}</ElegirArchivo></section>
      </div>
      {x.avisos}
      <section aria-labelledby="portada-ejemplos"><h2 id="portada-ejemplos">Ejemplos con datos inventados</h2><ul className="ejemplos">
        {EJEMPLOS.map((y) => <li key={y.semilla}><button type="button" aria-label={`Abrir el ejemplo ${y.nombre}`} onClick={() => (e.ejemplo && e.semilla === y.semilla ? ir("inicio") : pasarA({ estudio: structuredClone(y), texto: "Ejemplo abierto", ir: "inicio" }))}><b>{y.nombre}</b><span>{y.bases?.length ? "Dos bases relacionadas por el código de la persona" : y === ESTUDIO_TEATRO ? "Encuesta con código QR, semana a semana" : !y.indicadores.length ? "Encuesta con sus preguntas, sin indicadores" : y.continuo ? "Registros que siguen llegando, con metas" : "Línea base y cierre, con dos grupos"}</span></button></li>)}
        <li><button type="button" onClick={() => ir("resultados")}><b>Evaluación con ficha</b><span>Puntaje de cada caso según criterios y pesos</span></button></li></ul></section>
      <p className="portada__pie">Todo queda en este equipo. Para seguir con un estudio guardado en un archivo: <ElegirArchivo rotulo="Archivo de un estudio" tipo="enlace" icono={FolderOpen} alElegir={(f) => abrir(f, "abrir")}>Abrir un archivo de Compás</ElegirArchivo></p>
      {elemento === "nuevo" && <EstudioNuevo base={() => nuevo(estudioInicial(semilla()))} crear={crear} cerrar={() => ir("estudios")} />}
      {x.ventanas}
    </div>
  );
}
