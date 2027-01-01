// Formulario de Kobo (XLSForm) que resulta del estándar. Solo entran las variables que usa un indicador, un cruce o la identificación.
import { enCitas, nombreCitado, sinCitasRotas } from "./citas.js";
import { idDesde, limpio } from "../util.js";
import { deOtraBase, necesarias, esAuto, esDelDia, sinPreguntar, porCondiciones, esFecha, esTiempo, conFijo, codigosSinDato, conOpciones, condicionesDe, esConteo, esTotal, enFormulario, faltaEn, identificacion, nombreIndicador, nombreVariable, patronCodigo, pesoDe, seccionDe, variableDe } from "./estandar.js";
import { TIEMPOS, deSerie } from "./fechas.js";
import { filasDeControl } from "./control.js";
import { hojasEnIdiomas } from "./idiomas.js";
import { enUso, interior, usadasEn } from "./repeticiones.js";
import { avisoDe, avisoDeCodigos, avisoDeLimite, avisoObligatoria, formatoDe } from "./avisos.js";
import { listaSegun } from "./listas.js";
import { campoDe, laQuePide, preguntaDe } from "./especificar.js";
import { enRegla, mensajeDe, vigentes } from "./reglas.js";
import { formaX } from "./formas.js";

/** Columna de choices que dice con qué respuesta de la otra pregunta aparece cada opción. */
const DEPENDE = "depende_de";
/** Texto de ayuda y, en un número, el código que se escribe si no se sabe. */
export const ayudaDe = (e, v) => [limpio(v.ayuda), v.clase === "entero" && codigosSinDato(v).length ? avisoDeCodigos(e, v) : ""].filter(Boolean).join(" ");
/** Desde aquí una lista se abre en un menú con buscador. */
export const LISTA_LARGA = 10;
/** Una sección puede ir en una sola pantalla, salvo que tenga algo que se repite: KoboCollect no lo muestra dentro de otra pantalla. */
export const enUnaPantalla = (e, s) => Boolean(s?.pantalla) && !seRepiteEn(e, s);
export const seRepiteEn = (e, s) => enUso(e).some((r) => variableDe(e, r.veces)?.seccion === s.id);
/** Las preguntas de una sección que van en una tabla: una fila por pregunta y una columna por respuesta. Vacío si alguna no cabe en ella. */
export function filasDeTabla(e, s) {
  const l = enFormulario(e).filter((v) => v.seccion === s?.id && v.clase !== "calculada"), forma = (v) => JSON.stringify(v.opciones?.map((x) => [x.valor, limpio(x.rotulo), Boolean(x.sinDato)]));
  return l.length > 1 && l.every((v) => v.clase === "opciones" && !v.si && !v.segun && v.opciones.length <= 7 && !laQuePide(v) && forma(v) === forma(l[0])) ? l : [];
}
/** Si una sección se muestra como tabla. */
export const enTabla = (e, s) => Boolean(s?.tabla) && enUnaPantalla(e, s) && filasDeTabla(e, s).length > 0;
const S = (id) => `\${${id}}`;
const o = (a) => (a.length > 1 ? `(${a.join(" or ")})` : a[0]);
const OP = { div: "div", por: "*", mas: "+", menos: "-" };
const varias = (de, vals, todas) => { const t = vals.map((x) => `selected(${de}, '${x}')`); return todas && t.length > 1 ? `(${t.join(" and ")})` : o(t); };
const eligio = (de, vals) => o(vals.map((x) => `${de} = '${x}'`));
/** El "no sabe" que cuenta como sin dato, en x: ["${edad} = 99"]. */
const noSabeX = (v, x) => codigosSinDato(v).map((y) => (v.clase === "multiple" ? `selected(${x}, '${y}')` : v.clase === "opciones" ? `${x} = '${y}'` : `${x} = ${y}`));
const diaX = (n) => `date('${deSerie(n)}')`;
const limitesX = (v) => (esFecha(v) ? `. >= ${diaX(v.minimo)} and . <= ${diaX(v.maximo)}${v.hastaHoy ? " and . <= today()" : ""}` : codigosSinDato(v).length ? `((. >= ${v.minimo} and . <= ${v.maximo}) or ${codigosSinDato(v).map((n) => `. = ${n}`).join(" or ")})` : `. >= ${v.minimo} and . <= ${v.maximo}`);
/** Hay un dato que cuenta. */
const tieneX = (e, id) => [`${S(id)} != ''`, ...codigosSinDato(variableDe(e, id)).map((y) => (variableDe(e, id).clase === "multiple" ? `not(selected(${S(id)}, '${y}'))` : `${S(id)} != ${variableDe(e, id).opciones ? `'${y}'` : y}`))].join(" and ");
const cumpleX = (e, c, x = S(c.v)) => (c.o ? o(c.o.map((y) => cumpleX(e, y))) : variableDe(e, c.v).clase === "multiple" ? varias(x, c.vals, c.todas) : conOpciones(variableDe(e, c.v)) ? eligio(x, c.vals) : x === "." ? `. ${c.op} ${c.n}` : `(${tieneX(e, c.v)} and ${x} ${c.op} ${c.n})`);
/** Casos en que la pregunta no correspondía, como expresiones. Lista vacía si siempre se hace. */
function noCorresponde(e, id) {
  const v = variableDe(e, id), partes = condicionesDe(e, v).flatMap((c) => noCumple(e, c));
  if (esTotal(v)) { const t = v.suman.map((x) => noCorresponde(e, x)); return [...new Set([...partes, ...(t.every((x) => x.length) ? [`(${t.map(o).join(" and ")})`] : [])])]; } // solo si ninguno correspondía
  return [...new Set(v.clase === "calculada" && !esConteo(v) ? [...partes, ...noCorresponde(e, v.a), ...(conFijo(v) ? [] : noCorresponde(e, v.b))] : partes)];
}
function noCumple(e, c) { return c.o ? [`(${c.o.map((x) => noCumpleX(e, x)).join(" and ")})`] : [`(${tieneX(e, c.v)} and not(${cumpleX(e, c)}))`, ...noCorresponde(e, c.v)]; }
const noCumpleX = (e, c) => o(noCumple(e, c));
const cuantosX = (a) => `(${a.map((x) => `if(${x}, 1, 0)`).join(" + ")})`;
/** Cuántas condiciones se cumplen, o vacío si falta el dato de alguna. */
const conteoX = (e, conds) => { const si = conds.map((c) => cumpleX(e, c)); return `if(${si.map((x, k) => `(${x} or ${noCumpleX(e, conds[k])})`).join(" and ")}, ${cuantosX(si)}, '')`; };
/** Un número, o los puntos de la respuesta. */
function puntosX(e, id) {
  const v = variableDe(e, id), l = (v.opciones ?? []).filter((x) => !x.sinDato && typeof x.puntos === "number"); if (!conOpciones(v)) return S(id);
  if (v.clase === "multiple") return `(${l.map((x) => `if(selected(${S(id)}, '${x.valor}'), ${x.puntos}, 0)`).join(" + ")})`;
  return l.every((x) => String(x.puntos) === x.valor) ? S(id) : l.reduceRight((resto, x) => `if(${S(id)} = '${x.valor}', ${x.puntos}, ${resto})`, "''");
}
/** La suma o el promedio de varios números. El que no correspondía suma cero. */
function totalX(e, v) {
  const { suman, media } = v, w = suman.map((x) => pesoDe(v, x)), pesan = (x, k) => (w[k] === 1 ? puntosX(e, x) : `${w[k]} * ${puntosX(e, x)}`), suma = w.reduce((s, x) => s + x, 0), todo = Number(suma.toFixed(9)) === suma ? suma : `(${w.join(" + ")})`; // la misma cuenta que hace la base, sin redondear
  const no = suman.map((x) => noCorresponde(e, x)), hay = suman.map((x, k) => (no[k].length ? `((${tieneX(e, x)}) or ${o(no[k])})` : tieneX(e, x)));
  const sumandos = suman.map((x, k) => (no[k].length ? `if(${o(no[k])}, 0, ${pesan(x, k)})` : pesan(x, k))).join(" + "), cuantos = `(${no.map((x, k) => (x.length ? `if(${o(x)}, 0, ${w[k]})` : String(w[k]))).join(" + ")})`;
  return `if(${[...hay, ...(no.every((x) => x.length) ? [`not(${no.map(o).join(" and ")})`] : [])].join(" and ")}, ${media ? `(${sumandos}) div ${no.some((x) => x.length) ? cuantos : todo}` : sumandos}, '')`;
}
/** 1 si cumple, 0 si no, vacío si falta el dato. */
function juntaX(e, conds, une, cuantas) {
  const si = conds.map((c) => cumpleX(e, c)), no = conds.map((c) => noCumpleX(e, c));
  if (une === "minimo") return `if(${cuantosX(si)} >= ${cuantas}, 1, if(${cuantosX(no)} > ${conds.length - cuantas}, 0, ''))`;
  return une === "alguna" ? `if(${si.join(" or ")}, 1, if(${no.join(" and ")}, 0, ''))` : `if(${no.join(" or ")}, 0, if(${si.join(" and ")}, 1, ''))`;
}

/** El tiempo entre dos fechas: días, o meses y años cumplidos. Vacío si falta una o si están al revés. */
const tiempoX = (e, v) => `if(${tieneX(e, v.a)} and ${tieneX(e, v.b)} and ${S(v.a)} <= ${S(v.b)}, ${lapsoX(v.op, S(v.a), S(v.b))}, '')`;
function lapsoX(op, a, b) {
  const p = (x, f) => `number(format-date(${x}, '%${f}'))`, resta = (f) => `${p(b, f)} - ${p(a, f)}`, antes = (x, y) => `if(${x} < ${y}, 1, 0)`;
  const dias = `round(decimal-date-time(${b}) - decimal-date-time(${a}), 0)`;
  return { dias, semanas: `int(${dias} div 7)`, meses: `(${resta("Y")}) * 12 + ${resta("m")} - ${antes(p(b, "d"), p(a, "d"))}`, anos: `${resta("Y")} - ${antes(`${p(b, "m")} * 100 + ${p(b, "d")}`, `${p(a, "m")} * 100 + ${p(a, "d")}`)}` }[op];
}
/** La expresión de una variable calculada. */
export const calculoX = (e, v) => esConteo(v) ? conteoX(e, v.cuentan) : esTotal(v) ? totalX(e, v) : esTiempo(v) ? tiempoX(e, v) : conFijo(v) ? `if(${tieneX(e, v.a)}, ${S(v.a)} ${OP[v.op]} ${v.b}, '')` : `if(${tieneX(e, v.a)} and ${tieneX(e, v.b)}${v.op === "div" ? ` and ${S(v.b)} != 0` : ""}, ${S(v.a)} ${OP[v.op]} ${S(v.b)}, '')`;
/** Filas "calculate" de un indicador: su valor en cada registro y, si no usa todos los registros, si entra a la cuenta. */
export function calculosDe(e, i) {
  if (faltaEn(e, i) || [...necesarias(e, i)].some((id) => deOtraBase(e, variableDe(e, id)))) return []; // el formulario no conoce lo que está en otra base
  const filas = [];
  if (i.base.length) filas.push({ nombre: `${i.id}_base`, rotulo: `${nombreIndicador(i)}: entra a la cuenta`, expresion: juntaX(e, i.base, "todas") });
  if (porCondiciones(i) && i.cond.length) filas.push({ nombre: i.id, rotulo: nombreIndicador(i), expresion: juntaX(e, i.cond, i.une, i.cuantas) });
  return filas;
}

/** Preguntas del formulario por bloques seguidos: { seccion o null, variables }. Una sección va entera donde aparece su primera pregunta. */
export function bloques(e, variables = enFormulario(e).filter((v) => !sinPreguntar(v))) {
  const out = [];
  for (const v of variables) {
    const s = seccionDe(e, v), b = s ? out.find((x) => x.seccion === s) : out.at(-1);
    if (b && b.seccion === s) b.variables.push(v); else out.push({ seccion: s, variables: [v] });
  }
  return out;
}

/** Reglas de coherencia como restricción de la segunda de sus dos preguntas: Map(variable → [{ expresion, mensaje }]). En blanco, la otra respuesta no impide seguir. */
function restricciones(e) {
  const orden = bloques(e).flatMap((b) => b.variables.map((v) => v.id)), out = new Map();
  for (const r of vigentes(e).filter((x) => x.tipo !== "pertenece")) {
    const [a, b] = enRegla(r), ultima = orden.indexOf(a) > orden.indexOf(b) ? a : b, otra = ultima === a ? b : a, x = (id) => (id === ultima ? "." : S(id));
    const libres = [a, b].flatMap((id) => noSabeX(variableDe(e, id), x(id))); // con un "no sabe" no hay nada que comparar
    const expresion = `(${[`${S(otra)} = ''`, ...libres].join(" or ")} or ${r.tipo === "comparar" ? `${x(a)} ${r.op} ${x(b)}` : `not(${cumpleX(e, r.si, x(a))}) or ${cumpleX(e, r.debe, x(b))}`})`;
    out.set(ultima, [...(out.get(ultima) ?? []), { expresion, mensaje: mensajeDe(e, r) }]);
  }
  return out;
}

const solaX = (x) => `not(selected(., '${x.valor}') and count-selected(.) > 1)`;
/** Lo que no se admite en varias opciones: combinar una que va sola, o marcar más del máximo. */
const variasX = (v) => (v.clase !== "multiple" ? "" : [...v.opciones.filter((x) => x.sola).map(solaX), ...(v.tope ? [`count-selected(.) <= ${v.tope}`] : [])].join(" and "));

/** Filas de lo que se repite, justo después de la pregunta que dice cuántas veces. Cada una deja listo lo que suman los resúmenes. */
function filasRepetidas(e, r, usados, choices) {
  const d = interior(r), faltan = new Map(), filas = [["begin_repeat", r.id, limpio(r.uno).replace(/^./, (x) => x.toUpperCase()), "", "", "", "", "", "", S(r.veces)]], suma = new Map();
  for (const p of r.preguntas) {
    const abre = condicionesDe(d, p).map((c) => cumpleX(d, c)).join(" and ");
    if (p.nace) { // se contesta la fecha y el cálculo lleva el nombre de la pregunta: las condiciones y los resúmenes usan la edad
      const n = idDesde(`${p.id} fecha`, usados), h = S(p.nace.hasta), edad = lapsoX(p.nace.op, ".", h); usados.push(n);
      filas.push(["date", n, limpio(p.pregunta), ayudaDe(e, p), "yes", abre, `${h} = '' or (. <= ${h} and ${edad} >= ${p.minimo} and ${edad} <= ${p.maximo})`, avisoDe(e, "edad", { mínimo: p.minimo, máximo: p.maximo, unidad: TIEMPOS[p.nace.op] }), ""],
        ["calculate", p.id, nombreVariable(p), "", "", "", "", "", tiempoX({ variables: [{ id: n }, { id: p.nace.hasta }] }, { op: p.nace.op, a: n, b: p.nace.hasta })]); continue; }
    filas.push(conOpciones(p) ? [`select_${p.clase === "multiple" ? "multiple" : "one"} ${p.id}_op`, p.id, limpio(p.pregunta), ayudaDe(e, p), "yes", abre, variasX(p), avisoDeLimite(e, p), ""] : [p.decimales ? "decimal" : "integer", p.id, limpio(p.pregunta), ayudaDe(e, p), "yes", abre, limitesX(p), avisoDeLimite(e, p), ""]);
    for (const x of p.opciones ?? []) choices.push([`${p.id}_op`, x.valor, limpio(x.rotulo)]);
  }
  for (const v of enFormulario(e).filter((x) => x.resume?.grupo === r.id)) {
    // Con un "no sabe" que cuenta como sin dato, marca a quien puede cumplir o no: el resumen queda en blanco, como en la base
    const suma1 = v.resume.que === "suma" && variableDe(d, v.resume.de), conds = suma1 ? [] : v.resume.si, no = (suma1 ? noCorresponde(d, suma1.id) : conds.flatMap((c) => noCumple(d, c))), si = suma1 ? tieneX(d, suma1.id) : conds.map((c) => cumpleX(d, c)).join(" and ");
    if (usadasEn(r, [v]).some((p) => codigosSinDato(p).length)) { const n = idDesde(`${v.id} sin`, usados); usados.push(n); faltan.set(v.id, n); filas.push(["calculate", n, `${nombreVariable(v)}, sin dato`, "", "", "", "", "", `if(not(${si})${no.length ? ` and not(${[...new Set(no)].join(" or ")})` : ""}, 1, 0)`]); }
    if (suma1 && !condicionesDe(d, suma1).length) { suma.set(v.id, suma1.id); continue; }
    const n = idDesde(`${v.id} uno`, usados); usados.push(n); suma.set(v.id, n);
    filas.push(["calculate", n, nombreVariable(v), "", "", "", "", "", suma1 ? `if(${S(suma1.id)} != '', ${S(suma1.id)}, 0)` : `if(${si}, 1, 0)`]); // sumar un blanco no da número
  }
  return { filas: [...filas, ["end_repeat", "", "", "", "", "", "", "", ""]], suma, faltan };
}

/** Hojas survey, choices y settings, con una columna de texto por idioma si hay varios. start y end guardan la hora en que empieza y termina cada registro. */
export const xlsform = (e, version) => conTextoCitado(hojasEnIdiomas(e, (x) => enUnIdioma(x, version)));

/** En Kobo, citar una pregunta de opciones muestra el código de la respuesta. Aquí se cita un cálculo que trae su texto, en el idioma del formulario. */
function conTextoCitado(hojas) {
  const [survey, choices] = hojas, cab = survey.filas[0], textos = cab.flatMap((c, j) => (/^(label|hint|constraint_message|required_message)(::|$)/.test(c) ? [j] : [])), rotulos = choices.filas[0].flatMap((c, j) => (/^label/.test(c) ? [j] : []));
  const unas = new Set(survey.filas.filter((f) => /^select_one /.test(f[0])).map((f) => f[1])), hay = new Set(survey.filas.map((f) => f[1])), citadas = new Map();
  enCitas([survey.filas.map((f) => textos.map((j) => f[j])), choices.filas.map((f) => rotulos.map((j) => f[j]))], (id) => { if (!unas.has(id) || citadas.has(id)) return; let n = `${id}_texto`, k = 2; while (hay.has(n)) n = `${id}_texto_${k++}`; hay.add(n); citadas.set(id, n); });
  if (!citadas.size) return hojas;
  const cambia = (filas, columnas) => filas.map((f) => { const y = [...f]; for (const j of columnas) y[j] = enCitas(f[j], (id) => citadas.has(id) && `\${${citadas.get(id)}}`); return y; });
  const calculo = cab.indexOf("calculation"), aspecto = cab.indexOf("appearance"), out = [], tras = []; let tabla = false;
  for (const f of cambia(survey.filas, textos)) { // en una tabla solo van sus preguntas: el cálculo queda después
    out.push(f); if (f[0] === "begin_group" && f[aspecto] === "table-list") tabla = true; else if (f[0] === "end_group") tabla = false;
    if (citadas.has(f[1])) tras.push(cab.map((c, j) => (j === 0 ? "calculate" : j === 1 ? citadas.get(f[1]) : j === calculo ? `jr:choice-name(${S(f[1])}, '${S(f[1])}')` : ""))); if (!tabla) out.push(...tras.splice(0));
  }
  return [{ ...survey, filas: out }, { ...choices, filas: cambia(choices.filas, rotulos) }, ...hojas.slice(2)];
}
function enUnIdioma(e, version) {
  const survey = [["type", "name", "label", "hint", "required", "relevant", "constraint", "constraint_message", "calculation"], ...["start", "end"].map((x) => [x, x, "", "", "", "", "", "", ""]), ...enFormulario(e).filter(esDelDia).map((v) => ["today", v.id, "", "", "", "", "", "", ""])], choices = [["list_name", "name", "label"]];
  const abre = (x) => { const c = condicionesDe({}, { si: x.si, ademas: x.ademas, abren: x.abren }).map((y) => cumpleX(e, y)); return c.length > 1 ? c.join(" and ") : (c[0] ?? "").replace(/^\((.*)\)$/, "$1"); }, usados = [...e.variables, ...e.indicadores].flatMap((x) => [x.id, `${x.id}_base`]);
  usados.push(...e.variables.filter(laQuePide).map((v) => campoDe(e, v)));
  const repite = enUso(e), sumas = new Map(), sinSuma = new Map(); usados.push(...repite.flatMap((r) => [r.id, ...r.preguntas.map((p) => p.id)]));
  const reglas = restricciones(e), limite = (v, propia, mensaje) => { const r = reglas.get(v.id) ?? []; return [[propia, ...r.map((x) => x.expresion)].filter(Boolean).join(" and "), [mensaje, ...r.map((x) => x.mensaje)].filter(Boolean).join(" ")]; };
  const deTabla = new Map((e.secciones ?? []).filter((s) => enTabla(e, s)).flatMap((s) => { const l = filasDeTabla(e, s); return l.map((v) => [v.id, l[0].id]); })), listaDe = (v) => `${deTabla.get(v.id) ?? v.id}_op`; // en una tabla, todas usan la misma lista
  const aspecto = new Map(); // fila de survey → cómo se muestra
  const parametros = new Map(); // fila de survey → límites de una barra
  const filtros = new Map(); // fila de survey → qué opciones de su lista se muestran
  const pregunta = (v) => {
    const rel = abre(v), comun = [v.id, limpio(v.pregunta), ayudaDe(e, v)], debe = v.obligatoria ? "yes" : "", { tipo, apariencia, parametros: limites } = formaX(v);
    if (v.resume) { const { veces } = repite.find((r) => r.id === v.resume.grupo); survey.push(["calculate", v.id, nombreVariable(v), "", "", "", "", "", `if(${S(veces)} != ''${sinSuma.has(v.id) ? ` and sum(${S(sinSuma.get(v.id))}) = 0` : ""}, sum(${S(sumas.get(v.id))}), '')`]); return; }
    if (conOpciones(v)) {
      survey.push([`select_${v.clase === "multiple" ? "multiple" : "one"} ${listaDe(v)}`, ...comun, debe, rel, ...limite(v, variasX(v), avisoDeLimite(e, v)), ""]);
      if (apariencia && !deTabla.has(v.id)) aspecto.set(survey.length - 1, apariencia); else if (v.opciones.length > LISTA_LARGA) aspecto.set(survey.length - 1, "minimal autocomplete");
      const otra = listaSegun(e, v); if (otra) filtros.set(survey.length - 1, `${v.opciones.some((x) => !x.de) ? `${DEPENDE} = '' or ` : ""}${DEPENDE} = ${S(otra.id)}`);
      if (listaDe(v) === `${v.id}_op`) for (const x of v.opciones) choices.push([`${v.id}_op`, x.valor, limpio(x.rotulo), ...(otra ? [x.de ?? ""] : [])]);
      const pide = laQuePide(v); if (pide) survey.push(["text", campoDe(e, v), preguntaDe(e, pide), "", "", cumpleX(e, { v: v.id, vals: [pide.valor] }), "", "", ""]);
    } else if (v.clase === "entero") { survey.push([tipo ?? (esFecha(v) ? "date" : v.decimales ? "decimal" : "integer"), ...comun, debe, rel, ...limite(v, limitesX(v), avisoDeLimite(e, v)), ""]); if (apariencia) aspecto.set(survey.length - 1, apariencia); if (limites) parametros.set(survey.length - 1, limites); }
    else if (v.clase === "codigo") survey.push(["text", ...comun, "yes", "", v.cifras ? `regex(., '${patronCodigo(v)}')` : "", formatoDe(v), ""]);
    else survey.push(["calculate", v.id, nombreVariable(v), "", "", "", "", "", calculoX(e, v)]);
    for (const r of repite) if (r.veces === v.id) { const x = filasRepetidas(e, r, usados, choices); survey.push(...x.filas); for (const y of x.suma) sumas.set(...y); for (const y of x.faltan) sinSuma.set(...y); }
  };
  const control = filasDeControl(e, usados, (c, fuera) => (fuera ? condicionesDe(e, { ...c, seccion: variableDe(e, c.de)?.seccion }).map((y) => cumpleX(e, y)).join(" and ") : abre(c))); survey.push(...control.antes); choices.push(...control.opciones);
  for (const { seccion: s, variables } of bloques(e)) {
    if (s) { const n = idDesde(`s ${s.nombre}`, usados); usados.push(n); survey.push(["begin_group", n, limpio(s.nombre), "", "", abre(s), "", "", ""]); if (enUnaPantalla(e, s)) aspecto.set(survey.length - 1, enTabla(e, s) ? "table-list" : "field-list"); }
    const junta = s && enTabla(e, s); // una tabla solo lleva sus preguntas: lo demás va después de ella
    for (const v of variables) { if (!junta) survey.push(...control.junto("antes", v.id)); pregunta(v); if (!junta) survey.push(...control.junto("tras", v.id)); }
    if (s) survey.push(["end_group", "", "", "", "", "", "", "", ""]);
    if (junta) for (const v of variables) survey.push(...control.junto("antes", v.id, true), ...control.junto("tras", v.id, true));
  }
  survey.push(...control.despues);
  for (const i of e.indicadores) for (const c of calculosDe(e, i)) survey.push(["calculate", c.nombre, limpio(c.rotulo), "", "", "", "", "", c.expresion]);
  survey.push(...control.cierre);
  if (repite.length) survey.forEach((f, k) => { f[9] ??= k ? "" : "repeat_count"; });
  if (filtros.size) { const j = survey[0].length; survey.forEach((f, k) => { f[j] = k ? filtros.get(k) ?? "" : "choice_filter"; }); choices.forEach((f, k) => { f[3] ??= k ? "" : DEPENDE; }); }
  const conLista = [...e.variables, ...repite.flatMap((r) => r.preguntas)].filter((v) => v.opciones);
  if (conLista.some((v) => codigosSinDato(v).length)) { const j = choices[0].length, si = new Set(conLista.flatMap((v) => codigosSinDato(v).map((y) => `${v.id}_op ${y}`))); choices.forEach((f, k) => { f[j] = k ? (si.has(`${f[0]} ${f[1]}`) ? "yes" : "") : "sin_dato"; }); } // Kobo no la usa: queda para leer el formulario de nuevo
  if (aspecto.size) { const j = survey[0].length; survey.forEach((f, k) => { f[j] = k ? aspecto.get(k) ?? "" : "appearance"; }); }
  if (parametros.size) { const j = survey[0].length; survey.forEach((f, k) => { f[j] = k ? parametros.get(k) ?? "" : "parameters"; }); }
  if (survey.some((f) => f[4] === "yes")) { const j = survey[0].length, de = new Map([...e.variables, ...repite.flatMap((r) => r.preguntas)].map((v) => [v.id, v])); survey.forEach((f, k) => { f[j] = !k ? "required_message" : f[4] === "yes" ? avisoObligatoria(e, de.get(f[1])) : ""; }); }
  const estan = new Set(survey.slice(1).map((f) => f[1]).filter(Boolean)), citar = (id) => (estan.has(id) ? `\${${id}}` : nombreCitado(e, id)); // Kobo rechaza una cita a algo que no está
  for (const f of survey) for (const j of [2, 3, 7]) f[j] = sinCitasRotas(enCitas(f[j], citar));
  for (const f of choices) f[2] = sinCitasRotas(enCitas(f[2], citar));
  const porPantallas = [...aspecto.values()].some((x) => /-list$/.test(x)); // en la versión web hace falta decirlo para que cada sección sea una pantalla
  const auto = esAuto(identificacion(e)); // instance_name: en la lista de envíos se ve el código del registro y no el nombre del formulario
  return [
    { nombre: "survey", filas: survey, anchos: [26, 22, 44, 44, 10, 34, 30, 40, 70, ...(repite.length ? [16] : []), ...(filtros.size ? [36] : []), ...(aspecto.size ? [22] : []), ...(parametros.size ? [24] : []), ...(survey[0].includes("required_message") ? [40] : [])] },
    { nombre: "choices", filas: choices, anchos: [24, 20, 28, ...(filtros.size ? [20] : [])] },
    { nombre: "settings", filas: [["form_title", "form_id", "version", ...(auto ? [] : ["instance_name"]), ...(porPantallas ? ["style"] : [])], [limpio(e.nombre).replaceAll("${", "$ {"), idDesde(e.nombre), version, ...(auto ? [] : [`\${${identificacion(e).id}}`]), ...(porPantallas ? ["pages"] : [])]], anchos: [40, 32, 16, ...(auto ? [] : [20]), ...(porPantallas ? [12] : [])] },
  ];
}
