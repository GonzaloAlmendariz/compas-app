// Propone un estándar a partir de una hoja que ya existe: qué columna identifica, cuáles son opciones y cuáles números. Funciones puras.
//
// 1. Todo es una propuesta. La persona elige qué columnas entran, su clase y su nombre.
// 2. Una columna que parece tener datos personales o texto libre no se marca.
// 3. "S/D", "-" y otras formas de anotar que falta el dato no son una respuesta.
// 4. Las formas de escribir una misma respuesta se juntan solo si difieren en mayúsculas, tildes o espacios. Lo demás se revisa después.
import { clave, idDesde, limpio } from "../util.js";
import { cruces, esFecha, esTiempo, NOMBRE, nombreVariable, RESERVADOS } from "./estandar.js";
import { condicionNueva } from "./editar.js";
import { TIEMPOS, aSerie, deSerie, leerFecha, ordenDeFechas } from "./fechas.js";
import { diceSinDato } from "./ordenar.js";
import { clasesEn } from "./personales.js";

export const CLASE_COLUMNA = { codigo: "Identificación", opciones: "Opciones", multiple: "Varias opciones", entero: "Número", fecha: "Fecha" };
const MAX_OPCIONES = 15, MAX_LUGARES = 80, ID = /(^|[^a-z])(id|cod|codigo|code|clave|folio|n[°º]?|nro|numero)([^a-z]|$)/, PERSONA = /(^|[^a-z])(nombres?|apellidos?|dni|documento|telefono|celular|correo|email|direccion|firma|gps|latitud|longitud)([^a-z]|$)/;
export const diceCodigo = (t) => ID.test(t);
// Un lugar se propone como cruce: casi siempre se pide la cifra por región o distrito
const LUGAR = /(region|provincia|distrito|comunidad|localidad|centro poblado|zona|sede|barrio|ciudad|municipio)/;
const TECNICA = /^(_.*|start|end|today|deviceid|phonenumber|username|simserial|subscriberid|meta\/.*|formhub\/.*|__version__)$/i;
const NUM = /^\d+(?:[.,]\d+)?$/, CON_UNIDAD = /^\d+(?:[.,]\d+)?\s*[\p{L}%]{1,12}\.?$/u, valorNum = (t) => Number(t.replace(",", ".")), conDecimales = (l) => l.some((t) => NUM.test(t) && !Number.isInteger(valorNum(t)));

/** La pregunta sin sus grupos: "datos/region" es "region". Solo es una ruta de Kobo si otra columna comparte el grupo o si son nombres internos. "SI/NO" o "Provincia / Distrito" se quedan enteros. */
const sinGrupos = (cab, todas) => { const i = cab.lastIndexOf("/"), g = cab.slice(0, i + 1); return i > 0 && i < cab.length - 1 && !/\s\/|\/\s/.test(cab) && (/^[a-z0-9_]+(\/[a-z0-9_]+)+$/.test(cab) || todas.some((x) => x !== cab && x.startsWith(g))) ? limpio(cab.slice(i + 1)) : cab; };
const enMayusculas = (t) => { const l = t.match(/\p{L}/gu) ?? [], m = l.filter((x) => x !== x.toLowerCase()).length; return l.length > 4 && m / l.length > 0.7; };
/** Nombre corto de una columna: sin numeración, signos de pregunta ni indicación para quien encuesta. La pregunta completa se guarda aparte. */
const nombreDe = (u) => { const v = limpio(u.replace(/^(?:[pP]\s?)?\d+(?:\.\d+)*\s*[.):-]+\s*(?=\D)/, "").replace(/\s*\((?:marcar|marque|elegir|elija|seleccion|solo|respuesta|una|puede)[^)]*\)\s*(\??)$/i, "$1").replace(/\s*\(?s[ií]\s?\/\s?no\)?$/i, "")) || u, t = limpio(v.replace(/^¿(.*)\?$/, "$1")) || v, x = /\s/.test(t) ? t : t.replace(/_+/g, " ").trim(); return x === x.toLowerCase() || enMayusculas(x) ? x.charAt(0).toUpperCase() + x.slice(1).toLowerCase() : x; };
const tildes = (t) => (t.match(/[áéíóúñÁÉÍÓÚÑ]/g) ?? []).length; // se omiten mucho más de lo que se añaden de más
/** Respuestas distintas, con la escritura que lleva sus tildes o la más usada. */
export function opcionesDe(valores) {
  const m = new Map();
  for (const x of valores) { const k = clave(x), y = m.get(k) ?? new Map(); y.set(x, (y.get(x) ?? 0) + 1); m.set(k, y); }
  const l = [...m].map(([k, y]) => ({ k, n: [...y.values()].reduce((a, b) => a + b, 0), rotulo: [...y].sort((a, b) => tildes(b[0]) - tildes(a[0]) || enMayusculas(a[0]) - enMayusculas(b[0]) || b[1] - a[1])[0][0].replace(/^\p{Ll}/u, (l) => l.toUpperCase()) })).sort((a, b) => b.n - a.n || (a.k < b.k ? -1 : 1));
  const numero = (x) => Number(/\d+(?:[.,]\d+)?/.exec(x.k)?.[0].replace(",", ".") ?? NaN); // tramos y cantidades van de menor a mayor
  return l.length > 2 && l.every((x) => !Number.isNaN(numero(x))) ? l.sort((a, b) => numero(a) - numero(b)) : l;
}
const MENOR = /^(de|del|la|las|los|el|y|e|en|a|al|por|para|con|o|u)$/;
/** Si toda la lista está en mayúsculas, como en muchos reportes, pasa a escritura corriente. Siglas y respuestas cortas quedan igual. */
export function sinMayusculas(l) {
  const con = l.filter((t) => /\p{L}/u.test(t)); if (!con.length || con.some((t) => t !== t.toUpperCase()) || !con.some((t) => t.length > 5)) return l;
  return l.map((t) => t.toLowerCase().split(" ").map((x, i) => (i && MENOR.test(x) ? x : x.replace(/^[^\p{L}]*\p{L}/u, (y) => y.toUpperCase()))).join(" "));
}
/** Un tope holgado: 1, 2 o 5 seguido de ceros. */
const tope = (n) => { const p = 10 ** Math.floor(Math.log10(Math.max(1, n))); return [1, 2, 5, 10].map((x) => x * p).find((x) => x >= n); };
function formaDeCodigo(valores) {
  const m = valores.map((x) => /^([A-Za-zÑñ]*)[\s\-_.]*(\d+)$/.exec(x)), pre = new Set(m.map((x) => x?.[1].toUpperCase()));
  if (m.some((x) => !x) || pre.size !== 1) return { prefijo: "", cifras: 0 };
  const cifras = Math.max(...m.map((x) => x[2].replace(/^0+(?=\d)/, "").length), ...m.map((x) => (/^0/.test(x[2]) ? x[2].length : 0)));
  return cifras > 12 ? { prefijo: "", cifras: 0 } : { prefijo: [...pre][0], cifras };
}

/** @returns [{ j, columna, nombre, clase, posibles, opciones, usar, aviso, ejemplos, conDato }]. clase null: texto libre, que ningún indicador puede contar. */
export function proponerColumnas(hoja, buscarPersonales = clasesEn) {
  const [cab, ...filas] = hoja.filas, cols = cab.map((c, j) => ({ j, columna: limpio(c), valores: filas.map((f) => limpio(f[j])).filter((x) => x && !diceSinDato(x)) })).filter((c) => c.columna && c.valores.length && !TECNICA.test(c.columna));
  const out = cols.map(({ j, columna, valores }) => {
    const distintas = opcionesDe(valores), k = clave(columna), unicos = distintas.length === valores.length, num = valores.filter((x) => NUM.test(x)).length / valores.length;
    const partes = valores.some((x) => x.includes(";")) ? opcionesDe(valores.flatMap((x) => x.split(";").map(limpio).filter(Boolean))) : [], varias = partes.length > 1 && partes.length <= MAX_OPCIONES && partes.length < distintas.length + 2;
    const pocas = distintas.length > 1 && distintas.length <= (LUGAR.test(k) ? MAX_LUGARES : MAX_OPCIONES) && (distintas.length <= Math.max(3, valores.length / 2)), posibles = [];
    const escritas = ordenDeFechas(valores), fechas = valores.map((x) => leerFecha(x, escritas)).map((x) => x?.n ?? x?.propone).filter(Boolean), deFecha = fechas.length >= valores.length * 0.9; // una fecha no identifica, y como respuestas daría una por día
    if (deFecha) posibles.push("fecha");
    if (varias) posibles.push("multiple");
    if (num >= 0.9 || (num >= 0.5 && valores.every((x) => NUM.test(x) || CON_UNIDAD.test(x)))) posibles.push("entero");
    const cantidades = posibles.includes("entero") ? valores.map((x) => (NUM.test(x) || CON_UNIDAD.test(x) ? /^[\d.,]*\d/.exec(x)[0] : "")).filter(Boolean) : [];
    if (pocas) posibles.push("opciones");
    if (!deFecha && distintas.length >= valores.length * 0.8 && valores.length > 1) posibles.push("codigo");
    const halladas = buscarPersonales({ clase: "opciones", opciones: [] }, valores.slice(0, 200)), muchas = distintas.length > 5, largo = valores.reduce((n, x) => n + x.length, 0) / valores.length > 28 || /observaci|comentario|(^|[^a-z])(notas?|detalle)([^a-z]|$)/.test(k);
    const personal = halladas.some((x) => x !== "nombre") || (muchas && (PERSONA.test(k) || (halladas.includes("nombre") && !LUGAR.test(k)))), deFila = valores.length > 1 && valores.every((x, i) => Number(x) === i + 1);
    return { j, columna, pregunta: sinGrupos(columna, cols.map((c) => c.columna)), nombre: nombreDe(sinGrupos(columna, cols.map((c) => c.columna))), clase: posibles[0] === "codigo" ? null : posibles[0] ?? null, posibles, opciones: sinMayusculas((varias ? partes : distintas).map((x) => x.rotulo)), aviso: deFila ? "Número de fila" : personal ? "Posible dato personal" : (largo && !deFecha) || !posibles.length ? "Texto libre" : "", ejemplos: [...new Set(valores.slice(0, 50))].slice(0, 4), conDato: valores.length, descarta: personal || deFila || (largo && !varias && !deFecha), personal, deFecha, ...(deFecha && { desde: fechas.reduce((a, b) => Math.min(a, b)), hasta: fechas.reduce((a, b) => Math.max(a, b)) }), unicos, deFila, k, forma: formaDeCodigo(valores), maximo: cantidades.length ? cantidades.reduce((n, x) => Math.max(n, valorNum(x)), 0) : null, decimales: conDecimales(cantidades) };
  });
  // El identificador: valores que casi no se repiten, y un nombre que lo diga o un código con letras
  const ids = out.filter((c) => c.posibles.includes("codigo") && !c.deFila && !(c.personal && PERSONA.test(c.k))).map((c) => ({ c, n: (ID.test(c.k) ? 2 : 0) + (c.forma.prefijo ? 2 : 0) + (c.unicos ? 1 : 0) - c.j / 100 })).sort((a, b) => b.n - a.n)[0];
  if (ids) ids.c.clase = "codigo";
  const varias = out.filter((c) => c.deFecha && !c.descarta).length > 1; // una fecha sola no da ninguna cuenta
  return out.map(({ k, personal, unicos, deFila, descarta, deFecha, ...c }) => ({ ...c, aviso: c.clase === "codigo" ? "" : c.aviso, usar: Boolean(c.clase) && (c.clase === "codigo" || (!descarta && (!deFecha || varias))) }));
}

/** auto: sin una columna que identifique, cada registro recibe un código al cargar. */
export function faltaEnColumnas(cols, auto = false) {
  const usan = cols.filter((c) => c.usar), ids = usan.filter((c) => c.clase === "codigo");
  if (!ids.length && !auto) return "Falta elegir la columna que identifica cada registro";
  if (ids.length > 1) return "Solo una columna puede identificar el registro";
  if (usan.some((c) => !limpio(c.nombre))) return "Una variable no tiene nombre";
  return usan.length < (ids.length ? 2 : 1) ? "Falta elegir al menos una variable más" : "";
}

/** El código de un registro que nadie escribe. */
export const CODIGO_AUTO = { id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "", ayuda: "", prefijo: "", cifras: 0, auto: true };

/** Variables del estándar y, para la fuente, qué columna del archivo corresponde a cada una. */
export function variablesDesde(cols) {
  const sinCodigo = !cols.some((c) => c.usar && c.clase === "codigo"), usados = sinCodigo ? ["codigo"] : [], columnas = {};
  const variables = [...cols.filter((c) => c.usar)].sort((a, b) => (b.clase === "codigo") - (a.clase === "codigo")).map((c) => {
    let id = idDesde(c.nombre, usados); if (!NOMBRE.test(id) || RESERVADOS.test(id)) id = idDesde(`v ${c.nombre}`, usados);
    usados.push(id); columnas[id] = c.j;
    const v = { id, clase: c.clase, nombre: limpio(c.nombre), pregunta: c.pregunta, ayuda: "" };
    if (c.clase === "codigo") return { ...v, uso: "identificacion", ...c.forma };
    if (c.clase === "fecha") return { ...v, clase: "entero", fecha: true, minimo: aSerie(`${deSerie(c.desde).slice(0, 4)}-01-01`), maximo: aSerie(`${deSerie(c.hasta).slice(0, 4)}-12-31`) };
    if (c.clase === "entero") return { ...v, ...(c.decimales && { decimales: true }), minimo: 0, maximo: tope(c.maximo ?? 100), unidad: "", tramos: [0] };
    const vistas = []; return { ...v, ...(c.clase === "opciones" && LUGAR.test(clave(c.nombre)) && c.opciones.length > 1 && c.opciones.length <= MAX_OPCIONES && { cruce: true }), opciones: c.opciones.map((rotulo) => { const valor = idDesde(rotulo, vistas); vistas.push(valor); return { valor, rotulo }; }) };
  });
  return { variables: sinCodigo ? [CODIGO_AUTO, ...variables] : variables, columnas };
}

/** Lugares que dependen de otro según las filas, como el distrito de su provincia: [{ id, segun, de: { opción: a cuál corresponde }, fuera: registros que no coinciden }].
 *  Se elige el nivel más cercano. No se propone si casi todos los lugares aparecen una sola vez, porque entonces cualquier columna parecería mandar. */
export function listasDesde(variables, columnas, filas) {
  const lugares = variables.filter((v) => v.clase === "opciones" && LUGAR.test(clave(v.nombre)) && v.opciones.length > 1), valor = (v, f) => { const k = clave(f[columnas[v.id]]); return v.opciones.find((o) => clave(o.rotulo) === k)?.valor; };
  return lugares.flatMap((v, k) => {
    const candidatos = lugares.slice(0, k).filter((p) => p.opciones.length < v.opciones.length).map((p) => {
      const cuenta = new Map(); let n = 0;
      for (const f of filas) { const a = valor(p, f), b = valor(v, f); if (!a || !b) continue; n++; const m = cuenta.get(b) ?? new Map(); m.set(a, (m.get(a) ?? 0) + 1); cuenta.set(b, m); }
      const orden = [...cuenta].map(([o, m]) => [o, [...m].sort((x, y) => y[1] - x[1])]), fuera = n - orden.reduce((s, [, l]) => s + l[0][1], 0);
      return { id: v.id, segun: p.id, de: Object.fromEntries(orden.map(([o, l]) => [o, l[0][0]])), fuera, niveles: p.opciones.length, sirve: cuenta.size === v.opciones.length && n >= cuenta.size * 1.5 && fuera <= n * 0.1 && orden.every(([, l]) => l[0][1] > (l[1]?.[1] ?? 0)) };
    }).filter((x) => x.sirve).sort((x, y) => y.niveles - x.niveles);
    return candidatos.slice(0, 1).map(({ niveles: _, sirve: __, ...x }) => x);
  });
}
export const conListas = (variables, listas) => variables.map((v) => { const l = listas.find((x) => x.id === v.id); return l ? { ...v, segun: l.segun, opciones: v.opciones.map((o) => ({ ...o, de: l.de[o.valor] })) } : v; });

/** Tiempo entre fechas que la hoja permite calcular: [{ variable, fuera: registros con las fechas al revés }]. Cada fecha con la que suele seguirle, y desde el nacimiento, en años. */
export function tiemposDesde(variables, columnas, filas) {
  const escritas = new Map(variables.filter(esFecha).map((v) => [v.id, ordenDeFechas(filas.map((f) => f[columnas[v.id]]))])), lee = (v, f) => { const x = leerFecha(limpio(f[columnas[v.id]]), escritas.get(v.id)); return x?.n ?? x?.propone ?? null; }, nace = (v) => /(nacimiento|nacio|nac)([^a-z]|$)/.test(clave(`${v.nombre} ${v.pregunta}`));
  // Va antes la que es anterior en más registros con las dos. La mediana de cada una fallaría si a una le faltan datos
  const gana = (a, b) => filas.reduce((n, f) => { const x = lee(a, f), y = lee(b, f); return x === null || y === null ? n : n + Math.sign(y - x); }, 0), fechas = variables.filter(esFecha), victorias = new Map(fechas.map((v) => [v, fechas.filter((x) => x !== v && gana(v, x) > 0).length]));
  const corto = (v) => nombreVariable(v).replace(/^fecha\s+(?:de\s+la\s+|de\s+|del\s+)?(?=\S)/i, ""), orden = [...fechas].sort((a, b) => victorias.get(b) - victorias.get(a)), usados = variables.map((v) => v.id);
  return orden.slice(1).flatMap((b, k) => {
    const a = orden[k], pares = filas.map((f) => [lee(a, f), lee(b, f)]).filter(([x, y]) => x !== null && y !== null), fuera = pares.filter(([x, y]) => x > y).length; if (!pares.length || fuera > pares.length * 0.1 || pares.every(([x, y]) => x === y)) return [];
    const op = nace(a) ? "anos" : "dias", nombre = op === "anos" ? `Edad en ${/^fecha /i.test(nombreVariable(b)) ? `la fecha${nombreVariable(b).slice(5)}` : nombreVariable(b)}` : `Días de ${corto(a)} a ${corto(b)}`, id = idDesde(op === "anos" ? "edad" : `dias ${b.id}`, usados); usados.push(id);
    return [{ fuera, variable: { id, clase: "calculada", nombre, pregunta: "", ayuda: "", op, a: a.id, b: b.id, unidad: TIEMPOS[op] } }];
  }).slice(0, 4);
}

const SI = /^(si|yes)$/, NO = /^(no)$/, NO_PROMEDIA = /(^|[^a-z])(ano|anio|year|mes|dia|fecha|telefono|dni|ruc|ubigeo|codigo|latitud|longitud|altitud)([^a-z]|$)/, MAX_PROPUESTOS = 6;
/** Indicadores que la hoja ya permite calcular: el porcentaje que responde "Sí" y el promedio de cada número. Primero los de "Sí" y "No", en el orden de sus columnas. */
export function indicadoresDesde(variables, varios) {
  const V = limpio(varios).replace(/^./, (x) => x.toUpperCase()) || "Registros", comun = { origen: "Equipo técnico", meta: null, une: "todas", cond: [], base: [], num: null, den: null }, fuera = new Set(cruces({ variables }).map((v) => v.id)), si = (v) => v.opciones.find((o) => SI.test(clave(o.rotulo)));
  const deSi = variables.filter((v) => v.clase === "opciones" && !fuera.has(v.id) && si(v) && v.opciones.some((o) => NO.test(clave(o.rotulo)))).map((v) => ({ ...comun, tipo: "porcentaje", nombre: `${V} con "Sí" en ${nombreVariable(v)}`, cond: [{ ...condicionNueva(v), vals: [si(v).valor] }] }));
  const deNumero = variables.filter((v) => esTiempo(v) || (v.clase === "entero" && !esFecha(v) && !NO_PROMEDIA.test(clave(v.nombre)) && !NO_PROMEDIA.test(clave(v.pregunta)))).sort((a, b) => (a.op === "anos") - (b.op === "anos")).map((v) => ({ ...comun, tipo: "promedio", nombre: `Promedio de ${nombreVariable(v)}`, num: v.id }));
  const usados = variables.map((v) => v.id);
  return [...deSi, ...deNumero].slice(0, MAX_PROPUESTOS).map((i) => { const id = idDesde("i 1", usados); usados.push(id); return { ...i, id }; });
}
