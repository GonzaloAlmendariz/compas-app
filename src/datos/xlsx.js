// Lectura y escritura de Excel (.xlsx) en el navegador. Un .xlsx es un ZIP con archivos XML.
// Cubre lo que usan las exportaciones de Kobo: texto, números, fechas y varias hojas. No lee fórmulas sin valor guardado. Los .xls antiguos están en xls.js.
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

const xml = (bytes) => new DOMParser().parseFromString(strFromU8(bytes), "application/xml");
const todos = (nodo, nombre) => [...nodo.getElementsByTagNameNS("*", nombre)];
const texto = (nodo) => todos(nodo, "t").filter((t) => t.parentNode.localName !== "rPh").map((t) => t.textContent).join("");

const columna = (ref) => [...ref.match(/^[A-Z]+/)[0]].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1;
const letra = (i) => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };

export const FECHAS_FIJAS = new Set([14, 15, 16, 17, 22, 27, 30, 36, 50, 57]);
export const esFormatoFecha = (codigo) => /[dy]/i.test(codigo.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, ""));

export function fechaDesdeSerie(serie, base1904) {
  const ms = Math.round((serie - (base1904 ? 24107 : 25569)) * 86400000);
  const iso = new Date(ms).toISOString();
  return Number.isInteger(serie) ? iso.slice(0, 10) : iso.slice(0, 19);
}

/** Repite el valor de cada celda combinada en las filas que abarca. combinadas: [[primera fila, última, columna]] */
export function bajarCombinadas(filas, combinadas) {
  for (const [f, g, j] of combinadas) { const v = filas[f]?.[j]; if (v !== undefined && v !== "") for (let i = f + 1; i <= Math.min(g, filas.length - 1); i++) { while (filas[i].length < j) filas[i].push(""); filas[i][j] = v; } }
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
    const filas = [], escondidas = []; // filas que un filtro o alguien ocultó. Se leen, y quien carga decide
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
      if (["1", "true"].includes(f.getAttribute("hidden")) && fila.some((x) => x !== undefined && x !== "")) escondidas.push(filas.length);
      filas.push(Array.from(fila, (x) => x ?? ""));
    }
    // Una celda combinada hacia abajo guarda su valor solo en la primera fila. Vale para todas las que abarca
    if (hoja) bajarCombinadas(filas, todos(xml(hoja), "mergeCell").map((m) => { const [a, b] = m.getAttribute("ref").split(":"), [f, g] = [a, b ?? a].map((x) => Number(x.replace(/\D/g, "")) - 1); return [f, g, columna(a)]; }));
    return { nombre: h.getAttribute("name"), filas, ...(escondidas.length && { escondidas }), ...(["hidden", "veryHidden"].includes(h.getAttribute("state")) && { oculta: true }) };
  });
}

const esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Avisos y listas de una hoja. Advierten sin impedir: lo que no encaja se resuelve después en Revisión. */
function validaciones(l = []) {
  const at = (t, n) => esc(String(t ?? "").slice(0, n)).replace(/"/g, "&quot;");
  return l.length ? `<dataValidations count="${l.length}">${l.map((v) => `<dataValidation${v.tipo ? ` type="${v.tipo}" errorStyle="warning" showErrorMessage="1" errorTitle="Revisa el valor" error="${at(v.error, 225)}"` : ""} allowBlank="1" showInputMessage="1" promptTitle="${at(v.titulo, 32)}" prompt="${at(v.ayuda, 255)}" sqref="${v.rango}">${v.tipo ? `<formula1>${esc(v.uno)}</formula1>${v.dos === undefined ? "" : `<formula2>${esc(v.dos)}</formula2>`}` : ""}</dataValidation>`).join("")}</dataValidations>` : "";
}

// Estilos opcionales de una celda: { v, f?, estilo }. El orden es su número en styles.xml
// La última letra de la lista, con comillas simples, es la que mide el ancho de las columnas: no cambia con la identidad
const ESTILOS = ["normal", "negrita", "cabeza", "decimal", "decimalFuerte", "fuerte", "texto", "marca", "fecha", "titulo", "nota", "entrada", "cuenta", "cuentaFuerte", "entradaNumero", "entradaDecimal", "cabezaNumero", "estado", "cabezaEstado"];
const PX = 9525, dibujosDe = (hojas) => hojas.filter((h) => h.dibujos?.length);
/** Gráficos e imágenes de una hoja, con sus relaciones. */
function dibujar(h, n, primero, ns, cab, archivos, tipos) {
  const r = `${ns}/officeDocument/2006/relationships`, lado = [], rels = [];
  h.dibujos.forEach((d, i) => {
    const id = `rId${i + 1}`, nombre = esc(d.nombre).replace(/"/g, "&quot;"), ruta = d.xml ? `charts/chart${primero + i}.xml` : `media/imagen${primero + i}.png`, caja = `<xdr:from><xdr:col>${d.col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${d.fila}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${Math.round(d.ancho * PX)}" cy="${Math.round(d.alto * PX)}"/>`, suyo = `<xdr:cNvPr id="${i + 2}" name="${d.xml ? "Gráfico" : "Imagen"} ${i + 1}" descr="${nombre}"/>`;
    archivos[`xl/${ruta}`] = d.xml ?? d.bytes; if (d.xml) tipos.push([`/xl/${ruta}`, "drawingml.chart"]); rels.push(`<Relationship Id="${id}" Type="${r}/${d.xml ? "chart" : "image"}" Target="../${ruta}"/>`);
    lado.push(`<xdr:oneCellAnchor>${caja}${d.xml ? `<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr>${suyo}<xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${ns}/drawingml/2006/chart"><c:chart xmlns:c="${ns}/drawingml/2006/chart" r:id="${id}"/></a:graphicData></a:graphic></xdr:graphicFrame>` : `<xdr:pic><xdr:nvPicPr>${suyo}<xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>`}<xdr:clientData/></xdr:oneCellAnchor>`);
  });
  archivos[`xl/drawings/drawing${n}.xml`] = `${cab}<xdr:wsDr xmlns:xdr="${ns}/drawingml/2006/spreadsheetDrawing" xmlns:a="${ns}/drawingml/2006/main" xmlns:r="${r}">${lado.join("")}</xdr:wsDr>`;
  archivos[`xl/drawings/_rels/drawing${n}.xml.rels`] = `${cab}<Relationships xmlns="${ns}/package/2006/relationships">${rels.join("")}</Relationships>`; tipos.push([`/xl/drawings/drawing${n}.xml`, "drawing"]);
}
/** Barras dentro de las celdas. La segunda parte, que solo lee Excel, las deja de un solo tono y sin borde. */
const MS = "http://schemas.microsoft.com/office", idBarra = (i) => `{4347B000-0000-4000-8000-${String(i + 1).padStart(12, "0")}}`;
const barrasDe = (l = []) => l.map((x, i) => `<conditionalFormatting sqref="${x}"><cfRule type="dataBar" priority="${i + 1}"><dataBar><cfvo type="num" val="0"/><cfvo type="num" val="100"/><color rgb="FFADB9FE"/></dataBar><extLst><ext xmlns:x14="${MS}/spreadsheetml/2009/9/main" uri="{B025F937-C7B1-47D3-B67F-A62EFF666E3E}"><x14:id>${idBarra(i)}</x14:id></ext></extLst></cfRule></conditionalFormatting>`).join("");
const barrasPlanas = (l = []) => (l.length ? `<extLst><ext xmlns:x14="${MS}/spreadsheetml/2009/9/main" uri="{78C0D931-6437-407d-A8EE-F0AAD7539E65}"><x14:conditionalFormattings>${l.map((x, i) => `<x14:conditionalFormatting xmlns:xm="${MS}/excel/2006/main"><x14:cfRule type="dataBar" id="${idBarra(i)}"><x14:dataBar minLength="0" maxLength="100" gradient="0"><x14:cfvo type="num"><xm:f>0</xm:f></x14:cfvo><x14:cfvo type="num"><xm:f>100</xm:f></x14:cfvo></x14:dataBar></x14:cfRule><xm:sqref>${x}</xm:sqref></x14:conditionalFormatting>`).join("")}</x14:conditionalFormattings></ext></extLst>` : "");
/** @param hojas [{ nombre, filas, anchos?, columnas?, horizontal?, ajustar?, cabeza?, oculta?, validaciones?, tablero?, altos?, escala?, saltos?, barras?, dibujos? }]. La primera fila va en negrita y fija, o con el color de marca si lleva cabeza. columnas: cuántas quedan fijas. horizontal: se imprime a lo ancho de una hoja. tablero: sin cuadrícula ni fila fija, con cada celda en su estilo. altos: { fila: puntos }. escala y saltos: porcentaje al imprimir y filas tras las que empieza otra página. barras: rangos de 0 a 100 con una barra dentro de la celda. dibujos: [{ xml de un gráfico o bytes de un PNG, nombre, col, fila, ancho, alto }], en píxeles y desde la celda indicada. @param tema cambia los colores de los estilos @returns Uint8Array */
export function escribirXlsx(hojas, tema = (x) => x) {
  const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const ns = "http://schemas.openxmlformats.org";
  const celda = (v, i, n, { ajustar, cabeza }) => {
    const k = v?.estilo ? ESTILOS.indexOf(v.estilo) : n || cabeza === null ? (ajustar ? 6 : 0) : cabeza ? 2 : 1, s = k ? ` s="${k}"` : "";
    if (v?.estilo && !v.f) { const x = v.v; if (x === null || x === undefined || x === "") return `<c r="${letra(i)}${n + 1}"${s}/>`; v = x; }
    if (v === null || v === undefined || v === "") return "";
    if (v.f) return `<c r="${letra(i)}${n + 1}"${s}${typeof v.v === "string" ? ' t="str"' : ""}><f${v.matriz ? ` t="array" ref="${letra(i)}${n + 1}"` : ""}>${esc(v.f)}</f>${v.v === null || v.v === undefined ? "" : `<v>${esc(v.v)}</v>`}</c>`; // fórmula con su valor ya calculado
    return typeof v === "number" ? `<c r="${letra(i)}${n + 1}"${s}><v>${v}</v></c>` : `<c r="${letra(i)}${n + 1}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  };
  const dibujos = {}, tipos = []; let primero = 1; dibujosDe(hojas).forEach((h, i) => { dibujar(h, i + 1, primero, ns, cab, dibujos, tipos); primero += h.dibujos.length; });
  const archivos = {
    "[Content_Types].xml": `${cab}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${Object.keys(dibujos).some((k) => k.endsWith(".png")) ? '<Default Extension="png" ContentType="image/png"/>' : ""}<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}${tipos.map(([k, v]) => `<Override PartName="${k}" ContentType="application/vnd.openxmlformats-officedocument.${v}+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${cab}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${cab}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets>${hojas.map((h, i) => `<sheet name="${esc(h.nombre).replace(/"/g, "&quot;").slice(0, 31)}" sheetId="${i + 1}"${h.oculta ? ' state="hidden"' : ""} r:id="rId${i + 1}"/>`).join("")}</sheets>${titulosAlImprimir(hojas)}</workbook>`,
    "xl/_rels/workbook.xml.rels": `${cab}<Relationships xmlns="${ns}/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `${cab}<styleSheet xmlns="${ns}/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="0.0"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="7"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF4347B0"/><name val="Calibri"/></font><font><b/><sz val="18"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF46495B"/><name val="Calibri"/></font><font><sz val="11"/><name val='Calibri'/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4347B0"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE7EBFB"/></patternFill></fill></fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFDFE1EB"/></bottom><diagonal/></border><border>${["left", "right", "top", "bottom"].map((x) => `<${x} style="thin"><color rgb="FF7D8296"/></${x}>`).join("")}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="6" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="19"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>${[["0", 2, 2, 'horizontal="left" vertical="center" wrapText="1"'], ["164", 0, 0, 'vertical="top"'], ["164", 1, 3, 'vertical="top"'], ["0", 1, 3, 'vertical="top" wrapText="1"'], ["0", 0, 0, 'vertical="top" wrapText="1"'], ["164", 3, 3, 'vertical="top"']].map(([num, letra, relleno, alinea]) => `<xf numFmtId="${num}" fontId="${letra}" fillId="${relleno}" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${alinea}/></xf>`).join("")}<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>${[["0", 4, 2, 0, 'horizontal="left" vertical="center"'], ["0", 5, 0, 0, 'vertical="top"'], ["0", 1, 3, 2, 'horizontal="left" vertical="center"'], ["3", 0, 0, 1, 'vertical="top"'], ["3", 1, 3, 1, 'vertical="top"'], ["3", 1, 0, 2, 'vertical="top"'], ["164", 1, 0, 2, 'vertical="top"'], ["0", 2, 2, 0, 'horizontal="right" vertical="center" wrapText="1"'], ["0", 0, 0, 1, 'horizontal="left" vertical="top" indent="1"'], ["0", 2, 2, 0, 'horizontal="left" vertical="center" indent="1"']].map(([num, letra, relleno, borde, alinea]) => `<xf numFmtId="${num}" fontId="${letra}" fillId="${relleno}" borderId="${borde}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${alinea}/></xf>`).join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  hojas.forEach((h, k) => {
    const n = Math.max(1, ...h.filas.map((f) => f.length));
    const cols = Array.from({ length: n }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${h.anchos?.[i] ?? 18}" customWidth="1"/>`).join("");
    archivos[`xl/worksheets/sheet${k + 1}.xml`] = `${cab}<worksheet xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships">${h.horizontal && !h.escala ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : ""}<sheetViews><sheetView${h.tablero ? ' showGridLines="0"' : ""} workbookViewId="0">${h.tablero ? "" : `<pane${h.columnas ? ` xSplit="${h.columnas}"` : ""} ySplit="1" topLeftCell="${letra(h.columnas ?? 0)}2" activePane="${h.columnas ? "bottomRight" : "bottomLeft"}" state="frozen"/>`}</sheetView></sheetViews><cols>${cols}</cols><sheetData>${h.filas.map((f, r) => `<row r="${r + 1}"${h.altos?.[r + 1] ? ` ht="${h.altos[r + 1]}" customHeight="1"` : ""}>${f.map((v, i) => celda(v, i, r, h.tablero ? { ajustar: false, cabeza: null } : h)).join("")}</row>`).join("")}</sheetData>${barrasDe(h.barras)}${validaciones(h.validaciones)}${h.horizontal ? '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape"' : ""}${h.horizontal ? (h.escala ? ` scale="${h.escala}"/>` : ' fitToWidth="1" fitToHeight="0"/>') : ""}${h.saltos?.length ? `<rowBreaks count="${h.saltos.length}" manualBreakCount="${h.saltos.length}">${h.saltos.map((x) => `<brk id="${x}" max="16383" man="1"/>`).join("")}</rowBreaks>` : ""}${h.dibujos?.length ? '<drawing r:id="rId1"/>' : ""}${barrasPlanas(h.barras)}</worksheet>`;
    if (h.dibujos?.length) archivos[`xl/worksheets/_rels/sheet${k + 1}.xml.rels`] = `${cab}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${dibujosDe(hojas).indexOf(h) + 1}.xml"/></Relationships>`;
  });
  const conTema = new Set(["xl/styles.xml", ...hojas.flatMap((h, k) => (h.barras?.length ? [`xl/worksheets/sheet${k + 1}.xml`] : []))]);
  return zipSync(Object.fromEntries(Object.entries({ ...archivos, ...dibujos }).map(([k, v]) => [k, typeof v !== "string" ? v : strToU8(conTema.has(k) || k.startsWith("xl/charts/") ? tema(v) : v)])));
}
/** La primera fila de una hoja horizontal se repite en cada página impresa. */
function titulosAlImprimir(hojas) {
  const l = hojas.flatMap((h, i) => (h.horizontal && !h.tablero && h.filas.length > 1 ? [`<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${esc(h.nombre.slice(0, 31).replace(/'/g, "''"))}'!$1:$1</definedName>`] : []));
  return l.length ? `<definedNames>${l.join("")}</definedNames>` : "";
}
