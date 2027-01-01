// Lo único que la app puede pedir al programa.
const { contextBridge, ipcRenderer: ipc, webUtils } = require("electron");
ipc.on("completa", (_, si) => { document.documentElement.dataset.completa = si ? "si" : "no"; }); // en pantalla completa, una Mac no muestra los botones de la ventana
contextBridge.exposeInMainWorld("compasEscritorio", {
  plataforma: process.platform,
  almacen: { leer: (k) => ipc.sendSync("almacen", "leer", k), claves: () => ipc.sendSync("almacen", "claves"), escribir: (k, v) => ipc.sendSync("almacen", "escribir", k, v), quitar: (k) => ipc.sendSync("almacen", "quitar", k) },
  enlace: (semilla) => ipc.sendSync("enlace", semilla),
  lugarDe: (archivo) => { const ruta = webUtils.getPathForFile(archivo); return ruta ? { ruta, fecha: ipc.sendSync("fecha", ruta) } : {}; },
  estado: (x) => ipc.send("estado", x),
  enlazar: (semilla, archivo) => ipc.invoke("enlazar", semilla, archivo),
  guardarEstudio: (x) => ipc.invoke("guardar-estudio", x),
  descargar: (nombre, datos) => ipc.invoke("descargar", nombre, datos),
  kobo: (que, x) => ipc.invoke("kobo", que, x),
  mostrar: (ruta, como) => ipc.invoke("mostrar", ruta, como),
  listo: () => ipc.send("listo"),
  alOrdenar: (f) => { const g = (_, x) => f(x); ipc.on("orden", g); return () => ipc.off("orden", g); },
  terminado: (id, bien) => ipc.send("terminado", id, bien),
});
