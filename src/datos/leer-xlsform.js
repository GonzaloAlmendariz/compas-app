// Lee un XLSForm que ya existe y propone sus preguntas como variables del estándar.
//
// 1. Entran las preguntas que se pueden calcular: una opción, varias opciones, números y cálculos entre dos números. También los indicadores que el formulario ya calcula con 1 y 0.
// 2. Lo demás se informa con su motivo. Nada se descarta en silencio.
// 3. De una condición o un límite se toma lo que Compás puede representar. Si no se entiende, la pregunta entra sin él y se avisa.
import { leerForma } from "../dominio/medicion/formas.js";
import { conCuentas, conResumenes, despuesDeLoQueUsan, enPasos } from "./pasos.js";
import { choques, distinta } from "./de-estudio.js";
import { consentimientoEn, sinConsentir } from "./consentimiento.js";
import { desplegar, gruposDeNumero } from "./desplegar.js";
import { CONTROLES, consentimientoDe, lugarDe, ubicar } from "../dominio/medicion/control.js";
import { enCitas, entreCorchetes } from "../dominio/medicion/citas.js";
import { LENGUAS, leerIdioma, traducir } from "../dominio/medicion/idiomas.js";
import { esFecha, esConteo, RESERVADOS, bastaUna, conSaltos, esNumero, enLista, nombreVariable, origenesDe, saltosDe, variablesDe } from "../dominio/medicion/estandar.js";
import { avisoDeCodigos, AVISOS, avisoDe, avisoDeLimite, formatoDe } from "../dominio/medicion/avisos.js";
import { sinLista } from "../dominio/medicion/listas.js";
import { nombreRepeticion } from "../dominio/medicion/repeticiones.js";
import { clave, idDesde, limpio, plural } from "../dominio/util.js";
import { idCondicion } from "../dominio/medicion/editar.js";
import { V, leerCondicion, leerCondiciones, leerSaltos, leerMezcla, AVISO_MEZCLA, leerConteo, avisosDeCaso, leerIndicador, partesDeSi, partir, pelar, separar, sinAdornos, NUM, UNA, leerPuntos } from "./expresiones.js";
import { HOY, esLimiteDeFecha, leerTiempo, limitesDeFecha } from "./tiempos.js";
import { TIEMPOS, fechaEnTexto } from "../dominio/medicion/fechas.js";

export { leerCondicion, leerCondiciones };

/** Otras formas de escribir una columna o un tipo, que Kobo y ODK también aceptan. */
const ALIAS = { relevance: "relevant", "constraint message": "constraint_message", "constraint-msg": "constraint_message", "repeat count": "repeat_count", "choice filter": "choice_filter", "list name": "list_name", calculate: "calculation", "form title": "form_title", "form id": "form_id", "default language": "default_language" };
const tipoDe = (t) => t.replace(/^select[ _]?(?:one|1)(?: from)?\s+/i, "select_one ").replace(/^(?:select[ _]?multiple(?: from)?|select all that apply(?: from)?)\s+/i, "select_multiple ").replace(/\bor specify other\b/i, "or_other").replace(/^int$/i, "integer");
const tabla = (hoja) => {
  const [cab = [], ...filas] = hoja?.filas ?? [], todas = cab.map((c) => limpio(c).toLowerCase()), nombres = todas.map((c) => { const [base, ...l] = c.split(/(?=:)/), n = ALIAS[base] ?? base; return [todas.includes(n) ? base : n, ...l].join(""); });
  return filas.map((f) => Object.fromEntries(nombres.map((n, i) => [n, limpio(f[i])]))).filter((f) => Object.values(f).some(Boolean));
};
/** Texto en el idioma principal. Un archivo con varios idiomas repite la columna: "label::Español (es)". */
const enPrincipal = (f, columna, idioma) => f[columna] || (idioma && (f[`${columna}::${idioma}`] || f[`${columna}:${idioma}`])) || Object.entries(f).find(([k, v]) => v && k.startsWith(`${columna}::`))?.[1] || Object.entries(f).find(([k, v]) => v && k.startsWith(`${columna}:`))?.[1] || "";

// ---------- Límites y restricciones ----------
/** Mínimo y máximo de una restricción como ". >= 1 and . <= 20". */
function leerLimites(t, decimales) {
  const out = {};
  for (const m of t.matchAll(/(?<![\w.}])\.\s*(>=|<=|>|<)\s*(\d+(?:\.\d+)?)(?![\d.])/g)) { const n = Number(m[2]), paso = decimales ? 0 : 1; if (m[1][0] === ">") out.minimo ??= m[1] === ">" ? n + paso : n; else out.maximo ??= m[1] === "<" ? n - paso : n; }
  return out;
}
const TOPE = /^count-selected\s*\(\s*\.\s*\)\s*(<=?)\s*(\d+)$/i, LIMITE = /^\.\s*(>=|<=|>|<)\s*\d+(?:\.\d+)?$/, SOLA = /^not\s*\(\s*selected\s*\(\s*\.\s*,.*and\s*count-selected\s*\(\s*\.\s*\)\s*>\s*1\s*\)$/i, OTRA = new RegExp(`^(?:\\.\\s*(>=|<=|>|<|=)\\s*${V}|${V}\\s*(>=|<=|>|<|=)\\s*\\.)$`), VACIO = new RegExp(`^${V}\\s*=\\s*(?:''|"")$`);
const LIBRE = new RegExp(`^(?:\\.|${V})\\s*=\\s*\\d+$`);
/** Límites escritos por la cantidad de cifras, "string-length(.) = 9" o "regex(., '^[0-9]{9}$')", y los que ponen el número delante, "0 <= .". */
const cifras = (a, b) => `. >= ${a > 1 ? 10 ** (a - 1) : 0} and . <= ${10 ** b - 1}`, AL_REVES = { ">=": "<=", "<=": ">=", ">": "<", "<": ">" };
const conLimites = (t) => t.replace(/string-length\(\s*(?:string\(\s*)?\.\s*\)?\s*\)\s*=\s*(\d{1,2})(?!\d)/gi, (_, n) => cifras(+n, +n)).replace(/regex\(\s*\.\s*,\s*(['"])\^?(?:\[0-9\]|\\d)\{(\d{1,2})(?:,(\d{1,2}))?\}\$?\1\s*\)/gi, (_, __, a, b) => cifras(+a, +(b ?? a))).replace(/(^|[(\s])(\d+(?:\.\d+)?)\s*(>=|<=|>|<)\s*\.(?![\d.])/g, (_, x, n, s) => `${x}. ${AL_REVES[s]} ${n}`);
/** "true()" no pide nada. */
const sinSiempre = (t) => { const p = partir(pelar(t), "and"), l = p.filter((x) => !/^(true\s*\(\s*\)|1\s*=\s*1|1)$/i.test(x)); return l.length === p.length ? t : l.map((x) => (l.length > 1 ? `(${x})` : x)).join(" and "); };
/** "(límites) or . = 99 or . = 98": los números que se escriben si no se sabe o no se responde. */
function leerNoSabes(t) {
  for (const p of [...partir(pelar(t), "and"), pelar(t)]) { const o = partir(p, "or"), m = o.map((x) => /^\.\s*=\s*(\d+)$/.exec(x)).filter(Boolean); if (m.length && o.length === m.length + 1 && o.some((x) => partir(x, "and").every((y) => LIMITE.test(y)))) return m.map((x) => Number(x[1])); }
  return [];
}
const leerNoSabe = (t) => leerNoSabes(t)[0] ?? null;
/** Los dos primeros códigos fuera de los límites: "no sabe" y "no responde". */
const codigosDe = (t, v) => { const [noSabe, noResponde] = leerNoSabes(t).filter((n) => n < v.minimo || n > v.maximo); return { ...(noSabe !== undefined && { noSabe }), ...(noResponde !== undefined && { noResponde }) }; };
/** Lo que una restricción pide además de los límites: comparaciones con otra pregunta numérica, y lo que no se entiende. */
function leerRestriccion(t, v, de) {
  const reglas = [], resto = [];
  for (const p of partir(pelar(t), "and")) {
    if (LIMITE.test(p) || SOLA.test(p) || TOPE.test(p) || (v.fecha && esLimiteDeFecha(p))) continue;
    const o = partir(p, "or").filter((x) => !VACIO.test(x) && !(LIBRE.test(x) && v.clase === "entero")), m = o.length === 1 && OTRA.exec(o[0]), x = m && de(m[2] ?? m[3]);
    if (x?.clase === "entero" && v.clase === "entero") reglas.push(m[2] ? { a: v.id, op: m[1], b: x.id } : { a: x.id, op: m[4], b: v.id }); else if (!(o.length === 1 && leerNoSabe(p) !== null)) resto.push(p);
  }
  return { reglas, resto };
}
/** Cuántas respuestas se pueden marcar, si la restricción lo dice. */
const topeEn = (t) => { const m = partir(pelar(t), "and").map((p) => TOPE.exec(p)).find(Boolean), n = m && Number(m[2]) - (m[1] === "<" ? 1 : 0); return n > 1 ? { tope: n } : {}; };
/** Respuestas que no se combinan con otras. */
const solasEn = (t) => new Set([...t.matchAll(/not\s*\(\s*selected\s*\(\s*\.\s*,\s*['"]([^'"]+)['"]\s*\)\s*and\s*count-selected\s*\(\s*\.\s*\)\s*>\s*1\s*\)/gi)].map((m) => m[1]));
const OPERA = { div: "div", "*": "por", "+": "mas", "-": "menos" }, CUENTA = new RegExp(`^${V}\\s*(div|\\*|\\+|-)\\s*${V}$`), FIJO = new RegExp(`^${V}\\s*(div|\\*|\\+|-)\\s*(\\d+(?:\\.\\d+)?)$`), FIJO_ANTES = new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*(\\*|\\+)\\s*${V}$`), SI_HAY = /^if\s*\((.*),\s*(?:''|"")\s*\)$/is;
function leerCalculo(t) {
  const limpia = (x) => sinAdornos(x).replace(/number\(\s*(\$\{[^}]+\})\s*\)/gi, "$1"), si = partesDeSi(sinAdornos(t)), cero = si && /^['"]?0['"]?$/.test(pelar(si[2])), usa = si && (cero || /^(''|"")$/.test(pelar(si[2])));
  if (si && !usa) return null;
  const cuerpo = limpia(usa ? si[1] : t), f = FIJO.exec(cuerpo), g = !f && FIJO_ANTES.exec(cuerpo), m = CUENTA.exec(cuerpo) ?? (f ? [0, f[1], f[2], Number(f[3])] : g ? [0, g[3], g[2], Number(g[1])] : null);
  return m && { a: m[1], op: OPERA[m[2]], b: m[3], avisos: [...(cero ? ["El archivo ponía cero si no se podía calcular. Aquí queda sin dato"] : []), ...(/\bround\s*\(/i.test(t) ? ["El archivo redondeaba el resultado. Aquí se usa completo"] : [])] };
}

/** "0.4 * ${x}" o "${x} * 0.4": [lo que pesa, el peso]. Sin un número delante o detrás, pesa 1. */
const conPeso = (t) => { const p = separar(pelar(t), "*"), k = p.length === 2 ? p.findIndex((x) => NUM.test(x) && Number(x) > 0) : -1; return k < 0 ? [t, 1] : [p[1 - k], Number(p[k])]; };
/** Cuánto pesan las respuestas que cuenta un divisor como "(if(${x} != '', 1, 0) + if(${y} != '', 1, 0))". null si es otra cosa: "(${x} + ${y})" es una cantidad. */
const cuentaRespuestas = (t) => { const l = separar(pelar(t), "+"); const w = l.map((x) => { const p = partesDeSi(x), n = p ? [p[1], p[2]].map((y) => pelar(y).replace(/['"]/g, "")) : [pelar(x), "0"]; return n.every((y) => NUM.test(y)) && n.map(Number).includes(0) ? Math.max(...n.map(Number)) : null; }); return l.length > 1 && w.every((x) => x > 0) ? w.reduce((s, x) => s + x, 0) : null; };
/** La suma o el promedio de varios números o de los puntos de varias respuestas. Cada uno como "${x}", "coalesce(${x}, 0)", "if(${x} = '', 0, ${x})", "if(no correspondía, 0, ${x})" o sus puntos. */
function leerTotal(t) {
  const si = partesDeSi(sinAdornos(t)), dentro = pelar(si && /^(''|"")$/.test(pelar(si[2])) ? si[1] : t), entre = /^(\(.*\))\s*div\s*(\d+(?:\.\d+)?|\(.*\))$/s.exec(dentro), puntos = new Map(), pesos = new Map(); let blancos = false, salta = false;
  const cuantos = entre && (NUM.test(entre[2]) ? Number(entre[2]) : cuentaRespuestas(entre[2])), cuerpo = entre && pelar(entre[1]) !== entre[1] ? pelar(entre[1]) : dentro; if (entre && cuerpo === dentro) return null;
  const directo = (t) => { const [y0, w] = conPeso(t), y = sinAdornos(y0), solo = UNA.exec(y), p = !solo && leerPuntos(y), n = solo ? solo[1] : p ? p.n : null; if (n && p) puntos.set(n, p); if (n && w !== 1) pesos.set(n, w); return n; };
  const suman = separar(cuerpo, "+").map((x0) => {
    const d0 = directo(x0); if (d0) return d0; const [x, w] = conPeso(x0), y = sinAdornos(x), pesa = (n) => { if (n && w !== 1) pesos.set(n, w); return n; };
    const c = new RegExp(`^coalesce\\(\\s*${V}\\s*,\\s*'?0'?\\s*\\)$`, "i").exec(y); if (c) { blancos = true; return pesa(c[1]); }
    const p = partesDeSi(y); if (!p) return null; const [cero, otro] = [p[1], p[2]].map(pelar), n = directo(cero === "0" ? otro : otro === "0" ? cero : ""); if (!n) return null;
    if (new RegExp(`^${V}\\s*!?=\\s*(''|"")$`).test(pelar(p[0]))) blancos = true; else if (cero === "0" && si) salta = true; else return null;
    return pesa(n);
  });
  if (suman.includes(null) || suman.length < 2 || new Set(suman).size < suman.length || (entre && !(Math.abs(cuantos - suman.reduce((s, n) => s + (pesos.get(n) ?? 1), 0)) < 1e-6))) return null;
  return { suman, puntos, pesos, media: Boolean(entre), sola: !pesos.size && suman.length < 3 && !salta && !blancos && !entre, avisos: blancos ? ["El archivo contaba una respuesta en blanco como cero. Aquí, si falta una, no hay total"] : [] };
}
/** Pone a cada opción los puntos que le da el archivo, o su código si se sumaba el código. false si no se puede o si otro cálculo le dio otros. */
function ponerPuntos(partes, total, nombres) {
  const nuevos = partes.map((v, k) => {
    if (esNumero(v)) return true; if (!v?.opciones) return null;
    const p = total.puntos.get(nombres[k]), l = v.opciones.filter((o) => !o.sinDato).map((o) => [o, p ? p.puntos.get(o.original) ?? p.puntos.get(o.valor) ?? p.resto : v.clase === "opciones" && NUM.test(o.original) ? Number(o.original) : null]);
    return l.some(([o, x]) => x === null || (typeof o.puntos === "number" && o.puntos !== x)) ? null : l;
  });
  if (nuevos.includes(null)) return false;
  for (const l of nuevos) if (l !== true) for (const [o, x] of l) o.puntos = x;
  return true;
}
/** Un resumen de lo que se repite: "sum(${x})", solo o dentro de un "if" que espera a que se responda cuántas veces. El nombre de x, o null. */
const leerSuma = (t) => { const s = pelar(t.trim()), dentro = SI_HAY.exec(s)?.[1].replace(/^.*?,\s*(?=sum\s*\()/is, "") ?? s; return new RegExp(`^sum\\s*\\(\\s*${V}\\s*\\)$`, "i").exec(dentro.trim())?.[1] ?? null; };
/** Un cálculo que solo repite una respuesta: su texto, con jr:choice-name, o ella misma. El nombre de la pregunta, o null. */
const repiteA = (t) => { const s = pelar(t), m = new RegExp(`^(?:${V}|number\\s*\\(\\s*${V}\\s*\\)|coalesce\\s*\\(\\s*${V}\\s*,\\s*(?:0|''|"")\\s*\\)|jr:choice-name\\s*\\(\\s*${V}\\s*,\\s*(['"])\\s*${V}\\s*\\5\\s*\\))$`, "i").exec(s); return !m || (m[4] && m[4] !== m[6]) ? null : m[1] ?? m[2] ?? m[3] ?? m[4]; };
const RESPONDIO = new RegExp(`^(?:${V}\\s*!=\\s*(?:''|"")|string-length\\s*\\(\\s*${V}\\s*\\)\\s*(?:>\\s*0|!=\\s*0|>=\\s*1))$`, "i");
const UNO_O_CERO = /^if\s*\((.*),\s*1\s*,\s*0\s*\)$/is;

/** Las preguntas de una matriz de Kobo: cada columna se pregunta en cada fila, con el texto de las dos. Una condición entre columnas vale dentro de su fila. */
function celdas({ f, cols }, items) {
  const { "kobo--matrix_list": _, ...abre } = f, nombre = (o, c) => `${f.name}_${o.original}_${c.name}`;
  const junta = (o, c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, /^label/.test(k) ? [o.fila[k] || (k === "label" ? o.rotulo : ""), v].filter(Boolean).join(": ") : /^(relevant|constraint|calculation)$/.test(k) ? cols.reduce((t, x) => t.replaceAll(`\${${x.name}}`, () => `\${${nombre(o, x)}}`), v) : v]));
  return [{ ...abre, type: "begin_group" }, ...items.flatMap((o) => cols.map((c) => ({ ...junta(o, c), name: nombre(o, c), appearance: "" }))), { type: "end_group", name: "" }];
}

const REPETIBLE = "En Kobo cada opción va en un solo lugar del orden. Aquí el formulario no impide repetirla";
/** Las preguntas propias de Kobo. Una de calificación es una sección con una pregunta por fila, una de orden, una con una pregunta por lugar, y una matriz, una con una pregunta por cada fila y columna. */
function deKobo(filas, omitir, listas) {
  let lista = null, fuera = false, matriz = null; const out = [];
  for (const f of filas) {
    const t = f.type.toLowerCase();
    if (/^begin_kobomatrix/.test(t)) { matriz = { f, cols: [] }; continue; }
    if (matriz) { const items = listas[matriz.f["kobo--matrix_list"]];
      if (!/^end_kobomatrix/.test(t)) { if (t && f.name) matriz.cols.push(f); continue; }
      if (items?.length) out.push(...celdas(matriz, items)); else omitir(matriz.f, "Matriz de Kobo sin su lista de filas"); matriz = null; continue; }
    if (/^begin_rank/.test(t)) { lista = f["kobo--rank-items"] ?? ""; fuera = !listas[lista]; if (fuera) omitir(f, "Orden de preferencia sin su lista"); else out.push({ ...f, type: "begin_group", appearance: "field-list" }); continue; }
    if (/^end_rank/.test(t)) { if (!fuera) out.push({ ...f, type: "end_group" }); fuera = false; lista = null; continue; } if (fuera) continue;
    if (t === "rank__level") { out.push({ ...f, type: `select_one ${lista ?? ""}`, avisa: REPETIBLE }); continue; }
    if (/^begin_score/.test(t)) { lista = f["kobo--score-choices"] ?? ""; out.push({ ...f, type: "begin_group", appearance: "field-list" }); continue; }
    if (/^end_score/.test(t)) { lista = null; out.push({ ...f, type: "end_group" }); continue; }
    if (t === "score__row") { out.push({ ...f, type: `select_one ${lista ?? ""}` }); continue; }
    if (/^select_/.test(t) && /(^|\s)label(\s|$)/.test(f.appearance ?? "")) continue; // solo muestra los textos de las opciones encima de una tabla
    out.push(f);
  }
  return out;
}

// ---------- Formulario ----------
const MOTIVO = { text: "Texto abierto", note: "Nota", date: "Fecha", datetime: "Fecha y hora", time: "Hora", geopoint: "Ubicación", geotrace: "Ubicación", geoshape: "Ubicación", image: "Foto", audio: "Audio", video: "Video", file: "Archivo", barcode: "Código de barras", rank: "Orden de preferencia", select_one_from_file: "Opciones en un archivo aparte", select_multiple_from_file: "Opciones en un archivo aparte", acknowledge: "Confirmación" };
const DEL_EQUIPO = new Set(["start", "end", "today", "deviceid", "subscriberid", "simserial", "phonenumber", "username", "email", "audit", "start-geopoint", "background-audio", "hidden", "xml-external", "csv-external"]);
/** El nombre del archivo, si sirve como nombre de variable. */
const nombrar = (n, usados) => { const k = n.toLowerCase(), x = /^[a-z_][a-z0-9_]*$/.test(k) ? k : idDesde(/^\d/.test(n) ? `p_${n}` : n, usados); return RESERVADOS.test(x) ? (usados.includes(`p_${x}`) ? idDesde(`p_${x}`, usados) : `p_${x}`) : usados.includes(x) ? idDesde(x, usados) : x; };
const DE_CODIGO = /(^|_)(cod|codigo|code|id|folio)(_|$)/, POR_DEFECTO = { minimo: 0, maximo: 9999 };

/**
 * @param hojas las del archivo, como las da leerXlsx
 * @returns {{ nombre, idiomas: [{ codigo, nombre }], secciones, reglas: [{ tipo, a, op, b, mensaje }], preguntas: [{ variable, avisos: [texto] }], codigo: { id, pregunta, ayuda, prefijo, cifras } | null, indicadores: [{ indicador, avisos }], avisos: { [aviso]: { idiomas } }, control: [dato de control, con avisos], omitidas: [{ nombre, motivo }] }}
 */
export function leerXlsform(hojas) {
  const de = (n) => hojas.find((h) => clave(h.nombre) === n), encuesta = de("survey");
  if (!encuesta) throw new Error('El archivo no es un XLSForm: falta la hoja "survey"');
  const ajustes = tabla(de("settings"))[0] ?? {}, listas = {};
  // Con varios idiomas, el español es el principal si está. Los demás entran como traducciones si traen su código, como "Quechua (qu)"
  const columnas = [...new Set([encuesta, de("choices")].flatMap((h) => (h?.filas[0] ?? []).map(limpio).filter((c) => /^label::?/i.test(c)).map((c) => c.replace(/^label::?/i, ""))))], enEspanol = columnas.find((c) => /\(es\)|^espa|^castellano|^spanish/i.test(c)), sinIdioma = [encuesta, de("choices")].some((h) => (h?.filas[0] ?? []).some((c) => /^label$/i.test(limpio(c))));
  const porDefecto = columnas.find((c) => c.toLowerCase() === limpio(ajustes.default_language ?? "").toLowerCase()), idioma = (enEspanol ?? porDefecto ?? (sinIdioma ? "" : columnas[0]) ?? "").toLowerCase();
  // Sin español, los textos quedan en su lugar y además como versión en su idioma: el español se escribe después
  const ajeno = enEspanol ? null : leerIdioma(idioma || ajustes.default_language || ""), original = ajeno && ajeno.codigo !== "es" ? { codigo: ajeno.codigo, nombre: LENGUAS.find((l) => l.codigo === ajeno.codigo)?.nombre ?? leerIdioma(porDefecto ?? columnas[0] ?? ajustes.default_language).nombre } : null;
  const idiomas = columnas.filter((c) => c.toLowerCase() !== idioma).map((c) => ({ ...leerIdioma(c), columna: c.toLowerCase() })).filter((l) => l.codigo && l.codigo !== "es" && l.codigo !== original?.codigo);
  const conIdiomas = (x, f, campos) => Object.entries(campos).reduce((y, [campo, col]) => idiomas.reduce((z, l) => traducir(z, l.codigo, campo, f[`${col}::${l.columna}`] || f[`${col}:${l.columna}`], original ? null : x[campo]), original ? traducir(y, original.codigo, campo, x[campo], null) : y), x);
  for (const c of tabla(de("choices"))) { const l = c.list_name, valor = c.name || c.value; if (l && valor) (listas[l] ??= []).push(conIdiomas({ original: valor, fila: c, ...(/^(yes|si|sí|true|1)$/i.test(c.sin_dato ?? "") && { sinDato: true }), rotulo: enPrincipal(c, "label", idioma) || valor }, c, { rotulo: "label" })); }
  const reglas = [], secciones = [], repeticiones = [], sumables = new Map(), leidas = [], omitidas = [], usados = [], pila = [], porNombre = new Map(), hasta = () => ({ variables: leidas.map((x) => x.variable), secciones });
  let codigo = null, avisosLeidos = {};
  const calculos = new Map(); // los que no son una variable: pueden ser un indicador
  /** El aviso de una respuesta fuera de sus límites, si es el que escribe Compás: su traducción vale para todas las preguntas. */
  const leerAviso = (f, k, datos, col = "constraint_message", antes = (t) => t) => {
    if (antes(enPrincipal(f, col, idioma), { codigo: "" }) !== avisoDe({}, k, datos())) return;
    for (const l of idiomas) { const t = f[`${col}::${l.columna}`] || f[`${col}:${l.columna}`]; if (!t || avisosLeidos[k]?.idiomas?.[l.codigo]) continue;
      const puesto = Object.entries(datos(l.codigo)).reduce((y, [n, x]) => y.replace(typeof x === "number" ? new RegExp(`(?<!\\d)${x}(?!\\d)`) : x, `[${n}]`), antes(t, l)); avisosLeidos = { ...avisosLeidos, [k]: traducir(avisosLeidos[k] ?? {}, l.codigo, "texto", puesto, AVISOS[k]) }; }
  };
  // Una fecha que además no va antes de otra lleva dos avisos seguidos. El de los límites se conoce por las demás fechas
  const ORDEN = /\s*("[^"]*") no puede ser posterior a ("[^"]*")\.$/, conOrden = [], leerOrden = () => { for (const [f, v] of conOrden) { const m = ORDEN.exec(enPrincipal(f, "constraint_message", idioma)); const en = (t, l) => { const de = leidas.find((x) => `"${x.variable.pregunta}"` === t)?.variable.idiomas?.[l]?.pregunta?.texto; return de ? `"${de}"` : t; }; leerAviso(f, "orden", (l) => ({ antes: en(m[1], l), después: en(m[2], l) }), "constraint_message", (t, l) => { const limite = avisoDe({ avisos: { fecha: { texto: avisosLeidos.fecha?.idiomas?.[l.codigo]?.texto?.texto } } }, "fecha", { mínimo: fechaEnTexto(v.minimo), máximo: fechaEnTexto(v.maximo) }); return t.replace(limite, "").trim(); }); } };
  const avisoDeLimites = (f, v) => (v.fecha && ORDEN.test(enPrincipal(f, "constraint_message", idioma)) ? conOrden.push([f, v]) : v.fecha ? leerAviso(f, v.hastaHoy ? "hoy" : "fecha", () => ({ mínimo: fechaEnTexto(v.minimo), máximo: fechaEnTexto(v.maximo) })) : leerAviso(f, v.decimales ? "decimal" : "entero", () => ({ mínimo: v.minimo, máximo: v.maximo })));
  /** "Si no se sabe, escribe 99." lo añade Compás al texto de ayuda. Su traducción se aprende de una pregunta sin otra ayuda y se quita de las demás. */
  const sinNota = (lista) => {
    const nota = (v, l) => avisoDeCodigos(l ? { avisos: Object.fromEntries(["nosabe", "noresponde"].map((k) => [k, { texto: avisosLeidos[k]?.idiomas?.[l]?.texto?.texto }])) } : {}, v), con = lista.filter((v) => v.ayuda.endsWith(nota(v)));
    for (const v of con.filter((x) => x.ayuda === nota(x))) for (const [l, x] of Object.entries(v.idiomas ?? {})) {
      const partes = v.noResponde === undefined ? [x.ayuda?.texto] : (x.ayuda?.texto ?? "").split(/(?<=[.!?])\s+/); if (partes.length !== (v.noResponde === undefined ? 1 : 2) || !partes[0]) continue;
      partes.forEach((t, j) => { const k = ["nosabe", "noresponde"][j]; if (!avisosLeidos[k]?.idiomas?.[l]) avisosLeidos = { ...avisosLeidos, [k]: traducir(avisosLeidos[k] ?? {}, l, "texto", t.replace(String(j ? v.noResponde : v.noSabe), "[código]"), AVISOS[k]) }; });
    }
    for (const v of con) { const antes = v.idiomas ?? {}; v.ayuda = v.ayuda.slice(0, -nota(v).length).trim(); for (const [l, x] of Object.entries(antes)) if (x.ayuda) { const t = x.ayuda.texto, n = nota(v, l), y = traducir(v, l, "ayuda", v.ayuda ? (t.endsWith(n) ? t.slice(0, -n.length).trim() : t) : "", v.ayuda); if (y.idiomas) v.idiomas = y.idiomas; else delete v.idiomas; } }
  };
  const control = [], DE_CONTROL = Object.fromEntries(Object.entries(CONTROLES).filter(([k]) => k !== "consentimiento").map(([k, c]) => [c.tipo, k])); // no se calculan, y siguen en el formulario
  const omitir = (f, motivo) => f.interna || omitidas.push({ nombre: enPrincipal(f, "label", idioma) || f.name || f.type, motivo });
  /** "Si ya respondió": con opciones, cualquiera de ellas. Con un número, desde su mínimo. */
  const respondio = (t, de = (n) => porNombre.get(n)) => { const m = RESPONDIO.exec(pelar(t)), v = m && de(m[1] ?? m[2]); return !v ? null : v.opciones ? [{ v: v.id, vals: v.opciones.filter((o) => !o.sinDato).map((o) => o.valor) }] : v.clase === "entero" ? [{ v: v.id, op: ">=", n: v.minimo }] : null; };
  const abiertas = (t, de = (n) => porNombre.get(n)) => { const c = respondio(t, de); return c ? { cond: c, alguna: false } : leerSaltos(t, de); };
  /** El conteo de una parte de una condición. Va antes de lo que abre, y el mismo sirve para todas las que lo piden. */
  const contada = (de, seccion) => (g) => {
    const igual = JSON.stringify([g.cuentan, seccion ?? null]), ya = conteos.get(igual), debe = { op: g.hasta ? "<=" : ">=", n: g.n }; if (ya) return { v: ya, ...debe };
    const id = nombrar(`condiciones ${de.name || "conteo"}`, usados), v = { id, nombre: `Condiciones de ${de.name || "una sección"}`, pregunta: "", clase: "calculada", op: "cuenta", cuentan: g.cuentan.map((c) => ({ id: idCondicion(), ...c })), unidad: "", ...(seccion && { seccion }) };
    usados.push(id); conteos.set(igual, id); leidas.push({ variable: v, avisos: [] }); return { v: id, ...debe };
  }, conteos = new Map();
  const condicion = (t, avisos, que, contar) => { const NADA = { cond: [], alguna: false }; if (!t) return NADA; const c = abiertas(t), x = !c && contar && leerMezcla(t, (n) => porNombre.get(n)); if (x) { avisos.push(x.aviso); return { cond: [...x.cond, ...x.grupos.map(contar)], alguna: x.alguna }; } if (!c) avisos.push(`No se pudo leer la condición ${que}: ${t}`); return c ?? NADA; };
  const EDADES = />= (\d+) and (?:(?! and ).)+ <= (\d+)\)$/, nacimientos = new Map(); // fechas de nacimiento por integrante que todavía no usa un cálculo
  const marcas = new Set(tabla(encuesta).flatMap((f) => [...(f.calculation ?? "").matchAll(new RegExp(`sum\\(\\s*${V}\\s*\\)\\s*=\\s*0`, "g"))].map((m) => m[1])));
  /** Pregunta de adentro, o el cálculo que marca con 1 a quien cumple. true si se pudo leer. */
  const leerRepetida = (f, clase, lista, r) => {
    const deAdentro = (n) => { const p = sumables.get(n)?.p; return p && r.preguntas.includes(p) ? p : undefined; };
    if (clase === "calculate" && deAdentro(repiteA(f.calculation ?? ""))) { sumables.set(f.name, sumables.get(repiteA(f.calculation))); return true; }
    if (clase === "calculate" && marcas.has(f.name)) return true; // la marca de quien no sabe, que Compás vuelve a escribir
    if (clase === "calculate" && tiempos.has(f)) { // la edad de cada uno, desde su fecha de nacimiento
      const t = tiempos.get(f), n = nacimientos.get(t.a), hasta = t.b === HOY ? fechaDeHoy(true) : porNombre.get(t.b); if (n?.r !== r || !esFecha(hasta)) return false;
      const id = nombrar(f.name, usados), l = EDADES.exec(n.f.constraint ?? ""), [minimo, maximo] = l ? [Number(l[1]), Number(l[2])] : [0, { anos: 110, meses: 1320, dias: 40000 }[t.op]];
      const p = { ...conIdiomas({ id, pregunta: enPrincipal(n.f, "label", idioma), ayuda: enPrincipal(n.f, "hint", idioma) }, n.f, { pregunta: "label", ayuda: "hint" }), nombre: enPrincipal(f, "label", idioma) || f.name, clase: "entero", minimo, maximo, unidad: TIEMPOS[t.op], nace: { op: t.op, hasta: hasta.id } };
      leerAviso(n.f, "edad", () => ({ mínimo: minimo, máximo: maximo, unidad: TIEMPOS[t.op] })); if (n.abre.cond.length) Object.assign(p, conSaltos({}, n.abre.cond, n.abre.alguna));
      nacimientos.delete(t.a); usados.push(id); r.preguntas.push(p); for (const x of [f.name, n.f.name]) if (!sumables.has(x)) sumables.set(x, { r, p, ...(x === f.name && { de: id, maximo, decimales: false }) }); return true; }
    if (clase === "calculate") { const s = /^if\s*\(\s*\$\{([^}]+)\}\s*!=\s*(?:''|"")\s*,\s*\$\{\1\}\s*,\s*0\s*\)$/i.exec((f.calculation ?? "").trim()), q = s && deAdentro(s[1]); if (q?.clase === "entero") { sumables.set(f.name, sumables.get(s[1])); return true; } // su respuesta, o cero si no le correspondía
      const c = UNO_O_CERO.exec((f.calculation ?? "").trim()), si = c && leerCondiciones(c[1], deAdentro); if (!si) return false; sumables.set(f.name, { r, si: si.map((x, k) => ({ id: `l${sumables.size}_${k}`, ...x })) }); return true; }
    const abre = f.relevant ? abiertas(f.relevant, deAdentro) : { cond: [] };
    if (clase === "date" && abre && deTiempo.has(f.name)) { nacimientos.set(f.name, { f, r, abre }); return true; } // entra con el cálculo de la edad
    if (!abre || !["select_one", "select_multiple", "integer", "decimal"].includes(clase)) return false;
    const id = nombrar(f.name, usados), comun = conIdiomas({ id, nombre: "", pregunta: enPrincipal(f, "label", idioma), ayuda: enPrincipal(f, "hint", idioma) }, f, { pregunta: "label", ayuda: "hint" });
    const elige = clase.startsWith("select_"); if (elige && !(listas[lista]?.length > 1)) return false; const solas = clase === "select_multiple" ? solasEn(f.constraint ?? "") : new Set();
    const p = elige ? { ...comun, clase: clase === "select_one" ? "opciones" : "multiple", opciones: listas[lista].map((o) => ({ ...o, valor: /\s/.test(o.original) ? idDesde(o.original, []) : o.original, ...(solas.has(o.original) && { sola: true }) })) } : { ...comun, clase: "entero", ...(clase === "decimal" && { decimales: true }), ...POR_DEFECTO, ...leerLimites(f.constraint ?? "", clase === "decimal"), unidad: "" };
    if (p.clase === "entero") { Object.assign(p, codigosDe(f.constraint ?? "", p)); avisoDeLimites(f, p); }
    if (abre.cond.length) Object.assign(p, conSaltos({}, abre.cond, abre.alguna)); usados.push(id); r.preguntas.push(p); sumables.set(f.name, { r, p, ...(p.clase === "entero" && { de: id, maximo: p.maximo, decimales: p.decimales }) }); return true;
  };
  const filas = desplegar(enPasos(despuesDeLoQueUsan(conCuentas(conResumenes(deKobo(tabla(encuesta).map((f) => ({ ...f, type: tipoDe(f.type ?? ""), ...(f.relevant && { relevant: sinSiempre(f.relevant) }), ...(f.constraint && /^(integer|decimal)/i.test((f.type ?? "").trim()) && { constraint: conLimites(f.constraint) }) })), omitir, listas), (t) => leerSuma(t) !== null, (f) => enPrincipal(f, "label", idioma)))), listas, (f) => enPrincipal(f, "label", idioma))), enGrupos = gruposDeNumero(filas);
  // "¿Acepta participar?" no es un dato del estudio: abre el formulario, y quien no acepta no entra a la base
  const consiente = consentimientoEn(filas, listas, (f) => enPrincipal(f, "label", idioma));
  if (consiente) { const { fila: f, si, no } = consiente, id = nombrar(f.name, usados); usados.push(id);
    const opcion = ({ original, fila, ...o }, valor) => ({ ...o, valor, ...(original !== valor && { enArchivo: original }) });
    control.push({ original: f.name, ...conIdiomas({ id, pregunta: enPrincipal(f, "label", idioma), ayuda: enPrincipal(f, "hint", idioma) }, f, { pregunta: "label", ayuda: "hint" }), ...(id !== f.name.toLowerCase() && { enArchivo: f.name }), clase: "consentimiento", al: "inicio", obligatorio: true, opciones: [opcion(si, "si"), opcion(no, "no")], avisos: [] });
    f.type = ""; for (const x of filas) if (x.relevant) { const t = sinConsentir(x.relevant, f.name, si.original, no.original); x.soloAbre = !t; x.relevant = t; } }
  // Un grupo sin título que reúne a otros, o que solo pedía el consentimiento, no es una sección
  const reune = (f) => { const y = filas[filas.indexOf(f) + 1 + filas.slice(filas.indexOf(f) + 1).findIndex((x) => /^(begin|end)[ _]group/i.test(x.type))]; return /^begin/i.test(y?.type ?? ""); };
  const cuentan = new Map(filas.flatMap((f) => { const m = new RegExp(`^count\\s*\\(\\s*${V}\\s*\\)$`, "i").exec(sinAdornos(f.calculation ?? "")); return m ? [[m[1], f]] : []; })); // el cálculo que cuenta las veces de cada repetición
  // Una fecha entra como variable si un cálculo mide el tiempo desde ella o hasta ella. Las demás son datos de control
  const delDia = new Set(filas.filter((f) => /^today$/i.test(f.type)).map((f) => f.name)), sonFecha = new Set(filas.filter((f) => /^date$/i.test(f.type)).map((f) => f.name)), delRegistro = filas.find((f) => /^date$/i.test(f.type) && /entrevista|encuesta|visita|registro|aplicacion|levantamiento/.test(clave(`${f.name} ${enPrincipal(f, "label", idioma)}`)))?.name;
  const tiempos = new Map(filas.filter((f) => /^calculate$/i.test(f.type) && f.calculation).map((f) => [f, leerTiempo(f.calculation, (n) => delDia.has(n))]).filter(([, t]) => t && [t.a, t.b].every((n) => n === HOY || sonFecha.has(n))).map(([f, t]) => [f, { ...t, b: t.b === HOY && delRegistro !== t.a ? delRegistro ?? HOY : t.b, hoy: t.b === HOY }])), deTiempo = new Set([...tiempos.values()].flatMap((t) => [t.a, t.b]));
  let deHoy = null; const fechaDeHoy = (antes = false) => { if (!deHoy) { deHoy = { id: idDesde("fecha_entrevista", [...usados, ...filas.map((f) => (f.name ?? "").toLowerCase())]), clase: "entero", fecha: true, nombre: "", pregunta: "Fecha de la entrevista", ayuda: "", ...(({ minimo, maximo }) => ({ minimo, maximo }))(limitesDeFecha("")) }; usados.push(deHoy.id); leidas[antes ? "unshift" : "push"]({ variable: deHoy, avisos: ["No estaba en el archivo, que usaba la fecha del día en un cálculo"] }); } return deHoy; };
  for (const f of filas) if (/^(yes|true)/i.test(f.required ?? "")) leerAviso(f, "obligatoria", () => ({}), "required_message");
  for (const f of filas) {
    if (f === consiente?.fila) continue;
    if (/^(yes|si|sí|true|1)$/i.test(f.disabled ?? "")) { if (f.name && !/^(begin|end)/i.test(f.type)) omitir(f, "Está desactivada en el archivo"); continue; }
    const tipo = f.type.toLowerCase().replace(/\s+/g, " "), [clase, lista] = [tipo.split(" ")[0], f.type.split(/\s+/)[1]];
    if (/^begin[ _](group|repeat)/.test(tipo)) {
      const avisos = [], repite = /repeat/.test(tipo), arriba = pila.at(-1), nombre = enPrincipal(f, "label", idioma) || f.name;
      // Lo que se repite entra si un número del formulario dice cuántas veces y no está dentro de otra repetición
      const veces = repite && !arriba?.repite && porNombre.get(new RegExp(`^${V}$`).exec((f.repeat_count ?? "").trim())?.[1]);
      if (repite && veces?.clase === "entero" && !veces.decimales) { const uno = nombre.toLowerCase(), r = { ...conIdiomas({ id: nombrar(f.name || nombre, usados), uno }, f, { uno: "label" }), varios: "", veces: veces.id, preguntas: [] }; usados.push(r.id); repeticiones.push(r); pila.push({ repite: true, nombre, r }); continue; }
      if (repite && !arriba?.repite && !(f.repeat_count ?? "").trim()) {
        // Sin un número que diga cuántas veces, en el campo se añadían una por una. Compás lo pregunta antes
        const cuenta = cuentan.get(f.name), id = nombrar(cuenta?.name || `numero ${f.name || nombre}`, usados), v = { id, propuesta: true, nombre: (cuenta && enPrincipal(cuenta, "label", idioma)) || `Número de registros de ${nombre}`, pregunta: `¿Cuántos registros de "${nombre}" hay?`, ayuda: "", clase: "entero", minimo: 0, maximo: 50, unidad: "", tramos: [0], ...(arriba?.seccion && { seccion: arriba.seccion.id }) };
        usados.push(id); leidas.push({ variable: v, avisos: ["El archivo no preguntaba cuántos son. Se añade esta pregunta, de 0 a 50"] }); if (cuenta) { porNombre.set(cuenta.name, v); cuentan.set(cuenta, true); }
        const r = { ...conIdiomas({ id: nombrar(f.name || nombre, usados), uno: nombre.toLowerCase() }, f, { uno: "label" }), varios: "", veces: id, preguntas: [] }; usados.push(r.id); repeticiones.push(r); pila.push({ repite: true, nombre, r }); continue;
      }
      if (repite || arriba?.repite) { pila.push({ repite: true, nombre }); continue; }
      if (!arriba?.seccion && !enPrincipal(f, "label", idioma) && !(f.relevant ?? "").trim() && !/-list\b/.test(f.appearance ?? "") && (f.soloAbre || reune(f))) { pila.push({ avisos }); continue; }
      let propias = condicion(f.relevant, avisos, "de su sección", contada(f, arriba?.seccion?.id)); let deArriba = saltosDe(arriba?.seccion), unaDeArriba = bastaUna(arriba?.seccion);
      if (deArriba.length && propias.cond.length && (propias.alguna || unaDeArriba)) { // las que bastan con una pasan a un conteo, y así se unen con "y"
        const enUna = (l, que) => { const c = l.map(({ id: _, ...y }) => y); return c.some((y) => esConteo(leidas.find((x) => x.variable.id === y.v)?.variable)) ? null : [contada(que)({ cuentan: c, n: 1 })]; }, a = unaDeArriba ? enUna(deArriba, { name: arriba.seccion.id, label: arriba.seccion.nombre }) : deArriba, b = propias.alguna ? enUna(propias.cond, f) : propias.cond;
        if (a && b) { deArriba = a; unaDeArriba = false; propias = { cond: b, alguna: false }; avisos.push(AVISO_MEZCLA); }
      }
      if (deArriba.length && propias.cond.length && (propias.alguna || unaDeArriba)) { avisos.push(`No se pudo unir la condición de su sección con la de "${arriba.seccion.nombre}": ${f.relevant}`); propias = { cond: [] }; } // una sección dentro de otra se abre con las condiciones de las dos
      const seccion = conSaltos(conIdiomas({ id: idDesde(f.name || nombre, secciones.map((s) => s.id)), nombre, ...(/\b(field|table)-list\b/.test(f.appearance ?? "") && { pantalla: true }), ...(/\btable-list\b/.test(f.appearance ?? "") && { tabla: true }) }, f, { nombre: "label" }), [...deArriba, ...propias.cond], propias.alguna || unaDeArriba);
      secciones.push(seccion); pila.push({ seccion, avisos }); continue;
    }
    if (/^end[ _](group|repeat)/.test(tipo)) { const cierra = pila.pop(), p = pila.at(-1); if (p?.seccion && cierra?.seccion && cierra.seccion !== p.seccion) p.sigue = leidas.some((x) => x.variable.seccion === p.seccion.id); continue; }
    // La fecha del día ubica cada registro en el tiempo si el formulario no pregunta ninguna
    if (clase === "today" && f.name && !sonFecha.size && f.name === [...delDia][0] && ![...tiempos.values()].some((t) => t.hoy)) { const id = nombrar(f.name, usados), { minimo, maximo } = limitesDeFecha(""), v = { id, nombre: "Fecha", pregunta: "Fecha", ayuda: "", clase: "entero", fecha: true, minimo, maximo, hastaHoy: true, auto: true }; usados.push(id); porNombre.set(f.name, v); leidas.push({ variable: v, avisos: [] }); continue; }
    if (!f.name || DEL_EQUIPO.has(clase)) continue;
    let grupo = pila.at(-1);
    if (grupo?.sigue) { // lo que sigue a una sección interna va después de ella, no con lo que estaba antes
      if (tipo === "calculate" && !saltosDe(grupo.seccion).length) grupo = null;
      else { const s = { ...grupo.seccion, id: idDesde(grupo.seccion.id, secciones.map((x) => x.id)), nombre: `${grupo.seccion.nombre.replace(/, continuación$/, "")}, continuación` }; secciones.push(s); Object.assign(grupo, { seccion: s, sigue: false }); }
    }
    if (grupo?.r && leerRepetida(f, clase, lista, grupo.r)) continue;
    if (grupo?.repite) { omitir(f, grupo.r && f.relevant && /^(select_one|select_multiple|integer|decimal)$/.test(clase) ? `No se pudo leer su condición: ${f.relevant}` : grupo.r ? `En "${grupo.nombre}" solo se leen preguntas de opciones y números` : `Está en un grupo que se repite, "${grupo.nombre}"`); continue; }
    const id = nombrar(f.name, usados), pregunta = enPrincipal(f, "label", idioma), ayuda = enPrincipal(f, "hint", idioma), avisos = [...(grupo?.avisos ?? []), ...(f.avisa ? [f.avisa] : [])], comun = conIdiomas({ id, nombre: "", pregunta, ayuda, ...(grupo?.seccion && { seccion: grupo.seccion.id }) }, f, { pregunta: "label", ayuda: "hint" });
    let v = null;
    if (clase === "select_one" || clase === "select_multiple") {
      const l = listas[lista];
      if (!(l?.length > 1)) { omitir(f, l ? "Su lista tiene una sola opción" : `Falta su lista de opciones, "${lista ?? ""}"`); continue; }
      const nombres = [], solas = solasEn(f.constraint ?? "");
      const opciones = l.map((o) => { const valor = /\s/.test(o.original) ? idDesde(o.original, nombres) : o.original; nombres.push(valor); return { ...o, valor, ...(solas.has(o.original) && { sola: true }) }; });
      if (new Set(opciones.map((o) => clave(o.rotulo))).size !== opciones.length) { omitir(f, "Su lista repite el texto de una opción"); continue; }
      // "columna = \${otra}": la lista depende de otra respuesta. "columna = ''" deja las que aparecen siempre
      const filtro = f.choice_filter && partir(pelar(f.choice_filter), "or").filter((x) => !/^\w+\s*=\s*(''|"")$/.test(x)), m = filtro?.length === 1 && new RegExp(`^(\\w+)\\s*=\\s*${V}$`).exec(filtro[0]), otra = m && porNombre.get(m[2]);
      const segun = otra?.clase === "opciones" && opciones.some((o) => o.fila[m[1].toLowerCase()]) && opciones.every((o) => !o.fila[m[1].toLowerCase()] || otra.opciones.some((x) => x.original === o.fila[m[1].toLowerCase()])) ? otra.id : null;
      if (segun) for (const o of opciones) { const y = otra.opciones.find((x) => x.original === o.fila[m[1].toLowerCase()]); if (y) o.de = y.valor; }
      if (f.choice_filter && !segun) avisos.push("Su lista depende de otra respuesta de una forma que no se puede leer. Aquí se muestran todas las opciones");
      if (/\sor_other$/.test(tipo)) opciones.push({ valor: "other", original: "other", rotulo: "Otro", especifica: true, campo: `${f.name}_other` });
      v = { ...comun, clase: clase === "select_one" ? "opciones" : "multiple", ...(segun && { segun }), ...(clase === "select_multiple" && f.constraint && topeEn(f.constraint)), opciones };
    } else if (clase === "integer" || clase === "decimal" || clase === "range") {
      const decimales = clase === "decimal" || (clase === "range" && /step=\d*\.\d/.test(f.parameters ?? "")), r = clase === "range" ? { minimo: Number(/start=(\d+)/.exec(f.parameters)?.[1] ?? 0), maximo: Number(/end=(\d+)/.exec(f.parameters)?.[1] ?? 10) } : leerLimites(f.constraint ?? "", decimales), x = { ...POR_DEFECTO, ...r };
      if (r.minimo === undefined || r.maximo === undefined) avisos.push(`No tenía ${r.minimo === undefined && r.maximo === undefined ? "límites" : r.minimo === undefined ? "mínimo" : "máximo"}. Se propone de ${x.minimo} a ${x.maximo}`);
      v = { ...comun, clase: "entero", ...(decimales && { decimales }), ...x, unidad: "", tramos: [x.minimo] };
    } else if (clase === "date" && deTiempo.has(f.name)) {
      const { propuestos, ...x } = limitesDeFecha(f.constraint); v = { ...comun, clase: "entero", fecha: true, ...x };
      if (propuestos.length) avisos.push(`No tenía ${propuestos.length > 1 ? "primera ni última fecha" : `${propuestos[0]} fecha`}. Se propone del ${fechaEnTexto(x.minimo)} al ${fechaEnTexto(x.maximo)}`);
    } else if (clase === "calculate" && cuentan.get(f)) continue;
    else if (clase === "calculate" && porNombre.has(repiteA(f.calculation ?? ""))) { porNombre.set(f.name, porNombre.get(repiteA(f.calculation))); continue; }
    else if (clase === "calculate") {
      const lapso = tiempos.get(f);
      if (lapso) { // con la fecha del día, falta una pregunta que diga cuándo se hizo el registro
        const [a, b] = [lapso.a, lapso.b].map((n) => (n === HOY ? fechaDeHoy() : porNombre.get(n)));
        if (esFecha(a) && esFecha(b)) { const { idiomas: _, ...sin } = comun; v = { ...sin, nombre: pregunta || f.name, pregunta: "", clase: "calculada", op: lapso.op, a: a.id, b: b.id, unidad: TIEMPOS[lapso.op] }; usados.push(id); porNombre.set(f.name, v); leidas.push({ variable: v, avisos: [...avisos, ...lapso.avisos, ...(lapso.hoy ? [`El archivo usaba la fecha del día. Aquí se usa "${nombreVariable(b)}", para que la cuenta dé siempre lo mismo`] : []), ...avisosDeCaso(f.calculation, v, (n) => porNombre.get(n), hasta(), f.relevant)] }); continue; }
      }
      const s = sumables.get(leerSuma(f.calculation ?? ""));
      if (s) { const tope = porNombre.get(s.r.veces)?.maximo ?? leidas.find((x) => x.variable.id === s.r.veces)?.variable.maximo ?? 100, { idiomas: _, ...sin } = comun; v = { ...sin, nombre: pregunta || f.name, pregunta: "", ayuda: "", clase: "entero", minimo: 0, maximo: s.de ? s.maximo * tope : tope, unidad: "", tramos: [0], ...(s.decimales && { decimales: true }), resume: { grupo: s.r.id, ...(s.de ? { que: "suma", de: s.de } : { que: "cumplen", si: s.si }) } };
        usados.push(id); porNombre.set(f.name, v); leidas.push({ variable: v, avisos }); continue; }
      const { idiomas: _, ...sin } = comun, conteo = leerConteo(f.calculation ?? "", (n) => porNombre.get(n), hasta(), f.relevant);
      if (conteo) { v = { ...sin, nombre: pregunta || f.name, pregunta: "", clase: "calculada", op: "cuenta", cuentan: conteo.cuentan, unidad: "" }; usados.push(id); porNombre.set(f.name, v); leidas.push({ variable: v, avisos: [...avisos, ...conteo.avisos] }); continue; }
      const total = leerTotal(f.calculation ?? ""), partes = total?.suman.map((n) => porNombre.get(n));
      if (total && !(total.sola && partes.every(esNumero)) && ponerPuntos(partes, total, total.suman)) { v = { ...sin, nombre: pregunta || f.name, pregunta: "", clase: "calculada", op: "total", suman: partes.map((x) => x.id), ...(total.media && { media: true }), ...(total.pesos.size && { pesos: Object.fromEntries(partes.flatMap((x, k) => (total.pesos.has(total.suman[k]) ? [[x.id, total.pesos.get(total.suman[k])]] : []))) }), unidad: "" }; usados.push(id); porNombre.set(f.name, v); leidas.push({ variable: v, avisos: [...avisos, ...total.avisos, ...avisosDeCaso(f.calculation, v, (n) => porNombre.get(n), hasta(), f.relevant)] }); continue; }
      const c = leerCalculo(f.calculation ?? ""), a = c && porNombre.get(c.a), fijo = typeof c?.b === "number", b = c && !fijo && porNombre.get(c.b);
      if (!esNumero(a) || !(fijo ? c.b || c.op !== "div" : esNumero(b))) { calculos.set(f.name, f); continue; }
      avisos.push(...c.avisos); v = { ...sin, nombre: pregunta || f.name, pregunta: "", clase: "calculada", a: a.id, op: c.op, b: fijo ? c.b : b.id, unidad: "" }; avisos.push(...avisosDeCaso(f.calculation, v, (n) => porNombre.get(n), hasta(), f.relevant));
    } else {
      if (!codigo && !grupo?.repite && (clase === "text" || clase === "barcode") && DE_CODIGO.test(clave(f.name))) { const forma = /^regex\(\s*\.\s*,\s*'\^(?:([\p{L}\d]+)-)?\[0-9\]\{(\d+)\}\$'\s*\)$/u.exec(f.constraint ?? ""); codigo = { ...conIdiomas({ id, pregunta, ayuda, original: f.name, ...(forma && { prefijo: forma[1] ?? "", cifras: Number(forma[2]) }) }, f, { pregunta: "label", ayuda: "hint" }) };
        const de = enPrincipal(f, "constraint_message", idioma); if (forma && de === formatoDe({ clase: "codigo", ...codigo })) codigo = idiomas.reduce((x, l) => traducir(x, l.codigo, "formato", f[`constraint_message::${l.columna}`], de), codigo);
         usados.push(id); continue; }
      // "Otro, ¿cuál?": un texto que se abre con una sola respuesta que dice "otro"
      const c = clase === "text" && f.relevant && leerCondicion(f.relevant, (n) => porNombre.get(n)), suya = c?.vals?.length === 1 && leidas.find((x) => x.variable.id === c.v)?.variable, o = suya && !suya.opciones.some((x) => x.especifica) && suya.opciones.find((x) => x.valor === c.vals[0] && (f.name === `${suya.id}_otro` || /(^|[^a-z])(otr[oa]s?|other)([^a-z]|$)|especif|specify/.test(clave(`${x.rotulo} ${x.original} ${pregunta}`))));
      if (o) { Object.assign(o, { especifica: true }, f.name !== `${suya.id}_otro` && { campo: f.name }); usados.push(id); leerAviso(f, "especifica", (l) => ({ respuesta: o.idiomas?.[l]?.rotulo?.texto || o.rotulo }), "label"); continue; }
      if (DE_CONTROL[clase] && pregunta) { usados.push(id); const suyos = [], abre = condicion(f.relevant, suyos, "de este dato, que se pide siempre", contada(f, grupo?.seccion?.id)); control.push({ original: f.name, ...conIdiomas({ id, pregunta, ayuda }, f, { pregunta: "label", ayuda: "hint" }), clase: DE_CONTROL[clase], sigueA: leidas.at(-1)?.variable, seccion: grupo?.seccion?.id ?? null, obligatorio: /^(yes|true)/i.test(f.required ?? ""), ...(abre.cond.length && conSaltos({}, abre.cond, abre.alguna)), avisos: suyos }); continue; }
      omitir(f, MOTIVO[clase] ?? `Tipo "${clase}"`); continue;
    }
    if (v.clase === "entero" && !v.fecha && f.constraint) { Object.assign(v, codigosDe(f.constraint, v)); const mas = leerNoSabes(f.constraint).slice(2); if (mas.length) avisos.push(`También admitía ${enLista(mas)}. Aquí hay un código de "no sabe" y otro de "no responde", y ${mas.length === 1 ? "ese valor queda" : "esos valores quedan"} por revisar`); }
    if (f.constraint && v.clase !== "calculada") {
      const r = leerRestriccion(f.constraint, v, (n) => porNombre.get(n)); if (r.resto.length) avisos.push(`No se pudo leer la restricción: ${r.resto.join(" and ")}`);
      const suyo = r.reglas.length === 1 && partir(pelar(f.constraint), "and").length === 1; // el mensaje es de la regla si la restricción no pide nada más
      reglas.push(...r.reglas.map((x) => (suyo ? conIdiomas({ tipo: "comparar", ...x, mensaje: enPrincipal(f, "constraint_message", idioma) }, f, { mensaje: "constraint_message" }) : { tipo: "comparar", ...x, mensaje: "" })));
    }
    if (v.clase === "entero") avisoDeLimites(f, v);
    const sola = v.opciones?.some((o) => o.sola), suParte = (ultima) => (t) => { const k = t.lastIndexOf(". "); return !sola || !v.tope || k < 0 ? t : ultima ? t.slice(k + 2) : t.slice(0, k + 1); }; // con las dos, un aviso sigue al otro
    if (sola) leerAviso(f, "sola", (l) => ({ respuesta: enLista(v.opciones.filter((o) => o.sola).map((o) => `"${o.idiomas?.[l]?.rotulo?.texto || o.rotulo}"`)) }), "constraint_message", suParte(false));
    if (v.tope) leerAviso(f, "tope", () => ({ número: v.tope }), "constraint_message", suParte(true));
    if (v.clase !== "calculada" && f.constraint && !v.nace) { const suyo = enPrincipal(f, "constraint_message", idioma), r = suyo && leerRestriccion(f.constraint, v, (n) => porNombre.get(n)); if (suyo && !r.reglas.length && !r.resto.length && avisoDeLimite({}, v) && suyo !== avisoDeLimite({}, v)) v = conIdiomas({ ...v, mensaje: suyo }, f, { mensaje: "constraint_message" }); }
    if (v.clase !== "calculada") { const c = condicion(f.relevant, avisos, "de la pregunta", contada(f, grupo?.seccion?.id)); v = conSaltos(v, c.cond, c.alguna);
      const otras = f.niega ? [...new Set(c.cond.map((y) => y.v))].map((n) => leidas.find((x) => x.variable.id === n)?.variable).filter((o) => o && (saltosDe(o).length || (o.seccion && o.seccion !== v.seccion && saltosDe(secciones.find((s) => s.id === o.seccion)).length))) : [];
      if (otras.length) avisos.push(`El archivo también la abría si no se había hecho ${enLista(otras.map((o) => `"${o.pregunta || nombreVariable(o)}"`))}. Aquí no`); }
    if (v.clase !== "calculada") Object.assign(v, /^(yes|true)/i.test(f.required ?? "") && { obligatoria: true }, leerForma(clase, f.appearance, v));
    usados.push(id); porNombre.set(f.name, v);
    if (id !== f.name.toLowerCase()) { v.enArchivo = f.name; avisos.push(`En la base se llama "${id}"`); } // los datos ya recogidos traen el nombre del archivo
    leidas.push({ variable: v, avisos });
  }
  // Un grupo del que no se leyó ninguna pregunta no necesita que se pregunte cuántos son
  for (const { f, r } of nacimientos.values()) omitir(f, `En "${nombreRepeticion(r)}", una fecha entra si un cálculo cuenta la edad desde ella`);
  for (const r of repeticiones.filter((x) => !x.preguntas.length)) { const k = leidas.findIndex((x) => x.variable.id === r.veces && x.variable.propuesta); if (k >= 0) leidas.splice(k, 1); }
  for (const { variable: v } of leidas) delete v.propuesta;
  sinNota([...leidas.map((x) => x.variable), ...repeticiones.flatMap((r) => r.preguntas)].filter((v) => v.noSabe !== undefined));
  if (!leidas.length) throw new Error("El formulario no tiene preguntas de opciones ni numéricas");
  for (const r of repeticiones) { r.varios = /\s/.test(r.uno) ? r.uno : plural(r.uno); for (const p of r.preguntas) if (p.opciones) p.opciones = p.opciones.map(({ original, fila, ...o }) => o); }
  for (const { variable: v } of leidas) if (v.opciones) v.opciones = v.opciones.map(({ original, fila, ...o }) => o);
  const indicadores = [], leido = { variables: leidas.map((x) => x.variable), secciones }, conBase = (n) => n.endsWith("_base") && calculos.has(n.slice(0, -5));
  for (const [n, f] of calculos) {
    if (conBase(n)) continue;
    // "Menor, adulto, mayor" según la edad: quedan los tramos en el número, por si se usa como cruce
    const g = enGrupos.get(n), suyo = g && porNombre.get(g.de), p = suyo && leidas.find((x) => x.variable.id === suyo.id), cortes = g?.cortes.filter((c) => c > suyo?.minimo && c <= suyo?.maximo);
    if (p?.variable.clase === "entero" && !p.variable.decimales && !p.variable.resume && cortes.length) { p.variable.tramos = [p.variable.minimo, ...cortes]; p.avisos.push(`El archivo la agrupaba en "${enPrincipal(f, "label", idioma) || n}". Quedan esos tramos para usarla como cruce`); continue; }
    const x = leerIndicador(leido, { id: n, nombre: enPrincipal(f, "label", idioma) || n.replace(/_+/g, " ").trim().replace(/^./, (y) => y.toUpperCase()), calculo: f.calculation ?? "", base: calculos.get(`${n}_base`)?.calculation, abre: f.relevant }, (y) => porNombre.get(y), (g) => { const c = contada(f)(g); leido.variables = leidas.map((x) => x.variable); return c; });
    if (x) indicadores.push(x); else if (!f.juntado) omitir(f, n.endsWith("_base") ? "Dice quién entra a un indicador que el formulario no calcula" : "Cálculo que no se puede leer como variable ni como indicador");
  }
  // Un texto que cita otra respuesta la nombra como se llama aquí. Si esa no entra, va su texto entre corchetes
  const texto = new Map(tabla(encuesta).map((f) => [f.name, enPrincipal(f, "label", idioma) || f.name])), llega = new Map([...[...porNombre].map(([n, v]) => [n, v.id]), ...[...sumables].filter(([, x]) => x.p).map(([n, x]) => [n, x.p.id]), ...control.map((c) => [c.original, c.id]), ...indicadores.map((i) => [i.indicador.id, i.indicador.id]), ...(codigo ? [[codigo.original, codigo.id]] : [])]);
  const citar = (n) => (llega.has(n) ? `\${${llega.get(n)}}` : entreCorchetes(texto.get(n) ?? n)), sinCitas = (x) => { const { avisos, original, ...y } = x, faltan = new Set(); const z = enCitas(y, (n) => { if (!llega.has(n)) faltan.add(citar(n)); return citar(n); }); return { ...z, ...(avisos && { avisos: [...avisos, ...[...faltan].map((t) => `Citaba una respuesta que no entra. En su lugar dice ${t}`)] }), ...(original && x === codigo && { original }) }; };
  // El paso de una cuenta que no se pudo leer entera no sirve solo
  const pasos = new Set(filas.filter((f) => f.esPaso).map((f) => porNombre.get(f.name)).filter(Boolean));
  for (let k = leidas.length - 1; k >= 0; k--) { const v = leidas[k].variable; if (pasos.has(v) && !JSON.stringify([leidas.filter((x) => x.variable !== v), secciones, reglas, repeticiones, indicadores]).includes(`"${v.id}"`)) leidas.splice(k, 1); }
  const deCodigo = codigo && sinCitas(codigo); leerOrden();
  // Cada dato de control queda junto a la pregunta que tenía al lado
  const enFila = new Map(filas.map((f, k) => [f.name, k])); control.sort((a, b) => enFila.get(a.original) - enFila.get(b.original)); // el consentimiento se busca antes que lo demás
  const suyo = (c) => { const { sigueA: _, seccion, ...x } = c; return { c: x, seccion }; }, van = leidas.map((x) => x.variable), enOrden = [...control.filter((c) => !van.includes(c.sigueA)).map(suyo), ...van.flatMap((v) => [{ v }, ...control.filter((c) => c.sigueA === v).map(suyo)])];
  const ubicados = ubicar(enOrden, secciones);
  // El orden de dos fechas con un cálculo entre ellas lo pone la app sola
  const sola = (r) => !r.mensaje && r.op === "<=" && leidas.some(({ variable: v }) => TIEMPOS[v.op] && v.a === r.a && v.b === r.b);
  return { ...enCitas({ secciones, reglas: reglas.filter((r) => !sola(r)), repeticiones }, citar), indicadores: indicadores.map(sinCitas), preguntas: leidas.map(sinCitas), control: ubicados.map(sinCitas), codigo: deCodigo, omitidas, avisos: avisosLeidos, nombre: ajustes.form_title ?? "", original, idiomas: [...(original ? [original] : []), ...idiomas.map(({ columna, ...l }) => l)] };
}

/** Un indicador recién creado, sin nombre ni respuestas elegidas. Se retira cuando entran otros. */
export const sinDefinir = (i) => !i.nombre.trim() && ![...i.cond, ...i.base].some((c) => c.vals?.length || c.n != null) && !i.num && !i.den;

/** El estudio ya pregunta lo mismo por cada integrante, con las mismas respuestas. */
const mismoGrupo = (e, leido, id) => { const [aqui, alla] = [e, leido].map((x) => x.repeticiones?.find((r) => r.id === id)); return Boolean(aqui && alla) && aqui.veces === alla.veces && alla.preguntas.every((p) => aqui.preguntas.some((q) => q.id === p.id && !distinta(q, p))); };
/** Añade al estudio las preguntas elegidas, las que ellas necesitan y sus secciones. Una variable que ya está no cambia. conserva: las que nada use quedan también en el formulario. */
export function traerPreguntas(e, leido, elegidas, conCodigo = false, conControl = false, indicadores = [], conserva = false) {
  const hay = new Set(e.variables.map((v) => v.id)), todas = new Map(leido.preguntas.map((p) => [p.variable.id, p.variable])), mal = choques(e, leido).no, traidos = (leido.indicadores ?? []).filter((x) => indicadores.includes(x.indicador.id) && !variablesDe(x.indicador).some((id) => mal.has(id))).map((x) => x.indicador), pide = new Set([...elegidas, ...traidos.flatMap(variablesDe)].filter((id) => todas.has(id)));
  for (const id of pide) { const v = todas.get(id), s = leido.secciones.find((x) => x.id === v.seccion); for (const x of [...[...saltosDe(v), ...saltosDe(s)].map((c) => c.v), ...origenesDe(v), v.segun]) if (x && todas.has(x)) pide.add(x); }
  // Lo que se repite entra con la pregunta que dice cuántas veces, y con él sus resúmenes elegidos
  for (const id of pide) { const r = leido.repeticiones?.find((x) => x.id === todas.get(id).resume?.grupo); if (r) { pide.add(r.veces); for (const p of r.preguntas) if (p.nace) pide.add(p.nace.hasta); } }
  const ocupados = new Set([...e.variables, ...e.indicadores, ...(e.control ?? []), ...(e.repeticiones ?? []).flatMap((r) => [r, ...r.preguntas])].map((x) => x.id)), repiten = (leido.repeticiones ?? []).filter((r) => r.preguntas.length && pide.has(r.veces) && ![r, ...r.preguntas].some((x) => ocupados.has(x.id))).map((r) => (conserva ? { ...r, preguntas: r.preguntas.map((p) => ({ ...p, conserva: true })) } : r));
  const nuevas = leido.preguntas.map((p) => p.variable).filter((v) => pide.has(v.id) && !hay.has(v.id) && !mal.has(v.id) && (!v.resume || repiten.some((r) => r.id === v.resume.grupo) || mismoGrupo(e, leido, v.resume.grupo))), usadas = (e.secciones ?? []).map((s) => s.id), cual = {};
  const vale = (s) => { const v = e.variables.find((x) => x.id === s.v); return !v || (s.vals ? s.vals.every((y) => v.opciones?.some((o) => o.valor === y)) : !v.opciones) ? s : null; }, valen = (x) => { const l = saltosDe(x).map(vale); return conSaltos(x, bastaUna(x) && l.includes(null) ? [] : l.filter(Boolean)); }; // una variable del mismo nombre puede ser otra
  const secciones = leido.secciones.filter((s) => nuevas.some((v) => v.seccion === s.id)).map((s) => { cual[s.id] = idDesde(s.id, usadas); usadas.push(cual[s.id]); return { ...s, id: cual[s.id] }; }).map((s) => valen(s));
  const variables = [...e.variables, ...nuevas.map((v) => ({ ...v, ...(conserva && { conserva: true }), ...("si" in v && valen(v)), ...(v.seccion && { seccion: cual[v.seccion] }) })).map((v) => { const otra = v.segun && (e.variables.find((x) => x.id === v.segun) ?? todas.get(v.segun)); return v.segun && !(otra?.clase === "opciones" && v.opciones.every((o) => !o.de || otra.opciones.some((x) => x.valor === o.de))) ? sinLista(v) : v; })], c = conCodigo && leido.codigo;
  const numeros = new Set(variables.filter((v) => v.clase === "entero").map((v) => v.id)), estan = new Set(nuevas.map((v) => v.id)), reglas = [...(e.reglas ?? [])], idiomas = [...(e.idiomas ?? []), ...(nuevas.length ? leido.idiomas : []).filter((l) => !e.idiomas?.some((x) => x.codigo === l.codigo))];
  for (const r of leido.reglas) if (numeros.has(r.a) && numeros.has(r.b) && (estan.has(r.a) || estan.has(r.b))) reglas.push({ ...r, id: idDesde("regla 1", reglas.map((x) => x.id)) });
  const quedan = e.indicadores.filter((i) => !sinDefinir(i)), ids = [...variables, ...(traidos.length ? quedan : e.indicadores), ...repiten.flatMap((r) => [r, ...r.preguntas])].map((x) => x.id), llegan = traidos.map((i) => { const id = ids.includes(i.id) ? idDesde("i 1", ids) : i.id; ids.push(id); return { ...i, id }; });
  // Un dato de control entra si está lo que decide su condición, y queda junto a su pregunta o a la más cercana de las que entran
  const deAntes = new Set([...(e.control ?? []), ...e.variables, ...e.indicadores].map((x) => x.id)), deLeido = leido.preguntas.map((p) => p.variable), aqui = new Set(variables.map((v) => v.id)), porTraer = (conControl ? leido.control : []).filter((c) => !deAntes.has(c.id) && !(c.clase === "consentimiento" && consentimientoDe(e)));
  const entran = porTraer.filter((c) => saltosDe(c).every((s) => aqui.has(s.v) && vale(s))), control = [...(e.control ?? []), ...entran.map(({ avisos, de: _, ...c }) => ({ ...c, ...lugarDe({ ...c, de: _ }, deLeido, aqui) }))];
  const avisos = Object.fromEntries(Object.entries({ ...(nuevas.length ? leido.avisos : {}), ...e.avisos }));
  const hayEq = new Set((e.equivalencias ?? []).map((x) => `${x.v}|${x.crudo}`)), equivalencias = [...(e.equivalencias ?? []), ...(leido.equivalencias ?? []).filter((x) => !mal.has(x.v) && !hayEq.has(`${x.v}|${x.crudo}`) && variables.some((v) => v.id === x.v))];
  return { nuevas: nuevas.length, sinControl: porTraer.filter((c) => !entran.includes(c)), estudio: { ...e, ...(equivalencias.length && { equivalencias }), ...(llegan.length && { indicadores: [...quedan, ...llegan] }), ...(Object.keys(avisos).length && { avisos }), ...(control.length && { control }), ...(repiten.length && { repeticiones: [...(e.repeticiones ?? []), ...repiten] }), ...(reglas.length && { reglas }), ...((idiomas.length || e.idiomas) && { idiomas }), secciones: [...(e.secciones ?? []), ...secciones], variables: c ? variables.map((v) => (v.clase === "codigo" ? { ...v, id: c.id, pregunta: c.pregunta || v.pregunta, ayuda: c.ayuda || v.ayuda, prefijo: c.prefijo ?? "", cifras: c.cifras ?? 0, // sin un formato que se entienda, vale cualquier código
 ...(c.idiomas && { idiomas: c.idiomas }) } : v)) : variables } };
}
