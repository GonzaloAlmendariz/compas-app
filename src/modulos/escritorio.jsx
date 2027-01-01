import { FolderOpen, SquareArrowOutUpRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FORMATO, revisarCopia, revisarEstudio } from "../datos/almacen.js";
import { TIPO_CIFRADO, TIPO_ESTUDIO, cifrar, descifrar } from "../datos/cifrado.js";
import { alGuardarArchivo } from "../datos/descargas.js";
import { conservarEstudio, listarEstudios, traerEstudio } from "../datos/estudios.js";
import { conservarEvaluacion, deEvaluacion } from "../datos/evaluaciones.js";
import { registrarCopia } from "../dominio/medicion/entregas.js";
import { esAuto, identificacion } from "../dominio/medicion/estandar.js";
import { estudioInicial } from "../ejemplo/estudio.js";
import { olvidarSesion } from "../estado/sesion.js";
import { avisar, cambiar, cerrarAviso, cambiarEstudio, deshacer, leerEstado, useEstado } from "../estado/tienda.js";
import { CASOS, DESTINOS, direccion, leerDireccion, menuDe } from "../navegacion.js";
import { hoyIso } from "../textos/formatos.js";
import { Clave } from "../ui/clave.jsx";
import { bajar } from "./descargas.jsx";

/** Lo que da el programa de escritorio. Falta cuando la app se abre en un navegador. */
export const ESCRITORIO = globalThis.compasEscritorio ?? null;
if (ESCRITORIO) document.documentElement.dataset.programa = ESCRITORIO.plataforma; // en Mac, la barra de la app es también la de la ventana
const semilla = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("");
const diaDe = (ms) => { const d = new Date(ms); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const irA = (a) => { location.hash = a; };
/** Guardar en un archivo anota la copia en el estudio. Eso no cuenta como un cambio pendiente. */
export const mismoEstudio = (a, b) => a === b || [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => k === "copia" || a[k] === b[k]);
const enFicha = () => DESTINOS.find((d) => d.id === leerDireccion(location.hash).vista)?.caso === "ficha" || leerDireccion(location.hash).vista === "reporte";

/** Conserva el estudio abierto antes de poner otro. @throws si no se pudo */
function conservarAbierto(nuevaSemilla) {
  const { estudio: e } = leerEstado().trabajo; if (e.ejemplo && !ESCRITORIO.enlace(e.semilla)) return; // un ejemplo guardado en un archivo ya es trabajo de la persona
  if (!conservarEstudio(e, nuevaSemilla === e.semilla ? `${e.semilla}-${Date.now()}` : e.semilla, new Date().toISOString())) throw new Error("no hay espacio en el equipo para conservar el estudio actual");
}
function poner(estudio, texto, a = "inicio") { conservarAbierto(estudio.semilla); olvidarSesion(); cambiar({ estudio }, texto); irA(a); }

/** Une el menú y los archivos del programa con la app. Solo se monta en el escritorio. */
const mostrar = (cual) => dispatchEvent(new CustomEvent("compas:abrir", { detail: cual }));

export function Escritorio() {
  const { trabajo, aviso } = useEstado(), { estudio } = trabajo, base = useRef(null), claves = useRef(new Map()); // las contraseñas solo se recuerdan mientras el programa está abierto
  const [pide, pedir] = useState(null), [entregado, entregar] = useState(null);
  if (base.current?.semilla !== estudio.semilla) base.current = { semilla: estudio.semilla, estudio: ESCRITORIO.enlace(estudio.semilla)?.cambios ? null : estudio };
  const cambios = !base.current.estudio || !mismoEstudio(base.current.estudio, estudio), [caso, ponerCaso] = useState(enFicha);
  useEffect(() => { const f = () => ponerCaso(enFicha()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const sinPadron = esAuto(identificacion(estudio)) && !estudio.padron.length; // el menú del sistema muestra lo mismo que el de la app
  useEffect(() => {
    const destinos = CASOS.flatMap((c, i) => [...(i ? [null] : []), ...menuDe(c.id, { sinPadron }).flatMap((g) => g.destinos).map((d) => ({ nombre: i ? `${c.nombre}: ${d.nombre}` : d.nombre, a: direccion(d.vista, d.elemento), tecla: Boolean(i) === caso ? d.tecla : undefined }))]);
    ESCRITORIO.estado({ semilla: estudio.semilla, nombre: caso ? "Evaluación con ficha" : estudio.nombre || "Sin nombre", cambios, destinos });
  }, [estudio.semilla, estudio.nombre, cambios, caso, sinPadron]);

  /** @param clave texto: cifra con ella. null: sin contraseña @returns true si quedó guardado */
  const escribir = async (como, clave) => {
    const { estudio: e } = leerEstado().trabajo, sobre = { tipo: TIPO_ESTUDIO, formato: 1, estudio: e };
    const r = await ESCRITORIO.guardarEstudio({ semilla: e.semilla, nombre: e.nombre, texto: JSON.stringify(clave ? await cifrar(sobre, clave) : sobre), como, protegido: Boolean(clave) });
    if (r.estado === "error") avisar(`${r.texto}.`); if (r.estado !== "listo") return false;
    if (clave) claves.current.set(e.semilla, clave); else claves.current.delete(e.semilla);
    base.current = { semilla: e.semilla, estudio: e };
    if (!e.ejemplo) cambiarEstudio((x) => ({ copia: registrarCopia(x, hoyIso()) }));
    avisar(`Guardado en "${r.enlace.nombre}"`); return true;
  };
  const conClave = (como, elEstudio) => new Promise((si) => pedir({ nuevo: true, titulo: "Guardar con contraseña", cerrar: () => { pedir(null); si(false); }, aceptar: async (clave) => { const bien = caso && !elEstudio ? await guardarFicha(clave) : await escribir(como, clave); pedir(null); si(bien); } }));
  // En la evaluación con ficha se guarda todo el trabajo, como en Archivo
  const guardarFicha = async (clave) => { const t = { formato: FORMATO, ...leerEstado().trabajo }; return (await bajar(`copia-compas-${hoyIso()}${clave ? "-con-contrasena" : ""}.json`, JSON.stringify(clave ? await cifrar(t, clave) : t), "application/json")) === "listo"; };
  const guardar = async (como, elEstudio) => {
    if (caso && !elEstudio) return guardarFicha();
    const s = leerEstado().trabajo.estudio.semilla, protegido = ESCRITORIO.enlace(s)?.protegido || claves.current.has(s); // un archivo con contraseña la conserva
    return protegido && !claves.current.has(s) ? conClave(como, true) : escribir(como, protegido ? claves.current.get(s) : null);
  };

  const abrir = async (archivo) => {
    const falla = (x) => avisar(`${archivo.nombre}: ${x.message}.`);
    const estudioDe = async (x, clave) => {
      const leido = revisarEstudio(x.estudio), nuevo = archivo.ruta && !leido.ejemplo ? { ...leido, copia: registrarCopia(leido, diaDe(archivo.fecha)) } : leido /* el archivo del que se abre es su copia */, s = nuevo.semilla, enlace = ESCRITORIO.enlace(s), abierto = leerEstado().trabajo.estudio.semilla === s;
      const pendiente = archivo.ruta && enlace?.ruta === archivo.ruta && enlace.cambios && Math.abs(enlace.fecha - archivo.fecha) < 1; // el archivo no cambió y Compás tiene algo más reciente
      if (clave) claves.current.set(s, clave);
      if (pendiente && (abierto || listarEstudios().some((y) => y.id === s))) { if (abierto) irA("inicio"); else poner(traerEstudio(s), undefined); return avisar(`"${nuevo.nombre}" abierto con los cambios que todavía no están en el archivo`); }
      if (!abierto && listarEstudios().some((y) => y.id === s) && (!enlace || enlace.cambios) && !conservarEstudio(traerEstudio(s), `${s}-${Date.now()}`, new Date().toISOString())) throw new Error("no hay espacio en el equipo para conservar la otra versión de este estudio");
      if (abierto && enlace && !enlace.cambios && enlace.ruta === archivo.ruta && Math.abs(enlace.fecha - archivo.fecha) < 1) return irA("inicio"); // ya está abierto y es igual
      base.current = null; poner(nuevo, undefined); if (archivo.ruta) await ESCRITORIO.enlazar(s, { ruta: archivo.ruta, protegido: Boolean(clave) });
      base.current = { semilla: s, estudio: leerEstado().trabajo.estudio }; avisar(`"${nuevo.nombre}" abierto`);
    };
    const poner_ = async (x, clave) => {
      if (x?.tipo === TIPO_ESTUDIO || (x?.estudio && !x.ficha)) return estudioDe(x, clave); // el segundo es un estudio guardado dentro de Compás, como en un respaldo
      if (x?.formato && x.ficha) { // una copia de todo el trabajo: evaluación con ficha y estudio
        const t = leerEstado().trabajo, copia = revisarCopia(x); conservarAbierto(copia.estudio?.semilla);
        if (!t.archivo?.ejemplo && t.registros.length && !conservarEvaluacion(t, t.evaluacion ?? semilla(), new Date().toISOString())) throw new Error("no hay espacio en el equipo para conservar la evaluación actual");
        olvidarSesion(); cambiar({ ...deEvaluacion({}), ...copia }, "Copia abierta"); return;
      }
      throw new Error("El archivo no es un estudio de Compás");
    };
    try {
      const x = JSON.parse(archivo.texto);
      if (x?.tipo !== TIPO_CIFRADO) return await poner_(x);
      pedir({ titulo: archivo.nombre, cerrar: () => pedir(null), aceptar: async (clave) => { const claro = await descifrar(x, clave); pedir(null); try { await poner_(claro, clave); } catch (y) { falla(y); } } });
    } catch (x) { falla(x instanceof SyntaxError ? new Error("El archivo no es un estudio de Compás") : x); }
  };
  const nuevo = () => {
    if (DESTINOS.some((d) => d.id === "estudios")) return irA(direccion("estudios", "nuevo"));
    const e = estudioInicial(semilla());
    try { poner({ ...e, continuo: true, uno: "registro", varios: "registros", variables: e.variables.map((v) => (v.clase === "codigo" ? { ...v, auto: true, cifras: 0, pregunta: "" } : v)) }, "Estudio creado", "estandar"); } catch (x) { avisar(`No se creó el estudio: ${x.message}.`); }
  };
  const ordenes = useRef(null);
  ordenes.current = {
    abrir: ({ archivo }) => abrir(archivo), nuevo, guardar: ({ elEstudio }) => guardar(false, elEstudio), "guardar-como": () => guardar(true), "guardar-con-clave": () => conClave(true), ir: ({ a }) => irA(a),
    deshacer: () => (document.activeElement?.closest("input, textarea, [contenteditable]") ? document.execCommand("undo") : deshacer()),
    buscar: () => mostrar("buscador"), atajos: () => mostrar("atajos"),
  };
  useEffect(() => {
    // Con una ventana abierta dentro de la app, el menú no cambia lo que hay debajo
    const quitar = ESCRITORIO.alOrdenar(async ({ que, id, ...x }) => { const tapada = document.querySelector("dialog[open]") && que !== "deshacer"; let bien = false; if (tapada) avisar("Cierra primero la ventana abierta"); else try { bien = await ordenes.current[que]?.(x); } catch (y) { avisar(`${y.message}.`); } if (id) ESCRITORIO.terminado(id, Boolean(bien)); });
    globalThis.compasAbrirArchivo = async (f) => ordenes.current.abrir({ archivo: { nombre: f.name, texto: await f.text(), ...ESCRITORIO.lugarDe(f) } });
    alGuardarArchivo((x) => setTimeout(() => { cerrarAviso(); entregar(x); })); // reemplaza al aviso de descarga, que no tiene acciones
    ESCRITORIO.listo(); return quitar;
  }, []);
  useEffect(() => { if (!entregado) return; const t = setTimeout(() => entregar(null), 12000); return () => clearTimeout(t); }, [entregado]);
  return <>
    {pide && <Clave nuevo={pide.nuevo} titulo={pide.titulo} cerrar={pide.cerrar} aceptar={pide.aceptar} />}
    {entregado && !aviso && <div className="emergente" role="status"><p>Guardado: {entregado.nombre}</p>
      <button type="button" className="boton boton--emergente" onClick={() => ESCRITORIO.mostrar(entregado.ruta)}><SquareArrowOutUpRight size={16} aria-hidden />Abrir</button>
      <button type="button" className="boton boton--emergente" onClick={() => ESCRITORIO.mostrar(entregado.ruta, "carpeta")}><FolderOpen size={16} aria-hidden />Mostrar en la carpeta</button>
      <button type="button" className="boton boton--emergente boton--icono" aria-label="Cerrar el aviso" onClick={() => entregar(null)}><X size={16} aria-hidden /></button></div>}
  </>;
}
