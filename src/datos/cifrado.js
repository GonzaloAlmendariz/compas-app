// Archivo de estudio con contraseña: se comprime y se cifra en el equipo con las funciones del navegador (PBKDF2 y AES-GCM).
import { gunzipSync, gzipSync } from "fflate";

export const TIPO_ESTUDIO = "compas-estudio", TIPO_CIFRADO = "compas-estudio-cifrado", MINIMO = 8;
const VUELTAS = 600000, TOPE = 5000000;

const aTexto = (b) => { let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
const aBytes = (t) => Uint8Array.from(atob(t), (x) => x.charCodeAt(0));
/** Hay navegadores que solo dan estas funciones en páginas seguras. */
export const sePuedeCifrar = () => Boolean(globalThis.crypto?.subtle);

async function llave(clave, sal, vueltas) {
  // La misma tilde se puede escribir de dos formas según el teclado
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: vueltas }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function cifrar(objeto, clave) {
  const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const datos = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await llave(clave, sal, VUELTAS), gzipSync(new TextEncoder().encode(JSON.stringify(objeto))));
  return { tipo: TIPO_CIFRADO, formato: 1, vueltas: VUELTAS, sal: aTexto(sal), iv: aTexto(iv), datos: aTexto(new Uint8Array(datos)) };
}

export async function descifrar(x, clave) {
  if (!sePuedeCifrar()) throw new Error("este navegador no puede abrir archivos con contraseña desde esta página");
  let sal, iv, datos;
  try { [sal, iv, datos] = [x.sal, x.iv, x.datos].map(aBytes); } catch { throw new Error("el archivo está dañado"); }
  if (!Number.isInteger(x.vueltas) || x.vueltas < 1 || x.vueltas > TOPE || !sal.length || !iv.length) throw new Error("el archivo está dañado");
  const k = await llave(clave, sal, x.vueltas);
  try { datos = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, k, datos); } catch { throw Object.assign(new Error("la contraseña no corresponde a este archivo, o el archivo cambió"), { clave: true }); }
  return JSON.parse(new TextDecoder().decode(gunzipSync(new Uint8Array(datos))));
}

// Entregas: la página lleva una llave que solo cierra. La que abre queda en el estudio (ECDH P-256 y AES-GCM). Nadie escribe una contraseña.
export const TIPO_ENTREGA_CIFRADA = "compas-entrega-cifrada";
const CURVA = { name: "ECDH", namedCurve: "P-256" };
const comun = (privada, publica, usos) => crypto.subtle.deriveKey({ name: "ECDH", public: publica }, privada, { name: "AES-GCM", length: 256 }, false, usos);
const importar = (jwk, usos) => crypto.subtle.importKey("jwk", jwk, CURVA, false, usos);

/** { id, publica, privada }. El id es parte de la llave pública. */
export async function nuevaLlave() {
  const k = await crypto.subtle.generateKey(CURVA, true, ["deriveKey"]), [p, q] = await Promise.all([k.publicKey, k.privateKey].map((x) => crypto.subtle.exportKey("jwk", x)));
  const solo = ({ kty, crv, x, y, d }) => ({ kty, crv, x, y, ...(d && { d }) }); return { id: p.x.slice(0, 12), publica: solo(p), privada: solo(q) };
}
export async function cifrarPara({ id, publica }, objeto) {
  const una = await crypto.subtle.generateKey(CURVA, true, ["deriveKey"]), iv = crypto.getRandomValues(new Uint8Array(12)), { kty, crv, x, y } = await crypto.subtle.exportKey("jwk", una.publicKey);
  const datos = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await comun(una.privateKey, await importar(publica, []), ["encrypt"]), gzipSync(new TextEncoder().encode(JSON.stringify(objeto))));
  return { tipo: TIPO_ENTREGA_CIFRADA, formato: 1, llave: id, de: { kty, crv, x, y }, iv: aTexto(iv), datos: aTexto(new Uint8Array(datos)) };
}
export async function descifrarCon(llaves, x) {
  if (!sePuedeCifrar()) throw new Error("Este navegador no puede abrir entregas cifradas desde esta página");
  const k = llaves.find((l) => l.id === x.llave); if (!k) throw new Error("Está cifrada para otro estudio, o para otra copia de este");
  try { return JSON.parse(new TextDecoder().decode(gunzipSync(new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: aBytes(x.iv) }, await comun(await importar(k.privada, ["deriveKey"]), await importar(x.de, []), ["decrypt"]), aBytes(x.datos)))))); }
  catch { throw new Error("La entrega cifrada está dañada"); }
}
