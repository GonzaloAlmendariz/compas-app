// Estado de la app. El trabajo (ficha, registros, correcciones y decisiones) se guarda solo; lo demás es de la sesión.
import { useSyncExternalStore } from "react";
import { abrirGuardado, alCambiarEnOtraPestana, guardar, guardarComo } from "../datos/almacen.js";
import { encargoAbierto } from "../datos/pagina-entrega.js";
import { validarFicha } from "../dominio/ficha.js";
import { asignarPlanes } from "../dominio/mejoras.js";
import { procesar } from "../dominio/registros.js";
import { FICHA_EJEMPLO } from "../ejemplo/ficha.js";
import { MEJORAS_EJEMPLO } from "../ejemplo/mejoras.js";
import REGISTROS_EJEMPLO from "../ejemplo/registros.json";
import REGISTROS_2025 from "../ejemplo/registros-2025.json";
import { ESTUDIO_EJEMPLO } from "../ejemplo/estudio.js";
import { ESTUDIO_ASISTENCIAS } from "../ejemplo/asistencias.js";
import { ESTUDIO_SATISFACCION } from "../ejemplo/satisfaccion.js";
import { ESTUDIO_TEATRO } from "../ejemplo/teatro.js";
import { ESTUDIO_TALLERES } from "../ejemplo/talleres.js";
import { anotar } from "../dominio/medicion/cambios.js";
import { persona } from "./persona.js";
import { recordado, recordar } from "./sesion.js";
import { motivoFijada, tocadas } from "../dominio/medicion/fijados.js";
import { alLlegar } from "../dominio/medicion/no-sabe.js";
import { impiden, validarEstandar } from "../dominio/medicion/estandar.js";
import { ordenar as llevarAlEstandar } from "../dominio/medicion/ordenar.js";
import { hoyIso } from "../textos/formatos.js";

export const trabajoDeEjemplo = () => ({
  ficha: structuredClone(FICHA_EJEMPLO), borrador: null, registros: structuredClone([...REGISTROS_EJEMPLO, ...REGISTROS_2025]), correcciones: [],
  periodos: [{ id: "p2025", nombre: "2025", desde: "2025-01-01" }, { id: "p2026", nombre: "2026", desde: "2026-01-01" }],
  mejoras: MEJORAS_EJEMPLO.map(([persona, fecha, criterio, accion, responsable, plazo], i) => ({ id: `m${i + 1}`, persona, fecha, criterio, accion, responsable, plazo })),
  decisiones: { repetidos: {}, homonimos: {} }, archivo: { nombre: "exportacion-ejemplo.xlsx", cargado: hoyIso(), ejemplo: true }, informeFicha: undefined, prueba: undefined, columnas: {}, evaluacion: undefined,
});

// "?ejemplo=agua" abre el de línea base y cierre, "?ejemplo=asistencias" el que relaciona dos bases y "?ejemplo=satisfaccion" una encuesta sin indicadores
const estudioDeEjemplo = () => structuredClone({ agua: ESTUDIO_EJEMPLO, asistencias: ESTUDIO_ASISTENCIAS, satisfaccion: ESTUDIO_SATISFACCION, teatro: ESTUDIO_TEATRO }[new URLSearchParams(globalThis.location?.search ?? "").get("ejemplo")] ?? ESTUDIO_TALLERES);
/** Lo que trae una página de entrega. null en la app completa. */
export const ENCARGO = encargoAbierto();
if (ENCARGO) guardarComo(`compas.entrega.${ENCARGO.estudio.sello}.${ENCARGO.estudio.pedidos[0].id}.${ENCARGO.estandar}`);
const guardado = abrirGuardado();
/** Nada guardado en este navegador: la app abre en la portada, salvo que la dirección pida otra cosa. */
export const PRIMERA_VEZ = !ENCARGO && !guardado && !/[?&]ejemplo=/.test(globalThis.location?.search ?? "");
let estado = {
  trabajo: { estudio: ENCARGO?.estudio ?? estudioDeEjemplo(), ...(guardado ?? trabajoDeEjemplo()) },
  junto: null, pila: [], // hasta 25 cambios que se pueden deshacer
  guardado: "si", // si, no: solo cambia al guardar
  aviso: null, // { texto, deshacer }
  filtros: { texto: "", region: "", tipo: "", resultado: "", periodo: "", ...recordado("ficha.filtros") }, orden: recordado("ficha.orden") ?? { campo: "nombre", sentido: 1 },
};
const oyentes = new Set();
const poner = (cambio) => { estado = { ...estado, ...cambio }; oyentes.forEach((f) => f()); };
export const leerEstado = () => estado;
export const useEstado = () => useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, leerEstado);

// Con la app abierta en dos pestañas, ambas muestran lo último que se guardó: así ninguna borra lo de la otra
alCambiarEnOtraPestana((trabajo) => poner({ trabajo: { ...estado.trabajo, ...trabajo }, pila: [], guardado: "si", aviso: { texto: "Se actualizó con lo guardado en otra pestaña", id: Date.now() } }));

/** Cambia el trabajo, lo guarda y, si se da un texto, avisa y permite deshacer. junto: los cambios seguidos con la misma clave se deshacen de una vez, sin aviso. alPie: lo que se añade ya se ve, así que el aviso va directo al pie y no lo tapa. */
export function cambiar(f, texto, junto = null, alPie = false) {
  const antes = estado.trabajo;
  const trabajo = { ...antes, ...(typeof f === "function" ? f(antes) : f) };
  poner({ trabajo, guardado: guardar(trabajo) ? "si" : "no", junto, ...((texto || (junto && junto !== estado.junto)) && { pila: [...estado.pila.slice(-24), antes] }), ...(texto ? { aviso: { texto, deshacer: true, id: Date.now() + Math.random(), ...(alPie && { alPie }) } } : junto && { aviso: null }) });
}
/** Un id que no se repite entre copias del estudio. randomUUID falta si la app se abre desde un archivo en algunos navegadores. */
export const idNuevo = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), (x) => x.toString(36)).join("");
/** Cambia el estudio de línea base. Un cambio en los datos de una medición fijada no se hace y se dice por qué. */
export function cambiarEstudio(f, texto, junto, alPie) {
  const e = estado.trabajo.estudio, estudio = alLlegar(e, { ...e, ...(typeof f === "function" ? f(e) : f) }), l = tocadas(e, estudio);
  if (l.length) return avisar(motivoFijada(l));
  if (!ENCARGO && e.semilla === estudio.semilla && estudio.cambios === e.cambios) { // el control de cambios. Quien ya anotó el suyo, como al aceptar una solicitud, no lo repite
    const cambios = anotar(e, e, estudio, { id: idNuevo(), fecha: new Date().toISOString(), autor: persona(), texto, sigue: Boolean(junto) && junto === estado.junto }); if (cambios.length || e.cambios) estudio.cambios = cambios;
  }
  return cambiar({ estudio }, texto, junto, alPie);
}
export const avisar = (texto) => poner({ aviso: { texto, id: Date.now() } });
export const cerrarAviso = () => poner({ aviso: null });
export function deshacer() {
  const antes = estado.pila.at(-1);
  if (!antes) return;
  // La constancia del expediente no se deshace: el archivo ya se descargó
  // La llave de las entregas tampoco: puede haber páginas enviadas que la usan
  // Los textos del informe tampoco: se escriben sin dejar un paso para deshacer, y se perderían con otro cambio
  const { entrega, informe, copia, llaves, semilla } = estado.trabajo.estudio, propios = { ...(llaves && { llaves }), ...(entrega && { entrega }), ...(informe && { informe }), ...(copia && { copia }) };
  const deFicha = antes.archivo === estado.trabajo.archivo ? { informeFicha: estado.trabajo.informeFicha } : {};
  const trabajo = antes.estudio.semilla === semilla ? { ...antes, estudio: { ...antes.estudio, ...propios }, ...deFicha } : { ...antes, ...deFicha };
  poner({ trabajo, junto: null, pila: estado.pila.slice(0, -1), guardado: guardar(trabajo) ? "si" : "no", aviso: { texto: "Cambio deshecho", id: Date.now() } });
}
export const filtrar = (f) => { poner({ filtros: { ...estado.filtros, ...f } }); recordar("ficha.filtros", estado.filtros); };
export const ordenar = (campo) => { poner({ orden: { campo, sentido: estado.orden.campo === campo ? -estado.orden.sentido : 1 } }); recordar("ficha.orden", estado.orden); };

// El cálculo se repite solo cuando cambia lo que lo afecta
let memoria = {}, planes = {};
/** El cálculo con el plan de mejora de cada evaluación. Escribir una mejora no obliga a calcular otra vez. */
export function calculo(t) {
  const base = calcular(t);
  if (planes.base === base && planes.mejoras === t.mejoras) return planes.salida;
  asignarPlanes(base.productores, t.mejoras ?? [], t.periodos ?? [], hoyIso());
  planes = { base, mejoras: t.mejoras, salida: { ...base } };
  return planes.salida;
}
function calcular(t) {
  const hoy = hoyIso();
  if (memoria.ficha === t.ficha && memoria.registros === t.registros && memoria.correcciones === t.correcciones && memoria.decisiones === t.decisiones && memoria.periodos === t.periodos && memoria.hoy === hoy) return memoria.salida;
  const errores = validarFicha(t.ficha);
  const salida = errores.length ? { productores: [], problemas: [], abiertos: [], copias: 0, errores } : { ...procesar(t.ficha, t, hoy), errores };
  memoria = { ...t, hoy, salida };
  return salida;
}

let previo = {};
// Escribir un nombre o un texto del informe no obliga a leer otra vez todos los registros
const AJENOS = new Set(["nombre", "revisor", "pedidos", "informe", "copia", "entrega", "conservados", "retirados", "notas", "informadas", "fijados", "bajada", "distintos", "cambios", "solicitudes", "publicacion", "tableros"]);
const mismosDatos = (a, b) => Boolean(a) && [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => AJENOS.has(k) || a[k] === b[k]);
/** Registros del estudio llevados al estándar. errores: los que impiden calcular, y entonces orden es null. todos: también los que solo afectan al formulario. */
export function ordenDe(estudio) {
  if (!mismosDatos(previo.estudio, estudio)) { const todos = validarEstandar(estudio), errores = impiden(estudio, todos); previo = { estudio, salida: { todos, errores, orden: errores.length ? null : llevarAlEstandar(estudio) } }; }
  return previo.salida;
}
