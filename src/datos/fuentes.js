// Propone a qué variable corresponde cada columna de un archivo y arma la fuente. Primero por nombre, después por contenido.
import { celdaEscrita, columnasEscritas } from "../dominio/medicion/escritas.js";
import { lectorDePesos, PESO } from "../dominio/medicion/pesos.js";
import { diceSinDato, incluyeOtro, leer, leerCodigo } from "../dominio/medicion/ordenar.js";
import { esAuto, identificacion, primeraMedicion, nombreVariable, paraCargar, preguntasDe, preguntasDelIndicador } from "../dominio/medicion/estandar.js";
import { columnasDeControl, sinConsentimiento } from "../dominio/medicion/control.js";
import { columnasQueEspecifican, juntas } from "../dominio/medicion/especificar.js";
import { aporta, completos } from "../dominio/medicion/evaluar.js";
import { dentro, palabras } from "./hojas.js";
import { tramosDeLugar } from "./origen.js";
import { factorEntre, reunirPartes, unidadEn } from "../dominio/medicion/ajustes.js";
import { clave, enIdiomas, idDesde, limpio } from "../dominio/util.js";
import { columnasDeTablas, deTablas } from "./integrantes.js";

/** La hoja con más celdas útiles. Kobo pone los grupos repetibles en hojas aparte. */
export function hojaPrincipal(hojas) {
  const h = hojas.map((x) => ({ nombre: x.nombre, filas: x.filas.filter((f) => f.some((v) => limpio(v))) })).filter((x) => x.filas.length > 1).sort((a, b) => b.filas.length - a.filas.length)[0];
  if (!h) throw new Error(hojas.some((x) => x.filas.length) ? "El archivo tiene encabezados y ningún registro" : "El archivo está vacío");
  return h;
}

const NUMERO_DE_FILA = /^(n|nº|n°|no|nro|num|numero|item|fila|orden|#)\.?$/;

const raiz = (p) => p.slice(0, 5), DE_PREGUNTA = /^(cuant[oa]|cual|como|donde|cuando|quien|tiene|hay|que|este|esta|fue|son|estan)$/;
/** Un encabezado corto que resume una pregunta. Con una sola palabra, tiene que ser lo que se pregunta: "Personas" en "¿Cuántas personas viven en el hogar?", no "Hogar". */
function resumeA(w, pregunta) {
  const q = [...palabras(pregunta), ...(/\bcuantos anos\b.*\b(tiene|cumpl)/.test(clave(pregunta)) ? ["edad"] : [])].filter((x) => !DE_PREGUNTA.test(x)), r = new Set(q.map(raiz)), suyas = w.filter((x) => !DE_PREGUNTA.test(x));
  return suyas.length > 0 && suyas.every((x) => x.length > 3 && r.has(raiz(x))) && (suyas.length > 1 || raiz(suyas[0]) === raiz(q[0]) || suyas[0] === "edad");
}
/** Columnas con datos que no se usan. No cuentan las que Kobo añade, los números de fila ni los pesos. */
export function columnasSinUso(e, hoja, columnas) {
  const cab = hoja.filas[0].map(limpio), usadas = new Set([...Object.values(columnas), ...columnasDeControl(e, cab).keys(), ...columnasQueEspecifican(e, cab).values(), cab.indexOf(columnaDePesos(hoja) || null)].map(Number));
  return cab.filter((t, j) => t && !usadas.has(j) && !t.startsWith("_") && !NUMERO_DE_FILA.test(clave(t)) && !/^(start|end|today|username|deviceid|phonenumber|audit)$|^meta\/|\//.test(clave(t)) && hoja.filas.slice(1, 201).some((f) => limpio(f[j])));
}

/** @returns { [variable]: { columna: índice, por: "nombre" | "fuente" | "parecido" | "contenido" } } */
export function emparejar(e, hoja) {
  const cab = hoja.filas[0].map(limpio), k = cab.map((t) => clave(t).replace(/ \(columna [a-z]+\)$/, "")), filas = hoja.filas.slice(1, 201), out = {}, usadas = new Set([...columnasDeControl(e, cab).keys(), ...columnasQueEspecifican(e, cab).values()]), preguntas = paraCargar(e);
  const tomar = (v, columna, por) => { out[v.id] = { columna, por }; usadas.add(columna); };
  for (const v of preguntas) {
    const nombres = [v.id, v.enArchivo ?? "", ...enIdiomas(v, "pregunta"), v.nombre].map(clave).filter(Boolean);
    const i = k.findIndex((x, j) => !usadas.has(j) && x && (nombres.includes(x) || (x.includes("/") && nombres.some((n) => x.endsWith(`/${n}`)))));
    if (i >= 0) tomar(v, i, "nombre");
  }
  const sabidos = encabezadosConocidos(e), dichos = new Map(), encaja = (v, j, f) => { const suyos = dichos.get(v.id) ?? new Set(f.filas.map((x) => clave(x[v.id]))); dichos.set(v.id, suyos); return v.clase === "codigo" || filas.every((x) => !limpio(x[j])) || filas.some((x) => limpio(x[j]) && !diceSinDato(x[j]) && (!leer(v, limpio(x[j])).falta || suyos.has(clave(x[j])))); };
  for (const v of preguntas) { if (out[v.id]) continue; const l = k.flatMap((x, j) => (!usadas.has(j) && x && sabidos.get(x)?.v === v.id && encaja(v, j, sabidos.get(x).fuente) ? [j] : [])); if (l.length === 1) { tomar(v, l[0], "fuente"); out[v.id].de = sabidos.get(k[l[0]]).fuente.nombre; } } // ya se eligió así en otra fuente
  usadas.add(cab.indexOf(columnaDePesos(hoja) || null)); // los pesos son números, pero no responden ninguna pregunta
  const parte = (v, j) => { const d = filas.map((f) => limpio(f[j])).filter((x) => x && !diceSinDato(x)); return d.length ? d.filter((x) => { const l = leer(v, x); return !l.falta || l.propuesta || l.conFecha; }).length / d.length : 0; };
  const libre = (minimo, v, extra = () => true) => cab.map((_, j) => j).filter((j) => !usadas.has(j) && cab[j] && !cab[j].startsWith("_") && parte(v, j) >= minimo && extra(j));
  // Las opciones se reconocen mejor que los números, así que van antes. Con dos columnas posibles no se elige ninguna
  const ORDEN = ["opciones", "multiple", "codigo", "entero"], orden = [...preguntas].sort((a, b) => ORDEN.indexOf(a.clase) - ORDEN.indexOf(b.clase));
  // "Litros por día" y "Litros" se parecen a "Litros al día". Se propone si es la única que se parece y sus datos se pueden leer
  const suyas = preguntas.filter((v) => !out[v.id] && v.clase !== "codigo").map((v) => [v, palabras(v.nombre)]), hay = k.map((x) => palabras(x.split("/").at(-1)));
  const cerca = suyas.map(([v, w]) => [v, hay.map((_, j) => j).filter((j) => !usadas.has(j) && dentro(hay[j], w))]).filter(([, l]) => l.length === 1);
  for (const [v, [j]] of cerca) if (cerca.filter(([, [x]]) => x === j).length === 1 && (parte(v, j) >= 0.4 || palabras(v.nombre).every((x) => hay[j].includes(x)))) tomar(v, j, "parecido");
  // "Kilos cosechados" se parece a "¿Cuántos kilos cosechó este mes?": todas sus palabras están en la pregunta, aunque terminen distinto
  const libres = (j) => !usadas.has(j) && cab[j] && !cab[j].startsWith("_") && !NUMERO_DE_FILA.test(k[j]), preguntan = preguntas.filter((v) => !out[v.id] && v.clase !== "codigo" && limpio(v.pregunta)).map((v) => [v, hay.map((_, j) => j).filter((j) => libres(j) && resumeA(hay[j], v.pregunta))]).filter(([, l]) => l.length === 1);
  for (const [v, [j]] of preguntan) if (preguntan.filter(([, [x]]) => x === j).length === 1 && parte(v, j) >= 0.4) tomar(v, j, "parecido");
  const columna = (j) => filas.map((f) => limpio(f[j])).filter(Boolean);
  // Un código confundido con el número de fila mezclaría casos distintos: hace falta un indicio en el encabezado o en el prefijo
  const deCodigo = (v) => {
    const uno = clave(e.uno), pre = clave(v.prefijo);
    const c = libre(0.8, v, (j) => new Set(columna(j)).size > columna(j).length * 0.9).map((j) => ({ j, n: (/(^|[^a-z])(id|cod|codigo|clave)([^a-z]|$)/.test(k[j]) ? 1 : 0) + (uno && k[j].includes(uno) ? 1 : 0) + (pre && columna(j).some((x) => clave(x).startsWith(pre)) ? 2 : 0) })).sort((a, b) => b.n - a.n);
    if (c[0]?.n) return c[0].n !== c[1]?.n ? c[0].j : null;
    // "Cód. hogar" con códigos de otra forma, como 1001: se propone por el nombre y cada código va a Revisión
    const dichas = uno ? cab.map((_, j) => j).filter((j) => !usadas.has(j) && /(^|[^a-z])(id|cod|codigo|clave)([^a-z]|$)/.test(k[j]) && k[j].includes(uno)) : [];
    return dichas.length === 1 ? dichas[0] : null;
  };
  for (const v of orden) {
    if (out[v.id]) continue;
    if (v.clase === "codigo") { const j = deCodigo(v); if (j !== null) tomar(v, j, parte(v, j) >= 0.8 ? "contenido" : "parecido"); continue; }
    const c = libre(v.opciones ? 0.4 : 0.8, v, (j) => v.clase !== "entero" || !NUMERO_DE_FILA.test(k[j]));
    if (c.length === 1) tomar(v, c[0], "contenido");
  }
  // Cada envío de Kobo trae su propio código, y no cambia al volver a descargarlos
  const id = preguntas.find(esAuto), envio = id && !out[id.id] ? ["_uuid", "_id"].map((n) => k.findIndex((x) => x === n || x.endsWith(`/${n}`))).find((j) => j >= 0) : undefined;
  if (envio !== undefined) tomar(id, envio, "nombre");
  return out;
}

/** "cierre_escuelas-v2.xlsx" → "Cierre escuelas v2". */
export const nombreDeArchivo = (a) => { const t = limpio(a.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ")); return t.charAt(0).toUpperCase() + t.slice(1); };

const DICE = { base: /\b(linea (de )?base|basal|baseline|lb)\b/, seguimiento: /\b(seguimiento|intermedi[ao]|midline)\b/, cierre: /\b(cierre|linea (de )?salida|endline|lf)\b/ };
const ORDINALES = ["segundo|2do", "tercer|3er", "cuarto|4to"];
/** El estudio abarca todas sus mediciones, así que su nombre no lleva la del primer archivo. */
export const nombreDeEstudio = (a) => { const t = limpio(nombreDeArchivo(a).replace(/(^|\s)(l[ií]nea\s?(de\s)?base|cierre|seguimiento(\s\d)?)(?=\s|$)/giu, " ")); return t.length > 2 ? t.charAt(0).toUpperCase() + t.slice(1) : nombreDeArchivo(a); };
/** La medición que nombran el archivo o su título. "" si ninguna o más de una. "Base" sola no cuenta: también se llama así a cualquier hoja de datos. */
export function medicionDelTexto(...textos) {
  const t = clave(textos.join(" | ").replace(/[_\-.]+/g, " ")), l = Object.keys(DICE).filter((m) => DICE[m].test(t));
  if (l.length !== 1) return "";
  const orden = l[0] === "seguimiento" ? ORDINALES.findIndex((x, i) => new RegExp(`\\bseguimiento (n[°ro]* ?)?${i + 2}\\b|\\b(${x}) seguimiento\\b`).test(t)) + 2 : 1;
  return orden > 1 ? `seguimiento${orden}` : l[0];
}
/** Cuántos casos del archivo ya están en una medición con las mismas preguntas: { n, total }. Suele indicar que el archivo es de otra medición. */
export function yaCargados(e, hoja, columnas, medicion) {
  const id = identificacion(e), j = columnas[id?.id], piden = new Set(e.indicadores.flatMap((i) => preguntasDelIndicador(e, i).map((v) => v.id)));
  if (!id || j === undefined || j === null || j === "") return { n: 0, total: 0 };
  const hay = new Set(e.fuentes.filter((f) => f.medicion === medicion && Object.keys(columnas).some((v) => piden.has(v) && f.columnas?.[v] !== undefined)).flatMap((f) => f.filas.map((x) => leerCodigo(id, x[id.id])).filter(Boolean)));
  const l = [...new Set(hoja.filas.slice(1).map((f) => leerCodigo(id, f[j])).filter(Boolean))]; return { n: l.filter((x) => hay.has(x)).length, total: l.length };
}

/** Un archivo por región suele decir la región en su nombre o en su título, y no en una columna. Se propone si nombra una sola opción de una variable de cruce. */
export function proponerFijos(e, textos, columnas) {
  const usadas = new Set(e.indicadores.flatMap((i) => preguntasDelIndicador(e, i).map((v) => v.id))), t = ` ${textos.map((x) => clave(limpio(x).replace(/[^\p{L}\p{N}]+/gu, " "))).join(" | ")} `;
  return Object.fromEntries(paraCargar(e).filter((v) => v.clase === "opciones" && !usadas.has(v.id) && columnas[v.id] === undefined).map((v) => [v.id, v.opciones.filter((o) => limpio(o.rotulo).length > 3 && t.includes(` ${clave(o.rotulo)} `))]).filter(([, l]) => l.length === 1).map(([id, [o]]) => [id, o.valor]));
}

const DE_PESOS = /\b(fact(or|ores)?( de)? (expansion|ponderacion|muestral)|fexp|facpob|factor ?07|ponderador(es)?|ponderacion|pesos? (muestral(es)?|de (muestreo|la muestra|expansion|diseno))|sampling weights?|sample weights?|survey weights?|pweights?|wgt|hhweight)\b|^factor$/;
/** Encabezado de una columna con pesos de muestreo, o "". Si todos pesan igual no cambian ningún porcentaje, así que no cuenta. */
export function columnaDePesos(hoja) {
  const j = (hoja.filas[0] ?? []).findIndex((h, k) => { if (!DE_PESOS.test(clave(limpio(h).replace(/[_.\-]+/g, " ")))) return false; const l = hoja.filas.slice(1).map((f) => limpio(f[k])).filter(Boolean); return new Set(l).size > 1 && l.filter((x) => /^\d+([.,]\d+)*$/.test(x)).length >= l.length * 0.8; });
  return j < 0 ? "" : limpio(hoja.filas[0][j]);
}

/** La columna de pesos que se usará: la elegida, ninguna si se eligió "", o la que se reconoce si nadie eligió o la elegida no está en esta hoja. */
export const pesosElegidos = (hoja, elegida) => (elegida === "" || (elegida && hoja.filas[0]?.some((h) => limpio(h) === elegida)) ? elegida : columnaDePesos(hoja));

/** Quien no aceptó participar no entra. Guarda solo las columnas emparejadas y las respuestas abiertas que el estudio pide guardar. El resto del archivo, con otros datos personales, no entra al estudio. */
export function armarFuente(e, { hoja, columnas, nombre, archivo, medicion, pregunta, sinOpciones = {}, cargada, corte, fijos = {}, tablas = [], ajustes = {}, pesos: elegida }) {
  const fijas = Object.entries(fijos).filter(([v, x]) => x !== undefined && columnas[v] === undefined);
  const pares = Object.entries(columnas).filter(([, c]) => c !== null && c !== undefined && c !== ""), sin = sinConsentimiento(e, hoja.filas), pesos = pesosElegidos(hoja, elegida), extra = columnasDeTablas(e, tablas, columnas), otras = columnasQueEspecifican(e, hoja.filas[0], columnas), de = new Map(e.variables.map((v) => [v.id, v]));
  const jp = pesos ? hoja.filas[0].findIndex((h) => limpio(h) === pesos) : -1, pesar = jp < 0 ? null : lectorDePesos(hoja.filas.slice(1).map((f) => f[jp])), peso = (k) => (pesar ? { [PESO]: pesar(hoja.filas[k + 1][jp]) ?? limpio(hoja.filas[k + 1][jp]) } : {});
  const escritas = [...columnasEscritas(e, hoja.filas[0], new Set(pares.map(([, c]) => Number(c))))], escrito = (k) => Object.fromEntries(escritas.map(([c, j]) => [celdaEscrita(c), limpio(hoja.filas[k + 1][j])]).filter(([, t]) => t));
  const suyos = Object.fromEntries(pares.filter(([v]) => ajustes[v]).map(([v]) => { const { propuesto: _, ...a } = ajustes[v]; return [v, a]; })), lugares = Object.fromEntries(Object.entries(suyos).map(([v, a]) => [v, (a.con ?? []).map((t) => hoja.filas[0].findIndex((h) => limpio(h) === t))]));
  // Lo que especifica "Otro" va junto a su respuesta
  const celda = (v, c, f) => { if (suyos[v]?.con) return reunirPartes(suyos[v].op, [f[c], ...lugares[v].map((j) => f[j])]); const x = typeof f[c] === "number" ? f[c] : limpio(f[c]), texto = otras.has(v) ? limpio(f[otras.get(v)]) : ""; return texto && incluyeOtro(de.get(v), limpio(x)) ? juntas(x, texto) : x; };
  const quedan = hoja.filas.slice(1).map((f, k) => [{ ...Object.fromEntries(pares.map(([v, c]) => [v, celda(v, c, f)])), ...deTablas(tablas, extra, k) }, k]).filter(([f, k]) => !sin.has(k) && (Object.values(f).some((x) => x !== "") || Object.keys(escrito(k)).length)), lugar = tramosDeLugar(quedan.map(([, k]) => hoja.filas[k + 1]));
  const suyo = idDesde(nombre, e.fuentes.map((f) => f.id)), id = identificacion(e), numera = esAuto(id) && !pares.some(([v]) => v === id.id);
  return {
    id: suyo, nombre: limpio(nombre), archivo, cargada, medicion, ...(corte && { corte }), ...(fijas.length && { fijos: Object.fromEntries(fijas) }), ...(sin.size && { sinConsentimiento: sin.size }), ...(pesos && { pesos }), ...(escritas.length && { escritas: Object.fromEntries(escritas.map(([c, j]) => [c, limpio(hoja.filas[0][j])])) }), preguntas: Object.fromEntries([...pares, ...fijas, ...Object.entries(extra)].map(([v]) => [v, pregunta])), sinOpciones, ...(Object.keys(suyos).length && { ajustes: suyos }),
    columnas: { ...Object.fromEntries(pares.map(([v, c]) => [v, limpio(hoja.filas[0][c])])), ...extra },
    ...(lugar && { lugar }),
    filas: quedan.map(([f, k], n) => ({ ...(numera && { [id.id]: codigoAuto(suyo, n + 1) }), ...f, ...escrito(k), ...peso(k) })),
  };
}

/** Cada columna de una fuente ya cargada con la pregunta a la que corresponde. Un encabezado que dos fuentes usan para preguntas distintas no enseña nada. Map(encabezado → { v, fuente }) */
export function encabezadosConocidos(e) {
  const m = new Map(); for (const f of e.fuentes) if (!f.transcripcion) for (const [v, t] of Object.entries(f.columnas)) { const k = clave(t); if (k) m.set(k, m.has(k) && m.get(k)?.v !== v ? null : { v, fuente: f }); }
  return m;
}
/** Los ajustes que pide una hoja: los de la fuente que ya trajo esa columna, o la unidad que dice su encabezado si no es la de la pregunta. */
export function proponerAjustes(e, hoja, columnas, de = {}) {
  const cab = hoja.filas[0].map(limpio), out = {};
  for (const v of paraCargar(e)) {
    const j = columnas[v.id], t = cab[j]; if (!t) continue;
    const antes = [de[v.id], ...e.fuentes.filter((f) => clave(f.columnas[v.id]) === clave(t)).map((f) => f.ajustes?.[v.id])].find((a) => a && (a.con ?? []).every((x) => cab.includes(x))); if (antes) { out[v.id] = { ...antes, propuesto: true }; continue; }
    if (e.fuentes.some((f) => clave(f.columnas[v.id]) === clave(t))) continue; // alguien ya la cargó como está
    if (v.clase === "entero" && !v.fecha) { const u = unidadEn(t)?.unidad, suya = (limpio(v.unidad) && unidadEn(`x (${v.unidad})`) || unidadEn(v.nombre) || unidadEn(v.pregunta))?.unidad; if (u && suya && u !== suya) out[v.id] = { op: "factor", por: factorEntre(u, suya), de: u, a: suya, propuesto: true }; }
    // Con una fila por mes, el mismo código se repite cada mes: el registro es el código en ese mes
    if (v.clase === "codigo" && hoja.porMes && !v.cifras && !limpio(v.prefijo)) { const l = hoja.filas.slice(1).map((f) => clave(f[j])).filter(Boolean); if (new Set(l).size < l.length) out[v.id] = { op: "junta", con: [cab.at(-1)], propuesto: true }; }
  }
  return out;
}

/** Un código propio por registro, que no se confunde con el de otra fuente. */
export const codigoAuto = (fuente, n) => `${fuente.toUpperCase().replace(/_/g, "-")}-${n}`;

/** Motivo que impide cargar, o "". */
export function faltaParaCargar(e, columnas, nombre, medicion = primeraMedicion(e), fijos = {}) {
  const id = identificacion(e), listos = completos(e), hay = (v) => fijos[v.id] !== undefined || columnas[v.id] !== undefined && columnas[v.id] !== null && columnas[v.id] !== "";
  if (!limpio(nombre)) return "Falta el nombre de la fuente";
  if (!medicion) return "Falta elegir la medición";
  if (e.fuentes.some((f) => clave(f.nombre) === clave(nombre))) return "Ya hay una fuente con ese nombre";
  if (!hay(id) && !esAuto(id)) return "Falta la columna del código";
  const puestas = Object.fromEntries(e.variables.filter(hay).map((v) => [v.id, true])), sirve = (i) => aporta(e, { columnas: puestas }, i);
  if (!listos.length) { if (!e.variables.some((v) => v.clase !== "codigo" && hay(v))) return "Falta la columna de alguna pregunta"; } // sin indicadores, basta con que traiga una pregunta
  else if (!listos.some(sirve)) return listos.length === 1 ? `Falta la columna de ${preguntasDelIndicador(e, listos[0]).filter((v) => !hay(v)).map((v) => `"${nombreVariable(v)}"`).join(", ")}` : "Ningún indicador tiene todas sus columnas";
  const c = Object.values(columnas).filter((x) => x !== undefined && x !== null && x !== "");
  return new Set(c).size !== c.length ? "Dos variables usan la misma columna" : "";
}

/** Lista de casos previstos pegada desde una hoja: código y, si hay, grupo. */
export function leerPadron(texto, leerCodigo) {
  const filas = [], malos = [], vistos = new Set();
  for (const linea of texto.split(/\r?\n/)) {
    if (!limpio(linea)) continue;
    const [c, ...g] = linea.split(/\t|;|,/).map(limpio), codigo = leerCodigo(c);
    if (!codigo) { if (filas.length || malos.length || /\d/.test(c)) malos.push(c); continue; } // la primera línea puede ser un encabezado
    if (vistos.has(codigo)) continue;
    vistos.add(codigo);
    filas.push({ codigo, grupo: g.find(Boolean) ?? "" });
  }
  return { filas, malos };
}
