// El formulario en otros idiomas. Funciones puras.
//
// estudio.idiomas = [{ codigo: "qu", nombre: "Quechua" }]. El español va siempre y con él se calcula.
// Cada traducción va junto a su texto: x.idiomas = { qu: { campo: { texto, de } } }, donde x es una variable, una opción, una sección o una regla, y "de" es el español que se tradujo. de: null si el texto es el original: llegó en un formulario que no estaba en español, y no queda por revisar.
// Si el español cambia después, la traducción queda por revisar. Un texto sin traducir sale en español.
import { clave, limpio } from "../util.js";
import { sinPreguntar, codigosSinDato, enFormulario, nombreVariable, seccionDe } from "./estandar.js";
import { enSuLugar } from "./control.js";
import { enUso } from "./repeticiones.js";
import { AVISOS, avisosEnUso, formatoDe, partesPerdidas } from "./avisos.js";
import { laQuePide } from "./especificar.js";
import { mensajeDe, reglasDeFechas, reglasDePorcentaje, vigentes } from "./reglas.js";

export const PRINCIPAL = "Español (es)";
export const LENGUAS = [["qu", "Quechua"], ["ay", "Aimara"], ["cni", "Asháninka"], ["agr", "Awajún"], ["shp", "Shipibo-konibo"], ["en", "Inglés"], ["fr", "Francés"], ["pt", "Portugués"]].map(([codigo, nombre]) => ({ codigo, nombre }));
export const idiomasDe = (e) => e.idiomas ?? [];
/** El idioma como lo escribe un XLSForm: "Quechua (qu)". */
export const enKobo = (l) => `${l.nombre} (${l.codigo})`;
export const leerIdioma = (t) => { const m = /^(.+?)\s*\(([a-z]{2,3}(?:-[a-z]+)?)\)$/i.exec(limpio(t)); if (m) return { nombre: m[1], codigo: m[2].toLowerCase() }; const l = LENGUAS.find((x) => [x.nombre, ...(EN_INGLES[x.codigo] ?? [])].some((n) => clave(n) === clave(t))); return l ? { ...l } : ES.test(clave(t)) ? { nombre: "Español", codigo: "es" } : null; };
/** Cómo se llaman esas lenguas en los formularios hechos en inglés. */
const EN_INGLES = { en: ["English"], fr: ["French", "Français"], pt: ["Portuguese", "Português"], ay: ["Aymara"], qu: ["Kichwa"] }, ES = /^(espanol|castellano|spanish)/;

/** Copia de x con una traducción puesta o, con texto vacío, retirada. */
export function traducir(x, l, campo, texto, de) {
  const { idiomas: antes = {}, ...y } = x, { [l]: mios = {}, ...otros } = antes, { [campo]: _, ...resto } = mios;
  const n = { ...resto, ...(limpio(texto) && { [campo]: { texto, de } }) }, idiomas = { ...otros, ...(Object.keys(n).length && { [l]: n }) };
  return Object.keys(idiomas).length ? { ...y, idiomas } : y;
}

/** Textos del formulario que se traducen, en el orden en que se preguntan: [{ id, lugar, texto, x, campo, poner(estudio, codigo, traducción, de) → estudio }]. */
export function textosDe(e) {
  const out = [], vistas = new Set(), en = (lista, id, f) => (y) => ({ ...y, [lista]: y[lista].map((z) => (z.id === id ? f(z) : z)) });
  const anadir = (id, lugar, texto, x, campo, donde) => limpio(texto) && out.push({ id, lugar, texto: limpio(texto), x, campo, poner: (y, l, t, de = limpio(texto)) => donde((z) => traducir(z, l, campo, t, de))(y) });
  const dentroDe = (r, id, f) => en("repeticiones", r.id, (z) => ({ ...z, preguntas: z.preguntas.map((w) => (w.id === id ? f(w) : w)) }));
  const deRepeticion = (r) => { anadir(`${r.id}/uno`, "Lo que se repite", r.uno, r, "uno", (f) => en("repeticiones", r.id, f));
    for (const p of r.preguntas) { for (const [campo, lugar] of [["pregunta", `Pregunta por cada ${limpio(r.uno)}`], ["ayuda", `Ayuda de "${nombreVariable(p)}"`]]) anadir(`${p.id}/${campo}`, lugar, p[campo], p, campo, (f) => dentroDe(r, p.id, f));
      for (const o of p.opciones ?? []) anadir(`${p.id}/${o.valor}`, `Opción de "${nombreVariable(p)}"`, o.rotulo, o, "rotulo", (f) => dentroDe(r, p.id, (z) => ({ ...z, opciones: z.opciones.map((w) => (w.valor === o.valor ? f(w) : w)) }))); } };
  const repite = enUso(e), lugar = enSuLugar(e), deControl = (al, de) => { for (const c of lugar(al, de)) { for (const [campo, lugar] of [["pregunta", "Dato de control"], ["ayuda", "Ayuda de un dato de control"]]) anadir(`${c.id}/${campo}`, lugar, c[campo], c, campo, (f) => en("control", c.id, f));
    for (const o of c.opciones ?? []) anadir(`${c.id}/${o.valor}`, "Opción del consentimiento", o.rotulo, o, "rotulo", (f) => en("control", c.id, (z) => ({ ...z, opciones: z.opciones.map((w) => (w.valor === o.valor ? f(w) : w)) }))); } };
  deControl("inicio");
  for (const v of enFormulario(e).filter((x) => !sinPreguntar(x))) {
    const s = seccionDe(e, v), n = nombreVariable(v);
    if (s && !vistas.has(s)) { vistas.add(s); anadir(`${s.id}/seccion`, "Sección", s.nombre, s, "nombre", (f) => en("secciones", s.id, f)); }
    if (v.clase === "calculada" || v.resume) continue;
    deControl("antes", v.id);
    anadir(`${v.id}/pregunta`, "Pregunta", v.pregunta, v, "pregunta", (f) => en("variables", v.id, f));
    anadir(`${v.id}/ayuda`, `Ayuda de "${n}"`, v.ayuda, v, "ayuda", (f) => en("variables", v.id, f));
    anadir(`${v.id}/mensaje`, `Mensaje de error de "${n}"`, v.mensaje, v, "mensaje", (f) => en("variables", v.id, f));
    for (const o of v.opciones ?? []) anadir(`${v.id}/${o.valor}`, `Opción de "${n}"`, o.rotulo, o, "rotulo", (f) => en("variables", v.id, (z) => ({ ...z, opciones: z.opciones.map((w) => (w.valor === o.valor ? f(w) : w)) })));
    repite.filter((r) => r.veces === v.id).forEach(deRepeticion);
    deControl("tras", v.id);
  }
  deControl("final");
  for (const r of vigentes(e).filter((x) => !x.dePorcentaje && !x.deFechas && x.tipo !== "pertenece")) anadir(`${r.id}/mensaje`, "Mensaje de una regla", mensajeDe(e, r), r, "mensaje", (f) => en("reglas", r.id, f));
  const preguntas = enFormulario(e).filter((v) => !sinPreguntar(v));
  for (const v of preguntas) anadir(`${v.id}/formato`, "Aviso del código", formatoDe({ ...v, formato: "" }), v, "formato", (f) => en("variables", v.id, f));
  for (const k of [...avisosEnUso([...preguntas.filter((v) => !v.resume), ...repite.flatMap((r) => r.preguntas)]), ...(preguntas.some((v) => v.obligatoria || v.clase === "codigo") || repite.length || (e.control ?? []).some((c) => c.obligatorio && c.clase !== "nota") ? ["obligatoria"] : []), ...(reglasDePorcentaje(e).length ? ["parte"] : []), ...(reglasDeFechas(e).length ? ["orden"] : []), ...(preguntas.some(laQuePide) ? ["especifica"] : []), ...([...preguntas, ...repite.flatMap((r) => r.preguntas)].some((v) => v.clase === "entero" && codigosSinDato(v).length) ? ["nosabe"] : []), ...([...preguntas, ...repite.flatMap((r) => r.preguntas)].some((v) => v.clase === "entero" && codigosSinDato(v).length > 1) ? ["noresponde"] : [])]) anadir(`avisos/${k}`, "Aviso de una respuesta", AVISOS[k], e.avisos?.[k] ?? {}, "texto", (f) => (y) => ({ ...y, avisos: { ...y.avisos, [k]: f(y.avisos?.[k] ?? {}) } }));
  return out;
}
/** { texto, estado }: "falta", "incompleta" si perdió una parte entre corchetes, "revisar" si el español cambió después de traducirlo, o "listo". */
export function traduccion(t, l) {
  const x = t.x.idiomas?.[l]?.[t.campo];
  return !x ? { texto: "", estado: "falta" } : { texto: x.texto, estado: partesPerdidas(t.texto, x.texto).length ? "incompleta" : x.de === null || x.de === t.texto ? "listo" : "revisar" };
}
/** Cuántos textos faltan y cuántos están por revisar en un idioma. */
export function avance(e, l) {
  const ts = textosDe(e).map((t) => traduccion(t, l).estado);
  return { total: ts.length, faltan: ts.filter((x) => x === "falta" || x === "incompleta").length, revisar: ts.filter((x) => x === "revisar").length };
}

/** El estudio con sus textos en otro idioma, para mostrarlo o exportarlo. No sirve para guardarlo. */
export function enIdioma(e, l) {
  if (!l || !idiomasDe(e).some((x) => x.codigo === l)) return e;
  const con = (x, ...campos) => ({ ...x, ...Object.fromEntries(campos.map((c) => [c, limpio(x.idiomas?.[l]?.[c]?.texto) || x[c]])) });
  const pregunta = (v) => ({ ...con(v, "pregunta", "ayuda", ...(v.mensaje ? ["mensaje"] : []), ...(v.idiomas?.[l]?.formato ? ["formato"] : [])), ...(v.opciones && { opciones: v.opciones.map((o) => con(o, "rotulo")) }) });
  return { ...e, variables: e.variables.map(pregunta), ...(e.control && { control: e.control.map(pregunta) }), ...(e.repeticiones && { repeticiones: e.repeticiones.map((r) => ({ ...con(r, "uno"), preguntas: r.preguntas.map(pregunta) })) }),
    ...(e.secciones && { secciones: e.secciones.map((s) => con(s, "nombre")) }), ...(e.reglas && { reglas: e.reglas.map((r) => con(r, "mensaje")) }),
    ...(e.avisos && { avisos: Object.fromEntries(Object.keys(e.avisos).map((k) => { const t = limpio(e.avisos[k].idiomas?.[l]?.texto?.texto); return [k, partesPerdidas(AVISOS[k], t).length ? {} : { texto: t }]; })) }) };
}

const COLUMNAS = ["label", "hint", "constraint_message", "required_message"];
/** Hojas de un XLSForm con una columna de texto por idioma. @param hacer función que da las hojas de un estudio */
export function hojasEnIdiomas(e, hacer) {
  const base = hacer(e), ls = idiomasDe(e);
  if (!ls.length) return base;
  const otras = ls.map((l) => hacer(enIdioma(e, l.codigo)));
  return base.map((h, k) => {
    if (h.nombre === "settings") return { ...h, filas: h.filas.map((f, i) => [...f, i ? PRINCIPAL : "default_language"]), anchos: [...h.anchos, 20] };
    const cab = h.filas[0], deTexto = (j) => COLUMNAS.includes(cab[j]);
    return { ...h, filas: h.filas.map((f, i) => f.flatMap((c, j) => (!deTexto(j) ? [c] : i ? [c, ...otras.map((o) => o[k].filas[i][j])] : [`${c}::${PRINCIPAL}`, ...ls.map((l) => `${c}::${enKobo(l)}`)]))), anchos: h.anchos.flatMap((a, j) => (deTexto(j) ? Array(ls.length + 1).fill(a) : [a])) };
  });
}

/** Hoja para quien traduce: una fila por texto y una columna por idioma. */
export const hojaDeTextos = (e) => ({ nombre: "traducciones", anchos: [30, 34, 60, ...idiomasDe(e).map(() => 60)], ajustar: true, filas: [["Elemento", "Lugar", PRINCIPAL, ...idiomasDe(e).map(enKobo)], ...textosDe(e).map((t) => [t.id, t.lugar, t.texto, ...idiomasDe(e).map((l) => traduccion(t, l.codigo).texto)])] });
/** Lee la hoja traducida. Si el español del estudio cambió desde que se entregó, la traducción entra y queda por revisar. { estudio, puestos, sinLugar } */
export function traerTextos(e, filas) {
  const cab = (filas[0] ?? []).map(limpio), columna = (n) => cab.findIndex((c) => clave(c) === clave(n)), ie = columna("Elemento"), it = columna(PRINCIPAL);
  const ls = cab.map((c, j) => ({ j, ...leerIdioma(c) })).filter((l) => l.codigo && l.codigo !== "es");
  if (ie < 0 || it < 0 || !ls.length) throw new Error(`La hoja necesita las columnas "Elemento", "${PRINCIPAL}" y una por idioma, como "Quechua (qu)"`);
  let x = { ...e, idiomas: [...idiomasDe(e), ...ls.filter((l) => !idiomasDe(e).some((y) => y.codigo === l.codigo)).map(({ codigo, nombre }) => ({ codigo, nombre }))] }, puestos = 0, sinLugar = 0;
  const textos = new Map(textosDe(e).map((t) => [t.id, t]));
  for (const f of filas.slice(1)) {
    const t = textos.get(limpio(f[ie])), de = limpio(f[it]);
    if (!t) { if (limpio(f[ie])) sinLugar++; continue; }
    for (const l of ls) { const nuevo = limpio(f[l.j]); if (nuevo && nuevo !== traduccion(t, l.codigo).texto) { x = t.poner(x, l.codigo, nuevo, de); puestos++; } }
  }
  return { estudio: x, puestos, sinLugar };
}
/** Quita un idioma y sus textos en cualquier parte del estudio, también los de preguntas que hoy no entran al formulario y los de los informes. La copia fijada, los datos y las decisiones no se tocan. */
export function retirarIdioma(e, l) {
  const sin = (x) => {
    if (Array.isArray(x)) { const y = x.map(sin); return y.some((z, k) => z !== x[k]) ? y : x; }
    if (!x || typeof x !== "object") return x;
    const y = Object.fromEntries(Object.entries(x).flatMap(([k, z]) => { if (k !== "idiomas" || Array.isArray(z)) return [[k, sin(z)]]; const { [l]: _, ...otros } = z; return Object.keys(otros).length ? [[k, otros]] : []; }));
    return JSON.stringify(y) === JSON.stringify(x) ? x : y;
  };
  return { ...Object.fromEntries(Object.entries(e).map(([k, x]) => [k, APARTE.has(k) ? x : sin(x)])), idiomas: idiomasDe(e).filter((x) => x.codigo !== l) };
}
const APARTE = new Set(["idiomas", "fijada", "fijados", "fuentes", "padron", "valores", "repetidos"]);
