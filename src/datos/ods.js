// Lee una hoja de LibreOffice (.ods). Devuelve lo mismo que leerXlsx: [{ nombre, filas }].
import { strFromU8, unzipSync } from "fflate";

const MALO = "El archivo no es una hoja de LibreOffice .ods válida", TOPE = 16384;
const hijos = (n, ...nombres) => [...n.children].filter((x) => nombres.includes(x.localName));
/** Filas de una tabla, también las que están dentro de un grupo o de un encabezado repetido. */
const filasDe = (n) => [...n.children].flatMap((x) => (x.localName === "table-row" ? [x] : /^table-(row-group|header-rows|rows)$/.test(x.localName) ? filasDe(x) : []));
const de = (n, nombre) => [...n.attributes].find((a) => a.localName === nombre)?.value;
function valor(c) {
  const tipo = de(c, "value-type"), v = de(c, "value");
  if (["float", "percentage", "currency"].includes(tipo)) return Number(v);
  if (tipo === "date") return (de(c, "date-value") ?? "").slice(0, 10);
  if (tipo === "boolean") return (de(c, "boolean-value") ?? "").toUpperCase();
  const t = hijos(c, "p").map((p) => p.textContent).join("\n");
  return /^(#(N\/[AD]|DIV\/0!|REF!|VALUE!|NAME\?)|Err:\d+)$/.test(t) ? "" : t;
}

export function leerOds(bytes) {
  let zip; try { zip = unzipSync(bytes, { filter: (f) => f.name === "content.xml" }); } catch { throw new Error(MALO); }
  if (!zip["content.xml"]) throw new Error(MALO);
  const doc = new DOMParser().parseFromString(strFromU8(zip["content.xml"]), "application/xml"), ocultas = new Set([...doc.getElementsByTagNameNS("*", "table-properties")].filter((x) => de(x, "display") === "false").map((x) => de(x.parentNode, "name")));
  const libro = doc.getElementsByTagNameNS("*", "spreadsheet")[0]; if (!libro) throw new Error(MALO);
  return hijos(libro, "table").map((h) => {
    const filas = [], escondidas = [], bajan = []; // bajan: celdas combinadas hacia abajo. Su valor vale para todas las filas que abarcan
    for (const f of filasDe(h)) {
      const fila = [];
      for (const c of hijos(f, "table-cell", "covered-table-cell")) {
        const x = c.localName === "covered-table-cell" ? "" : valor(c), veces = Number(de(c, "number-columns-repeated") ?? 1), alto = Number(de(c, "number-rows-spanned") ?? 1);
        if (x !== "" && alto > 1) bajan.push({ i: filas.length, j: fila.length, alto, x });
        if (fila.length + veces > TOPE - 1 && x === "") break; // el relleno hasta el borde de la hoja
        for (let k = 0; k < veces && fila.length < TOPE; k++) fila.push(x);
      }
      while (fila.length && fila.at(-1) === "") fila.pop();
      const veces = Number(de(f, "number-rows-repeated") ?? 1);
      for (let k = 0; k < (fila.length ? veces : Math.min(veces, 1)); k++) { if (fila.length && ["collapse", "filter"].includes(de(f, "visibility"))) escondidas.push(filas.length); filas.push([...fila]); }
    }
    for (const { i, j, alto, x } of bajan) for (let k = i + 1; k < Math.min(i + alto, filas.length); k++) { while (filas[k].length <= j) filas[k].push(""); filas[k][j] = x; }
    while (filas.length && !filas.at(-1).length) filas.pop();
    return { nombre: de(h, "name"), filas, ...(escondidas.length && { escondidas }), ...(ocultas.has(de(h, "style-name")) && { oculta: true }) };
  });
}
