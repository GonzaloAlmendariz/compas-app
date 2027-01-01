// Controles que la app propone para que el formulario no deje entrar un dato mal escrito. Funciones puras.
//
// Salen del texto de la pregunta, de su unidad y de lo que calculan los indicadores. Cada propuesta dice qué añade y por qué, y una persona la acepta o la omite. Ninguna se aplica sola.
// Solo se propone lo que el texto permite afirmar: los días de una semana no pasan de 7. Si alguien ya escribió un límite más cercano, vale el suyo.
import { clave, limpio } from "../util.js";
import { deOtraBase, enFormulario, enLista, esFecha, nombreVariable, validarEstandar, variableDe, variablesDe, vecesDe } from "./estandar.js";
import { enRegla, reglaNueva, reglasDe, vigentes } from "./reglas.js";
import { enUso } from "./repeticiones.js";

/** Cambia una pregunta del registro o de un grupo que se repite. El tope de un número también es el de los resúmenes que cuentan hasta él. */
export function cambiarPregunta(e, id, c) {
  const v = variableDe(e, id); if (!v) return { ...e, repeticiones: e.repeticiones.map((r) => ({ ...r, preguntas: r.preguntas.map((p) => (p.id === id ? { ...p, ...c } : p)) })) };
  const deEl = (x) => c.maximo !== undefined && x.resume?.que === "cumplen" && x.maximo === v.maximo && vecesDe(e, x)?.id === id;
  return { ...e, variables: e.variables.map((x) => (x.id === id ? { ...x, ...c } : deEl(x) ? { ...x, maximo: c.maximo } : x)) };
}

const ANIO = () => new Date().getFullYear();
// [qué dice la pregunta, mínimo, máximo, motivo, firme]. firme: fuera de ahí el dato es imposible, y se propone también sobre un límite puesto a mano que sea mayor
const LIMITES = [
  [/\b(dias?) (a|por|de|en|cada) (la |una |esta |esa )?semana\b|\bdias? (de )?la ultima semana\b|\bultimos 7 dias\b.*\bcuantos dias\b|\bcuantos dias\b.*\b(a|por|en) (la |una )?semana\b|\bcuantos dias\b.*\b(ultima semana|ultimos 7 dias)\b/, 0, 7, "Una semana tiene 7 días", true],
  [/\bcuantos dias\b.*\b(al|por|del|en el|cada|ultimo) (ultimo )?mes\b/, 0, 31, "Un mes tiene 31 días como máximo", true],
  [/\bcuantas horas\b.*\b(al|por|en el|cada|un) dia\b/, 0, 24, "Un día tiene 24 horas", true],
  [/\bcuantas horas\b.*\b(a|por|en|cada) (la |una )?semana\b/, 0, 168, "Una semana tiene 168 horas", true],
  [/\bcuantos meses\b.*\b(al|por|del|en el|cada|ultimo) (ultimo )?ano\b|\bcuantos meses\b.*\bultimos 12 meses\b/, 0, 12, "Un año tiene 12 meses", true],
  [/^¿?(en )?que ano\b/, 1920, ANIO, "Es un año y no pasa del actual"],
  [/\b(que edad|edad (de|del|en anos|cumplida)|cuantos anos( cumplidos)? tiene|anos cumplidos)\b|^edad$/, 0, 110, "Pide una edad en años"],
  [/\bcuant[oa]s (personas|integrantes|miembros)\b.*\b(hogar|vivienda|casa|familia)\b/, 1, 30, "Cuenta a las personas de un hogar"],
  [/\bcuant[oa]s hij[oa]s\b/, 0, 20, "Cuenta los hijos de una persona"],
];
const DE_FABRICA = [100, 9999];
/** Los límites que corresponden a lo que la pregunta cuenta. null si ya los tiene o si el texto no alcanza para saberlo. */
export function limitesDe(v) {
  if (v.clase !== "entero" || esFecha(v) || v.nace || v.resume || v.forma) return null;
  const t = clave(`${v.pregunta} ${v.ayuda ?? ""}`), u = clave(v.unidad ?? ""), fabrica = v.minimo === 0 && DE_FABRICA.includes(v.maximo), de = clave(v.pregunta);
  const [, minimo, tope, motivo, firme] = (/^(%|por ?ciento|porcentaje)$/.test(u) || /\bque porcentaje\b/.test(de) ? [0, 0, 100, "Es un porcentaje", true] : LIMITES.find(([r], k) => r.test(k < 5 ? t : de) && !(k === 6 && u && !/^ano/.test(u)))) ?? [];
  if (minimo === undefined) return null;
  const maximo = typeof tope === "function" ? tope() : tope; if (!(fabrica ? v.maximo !== maximo || v.minimo !== minimo : firme && v.maximo > maximo)) return null;
  const desde = fabrica ? minimo : Math.min(v.minimo, minimo);
  return { tipo: "limites", texto: `Admitir de ${desde} a ${maximo}`, motivo, cambio: { minimo: desde, maximo, ...(v.tramos && { tramos: [desde, ...v.tramos.slice(1).filter((x) => x > desde && x <= maximo)] }) } };
}

const FUTURA = /\b(proxim[oa]s?|vence|vencimiento|caduca|caducidad|programad[oa]s?|prevista?o?s?|planificad[oa]s?|futur[oa]s?|esperad[oa]s?|probable|volvera|sera|hara|termino del contrato|fin del contrato|entregara|plazo|limite|cita)\b/;
const hoyDe = (v) => (esFecha(v) && !v.hastaHoy && v.maximo >= HOY() && !FUTURA.test(clave(`${v.pregunta} ${v.nombre} ${v.ayuda ?? ""}`)) ? { tipo: "hoy", texto: "No admitir una fecha posterior al día del registro", motivo: "Pide la fecha de algo que ya ocurrió", cambio: { hastaHoy: true } } : null);
const HOY = () => Math.floor(Date.now() / 86400000) + 25569;

const SOLA = /^(ningun[oa]?( de (l[oa]s|est[oa]s).*)?|nada|no (sabe|responde|opina|precisa|recuerda)(\b.*)?|prefiere no .*|no (tiene|usa|recibe|hace|participa|aplica)( ningun[oa]?| nada)?|todas las anteriores|todos los anteriores)$/;
function solasDe(v) {
  if (v.clase !== "multiple") return null; const l = v.opciones.filter((o) => !o.sola && SOLA.test(clave(o.rotulo))); if (!l.length || l.length === v.opciones.length) return null;
  const n = enLista(l.map((o) => `"${limpio(o.rotulo)}"`)), ids = new Set(l.map((o) => o.valor));
  return { tipo: "sola", texto: `No combinar ${n} con otras respuestas`, motivo: "Si se marca junto a otra, las dos se contradicen", cambio: { opciones: v.opciones.map((o) => (ids.has(o.valor) ? { ...o, sola: true } : o)) } };
}
const EN_CIFRAS = { dos: 2, tres: 3, cuatro: 4, cinco: 5 }, TOPE = /\b(?:hasta|(?:como )?maximo(?: de)?|no mas de|marque|marca|elija|elige|escoja|seleccione|selecciona|mencione) (?:l[oa]s )?(\d|dos|tres|cuatro|cinco)\b(?! (?:o mas|a \d))|\bl[oa]s (\d|dos|tres|cuatro|cinco) (?:mas |opciones|respuestas|alternativas|principales)/;
function topeDe(v) {
  if (v.clase !== "multiple" || v.tope) return null; const m = TOPE.exec(clave(`${v.pregunta} ${v.ayuda ?? ""}`)), n = m && (EN_CIFRAS[m[1] ?? m[2]] ?? Number(m[1] ?? m[2]));
  return n > 1 && n < v.opciones.filter((o) => !o.sola).length ? { tipo: "tope", texto: `Admitir hasta ${n} respuestas`, motivo: "El texto pone ese máximo, y el formulario todavía deja marcar más", cambio: { tope: n } } : null;
}

const PARTE = /\b(mujeres|hombres|varones|ninos|ninas|menores|adultos|jovenes|adolescentes|mayores|de ell[oa]s|de est[oa]s|de es[oa]s)\b/, TOTAL = /\b(personas|integrantes|miembros|participantes|asistentes|en total|total de)\b/, VACIAS = new Set(["cuantos", "cuantas", "personas", "integrantes", "miembros", "participantes", "asistentes", "mujeres", "hombres", "varones", "ninos", "ninas", "menores", "adultos", "jovenes", "adolescentes", "mayores", "total", "tienen", "tiene", "estan", "fueron", "entre", "desde", "hasta", "sobre", "ellos", "ellas", "estos", "estas"]);
const INICIO = /\b(inicio|inicia|iniciaron|empezo|empieza|comenzo|comienza|ingreso|ingresa|entrada|salio|siembra|sembro|nacimiento|nacio|desde)\b/, FIN = /\b(fin|final|finalizo|termino|termina|cierre|cerro|salida|retiro|regreso|cosecha|cosecho|entrega|hasta|fallecimiento)\b/;
const palabras = (v) => new Set(clave(v.pregunta).replace(/[^a-z ]/g, " ").split(" ").filter((p) => p.length > 4 && !VACIAS.has(p)));
const juntas = (a, b) => (a.seccion ?? "") === (b.seccion ?? "");
/** Dos preguntas cuyas respuestas no pueden ir en cualquier orden. */
function reglasPosibles(e) {
  const l = enFormulario(e).filter((v) => v.clase === "entero" && !v.resume && !deOtraBase(e, v)), hay = new Set(vigentes(e).concat(reglasDe(e)).map((r) => enRegla(r).toSorted().join("|"))), out = [];
  const pone = (v, a, b, texto, motivo) => { const k = [a.id, b.id].toSorted().join("|"); if (hay.has(k)) return; hay.add(k); out.push({ id: `${a.id}|${b.id}:regla`, variable: v.id, tipo: "regla", texto, motivo, regla: { a: a.id, op: "<=", b: b.id } }); }, n = (v) => `"${nombreVariable(v)}"`;
  l.forEach((v, k) => {
    const t = clave(v.pregunta), antes = l.slice(0, k).filter((x) => juntas(x, v)).toReversed();
    if (esFecha(v)) { const x = FIN.test(t) && !INICIO.test(t) && antes.find((y) => esFecha(y) && INICIO.test(clave(y.pregunta))); if (x) pone(v, x, v, `No admitir una fecha anterior a ${n(x)}`, "Una es el inicio y la otra el final"); return; }
    const numeros = antes.filter((y) => !esFecha(y)), otra = (de, a) => numeros.find((y) => clave(y.pregunta).replace(de, a) === t);
    const min = otra(/\bminim/g, "maxim"), max = otra(/\bmaxim/g, "minim"); if (min) return pone(v, min, v, `No admitir un número menor que ${n(min)}`, "Una es el mínimo y la otra el máximo"); if (max) return pone(v, v, max, `No admitir un número mayor que ${n(max)}`, "Una es el mínimo y la otra el máximo");
    if (!/\bcuant[oa]s\b/.test(t) || !PARTE.test(t)) return;
    const suyas = palabras(v), deEllos = /\bde (ell|est|es)[oa]s\b/.test(t), x = deEllos ? numeros.slice(0, 1).find((y) => /\bcuant[oa]s\b/.test(clave(y.pregunta))) : numeros.find((y) => { const s = clave(y.pregunta); return /\bcuant[oa]s\b/.test(s) && TOTAL.test(s) && !PARTE.test(s) && [...palabras(y)].some((p) => suyas.has(p)); });
    if (x) pone(v, v, x, `No admitir un número mayor que ${n(x)}`, "Una cantidad es parte de la otra");
  });
  return out;
}
/** Preguntas de un indicador que se pueden dejar sin contestar. Van en una sola propuesta. */
function sinExigir(e) {
  const usan = new Set((e.indicadores ?? []).flatMap((i) => variablesDe(i))), l = enFormulario(e).filter((v) => usan.has(v.id) && !v.obligatoria && !v.resume && ["opciones", "multiple", "entero"].includes(v.clase) && limpio(v.pregunta)); if (!l.length) return [];
  return [{ id: "obligatorias", variable: l[0].id, tipo: "obligatoria", varias: l.length, texto: l.length === 1 ? "Exigir respuesta" : `Exigir respuesta en ${l.length} preguntas`, motivo: l.length === 1 ? "Un indicador la usa y se puede dejar sin contestar" : "Los indicadores las usan y se pueden dejar sin contestar", obligatorias: l.map((v) => v.id) }];
}

/** El estudio con una propuesta aceptada. */
export function aceptar(e, p) {
  if (p.obligatorias) return { ...e, variables: e.variables.map((v) => (p.obligatorias.includes(v.id) ? { ...v, obligatoria: true } : v)) };
  return p.regla ? { ...e, reglas: [...reglasDe(e), { ...reglaNueva(e, "comparar"), ...p.regla }] } : cambiarPregunta(e, p.variable, p.cambio);
}
export const aceptarVarias = (e, l) => l.reduce(aceptar, e);

/**
 * @returns [{ id, variable, tipo, texto, motivo }] en el orden del formulario. id es estable: sirve para omitir una. Con aceptar(e, propuesta) se aplica.
 * No se propone lo que dejaría el estudio con un error que no tenía.
 */
export function propuestas(e) {
  const l = [...e.variables.filter((v) => !v.base && !deOtraBase(e, v)).flatMap((v) => [v, ...enUso(e).filter((r) => r.veces === v.id).flatMap((r) => r.preguntas)])].filter((v) => limpio(v.pregunta)), reglas = reglasPosibles(e);
  const todas = [...l.flatMap((v) => [...[limitesDe(v), hoyDe(v), solasDe(v), topeDe(v)].filter(Boolean).map((p) => ({ id: `${v.id}:${p.tipo}`, variable: v.id, ...p })), ...reglas.filter((p) => p.variable === v.id)].map((p) => ({ ...p, pregunta: limpio(v.pregunta) }))), ...sinExigir(e)];
  if (!todas.length) return todas;
  const antes = validarEstandar(e).length; return todas.filter((p) => validarEstandar(aceptar(e, p)).length <= antes);
}
/** Cuántos registros de los que ya llegaron tienen una respuesta que la propuesta dejaría de admitir. */
export function fueraDe(p, registros) {
  if (p.tipo === "limites") return registros.filter((r) => { const x = r.valores?.[p.variable]; return typeof x === "number" && (x < p.cambio.minimo || x > p.cambio.maximo); }).length;
  return p.tipo === "tope" ? registros.filter((r) => String(r.valores?.[p.variable] ?? "").split(" ").filter(Boolean).length > p.cambio.tope).length : 0;
}
