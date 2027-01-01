// Las respuestas que Kobo entrega en línea, como la hoja que da al descargarlas. Así se leen y se comprueban igual que un archivo. Funciones puras.
const PROPIAS = ["_id", "_uuid", "_submission_time"];
/** Un texto que solo cambia si cambia lo que verá quien responde, para saber si la encuesta publicada quedó atrás. @param hojas las de xlsform() */
export function huellaDe(hojas) {
  const t = JSON.stringify(hojas.map((h) => (h.nombre === "settings" ? h.filas.map((f) => f.filter((_, k) => h.filas[0][k] !== "version")) : h.filas)));
  let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}
/** @param respuestas lo que da Kobo: una por envío, con el nombre de cada pregunta y, si está en una sección, el de la sección antes. @returns [{ nombre, filas }] */
export function hojasDeRespuestas(respuestas) {
  const claves = [...new Set(respuestas.flatMap((r) => Object.keys(r)))].filter((k) => PROPIAS.includes(k) || !/^(_|meta\/|formhub\/|__)/.test(k)).filter((k) => respuestas.every((r) => r[k] === null || typeof r[k] !== "object"));
  const l = [...claves.filter((k) => !PROPIAS.includes(k)), ...PROPIAS.filter((k) => claves.includes(k))];
  return [{ nombre: "respuestas", filas: [l, ...respuestas.map((r) => l.map((k) => (r[k] === null || r[k] === undefined ? "" : String(r[k]))))] }];
}
