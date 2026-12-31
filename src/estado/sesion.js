// Lo que se está haciendo en cada pantalla: borradores, filtros y vistas. Se conserva al cambiar de pantalla.
import { useState } from "react";

const PREFIJO = "compas.sesion.", memoria = new Map();
const deposito = () => { try { return globalThis.sessionStorage; } catch { return null; } };
const leer = (clave) => { try { return JSON.parse(deposito().getItem(PREFIJO + clave)) ?? undefined; } catch { return undefined; } };

/** Como useState, con memoria. También se recupera al volver a cargar la página: lo escrito y no guardado no se pierde. recarga: false para lo que pesa mucho, como un archivo leído. */
export function useSesion(clave, inicial, recarga = true) {
  const [valor, poner] = useState(() => memoria.get(clave) ?? (recarga ? leer(clave) : undefined) ?? inicial);
  return [valor, (nuevo) => {
    memoria.set(clave, nuevo); poner(nuevo);
    if (recarga) try { deposito().setItem(PREFIJO + clave, JSON.stringify(nuevo)); } catch { /* sin espacio: queda en memoria */ }
  }];
}
/** Lo mismo sin componente, para lo que guarda la tienda. */
export const recordado = leer;
export const recordar = (clave, valor) => { try { deposito().setItem(PREFIJO + clave, JSON.stringify(valor)); } catch { /* sin espacio: dura hasta recargar */ } };
/** Lo que otra pantalla va a leer al abrirse. */
export const dejarEnSesion = (clave, valor) => { memoria.set(clave, valor); if (!clave.endsWith(".previa")) recordar(clave, valor); };

/** Al abrir otro estudio, lo que quedó a medias del anterior ya no corresponde. */
export function olvidarSesion() {
  memoria.clear();
  try { const d = deposito(); for (const k of Object.keys(d)) if (k.startsWith(PREFIJO)) d.removeItem(k); } catch { /* sin acceso */ }
}
