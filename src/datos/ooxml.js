// Piezas comunes de Word y PowerPoint: el paquete ZIP y los gráficos, que quedan editables con sus datos en una hoja de Excel.
import { strToU8, zipSync } from "fflate";
import { redondear } from "../dominio/util.js";
import { conMiles } from "../dominio/medicion/estandar.js";
import { pintar } from "./aspecto.js";
import { escribirXlsx } from "./xlsx.js";

export const CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = "http://schemas.openxmlformats.org", REL = `${NS}/officeDocument/2006/relationships`;
export const esc = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Mismos valores que tokens.css. Los archivos no pueden leer variables de CSS
export const COLOR = { marca: "4347B0", marca2: "5B61E7", marca3: "ADB9FE", fuerte: "353991", fondoMarca: "E7EBFB", sobreMarca: "DFE3FB", base: "8A90A8", no: "D3D6E2", acento: "4347B1", tinta: "161926", tinta2: "46495B", tinta3: "5D6074", linea: "DFE1EB", suave: "F2F2F6" };
export const LETRA = "Arial"; // está en Windows y en Mac: el archivo se ve igual en ambos

/** @param partes { ruta: texto o bytes } @param tipos { "/ruta": tipo de contenido } */
export function paquete(partes, tipos, tema = {}) {
  const cont = `${CAB}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${Object.keys(partes).some((k) => k.endsWith(".jpeg")) ? '<Default Extension="jpeg" ContentType="image/jpeg"/>' : ""}<Default Extension="xlsx" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"/>${Object.entries(tipos).map(([k, v]) => `<Override PartName="${k}" ContentType="application/vnd.openxmlformats-${v}+xml"/>`).join("")}</Types>`;
  return zipSync(Object.fromEntries(Object.entries({ "[Content_Types].xml": cont, ...partes }).map(([k, v]) => [k, typeof v === "string" ? strToU8(pintar(v, tema)) : v])));
}
export const relaciones = (lista) => `${CAB}<Relationships xmlns="${NS}/package/2006/relationships">${lista.map(([id, tipo, destino]) => `<Relationship Id="${id}" Type="${tipo.includes("/") ? tipo : `${REL}/${tipo}`}" Target="${destino}"/>`).join("")}</Relationships>`;
export const propiedades = (titulo) => `${CAB}<cp:coreProperties xmlns:cp="${NS}/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(titulo)}</dc:title><dc:language>es-PE</dc:language></cp:coreProperties>`;

/** Añade los gráficos al paquete. raiz: "word" o "ppt" */
export function ponerGraficos(raiz, graficos, partes, tipos) {
  graficos.forEach((g, i) => {
    const n = i + 1;
    partes[`${raiz}/charts/chart${n}.xml`] = g.xml; partes[`${raiz}/charts/_rels/chart${n}.xml.rels`] = relaciones([["rId1", "package", `../embeddings/datos${n}.xlsx`]]);
    partes[`${raiz}/embeddings/datos${n}.xlsx`] = escribirXlsx([{ nombre: "datos", filas: g.filas }]);
    tipos[`/${raiz}/charts/chart${n}.xml`] = "officedocument.drawingml.chart";
  });
}
/** Imagen incrustada. Medidas en EMU */
export const imagen = (rid, cx, cy, prefijo) => `<${prefijo}:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></${prefijo}:blipFill><${prefijo}:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></${prefijo}:spPr>`;
export const marcoGrafico = (rid) => `<a:graphic><a:graphicData uri="${NS}/drawingml/2006/chart"><c:chart xmlns:c="${NS}/drawingml/2006/chart" r:id="${rid}"/></a:graphicData></a:graphic>`;

/* ---------- Gráficos ---------- */
export const CIEN = { minimo: 0, maximo: 100 }; // escala de un porcentaje
/** Eje de valores: deja lugar arriba para el último rótulo. f: cuánto vale una unidad de la escala de 100 */
const deEscala = ({ minimo, maximo }) => ({ f: (maximo - minimo) / 100, eje: { min: minimo, max: minimo + (maximo - minimo) * 1.12, unidad: (maximo - minimo) / 2 } });
/** Formato de los números de una escala: un conteo no lleva decimales. */
const formato = (escala) => (escala.entero ? "#,##0" : escala.maximo >= 1000 ? "#,##0.0" : "0.0");
/** El mismo número escrito, para la vista previa. */
export const enGrafico = (x, escala) => conMiles(escala?.entero ? redondear(x, 0) : redondear(x, 1).toFixed(1));
const v1 = (x) => (x === null ? "" : redondear(x, 1));
const relleno = (c) => `<a:solidFill><a:srgbClr val="${c}"/></a:solidFill>`, NADA = "<a:noFill/>", SIN = "<a:ln><a:noFill/></a:ln>";
const letra = (t, c, b = 0, junto = 0) => `<c:txPr><a:bodyPr${junto ? ' wrap="none"' : ""}/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${t * 100}" b="${b}">${relleno(c)}<a:latin typeface="${LETRA}"/></a:defRPr></a:pPr><a:endParaRPr lang="es-PE"/></a:p></c:txPr>`;
const col = (c, n) => `datos!$${c}$2:$${c}$${n + 1}`;
const nums = (ref, xs) => `<c:numRef><c:f>${ref}</c:f><c:numCache><c:formatCode>0.0</c:formatCode><c:ptCount val="${xs.length}"/>${xs.map((x, i) => (x === null || x === "" ? "" : `<c:pt idx="${i}"><c:v>${x}</c:v></c:pt>`)).join("")}</c:numCache></c:numRef>`;
const textos = (ref, xs) => `<c:strRef><c:f>${ref}</c:f><c:strCache><c:ptCount val="${xs.length}"/>${xs.map((x, i) => `<c:pt idx="${i}"><c:v>${esc(x)}</c:v></c:pt>`).join("")}</c:strCache></c:strRef>`;
const serie = (i, c, nombre) => `<c:idx val="${i}"/><c:order val="${i}"/><c:tx>${textos(`datos!$${c}$1`, [nombre])}</c:tx>`;
const ver = (val, cat = 0) => `<c:showLegendKey val="0"/><c:showVal val="${val}"/><c:showCatName val="${cat}"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/>`;
const ejeV = (id, otro, pos, t, { quitar = 0, rejilla = 1, max = 100, min = 0, unidad = 25, invertir = 0, tras = "between" } = {}) => `<c:valAx><c:axId val="${id}"/><c:scaling><c:orientation val="${invertir ? "maxMin" : "minMax"}"/><c:max val="${max}"/><c:min val="${min}"/></c:scaling><c:delete val="${quitar}"/><c:axPos val="${pos}"/>${rejilla ? `<c:majorGridlines><c:spPr><a:ln w="9525">${relleno(COLOR.linea)}</a:ln></c:spPr></c:majorGridlines>` : ""}<c:numFmt formatCode="${max >= 1000 ? "#,##0" : "General"}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="${quitar ? "none" : "nextTo"}"/><c:spPr>${SIN}</c:spPr>${letra(t, COLOR.tinta3)}<c:crossAx val="${otro}"/><c:crosses val="${invertir === 2 ? "max" : "autoZero"}"/><c:crossBetween val="${tras}"/><c:majorUnit val="${unidad}"/></c:valAx>`;
const ejeC = (id, otro, pos, t, invertir = 0, salto = 1) => `<c:catAx><c:axId val="${id}"/><c:scaling><c:orientation val="${invertir ? "maxMin" : "minMax"}"/></c:scaling><c:delete val="0"/><c:axPos val="${pos}"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr>${SIN}</c:spPr>${letra(t, COLOR.tinta)}<c:crossAx val="${otro}"/><c:crosses val="autoZero"/><c:auto val="0"/><c:lblAlgn val="ctr"/><c:lblOffset val="60"/><c:tickLblSkip val="${salto}"/><c:noMultiLvlLbl val="0"/></c:catAx>`;
const area = (dentro, leyenda = "", caja = "") => `${CAB}<c:chartSpace xmlns:c="${NS}/drawingml/2006/chart" xmlns:a="${NS}/drawingml/2006/main" xmlns:r="${REL}"><c:date1904 val="0"/><c:roundedCorners val="0"/><c:chart><c:autoTitleDeleted val="1"/><c:plotArea>${caja || "<c:layout/>"}${dentro}<c:spPr>${NADA}</c:spPr></c:plotArea>${leyenda}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr>${NADA}${SIN}</c:spPr><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr><a:latin typeface="${LETRA}"/></a:defRPr></a:pPr><a:endParaRPr lang="es-PE"/></a:p></c:txPr><c:externalData r:id="rId1"><c:autoUpdate val="0"/></c:externalData></c:chartSpace>`;
const L = (i) => String.fromCharCode(65 + i);

/** Tonos de marca para lo que suma y grises para lo que no. */
export function coloresDeRespuestas(partes) {
  const si = [COLOR.fuerte, COLOR.marca2, COLOR.marca3, "7B84F0", "D0D7FE"], no = [COLOR.no, "A2A6B8", "BFC3D2", "7D8296"];
  let i = 0, j = 0;
  return partes.map((p) => p.tono ?? (p.suma ? si[i++ % si.length] : no[j++ % no.length]));
}
const claro = (c) => ![COLOR.fuerte, COLOR.marca2, "7D8296"].includes(c);

/** Una barra de 100 % por medición, con el porcentaje de cada respuesta. */
export function graficoRespuestas(dist, t = 9, primera = "Medición", escala = CIEN) {
  const op = dist[0].partes, tonos = coloresDeRespuestas(op), cats = dist.map((d) => d.nombre), n = cats.length;
  const series = op.map((o, i) => {
    const xs = dist.map((d) => v1(d.partes[i].pct));
    return `<c:ser>${serie(i, L(i + 1), o.rotulo)}<c:spPr>${relleno(tonos[i])}<a:ln w="19050">${relleno("FFFFFF")}</a:ln></c:spPr><c:invertIfNegative val="0"/><c:dLbls>${xs.map((x, k) => (x === "" || x < 6 ? `<c:dLbl><c:idx val="${k}"/><c:delete val="1"/></c:dLbl>` : "")).join("")}<c:numFmt formatCode="${formato(escala)}" sourceLinked="0"/><c:spPr>${NADA}${SIN}</c:spPr>${letra(t, claro(tonos[i]) ? COLOR.tinta : "FFFFFF", 0, 1)}<c:dLblPos val="ctr"/>${ver(1)}</c:dLbls><c:cat>${textos(col("A", n), cats)}</c:cat><c:val>${nums(col(L(i + 1), n), xs)}</c:val></c:ser>`;
  }).join("");
  return { clase: "respuestas", t, tonos, filas: [[primera, ...op.map((o) => o.rotulo)], ...dist.map((d) => [d.nombre, ...d.partes.map((x) => v1(x.pct))])],
    xml: area(`<c:barChart><c:barDir val="bar"/><c:grouping val="percentStacked"/><c:varyColors val="0"/>${series}<c:gapWidth val="35"/><c:overlap val="100"/><c:axId val="1"/><c:axId val="2"/></c:barChart>${ejeC(1, 2, "l", t, 1)}${ejeV(2, 1, "t", t, { quitar: 1, rejilla: 0, max: 1, unidad: 1 })}`, `<c:legend><c:legendPos val="b"/><c:overlay val="0"/>${letra(t, COLOR.tinta2)}</c:legend>`) };
}

/* Tonos de un cuadro. El primero es el de la institución; los otros tres se distinguen entre sí también con daltonismo (probados el 1 ene 2027) */
const SERIES = ["4347B0", "C96F1A", "1F9384", "8E2A63"], ESCALA = ["E7EBFB", "D0D7FE", "ADB9FE", "7B84F0", "5B61E7", "4347B0", "353991"], DE_ESCALA = { 1: [5], 2: [2, 6], 3: [2, 4, 6], 4: [2, 3, 4, 6], 5: [1, 2, 3, 4, 6], 6: [1, 2, 3, 4, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6] };
const lejos = (a, b) => Math.hypot(...[0, 2, 4].map((k) => parseInt(a.slice(k, k + 2), 16) - parseInt(b.slice(k, k + 2), 16))) > 110;
/** Un tono por serie. modo "escala": de claro a oscuro, para respuestas con orden. marca: la de la institución, para que ninguna otra serie se le parezca. */
export const tonosDeSeries = (n, modo, marca = "") => (modo === "escala" ? DE_ESCALA[Math.min(7, Math.max(1, n))].map((k) => ESCALA[k]) : [SERIES[0], ...SERIES.slice(1).filter((c) => !marca || lejos(c, marca)), "46495B", "A2A6B8"].slice(0, n));
/** Con qué tinta se lee una cifra escrita sobre un tono. */
export const sobreTono = (c) => (["4347B0", "353991", "5B61E7", "8E2A63", "46495B"].includes(c) ? "FFFFFF" : COLOR.tinta);
const ALTAS = 30; // cifras que caben escritas en un gráfico
/**
 * Un cuadro del tablero como gráfico que se puede editar en PowerPoint.
 * @param g { clase: "series", forma: "barras" | "columnas" | "linea" | "apiladas", filas: [[primera, ...series], [nombre, ...valores]], tonos, escala, meta, t }
 */
export function graficoSeries(g) {
  const [[, ...nombres], ...filas] = g.filas, n = filas.length, k = nombres.length, cats = filas.map((f) => f[0]), t = g.t, { forma, escala, tonos } = g, acostado = forma === "barras" || forma === "apiladas", junta = forma === "apiladas", escribe = k === 1 || n * k <= ALTAS, linea = forma === "linea", meta = g.meta ?? null;
  const s = nombres.map((nombre, j) => {
    const xs = filas.map((f) => v1(f[j + 1])), calla = xs.map((x, q) => x === "" || (junta && x < 6) || (k === 1 && !acostado && !seRotula(q, n)) ? `<c:dLbl><c:idx val="${q}"/><c:delete val="1"/></c:dLbl>` : "").join(""), rotulos = !escribe || (linea && k > 1) ? `<c:dLbls>${ver(0)}</c:dLbls>` : `<c:dLbls>${calla}<c:numFmt formatCode="${formato(escala)}" sourceLinked="0"/><c:spPr>${NADA}${SIN}</c:spPr>${letra(t, junta ? sobreTono(tonos[j]) : COLOR.tinta, k === 1 ? 1 : 0, junta)}<c:dLblPos val="${junta ? "ctr" : linea ? "t" : "outEnd"}"/>${ver(1)}</c:dLbls>`;
    const trazo = linea ? `<c:spPr><a:ln w="28575" cap="rnd">${relleno(tonos[j])}<a:round/></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="7"/><c:spPr>${relleno(tonos[j])}<a:ln w="9525">${relleno("FFFFFF")}</a:ln></c:spPr></c:marker>` : `<c:spPr>${relleno(tonos[j])}${junta ? `<a:ln w="19050">${relleno("FFFFFF")}</a:ln>` : ""}</c:spPr><c:invertIfNegative val="0"/>${filas.map((f, q) => (k === 1 && (g.ultima ? q < n - 1 : g.mayor > f[1]) ? `<c:dPt><c:idx val="${q}"/><c:invertIfNegative val="0"/><c:bubble3D val="0"/><c:spPr>${relleno(COLOR.marca3)}</c:spPr></c:dPt>` : "")).join("")}`;
    return `<c:ser>${serie(j, L(j + 1), nombre)}${trazo}${rotulos}<c:cat>${textos(col("A", n), cats)}</c:cat><c:val>${nums(col(L(j + 1), n), xs)}</c:val>${linea ? '<c:smooth val="0"/>' : ""}</c:ser>`;
  }).join(""), leyenda = k > 1 ? `<c:legend><c:legendPos val="b"/><c:overlay val="0"/>${letra(t, COLOR.tinta2)}</c:legend>` : "", { eje } = deEscala(escala);
  const cuerpo = linea ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${s}<c:marker val="1"/><c:axId val="1"/><c:axId val="2"/></c:lineChart>` : `<c:barChart><c:barDir val="${acostado ? "bar" : "col"}"/><c:grouping val="${junta ? "percentStacked" : "clustered"}"/><c:varyColors val="0"/>${s}<c:gapWidth val="${junta ? 35 : k > 1 ? 60 : 70}"/><c:overlap val="${junta ? 100 : k > 1 ? -6 : 0}"/><c:axId val="1"/><c:axId val="2"/></c:barChart>`;
  const ejes = junta ? `${ejeC(1, 2, "l", t, 1)}${ejeV(2, 1, "t", t, { quitar: 1, rejilla: 0, max: 1, unidad: 1 })}` : acostado ? `${ejeC(1, 2, "l", t, 1)}${ejeV(2, 1, "t", t, { ...eje, quitar: 1, rejilla: 0, max: escala.maximo * 1.15, min: Math.min(0, escala.minimo) })}` : `${ejeC(1, 2, "b", t, 0, Math.ceil(n / 12))}${ejeV(2, 1, "l", t, eje)}`;
  return { ...g, xml: area(`${cuerpo}${meta !== null && !acostado ? lineaMeta(k, n, cats, meta) : ""}${ejes}`, leyenda), filas: meta !== null && !acostado ? [[...g.filas[0], "Meta"], ...filas.map((f) => [...f, meta])] : g.filas };
}

/** Serie de la meta. La línea de tendencia la prolonga hasta los bordes, porque la serie sola termina en el centro de cada extremo. */
const lineaMeta = (k, n, cats, meta) => `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/><c:ser>${serie(k, L(k + 1), "Meta")}<c:spPr><a:ln><a:noFill/></a:ln></c:spPr><c:marker><c:symbol val="none"/></c:marker><c:trendline><c:spPr><a:ln w="15875">${relleno(COLOR.tinta2)}<a:prstDash val="dash"/></a:ln></c:spPr><c:trendlineType val="linear"/><c:forward val="0.5"/><c:backward val="0.5"/><c:dispRSqr val="0"/><c:dispEq val="0"/></c:trendline><c:cat>${textos(col("A", n), cats)}</c:cat><c:val>${nums(col(L(k + 1), n), cats.map(() => meta))}</c:val><c:smooth val="0"/></c:ser><c:marker val="1"/><c:axId val="1"/><c:axId val="2"/></c:lineChart>`;

/** Columnas por categoría. La meta es una línea que cruza todo el ancho. */
export function graficoColumnas(cruce, nombres, meta, t = 12, escala = CIEN) {
  const cats = cruce.filas.map((f) => f.nombre), n = cats.length, linea = meta !== null && n > 1, { f, eje } = deEscala(escala);
  // Un rótulo que chocaría con la línea de la meta pasa dentro de su columna
  const etiqueta = (i, dentro) => `<c:numFmt formatCode="${formato(escala)}" sourceLinked="0"/><c:spPr>${NADA}${SIN}</c:spPr>${letra(t, dentro && i === nombres.length - 1 ? "FFFFFF" : COLOR.tinta, i === nombres.length - 1 ? 1 : 0)}<c:dLblPos val="${dentro ? "inEnd" : "outEnd"}"/>${ver(1)}`;
  const series = nombres.map((m, i) => { const xs = cruce.filas.map((f) => v1(f.valores[i].cifra)); return `<c:ser>${serie(i, L(i + 1), m)}<c:spPr>${relleno(i === nombres.length - 1 ? COLOR.marca : COLOR.base)}</c:spPr><c:invertIfNegative val="0"/><c:dLbls>${xs.map((x, k) => (linea && x !== "" && x >= escala.minimo + 10 * f && x <= meta && x > meta - 9 * f ? `<c:dLbl><c:idx val="${k}"/>${etiqueta(i, 1)}</c:dLbl>` : "")).join("")}${etiqueta(i, 0)}</c:dLbls><c:cat>${textos(col("A", n), cats)}</c:cat><c:val>${nums(col(L(i + 1), n), xs)}</c:val></c:ser>`; }).join("");
  const metas = linea ? lineaMeta(nombres.length, n, cats, meta) : "";
  return { clase: "columnas", t, escala, meta: linea ? meta : null, filas: [[cruce.nombre, ...nombres, ...(linea ? ["Meta"] : [])], ...cruce.filas.map((f) => [f.nombre, ...f.valores.map((x) => v1(x.cifra)), ...(linea ? [meta] : [])])],
    xml: area(`<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${series}<c:gapWidth val="${n < 4 ? 150 : 60}"/><c:overlap val="-8"/><c:axId val="1"/><c:axId val="2"/></c:barChart>${metas}${ejeC(1, 2, "b", t)}${ejeV(2, 1, "l", t - 1, eje)}`) };
}

/** Un punto por medición y, si son comparables, una línea que los une, una columna por categoría. El rótulo va por fuera del par, así dos puntos iguales se leen. */
export function graficoPuntos(cruce, nombres, meta, unir = true, t = 9, escala = CIEN) {
  const F = cruce.filas, n = F.length, cats = F.map((f) => f.nombre), k = nombres.length, dos = k > 1, linea = meta !== null && n > 1, xs = nombres.map((_, j) => F.map((f) => v1(f.valores[j].cifra))), { f, eje } = deEscala(escala);
  const lado = (j, i) => { const o = dos ? xs[1 - j][i] : ""; const p = o === "" ? "t" : xs[j][i] === o ? (j ? "t" : "b") : xs[j][i] > o ? "t" : "b"; return p === "b" && xs[j][i] < escala.minimo + 12 * f ? "r" : p; };
  const serieDe = (j) => {
    const fin = j === k - 1, etiqueta = (pos) => `<c:numFmt formatCode="${formato(escala)}" sourceLinked="0"/><c:spPr>${relleno("FFFFFF")}${SIN}</c:spPr>${letra(t, fin ? COLOR.tinta : COLOR.tinta2, fin ? 1 : 0)}<c:dLblPos val="${pos}"/>${ver(1)}`;
    return `<c:ser>${serie(j, L(j + 1), nombres[j])}<c:spPr><a:ln w="19050"><a:noFill/></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="${fin ? 9 : 8}"/><c:spPr>${relleno(fin ? COLOR.marca : COLOR.base)}<a:ln w="9525">${relleno("FFFFFF")}</a:ln></c:spPr></c:marker><c:dLbls>${xs[j].map((x, i) => (x === "" ? "" : `<c:dLbl><c:idx val="${i}"/>${etiqueta(lado(j, i))}</c:dLbl>`)).join("")}${etiqueta("t")}</c:dLbls><c:cat>${textos(col("A", n), cats)}</c:cat><c:val>${nums(col(L(j + 1), n), xs[j])}</c:val><c:smooth val="0"/></c:ser>`;
  };
  return { clase: "puntos", t, escala, unir, meta: linea ? meta : null, filas: [[cruce.nombre, ...nombres, ...(linea ? ["Meta"] : [])], ...F.map((f, i) => [f.nombre, ...xs.map((x) => x[i]), ...(linea ? [meta] : [])])],
    xml: area(`<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${nombres.map((_, j) => serieDe(j)).join("")}${dos && unir ? `<c:hiLowLines><c:spPr><a:ln w="28575">${relleno("B4B6DF")}</a:ln></c:spPr></c:hiLowLines>` : ""}<c:marker val="1"/><c:axId val="1"/><c:axId val="2"/></c:lineChart>${linea ? lineaMeta(k, n, cats, meta) : ""}${ejeC(1, 2, "b", t)}${ejeV(2, 1, "l", t - 1, eje)}`) };
}

/** La cifra de cada medición, unidas en orden. */
export function graficoEvolucion(mediciones, meta, unir = true, t = 9, escala = CIEN, primera = "Medición") {
  const cats = mediciones.map((m) => m.nombre), n = cats.length, xs = mediciones.map((m) => v1(m.cifra)), linea = meta !== null && n > 1, { eje } = deEscala(escala);
  const etiqueta = `<c:numFmt formatCode="${formato(escala)}" sourceLinked="0"/><c:spPr>${relleno("FFFFFF")}${SIN}</c:spPr>${letra(t, COLOR.tinta, 1)}<c:dLblPos val="t"/>${ver(1)}`;
  const s = `<c:ser>${serie(0, "B", "Cifra")}<c:spPr>${unir ? `<a:ln w="28575" cap="rnd">${relleno(COLOR.marca)}<a:round/></a:ln>` : "<a:ln><a:noFill/></a:ln>"}</c:spPr><c:marker><c:symbol val="circle"/><c:size val="9"/><c:spPr>${relleno(COLOR.marca)}<a:ln w="9525">${relleno("FFFFFF")}</a:ln></c:spPr></c:marker><c:dLbls>${n > EN_EJE ? xs.map((_, k) => (seRotula(k, n) ? "" : `<c:dLbl><c:idx val="${k}"/><c:delete val="1"/></c:dLbl>`)).join("") : ""}${etiqueta}</c:dLbls><c:cat>${textos(col("A", n), cats)}</c:cat><c:val>${nums(col("B", n), xs)}</c:val><c:smooth val="0"/></c:ser>`;
  return { clase: "evolucion", t, escala, unir, meta: linea ? meta : null, filas: [[primera, "Cifra", ...(linea ? ["Meta"] : [])], ...cats.map((c, i) => [c, xs[i], ...(linea ? [meta] : [])])],
    xml: area(`<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${s}<c:marker val="1"/><c:axId val="1"/><c:axId val="2"/></c:lineChart>${linea ? lineaMeta(1, n, cats, meta) : ""}${ejeC(1, 2, "b", t, 0, Math.ceil(n / EN_EJE))}${ejeV(2, 1, "l", t - 1, eje)}`) };
}

const EN_EJE = 12;
/** Con muchos periodos, solo algunos llevan su nombre y su cifra. El último siempre lleva la cifra. */
export const seRotula = (k, n) => { const salto = Math.ceil(n / EN_EJE); return k === n - 1 || (k % salto === 0 && n - 1 - k >= salto / 2); };
/**
 * La cifra de cada periodo. Lo que se acumula va apilado: lo que ya había y lo nuevo, con el total encima. La meta es del total.
 * @param p periodos de un indicador, de informe()
 */
export function graficoPeriodos(p, meta, t = 9, escala = CIEN) {
  const S = p.serie, n = S.length, cats = S.map((x) => x.corto), salto = Math.ceil(n / EN_EJE), { f, eje } = deEscala(escala), linea = meta !== null, xs = S.map((x) => v1(p.acumula ? x.total : x.v.cifra));
  const rotulo = (c, b, pos) => `<c:numFmt formatCode="${formato(escala)}" sourceLinked="0"/><c:spPr>${NADA}${SIN}</c:spPr>${letra(t, c, b, 1)}<c:dLblPos val="${pos}"/>${ver(1)}`, sin = (k) => `<c:dLbl><c:idx val="${k}"/><c:delete val="1"/></c:dLbl>`;
  const datos = (j, ys) => `<c:cat>${textos(col("A", n), cats)}</c:cat><c:val>${nums(col(L(j + 1), n), ys)}</c:val>`;
  const barra = (j, nombre, color, ys, rotulos) => `<c:ser>${serie(j, L(j + 1), nombre)}<c:spPr>${relleno(color)}</c:spPr><c:invertIfNegative val="0"/>${rotulos ? `<c:dLbls>${rotulos}</c:dLbls>` : ""}${datos(j, ys)}</c:ser>`;
  const barras = (forma, series) => `<c:barChart><c:barDir val="col"/><c:grouping val="${forma}"/><c:varyColors val="0"/>${series}<c:gapWidth val="${n < 4 ? 150 : n > EN_EJE ? 25 : 50}"/><c:overlap val="${forma === "stacked" ? 100 : 0}"/><c:axId val="1"/><c:axId val="2"/></c:barChart>`;
  const ejes = `${ejeC(1, 2, "b", t, 0, salto)}${ejeV(2, 1, "l", t - 1, eje)}`, nombre = p.acumula ? "Acumulado" : "Cifra";
  // Un total que chocaría con la línea de la meta pasa dentro de su columna
  const choca = (x) => linea && n <= EN_EJE && x !== "" && x <= meta && x > meta - 9 * f && x >= escala.minimo + 12 * f;
  if (!p.apila) return { clase: "periodos", t, escala, apila: false, meta: linea ? meta : null, filas: [[p.nombre, nombre, ...(linea ? ["Meta"] : [])], ...S.map((_, k) => [cats[k], xs[k], ...(linea ? [meta] : [])])],
    xml: area(`${barras("clustered", barra(0, nombre, COLOR.marca, xs, `${xs.map((x, k) => (!seRotula(k, n) ? sin(k) : choca(x) ? `<c:dLbl><c:idx val="${k}"/>${rotulo("FFFFFF", 1, "inEnd")}</c:dLbl>` : "")).join("")}${rotulo(COLOR.tinta, 1, "outEnd")}`))}${linea ? lineaMeta(1, n, cats, meta) : ""}${ejes}`) };
  const antes = S.map((x) => v1(x.antes)), nuevo = S.map((x) => v1(x.nuevo));
  // El total va en una serie sin línea: en columnas apiladas, Office no permite un rótulo encima
  const total = `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/><c:ser>${serie(2, "D", nombre)}<c:spPr><a:ln w="19050"><a:noFill/></a:ln></c:spPr><c:marker><c:symbol val="none"/></c:marker><c:dLbls>${xs.map((_, k) => (seRotula(k, n) ? "" : sin(k))).join("")}${rotulo(COLOR.tinta, 1, "t").replace(NADA, relleno("FFFFFF"))}</c:dLbls>${datos(2, xs)}<c:smooth val="0"/></c:ser><c:marker val="1"/><c:axId val="1"/><c:axId val="2"/></c:lineChart>`;
  return { clase: "periodos", t, escala, apila: true, meta: linea ? meta : null, filas: [[p.nombre, "Antes", p.enPaso, nombre, ...(linea ? ["Meta"] : [])], ...S.map((_, k) => [cats[k], antes[k], nuevo[k], xs[k], ...(linea ? [meta] : [])])],
    xml: area(`${barras("stacked", barra(0, "Antes", COLOR.base, antes) + barra(1, p.enPaso, COLOR.marca, nuevo))}${total}${linea ? lineaMeta(3, n, cats, meta) : ""}${ejes}`) };
}
/** Lo que distingue el gráfico de periodos: [nombre, tono]. Vacío si hay una sola serie. */
export const clavesDePeriodos = (m) => (m.periodos?.apila ? [["Antes", COLOR.base], [m.periodos.enPaso, COLOR.marca]] : []);
export const TITULO_PERIODOS = "Evolución", tituloDePeriodos = (p) => `${TITULO_PERIODOS} por ${p.nombre.toLowerCase()}`;
/** El gráfico leído: cada periodo con su cifra. */
export const periodosLeidos = (m) => m.periodos.serie.map((x) => `${x.nombre}: ${x.v.cifra === null ? "Sin dato" : m.pc(x.v.cifra)}${m.periodos.acumula ? `, acumulado ${m.pc(x.total)}` : ""}`).join("; ");
/** Bases de cada periodo. Un conteo o una suma lleva la suya en la tabla. */
export const basesDePeriodos = (m) => `${bases(m.periodos.serie.map((x) => [x.nombre, x.v.conDato]), "Base")}.`;

/** Barras horizontales de 0 a 100, en el orden recibido, con una o dos series. La última lleva el color de marca. @param filas [[nombre, ...valores]] @param series nombres de las series */
export function graficoBarras(filas, primera, series, t = 9, escala = CIEN) {
  const margen = Math.min(0.44, Math.max(0.1, 0.03 + Math.max(...filas.map((f) => f[0].length)) * 0.0115)); // parte del ancho que ocupan los rótulos
  const n = filas.length, k = series.length, cats = filas.map((f) => f[0]), caja = `<c:layout><c:manualLayout><c:layoutTarget val="inner"/><c:xMode val="edge"/><c:yMode val="edge"/><c:x val="${margen.toFixed(3)}"/><c:y val="0.02"/><c:w val="${(0.98 - margen).toFixed(3)}"/><c:h val="${k > 1 ? 0.96 - 0.5 / (n + 1) : 0.96}"/></c:manualLayout></c:layout>`;
  const s = series.map((nombre, j) => { const fin = j === k - 1, xs = filas.map((f) => v1(f[j + 1])); return `<c:ser>${serie(j, L(j + 1), nombre)}<c:spPr>${relleno(fin ? COLOR.marca : COLOR.base)}</c:spPr><c:invertIfNegative val="0"/><c:dLbls><c:numFmt formatCode="${formato(escala)}" sourceLinked="0"/><c:spPr>${NADA}${SIN}</c:spPr>${letra(t, COLOR.tinta, fin ? 1 : 0)}<c:dLblPos val="outEnd"/>${ver(1)}</c:dLbls><c:cat>${textos(col("A", n), cats)}</c:cat><c:val>${nums(col(L(j + 1), n), xs)}</c:val></c:ser>`; }).join("");
  return { clase: "barras", t, escala, margen, tope: escala.maximo * 1.12, filas: [[primera, ...series], ...filas.map((f) => [f[0], ...f.slice(1).map(v1)])],
    xml: area(`<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/>${s}<c:gapWidth val="70"/><c:overlap val="${k > 1 ? -6 : 0}"/><c:axId val="1"/><c:axId val="2"/></c:barChart>${ejeC(1, 2, "l", t, 1)}${ejeV(2, 1, "t", t, { quitar: 1, rejilla: 0, max: escala.maximo * 1.12, min: Math.min(0, escala.minimo), unidad: escala.maximo / 2 })}`, k > 1 ? `<c:legend><c:legendPos val="b"/><c:overlay val="0"/>${letra(t, COLOR.tinta2)}</c:legend>` : "", caja) };
}
/** Alto de más por fila, en cm, cuando un nombre ocupa más de dos líneas junto a su barra. */
export const demas = (nombres) => Math.max(0, Math.ceil(Math.max(...nombres.map((x) => x.length)) / 38) - 2) * 0.4;
/** Bases de un gráfico: cada nombre con la suya. Si el texto pasa de unas tres líneas, solo los números, en el orden del gráfico. */
export function bases(pares, antes = "Base") {
  const todo = pares.map((x) => x.join(", ")).join("; "); return todo.length > 330 ? `${antes}, en el mismo orden: ${pares.map((x) => x[1]).join("; ")}` : `${antes}: ${todo}`;
}
/** Un cruce con nombres largos va en barras horizontales: bajo una columna se inclinarían. */
export const enBarras = (c) => c.filas.length > 2 && c.filas.some((f) => f.nombre.length > 14);
const barrasDeCruce = (c, nombres, t, escala) => graficoBarras(c.filas.map((f) => [f.nombre, ...f.valores.map((v) => v.cifra)]), c.nombre, nombres, t, escala);
/** Gráfico de un cruce en un documento. cm y px: alto en el archivo y en la vista previa. */
export function graficoCruce(c, nombres, m) {
  if (!enBarras(c)) return { g: m.acumula ? graficoColumnas(c, nombres, null, 9, m.escalaDeGrupos) : graficoPuntos(c, nombres, m.meta, m.cambio !== null, 9, m.escala), cm: 4, px: 151 };
  const n = c.filas.length, dos = nombres.length > 1, x = demas(c.filas.map((f) => f.nombre)); return { g: barrasDeCruce(c, nombres, 9, m.escalaDeGrupos ?? m.escala), cm: 1.2 + n * ((dos ? 1 : 0.7) + x), px: Math.round(45 + n * ((dos ? 38 : 27) + x * 38)) };
}
/** Gráfico de un cruce en una lámina. */
export const graficoDeLamina = (c, nombres, m, largo, t = c.filas.length > 4 ? 12 : 14) => (largo ? barrasDeCruce(c, nombres, 12, m.escalaDeGrupos ?? m.escala) : graficoColumnas(c, nombres, m.metaDeGrupos === undefined ? m.meta : m.metaDeGrupos, t, m.escalaDeGrupos ?? m.escala));

/** Gráfico de una pregunta. Las respuestas únicas reparten el 100 % en una barra. Si se eligen varias, cada opción tiene la suya, en la primera y la última medición. cm y px: alto en el documento y en la vista previa. */
export function graficoPregunta({ varias, distribucion: d }, t = 9) {
  if (!varias) return { g: graficoRespuestas(d, t), cm: 1.5 + d.length * 0.85, px: 57 + d.length * 32, lamina: 180 + d.length * 120 };
  const ms = d.length > 1 ? [d[0], d.at(-1)] : d, n = d[0].partes.length, dos = ms.length > 1, x = demas(d[0].partes.map((y) => y.rotulo));
  return { g: graficoBarras(d[0].partes.map((x, i) => [x.rotulo, ...ms.map((m) => m.partes[i].pct)]), "Respuesta", ms.map((m) => m.nombre), t), cm: 1.2 + n * ((dos ? 1.2 : 0.8) + x), px: Math.round(45 + n * ((dos ? 45 : 30) + x * 38)), lamina: 80 + n * (dos ? 100 : 70) };
}
export const notaPregunta = (q, varios) => `Porcentaje de ${varios} con dato. Base: ${q.distribucion.map((d) => `${d.nombre.toLowerCase()}, ${d.partes[0]?.base ?? 0}`).join("; ")}.${q.varias ? " Cada registro puede tener varias respuestas." : ""}`;
