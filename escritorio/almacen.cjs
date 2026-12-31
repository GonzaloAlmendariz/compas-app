// El trabajo en el disco: un archivo por clave, escrito completo antes de reemplazar al anterior, y un respaldo por día.
const fs = require("node:fs"), path = require("node:path");

const DIAS = 14, EXT = ".json";
const dia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Escribe en un archivo aparte y lo pone en su lugar: si el equipo se apaga a la mitad, queda el anterior. */
function escribirEntero(ruta, datos, alDisco = true) {
  const nuevo = `${ruta}.nuevo`, f = fs.openSync(nuevo, "w");
  try { fs.writeFileSync(f, datos); if (alDisco) fs.fsyncSync(f); } catch (e) { fs.closeSync(f); fs.rmSync(nuevo, { force: true }); throw e; }
  fs.closeSync(f); fs.renameSync(nuevo, ruta);
}

function abrirAlmacen(carpeta, hoy = dia) {
  const datos = path.join(carpeta, "trabajo"), respaldos = path.join(carpeta, "respaldos"), memoria = new Map(), porAsegurar = new Set();
  const archivo = (k) => path.join(datos, encodeURIComponent(k) + EXT);
  fs.mkdirSync(datos, { recursive: true });
  for (const n of fs.readdirSync(datos)) if (n.endsWith(EXT)) memoria.set(decodeURIComponent(n.slice(0, -EXT.length)), fs.readFileSync(path.join(datos, n), "utf8"));
  /** Antes del primer cambio del día se guarda cómo estaba. siempre: también si ya hay uno, para lo que se borra. */
  const respaldar = (k, siempre) => {
    const de = archivo(k), en = path.join(respaldos, hoy()), a = path.join(en, encodeURIComponent(k) + EXT);
    if (!fs.existsSync(de) || (!siempre && fs.existsSync(a))) return;
    fs.mkdirSync(en, { recursive: true }); fs.copyFileSync(de, a);
    for (const viejo of fs.readdirSync(respaldos).filter((x) => /^\d{4}-\d\d-\d\d$/.test(x)).sort().slice(0, -DIAS)) fs.rmSync(path.join(respaldos, viejo), { recursive: true, force: true });
  };
  return {
    respaldos,
    leer: (k) => memoria.get(k) ?? null,
    claves: () => [...memoria.keys()],
    /** Devuelve "" si quedó escrito, o el motivo. */
    escribir(k, v) {
      if (memoria.get(k) === v) return "";
      try { respaldar(k); } catch { /* sin respaldo, igual se guarda */ }
      try { escribirEntero(archivo(k), v, false); memoria.set(k, v); porAsegurar.add(k); return ""; } catch (e) { return e.message; }
    },
    quitar(k) { try { respaldar(k, true); } catch { /* igual se quita */ } fs.rmSync(archivo(k), { force: true }); memoria.delete(k); porAsegurar.delete(k); },
    /** Pide al sistema que lo escrito llegue al disco. Hacerlo en cada letra haría lenta la escritura. */
    asegurar() { for (const k of porAsegurar) try { const f = fs.openSync(archivo(k), "r+"); fs.fsyncSync(f); fs.closeSync(f); } catch { /* se intenta en el siguiente */ } porAsegurar.clear(); },
  };
}
module.exports = { abrirAlmacen, escribirEntero };
