// Lectura de CSV. Kobo separa con punto y coma; también se aceptan coma y tabulación.
export function leerCsv(bytes) {
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : ""; // "Texto Unicode" de Excel
  let t = new TextDecoder(utf16 || "utf-8").decode(bytes);
  if (t.includes(String.fromCharCode(0xfffd))) t = new TextDecoder("windows-1252").decode(bytes); // guardado desde Excel en Windows
  t = t.replace(/^\ufeff/, "");
  const primera = t.slice(0, t.search(/\r?\n|$/)).replace(/"[^"]*"/g, "");
  const sep = [";", ",", "\t"].map((s) => [s, primera.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const filas = [];
  let fila = [], campo = "", dentro = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dentro) {
      if (c !== '"') campo += c;
      else if (t[i + 1] === '"') { campo += '"'; i++; }
      else dentro = false;
    } else if (c === '"' && campo === "") dentro = true;
    else if (c === sep) { fila.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      fila.push(campo); filas.push(fila); fila = []; campo = "";
    } else campo += c;
  }
  if (campo !== "" || fila.length) { fila.push(campo); filas.push(fila); }
  return [{ nombre: "Datos", filas: filas.filter((f) => f.some((x) => x !== "")) }];
}
