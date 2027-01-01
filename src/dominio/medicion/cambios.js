// Control de cambios y solicitudes de un equipo que trabaja en copias del mismo estudio. Funciones puras.
//
// estudio.cambios = [{ id, fecha, autor, texto?, motivo?, partes, deshace?: id de otro cambio, solicitud?: id }]     lo que ya cambió. Solo se agrega
// estudio.solicitudes = [{ id, fecha, autor, texto, motivo, partes, pasos: [{ id, fecha, autor, accion: "aceptar" | "rechazar" | "reabrir" | "retirar", motivo?, sobre }] }]
//   sobre: el último paso que esa persona conocía, o null. Dos pasos sobre el mismo son decisiones tomadas sin saber una de la otra
// fecha con hora, en ISO. autor es el nombre que la persona escribió: sin cuentas no se comprueba.
//
// Una parte dice qué cambió en un elemento:
//   { clase, id, de?: su id anterior, campos: { [campo]: { antes?, despues? } } }   sin "antes", el campo no existía. Sin "despues", se quitó
//   { clase, id, nuevo: elemento, lugar }    { clase, id, quitado: elemento, lugar }
//   { clase: "orden", id: clase, antes: [id], despues: [id] }
// Todo lleva un id propio y nada se reescribe, así que dos copias se unen juntando sus listas. Un servidor podría guardar las mismas filas.
import { limpio } from "../util.js";
import { cambiosDesdeFijada, conIndicador, enFormulario, esPct, faltaEn, impiden, llega, nombreIndicador, validarEstandar } from "./estandar.js";
import { sinSobrantes } from "./escritas.js";
import { calcular, medicionesConDatos } from "./indicador.js";
import { ordenar } from "./ordenar.js";

const LISTAS = ["indicadores", "variables", "secciones", "reglas", "repeticiones", "control", "bases"];
const SUELTOS = ["nombre", "uno", "varios", "ponderar", "idiomas", "noSabe", "continuo", "fecha"];
/** Una decisión nueva ya lleva autor, fecha y motivo. Aquí se guarda la que se cambió o se retiró, que si no se perdería. */
export const DECISIONES = ["valores", "repetidos", "mantenidos", "sueltos"];
/** De una base relacionada se anota qué es y cómo se une. Sus archivos no: tienen datos y ya llevan su fecha. columnas: con qué nombre buscar cada pregunta si hay que volver a cargarla. */
const sinArchivos = ({ fuentes: _, columnas: __, ...b }) => b;
const paraAnotar = (clase, x) => (clase !== "bases" ? x : { ...sinArchivos(x), fuentes: [], columnas: x.fuentes[0]?.columnas ?? x.columnas });
const comparable = (clase, x) => (clase === "bases" && x ? sinArchivos(x) : x);

const texto = (x) => JSON.stringify(x, (_, y) => (y && typeof y === "object" && !Array.isArray(y) ? Object.fromEntries(Object.keys(y).sort().map((k) => [k, y[k]])) : y));
const igual = (a, b) => a === b || texto(a) === texto(b), tiene = (o, k) => o?.[k] !== undefined;
const lado = (o, k, cual) => (tiene(o, k) ? { [cual]: o[k] } : {});
const campos = (a, b, sin = []) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !sin.includes(k) && !igual(a[k], b[k])).map((k) => [k, { ...lado(a, k, "antes"), ...lado(b, k, "despues") }]));
const vacio = (o) => !Object.keys(o).length;

function deLista(clase, a, b) {
  if (a === b) return [];
  const antes = new Map(a.map((x) => [x.id, x])), despues = new Map(b.map((x) => [x.id, x])), out = [], quitados = a.filter((x) => !despues.has(x.id)), nuevos = b.filter((x) => !antes.has(x.id)), venia = new Map();
  // Al cambiar el nombre de una columna cambia el id. Es el mismo elemento si ocupa el mismo lugar entre los que siguen y no se quitó ni se agregó otro
  if (quitados.length === 1 && nuevos.length === 1 && a.length === b.length && a.indexOf(quitados[0]) === b.indexOf(nuevos[0]) && quitados[0].clase === nuevos[0].clase && quitados[0].tipo === nuevos[0].tipo && Object.keys(campos(quitados[0], nuevos[0], ["id"])).length <= 2) venia.set(nuevos[0].id, quitados[0]);
  for (const x of quitados.toReversed()) if (![...venia.values()].includes(x)) out.push({ clase, id: x.id, quitado: paraAnotar(clase, x), lugar: a.indexOf(x) });
  for (const x of b) {
    const y = antes.get(x.id) ?? venia.get(x.id); if (y === x) continue;
    if (!y) { out.push({ clase, id: x.id, nuevo: paraAnotar(clase, x), lugar: b.indexOf(x) }); continue; }
    const c = campos(comparable(clase, y), comparable(clase, x), ["id"]); if (!vacio(c) || y.id !== x.id) out.push({ clase, id: x.id, ...(y.id !== x.id && { de: y.id }), campos: c });
  }
  const siguen = new Map([...venia].map(([id, x]) => [x.id, id])), i = a.filter((x) => despues.has(x.id) || siguen.has(x.id)).map((x) => siguen.get(x.id) ?? x.id), j = b.filter((x) => antes.has(x.id) || venia.has(x.id)).map((x) => x.id);
  if (!igual(i, j)) out.push({ clase: "orden", id: clase, antes: i, despues: j });
  return out;
}

/** Lo que cambió entre dos estados del mismo estudio. [] si nada de lo que se controla cambió. */
export function diferencia(a, b) {
  const out = LISTAS.flatMap((k) => deLista(k, a[k] ?? [], b[k] ?? [])), s = campos(Object.fromEntries(SUELTOS.map((k) => [k, a[k]])), Object.fromEntries(SUELTOS.map((k) => [k, b[k]])));
  if (!vacio(s)) out.push({ clase: "estudio", id: "estudio", campos: s });
  for (const k of DECISIONES) if (a[k] !== b[k]) for (const [id, d] of Object.entries(a[k] ?? {})) if (!igual(d, b[k]?.[id])) out.push({ clase: k, id, campos: { decision: { antes: d, ...lado(b[k] ?? {}, id, "despues") } } });
  return out;
}

const inversa = (p) => (p.clase === "orden" ? { ...p, antes: p.despues, despues: p.antes } : p.nuevo ? { clase: p.clase, id: p.id, quitado: p.nuevo, lugar: p.lugar } : p.quitado ? { clase: p.clase, id: p.id, nuevo: p.quitado, lugar: p.lugar }
  : { clase: p.clase, id: p.de ?? p.id, ...(p.de && { de: p.id }), campos: Object.fromEntries(Object.entries(p.campos).map(([k, x]) => [k, { ...lado(x, "despues", "antes"), ...(tiene(x, "antes") && { despues: x.antes }) }])) });
/** Las partes que devuelven todo a como estaba. */
export const invertir = (partes) => partes.map(inversa).reverse();

/** Cómo se llama hoy un elemento que cambió de nombre. */
function nombreDeHoy(e, clase, id) { let hoy = id; if ((e[clase] ?? []).some((x) => x.id === id)) return id; for (const c of e.cambios ?? []) for (const p of c.partes) if (p.clase === clase && p.de === hoy) hoy = p.id; return hoy; }

/**
 * Aplica unas partes al estudio tal como está hoy. Se compara campo por campo: dos personas pueden haber cambiado cosas distintas del mismo indicador.
 * Una base y sus preguntas van juntas: si una parte dejaría a la otra sin sustento, tampoco se aplica.
 * @returns { cambio: lo que se guarda en el estudio, choques: [{ parte, campo?, hoy, motivo: "cambio" | "falta" | "existe" | "archivos" | "relacion" }] }. Lo que choca no se aplica
 */
export function aplicar(e, partes) {
  const r = intentar(e, partes), siguen = new Set(r.choques.filter((c) => c.parte.clase === "bases" && c.parte.quitado).map((c) => c.parte.id)); // si la base se queda, sus preguntas también
  const suyas = partes.filter((p) => p.clase === "variables" && siguen.has(p.quitado?.base)), sobran = suyas.length ? suyas : sinRelacion({ ...e, ...r.cambio }, partes.filter((p) => !r.choques.some((c) => c.parte === p && !c.campo)));
  if (!sobran.length) return r;
  const { cambio, choques } = aplicar(e, partes.filter((p) => !sobran.includes(p)));
  return { cambio, choques: [...choques, ...sobran.map((parte) => ({ parte, motivo: "relacion" }))] };
}
/** Las partes que dejarían una pregunta sin su base, o una base sin la pregunta que la une. */
function sinRelacion(x, partes) {
  const bases = new Set((x.bases ?? []).map((b) => b.id)), hay = new Set(x.variables.map((v) => v.id)), de = (clase, f) => partes.filter((p) => p.clase === clase && f(p));
  return [...new Set([
    ...x.variables.filter((v) => v.base && !bases.has(v.base)).flatMap((v) => [...de("variables", (p) => p.nuevo && p.id === v.id), ...de("bases", (p) => p.quitado && p.id === v.base)]),
    ...(x.bases ?? []).filter((b) => !hay.has(b.liga)).flatMap((b) => [...de("variables", (p) => (p.quitado && p.id === b.liga) || p.de === b.liga), ...de("bases", (p) => p.id === b.id && (p.nuevo || p.campos?.liga))]),
  ])];
}
function intentar(e, partes) {
  const cambio = {}, choques = [], de = (k) => cambio[k] ?? e[k] ?? (DECISIONES.includes(k) ? {} : []);
  const poner = (x, p, avisar) => {
    const y = { ...x };
    for (const [k, c] of Object.entries(p.campos)) {
      if (igual(x[k], c.despues)) continue; // ya está así
      if (!igual(x[k], c.antes)) { avisar(k, x[k]); continue; }
      if (tiene(c, "despues")) y[k] = c.despues; else delete y[k];
    }
    return y;
  };
  for (const p of partes) {
    const choca = (motivo, campo, hoy) => choques.push({ parte: p, motivo, ...(campo && { campo }), hoy });
    if (p.clase === "estudio") { const x = Object.fromEntries(SUELTOS.map((k) => [k, k in cambio ? cambio[k] : e[k]])), y = poner(x, p, (k, hoy) => choca("cambio", k, hoy)); for (const k of SUELTOS) if (!igual(x[k], y[k])) cambio[k] = y[k]; continue; }
    if (DECISIONES.includes(p.clase)) { const m = de(p.clase), y = poner({ decision: m[p.id] }, p, (k, hoy) => choca("cambio", k, hoy)).decision; if (!igual(m[p.id], y)) { cambio[p.clase] = { ...m }; if (y === undefined) delete cambio[p.clase][p.id]; else cambio[p.clase][p.id] = y; } continue; }
    if (p.clase === "orden") { // los que no estaban se quedan detrás del que tenían delante
      const l = de(p.id), hay = p.despues.filter((id) => l.some((x) => x.id === id)), hoy = l.map((x) => x.id).filter((id) => hay.includes(id)); if (igual(hoy, hay)) continue;
      if (!igual(hoy, p.antes.filter((id) => hay.includes(id)))) { choca("cambio", "orden", hoy); continue; }
      const cola = [...hay]; cambio[p.id] = l.map((x) => (hay.includes(x.id) ? l.find((y) => y.id === cola[0] && cola.shift()) : x)); continue;
    }
    const l = de(p.clase), id = nombreDeHoy(e, p.clase, p.de ?? p.id), i = l.findIndex((x) => x.id === id || x.id === p.id);
    if (p.nuevo) { if (i < 0) cambio[p.clase] = p.lugar >= 0 && p.lugar < l.length ? [...l.slice(0, p.lugar), p.nuevo, ...l.slice(p.lugar)] : [...l, p.nuevo]; else if (!igual(comparable(p.clase, l[i]), comparable(p.clase, p.nuevo))) choca("existe", null, l[i]); continue; }
    if (i < 0) { if (!p.quitado) choca("falta"); continue; }
    if (p.quitado) { if (p.clase === "bases" && l[i].fuentes.length) choca("archivos"); else if (igual(comparable(p.clase, { ...l[i], id: p.id }), comparable(p.clase, p.quitado))) cambio[p.clase] = l.filter((_, j) => j !== i); else choca("cambio", null, l[i]); continue; }
    const y = poner(l[i], p, (k, hoy) => choca("cambio", k, hoy)); if (p.de && l[i].id === p.de) y.id = p.id;
    if (!igual(y, l[i])) cambio[p.clase] = l.map((x, j) => (j === i ? y : x));
  }
  if (cambio.control) Object.assign(cambio, sinSobrantes({ ...e, ...cambio })); // una pregunta abierta que se retira no deja respuestas guardadas
  return { cambio, choques };
}

// ---------- Registro ----------
export const cambiosDe = (e) => e.cambios ?? [];
/** Agrega un cambio. sigue: true si continúa el anterior, como al escribir un nombre letra por letra. */
export function anotar(e, antes, despues, { id, fecha, autor, texto: t, motivo, sigue, deshace, solicitud }) {
  const l = cambiosDe(e), u = l.at(-1), junto = sigue && u && u.autor === limpio(autor) && !u.deshace && !u.solicitud ? u : null;
  const partes = diferencia(junto ? { ...antes, ...aplicar({ ...antes, cambios: [] }, invertir(junto.partes)).cambio } : antes, despues);
  if (junto) return partes.length ? [...l.slice(0, -1), { ...junto, fecha, partes }] : l.slice(0, -1); // volvió a como estaba
  return partes.length ? [...l, { id, fecha, autor: limpio(autor), ...(limpio(t) && { texto: limpio(t) }), ...(limpio(motivo) && { motivo: limpio(motivo) }), partes, ...(deshace && { deshace }), ...(solicitud && { solicitud }) }] : l;
}
const enOrden = (l) => [...l].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const juntar = (a = [], b = []) => { const m = new Map(a.map((x) => [x.id, x])); for (const x of b) if (!m.has(x.id)) m.set(x.id, x); return enOrden([...m.values()]); };

// ---------- Solicitudes ----------
export const solicitudesDe = (e) => e.solicitudes ?? [];
export const faltaEnSolicitud = (x) => (!limpio(x.autor) ? "Falta la persona que propone" : !limpio(x.motivo) ? "Falta el motivo" : !x.partes?.length ? "No hay ningún cambio" : "");
export const faltaParaDecidir = (accion, x) => (!limpio(x.autor) ? "Falta la persona que decide" : accion === "rechazar" && !limpio(x.motivo) ? "Falta el motivo" : "");
/** En qué quedó: { estado: "pendiente" | "aceptada" | "rechazada" | "retirada" | "desacuerdo", paso }. Hay desacuerdo si dos personas decidieron distinto sin saberlo. */
export function estadoDe(s) {
  const pasos = enOrden(s.pasos ?? []), siguen = new Set(pasos.map((p) => p.sobre)), finales = pasos.filter((p) => !siguen.has(p.id)); if (!finales.length) return { estado: "pendiente", paso: null };
  if (new Set(finales.map((p) => p.accion)).size > 1) return { estado: "desacuerdo", paso: finales.at(-1), pasos: finales };
  return { estado: { aceptar: "aceptada", rechazar: "rechazada", retirar: "retirada", reabrir: "pendiente" }[finales[0].accion], paso: finales[0] };
}
export const proponer = (e, s) => [...solicitudesDe(e), { id: s.id, fecha: s.fecha, autor: limpio(s.autor), texto: limpio(s.texto), motivo: limpio(s.motivo), partes: s.partes, pasos: [] }];
/** Anota una decisión. Un desacuerdo se cierra decidiendo otra vez: el paso nuevo va sobre todos los que quedaron sueltos. */
export function decidir(e, id, { accion, ...x }) {
  return solicitudesDe(e).map((s) => {
    if (s.id !== id) return s;
    const { paso, pasos: sueltos } = estadoDe(s), cierra = (sueltos ?? []).filter((p) => p !== paso).map((p, i) => ({ id: `${x.id}.${i + 1}`, fecha: x.fecha, autor: limpio(x.autor), accion, sobre: p.id }));
    return { ...s, pasos: [...(s.pasos ?? []), ...cierra, { id: x.id, fecha: x.fecha, autor: limpio(x.autor), accion, ...(limpio(x.motivo) && { motivo: limpio(x.motivo) }), sobre: paso?.id ?? null }] };
  });
}

/** Lo que trae otra copia del estudio: sus solicitudes, las decisiones sobre ellas y los cambios que hizo en el estándar, que entran como solicitudes. No aplica nada. */
export function traer(e, otra) {
  const mios = new Set(cambiosDe(e).map((c) => c.id)), hay = new Map(solicitudesDe(e).map((s) => [s.id, s])), deEstandar = (p) => !DECISIONES.includes(p.clase); let decisiones = 0;
  const vistas = new Set([...hay.keys(), ...solicitudesDe(otra).map((s) => s.id)]), mioDe = (id) => mios.has(id) || Boolean(cambiosDe(otra).some((c) => c.id === id && c.solicitud && cambioDe(e, { id: c.solicitud })));
  // Solo lo que sigue en pie en la otra copia. Un cambio que se deshizo no se propone. El que lo deshizo, solo si esta copia tiene lo deshecho
  const propuestos = enOrden(cambiosDe(otra).filter((c) => !mios.has(c.id) && !vistas.has(`c.${c.id}`) && !(c.solicitud && vistas.has(c.solicitud)) && c.partes.some(deEstandar) && enPie(otra, c) && (!c.deshace || mioDe(c.deshace))));
  const unidas = juntar(solicitudesDe(e), solicitudesDe(otra)).map((s) => { const x = hay.get(s.id), y = solicitudesDe(otra).find((z) => z.id === s.id); if (!x || !y) return s; const pasos = juntar(x.pasos, y.pasos); decisiones += pasos.length - (x.pasos ?? []).length; return pasos.length === (x.pasos ?? []).length ? x : { ...x, pasos }; });
  const nuevas = propuestos.map((c) => ({ id: `c.${c.id}`, fecha: c.fecha, autor: c.autor, texto: c.texto ?? "", motivo: c.motivo ?? "", partes: c.partes.filter(deEstandar), pasos: [] }));
  return { solicitudes: enOrden([...unidas, ...nuevas]), resumen: { solicitudes: unidas.length - hay.size, cambios: nuevas.length, decisiones } };
}

/** El historial de las dos copias en lo que toca a los datos. Lo del estándar entra como solicitud y se anota al aceptarla. */
export const unirRetiros = (e, otra) => juntar(cambiosDe(e), cambiosDe(otra).map((c) => ({ ...c, partes: c.partes.filter((p) => DECISIONES.includes(p.clase)) })).filter((c) => c.partes.length));

// ---------- Lo que hace una persona ----------
// Cada función devuelve lo que se guarda en el estudio. firma: { id, fecha, autor, motivo? }
const conCambio = (e, cambio, x) => { const cambios = anotar(e, e, { ...e, ...cambio }, x); return { ...cambio, ...(cambios.length && { cambios }) }; };
export const nombrePropio = (s) => limpio(s) || "Sin nombre";
/** Acepta y aplica. Lo que choca con lo que hay hoy no se aplica. */
export function aceptar(e, id, firma) {
  const s = solicitudesDe(e).find((x) => x.id === id);
  return { ...conCambio(e, aplicar(e, s.partes).cambio, { ...firma, texto: s.texto, solicitud: id }), solicitudes: decidir(e, id, { ...firma, id: `p.${firma.id}`, accion: "aceptar" }) };
}
/** Un cambio de esta copia que sigue en pie: nadie lo deshizo. */
const enPie = (e, c) => { const d = cambiosDe(e).filter((x) => x.deshace === c.id); return !d.some((x) => enPie(e, x)); };
/** El cambio que trajo una solicitud a esta copia, si lo hay: el que se hizo al aceptarla o el que ya tenía quien la propuso. */
const cambioDe = (e, s) => cambiosDe(e).findLast((c) => c.solicitud === s.id && enPie(e, c)) ?? cambiosDe(e).find((c) => `c.${c.id}` === s.id && enPie(e, c)) ?? null;
/** Lo que esta copia todavía no refleja de una decisión tomada en otra: "aplicar", "retirar" o "". */
export function porReflejar(e, s) {
  const { estado } = estadoDe(s), c = cambioDe(e, s);
  if (estado === "aceptada") return !c && !cambiosDe(e).some((x) => x.solicitud === s.id) && !vacio(aplicar(e, s.partes).cambio) ? "aplicar" : "";
  return estado === "rechazada" && c && !vacio(aplicar(e, invertir(c.partes)).cambio) ? "retirar" : "";
}
export const reflejar = (e, id, firma) => { const s = solicitudesDe(e).find((x) => x.id === id); return porReflejar(e, s) === "aplicar" ? conCambio(e, aplicar(e, s.partes).cambio, { ...firma, texto: s.texto, solicitud: id }) : volverAtras(e, cambioDe(e, s).id, firma); };
/** Devuelve lo que un cambio movió, sin tocar lo que cambió después. */
export function volverAtras(e, id, firma) { const c = cambiosDe(e).find((x) => x.id === id); return conCambio(e, aplicar(e, invertir(c.partes)).cambio, { ...firma, deshace: id }); }
/** "" si un cambio se puede devolver, o el motivo por el que no. */
export function impideVolver(e, c) { if (!enPie(e, c)) return "Ya se deshizo"; const { cambio, choques } = aplicar(e, invertir(c.partes)); return !vacio(cambio) ? "" : choques.some((x) => x.motivo === "archivos") ? "Tiene un archivo cargado. Se quita desde Bases" : choques.length ? "Se cambió otra vez después" : "El estudio ya está así"; }
/** Retira un cambio hecho en esta copia y lo deja como solicitud, para que otra persona decida. */
export function pasarASolicitud(e, id, firma) {
  const c = cambiosDe(e).find((x) => x.id === id), partes = c.partes.filter((p) => !DECISIONES.includes(p.clase)), s = { id: `s.${firma.id}`, fecha: firma.fecha, autor: firma.autor, texto: c.texto ?? "", motivo: firma.motivo, partes };
  return { ...volverAtras(e, id, firma), solicitudes: proponer(e, s) };
}
/** Las solicitudes que piden algo a alguien, de la más antigua a la más reciente. */
export const porDecidir = (e) => solicitudesDe(e).filter((s) => ["pendiente", "desacuerdo"].includes(estadoDe(s).estado) || porReflejar(e, s));

// ---------- Efecto ----------
const pregunta = (v) => texto([v.pregunta, v.ayuda, v.clase, v.opciones, v.minimo, v.maximo, v.decimales, v.hastaHoy, v.tope, v.mensaje, v.si, v.ademas, v.abren, v.seccion, v.segun, v.cifras, v.prefijo, v.auto, v.idiomas]);
/**
 * Qué pasaría en el formulario, las cifras y la definición, antes de aceptar.
 * @returns { choques, errores: [texto], cifras: [{ indicador, nombre, medicion, antes, despues, unidad, deja?, alcanza? }], formulario: { nuevas, quitadas, cambian: [variable], otros }, definicion: [indicador] }
 */
export function efecto(e, partes, orden = null) {
  const { cambio, choques } = aplicar(e, partes), x = { ...e, ...cambio }, antes = new Set(validarEstandar(e).map((y) => y.texto)), errores = validarEstandar(x).map((y) => y.texto).filter((t) => !antes.has(t));
  const o1 = orden ?? (impiden(e).length ? null : ordenar(e)), o2 = impiden(x).length ? null : ordenar(x), cifras = [];
  const una = (y, o, id, m) => { const i = y.indicadores.find((z) => z.id === id); return i && o && !faltaEn(y, i) ? calcular(conIndicador(y, id), o, m).cifra : null; };
  const nombres = new Map(partes.filter((p) => p.clase === "indicadores" && p.de).map((p) => [p.de, p.id])), ids = [...new Set([...e.indicadores.map((i) => i.id), ...x.indicadores.map((i) => i.id).filter((id) => ![...nombres.values()].includes(id))])];
  for (const id of ids) for (const m of medicionesConDatos(e)) {
    const hoy = e.indicadores.find((i) => i.id === id), luego = x.indicadores.find((i) => i.id === (nombres.get(id) ?? id)), antes = una(e, o1, id, m.id), despues = luego ? una(x, o2, luego.id, m.id) : null, l1 = hoy?.meta != null && antes !== null && llega(hoy, antes), l2 = luego?.meta != null && despues !== null && llega(luego, despues);
    if ((antes === null) !== (despues === null) || Math.abs((antes ?? 0) - (despues ?? 0)) > 1e-9 || l1 !== l2) cifras.push({ indicador: id, nombre: nombreIndicador(luego ?? hoy), medicion: m.id, antes, despues, porcentaje: esPct(luego ?? hoy), ...(l1 && !l2 && { deja: true }), ...(!l1 && l2 && { alcanza: true }) });
  }
  const a = enFormulario(e), b = enFormulario(x), pasa = new Map(partes.filter((p) => p.clase === "variables" && p.de).map((p) => [p.id, p.de])), previa = (v) => a.find((y) => y.id === (pasa.get(v.id) ?? v.id));
  const formulario = { nuevas: b.filter((v) => !previa(v)), quitadas: a.filter((v) => !b.some((y) => previa(y) === v)), cambian: b.filter((v) => previa(v) && (pasa.has(v.id) || pregunta(previa(v)) !== pregunta(v))), otros: ["secciones", "repeticiones", "control", "idiomas"].some((k) => k in cambio && !igual(cambio[k], e[k])) || partes.some((p) => p.clase === "orden" && p.id === "variables") };
  const definicion = e.fijada ? x.indicadores.filter((i) => texto(cambiosDesdeFijada(x, i)) !== texto(e.indicadores.some((y) => y.id === i.id) ? cambiosDesdeFijada(e, e.indicadores.find((y) => y.id === i.id)) : [])).map((i) => i.id) : [];
  return { cambio, choques, errores, cifras, formulario, definicion };
}

/** Los cambios y las solicitudes que tocan un elemento, del más reciente al primero, aunque haya cambiado de nombre. Llega hasta que se creó: otro elemento pudo llevar antes el mismo nombre de columna. */
export function historiaDe(e, clase, id) {
  const ids = new Set([id]), cambios = []; let hoy = id, creado = null, desde = "";
  for (const c of cambiosDe(e).toReversed()) {
    const p = c.partes.find((x) => x.clase === clase && x.id === hoy); if (!p) continue;
    if (creado && !(p.quitado && igual(p.quitado, creado))) break; // se creó ahí, salvo que solo volviera tras retirarlo
    creado = null; cambios.push(c);
    if (p.de) ids.add(hoy = p.de); else if (p.nuevo) { creado = p.nuevo; desde = c.fecha; } else desde = "";
  }
  return { cambios, solicitudes: solicitudesDe(e).filter((x) => (!creado || x.fecha >= desde) && x.partes.some((p) => p.clase === clase && (ids.has(p.id) || ids.has(p.de)))).toReversed() };
}
