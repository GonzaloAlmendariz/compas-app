// Estado de la app. El trabajo (ficha, registros, correcciones y decisiones) se guarda solo; lo demás es de la sesión.
import { useSyncExternalStore } from "react";
import { abrirGuardado, guardar } from "../datos/almacen.js";
import { validarFicha } from "../dominio/ficha.js";
import { procesar } from "../dominio/registros.js";
import { FICHA_EJEMPLO } from "../ejemplo/ficha.js";
import REGISTROS_EJEMPLO from "../ejemplo/registros.json";
import { hoyIso } from "../textos/formatos.js";

export const trabajoDeEjemplo = () => ({
  ficha: structuredClone(FICHA_EJEMPLO), borrador: null, registros: structuredClone(REGISTROS_EJEMPLO), correcciones: [],
  decisiones: { repetidos: {}, homonimos: {} }, archivo: { nombre: "exportacion-ejemplo.xlsx", cargado: hoyIso(), ejemplo: true },
});

let estado = {
  trabajo: abrirGuardado() ?? trabajoDeEjemplo(),
  guardado: "si", // si, no: solo cambia al guardar
  aviso: null, // { texto, deshacer }
  filtros: { texto: "", region: "", tipo: "", resultado: "" }, orden: { campo: "nombre", sentido: 1 },
};
const oyentes = new Set();
const poner = (cambio) => { estado = { ...estado, ...cambio }; oyentes.forEach((f) => f()); };
export const leerEstado = () => estado;
export const useEstado = () => useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, leerEstado);

/** Cambia el trabajo, lo guarda y, si se da un texto, avisa y permite deshacer. */
export function cambiar(f, texto) {
  const antes = estado.trabajo;
  const trabajo = { ...antes, ...(typeof f === "function" ? f(antes) : f) };
  poner({ trabajo, guardado: guardar(trabajo) ? "si" : "no", ...(texto && { aviso: { texto, deshacer: antes, id: Date.now() } }) });
}
export const avisar = (texto) => poner({ aviso: { texto, id: Date.now() } });
export const cerrarAviso = () => poner({ aviso: null });
export function deshacer() {
  const antes = estado.aviso?.deshacer;
  if (antes) poner({ trabajo: antes, guardado: guardar(antes) ? "si" : "no", aviso: null });
}
export const filtrar = (f) => poner({ filtros: { ...estado.filtros, ...f } });
export const ordenar = (campo) => poner({ orden: { campo, sentido: estado.orden.campo === campo ? -estado.orden.sentido : 1 } });

// El cálculo se repite solo cuando cambia lo que lo afecta
let memoria = {};
export function calculo(t) {
  const hoy = hoyIso();
  if (memoria.ficha === t.ficha && memoria.registros === t.registros && memoria.correcciones === t.correcciones && memoria.decisiones === t.decisiones && memoria.hoy === hoy) return memoria.salida;
  const errores = validarFicha(t.ficha);
  const salida = errores.length ? { productores: [], problemas: [], abiertos: [], copias: 0, errores } : { ...procesar(t.ficha, t, hoy), errores };
  memoria = { ...t, hoy, salida };
  return salida;
}
