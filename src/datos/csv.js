// Lectura de CSV. Kobo separa con punto y coma; también se aceptan coma y tabulación.
export function leerCsv(bytes) {
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : ""; // "Texto Unicode" de Excel
  let t = new TextDecoder(utf16 || "utf-8").decode(bytes);
  if (t.includes(String.fromCharCode(0xfffd))) t = new TextDecoder("windows-1252").decode(bytes); // guardado desde Excel en Windows
  t = t.replace(/^\ufeff/, "");
  const lineas = t.slice(0, 20000).replace(/"[^"]*"/g, "").split(/\r\n|\n|\r/).filter((x) => x.trim()).slice(0, 30);
  // El separador es el que parte más líneas en la misma cantidad de columnas. Un título encima de la tabla no lo decide
  const reparto = (s) => { const c = new Map(); for (const l of lineas) { const n = l.split(s).length; if (n > 1) c.set(n, (c.get(n) ?? 0) + 1); } return [...c].sort((x, y) => y[1] - x[1] || y[0] - x[0])[0] ?? [1, 0]; };
  const sep = [";", ",", "\t"].map((s) => [s, ...reparto(s)]).sort((x, y) => y[2] - x[2] || y[1] - x[1])[0][0];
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
  const llena = (f) => f.some((x) => x !== ""), primera = filas.findIndex(llena); // las filas en blanco del medio se conservan: separan la tabla de lo que sigue
  return [{ nombre: "Datos", filas: primera < 0 ? [] : filas.slice(primera, filas.findLastIndex(llena) + 1), ...(primera > 0 && { desde: primera }) }];
}
