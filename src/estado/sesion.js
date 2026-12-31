// Lo que se está haciendo en cada pantalla: borradores, filtros y vistas. Se conserva al cambiar de pantalla.
import { useState } from "react";

const PREFIJO = "compas.sesion.", memoria = new Map();
const deposito = () => { try { return globalThis.sessionStorage; } catch { return null; } };
const leer = (clave) => { try { return JSON.parse(deposito().getItem(PREFIJO + clave)) ?? undefined; } catch { return undefined; } };

/** Como useState, con memoria. Con recarga, también se recupera al volver a cargar la página. */
export function useSesion(clave, inicial, recarga = false) {
  const [valor, poner] = useState(() => memoria.get(clave) ?? (recarga ? leer(clave) : undefined) ?? inicial);
  return [valor, (nuevo) => {
    memoria.set(clave, nuevo); poner(nuevo);
    if (recarga) try { deposito().setItem(PREFIJO + clave, JSON.stringify(nuevo)); } catch { /* sin espacio: queda en memoria */ }
  }];
}
/** Al abrir otro estudio, lo que quedó a medias del anterior ya no corresponde. */
/** Lo que otra pantalla va a leer al abrirse. */
export const dejarEnSesion = (clave, valor) => memoria.set(clave, valor);

export function olvidarSesion() {
  memoria.clear();
  try { const d = deposito(); for (const k of Object.keys(d)) if (k.startsWith(PREFIJO)) d.removeItem(k); } catch { /* sin acceso */ }
}
