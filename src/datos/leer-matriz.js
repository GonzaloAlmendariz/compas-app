// Una matriz de indicadores en Excel, en Word o pegada, leída como indicadores por definir. Funciones puras.
// De cada fila salen el nombre, el tipo de cuenta, la meta con su sentido y la definición original. Lo que no se puede usar se avisa.
import { clave, limpio } from "../dominio/util.js";

const COLUMNAS = [
  ["meta", /^(?:metas?|valor(?:es)? (?:objetivo|esperado|meta)|target)(?![a-z])|(?:^| )meta(?: |$)/], ["linea", /linea (?:de )?base|valor inicial|baseline|^lb$/], ["fuente", /fuente|medios? de verificacion|verificacion|instrumento|^mdv$/],
  ["definicion", /definicion|formula|calculo|como se mide|descripcion|metodologia/], ["unidad", /^unidad(?:es)?(?: de medida)?$/], ["codigo", /^(?:n|nro|no|num|numero|codigo|cod|id|item|n°|nº|#)(?: (?:de(?:l)? )?indicador)?$/],
  ["nombre", /indicador|^indicators?$|^iov$|^medida$/], ["nivel", /nivel|objetivo|resultado|producto|componente|jerarquia|logica/],
];
const marcaDe = (t) => /^\s*(?:[-•▪*]\s+|(?:i|ind|indicador)?\.?\s?(?:\d{1,2}(?:\.\d{1,2}){1,3}\s+|\d{1,2}(?:\.\d{1,2}){0,3}\s?[.):-]\s*)|[a-zñ][.)]\s+)/i.exec(t)?.[0] ?? "";
/** Un texto pegado desde Excel o Word: columnas con tabulación y celdas entre comillas si tienen varias líneas. */
export function filasDeTexto(t) {
  const filas = [[""]]; let dentro = false;
  for (let k = 0; k < t.length; k++) {
    const c = t[k], f = filas.at(-1);
    if (dentro) { if (c === '"' && t[k + 1] === '"') { f[f.length - 1] += '"'; k++; } else if (c === '"') dentro = false; else f[f.length - 1] += c; }
    else if (c === '"' && f.at(-1) === "") dentro = true; else if (c === "\t") f.push(""); else if (c === "\n") filas.push([""]); else if (c !== "\r") f[f.length - 1] += c;
  }
  return filas;
}
/** Las tablas de un Word, de lo que da leerDocx. */
export const filasDeWord = (lineas) => lineas.filter((l) => l.tabla).map((l) => l.tabla.map((f) => f.map((c) => c.map((x) => (x.numero ? `${x.numero} ${x.t}` : x.t)).join("\n"))));

/** Porcentaje, promedio o razón según cómo se enuncia. Un conteo se dice, porque Compás lo da junto al porcentaje. */
function cuentaDe(texto, unidad) {
  const k = clave(texto), u = clave(unidad), avisos = [];
  if (/^(?:n(?:umero|ro|°|º|o)?\.?|#|cantidad|total) (?:total )?de |^\d+ (?!%)[a-zñ]/.test(k) && !/%|porcentaje/.test(u)) { avisos.push("Pide un número. Compás calcula el porcentaje y muestra cuántos son"); return { tipo: "porcentaje", conteo: true, avisos }; }
  if (/por cada (?:mil|cien mil|10+|\d)/.test(k)) { avisos.push("Es una tasa por una cantidad fija. Compás la calcula como razón, sin multiplicarla"); return { tipo: "razon", avisos }; }
  if (/variacion|incremento|reduccion|disminucion|aumento/.test(k)) { avisos.push("Es un cambio entre mediciones. Compás calcula cada medición y las compara"); return { tipo: /promedio|ingreso|rendimiento|produccion/.test(k) ? "promedio" : "porcentaje", avisos }; }
  if (/^mediana/.test(k)) { avisos.push("Pide la mediana. Compás calcula el promedio"); return { tipo: "promedio", avisos }; }
  if (/^(?:%|porcentaje|proporcion|tasa|por ciento|prevalencia|incidencia|cobertura)|%/.test(k) || /%|porcentaje/.test(u)) return { tipo: "porcentaje", avisos };
  if (/promedio|^media de|puntaje medio/.test(k)) return { tipo: "promedio", avisos };
  if (/^(?:razon|rendimiento|densidad|productividad|gasto per|ingreso per)|\bper capita\b|\bpor (?:persona|habitante|hectarea|hogar|trabajador|animal)\b/.test(k)) return { tipo: "razon", avisos };
  avisos.push("No dice qué cuenta lleva. Se propone un porcentaje"); return { tipo: "porcentaje", avisos };
}
/** "≥ 80 %", "al menos 80", 0.8 o "menos de 10%". { meta, sentido, avisos } */
function metaDe(crudo, tipo, conteo) {
  const t = limpio(crudo), k = clave(t); if (!t || /^(?:-|n\/?a|s\/?d|por definir|pendiente|tbd)$/i.test(t)) return { meta: null, avisos: [] };
  const cambio = /(?:^|[^a-z])(?:de|del|desde)\s+(\d+(?:[.,]\d+)?)\s*%?\s+(?:a|al|hasta)\s+(?:un\s+|el\s+)?(\d+(?:[.,]\d+)?)/.exec(k), n2 = (x) => Number(x.replace(",", ".")); if (cambio && /increment|aument|sub[ei]|pasa|reduc|dismin|baja/.test(k) && !(tipo === "porcentaje" && Math.max(n2(cambio[1]), n2(cambio[2])) > 100)) return { meta: n2(cambio[2]), sentido: n2(cambio[2]) < n2(cambio[1]) ? "baja" : "sube", avisos: [] };
  const no = (que) => ({ meta: null, avisos: [`${que}: "${t}"`] });
  if (/^\+|aument|increment|reduc|dismin|mejor|puntos porcentuales|\bpp\b|adicional|respecto|mas que/.test(k) && !/(?:hasta|a(?:l)?) (?:un |el )?\d/.test(k)) return no("La meta es un cambio y no un valor");
  if (typeof crudo !== "number" && /(?<![\d.,])[1-9]\d{0,2}[.,]\d{3}(?![\d])/.test(t)) return no("La meta puede leerse como miles o con decimales");
  const n = [...t.replace(/\(?\s*(?:lb|l[ií]nea\s+(?:de\s+)?base)\s*[:=]?\s*\d+(?:[.,]\d+)?\s*%?\s*\)?/i, " ").replace(/\b(?:19|20)\d\d\b/g, " ").matchAll(/(\d+(?:[.,]\d+)?)\s*(%)?/g)].map((m) => ({ n: Number(m[1].replace(",", ".")), pct: Boolean(m[2]) })), conPct = n.filter((x) => x.pct), x = conPct.length === 1 && !/\d\s*%?\s*(?:a|y|-|–)\s*\d/.test(k) ? conPct[0] : n.length === 1 ? n[0] : null;
  if (!x) return no(n.length ? "La meta tiene más de un número" : "La meta no tiene un número");
  if (conteo && !x.pct) return no("La meta es una cantidad y no un porcentaje");
  const sentido = /<|≤|menos|menor|maximo|no mas|hasta|reduc|dismin|como mucho/.test(k) && !/al menos|no menos|por lo menos/.test(k) ? "baja" : "sube";
  if (tipo === "porcentaje" && typeof crudo === "number" && crudo > 0 && crudo <= 1) return { meta: Math.round(crudo * 1000) / 10, sentido, avisos: [] }; // Excel guarda 80 % como 0.8
  if (tipo === "porcentaje" && !x.pct && x.n > 0 && x.n <= 1) return no("La meta puede ser una proporción o un porcentaje");
  if (tipo === "porcentaje" && x.n > 100) return no("La meta pasa de 100 %");
  return { meta: x.n, sentido, avisos: [] };
}

/** @param tablas [[[celda]]] @returns { indicadores: [{ nombre, tipo, meta, sentido, definicion, avisos }], columnas: [nombre], omitidas } o null si ninguna tabla tiene una columna de indicadores */
export function leerMatriz(tablas) {
  const out = { indicadores: [], columnas: [], omitidas: [] }; let hubo = false;
  for (const filas of tablas) {
    const como = (f) => { const c = {}; f.forEach((x, j) => { const k = clave(x), que = k && k.length < 60 && COLUMNAS.find(([, r]) => r.test(k))?.[0]; if (que) (c[que] ??= []).push(j); }); return c; };
    const puntos = filas.slice(0, 15).map((f) => { const c = como(f), n = Object.keys(c).length; return c.nombre && (n > 1 || f.filter((x) => limpio(x)).length === 1) ? n : 0; }), i = Math.max(...puntos) ? puntos.indexOf(Math.max(...puntos)) : -1; if (i < 0) continue;
    const c = como(filas[i]), rotulo = (j) => limpio(filas[i][j]), n = c.nombre.find((j) => /nombre/.test(clave(rotulo(j)))) ?? c.nombre[0], metas = c.meta ?? [], m = metas.find((j) => /final|cierre|total|termino/.test(clave(rotulo(j)))) ?? metas.at(-1); hubo = true;
    // Bajo "Meta" puede haber una segunda fila con los años: esa fila no es un indicador
    const desde = i + 1 + (limpio(filas[i + 1]?.[n]) ? 0 : filas[i + 1]?.some((x) => /^(?:a[nñ]o|20\d\d|final|cierre)/i.test(limpio(x))) ? 1 : 0), ultima = desde > i + 1 && m !== undefined ? filas[i + 1].findLastIndex((x, j) => j >= m && limpio(x) && !rotulo(j + 1)) : -1, deMeta = ultima > m ? ultima : m;
    if (metas.length > 1 || deMeta !== m) out.varias = limpio(filas[deMeta === m ? i : i + 1][deMeta]);
    for (const f of filas.slice(desde)) {
      const lineas = String(f[n] ?? "").split("\n").map(limpio).filter(Boolean); if (!lineas.length) continue;
      const partido = lineas.length > 1 && lineas.every((l) => marcaDe(l)), nombres = partido ? lineas : [lineas.join(" ")], suyas = deMeta === undefined ? [] : partido ? String(f[deMeta] ?? "").split("\n").map(limpio).filter(Boolean) : [f[deMeta]];
      nombres.forEach((t, k) => {
        const nombre = limpio(t.slice(marcaDe(t).length)).replace(/[.;]$/, ""); if (clave(nombre) === clave(rotulo(n)) || nombre.length < 4) return;
        if (out.indicadores.some((x) => clave(x.nombre) === clave(nombre))) { out.omitidas.push({ nombre, motivo: "Está repetido en la matriz" }); return; }
        const de = (que) => (partido ? "" : (c[que] ?? []).map((j) => limpio(f[j])).filter(Boolean).join(". ")), cuenta = cuentaDe(nombre, de("unidad")), meta = suyas.length === nombres.length ? metaDe(suyas[k], cuenta.tipo, cuenta.conteo) : { meta: null, avisos: limpio(suyas.join("")) ? ["Hay varias metas en la misma celda y no se sabe cuál es la suya"] : [] };
        const enNombre = meta.meta === null && !limpio(suyas[k]) && cuenta.tipo === "porcentaje" && !cuenta.conteo && /\d\s*%/.test(nombre) ? metaDe(nombre.replace(/%.*$/, "%"), "porcentaje") : null; if (enNombre && enNombre.meta !== null) Object.assign(meta, enNombre, { avisos: ["La meta sale de su nombre"] });
        const base = limpio(typeof f[c.linea?.[0]] === "number" && f[c.linea[0]] <= 1 && cuenta.tipo === "porcentaje" ? `${Math.round(f[c.linea[0]] * 1000) / 10} %` : de("linea"));
        const definicion = [de("definicion"), base && `Línea base: ${base}`, de("fuente") && `Fuente: ${de("fuente")}`, meta.meta === null && limpio(suyas[k]) && `Meta: ${limpio(suyas[k])}`].filter(Boolean).map((x) => x.replace(/[.\s]+$/, "")).join(". ");
        out.indicadores.push({ nombre, tipo: cuenta.tipo, meta: meta.meta, ...(meta.sentido === "baja" && { sentido: "baja" }), definicion: definicion && `${definicion}.`, avisos: [...cuenta.avisos, ...meta.avisos] });
      });
    }
    out.columnas.push(...Object.values(c).flat().map(rotulo));
  }
  return hubo ? out : null;
}
