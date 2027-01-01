// Lleva cada fila de cada fuente al estándar.
//
// Reglas
// 1. Se resuelve solo lo que coincide con una opción salvo mayúsculas, tildes y espacios, y el código que solo difiere en su escritura.
// 2. Lo demás espera la decisión de una persona. La app propone y dice por qué.
// 3. Una decisión vale para el mismo valor en la misma fuente. En otra fuente se propone, no se aplica sola.
// 4. El valor que llegó no se modifica. Si la fuente lo trae en otra unidad o en varias columnas, se lee con su ajuste (ajustes.js). La decisión va aparte, con autor, fecha y motivo, y se puede retirar.
// 5. Una persona puede corregir una celda aunque su valor esté en el estándar. La corrección vale solo para ese registro.
// 6. Dos registros con el mismo código en la misma medición son un repetido. Si dicen lo mismo se usa el primero. Si no, alguien elige.
// 7. Si dos fuentes traen preguntas distintas del mismo caso, el registro que se usa toma de la otra las que la suya no trae.
// 9. Un resumen se calcula con lo que contestó cada integrante, si la fuente lo trae. Lo que no está en el estándar se decide sobre esa respuesta. Si falta una que hace falta, vale el resumen que trajo el archivo.
// 10. Si dos fuentes se complementan, un caso que solo está en una tiene un dato que falta, no un dato que no se preguntó (evaluar.js, sinPareja).
// 8. Dos respuestas que no cumplen una regla de coherencia quedan por revisar hasta que alguien corrige una o confirma las dos.
import { PESO } from "./pesos.js";
import { ajustado } from "./ajustes.js";
import { proponerCantidad } from "./cantidades.js";
import { esOtraCorta, nombraVarias, opcionParecida } from "./opciones-parecidas.js";
import { clave, enIdiomas, limpio } from "../util.js";
import { codigosSinDato, conMiles, esFecha, aDato, admite, conOpciones, condicionesDe, identificacion, necesarias, preguntasDe, reglaNumero, rotuloDe, saltosDe, tramosDe, variableDe, trae } from "./estandar.js";
import { deSerie, fechaEnTexto, fechaSinAnio, leerFecha, ordenDeFechas, tiempo } from "./fechas.js";
import { claveTabla, interior, repeticionDe, repeticionesDe, rangoDeResumen, resumir, usadasEn } from "./repeticiones.js";
import { laQuePide, partes } from "./especificar.js";
import { contradicciones, enRegla, vigentes } from "./reglas.js";
import { ordenadas, porRelacionar, relacionar, uniones } from "./bases.js";
import { aportaRegistro, completos, corresponde, papel, valorDe } from "./evaluar.js";

/** Código en su forma estándar, o null si no se puede leer. */
export function leerCodigo(v, crudo) {
  const t = limpio(crudo).toUpperCase();
  if (!t) return null;
  if (!v.cifras) return t;
  const pre = limpio(v.prefijo).toUpperCase();
  const resto = pre && t.startsWith(pre) ? t.slice(pre.length) : t;
  const m = /^[\s\-_.]*(\d+)$/.exec(resto);
  if (!m) return null;
  const n = m[1].replace(/^0+(?=\d)/, "");
  return n.length > v.cifras ? null : `${pre ? `${pre}-` : ""}${n.padStart(v.cifras, "0")}`;
}

const consonantes = (t) => clave(t).replace(/[^a-zñ]/g, "").replace(/[aeiou]/g, "");
/** Propuesta para un valor que no está en el catálogo. { valor, motivo } o null */
// "Si hay" dice que sí. "No sabe", "no todos" o "sí, pero poca" dicen otra cosa y no se proponen
const MATIZ = /\b(sab\w*|respon\w*|aplica|correspon\w*|recuerd\w*|opin\w*|contest\w*|preciso|seguro|vez|veces|pero|poc[oa]s?|siempre|parcial\w*|todavia|aun|mas|menos|tod[oa]s?|solo|alg\w+|casi|tanto|es|si|no)\b|\?/;
export function proponerOpcion(v, crudo) {
  const k = clave(crudo).replace(/[.\s]+$/, "");
  if (!/[a-z]/.test(k)) return null; // un código sin su cuestionario no se puede adivinar
  const unica = (f) => { const x = v.opciones.filter(f); return x.length === 1 ? x[0].valor : null; };
  const inicio = k.length >= 3 ? unica((o) => clave(o.rotulo).startsWith(k)) : null;
  if (inicio) return { valor: inicio, motivo: "Coincide con el inicio de una sola opción" };
  const dice = k.match(/^(si|no)\b[\s,.:;]*(.*)$/), corta = dice && !MATIZ.test(dice[2]) ? unica((o) => clave(o.rotulo) === dice[1]) : /^[sn]$/.test(k) ? unica((o) => clave(o.rotulo) === (k === "s" ? "si" : "no")) : null;
  if (corta) return { valor: corta, motivo: dice ? `Empieza con "${rotuloDe(v, corta)}"` : `Es la inicial de "${rotuloDe(v, corta)}"` };
  if (nombraVarias(v, k)) return null;
  const c = consonantes(k), matiza = (o) => (k.match(new RegExp(MATIZ, "g")) ?? []).some((x) => !clave(o.rotulo).split(/\s+/).includes(x)); // "Hierve a veces" no es "Hierve"
  const raiz = c.length >= 3 ? unica((o) => { const x = consonantes(o.rotulo); return x.length >= 3 && (x.startsWith(c) || c.startsWith(x)) && !matiza(o); }) : null;
  return raiz && !esOtraCorta(rotuloDe(v, raiz), k) ? { valor: raiz, motivo: "Comparte la raíz con una sola opción" } : opcionParecida(v, crudo);
}

const SIN_DATO = /^([-–—.*?]+|s\.?\s*[/-]?\s*d\.?|s\/i|n\.?\s*[/-]?\s*d\.?|sin (dato|datos|informacion|registro)|no (registra|registrado|disponible)|null|nan)$/;
/** "S/D", "-" o "sin información": formas de anotar que falta el dato. "N/A" no entra, porque también dice que la pregunta no corresponde. */
export const diceSinDato = (t) => SIN_DATO.test(clave(t));
const PROPONE_SIN_DATO = { valor: null, motivo: "Es una forma de anotar que falta el dato" };

/** La opción que dice eso: por su nombre, por su texto o por su texto en otro idioma del formulario, si es de una sola. */
export function opcionCon(v, t) {
  const k = clave(t), otras = () => { const x = v.opciones.filter((o) => Object.values(o.idiomas ?? {}).some((y) => clave(y.rotulo?.texto) === k)); return x.length === 1 ? x[0] : undefined; };
  return v.opciones.find((o) => clave(o.valor) === k) ?? v.opciones.find((o) => clave(o.rotulo) === k) ?? (k ? otras() : undefined);
}
const dudosa = (v, t) => { const propuesta = proponerCantidad(v, t); return { falta: "noReconocido", ...(propuesta && { propuesta }) }; };
/** Interpreta un valor sin decisiones. Un "No sabe" que cuenta como sin dato se lee como null: nadie tiene que revisarlo. { valor } si se reconoce, o { falta: "vacio" | "noReconocido" | "fueraDeRango", propuesta } */
export function leer(v, crudo, orden, hasta) { const l = v.nace ? leerEdad(v, crudo, orden, hasta) : leerTal(v, crudo, orden); return l.valor === undefined || l.valor === null ? l : { ...l, valor: aDato(v, l.valor) }; }
/** Una edad llega como fecha de nacimiento o ya contada. conFecha dice que la fecha se entiende, aunque falte aquella hasta la que se cuenta. */
function leerEdad(v, crudo, orden, hasta) {
  const f = leerFecha(crudo, orden); if (!f) return leerTal(v, crudo);
  if (typeof hasta !== "number") return { falta: "noReconocido", conFecha: true };
  const n = tiempo(v.nace.op, f.n ?? f.propone, hasta); if (n === null || n < v.minimo || n > v.maximo) return { falta: "fueraDeRango" };
  return f.propone === undefined ? { valor: n } : { falta: "noReconocido", propuesta: { valor: n, motivo: f.motivo } };
}
/** Lo que contestó un integrante. La edad se cuenta hasta la fecha de su registro, y el orden de día y mes sale de toda la columna. */
const ordenesDentro = new WeakMap();
function leerDeUno(p, g, r, crudo) {
  if (!p.nace) return leer(p, crudo);
  const t = claveTabla(g), k = `${t}|${p.id}`, m = ordenesDentro.get(r.fuente.filas) ?? new Map(); ordenesDentro.set(r.fuente.filas, m);
  if (!m.has(k)) m.set(k, ordenDeFechas(r.fuente.filas.flatMap((f) => (f[t] ?? []).map((x) => x[p.id]))));
  return leer(p, crudo, m.get(k), r.valores[p.nace.hasta]);
}
function leerTal(v, crudo, orden) {
  const t = limpio(crudo);
  if (!t) return { falta: "vacio" };
  if (v.clase === "codigo") { const valor = leerCodigo(v, t); return valor ? { valor } : { falta: "noReconocido" }; }
  if (v.clase === "entero") {
    if (diceSinDato(t)) return { falta: "noReconocido", propuesta: PROPONE_SIN_DATO };
    if (v.fecha) { const f = leerFecha(crudo, orden) ?? fechaSinAnio(crudo, v.minimo, v.maximo), n = f?.n ?? f?.propone, fuera = n < v.minimo || n > v.maximo; return !f ? { falta: "noReconocido" } : fuera ? { falta: "fueraDeRango" } : f.propone === undefined ? { valor: n } : { falta: "noReconocido", propuesta: { valor: n, motivo: f.motivo } }; }
    // Con decimales, "1.500" escrito como texto puede ser mil quinientos o uno y medio: lo decide una persona
    const m = (v.decimales ? /^(\d+(?:[.,]\d+)?)(\s*[^\d.,\s][^\d]*)?$/ : /^(\d+)(?:[.,]0+)?(\s*[^\d.,\s][^\d]*)?$/).exec(t);
    if (!m || (v.decimales && typeof crudo !== "number" && /^[1-9]\d{0,2}[.,]\d{3}$/.test(m[1]))) return dudosa(v, t);
    const n = Number(m[1].replace(",", "."));
    if (codigosSinDato(v).includes(n)) return { valor: n };
    const d = m[2] && dudosa(v, t); if (d?.propuesta) return d;
    if (n < v.minimo || n > v.maximo) return { falta: "fueraDeRango" };
    return d || { valor: n };
  }
  if (v.clase === "multiple") { const l = leerVarias(v, t); return l.falta && diceSinDato(t) ? { falta: l.falta, propuesta: PROPONE_SIN_DATO } : l; }
  const o = opcionCon(v, t);
  if (o) return { valor: o.valor };
  const p = partes(v, t, incluyeOtro);
  if (p) return { falta: "noReconocido", propuesta: deEspecifica(v, p.texto) };
  const propuesta = diceSinDato(t) ? PROPONE_SIN_DATO : proponerOpcion(v, t);
  return { falta: "noReconocido", ...(propuesta && { propuesta }) };
}

/** Si una respuesta, sin lo que especifica, incluye la opción que lo pide. */
export const incluyeOtro = (v, antes) => { const o = laQuePide(v)?.valor, x = v.clase === "multiple" ? leerVarias(v, antes).valor : opcionCon(v, antes)?.valor; return Boolean(o && x) && x.split(" ").includes(o); };
/** Lo que alguien escribió en "Otro" puede ser una opción de la lista. Si no se parece a ninguna, se propone dejarlo en "Otro". */
function deEspecifica(v, texto) {
  const o = laQuePide(v), resto = { ...v, opciones: v.opciones.filter((x) => x !== o) }, igual = opcionCon(resto, limpio(texto)), x = igual ? { valor: igual.valor, motivo: "Lo que especifica es una opción de la lista" } : proponerOpcion(resto, texto);
  return x ?? { valor: o.valor, motivo: "No se parece a otra opción de la lista" };
}

/** Junta los nombres elegidos en el orden de la lista. */
export const juntarVarias = (v, elegidas) => v.opciones.map((o) => o.valor).filter((x) => elegidas.includes(x)).join(" ");
const sePuede = (v, elegidas) => elegidas.length > 0 && !(v.tope && new Set(elegidas).size > v.tope) && (elegidas.length === 1 || !v.opciones.some((o) => o.sola && elegidas.includes(o.valor)));
/** Varias respuestas en una celda: nombres separados por espacio, como las guarda Kobo, o textos separados por coma, punto y coma, barra o "y". */
export function leerVarias(v, t) {
  const listo = (a) => (sePuede(v, a) ? { valor: juntarVarias(v, a) } : { falta: "noReconocido" });
  const una = (x) => opcionCon(v, x)?.valor;
  const todas = (a) => (a.length && a.every(Boolean) ? a : null), trozos = t.split(/[;,|/]+/).map(limpio).filter(Boolean);
  const exacto = todas([una(t)]) ?? todas(trozos.map(una)) ?? todas(t.split(" ").map(una));
  if (exacto) return listo(exacto);
  const e = partes(v, t, incluyeOtro);
  if (e) { const o = laQuePide(v).valor, en = leerVarias(v, e.antes).valor.split(" "), x = deEspecifica(v, e.texto), l = [...new Set(en.map((y) => (y === o ? x.valor : y)))]; return { falta: "noReconocido", propuesta: { ...x, valor: juntarVarias(v, sePuede(v, l) ? l : en) } }; }
  // Textos seguidos, sin separador claro: se toma cada vez el más largo que coincide
  const textos = v.opciones.flatMap((o) => enIdiomas(o, "rotulo").map((x) => [clave(x), o.valor])).sort((a, b) => b[0].length - a[0].length), seguidas = [];
  for (let k = clave(t); k;) { const x = textos.find(([y]) => k.startsWith(y) && !/^[\p{L}\d]/u.test(k.slice(y.length))); if (!x) { seguidas.length = 0; break; } seguidas.push(x[1]); k = k.slice(x[0].length).replace(/^[\s;,|/]+/, "").replace(/^[ye]\s+/, ""); }
  if (seguidas.length) return listo(seguidas);
  const p = (trozos.length > 1 ? trozos : t.split(/\s+[ye]\s+/i)).map((x) => una(x) ?? proponerOpcion(v, x)?.valor);
  return { falta: "noReconocido", ...(todas(p) && sePuede(v, p) && { propuesta: { valor: juntarVarias(v, p), motivo: "Cada parte se parece a una sola opción" } }) };
}

/** Una opción se decide por valor. Un código, un número o un espacio en blanco, fila por fila. */
export const claveLectura = (v, fuente, fila, crudo) => (conOpciones(v) && limpio(crudo) ? `${v.id}|${fuente}|=${clave(crudo)}` : `${v.id}|${fuente}|#${fila}`);

/** Corrección de una sola celda, también si el valor que llegó está en el estándar. Vale sobre la equivalencia de ese valor. */
export const claveCorreccion = (v, fuente, fila) => `${v.id}|${fuente}|!${fila}`;
function corregir(e, v, r, lecturas) {
  const k = claveCorreccion(v, r.fuente.id, r.fila), d = Object.hasOwn(e.valores, k) ? e.valores[k] : null;
  if (!d || (d.valor !== null && !valido(v, d.valor))) return false;
  r.claves[v.id] = k; r.valores[v.id] = aDato(v, d.valor);
  lecturas.set(k, { clave: k, variable: v, fuente: r.fuente, crudo: limpio(r.crudo[v.id]), falta: "corregido", propuesta: null, decision: d, registros: [r] });
  return true;
}

/** El valor como se escribe en un campo. */
export const comoTexto = (v, valor) => (esFecha(v) ? deSerie(valor) : String(valor));
/** Comprueba lo que escribió una persona. Devuelve { valor } o { error }. */
export function valorDecidido(v, texto) {
  if (v.clase === "opciones") return v.opciones.some((o) => o.valor === texto) ? { valor: texto } : { error: "Falta elegir una opción" };
  if (v.clase === "multiple") { const a = limpio(texto).split(" ").filter(Boolean); return !a.length ? { error: "Falta elegir una opción" } : valido(v, juntarVarias(v, a)) ? { valor: juntarVarias(v, a) } : { error: "Una de las opciones elegidas no se combina con otras" }; }
  const r = leerTal(v, texto);
  if (r.valor !== undefined) return { valor: r.valor };
  return { error: v.clase === "entero" ? `Debe ser ${reglaNumero(v)}` : "El código no tiene el formato del estándar" };
}

/** Lo que contestó un integrante y no está en el estándar se decide como cualquier respuesta. Un número, uno por uno. */
export const claveRepetida = (p, fuente, fila, k, crudo) => (conOpciones(p) ? `${p.id}|${fuente}|=${clave(crudo)}` : `${p.id}|${fuente}|#${fila}.${k}`);
/**
 * El resumen de una fila que trae las respuestas de cada integrante, con las decisiones tomadas. null si la fila no las trae.
 * @returns { valor: número, o null si no se puede saber, sinDato: true si solo faltan respuestas "No sabe" o que alguien ya marcó sin dato, dudas: [{ clave, pregunta, crudo, falta, propuesta, decision }] }
 */
export function resumenDeFila(e, v, r, decisiones = e.valores) {
  const g = repeticionDe(e, v.resume.grupo), l = g && (r.crudo[claveTabla(g)] ?? (r.valores[g.veces] === 0 && trae(r.fuente, v.id) && !limpio(r.crudo[v.id]) ? [] : null)); if (!l) return null; // sin nadie, el resumen es cero
  const dudas = [], suyas = usadasEn(g, [v]), filas = l.map((f, k) => Object.fromEntries(suyas.map((p) => {
    const x = leerDeUno(p, g, r, f[p.id] ?? ""); if (!x.falta || x.falta === "vacio") return [p.id, x.valor];
    const c = claveRepetida(p, r.fuente.id, r.fila, k, f[p.id]), d = Object.hasOwn(decisiones, c) && (decisiones[c].valor === null || valido(p, decisiones[c].valor)) ? decisiones[c] : null;
    dudas.push({ k, clave: c, pregunta: p, crudo: limpio(f[p.id]), falta: x.falta, propuesta: x.propuesta ?? null, decision: d });
    return [p.id, d ? aDato(p, d.valor) : undefined];
  })));
  const d = interior(g), toca = (k, p) => corresponde(d, { valores: filas[k] }, p); // lo que no le correspondía a esa persona no se revisa
  const son = r.valores[g.veces], valor = l.length === son ? resumir(e, v, filas) : null;
  return { valor, sinDato: valor === null && l.length === son && filas.every((f, k) => suyas.every((p) => f[p.id] !== undefined || toca(k, p) !== true)), dudas: l.length === son ? dudas.filter((x) => toca(x.k, x.pregunta) !== false) : [], entre: valor === null && son >= l.length ? rangoDeResumen(e, v, filas, son - l.length) : null };
}
/** Lo que contestó cada integrante de un registro, para leerlo: [{ grupo, preguntas, filas: [[{ texto, crudo, estado: "estandar" | "decidido" | "revisar" | "vacio" | "noCorresponde" }]] }]. */
export const respuestasDeAdentro = (e, r) => repeticionesDe(e).filter((g) => r.crudo[claveTabla(g)]?.length).map((g) => {
  const l = r.crudo[claveTabla(g)], preguntas = g.preguntas.filter((p) => l.some((f) => limpio(f[p.id])));
  const dice = (p, f, k) => { const x = leerDeUno(p, g, r, f[p.id] ?? ""); return x.falta ? aDato(p, e.valores[claveRepetida(p, r.fuente.id, r.fila, k, f[p.id])]?.valor) : x.valor; };
  return { grupo: g, preguntas, filas: l.map((f, k) => preguntas.map((p) => {
    if (saltosDe(p).length && corresponde(interior(g), { valores: Object.fromEntries(g.preguntas.map((q) => [q.id, dice(q, f, k)])) }, p) === false) return { crudo: limpio(f[p.id]), texto: "", estado: "noCorresponde" };
    const crudo = limpio(f[p.id]), x = leerDeUno(p, g, r, f[p.id] ?? ""), d = x.falta && x.falta !== "vacio" ? e.valores[claveRepetida(p, r.fuente.id, r.fila, k, f[p.id])] : null;
    return { crudo, texto: x.falta ? mostrar(p, d?.valor) : mostrar(p, x.valor), estado: !x.falta ? "estandar" : x.falta === "vacio" ? "vacio" : d ? "decidido" : "revisar" };
  })) };
});
/** Los registros que cambian si una respuesta de adentro fuera otra: r → sus valores con esa respuesta. */
export function conRespuestaDeAdentro(e, l, valor) {
  const suyos = e.variables.filter((v) => v.resume && repeticionDe(e, v.resume.grupo)?.preguntas.some((p) => p.id === l.variable.id)), decisiones = { ...e.valores, ...Object.fromEntries((l.claves ?? [l.clave]).map((k) => [k, { valor }])) };
  return (r) => { for (const v of suyos) if (!r.claves[v.id]?.includes("|!")) { const x = resumenDeFila(e, v, r, decisiones); if (x) r.valores[v.id] = x.valor; } return r; };
}

/**
 * @returns { registros, grupos: Map(clave de grupo → registros), lecturas: Map(clave → lectura) }
 * registro = { id, fuente, fila, medicion, codigo, grupo, valores: { [variable]: valor | null }, crudo, repetido, conflicto, distinto: [variable], apartado, porRevisar: [indicador], claves }
 */
export function ordenar(e) {
  const id = identificacion(e), preguntas = preguntasDe(e), padron = new Map(e.padron.map((x) => [x.codigo, x.grupo]));
  const registros = [], lecturas = new Map(), memoria = new Map(), enOrden = [...preguntas.filter((v) => !v.resume), ...preguntas.filter((v) => v.resume)]; // un resumen necesita saber cuántos son
  const ordenes = new Map(), ordenEn = (f, v) => { const k = `${f.id}|${v.id}`; if (!ordenes.has(k)) ordenes.set(k, ordenDeFechas(f.filas.map((x) => x[v.id]))); return ordenes.get(k); };
  for (const f of e.fuentes) f.filas.forEach((crudo, fila) => {
    const r = { id: `${f.id}:${fila}`, fuente: f, fila, medicion: f.medicion, crudo, valores: {}, claves: {}, repetido: false, conflicto: false, apartado: false };
    for (const v of enOrden) {
      if (corregir(e, v, r, lecturas)) continue;
      const suma = v.resume && resumenDeFila(e, v, r);
      if (suma) {
        (r.calculadas ??= new Set()).add(v.id); if (suma.entre) (r.entre ??= {})[v.id] = suma.entre;
        const abiertas = suma.valor === null ? suma.dudas.filter((x) => !x.decision) : [];
        for (const x of [...suma.dudas.filter((y) => y.decision), ...abiertas]) { const y = lecturas.get(x.clave); if (!y) lecturas.set(x.clave, { clave: x.clave, variable: x.pregunta, fuente: f, crudo: x.crudo, falta: x.falta, propuesta: x.propuesta, decision: x.decision, registros: [r] }); else if (!y.registros.includes(r)) y.registros.push(r); }
        if (suma.valor !== null) r.crudo = { ...r.crudo, [v.id]: suma.valor };
        else if (suma.sinDato) { r.valores[v.id] = null; continue; } // nadie tiene que revisarlo
        else if (abiertas.length) { r.valores[v.id] = null; (r.abiertas ??= new Set()).add(v.id); continue; } // se resuelve la respuesta de adentro, no el resumen
      }
      const fijo = f.fijos?.[v.id];
      if (fijo !== undefined && !f.columnas[v.id]) { r.valores[v.id] = valido(v, fijo) ? aDato(v, fijo) : null; continue; } // lo indicó quien cargó la fuente
      const c = r.crudo[v.id], a = f.ajustes?.[v.id], x0 = a ? ajustado(a, v, c) : c, escrita = v.fecha ? ordenEn(f, v) : "", m = `${v.id}|${escrita}|${typeof x0}|${x0}`;
      let l = memoria.get(m);
      if (!l) memoria.set(m, (l = x0 === undefined ? { falta: "noReconocido" } : leer(v, x0, escrita)));
      if (!l.falta) { r.valores[v.id] = l.valor; continue; }
      if (!f.columnas[v.id] && v !== id) { r.valores[v.id] = null; continue; } // la fuente no trae esa pregunta: no hay nada que decidir fila por fila
      const k = claveLectura(v, f.id, fila, c), d = Object.hasOwn(e.valores, k) ? e.valores[k] : null;
      r.claves[v.id] = k;
      r.valores[v.id] = d && valido(v, d.valor) ? aDato(v, d.valor) : null;
      const x = lecturas.get(k);
      if (x) x.registros.push(r);
      else lecturas.set(k, { clave: k, variable: v, fuente: f, crudo: limpio(c), falta: l.falta, propuesta: l.propuesta ?? null, decision: d && (d.valor === null || valido(v, d.valor)) ? d : null, registros: [r] });
    }
    r.codigo = r.valores[id.id];
    r.grupo = padron.get(r.codigo) || null;
    registros.push(r);
  });
  const reglas = vigentes(e), grupos = new Map(), listos = completos(e), pide = new Map();
  for (const r of registros) { const k = r.codigo ? `${r.medicion}|${r.codigo}` : `${r.medicion}|?${r.id}`; r.clave = k; if (grupos.has(k)) grupos.get(k).push(r); else grupos.set(k, [r]); }
  reunir(grupos);
  const conCondicion = preguntas.filter((v) => condicionesDe(e, v).length);
  for (const [k, g] of grupos) {
    if (conCondicion.length) for (const r of g) {
      if (g.length > 1) completar(r, g, preguntas); // la pregunta que decide puede estar en otra fuente
      // Una pregunta que no correspondía no es un dato por revisar
      for (const v of conCondicion) if (r.claves[v.id] && corresponde(e, r, v) === false) quitar(lecturas, r, v.id);
      for (const v of conCondicion) if (r.claves[v.id] && !limpio(r.crudo[v.id]) && corresponde(e, r, v) === null) quitar(lecturas, r, v.id); // primero se resuelve la que decide
    }
    resolverGrupo(e, g, e.repetidos[k]?.registro, reglas, preguntas);
  }
  for (const l of lecturas.values()) if (!l.decision) for (const r of l.registros) (r.abiertas ??= new Set()).add(l.variable.id);
  for (const r of registros) if (r.aportes) { const abre = Object.entries(r.aportes).filter(([v, o]) => o.abiertas?.has(v)).map(([v]) => v); if (abre.length) r.abiertas = new Set([...(r.abiertas ?? []), ...abre]); }
  if (e.bases?.length) for (const r of registros) if (!r.apartado) { const x = porRelacionar(e, r); if (x.length) r.abiertas = new Set([...(r.abiertas ?? []), ...x]); }
  for (const i of listos) pide.set(i.id, necesarias(e, i));
  for (const r of registros) {
    const faltan = r.apartado ? [] : listos.filter((i) => aportaRegistro(e, r, i, pide.get(i.id)) && papel(e, r, i) === "revisar");
    r.porRevisar = faltan.filter((i) => !confirmado(r, pide.get(i.id))).map((i) => i.id);
    r.sinDato = faltan.filter((i) => confirmado(r, pide.get(i.id))).map((i) => i.id);
  }
  proponerDesdeOtras(lecturas, e.equivalencias);
  return { registros, grupos, lecturas };
}
function quitar(lecturas, r, id) { const x = lecturas.get(r.claves[id]); if (!x || x.falta === "corregido") return; x.registros = x.registros.filter((y) => y !== r); if (!x.registros.length) lecturas.delete(x.clave); }
const valido = (v, valor) => (valor === null ? false : v.clase === "opciones" ? v.opciones.some((o) => o.valor === valor) : v.clase === "multiple" ? sePuede(v, String(valor).split(" ")) && juntarVarias(v, String(valor).split(" ")) === valor : v.clase === "entero" ? admite(v, valor) : Boolean(leerCodigo(v, valor)));

/** Alguien ya decidió que el dato no existe: falta, pero nadie tiene que revisarlo. */
export const confirmado = (r, pide) => Boolean(r.codigo) && !r.distinto?.some((v) => pide.has(v)) && ![...(r.abiertas ?? [])].some((v) => pide.has(v));

const propia = (r, id) => trae(r.fuente, id) || r.claves[id] !== undefined;
/** Deja en el registro lo suyo y, si hay otras fuentes del mismo caso, lo que ellas traen y la suya no. aportes: { [variable]: registro de origen } */
function completar(r, g, preguntas) {
  r.aportes = null;
  for (const v of preguntas) {
    if (propia(r, v.id)) continue;
    r.valores[v.id] = null;
    const con = g?.filter((x) => x !== r && propia(x, v.id)), o = con?.find((x) => x.valores[v.id] !== null) ?? con?.[0];
    if (o) { r.valores[v.id] = o.valores[v.id]; (r.aportes ??= {})[v.id] = o; }
  }
}

/** reunidas: las fuentes en las que está el caso, cada una con los ids de aquellas con las que tiene al menos un caso en común. Valen todas y no solo la del registro que se usa, para que el orden de carga no cambie nada. */
function reunir(grupos) {
  const de = new Map();
  for (const g of grupos.values()) if (g.length > 1) for (const r of g) for (const o of g) if (o.fuente !== r.fuente) de.set(r.fuente, (de.get(r.fuente) ?? new Set()).add(o.fuente.id));
  if (de.size) for (const g of grupos.values()) { const l = [...new Set(g.map((r) => r.fuente))].filter((f) => de.has(f)).map((fuente) => ({ fuente, comparte: de.get(fuente) })); if (l.length) for (const r of g) r.reunidas = l; }
}

/** Con qué fuentes se completan los registros de una, y en cuántos casos. [{ nombre, n }] */
export function unionesDe(orden, f) {
  const n = new Map();
  for (const g of orden.grupos.values()) if (g.length > 1 && g.some((r) => r.fuente === f)) {
    const usado = g.find((r) => !r.apartado), dan = new Set(Object.values(usado?.aportes ?? {}).map((r) => r.fuente));
    for (const x of usado?.fuente === f ? dan : dan.has(f) ? [usado.fuente] : []) if (x !== f) n.set(x, (n.get(x) ?? 0) + 1);
  }
  return [...n].map(([x, k]) => ({ nombre: x.nombre, n: k }));
}

const pesoPropio = (r) => (typeof r.crudo[PESO] === "number" ? r.crudo[PESO] : undefined);
/** Marca cuál registro se usa entre los que comparten código. solo: antes había otros en el grupo, y el que queda suelta lo que ellos le daban. Sin decisión, lo que difiere queda por revisar. */
export function resolverGrupo(e, g, elegido, reglas = vigentes(e), preguntas = preguntasDe(e), solo = false) {
  const id = identificacion(e), hay = g.some((r) => r.id === elegido);
  // Solo se comparan los registros cuya fuente trae la pregunta
  const difiere = (v) => { const con = g.filter((r) => trae(r.fuente, v.id)); return con.some((r) => r.valores[v.id] !== con[0].valores[v.id]); };
  if (g.length > 1 || solo) for (const r of g) { r.unido = false; completar(r, null, preguntas); }
  // El peso puede venir en otra fuente del mismo caso. Si dos lo traen distinto y nadie eligió, no se sabe cuál vale: el caso queda sin peso
  const pesos = new Set(g.map(pesoPropio).filter((x) => x !== undefined)), pesoDistinto = pesos.size > 1;
  g.forEach((r, i) => {
    r.peso = pesoDistinto ? (hay ? pesoPropio(r) : undefined) : [...pesos][0];
    r.repetido = g.length > 1;
    r.apartado = hay ? r.id !== elegido : i > 0;
    r.distinto = r.repetido && !hay && !i ? preguntas.filter((v) => v !== id && difiere(v)).map((v) => v.id) : [];
    r.pesoDistinto = pesoDistinto && !hay && !i && Boolean(e.ponderar);
    r.conflicto = r.distinto.length > 0 || r.pesoDistinto;
    if (g.length > 1 && !r.apartado) { completar(r, g, preguntas); for (const o of Object.values(r.aportes ?? {})) o.unido = true; }
    if (e.bases?.length) relacionar(e, r);
    r.contradice = r.apartado || !reglas.length ? [] : contradicciones(e, r, reglas);
    r.distinto = [...new Set([...r.distinto, ...r.contradice.filter((x) => !x.decision).flatMap((x) => enRegla(x.regla))])];
  });
}

const DE_HOMBRE = /^(h|hombres?|varon(es)?|masculino|masc)$/, DE_MUJER = /^(f|mujer(es)?|femenino|fem)$/;
/** Una "M" suelta es mujer junto a "H" y masculino junto a "F", así que no se hereda de otra fuente: se propone por lo que trae la suya. undefined si no es una "M" de sexo, null si no hay cómo saberlo. */
function proponerM(l) {
  if (clave(l.crudo) !== "m" || l.variable.clase !== "opciones") return undefined;
  const o = (r) => l.variable.opciones.find((x) => r.test(clave(x.rotulo))), hombre = o(DE_HOMBRE), mujer = o(DE_MUJER); if (!hombre || !mujer) return undefined;
  const trae = [...new Set(l.fuente.filas.map((f) => limpio(f[l.variable.id])))], h = trae.find((x) => DE_HOMBRE.test(clave(x))), f = trae.find((x) => DE_MUJER.test(clave(x))); if (Boolean(h) === Boolean(f)) return null;
  return h ? { valor: mujer.valor, motivo: `La fuente también trae "${h}". Comprueba que "M" no sea masculino` } : { valor: hombre.valor, motivo: `La fuente también trae "${f}". Comprueba que "M" no sea mujer` };
}
/** Regla 3: una equivalencia resuelta en otra fuente se propone en la siguiente. También las que vinieron con el estándar de otro estudio (e.equivalencias), si aquí no hay una. Los códigos numéricos no, porque cada cuestionario usa los suyos. */
function proponerDesdeOtras(lecturas, deOtro = []) {
  const antes = new Map(), traidas = new Map(deOtro.map((x) => [`${x.v}|${x.crudo}`, x]));
  for (const l of lecturas.values()) if (conOpciones(l.variable) && l.decision?.valor && /[a-z]/i.test(l.crudo)) { const k = `${l.variable.id}|${clave(l.crudo)}`; if (!antes.has(k)) antes.set(k, l); }
  for (const l of lecturas.values()) {
    if (l.decision || !conOpciones(l.variable)) continue;
    const m = proponerM(l); if (m !== undefined) { l.propuesta = m; continue; }
    const a = antes.get(`${l.variable.id}|${clave(l.crudo)}`);
    if (a) { l.propuesta = { valor: a.decision.valor, motivo: `Resuelto antes en "${a.fuente.nombre}"` }; continue; }
    const t = traidas.get(`${l.variable.id}|${clave(l.crudo)}`); if (t && t.valor.split(" ").every((y) => l.variable.opciones.some((o) => o.valor === y))) l.propuesta = { valor: t.valor, motivo: t.motivo ?? `Resuelto antes en el estudio "${t.de}"` };
  }
}

/** Cuántos datos esperan a una persona, en todo el estudio o en una fuente. */
export const porResolver = (rev, f) => (!f ? rev.pendientes.length + rev.repetidos.length + rev.contradicciones.length + (rev.sueltos?.length ?? 0) : rev.pendientes.filter((l) => l.fuente.id === f.id).length + rev.repetidos.filter((r) => r.registros.some((x) => x.fuente.id === f.id)).length + rev.contradicciones.filter((x) => x.registro.fuente.id === f.id).length + (rev.sueltos ?? []).filter((x) => x.registros.some((r) => r.fuente.id === f.id)).length);
/** Lo que espera a una persona y lo que ya decidió. */
export function revision(e, orden) {
  const aparte = ordenadas(e).map((x) => x.orden), lecturas = [orden, ...aparte].flatMap((o) => [...o.lecturas.values()]); // lo que hay que decidir en una base relacionada se revisa junto con lo demás
  const repetidos = [orden, ...aparte].flatMap((o) => [...o.grupos]).filter(([, g]) => g.length > 1 && (g.some((r) => r.conflicto) || g.some((r) => r.id === e.repetidos[g[0].clave]?.registro)))
    .map(([k, g]) => ({ clave: k, codigo: g[0].codigo, medicion: g[0].medicion, registros: g, decision: g.some((r) => r.id === e.repetidos[k]?.registro) ? e.repetidos[k] : null }));
  const unidas = uniones(e, orden);
  const contra = orden.registros.flatMap((r) => (r.contradice ?? []).map((x) => ({ ...x, registro: r })));
  return { contradicciones: contra.filter((x) => !x.decision), mantenidas: contra.filter((x) => x.decision), pendientes: lecturas.filter((l) => !l.decision), resueltas: lecturas.filter((l) => l.decision), repetidos: repetidos.filter((x) => !x.decision), elegidos: repetidos.filter((x) => x.decision), sueltos: unidas.flatMap((u) => u.sueltos.filter((x) => !x.decision)), revisados: unidas.flatMap((u) => u.sueltos.filter((x) => x.decision)) };
}

/**
 * Junta las filas con el mismo valor, para decidirlas de una vez. Los códigos no: cada uno es otro caso.
 * Un texto o un espacio en blanco se junta también entre fuentes de una misma medición, como una plantilla que muchas personas llenan igual de mal. Una cifra como 99 no, porque cada cuestionario usa las suyas, ni lo que respondió a una pregunta distinta.
 * separadas: los grupos que alguien prefiere decidir aparte. Uno de varias fuentes se separa primero por fuente y después por registro.
 */
export function juntarIguales(lecturas, separadas = new Set()) {
  const out = new Map();
  for (const l of lecturas) {
    const v = l.variable, c = clave(l.crudo), suyo = `${v.id}|${l.fuente.id}|${c}`, entre = `${v.id}|*${l.fuente.medicion}|${c}`;
    const g = (c && !/[a-zñ]/.test(c) && !diceSinDato(c)) || l.fuente.preguntas?.[v.id] === "distinta" || separadas.has(entre) ? suyo : entre, k = v.clase === "codigo" || separadas.has(g) ? l.clave : g, x = out.get(k);
    if (x) { x.claves.push(l.clave); x.registros.push(...l.registros); }
    else out.set(k, { ...l, grupo: g, claves: [l.clave], registros: [...l.registros] });
  }
  for (const x of out.values()) { const n = new Map(); for (const r of x.registros) n.set(r.fuente, (n.get(r.fuente) ?? 0) + 1); x.fuentes = [...n].map(([fuente, registros]) => ({ fuente, registros })).sort((a, b) => b.registros - a.registros); }
  return [...out.values()];
}

/** Valor listo para leer: el rótulo de una opción, los de varias, o el número. */
/** Igual que mostrar, con separador de miles en las cantidades. Un año se escribe sin él. */
export const enPantalla = (v, valor, union) => (v.clase === "entero" && !esFecha(v) && !/(^|[^a-z])ano([^a-z]|$)/.test(clave(v.nombre)) ? conMiles(mostrar(v, valor)) : mostrar(v, valor, union));
export const mostrar = (v, valor, union = ", ") => (valor === null || valor === undefined ? "" : v.clase === "multiple" ? String(valor).split(" ").map((x) => rotuloDe(v, x)).join(union) : v.clase === "opciones" ? rotuloDe(v, valor) : esFecha(v) ? fechaEnTexto(valor) : String(valor));
/** Un dato que espera a una persona deja el registro por revisar, lo use o no un indicador: así lo cuenta también Revisión. */
export const estadoRegistro = (r) => (r.apartado ? (r.unido ? "unido" : "apartado") : !r.codigo || r.porRevisar.length || r.abiertas?.size || r.conflicto || r.contradice?.some((x) => !x.decision) ? "revisar" : r.sinDato.length ? "sinDato" : "estandar");
/** Orden de los registros por una columna. Un dato que falta va al final en los dos sentidos. campo: id de variable, "codigo", "fuente" o "estado" */
export function ordenarRegistros(registros, vars, { campo, sentido }) {
  const v = vars.find((x) => x.id === campo), grado = Object.keys(ESTADO_REGISTRO);
  const de = (r) => (campo === "fuente" ? r.fuente.nombre : campo === "estado" ? grado.indexOf(estadoRegistro(r)) : v?.opciones && v.clase !== "multiple" ? (r.valores[v.id] == null ? null : v.opciones.findIndex((o) => o.valor === r.valores[v.id])) : v ? r.valores[v.id] ?? null : r.codigo ?? null);
  return registros.map((r) => [de(r), r]).sort(([a], [b]) => (a === null || b === null ? (a === null) - (b === null) : sentido * (typeof a === "number" ? a - b : String(a).localeCompare(String(b), "es", { numeric: true })))).map(([, r]) => r);
}
export const ESTADO_REGISTRO = { estandar: "En el estándar", revisar: "Por revisar", sinDato: "Sin dato", unido: "Unido a otra fuente", apartado: "Repetido, no suma" };

/** Categoría de un registro en un cruce, o null si no se sabe. variable "grupo" sale del padrón. */
export function categoria(e, r, id) {
  if (id === "grupo") return r.grupo;
  const v = variableDe(e, id), d = valorDe(e, { ...r, codigo: r.codigo ?? "" }, id), { x } = d;
  return d.estado !== "dato" ? null : v.clase === "entero" ? tramosDe(v).findLast((t) => x >= t.desde && x <= v.maximo)?.rotulo ?? null : rotuloDe(v, x);
}
