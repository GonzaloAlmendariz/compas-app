// Varios archivos en un .zip. @param archivos [[nombre, Uint8Array | texto]]. Dos con el mismo nombre se numeran.
import { strToU8, zipSync } from "fflate";

export function comprimir(archivos) {
  const out = {};
  for (const [nombre, datos] of archivos) {
    const [, base, fin] = nombre.match(/^(.*?)(\.[^.]+)?$/); let n = nombre;
    for (let i = 2; n in out; i++) n = `${base}-${i}${fin ?? ""}`;
    out[n] = [typeof datos === "string" ? strToU8(datos) : datos, { level: /\.(xlsx|docx|pptx|zip)$/i.test(nombre) ? 0 : 6 }]; // los de Office ya van comprimidos
  }
  return zipSync(out);
}
