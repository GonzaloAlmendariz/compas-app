// Lectura y escritura de Excel (.xlsx) en el navegador. Un .xlsx es un ZIP con archivos XML.
// Cubre lo que usan las exportaciones de Kobo: texto, números, fechas y varias hojas. No lee fórmulas sin valor guardado ni .xls antiguos.
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

const xml = (bytes) => new DOMParser().parseFromString(strFromU8(bytes), "application/xml");
const todos = (nodo, nombre) => [...nodo.getElementsByTagNameNS("*", nombre)];
const texto = (nodo) => todos(nodo, "t").filter((t) => t.parentNode.localName !== "rPh").map((t) => t.textContent).join("");

const columna = (ref) => [...ref.match(/^[A-Z]+/)[0]].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1;
const letra = (i) => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };

const FECHAS_FIJAS = new Set([14, 15, 16, 17, 22, 27, 30, 36, 50, 57]);
const esFormatoFecha = (codigo) => /[dy]/i.test(codigo.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, ""));

function fechaDesdeSerie(serie, base1904) {
  const ms = Math.round((serie - (base1904 ? 24107 : 25569)) * 86400000);
  const iso = new Date(ms).toISOString();
  return Number.isInteger(serie) ? iso.slice(0, 10) : iso.slice(0, 19);
}

/** @param bytes Uint8Array @returns [{ nombre, filas: [[valor]] }] */
export function leerXlsx(bytes) {
  let zip;
  try { zip = unzipSync(bytes); } catch { throw new Error("El archivo no es un Excel .xlsx válido"); }
  if (!zip["xl/workbook.xml"]) throw new Error("El archivo no es un Excel .xlsx válido");
  const libro = xml(zip["xl/workbook.xml"]);
  const base1904 = ["1", "true"].includes(todos(libro, "workbookPr")[0]?.getAttribute("date1904"));
  const rutas = Object.fromEntries(todos(xml(zip["xl/_rels/workbook.xml.rels"]), "Relationship").map((r) => {
    const t = r.getAttribute("Target");
    return [r.getAttribute("Id"), t.startsWith("/") ? t.slice(1) : `xl/${t}`];
  }));
  const compartidos = zip["xl/sharedStrings.xml"] ? todos(xml(zip["xl/sharedStrings.xml"]), "si").map(texto) : [];
  let deFecha = [];
  if (zip["xl/styles.xml"]) {
    const est = xml(zip["xl/styles.xml"]);
    const propios = Object.fromEntries(todos(est, "numFmt").map((n) => [n.getAttribute("numFmtId"), n.getAttribute("formatCode")]));
    deFecha = todos(todos(est, "cellXfs")[0] ?? est, "xf").map((x) => {
      const id = x.getAttribute("numFmtId");
      return FECHAS_FIJAS.has(Number(id)) || (propios[id] ? esFormatoFecha(propios[id]) : false);
    });
  }
  return todos(libro, "sheet").map((h) => {
    const id = h.getAttribute("r:id") ?? h.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const hoja = zip[rutas[id]];
    const filas = [];
    if (hoja) for (const f of todos(xml(hoja), "row")) {
      const fila = [];
      let siguiente = 0;
      for (const c of todos(f, "c")) {
        const i = c.getAttribute("r") ? columna(c.getAttribute("r")) : siguiente;
        siguiente = i + 1;
        const t = c.getAttribute("t"), v = todos(c, "v")[0]?.textContent ?? "";
        fila[i] = t === "s" ? compartidos[Number(v)] ?? "" : t === "inlineStr" ? texto(c) : t === "str" || t === "d" ? v : t === "b" ? (v === "1" ? "TRUE" : "FALSE") : t === "e" ? ""
          : v === "" ? "" : deFecha[Number(c.getAttribute("s"))] ? fechaDesdeSerie(Number(v), base1904) : Number(v);
      }
      const n = Number(f.getAttribute("r"));
      while (n && filas.length < n - 1 && n < 1e5) filas.push([]);
      filas.push(Array.from(fila, (x) => x ?? ""));
    }
    return { nombre: h.getAttribute("name"), filas };
  });
}

const esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Avisos y listas de una hoja. Advierten sin impedir: lo que no encaja se resuelve después en Revisión. */
function validaciones(l = []) {
  const at = (t, n) => esc(String(t ?? "").slice(0, n)).replace(/"/g, "&quot;");
  return l.length ? `<dataValidations count="${l.length}">${l.map((v) => `<dataValidation${v.tipo ? ` type="${v.tipo}" errorStyle="warning" showErrorMessage="1" errorTitle="Revisa el valor" error="${at(v.error, 225)}"` : ""} allowBlank="1" showInputMessage="1" promptTitle="${at(v.titulo, 32)}" prompt="${at(v.ayuda, 255)}" sqref="${v.rango}">${v.tipo ? `<formula1>${esc(v.uno)}</formula1>${v.dos === undefined ? "" : `<formula2>${esc(v.dos)}</formula2>`}` : ""}</dataValidation>`).join("")}</dataValidations>` : "";
}

/** @param hojas [{ nombre, filas, anchos?, ajustar?, oculta?, validaciones? }]. La primera fila va en negrita y fija. @returns Uint8Array */
export function escribirXlsx(hojas) {
  const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const ns = "http://schemas.openxmlformats.org";
  const celda = (v, i, n, ajustar) => {
    const s = n ? (ajustar ? ' s="2"' : "") : ' s="1"';
    if (v === null || v === undefined || v === "") return "";
    if (v.f) return `<c r="${letra(i)}${n + 1}"${s}><f>${esc(v.f)}</f>${typeof v.v === "number" ? `<v>${v.v}</v>` : ""}</c>`; // fórmula con su valor ya calculado
    return typeof v === "number" ? `<c r="${letra(i)}${n + 1}"${s}><v>${v}</v></c>` : `<c r="${letra(i)}${n + 1}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  };
  const archivos = {
    "[Content_Types].xml": `${cab}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${cab}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${cab}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets>${hojas.map((h, i) => `<sheet name="${esc(h.nombre).replace(/"/g, "&quot;").slice(0, 31)}" sheetId="${i + 1}"${h.oculta ? ' state="hidden"' : ""} r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${cab}<Relationships xmlns="${ns}/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `${cab}<styleSheet xmlns="${ns}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  hojas.forEach((h, k) => {
    const n = Math.max(1, ...h.filas.map((f) => f.length));
    const cols = Array.from({ length: n }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${h.anchos?.[i] ?? 18}" customWidth="1"/>`).join("");
    archivos[`xl/worksheets/sheet${k + 1}.xml`] = `${cab}<worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${h.filas.map((f, r) => `<row r="${r + 1}">${f.map((v, i) => celda(v, i, r, h.ajustar)).join("")}</row>`).join("")}</sheetData>${validaciones(h.validaciones)}</worksheet>`;
  });
  return zipSync(Object.fromEntries(Object.entries(archivos).map(([k, v]) => [k, strToU8(v)])));
}
