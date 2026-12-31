// Lee un XLSForm que ya existe y propone sus preguntas como variables del estándar.
//
// 1. Entran las preguntas que se pueden calcular: una opción, varias opciones, números y cálculos entre dos números. También los indicadores que el formulario ya calcula con 1 y 0.
// 2. Lo demás se informa con su motivo. Nada se descarta en silencio.
// 3. De una condición o un límite se toma lo que Compás puede representar. Si no se entiende, la pregunta entra sin él y se avisa.
import { leerIdioma, traducir } from "../dominio/medicion/idiomas.js";
import { RESERVADOS, conSaltos, enLista, origenesDe, saltosDe } from "../dominio/medicion/estandar.js";
import { AVISOS, avisoDe, formatoDe } from "../dominio/medicion/avisos.js";
import { sinLista } from "../dominio/medicion/listas.js";
import { clave, idDesde, limpio } from "../dominio/util.js";
import { V, leerCondicion, leerCondiciones, leerConteo, leerIndicador, partir, pelar } from "./expresiones.js";

export { leerCondicion, leerCondiciones };

const tabla = (hoja) => {
  const [cab = [], ...filas] = hoja?.filas ?? [], nombres = cab.map((c) => limpio(c).toLowerCase());
  return filas.map((f) => Object.fromEntries(nombres.map((n, i) => [n, limpio(f[i])]))).filter((f) => Object.values(f).some(Boolean));
};
/** Texto en el idioma principal. Un archivo con varios idiomas repite la columna: "label::Español (es)". */
const enPrincipal = (f, columna, idioma) => f[columna] || (idioma && f[`${columna}::${idioma}`]) || Object.entries(f).find(([k, v]) => v && k.startsWith(`${columna}::`))?.[1] || Object.entries(f).find(([k, v]) => v && k.startsWith(`${columna}:`))?.[1] || "";

// ---------- Límites y restricciones ----------
/** Mínimo y máximo de una restricción como ". >= 1 and . <= 20". */
function leerLimites(t, decimales) {
  const out = {};
  for (const m of t.matchAll(/(?<![\w.}])\.\s*(>=|<=|>|<)\s*(\d+(?:\.\d+)?)(?![\d.])/g)) { const n = Number(m[2]), paso = decimales ? 0 : 1; if (m[1][0] === ">") out.minimo ??= m[1] === ">" ? n + paso : n; else out.maximo ??= m[1] === "<" ? n - paso : n; }
  return out;
}
const LIMITE = /^\.\s*(>=|<=|>|<)\s*\d+(?:\.\d+)?$/, SOLA = /^not\s*\(\s*selected\s*\(\s*\.\s*,.*and\s*count-selected\s*\(\s*\.\s*\)\s*>\s*1\s*\)$/i, OTRA = new RegExp(`^(?:\\.\\s*(>=|<=|>|<|=)\\s*${V}|${V}\\s*(>=|<=|>|<|=)\\s*\\.)$`), VACIO = new RegExp(`^${V}\\s*=\\s*(?:''|"")$`);
const LIBRE = new RegExp(`^(?:\\.|${V})\\s*=\\s*\\d+$`);
/** "(límites) or . = 99": el número que se escribe si no se sabe, si queda fuera de los límites. */
function leerNoSabe(t) {
  for (const p of partir(pelar(t), "and")) { const o = partir(p, "or"), m = o.map((x) => /^\.\s*=\s*(\d+)$/.exec(x)).filter(Boolean); if (o.length === 2 && m.length === 1 && o.some((x) => partir(x, "and").every((y) => LIMITE.test(y)))) return Number(m[0][1]); }
  const o = partir(pelar(t), "or"), m = o.length === 2 && /^\.\s*=\s*(\d+)$/.exec(o[1]); return m && partir(o[0], "and").every((y) => LIMITE.test(y)) ? Number(m[1]) : null; // sin paréntesis
}
/** Lo que una restricción pide además de los límites: comparaciones con otra pregunta numérica, y lo que no se entiende. */
function leerRestriccion(t, v, de) {
  const reglas = [], resto = [];
  for (const p of partir(pelar(t), "and")) {
    if (LIMITE.test(p) || SOLA.test(p)) continue;
    const o = partir(p, "or").filter((x) => !VACIO.test(x) && !(LIBRE.test(x) && v.clase === "entero")), m = o.length === 1 && OTRA.exec(o[0]), x = m && de(m[2] ?? m[3]);
    if (x?.clase === "entero" && v.clase === "entero") reglas.push(m[2] ? { a: v.id, op: m[1], b: x.id } : { a: x.id, op: m[4], b: v.id }); else if (!(o.length === 1 && leerNoSabe(p) !== null)) resto.push(p);
  }
  return { reglas, resto };
}
const OPERA = { div: "div", "*": "por", "+": "mas", "-": "menos" }, CUENTA = new RegExp(`^${V}\\s*(div|\\*|\\+|-)\\s*${V}$`), SI_HAY = /^if\s*\((.*),\s*(?:''|"")\s*\)$/is;
function leerCalculo(t) {
  const si = SI_HAY.exec(t.trim()), dentro = si && (() => { let n = 0; for (let i = 0; i < si[1].length; i++) { n += si[1][i] === "(" ? 1 : si[1][i] === ")" ? -1 : 0; if (!n && si[1][i] === ",") return si[1].slice(i + 1); } return ""; })();
  const m = CUENTA.exec(pelar(dentro || t));
  return m && { a: m[1], op: OPERA[m[2]], b: m[3] };
}

/** Un resumen de lo que se repite: "sum(${x})", solo o dentro de un "if" que espera a que se responda cuántas veces. El nombre de x, o null. */
const leerSuma = (t) => { const s = pelar(t.trim()), dentro = SI_HAY.exec(s)?.[1].replace(/^.*?,\s*(?=sum\s*\()/is, "") ?? s; return new RegExp(`^sum\\s*\\(\\s*${V}\\s*\\)$`, "i").exec(dentro.trim())?.[1] ?? null; };
const UNO_O_CERO = /^if\s*\((.*),\s*1\s*,\s*0\s*\)$/is;

// ---------- Formulario ----------
const MOTIVO = { text: "Texto abierto", note: "Nota", date: "Fecha", datetime: "Fecha y hora", time: "Hora", geopoint: "Ubicación", geotrace: "Ubicación", geoshape: "Ubicación", image: "Foto", audio: "Audio", video: "Video", file: "Archivo", barcode: "Código de barras", rank: "Orden de preferencia", select_one_from_file: "Opciones en un archivo aparte", select_multiple_from_file: "Opciones en un archivo aparte", acknowledge: "Confirmación" };
const DEL_EQUIPO = new Set(["start", "end", "today", "deviceid", "subscriberid", "simserial", "phonenumber", "username", "email", "audit", "start-geopoint", "background-audio", "hidden", "xml-external", "csv-external"]);
/** El nombre del archivo, si sirve como nombre de variable. */
const nombrar = (n, usados) => { const k = n.toLowerCase(), x = /^[a-z_][a-z0-9_]*$/.test(k) ? k : idDesde(/^\d/.test(n) ? `p_${n}` : n, usados); return RESERVADOS.test(x) ? `p_${x}` : usados.includes(x) ? idDesde(x, usados) : x; };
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
  const columnas = [...new Set([encuesta, de("choices")].flatMap((h) => (h?.filas[0] ?? []).map(limpio).filter((c) => /^label::?/i.test(c)).map((c) => c.replace(/^label::?/i, ""))))], enEspanol = columnas.find((c) => /\(es\)|^espa|^spanish/i.test(c));
  const idioma = (enEspanol ?? ajustes.default_language ?? "").toLowerCase(), idiomas = columnas.filter((c) => c.toLowerCase() !== idioma).map((c) => ({ ...leerIdioma(c), columna: c.toLowerCase() })).filter((l) => l.codigo && l.codigo !== "es");
  const conIdiomas = (x, f, campos) => Object.entries(campos).reduce((y, [campo, col]) => idiomas.reduce((z, l) => traducir(z, l.codigo, campo, f[`${col}::${l.columna}`] || f[`${col}:${l.columna}`], x[campo]), y), x);
  for (const c of tabla(de("choices"))) { const l = c.list_name || c["list name"], valor = c.name || c.value; if (l && valor) (listas[l] ??= []).push(conIdiomas({ original: valor, fila: c, ...(/^(yes|si|sí|true|1)$/i.test(c.sin_dato ?? "") && { sinDato: true }), rotulo: enPrincipal(c, "label", idioma) || valor }, c, { rotulo: "label" })); }
  const reglas = [], secciones = [], repeticiones = [], sumables = new Map(), leidas = [], omitidas = [], usados = [], pila = [], porNombre = new Map();
  let codigo = null, avisosLeidos = {};
  const calculos = new Map(); // los que no son una variable: pueden ser un indicador
  /** El aviso de una respuesta fuera de sus límites, si es el que escribe Compás: su traducción vale para todas las preguntas. */
  const leerAviso = (f, k, datos, col = "constraint_message") => {
    if (enPrincipal(f, col, idioma) !== avisoDe({}, k, datos())) return;
    for (const l of idiomas) { const t = f[`${col}::${l.columna}`] || f[`${col}:${l.columna}`]; if (!t || avisosLeidos[k]?.idiomas?.[l.codigo]) continue;
      const puesto = Object.entries(datos(l.codigo)).reduce((y, [n, x]) => y.replace(typeof x === "number" ? new RegExp(`(?<!\\d)${x}(?!\\d)`) : x, `[${n}]`), t); avisosLeidos = { ...avisosLeidos, [k]: traducir(avisosLeidos[k] ?? {}, l.codigo, "texto", puesto, AVISOS[k]) }; }
  };
  const avisoDeLimites = (f, v) => leerAviso(f, v.decimales ? "decimal" : "entero", () => ({ mínimo: v.minimo, máximo: v.maximo }));
  /** "Si no se sabe, escribe 99." lo añade Compás al texto de ayuda. Su traducción se aprende de una pregunta sin otra ayuda y se quita de las demás. */
  const sinNota = (lista) => {
    const nota = (v, l) => avisoDe(l ? { avisos: { nosabe: { texto: avisosLeidos.nosabe?.idiomas?.[l]?.texto?.texto } } } : {}, "nosabe", { código: v.noSabe }), con = lista.filter((v) => v.ayuda.endsWith(nota(v)));
    for (const v of con.filter((x) => x.ayuda === nota(x))) for (const [l, x] of Object.entries(v.idiomas ?? {})) if (x.ayuda && !avisosLeidos.nosabe?.idiomas?.[l]) avisosLeidos = { ...avisosLeidos, nosabe: traducir(avisosLeidos.nosabe ?? {}, l, "texto", x.ayuda.texto.replace(String(v.noSabe), "[código]"), AVISOS.nosabe) };
    for (const v of con) { const antes = v.idiomas ?? {}; v.ayuda = v.ayuda.slice(0, -nota(v).length).trim(); for (const [l, x] of Object.entries(antes)) if (x.ayuda) { const t = x.ayuda.texto, n = nota(v, l), y = traducir(v, l, "ayuda", v.ayuda ? (t.endsWith(n) ? t.slice(0, -n.length).trim() : t) : "", v.ayuda); if (y.idiomas) v.idiomas = y.idiomas; else delete v.idiomas; } }
  };
  const control = [], DE_CONTROL = { text: "texto", date: "fecha", geopoint: "ubicacion", image: "foto", note: "nota" }; // no se calculan, y siguen en el formulario
  const omitir = (f, motivo) => omitidas.push({ nombre: enPrincipal(f, "label", idioma) || f.name || f.type, motivo });
  const condicion = (t, avisos, que) => { if (!t) return []; const c = leerCondiciones(t, (n) => porNombre.get(n)); if (!c) avisos.push(`No se pudo leer la condición ${que}: ${t}`); return c ?? []; };
  const marcas = new Set(tabla(encuesta).flatMap((f) => [...(f.calculation ?? "").matchAll(new RegExp(`sum\\(\\s*${V}\\s*\\)\\s*=\\s*0`, "g"))].map((m) => m[1])));
  /** Pregunta de adentro, o el cálculo que marca con 1 a quien cumple. true si se pudo leer. */
  const leerRepetida = (f, clase, lista, r) => {
    const deAdentro = (n) => { const p = sumables.get(n)?.p; return p && r.preguntas.includes(p) ? p : undefined; };
    if (clase === "calculate" && marcas.has(f.name)) return true; // la marca de quien no sabe, que Compás vuelve a escribir
    if (clase === "calculate") { const c = UNO_O_CERO.exec((f.calculation ?? "").trim()), si = c && leerCondiciones(c[1], deAdentro); if (!si) return false; sumables.set(f.name, { r, si: si.map((x, k) => ({ id: `l${sumables.size}_${k}`, ...x })) }); return true; }
    if (f.relevant || !["select_one", "integer", "decimal"].includes(clase)) return false;
    const id = nombrar(f.name, usados), comun = conIdiomas({ id, nombre: "", pregunta: enPrincipal(f, "label", idioma), ayuda: enPrincipal(f, "hint", idioma) }, f, { pregunta: "label", ayuda: "hint" });
    if (clase === "select_one" && !(listas[lista]?.length > 1)) return false;
    const p = clase === "select_one" ? { ...comun, clase: "opciones", opciones: listas[lista].map((o) => ({ ...o, valor: /\s/.test(o.original) ? idDesde(o.original, []) : o.original })) } : { ...comun, clase: "entero", ...(clase === "decimal" && { decimales: true }), ...POR_DEFECTO, ...leerLimites(f.constraint ?? "", clase === "decimal"), unidad: "" };
    if (p.clase === "entero") { const n = leerNoSabe(f.constraint ?? ""); if (n !== null && (n < p.minimo || n > p.maximo)) p.noSabe = n; avisoDeLimites(f, p); }
    usados.push(id); r.preguntas.push(p); sumables.set(f.name, { r, p, ...(p.clase === "entero" && { de: id, maximo: p.maximo, decimales: p.decimales }) }); return true;
  };
  for (const f of tabla(encuesta)) {
    const tipo = f.type.toLowerCase().replace(/\s+/g, " "), [clase, lista] = [tipo.split(" ")[0], f.type.split(/\s+/)[1]];
    if (/^begin[ _](group|repeat)/.test(tipo)) {
      const avisos = [], repite = /repeat/.test(tipo), arriba = pila.at(-1), nombre = enPrincipal(f, "label", idioma) || f.name;
      // Lo que se repite entra si un número del formulario dice cuántas veces y no está dentro de otra repetición
      const veces = repite && !arriba?.repite && porNombre.get(new RegExp(`^${V}$`).exec((f.repeat_count ?? "").trim())?.[1]);
      if (repite && veces?.clase === "entero" && !veces.decimales) { const uno = nombre.toLowerCase(), r = { ...conIdiomas({ id: nombrar(f.name || nombre, usados), uno }, f, { uno: "label" }), varios: "", veces: veces.id, preguntas: [] }; usados.push(r.id); repeticiones.push(r); pila.push({ repite: true, nombre, r }); continue; }
      if (repite || arriba?.repite) { pila.push({ repite: true, nombre }); continue; }
      const propias = condicion(f.relevant, avisos, "de su sección"); // una sección dentro de otra se abre con las condiciones de las dos
      const seccion = conSaltos(conIdiomas({ id: idDesde(f.name || nombre, secciones.map((s) => s.id)), nombre, ...(/\bfield-list\b/.test(f.appearance ?? "") && { pantalla: true }) }, f, { nombre: "label" }), [...saltosDe(arriba?.seccion), ...propias]);
      secciones.push(seccion); pila.push({ seccion, avisos }); continue;
    }
    if (/^end[ _](group|repeat)/.test(tipo)) { pila.pop(); continue; }
    if (!f.name || DEL_EQUIPO.has(clase)) continue;
    const grupo = pila.at(-1);
    if (grupo?.r && leerRepetida(f, clase, lista, grupo.r)) continue;
    if (grupo?.repite) { omitir(f, grupo.r ? `En "${grupo.nombre}" solo se leen preguntas de una opción y números, sin condición` : `Está en un grupo que se repite, "${grupo.nombre}"`); continue; }
    const id = nombrar(f.name, usados), pregunta = enPrincipal(f, "label", idioma), ayuda = enPrincipal(f, "hint", idioma), avisos = [...(grupo?.avisos ?? [])], comun = conIdiomas({ id, nombre: "", pregunta, ayuda, ...(grupo?.seccion && { seccion: grupo.seccion.id }) }, f, { pregunta: "label", ayuda: "hint" });
    let v = null;
    if (clase === "select_one" || clase === "select_multiple") {
      const l = listas[lista];
      if (!(l?.length > 1)) { omitir(f, l ? "Su lista tiene una sola opción" : `Falta su lista de opciones, "${lista ?? ""}"`); continue; }
      const nombres = [], solas = new Set([...(f.constraint ?? "").matchAll(/not\s*\(\s*selected\s*\(\s*\.\s*,\s*['"]([^'"]+)['"]\s*\)\s*and\s*count-selected\s*\(\s*\.\s*\)\s*>\s*1\s*\)/gi)].map((m) => m[1]));
      const opciones = l.map((o) => { const valor = /\s/.test(o.original) ? idDesde(o.original, nombres) : o.original; nombres.push(valor); return { ...o, valor, ...(solas.has(o.original) && { sola: true }) }; });
      if (new Set(opciones.map((o) => clave(o.rotulo))).size !== opciones.length) { omitir(f, "Su lista repite el texto de una opción"); continue; }
      // "columna = \${otra}": la lista depende de otra respuesta. "columna = ''" deja las que aparecen siempre
      const filtro = f.choice_filter && partir(pelar(f.choice_filter), "or").filter((x) => !/^\w+\s*=\s*(''|"")$/.test(x)), m = filtro?.length === 1 && new RegExp(`^(\\w+)\\s*=\\s*${V}$`).exec(filtro[0]), otra = m && porNombre.get(m[2]);
      const segun = otra?.clase === "opciones" && opciones.some((o) => o.fila[m[1].toLowerCase()]) && opciones.every((o) => !o.fila[m[1].toLowerCase()] || otra.opciones.some((x) => x.original === o.fila[m[1].toLowerCase()])) ? otra.id : null;
      if (segun) for (const o of opciones) { const y = otra.opciones.find((x) => x.original === o.fila[m[1].toLowerCase()]); if (y) o.de = y.valor; }
      if (f.choice_filter && !segun) avisos.push("Su lista depende de otra respuesta de una forma que no se puede leer. Aquí se muestran todas las opciones");
      if (/\sor_other$/.test(tipo)) opciones.push({ valor: "other", original: "other", rotulo: "Otro", especifica: true, campo: `${f.name}_other` });
      v = { ...comun, clase: clase === "select_one" ? "opciones" : "multiple", ...(segun && { segun }), opciones };
    } else if (clase === "integer" || clase === "decimal" || clase === "range") {
      const decimales = clase === "decimal" || (clase === "range" && /step=\d*\.\d/.test(f.parameters ?? "")), r = clase === "range" ? { minimo: Number(/start=(\d+)/.exec(f.parameters)?.[1] ?? 0), maximo: Number(/end=(\d+)/.exec(f.parameters)?.[1] ?? 10) } : leerLimites(f.constraint ?? "", decimales), x = { ...POR_DEFECTO, ...r };
      if (r.minimo === undefined || r.maximo === undefined) avisos.push(`No tenía ${r.minimo === undefined && r.maximo === undefined ? "límites" : r.minimo === undefined ? "mínimo" : "máximo"}. Se propone de ${x.minimo} a ${x.maximo}`);
      v = { ...comun, clase: "entero", ...(decimales && { decimales }), ...x, unidad: "", tramos: [x.minimo] };
    } else if (clase === "calculate") {
      const s = sumables.get(leerSuma(f.calculation ?? ""));
      if (s) { const tope = porNombre.get(s.r.veces)?.maximo ?? leidas.find((x) => x.variable.id === s.r.veces)?.variable.maximo ?? 100, { idiomas: _, ...sin } = comun; v = { ...sin, nombre: pregunta || f.name, pregunta: "", ayuda: "", clase: "entero", minimo: 0, maximo: s.de ? s.maximo * tope : tope, unidad: "", tramos: [0], ...(s.decimales && { decimales: true }), resume: { grupo: s.r.id, ...(s.de ? { que: "suma", de: s.de } : { que: "cumplen", si: s.si }) } };
        usados.push(id); porNombre.set(f.name, v); leidas.push({ variable: v, avisos }); continue; }
      const c = leerCalculo(f.calculation ?? ""), a = c && porNombre.get(c.a), b = c && porNombre.get(c.b);
      const { idiomas: _, ...sin } = comun, conteo = leerConteo(f.calculation ?? "", (n) => porNombre.get(n));
      if (conteo) { v = { ...sin, nombre: pregunta || f.name, pregunta: "", clase: "calculada", op: "cuenta", cuentan: conteo.cuentan, unidad: "" }; usados.push(id); porNombre.set(f.name, v); leidas.push({ variable: v, avisos: [...avisos, ...conteo.avisos] }); continue; }
      if (a?.clase !== "entero" || b?.clase !== "entero") { calculos.set(f.name, f); continue; }
      v = { ...sin, nombre: pregunta || f.name, pregunta: "", clase: "calculada", a: a.id, op: c.op, b: b.id, unidad: "" };
    } else {
      if (!codigo && !grupo?.repite && (clase === "text" || clase === "barcode") && DE_CODIGO.test(clave(f.name))) { const forma = /^regex\(\s*\.\s*,\s*'\^(?:([\p{L}\d]+)-)?\[0-9\]\{(\d+)\}\$'\s*\)$/u.exec(f.constraint ?? ""); codigo = { ...conIdiomas({ id, pregunta, ayuda, original: f.name, ...(forma && { prefijo: forma[1] ?? "", cifras: Number(forma[2]) }) }, f, { pregunta: "label", ayuda: "hint" }) };
        const de = enPrincipal(f, "constraint_message", idioma); if (forma && de === formatoDe({ clase: "codigo", ...codigo })) codigo = idiomas.reduce((x, l) => traducir(x, l.codigo, "formato", f[`constraint_message::${l.columna}`], de), codigo);
         usados.push(id); continue; }
      // "Otro, ¿cuál?": un texto que se abre con una sola respuesta que dice "otro"
      const c = clase === "text" && f.relevant && leerCondicion(f.relevant, (n) => porNombre.get(n)), suya = c?.vals?.length === 1 && leidas.find((x) => x.variable.id === c.v)?.variable, o = suya && !suya.opciones.some((x) => x.especifica) && suya.opciones.find((x) => x.valor === c.vals[0] && /(^|[^a-z])(otr[oa]s?|other)([^a-z]|$)|especif|specify/.test(clave(`${x.rotulo} ${x.original} ${pregunta}`)));
      if (o) { Object.assign(o, { especifica: true }, f.name !== `${suya.id}_otro` && { campo: f.name }); usados.push(id); leerAviso(f, "especifica", (l) => ({ respuesta: o.idiomas?.[l]?.rotulo?.texto || o.rotulo }), "label"); continue; }
      if (DE_CONTROL[clase] && pregunta) { usados.push(id); control.push({ ...conIdiomas({ id, pregunta, ayuda }, f, { pregunta: "label", ayuda: "hint" }), clase: DE_CONTROL[clase], al: leidas.length ? "final" : "inicio", obligatorio: /^(yes|true)/i.test(f.required ?? ""), avisos: f.relevant ? ["Tenía una condición y aquí se pide siempre"] : [] }); continue; }
      omitir(f, MOTIVO[clase] ?? `Tipo "${clase}"`); continue;
    }
    if (v.clase === "entero" && f.constraint) { const n = leerNoSabe(f.constraint); if (n !== null && (n < v.minimo || n > v.maximo)) v.noSabe = n; }
    if (f.constraint && v.clase !== "calculada") {
      const r = leerRestriccion(f.constraint, v, (n) => porNombre.get(n)); if (r.resto.length) avisos.push(`No se pudo leer la restricción: ${r.resto.join(" and ")}`);
      const suyo = r.reglas.length === 1 && partir(pelar(f.constraint), "and").length === 1; // el mensaje es de la regla si la restricción no pide nada más
      reglas.push(...r.reglas.map((x) => (suyo ? conIdiomas({ tipo: "comparar", ...x, mensaje: enPrincipal(f, "constraint_message", idioma) }, f, { mensaje: "constraint_message" }) : { tipo: "comparar", ...x, mensaje: "" })));
    }
    if (v.clase === "entero") avisoDeLimites(f, v);
    if (v.opciones?.some((o) => o.sola)) leerAviso(f, "sola", (l) => ({ respuesta: enLista(v.opciones.filter((o) => o.sola).map((o) => `"${o.idiomas?.[l]?.rotulo?.texto || o.rotulo}"`)) }));
    if (v.clase !== "calculada") v = conSaltos(v, condicion(f.relevant, avisos, "de la pregunta"));
    usados.push(id); porNombre.set(f.name, v);
    if (id !== f.name.toLowerCase()) avisos.push(`En la base se llama "${id}"`);
    leidas.push({ variable: v, avisos });
  }
  sinNota([...leidas.map((x) => x.variable), ...repeticiones.flatMap((r) => r.preguntas)].filter((v) => v.noSabe !== undefined));
  if (!leidas.length) throw new Error("El formulario no tiene preguntas de opciones ni numéricas");
  for (const r of repeticiones) { r.varios = r.uno; for (const p of r.preguntas) if (p.opciones) p.opciones = p.opciones.map(({ original, fila, ...o }) => o); }
  for (const { variable: v } of leidas) if (v.opciones) v.opciones = v.opciones.map(({ original, fila, ...o }) => o);
  const indicadores = [], leido = { variables: leidas.map((x) => x.variable), secciones }, conBase = (n) => n.endsWith("_base") && calculos.has(n.slice(0, -5));
  for (const [n, f] of calculos) {
    if (conBase(n)) continue;
    const x = leerIndicador(leido, { id: n, nombre: enPrincipal(f, "label", idioma) || n, calculo: f.calculation ?? "", base: calculos.get(`${n}_base`)?.calculation }, (y) => porNombre.get(y));
    if (x) indicadores.push(x); else omitir(f, n.endsWith("_base") ? "Dice quién entra a un indicador que el formulario no calcula" : "Cálculo que no se puede leer como variable ni como indicador");
  }
  return { indicadores, avisos: avisosLeidos, nombre: ajustes.form_title ?? "", idiomas: idiomas.map(({ columna, ...l }) => l), secciones, reglas, repeticiones, preguntas: leidas, control, codigo, omitidas };
}

/** Un indicador recién creado, sin nombre ni respuestas elegidas. Se retira cuando entran otros. */
export const sinDefinir = (i) => !i.nombre.trim() && ![...i.cond, ...i.base].some((c) => c.vals?.length || c.n != null) && !i.num && !i.den;

/** Añade al estudio las preguntas elegidas, las que ellas necesitan y sus secciones. Una variable que ya está no cambia. */
export function traerPreguntas(e, leido, elegidas, conCodigo = false, conControl = false, indicadores = []) {
  const deAntes = new Set([...(e.control ?? []), ...e.variables, ...e.indicadores].map((x) => x.id)), control = [...(e.control ?? []), ...(conControl ? leido.control : []).filter((c) => !deAntes.has(c.id)).map(({ avisos, ...c }) => c)];
  const hay = new Set(e.variables.map((v) => v.id)), todas = new Map(leido.preguntas.map((p) => [p.variable.id, p.variable])), traidos = (leido.indicadores ?? []).filter((x) => indicadores.includes(x.indicador.id)).map((x) => x.indicador), pide = new Set([...elegidas, ...traidos.flatMap((i) => [...i.cond, ...i.base].map((c) => c.v))].filter((id) => todas.has(id)));
  for (const id of pide) { const v = todas.get(id), s = leido.secciones.find((x) => x.id === v.seccion); for (const x of [...[...saltosDe(v), ...saltosDe(s)].map((c) => c.v), ...origenesDe(v), v.segun]) if (x && todas.has(x)) pide.add(x); }
  // Lo que se repite entra con la pregunta que dice cuántas veces, y con él sus resúmenes elegidos
  for (const id of pide) { const r = leido.repeticiones?.find((x) => x.id === todas.get(id).resume?.grupo); if (r) pide.add(r.veces); }
  const ocupados = new Set([...e.variables, ...e.indicadores, ...(e.control ?? []), ...(e.repeticiones ?? []).flatMap((r) => [r, ...r.preguntas])].map((x) => x.id)), repiten = (leido.repeticiones ?? []).filter((r) => r.preguntas.length && pide.has(r.veces) && ![r, ...r.preguntas].some((x) => ocupados.has(x.id)));
  const nuevas = leido.preguntas.map((p) => p.variable).filter((v) => pide.has(v.id) && !hay.has(v.id) && (!v.resume || repiten.some((r) => r.id === v.resume.grupo))), usadas = (e.secciones ?? []).map((s) => s.id), cual = {};
  const vale = (s) => { const v = e.variables.find((x) => x.id === s.v); return !v || (s.vals ? s.vals.every((y) => v.opciones?.some((o) => o.valor === y)) : !v.opciones) ? s : null; }, valen = (x) => conSaltos(x, saltosDe(x).map(vale).filter(Boolean)); // una variable del mismo nombre puede ser otra
  const secciones = leido.secciones.filter((s) => nuevas.some((v) => v.seccion === s.id)).map((s) => { cual[s.id] = idDesde(s.id, usadas); usadas.push(cual[s.id]); return { ...s, id: cual[s.id] }; }).map((s) => valen(s));
  const variables = [...e.variables, ...nuevas.map((v) => ({ ...v, ...("si" in v && valen(v)), ...(v.seccion && { seccion: cual[v.seccion] }) })).map((v) => { const otra = v.segun && (e.variables.find((x) => x.id === v.segun) ?? todas.get(v.segun)); return v.segun && !(otra?.clase === "opciones" && v.opciones.every((o) => !o.de || otra.opciones.some((x) => x.valor === o.de))) ? sinLista(v) : v; })], c = conCodigo && leido.codigo;
  const numeros = new Set(variables.filter((v) => v.clase === "entero").map((v) => v.id)), estan = new Set(nuevas.map((v) => v.id)), reglas = [...(e.reglas ?? [])], idiomas = [...(e.idiomas ?? []), ...(nuevas.length ? leido.idiomas : []).filter((l) => !e.idiomas?.some((x) => x.codigo === l.codigo))];
  for (const r of leido.reglas) if (numeros.has(r.a) && numeros.has(r.b) && (estan.has(r.a) || estan.has(r.b))) reglas.push({ ...r, id: idDesde("regla 1", reglas.map((x) => x.id)) });
  const quedan = e.indicadores.filter((i) => !sinDefinir(i)), ids = [...variables, ...(traidos.length ? quedan : e.indicadores), ...repiten.flatMap((r) => [r, ...r.preguntas])].map((x) => x.id), llegan = traidos.map((i) => { const id = ids.includes(i.id) ? idDesde("i 1", ids) : i.id; ids.push(id); return { ...i, id }; });
  const avisos = Object.fromEntries(Object.entries({ ...(nuevas.length ? leido.avisos : {}), ...e.avisos }));
  return { nuevas: nuevas.length, estudio: { ...e, ...(llegan.length && { indicadores: [...quedan, ...llegan] }), ...(Object.keys(avisos).length && { avisos }), ...(control.length && { control }), ...(repiten.length && { repeticiones: [...(e.repeticiones ?? []), ...repiten] }), ...(reglas.length && { reglas }), ...((idiomas.length || e.idiomas) && { idiomas }), secciones: [...(e.secciones ?? []), ...secciones], variables: c ? variables.map((v) => (v.clase === "codigo" ? { ...v, id: c.id, pregunta: c.pregunta || v.pregunta, ayuda: c.ayuda || v.ayuda, ...(c.cifras && { prefijo: c.prefijo, cifras: c.cifras }), ...(c.idiomas && { idiomas: c.idiomas }) } : v)) : variables } };
}
