// Descarga de archivos. Dentro de un artefacto de Claude la página no puede descargar sola: usa la función que da el visor.
let delVisor = null;
export const enVisor = () => typeof globalThis.claude?.use === "function";
if (enVisor()) globalThis.claude.use("downloads").then((d) => { delVisor = d; }).catch(() => {});

/** @returns "listo", "cancelado" o "no" (este visor no permite descargas) */
export async function descargar(nombre, datos, tipo = "application/octet-stream") {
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
