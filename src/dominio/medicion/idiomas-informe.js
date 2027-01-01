// Los informes en inglés: qué textos hay que traducir además de los del formulario, y el estudio preparado para armarlos. Funciones puras.
//
// Los nombres de indicadores y variables guardan su traducción como las preguntas: x.idiomas = { en: { nombre: { texto, de } } }.
// Los demás textos, en estudio.informe.idiomas = { en: { clave: { texto, de } } }. "de" es el español que se tradujo: si cambia, la traducción queda por revisar.
import { traductor, ABRE, CIERRA, LISTO, fijoEnIngles } from "../../textos/traductor.js";
import { limpio } from "../util.js";
import { MEDICIONES, enRegistro, nombreVariable } from "./estandar.js";
import { gruposDe } from "./indicador.js";
import { textosDe as textosDelFormulario, traducir, traduccion } from "./idiomas.js";
import { CON_CITAS, TEXTOS, USA, cambiosDesdeInforme as cambiosEnEspanol, comentarioDe, incluidos, partesFuera, registrarInforme as registrarEnEspanol, textosDe } from "./informe.js";
import { abiertasUsadas, respuestasPosibles } from "./informe-abiertas.js";
import { ordenar } from "./ordenar.js";
import { claveDePregunta, comentarioDePregunta, preguntasEnInforme } from "./informe-preguntas.js";
import { imagenesDelEquipo } from "./imagenes.js";
import { portadaDe } from "./portada.js";
import { preguntasDeEvaluacion } from "./evaluacion.js";
import { recomendacionesDe } from "./recomendaciones.js";
import { referenciasDe } from "./referencias.js";

export const IDIOMAS_INFORME = [{ codigo: "", nombre: "Español" }, { codigo: "en", nombre: "Inglés" }];
export const idiomaDelInforme = (e) => (e.informe?.idioma === "en" ? "en" : "");
const conLetras = (t) => /\p{L}/u.test(t ?? "");

/** Las respuestas abiertas elegidas, con el texto que sale en el informe. Leer los registros cuesta, y escribir una traducción no los cambia: se guarda la última lectura. */
let leidas = { de: [], l: [] };
function elegidasDe(e) {
  if (!abiertasUsadas(e, true)) return [];
  const de = [e.fuentes, e.variables, e.control, e.valores, e.repetidos, e.mantenidos, e.padron, e.bases, e.sueltos, e.retirados, e.conservados, e.indicadores, e.informe.abiertas]; if (leidas.de.length && de.every((x, i) => x === leidas.de[i])) return leidas.l;
  leidas = { de, l: respuestasPosibles(e, ordenar(e), MEDICIONES).filter((q) => q.citas.length || q.todas) }; return leidas.l;
}
/**
 * Textos que usa un informe y no están en el formulario: [{ id, lugar, texto, largo, citas, x, campo, poner(estudio, codigo, traducción, de) → estudio }].
 * Tienen la misma forma que los del formulario. @param archivo limita los textos del equipo a los que lleva ese archivo
 */
export function textosDeInforme(e, archivo = "word") {
  const out = [], van = new Set(), i18n = e.informe?.idiomas ?? {};
  const anadir = (id, lugar, crudo, x, campo, donde, otros) => { const texto = String(crudo ?? "").trim(); if (conLetras(texto) && !van.has(id)) { van.add(id); out.push({ id, lugar, texto, x, campo, ...otros, poner: (y, l, t, de = texto) => donde((z) => traducir(z, l, campo, t, de))(y) }); } };
  const enLista = (lista, id, f) => (y) => ({ ...y, [lista]: y[lista].map((z) => (z.id === id ? f(z) : z)) });
  // Un texto suelto se guarda en el informe. traducir() espera { idiomas: { en: { campo } } }, que es la forma del informe mismo
  const suelto = (id, lugar, texto, otros) => anadir(id, lugar, texto, { idiomas: i18n }, id, (f) => (y) => { const { idiomas } = f({ idiomas: y.informe?.idiomas ?? {} }), { idiomas: _, ...resto } = y.informe ?? {}; return { ...y, informe: { ...resto, ...(idiomas && { idiomas }) } }; }, otros);
  suelto("nombre", "Nombre del estudio", e.nombre); suelto("uno", "Unidad, en singular", e.uno); suelto("varios", "Unidad, en plural", e.varios); for (const b of e.bases ?? []) { suelto(`base.${b.id}`, "Base relacionada", b.nombre); suelto(`base.${b.id}.uno`, `Unidad de ${b.nombre}, en singular`, b.uno); suelto(`base.${b.id}.varios`, `Unidad de ${b.nombre}, en plural`, b.varios); }
  for (const i of incluidos(e)) anadir(`${i.id}/indicador`, "Indicador", i.nombre, i, "nombre", (f) => enLista("indicadores", i.id, f));
  for (const v of enRegistro(e)) for (const [campo, lugar] of [["nombre", "Nombre de variable"], ["unidad", "Unidad de medida"]]) anadir(`${v.id}/${campo}`, lugar, v[campo], v, campo, (f) => enLista("variables", v.id, f));
  for (const g of gruposDe(e)) suelto(`grupo:${g}`, "Grupo", g);
  for (const f of e.fuentes) suelto(`fuente:${f.id}`, "Fuente", f.nombre);
  for (const p of e.pedidos ?? []) if (!p.fuente) suelto(`pedido:${p.id}`, "Fuente prevista", p.nombre);
  for (const m of MEDICIONES) suelto(`periodo:${m.id}`, `Fecha de ${m.nombre.toLowerCase()}`, e.periodos?.[m.id]);
  const p = portadaDe(e); if (archivo !== "seguimiento") { suelto("portada:entregable", "Entregable", p.entregable); suelto("portada:elaborado", "Elaborado por", p.elaborado); suelto("portada:encargo", "Preparado para", p.encargo); }
  const t = textosDe(e), usa = USA[archivo] ?? [];
  for (const { id, nombre } of TEXTOS) if (usa.includes(id)) { if (id === "comentario") { for (const i of incluidos(e)) suelto(`comentario:${i.id}`, `${nombre}: ${i.nombre}`, comentarioDe(e, i.id), { largo: true, citas: true }); for (const v of preguntasEnInforme(e)) suelto(`comentario:${claveDePregunta(v.id)}`, `Comentario de la pregunta: ${nombreVariable(v)}`, comentarioDePregunta(e, v.id), { largo: true, citas: true }); } else suelto(`texto:${id}`, nombre, t[id], { largo: true, citas: CON_CITAS.has(id) }); }
  if (archivo === "seguimiento") return out;
  for (const r of recomendacionesDe(e)) { suelto(`recomendacion:${r.id}:texto`, "Recomendación", r.texto, { largo: true, citas: true }); suelto(`recomendacion:${r.id}:dirigida`, "Dirigida a", r.dirigida); suelto(`recomendacion:${r.id}:plazo`, "Plazo", r.plazo); }
  if (["word", "presentacion", "lectura"].includes(archivo)) for (const q of preguntasDeEvaluacion(e)) { suelto(`evaluacion:${q.id}:texto`, "Pregunta de evaluación", q.texto); suelto(`evaluacion:${q.id}:respuesta`, "Respuesta", q.respuesta, { largo: true, citas: true }); }
  for (const r of referenciasDe(e)) suelto(`referencia:${r.id}`, "Fuente de una referencia", r.fuente);
  if (["word", "lectura"].includes(archivo)) for (const n of e.notas ?? []) { suelto(`nota:${n.id}:texto`, "Nota cualitativa", n.texto, { largo: true }); suelto(`nota:${n.id}:fuente`, "Fuente de una nota", n.fuente); }
  if (["word", "presentacion", "lectura"].includes(archivo) && !partesFuera(e, archivo).includes("abiertas")) for (const q of elegidasDe(e)) for (const k of q.citas) suelto(`abierta:${q.id}:${k}`, `Respuesta a "${q.pregunta}"`, q.textos.find((t) => t.k === k).texto, { largo: true });
  if (["word", "presentacion"].includes(archivo)) for (const x of imagenesDelEquipo(e)) { suelto(`imagen:${x.id}:titulo`, "Título de una imagen", x.titulo); suelto(`imagen:${x.id}:fuente`, "Fuente de una imagen", x.fuente); }
  return out;
}
/** Textos del formulario que se ven en un informe. Las ayudas y los avisos no salen. */
export const delFormulario = (e) => textosDelFormulario(e).filter((t) => ["pregunta", "rotulo", "nombre"].includes(t.campo) && (t.lugar === "Dato de control" ? Boolean(e.informe?.abiertas?.[t.id.split("/")[0]]) : !/consentimiento|control/i.test(t.lugar)));
const vigente = (t, l) => { const x = traduccion(t, l); return x.texto || fijoEnIngles(t.texto) || ""; };
/** Lo que falta traducir para un informe: { formulario, informe, revisar }, en cantidad de textos. Una palabra corriente, como "hogares", ya viene traducida. */
export function faltaTraducir(e, l, archivo) {
  const a = delFormulario(e), b = textosDeInforme(e, archivo), faltan = (ts) => ts.filter((t) => !vigente(t, l)).length;
  return { formulario: faltan(a), informe: faltan(b), revisar: [...a, ...b].filter((t) => traduccion(t, l).estado === "revisar").length };
}

/** Con qué traducciones se hizo un archivo. Vacío si va en español. "impreso" es el mismo informe del Word. */
const huellaDeIdioma = (e, archivo) => { const l = idiomaDelInforme(e); return l && JSON.stringify([...delFormulario(e), ...textosDeInforme(e, archivo === "impreso" ? "word" : archivo)].map((t) => [t.id, vigente(t, l)])); };
/** La constancia de un archivo generado, con su idioma. */
export const registrarInforme = (e, archivo, fecha) => { const y = registrarEnEspanol(e, archivo, fecha), l = idiomaDelInforme(e); return l ? { ...y, [archivo]: { ...y[archivo], idioma: l, traducciones: huellaDeIdioma(e, archivo) } } : y; };
/** Qué cambió desde que se generó, también el idioma o sus traducciones. */
export function cambiosDesdeInforme(e, archivo) {
  const x = e.informe?.[archivo], l = idiomaDelInforme(e); if (!x) return [];
  return [...cambiosEnEspanol(e, archivo), ...((x.idioma ?? "") !== l ? ["el idioma"] : l && x.traducciones !== huellaDeIdioma(e, archivo) ? ["las traducciones"] : [])];
}

const ORACIONES = /(?<=[.?!])(?=\s)/; // solo separa donde sigue un espacio: "83.3" y "ejemplo.org" quedan enteros
const marcar = (t, abre = ABRE) => (conLetras(t) ? `${abre}${t}${CIERRA}` : t);
/** Un texto del equipo, por oraciones, para que se pueda repartir en páginas. Lo que va entre llaves es una cita: queda fuera de las marcas y su cifra se traduce aparte. */
const texto = (t, abre) => String(t).split(/(\{[^{}\n]+\})/).map((x) => (/^\{.*\}$/.test(x) ? x : x.split("\n").map((l) => l.split(ORACIONES).map((o) => { const [, a, b, c] = /^(\s*)(.*?)(\s*)$/s.exec(o); return a + marcar(b, abre) + c; }).join("")).join("\n"))).join("");

/**
 * El estudio con cada texto del equipo entre marcas y la función que pasa todo al inglés. Se calcula igual que en español: las marcas no cambian ninguna cifra.
 * @returns { estudio, traducir } No sirve para guardarlo.
 */
export function paraInforme(e, l = "en") {
  const propios = new Map(), poner = (t) => { const x = vigente(t, l); if (x) propios.set(limpio(t.texto).toLowerCase(), x); };
  const rows = textosDeInforme(e, "word"), porId = new Map(rows.map((t) => [t.id, t])); textosDelFormulario(e).forEach(poner); rows.filter((t) => !t.largo).forEach(poner);
  const m = (t) => (typeof t === "string" ? marcar(t) : t), con = (x, ...campos) => ({ ...x, ...Object.fromEntries(campos.filter((c) => x[c]).map((c) => [c, m(x[c])])) });
  // Un texto largo se cambia aquí por su versión en inglés. Si falta, sigue en español
  const largo = (id, t) => { const r = porId.get(id), x = r && traduccion(r, l).texto; return x ? texto(x, LISTO) : texto(t ?? "", ABRE); };
  const pregunta = (v) => ({ ...con(v, "nombre", "pregunta", "unidad"), ...(v.opciones && { opciones: v.opciones.map((o) => con(o, "rotulo")) }) });
  const definicion = (d) => ({ ...d, ...(d.variables && { variables: d.variables.map(pregunta) }), ...(d.indicadores && { indicadores: d.indicadores.map((i) => con(i, "nombre", "origen")) }), ...(d.secciones && { secciones: d.secciones.map((s) => con(s, "nombre")) }), ...(d.bases && { bases: d.bases.map((b) => con(b, "nombre", "uno", "varios")) }), ...(d.repeticiones && { repeticiones: d.repeticiones.map((r) => ({ ...con(r, "uno", "varios"), preguntas: r.preguntas.map(pregunta) })) }) });
  const marcadas = Object.fromEntries(rows.filter((t) => t.id.startsWith("abierta:")).map((t) => { const x = traduccion(t, l).texto; return [t.id.split(":").at(-1), x ? marcar(x, LISTO) : marcar(t.texto)]; }));
  const inf = e.informe ?? {}, lista = (k, f) => (Array.isArray(inf[k]) ? { [k]: inf[k].map(f) } : {}), x = definicion(con(e, "nombre", "uno", "varios", "revisor"));
  const estudio = { ...x, ...(e.indicador && { indicador: x.indicadores.find((i) => i.id === e.indicador.id) }),
    padron: e.padron.map((p) => con(p, "grupo")), fuentes: e.fuentes.map((f) => con(f, "nombre")), ...(e.pedidos && { pedidos: e.pedidos.map((p) => con(p, "nombre", "responsable")) }),
    ...(e.periodos && { periodos: Object.fromEntries(Object.entries(e.periodos).map(([k, t]) => [k, m(t)])) }), ...(e.fijada && { fijada: definicion(e.fijada) }),
    ...(e.notas && { notas: e.notas.map((n) => ({ ...n, texto: largo(`nota:${n.id}:texto`, n.texto), fuente: m(n.fuente) })) }),
    ...(e.informadas && { informadas: e.informadas.map((y) => ({ ...con(y, "documento"), ...(y.estado && { estado: { ...y.estado, definicion: definicion(y.estado.definicion) } }) })) }),
    ...(e.fijados && { fijados: Object.fromEntries(Object.entries(e.fijados).map(([k, h]) => [k, Array.isArray(h) ? h.map((y) => con(y, "motivo", "autor")) : h])) }),
    ...(e.control && { control: e.control.map((c) => con(c, "pregunta")) }),
    informe: { ...inf, ...(inf.abiertas && { marcadas }), textos: Object.fromEntries(Object.entries(inf.textos ?? {}).map(([k, t]) => [k, k === "comentario" ? largo(`comentario:${e.indicadores[0]?.id}`, t) : largo(`texto:${k}`, t)])),
      ...(inf.comentarios && { comentarios: Object.fromEntries(Object.entries(inf.comentarios).map(([k, t]) => [k, largo(`comentario:${k}`, t)])) }),
      ...(inf.portada && { portada: con(inf.portada, "entregable", "elaborado", "encargo") }),
      ...(inf.aspecto?.nombre && { aspecto: { ...inf.aspecto, nombre: marcar(inf.aspecto.nombre, LISTO) } }), // el nombre de una institución no se traduce
      ...lista("recomendaciones", (r) => ({ ...con(r, "dirigida", "plazo"), texto: largo(`recomendacion:${r.id}:texto`, limpio(r.texto)) })), ...lista("evaluacion", (q) => ({ ...con(q, "texto"), respuesta: largo(`evaluacion:${q.id}:respuesta`, q.respuesta) })),
      ...lista("referencias", (r) => con(r, "fuente")), ...lista("imagenes", (y) => con(y, "titulo", "fuente")) } };
  return { estudio, traducir: traductor(propios) };
}
