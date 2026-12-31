// Descarga de archivos. Dentro de un artefacto de Claude la página no puede descargar sola: usa la función que da el visor.
let delVisor = null;
export const enVisor = () => typeof globalThis.claude?.use === "function";
if (enVisor()) globalThis.claude.use("downloads").then((d) => { delVisor = d; }).catch(() => {});

// En el programa de escritorio la persona elige la carpeta, y el aviso permite abrir el archivo
let alGuardar = () => {};
export const alGuardarArchivo = (f) => { alGuardar = f; };
async function enEscritorio(nombre, datos) { const r = await globalThis.compasEscritorio.descargar(nombre, typeof datos === "string" ? datos : new Uint8Array(await new Blob([datos]).arrayBuffer())); if (r.estado === "listo") alGuardar(r); return r.estado; }

/** @returns "listo", "cancelado" o "no" (este visor no permite descargas) */
export async function descargar(nombre, datos, tipo = "application/octet-stream") {
  if (globalThis.compasEscritorio) return enEscritorio(nombre, datos);
  const blob = new Blob([datos], { type: tipo });
  if (enVisor()) {
    delVisor ??= await Promise.race([globalThis.claude.use("downloads"), new Promise((r) => setTimeout(() => r(null), 4000))]).catch(() => null);
    if (!delVisor) return "no";
    try { await delVisor.save({ filename: nombre, data: blob }); return "listo"; }
    catch (e) { return e?.code === "declined" || e?.code === "rate_limited" ? "cancelado" : "no"; }
  }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return "listo";
}
