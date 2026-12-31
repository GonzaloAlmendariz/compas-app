// Un cuestionario escrito en Word o pegado como texto, leído como preguntas. Funciones puras.
// Cada línea es una pregunta, una respuesta, un título, una indicación o un salto según cómo está escrita. Lo que no se
// reconoce se dice y no se inventa. El resultado tiene la misma forma que el de un XLSForm (leer-xlsform.js).
import { clave, idDesde, limpio, plural } from "../dominio/util.js";
import { conSaltos, enLista, RESERVADOS, saltosDe } from "../dominio/medicion/estandar.js";
import { ubicar } from "../dominio/medicion/control.js";
import { leerFecha } from "../dominio/medicion/fechas.js";
import { PIDE } from "./consentimiento.js";
import { limitesDeFecha } from "./tiempos.js";

const NUMERO = /^(?:p(?:regunta)?\s*\.?\s*(?:n[.°º]*\s*)?)?(\d{1,3}(?:\.\d{1,2})?)\s*(?:[.)\-:–°]+\s*|\s+)(?=\S)/i;
const MARCA = /^(?:\(\s*\)|\[\s*\]|[○◯◦●•·▪■□☐❑❏✓*\u2013\u2014-](?=\s)|[a-zñ]\s?[.)]|\(?\d{1,2}\s?[.)])\s*/i, MARCAS = /(?:^|\s)(?:\(\s*\)|\[\s*\]|[○◯◦●•▪■□☐❑❏]|[a-hA-H][.)]|\(?\d{1,2}[.)])\s+(?=\S)|(?:^|\s)\d{1,2}\s?=\s?(?=\p{L})/gu;
const TITULO = /^(?:(?:secci[oó]n|m[oó]dulo|bloque|parte|cap[ií]tulo|apartado|anexo)\s+\S+|[IVX]{1,4}\s*[.)\-:])/i, TITULO_SIN = /^(?:(?:secci[oó]n|m[oó]dulo|bloque|parte|cap[ií]tulo|apartado|anexo)\s+[\dIVXA-Z]{1,4}\s*[.):\-–]*\s*|[IVX]{1,4}\s*[.)\-:]+\s*)/i;
const INDICA = /^\(?\s*(?:encuestador|entrevistador|lea\b|leer\b|marque|marca\b|marcar|seleccione|elija|respuesta\s+(?:única|unica|múltiple|multiple)|anote|registre|escriba|nota\s*:|instrucci|puede\s+(?:marcar|elegir)|una\s+sola)/i;
const VARIAS = /respuesta\s+m[uú]ltiple|todas?\s+las\s+que|m[aá]s\s+de\s+una|varias\s+(?:respuestas|opciones)|marque\s+tod|seleccione\s+tod/i;
const HUECO = /(?:(?:\|\s?_\s?)+\||\|?(?:_{2,}\|?)+|\|(?:\s*\|)+|\.{4,}|…{2,})/g, CASILLAS = /(?:\|\s?_+\s?){1,12}\|/;
const DE_FECHA = /_\|?\s*[\/-]\s*\|?_+[_|\s]*[\/-]\s*\|?_|\bdd?\s*\/\s*mm?\s*\/\s*(?:aa|yy)/i; // un espacio para día, mes y año
const SALTO = /\s*[(\[]?\s*(?:→|➔|⇒|►|»|>{2,}|[-–—=]+>|\bpase|\bpasar|\bpasa|\bir\b|\bsalte|\bsaltar|\bvaya|\bcontin[uú]e)\s*(?:a|en|con)?\s*(?:la\s+)?(?:pregunta|preg\.?|p\.?)?\s*(\d{1,3}(?:\.\d{1,2})?)\s*[)\]]?\s*\.?$/i;
/** "pase a la sección III", "vaya al módulo 4" o "pase a la siguiente sección". */
const A_SECCION = /\s*[(\[]?\s*(?:→|➔|⇒|►|»|>{2,}|[-–—=]+>|\bpase|\bpasar|\bpasa|\bir\b|\bsalte|\bsaltar|\bvaya|\bcontin[uú]e)\s*(?:al?|en|con)?\s*(?:la\s+|el\s+)?(?:(siguiente\s+(?:secci[oó]n|m[oó]dulo|parte|bloque|cap[ií]tulo)|(?:secci[oó]n|m[oó]dulo|parte|bloque|cap[ií]tulo)\s+siguiente)|(?:secci[oó]n|m[oó]dulo|parte|bloque|cap[ií]tulo)\s+([ivx]+|\d{1,2}|[a-z])(?:\s*[.:]\s*[^()\[\]]*)?)\s*[)\]]?\s*\.?$/i;
const TERMINA = /\s*[(\[]?\s*(?:(?:→|➔|⇒|►|»|>{2,}|[-–—=]+>|\bpase|\bir)\s*(?:al?)?\s*)?(?:fin(?:al)?(?:\s+de\s+la\s+(?:encuesta|entrevista))?|termin(?:e|a|ar)(?:\s+la\s+(?:encuesta|entrevista))?|agradezca\s+y\s+termine)\s*[)\]]?\s*\.?$/i;
const CUANTO = /^¿?\s*(?:(?:a|en|hace|por|desde\s+hace|con)\s+)?cu[aá]nt[oa]s?\s+(\p{L}+)?/iu, DE_NUMERO = /\bedad\b|\bn[uú]mero\s+de\b|\bcantidad\s+de\b|\bporcentaje\b|\bmonto\b|\ba[nñ]os\s+cumplidos\b|\bsuperficie\b|^(?:n[.°º]+\s+de\s|hect[aá]reas|kilos|litros|soles|peso|talla|ingreso|gasto)|\bcu[aá]nt[oa]s?\b/i;
/** Lo más que puede haber en el plazo que nombra la pregunta. */
const PLAZOS = [[/\bporcentaje\b/i, 100], [/cu[aá]nt[oa]s\s+(?:personas|miembros|integrantes|hij[oa]s|ni[nñ][oa]s)\s.*(?:viven|hogar|tiene|familia)/i, 50], [/d[ií]as.*semana/i, 7], [/d[ií]as.*\bmes\b/i, 31], [/meses.*a[nñ]o/i, 12], [/horas.*(?:d[ií]a|diari)/i, 24]];
const UNIDAD = /^(?:%|kg|kilos?|gr?|ha|hect[aá]reas?|m2|m²|km|metros|lt?s?|litros?|soles|s\/\.?|d[oó]lares|horas?|minutos?|d[ií]as?|semanas?|mes(?:es)?|a[nñ]os?|veces|quintales?|sacos?|cabezas?)\.?$/i;
const VACIAS = new Set("a al algun alguna alguno ante con cual cuales cuando cuanta cuantas cuanto cuantos de del desde donde el ella ellos en era es esta este fue ha han hay la las le les lo los me mi mas nos o para pero por porque que quien se ser si sin sobre son su sus tan te tiene tienen u un una usted ustedes y ya como hace hacen esos esa ese".split(" "));
/** Nombre de columna con las tres primeras palabras que dicen algo. */
const nombrar = (t, usados) => { const p = clave(t).replace(/[^a-z0-9 ]+/g, " ").split(" ").filter((x) => x && !VACIAS.has(x)), base = (p.length ? p : ["pregunta"]).slice(0, 3).join("_"), id = idDesde(/^[a-z]/.test(base) && !RESERVADOS.test(base) ? base : `p_${base}`, usados); usados.push(id); return id; };
const palabras = (t) => t.split(/\s+/).length;
const NO_SABE = "(?:no\\s+(?:se\\s+)?sabe(?:\\s*(?:\\/|o)\\s*no\\s+(?:responde|opina|contesta|recuerda))?|n\\.?s\\.?\\s*\\/\\s*n\\.?[rco]\\.?|n\\.?s\\.?|no\\s+recuerda)(?!\\p{L})", NO_RESPONDE = "(?:no\\s+(?:responde|contesta)|n\\.?[rc]\\.?)(?!\\p{L})", SIN_DATO = `${NO_SABE}|${NO_RESPONDE}`;
const CODIGO_ANTES = new RegExp(`(?<![\\d.,])(\\d{1,7})\\s*[)\\].:=\\-–]*\\s*(?:si\\s+)?(?<!\\p{L})(${SIN_DATO})`, "giu"), CODIGO_DESPUES = new RegExp(`(?<!\\p{L})(${SIN_DATO})\\s*(?:[=:.(\\[_…\\-–]*|,?\\s*(?:marque|marcar|anote|anotar|escriba|escribir|registre|ponga|coloque))\\s*(?:el\\s+)?(\\d{1,7})(?!\\d)`, "giu"), ES_SIN_DATO = new RegExp(`^(?:${SIN_DATO}|otr[oa]|ning[uú]n|nada|no\\s+(?:aplica|corresponde|opina)|prefiere|rechaz)`, "iu");
/** "98 = No sabe, 99 = No responde" junto a un número. { noSabe, noResponde, queda: el texto sin eso } o null */
function codigosEn(t) {
  const p = t.search(new RegExp(`(?<!\\p{L})(?:${SIN_DATO})`, "iu")), d = t.search(new RegExp(CODIGO_ANTES.source, "iu")), antes = d >= 0 && d < p, m = [...t.matchAll(antes ? CODIGO_ANTES : CODIGO_DESPUES)]; if (!m.length) return null;
  const out = {}; for (const x of m) { const [n, dice] = antes ? [x[1], x[2]] : [x[2], x[1]], k = new RegExp(`^${NO_RESPONDE}`, "iu").test(dice) ? "noResponde" : "noSabe"; out[k] ??= Number(n); }
  const queda = limpio(t.replace(antes ? CODIGO_ANTES : CODIGO_DESPUES, " ")).replace(/[(\[][\s,;/oy]*[)\]]/g, "").replace(/(?:[\s,;(\[/]+(?:o|y|si|anote|marque|escriba|registre)?)+$/i, "").replace(/^[\s,;.)/]+$/, "");
  return { ...out, queda: /^(?:[\s,;.()/]|\b(?:o|y|si|anote|marque|escriba|registre)\b)*$/i.test(queda) ? "" : limpio(queda) };
}
const ETIQUETA = /(\p{L}[^:_|¿?]*?)\s*(?::\s*|(?=[_|]))((?:[_|]{2,}|\|)(?:[\s_|]*[_|])?(?:\s*[\/-]\s*[_|][\s_|]*)*)/gu;
/** "Distrito: ____ Provincia: ____" son dos preguntas. Lista de líneas, o vacía si no lo son. */
const etiquetas = (t) => { const m = [...t.matchAll(ETIQUETA)]; return m.length > 1 && m[0].index < 4 && !/[¿?]/.test(t) && m.every((x) => palabras(x[1]) <= 6 && !/^otr[oa]/i.test(x[1])) ? m.map((x, k) => limpio(`${x[1]}: ${x[2]}${t.slice(x.index + x[0].length, m[k + 1]?.index)}`)) : []; };
/** "Sí 1 No 2" o "1 Sí 2 No": números seguidos, todos antes o todos después de su respuesta. */
function conNumero(t) {
  const s = SALTO.exec(t), p = (s ? t.slice(0, s.index) : t).split(/(?<=^|\s)(\d{1,2})(?=\s|$)/).map(limpio); if (p.length < 5 || /^\d+\s+(?:a|y)\s+\d/i.test(t)) return [];
  const antes = !p[0], cola = p.at(-1), dentro = !antes && /^[(\[→➔]|^$/.test(cola), nums = p.filter((_, k) => k % 2).map(Number), textos = antes ? p.filter((_, k) => k && k % 2 === 0) : p.filter((_, k) => k % 2 === 0).slice(0, -1);
  if (!(antes || dentro) || !nums.every((n, k) => n === nums[0] + k || (k > 1 && n > 7 && ES_SIN_DATO.test(textos[k]))) || nums[0] > 1) return [];
  const sigue = textos.map((x, k) => { const nota = k && !antes && /^\([^()]*\)\s*/.exec(x)?.[0]; return { x: nota ? x.slice(nota.length) : x, nota: nota || "" }; }), l = sigue.map(({ x }, k) => limpio(`${x} ${antes ? "" : sigue[k + 1]?.nota ?? cola}${s && k === textos.length - 1 ? t.slice(s.index) : ""}`));
  return sigue.every(({ x }) => /\p{L}/u.test(x) && palabras(x) <= 5 && !/[¿?:]/.test(x)) ? l : [];
}

const esNumero = (t) => CUANTO.test(t) || DE_NUMERO.test(t);
/** El texto pegado, como líneas. Varias filas seguidas con tabulaciones son una tabla. */
export function lineasDeTexto(texto) {
  const out = []; let filas = [];
  const cerrar = () => { if (filas.length > 1 && filas.every((f) => f.length >= 3)) out.push({ tabla: filas.map((f) => f.map((c) => [{ t: c }])) }); else for (const f of filas) out.push({ t: f.join(" ") }); filas = []; };
  for (const l of texto.replace(/\r\n?/g, "\n").split("\n")) { if (/\S\t|\t\S.*\t/.test(l)) { filas.push(l.split("\t").map(limpio)); continue; } cerrar(); out.push({ t: limpio(l) }); }
  cerrar(); return out;
}

/** Respuestas en una misma línea: "( ) Sí ( ) No", "a) Sí b) No", "Sí ..... 1 No ..... 2" o "Sí / No". Lista vacía si no las hay. */
function enLinea(t) {
  const conCodigo = [...t.matchAll(/([^\d.…_][^.…_]*?)\s*(?:\.{2,}|…+|_{2,})\s*\(?(?:\d{1,2}|[A-Z])\)?(?=\s|$)/g)]; if (conCodigo.length > 1) return conCodigo.map((m) => limpio(m[1]));
  if ((t.match(MARCAS) ?? []).length > 1 && t.search(MARCAS) === 0) return t.split(MARCAS).map(limpio).filter(Boolean);
  const seguidos = conNumero(t); if (seguidos.length) return seguidos;
  if (/(?:\(\s*\)|\[\s*\]|[○□☐])$/.test(t)) { const p = t.split(/\(\s*\)|\[\s*\]|[○□☐]/).map(limpio).filter(Boolean); if (p.length > 1) return p; }
  if (/^\d+(?:[\s,]+\d+){2,}$/.test(t)) return t.split(/[\s,]+/); // una escala: 1 2 3 4 5
  if (t.search(HUECO) >= 0) return [];
  const p = t.split(/\s*\/\s*/).map(limpio); return p.length > 1 && p.map((x) => limpio(x.replace(A_SECCION, "").replace(SALTO, "").replace(TERMINA, ""))).every((x) => x && palabras(x) <= 4 && !/[¿?]/.test(x)) && !/\d\s*\/\s*\d/.test(t) ? p : [];
}
const siNo = (t) => { const x = limpio(t); return /^s[ií]$/i.test(x) ? "Sí" : /^no$/i.test(x) ? "No" : x; };
const COD_FINAL = /\s*(?:\.{2,}|…+|_{2,})\s*\(?(\d{1,3}|[A-Z])\)?$/, minusculas = (t) => (t === t.toUpperCase() && /\p{Lu}{3}/u.test(t) ? t.charAt(0) + t.slice(1).toLowerCase() : t);
/** { rotulo, especifica, salta } de una respuesta. salta: número de la pregunta a la que se pasa, o "sección iii". */
function opcionDe(t) {
  const s = A_SECCION.exec(t), f = TERMINA.exec(t), m = (s && Object.assign(s, { 1: `sección ${(s[2] ?? "siguiente").toLowerCase()}` })) ?? SALTO.exec(t) ?? (f?.index ? Object.assign(f, { 1: "999" }) : null), sin = limpio((m ? t.slice(0, m.index) : t).replace(/\s*(?:[-–—=]+>|[→➔⇒►])\s*$/, "").replace(/\s*(?:\(\s*\)|\[\s*\]|[○□☐])$/, "").replace(COD_FINAL, "")), otro = /^(otr[oa]s?(?:\s+\p{L}+)?)\s*(?:[(:,.]|_{2,}|¿|especif).*$/iu.exec(sin);
  const rotulo = siNo((otro ? otro[1] : sin).replace(HUECO, " ").replace(/\(no se combina\)/i, "").replace(/[\s:;,.]+$/, "")); return { rotulo, ...((otro || /^otr[oa]s?$/i.test(rotulo)) && { especifica: true }), ...(/\(no se combina\)/i.test(t) && { sola: true }), ...(m && { salta: m[1] }) };
}
const vacia = (cs) => cs.every((l) => !l.t.replace(HUECO, "").replace(/^[\s○◯□☐()[\]\d.]*$/, ""));
const DE_CABECERA = /^(?:n[.°º]*|#|n[uú]m(?:ero)?\.?|preguntas?(?:\s+y\s+filtros?)?|respuestas?|categor[ií]as?(?:\s+(?:y\s+c[oó]digos?|de\s+respuesta))?|c[oó]digos?|alternativas?|opciones|pas[ea]r?(?:\s+a)?|saltos?|ir\s+a|filtros?|instrucciones|observaciones)\.?:?$/i;
const SOLO_SALTO = /^(?:(?:si\s+)?"?(\d{1,2}|[a-z]|s[ií]|no)"?\s*[:.,)]?\s*)?((?:→|➔|⇒|►|»|>{2,}|[-–—=]+>|pas[ea]r?\b|ir\b|salt[ea]\b|fin\b).*)$/i;
/** Una tabla con las respuestas en la primera fila y una pregunta por fila. { opciones, filas: [texto] } o null */
function matriz(t) {
  const texto = (c) => limpio(c.map((l) => l.t).join(" ")), cab = t[0].map(texto), k = cab.findIndex((x, j) => j > 0 && x && t.slice(1).every((f) => !f[j] || vacia(f[j]))), ops = k > 0 ? cab.slice(k) : [];
  if (ops.length < 2 || !ops.every((x) => x && palabras(x) <= 6 && !/[¿?]/.test(x)) || !t.slice(1).every((f) => f.slice(k).every(vacia))) return null;
  const filas = t.slice(1).map((f) => f.slice(0, k).map(texto).filter(Boolean)).filter((f) => f.length).map((f) => (f.length > 1 && /^\(?\w{1,4}[.)]?$/.test(f[0]) ? `${f[0].replace(/[().]/g, "")}. ${f.slice(1).join(" ")}` : f.join(" ")));
  return filas.length && filas.every((x) => palabras(x) > 1 || /[a-z]{4}/i.test(x)) ? { opciones: ops, filas, tronco: cab.slice(0, k).filter((x) => /\?/.test(x) || palabras(x) > 3).join(" ") } : null;
}

const CASILLA_FINAL = /(?:\(\s*\)|\[\s*\]|[○□☐])$/;
const CASILLA_Y_SALTO = /^(\p{L}[^:¿?()[\]]*?)\s*(\(\s*\)|\[\s*\]|[○□☐])\s*(?=[([]?\s*(?:→|➔|⇒|►|»|>{2,}|[-–—=]+>|pas[ea]|salt[ea]|vaya|ir\s|contin|fin|termin))/iu;
/** "Estado civil" es una pregunta si sus respuestas vienen en la misma línea o si la siguiente es la primera respuesta. */
function pideRespuesta(t, sigue, marcadas) {
  const k = t.indexOf(":"), cola = k > 0 ? limpio(t.slice(k + 1).replace(/^\s*\([^()]*\p{L}{4}[^()]*\)/u, "")) : ""; if (k > 0 && palabras(t.slice(0, k)) <= 10 && !/^otr[oa]/i.test(t) && enLinea(cola).length > 1) return true;
  return marcadas && palabras(t) <= 14 && !COD_FINAL.test(t) && !/\s\d{1,2}$/.test(t) && !/^otr[oa]/i.test(t) && !CASILLA_FINAL.test(t) && enLinea(t).length < 2 && (CASILLA_FINAL.test(sigue) || /^(?:\(\s*\)|\[\s*\]|[○◯◦●•▪□☐❑❏]|-\s|a\s?[.)]|\(?1\s?[.)]|1\s+\p{L})/iu.test(sigue) || /^\p{L}.*(?:[.…_]{2,}\s*|\s)\(?1\)?$/u.test(sigue) || (sigue && !/[¿?:]/.test(sigue) && enLinea(sigue).length > 1));
}
/** @param lineas [{ t, titulo, lista } | { tabla: [[celda]] }], de lineasDeTexto o de leerDocx */
export function leerCuestionario(lineas) {
  const conEstilo = lineas.some((l) => l.titulo || TITULO.test(limpio(l.t)));
  const cuadros = [], preguntas = [], secciones = [], omitidas = []; let enCelda = false, q = null, seccion = null, tras = false, estilo = "", titulo = "", porCada = "";
  const abrir = (t, n, mas = {}) => { q = { n, texto: t, opciones: [], ayudas: [], avisos: [], condiciones: [], varias: false, seccion, ...mas }; preguntas.push(q); return q; };
  const conTitulo = (t, auto) => { const nombre = limpio((auto ? t.replace(/^[ivx\d]+\.\s/i, "") : t).replace(TITULO_SIN, "").replace(/[\s:.]+$/, "")) || limpio(t); seccion = { id: idDesde(nombre, secciones.map((s) => s.id)), nombre: nombre === nombre.toUpperCase() ? nombre.charAt(0) + nombre.slice(1).toLowerCase() : nombre, si: null, condiciones: [], marca: (/^(?:secci[oó]n|m[oó]dulo|parte|bloque|cap[ií]tulo)\s+([ivx]+|\d{1,2}|[a-z])(?!\p{L})/iu.exec(limpio(t)) ?? /^([ivx]+|\d{1,2}|[a-z])\s*[.:)-]/i.exec(limpio(t)))?.[1].toLowerCase() ?? auto?.toLowerCase() ?? null }; secciones.push(seccion); q = null; };
  const anadir = (t, marca = "", entero = "") => { const o = opcionDe(t), c = COD_FINAL.exec(t)?.[1] ?? /^\(?(\d{1,2}|[a-zA-Z])\s?[.)=]/.exec(entero)?.[1]; if (c) o.codigo = c.toUpperCase(); if (o.rotulo && !q.opciones.some((x) => clave(x.rotulo) === clave(o.rotulo))) q.opciones.push(o); if (q.opciones.length === 1) estilo = marca; };
  /** Separa del texto de la pregunta sus respuestas, su indicación, su salto y su espacio para escribir. */
  const preguntar = (t, n) => {
    const nota = !/\?/.test(t) && /^([^:()]+?)\s*:?\s*(\([^()]*\p{L}{4}[^()]*\))\s*:?\s*(\S.*)$/u.exec(t); if (nota && (INDICA.test(nota[2]) || VARIAS.test(nota[2])) && enLinea(nota[3]).length > 1) { preguntar(`${nota[1]}: ${nota[3]}`, n); resto(nota[2]); return; }
    const marca = /[?:]/.test(t) || (t.match(MARCAS) ?? []).length < 2 ? -1 : t.search(MARCAS); if (marca > 0) t = `${t.slice(0, marca)}: ${t.slice(marca).trim()}`; else { const k = /[?:]/.test(t) ? -1 : t.search(/\s1\s+\p{L}/u); if (k > 0 && conNumero(t.slice(k).trim()).length) t = `${t.slice(0, k)}: ${t.slice(k).trim()}`; } // "Sexo 1. Hombre 2. Mujer"
    const dos = !/\?/.test(t) ? t.indexOf(":") : -1, enDos = dos > 0 && enLinea(limpio(t.slice(dos + 1))).length > 1, fin = enDos ? dos : t.lastIndexOf("?"), cola = fin > 0 ? limpio(t.slice(fin + 1)) : "", x = abrir(enDos ? limpio(t.slice(0, dos)) : fin > 0 && cola ? limpio(t.slice(0, fin + 1)) : t, n);
    const dice = /^(\([^()]*[^()\s][^()]*\))\s*(.+)$/.exec(cola); if (dice && enLinea(dice[2]).length) { resto(dice[1]); enLinea(dice[2]).forEach((o) => anadir(o, "linea")); } else if (cola) { const ops = enLinea(cola); if (ops.length) ops.forEach((o) => anadir(o, "linea")); else resto(cola); }
    if (DE_FECHA.test(t)) x.fecha = true; const c = x.fecha ? null : CASILLAS.exec(t); if (c) x.cifras = c[0].split("|").length - 2;
    const p = x.texto.split(HUECO); if (p.length > 1) { x.hueco = true; x.texto = limpio(p[0].replace(/[\s:]+$/, "")) || x.texto; const u = sinCodigos(limpio(p.at(-1))); if (u && palabras(u) <= 2) x.unidad = u; }
    if (/\)$/.test(x.texto) && VARIAS.test(x.texto)) { x.varias = true; x.texto = limpio(x.texto.replace(/\([^()]*\)$/, "")); }
  };
  const sinCodigos = (t) => { const c = (q.hueco || q.cifras || esNumero(q.texto)) && !q.opciones.length ? codigosEn(t) : null; if (!c) return t; const { queda, ...x } = c; q.sinDato = { ...q.sinDato, ...x }; return queda; };
  const resto = (t0) => { if (CASILLAS.test(t0)) q.cifras = CASILLAS.exec(t0)[0].split("|").length - 2; const t = sinCodigos(t0); if (!t) return; if (DE_FECHA.test(t)) { q.fecha = q.hueco = true; return; } const c = CASILLAS.exec(t); if (c || (t.search(HUECO) >= 0 && palabras(limpio(t.replace(HUECO, " "))) <= 2)) { if (c) q.cifras = c[0].split("|").length - 2; q.hueco = true; const u = limpio(t.replace(HUECO, " ").replace(/\|/g, " ")); if (u && palabras(u) <= 2) q.unidad = u === u.toUpperCase() && /\p{L}{3}/u.test(u) ? u.toLowerCase() : u; return; } if (t.replace(HUECO, "").trim() === "") { q.hueco = true; return; } const s = SALTO.exec(t) ?? A_SECCION.exec(t); if (s && s.index < 3) { q.avisos.push(`Tenía un salto que no se leyó: ${t}`); return; } if (VARIAS.test(t)) q.varias = true; q.ayudas.push(t.replace(/^\((.*)\)$/, "$1")); };
  const dePreguntas = new Set();
  const leer = ({ t: crudo, titulo: esTitulo, lista, numero, grupo }, sigue = "") => {
    // La numeración automática de Word dice qué es cada línea: las preguntas comparten una lista y las respuestas, otra
    if (numero && limpio(crudo)) {
      const t = limpio(crudo), n = /^(?:p(?:regunta)?\.?\s*)?(\d{1,3}(?:\.\d{1,2})?)[.)\-:°]*$/i.exec(numero)?.[1], titula = !/[¿?]/.test(t) && (esTitulo || TITULO.test(t) || TITULO.test(`${numero} ${t}`) || (!q?.sigue && t === t.toUpperCase() && /\p{Lu}{4}/u.test(t) && !dePreguntas.has(grupo) && !(q && q.opciones.length) && !(q && /[?:]$/.test(q.texto))));
      if (titula) { tras = false; conTitulo(/^[ivx\d]+[.)]?$/i.test(numero) ? `${numero.replace(/[.)]$/, "")}. ${t}` : t, /^[a-z\d]+/i.exec(numero)?.[0]); return; }
      if (n && (/¿/.test(t) || dePreguntas.has(grupo) || !q || (/\?/.test(t) && grupo !== q.lista))) { dePreguntas.add(grupo); tras = false; preguntar(t, n); q.forma = ""; return; }
      if (q && !/¿/.test(t)) { tras = false; q.lista = grupo; anadir(t, "marca", `${numero.replace(/[.)]$/, "")}. `); return; }
    }
    let t = limpio(crudo).replace(CASILLA_Y_SALTO, "$2 $1 "); if (!t) { tras = true; return; } const antes = tras; tras = false;
    const varias = etiquetas(t); if (varias.length) { for (const x of varias) { q = null; leer({ t: x }); } return; }
    if (!NUMERO.test(t) && !/[¿?]/.test(t) && !MARCA.test(t) && !/^otr[oa]/i.test(t) && /^\p{L}[^:_|]{2,}:\s*[_|]/u.test(t) && palabras(t.slice(0, t.indexOf(":"))) <= 10) { preguntar(t, null); return; }
    if (!esTitulo && !NUMERO.test(t) && !/[¿?]/.test(t) && !MARCA.test(t) && (!q || q.opciones.length > 1 || q.hueco) && !TITULO.test(t) && !INDICA.test(t) && (t !== t.toUpperCase() || /:/.test(t)) && pideRespuesta(t, sigue, !q?.opciones.length || estilo !== "suelta")) { preguntar(t, null); return; }
    if (q && (q.hueco || q.cifras) && !q.opciones.length && !/[¿?]/.test(t) && !NUMERO.test(t) && !MARCA.test(t) && /^\p{L}[^:_|]{2,}?(?::\s*|\s*(?=[_|]{2}))[_|]/u.test(t) && palabras(limpio(t.replace(HUECO, " "))) <= 8) { q = null; preguntar(t, null); return; }
    if (q && !/[¿?]/.test(t)) { const c = codigosEn(t); if (c && /^(?:$|de\s+\d|\(?\s*(?:de\s+\d|valores))/i.test(c.queda)) { t = sinCodigos(t); if (!t) return; } }
    if (q && /¿/.test(q.texto) && !/\?/.test(q.texto) && !q.opciones.length && !NUMERO.test(t)) { const x = q; preguntas.pop(); preguntar(`${x.texto} ${t}`, x.n); return; } // la pregunta seguía en la línea de abajo
    const si = /^\(?\s*(?:solo\s+si|si\s+(?:respondi[oó]|contest[oó]|la\s+respuesta))(?!\p{L})/iu.test(t) && !/¿/.test(t); if (si) { if (/(?<!\p{L})(?:pase|salte|vaya|contin[uú]e|termine)(?!\p{L})/iu.test(t)) { (q?.avisos ?? []).push(`Tenía un salto que no se leyó: ${t}`); return; } (q ?? seccion)?.condiciones.push(t.replace(/^\(|\)$/g, "")); return; }
    if (q && !/[¿?:]/.test(t) && !NUMERO.test(t) && !q.opciones.length && DE_FECHA.test(t)) { resto(t); return; }
    const entre = q && /^(?:\(\s*)?del?\s+(\d.*?\d{4})\s+al?\s+(\d.*?\d{4})\s*\)?\.?$/i.exec(t), fechas = entre?.slice(1).map((x) => leerFecha(x)?.n); if (fechas?.every(Boolean) && fechas[0] < fechas[1]) { q.fechas = fechas; return; }
    const limites = q && /^(?:\(\s*)?(?:valores?\s+)?de\s+(\d+(?:[.,]\d+)?)\s+a\s+(\d+(?:[.,]\d+)?)\s*\)?\.?$/i.exec(t); if (limites) { q.limites = limites.slice(1).map((x) => Number(x.replace(",", "."))); return; }
    if (q && !/[¿?]/.test(t) && /^\d/.test(t) && /(?:\(\s*\)|\[\s*\]|[○□☐])$/.test(t) && enLinea(t).length < 2 && !/^\d{1,2}\s?[.)]/.test(t)) { anadir(t.replace(/\s*(?:\(\s*\)|\[\s*\]|[○□☐])$/, ""), "marca"); return; }
    if (q && !q.opciones.length && !q.hueco && !/[¿?]/.test(t) && /^\(?[01]\s?[.)]/.test(t)) { const l = enLinea(t); if (l.length > 1) { l.forEach((o) => anadir(o, "linea")); return; } }
    const n = /^\d+(?:[\s,]+\d+){2,}$/.test(t) || (q && /^\d+(?:(?:\s+(?:a|y)\s+|[-–])\d+(?!\s*[.)\d])|\s+(?:[oay]\s+m[aá]s|vez|veces|d[ií]as?|a[nñ]os?|mes(?:es)?|horas?|minutos?|personas?|hij[oa]s?|visitas?)(?!\p{L}))/iu.test(t)) ? null : NUMERO.exec(t), pregunta = /[¿?]/.test(t);
    if (!pregunta && (esTitulo || TITULO.test(t) || (!n && !q?.sigue && /\p{Lu}{4}/u.test(t) && t === t.toUpperCase() && palabras(t) <= 10 && !MARCA.test(t) && !COD_FINAL.test(t) && !ES_SIN_DATO.test(t) && !enCelda))) { if (!titulo && !preguntas.length && !TITULO.test(t) && !secciones.length && !esTitulo) { titulo = t; if (conEstilo || /cuestionario|encuesta|ficha|formulario|entrevista|gu[ií]a/i.test(t)) return; } conTitulo(t); return; }
    if (q && !pregunta && (INDICA.test(t) || /^\([^()]*\)$/.test(t)) && !(/^\(\s*\)/.test(t))) { resto(t); return; }
    if (n) {
      const texto = t.slice(n[0].length), k = Number(n[1]), forma = n[0].replace(n[1], "").trim(), cero = q?.desdeCero ? 0 : 1, sigue = q && (k === q.opciones.length + cero || (!q.opciones.length && !k) || (q.opciones.length > 1 && k > 7 && ES_SIN_DATO.test(texto))) && (!q.opciones.length || forma === estilo), otra = q?.n && (q.forma !== forma || /\./.test(q.n));
      const deOpcion = !pregunta && q && !/\./.test(n[1]) && sigue && /[?:]$|^(?!.*\?)/.test(q.texto) && palabras(opcionDe(texto).rotulo) <= (otra ? (q.opciones.length > 1 ? 30 : 14) : 9) && !(q.n && k === Number(q.n) + 1 && !q.opciones.length) && !(q.cifras || q.hueco);
      if (deOpcion) { const varias = enLinea(t); if (varias.length > 1) varias.forEach((o) => anadir(o, "linea")); else { if (!k && !q.opciones.length) q.desdeCero = true; anadir(texto, forma); } return; }
      preguntar(texto, n[1]); q.forma = forma; return;
    }
    if (pregunta && !(q && MARCA.test(t) && !/¿/.test(t))) { preguntar(t.replace(/^[a-z]\s?[.)]\s*|^[•·*-]\s+/i, ""), null); return; }
    if (q) {
      const varias = enLinea(t); if (varias.length > 1 && !q.opciones.length) { varias.forEach((o) => anadir(o, "linea")); return; }
      if (MARCA.test(t) || lista) { anadir(t.replace(MARCA, ""), "marca", t); return; }
      if ((CASILLAS.test(t) && !/:/.test(t)) || t.replace(HUECO, "").trim() === "" || (!q.opciones.length && esNumero(q.texto) && t.search(HUECO) === 0)) { resto(t); return; }
      if (!(antes && (q.opciones.length || q.hueco)) && palabras(opcionDe(t).rotulo) <= 9 && !/[.:]$/.test(t)) { anadir(t, CASILLA_FINAL.test(t) || COD_FINAL.test(t) || /\D\s\d{1,2}$/.test(t) ? "marca" : "suelta"); return; }
      if (!q.opciones.length && !antes) { resto(t); return; }
    }
    if (palabras(t) <= 8 && !/[.]$/.test(t) && (antes || !q)) { if (/:|_{3}/.test(t) || DE_NUMERO.test(t)) preguntar(t, null); else if (/^(?:versi[oó]n\b.*|cuestionario|encuesta|formulario)$/i.test(t)) return; else if (!preguntas.length && !titulo) titulo = t; else if (!conEstilo) conTitulo(t); return; }
    const cada = /^por\s+cada\s+([\p{L} ]+?),?\s+una\s+fila/iu.exec(t); if (cada) { porCada = cada[1].toLowerCase(); return; }
    omitidas.push({ nombre: t.length > 90 ? `${t.slice(0, 88)}…` : t, motivo: "Texto que no es una pregunta" });
  };
  /** Una celda con el salto de una respuesta: "2 → 105", o "→ 105" a la altura de la respuesta. */
  const pasar = (t, k) => {
    const [, c, pase] = SOLO_SALTO.exec(t), o = c ? q?.opciones.find((x) => x.codigo === c.toUpperCase() || clave(x.rotulo) === clave(c)) ?? (/^\d+$/.test(c) && !q?.opciones.some((x) => x.codigo) ? q?.opciones[Number(c) - 1] : null) : k > 0 ? q?.opciones[k] : null, s = o && opcionDe(`x ${pase}`).salta;
    if (!s || o.salta) return q?.avisos.push(`Tenía un salto que no se leyó: ${t}`); o.salta = s; if (!c) q.avisos.push(`El salto "${t}" se leyó en la respuesta "${o.rotulo}", que está a su altura`);
  };
  for (const [i, l] of lineas.entries()) {
    if (!l.tabla) { leer(l, limpio(lineas.slice(i + 1).find((x) => x.tabla || limpio(x.t))?.t)); continue; }
    const m = matriz(l.tabla); if (m) { const s = q?.texto && !q.opciones.length && !q.hueco ? preguntas.pop() : null; if (s) q = null; for (const [j, f] of m.filas.entries()) { preguntar(f.replace(NUMERO, "").replace(MARCA, ""), NUMERO.exec(f)?.[1] ?? (j ? null : s?.n ?? null)); if (m.tronco) q.ayudas.unshift(m.tronco); if (s) q.ayudas.unshift(s.texto); m.opciones.forEach((o) => anadir(o, "tabla")); } q = null; continue; }
    const celda = (c) => limpio(c.map((x) => x.t).join(" ")); if (l.tabla.length > 2 && l.tabla.slice(1).every((f) => f.every((c, j) => (!j && /^\d*[.)]?$/.test(celda(c))) || vacia(c))) && l.tabla[0].filter((c) => celda(c)).length > 1) { q = null; cuadros.push({ uno: porCada, antes: preguntas.length, cab: l.tabla[0].map((c) => c.filter((x) => limpio(x.t))).filter((c, j) => c.length && (j || !/^(?:n[.°º]*|#|c[oó]d(?:igo)?\.?|orden)$/i.test(celda(c)))) }); continue; }
    if (l.tabla[0].map(celda).filter(Boolean).every((x) => DE_CABECERA.test(x))) l.tabla.shift();
    for (const f of l.tabla) { let n = "";
      const pares = f.map(celda); if (pares.length % 2 === 0 && pares.every((x, k) => (k % 2 ? !x.replace(HUECO, "").trim() : /\p{L}{3}/u.test(x) && palabras(x) <= 10 && !/\?/.test(x) && x.search(HUECO) < 0))) { pares.forEach((x, k) => { if (k % 2 === 0) { q = null; preguntar(`${minusculas(x.replace(NUMERO, "").replace(/[\s:]+$/, ""))}: ____`, NUMERO.exec(x)?.[1] ?? null); } }); q = null; continue; } tras = true; const celdas = f.map((c) => c.filter((x) => limpio(x.t))).filter((c) => c.length); if (celdas.length > 1 && /^\d{1,3}(\.\d{1,2})?[.)]?$/.test(limpio(celdas[0][0].t)) && celdas[0].length === 1) n = limpio(celdas.shift()[0].t).replace(/[.)]$/, "");
      const todas = celdas.flat(), k = n ? todas.findIndex((x) => !/^\(?\s*solo\s+si/i.test(x.t)) : -1; if (k >= 0) { const [x] = todas.splice(k, 1); q = null; preguntar(limpio(x.t), n); tras = false; }
      const saltos = q && k >= 0 && celdas.length > 1 && celdas.at(-1).every((x) => SOLO_SALTO.test(limpio(x.t))) ? celdas.at(-1) : []; enCelda = k >= 0; for (const x of todas) if (!saltos.includes(x)) leer(x); enCelda = false; saltos.forEach((x) => pasar(limpio(x.t), f.at(-1).indexOf(x))); }
    tras = true;
  }
  return armar({ preguntas, secciones, omitidas, titulo, cuadros });
}

const DE_NACER = (t) => /(nacimiento|nacio|fecha de nac)([^a-z]|$)/.test(t);
/** De lo reconocido a variables, datos de control y condiciones. */
function armar({ preguntas, secciones, omitidas, titulo, cuadros = [] }) {
  const usados = [], out = []; let codigo = null, consiente = false;
  // Una edad que se cuenta desde la fecha de nacimiento de cada integrante necesita la fecha de la entrevista, y antes del cuadro
  for (const c of cuadros) {
    const textos = c.cab.map((l) => clave(l[0].t)), de = preguntas.findIndex((q) => /^¿?\s*cu[aá]nt[oa]s\s/i.test(q.texto)); if (de < 0 || de >= c.antes || !textos.some(DE_NACER) || textos.some((t) => /(^|[^a-z])edad([^a-z]|$)/.test(t))) continue;
    let k = preguntas.findIndex((q) => !q.opciones.length && (q.fecha || /fecha/i.test(q.texto)) && /entrevista|encuesta|visita/.test(clave(q.texto))); if (k >= c.antes) continue;
    if (k < 0) { k = de; preguntas.splice(k, 0, { texto: "Fecha de la entrevista", opciones: [], ayudas: [], avisos: ["No estaba en el cuestionario. La edad de cada integrante se cuenta hasta esta fecha"], condiciones: [], seccion: preguntas[k].seccion }); for (const x of cuadros) if (x.antes >= k) x.antes++; }
    if (!preguntas[k].fechas) { const x = limitesDeFecha(""); preguntas[k].fechas = [x.minimo, x.maximo]; } c.fecha = preguntas[k];
  }
  for (const q of preguntas) {
    const previa = /^si\s+(?:(?:la\s+respuesta|su\s+respuesta)\s+(?:es|fue)|respondi[oó]|contest[oó]|es)\s+([^,¿]+),?\s*(¿.+)$/iu.exec(q.texto); if (previa) { q.condiciones.push(`Si respondió ${previa[1].trim()}`); q.texto = previa[2].replace(/^¿(\p{Ll})/u, (x, l) => `¿${l.toUpperCase()}`); }
    const texto = limpio(q.texto), ayuda = limpio(q.ayudas.join(" ")), avisos = [...q.avisos], comun = () => ({ id: nombrar(texto, usados), nombre: "", pregunta: texto, ayuda, ...(q.seccion && { seccion: q.seccion.id }) });
    if (q.opciones.length > 1 && q.opciones.every((o) => /\D\s\d{1,2}$/.test(o.rotulo))) for (const o of q.opciones) o.rotulo = o.rotulo.replace(/\s\d{1,2}$/, ""); // el código quedó junto a la respuesta
    if (q.opciones.every((o) => o.rotulo === o.rotulo.toUpperCase() || /^(?:Sí|No)$/.test(o.rotulo))) for (const o of q.opciones) if (!/^n\W?[sr]\W/i.test(o.rotulo)) o.rotulo = minusculas(o.rotulo);
    if (q.opciones.length === 1) { avisos.push(`Solo se reconoció una respuesta: ${q.opciones[0].rotulo}`); q.opciones = []; }
    if (!consiente && q.opciones.length === 2 && ["Sí", "No"].every((r) => q.opciones.some((o) => o.rotulo === r)) && out.length < 3 && PIDE.test(clave(texto))) { consiente = true; q.c = { id: nombrar(texto, usados), clase: "consentimiento", pregunta: texto, ayuda, obligatorio: true, opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }], avisos: [] }; continue; }
    if (q.opciones.length) {
      const u = [], otras = q.opciones.filter((o) => o.especifica); q.v = { ...comun(), clase: q.varias ? "multiple" : "opciones", opciones: q.opciones.map((o) => { const valor = idDesde(o.rotulo, u); u.push(valor); return { valor, rotulo: o.rotulo, ...(o === otras[0] && { especifica: true }), ...(q.varias && (o.sola || /^(?:nada|ningun[oa]s?)(?:\s+(?:de\s+)?(?:las\s+)?anteriores)?$/i.test(o.rotulo)) && { sola: true }) }; }) };
    } else if (!codigo && /^¿?(?:.*\b)?(?:c[oó]digo|n[.°º]+\s*de\s+(?:ficha|cuestionario|encuesta))\b/i.test(texto)) { codigo = { id: nombrar(texto, usados), original: texto, pregunta: texto, ayuda }; continue; }
    else if (q.fechas) q.v = { ...comun(), clase: "entero", fecha: true, minimo: q.fechas[0], maximo: q.fechas[1] };
    else if (!q.fecha && (CUANTO.test(texto) || DE_NUMERO.test(texto) || UNIDAD.test(q.unidad ?? "") || ((q.cifras || q.limites) && !/fecha/i.test(texto)))) {
      const edad = /\bedad\b|a[nñ]os\s+cumplidos/i.test(texto), u = /cu[aá]nt[oa]s\s/i.test(texto) ? CUANTO.exec(texto)?.[1] : "", maximo = edad ? (q.cifras === 2 ? 99 : 110) : q.unidad === "%" ? 100 : PLAZOS.find(([x]) => x.test(texto))?.[1] ?? (q.cifras ? 10 ** Math.min(q.cifras, 9) - 1 : 9999), r = q.limites, s = Object.entries(q.sinDato ?? {}), menor = Math.min(...s.map(([, n]) => n)), [de, a] = r ?? [0, menor > 1 && Number.isFinite(menor) ? (maximo === 9999 && !q.cifras ? menor - 1 : Math.min(maximo, menor - 1)) : maximo], codigos = Object.fromEntries(s.filter(([, n]) => n < de || n > a)); for (const [, n] of s) if (n >= de && n <= a) avisos.push(`El código ${n} también puede ser una respuesta, porque va de ${de} a ${a}. No se usó`);
      if (!r) avisos.push(`No decía límites. Se propone de ${de} a ${a}`); q.v = { ...comun(), clase: "entero", minimo: de, maximo: a, ...codigos, unidad: q.unidad ?? (edad ? "años" : u && !VACIAS.has(clave(u)) && !/^(tiempo|dinero|veces)$/i.test(u) ? u.toLowerCase() : ""), tramos: [de] };
    } else { const c = comun(), clase = q.fecha || /\bfecha\b/i.test(texto) ? "fecha" : /\bhora\b/i.test(texto) && /^(?:¿?\s*a\s+qu[eé]\s+)?hora\b/i.test(texto) ? "hora" : "texto"; q.c = { id: c.id, clase, pregunta: texto.replace(/\s*:$/, ""), ayuda, obligatorio: false, avisos: [] }; continue; }
    out.push({ variable: q.v, avisos });
  }
  const conV = preguntas.filter((q) => q.v), todas = preguntas.filter((q) => q.v || q.c), de = (n) => conV.find((q) => q.n && Number(q.n) === Number(n)), avisar = (q, t) => out.find((p) => p.variable === q.v).avisos.push(t), abren = new Map(todas.map((q) => [q, []]));
  // "No, pase a la 8": las que están en medio se hacen con las demás respuestas
  conV.forEach((q) => {
    const k = todas.indexOf(q);
    const van = (o) => /^sección /.test(o.salta), a = (o) => (/ siguiente$/.test(o.salta) ? secciones.indexOf(q.seccion) + 1 : secciones.findIndex((s) => s.marca === o.salta.slice(8)));
    const sin = (o) => !van(o) && o.salta !== "999" && !todas.some((x) => x.n && Number(x.n) >= Number(o.salta)), saltan = q.opciones.filter((o) => o.salta && !(van(o) && a(o) < 0) && !sin(o)), hasta = (o) => (van(o) ? todas.findIndex((x) => secciones.indexOf(x.seccion) >= a(o)) : todas.findIndex((x) => x.n && Number(x.n) >= Number(o.salta)));
    for (const o of q.opciones) if (o.salta && van(o) && a(o) < 0) avisar(q, `Tenía un salto que no se leyó: "${o.rotulo}" pasa a la ${o.salta.replace(/ (\w+)$/, (_, m) => ` ${m.toUpperCase()}`)}, que no está`);
    for (const o of q.opciones) if (o.salta && sin(o)) avisar(q, `Tenía un salto que no se leyó: "${o.rotulo}" pasa a la pregunta ${o.salta}, que no está`);
    if (!saltan.length) return;
    if (q.v.clase !== "opciones") return avisar(q, "Tenía saltos que no se pueden leer, porque admite varias respuestas");
    todas.slice(k + 1).forEach((x, j) => { const fuera = saltan.filter((o) => { const h = hasta(o); return h < 0 || k + 1 + j < h; }); if (fuera.length && fuera.length < q.opciones.length) abren.get(x).push({ v: q.v.id, vals: q.v.opciones.filter((o) => !fuera.some((f) => f.rotulo === o.rotulo)).map((o) => o.valor) }); });
  });
  /** "Solo si la respuesta 2 es "Sí" o la respuesta 3 es 5 o más". { lista, alguna } o null */
  const leerSi = (t, antes) => {
    const p = t.split(/\s+(?:y|o)\s+(?=la\s+respuesta\s+\d)/i), c = p.map((x) => {
      const q = de(/(?:respuesta|pregunta|preg\.?|\bp\.?)\s*(\d{1,3}(?:\.\d{1,2})?)/i.exec(x)?.[1] ?? /\ben\s+(?:la\s+)?(\d{1,3}(?:\.\d{1,2})?)\b/i.exec(x)?.[1]) ?? (/\d/.test(x) ? null : antes); if (!q) return null; const dice = x.replace(/(?:respuesta|pregunta|preg\.?|\bp\.?)\s*\d{1,3}(?:\.\d{1,2})?/i, " ");
      if (q.v.clase === "entero") { const e = /(m[aá]s|mayor|menos|menor)\s+(?:de|que|a)\s+(\d+(?:[.,]\d+)?)(?!\s+o\s)/i.exec(dice); if (e) return { v: q.v.id, op: /^m[ae]n/i.test(e[1]) ? "<" : ">", n: Number(e[2].replace(",", ".")) }; const m = /(\d+(?:[.,]\d+)?)(\s+o\s+(m[aá]s|menos))?/i.exec(dice); return m && { v: q.v.id, op: !m[2] ? "=" : /menos/i.test(m[3]) ? "<=" : ">=", n: Number(m[1].replace(",", ".")) }; }
      const entre = [...dice.matchAll(/"([^"]+)"|“([^”]+)”/g)].map((m) => clave(m[1] ?? m[2])), llano = ` ${clave(dice).replace(/[^a-z0-9ñ ]+/g, " ")} `, vals = q.v.opciones.filter((o) => (entre.length ? entre.includes(clave(o.rotulo)) : llano.replace(/^ (?:solo )?si /, " ").includes(` ${clave(o.rotulo).replace(/[^a-z0-9ñ ]+/g, " ")} `))).map((o) => o.valor); return vals.length ? { v: q.v.id, vals } : null; });
    return c.every(Boolean) ? { lista: c, alguna: p.length > 1 && /\s+o\s+la\s+respuesta/i.test(t) } : null;
  };
  const poner = (x, textos, lista, aviso, antes) => { let alguna = false; const l = [...lista]; for (const t of textos) { const c = leerSi(t, antes); if (!c || (c.alguna && l.length) || (alguna && c.lista.length)) aviso(`No se pudo leer su condición: ${t}`); else { l.push(...c.lista.filter((y) => !l.some((z) => JSON.stringify(z) === JSON.stringify(y)))); alguna = c.alguna; } } return conSaltos(x, l, alguna); };
  for (const q of conV) { const p = out.find((x) => x.variable === q.v); p.variable = poner(q.v, q.condiciones, abren.get(q), (t) => p.avisos.push(t), conV.slice(0, conV.indexOf(q)).findLast((x) => x.v.clase !== "entero" && !x.condiciones.length)); }
  for (const q of todas) if (q.c) q.c = poner(q.c, q.condiciones, abren.get(q), (t) => q.c.avisos.push(`${t}. Se pide siempre`), conV.filter((x) => preguntas.indexOf(x) < preguntas.indexOf(q)).findLast((x) => x.v.clase !== "entero" && !x.condiciones.length));
  const propias = secciones.filter((s) => out.some((p) => p.variable.seccion === s.id)).map(({ condiciones, marca: _, ...s }) => poner(s, condiciones, [], (t) => omitidas.push({ nombre: s.nombre, motivo: t })));
  // Un cuadro por integrante: sus columnas son preguntas que se repiten tantas veces como dice la pregunta anterior con una cantidad
  const repeticiones = cuadros.flatMap((c) => {
    const cuantos = preguntas.slice(0, c.antes).findLast((q) => q.v?.clase === "entero" && /^¿?\s*cu[aá]nt[oa]s\s/i.test(q.texto)), x = leerCuestionario(c.cab.map((l, k) => [{ t: `${k + 1}. ${l[0].t}` }, ...l.slice(1)]).flat()), columnas = enLista(c.cab.map((l) => limpio(l[0].t)));
    const suyas = x.preguntas, nace = c.fecha && cuantos && x.control.find((y) => y.clase === "fecha" && DE_NACER(clave(y.pregunta))), fuera = x.control.filter((y) => y !== nace).map((y) => y.pregunta);
    if (nace) suyas.push({ avisos: [], variable: { id: idDesde("edad", suyas.map((p) => p.variable.id)), nombre: "Edad", pregunta: nace.pregunta, ayuda: nace.ayuda, clase: "entero", minimo: 0, maximo: 110, unidad: "años", nace: { op: "anos", hasta: c.fecha.v.id } } });
    if (!cuantos || !suyas.length) { omitidas.push({ nombre: `Cuadro con ${columnas}`, motivo: cuantos ? "Ninguna columna es un número ni tiene respuestas para elegir" : "Falta antes una pregunta que diga cuántas filas se llenan" }); return []; }
    const plurales = cuantos.v.unidad || "integrantes", varios = c.uno ? plural(c.uno) : /^(?:personas|miembros)$/.test(plurales) ? "integrantes" : plurales, uno = c.uno || varios.replace(/([rldnj])es$/, "$1").replace(/s$/, ""), id = idDesde(`cada ${uno}`, usados), cual = {}; usados.push(id);
    for (const t of fuera) omitidas.push({ nombre: t, motivo: `Por cada ${uno} solo se leen números y preguntas de opciones` });
    for (const p of suyas) for (const a of p.avisos) if (/condici[oó]n|salto/.test(a)) omitidas.push({ nombre: p.variable.pregunta, motivo: a });
    for (const p of suyas) { cual[p.variable.id] = idDesde(p.variable.id, usados); usados.push(cual[p.variable.id]); }
    return [{ id, uno, varios, veces: cuantos.v.id, preguntas: suyas.map(({ variable: { tramos: _, seccion: __, ...v } }) => ({ ...conSaltos(v, saltosDe(v).map((y) => ({ ...y, v: cual[y.v] })), v.abren === "alguna"), id: cual[v.id] })) }];
  });
  const deControl = secciones.map(({ condiciones, ...s }) => propias.find((x) => x.id === s.id) ?? (todas.some((q) => q.c && q.seccion?.id === s.id) ? poner(s, condiciones, [], (t) => omitidas.push({ nombre: s.nombre, motivo: t })) : s));
  const control = ubicar(todas.map((q) => (q.v ? { v: q.v } : { c: saltosDe(q.c).length ? q.c : (({ si: _, ...c }) => c)(q.c), seccion: q.seccion?.id ?? null })), deControl);
  const sola = secciones[0] && !preguntas.some((q) => q.seccion === secciones[0]) ? secciones[0].nombre : "", nombre = titulo || sola; // un título sin preguntas es el del cuestionario
  return { indicadores: [], avisos: {}, nombre: nombre === nombre.toUpperCase() ? nombre.charAt(0) + nombre.slice(1).toLowerCase() : nombre, idiomas: [], secciones: propias, reglas: [], repeticiones, preguntas: out, control, codigo, omitidas };
}
