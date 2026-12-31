// Prepara la app para el programa de escritorio. El código es el mismo de publicado/app.html: solo cambia dónde se guarda y cómo se nombra ese lugar.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// localStorage admite unos 5 MB y se pierde al borrar los datos del navegador. En el programa, cada clave es un archivo.
const EN_DISCO = `<script>(() => { const a = globalThis.compasEscritorio?.almacen; if (!a) return;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => a.leer(String(k)), setItem: (k, v) => { const e = a.escribir(String(k), String(v)); if (e) throw new Error(e); }, removeItem: (k) => a.quitar(String(k)), key: (i) => a.claves()[i] ?? null, get length() { return a.claves().length; } } }); })();</script>`;

const TEXTOS = [
  ["Si se borran los datos del navegador, el estudio se pierde.", "Si el equipo falla o se pierde, el estudio también."],
  ["No hay espacio en el navegador", "No hay espacio en el equipo"], ["Sin espacio en el navegador", "Sin espacio en el equipo"],
  ["en este navegador", "en este equipo"], ["de este navegador", "de este equipo"], ["Descarga enviada: ", "Archivo guardado: "],
];

export function paraEscritorio(html) {
  let t = html; for (const [a, b] of TEXTOS) t = t.replaceAll(a, b);
  if (!t.includes('<script id="programa">')) throw new Error("publicado/app.html no tiene el programa donde se espera");
  return t.replace('<script id="programa">', () => `${EN_DISCO}\n<script id="programa">`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const aqui = (r) => new URL(r, import.meta.url);
  mkdirSync(aqui("app/"), { recursive: true });
  writeFileSync(aqui("app/app.html"), paraEscritorio(readFileSync(aqui("../publicado/app.html"), "utf8")));
}
