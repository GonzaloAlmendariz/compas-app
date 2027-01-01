// Un cambio en palabras: qué elemento, qué dato, cómo estaba y cómo queda. Funciones puras.
import { limpio } from "../util.js";
import { bastaUna, completa, conOpciones, cuenta, enLista, esFecha, hayMeta, metaEnTexto, nombreIndicador, nombreSeccion, nombreVariable, respuesta, saltosDe, variableDe, variablesDe } from "./estandar.js";
import { fechaEnTexto } from "./fechas.js";

export const CLASES = { indicadores: "Indicador", variables: "Pregunta", secciones: "Sección", reglas: "Regla", repeticiones: "Preguntas por integrante", control: "Dato de control", bases: "Base relacionada", sueltos: "Código sin encontrar", estudio: "Estudio", orden: "Orden", valores: "Decisión sobre un dato", repetidos: "Registro repetido", mantenidos: "Contradicción revisada" };
const TIPOS = { opciones: "Una opción", multiple: "Varias opciones", entero: "Número", calculada: "Calculada", codigo: "Identificación" }, ORDEN = { variables: "Orden de las preguntas", indicadores: "Orden de los indicadores", secciones: "Orden de las secciones", reglas: "Orden de las reglas", repeticiones: "Orden de los grupos", control: "Orden de los datos de control", bases: "Orden de las bases" };
const CUENTA = ["tipo", "une", "cuantas", "cond", "base", "num", "den", "pct", "mediana"], SALTO = ["si", "ademas", "abren"];
const ROTULOS = { nombre: "Nombre", origen: "Origen de la definición", definicion: "Datos de la matriz", pregunta: "Pregunta", ayuda: "Texto de ayuda", unidad: "Unidad", prefijo: "Prefijo", cifras: "Cifras", minimo: "Mínimo", maximo: "Máximo", tope: "Máximo de respuestas", mensaje: "Mensaje de error", uno: "Registro, en singular", varios: "Registro, en plural" };
const SI_NO = { hastaHoy: "Fecha posterior a hoy no admitida",  cruce: "Cruce de resultados", decimales: "Decimales", auto: "Código automático", guarda: "Respuestas en Resultados", conserva: "En el formulario sin ningún indicador", ponderar: "Pesos de muestreo", continuo: "Registro continuo" };
const OTROS = { idiomas: "Traducción", seccion: "Sección", tramos: "Tramos", segun: "Lista según otra respuesta", cuentan: "Condiciones que se cuentan", suman: "Partes del total", pesos: "Pesos del total", noSabe: "Respuestas \"No sabe\"", noResponde: "Código sin respuesta", fecha: "Fecha del registro", enArchivo: "Columna en el formulario original" };

const junto = (x, campos, cual) => { const y = { ...x }; for (const [k, c] of Object.entries(campos)) if (c[cual] === undefined) delete y[k]; else y[k] = c[cual]; return y; };
const nombreEn = { indicadores: nombreIndicador, variables: nombreVariable, secciones: nombreSeccion, bases: (b) => limpio(b.nombre) || "Base sin nombre" };
export const nombreDe = (clase, x) => nombreEn[clase]?.(x) ?? (limpio(x?.nombre) || limpio(x?.pregunta) || CLASES[clase]);
const condicion = (e, c) => { const v = variableDe(e, c.v), r = respuesta(e, c, true); return v && r ? `${nombreVariable(v)} es ${r}` : ""; };
const salto = (e, x) => { const l = saltosDe(x).filter(completa).map((c) => condicion(e, c)); return !l.length ? "Siempre" : l.every(Boolean) ? `Si ${enLista(l, bastaUna(x) ? "o" : "y")}` : ""; };
const formula = (e, i) => (variablesDe(i).every((id) => variableDe(e, id)) ? cuenta(e, i) : ""); // con una pregunta que ya no está, no se puede escribir

/** Las opciones que entran, salen o cambian de texto. */
function deOpciones(a = [], b = []) {
  const out = [], de = new Map(a.map((o) => [o.valor, o])), t = (o) => limpio(o.rotulo) || "Sin texto", nuevas = b.filter((o) => !de.has(o.valor)), quitadas = a.filter((o) => !b.some((x) => x.valor === o.valor)), otras = b.filter((o) => de.has(o.valor) && t(o) !== t(de.get(o.valor)));
  if (quitadas.length) out.push({ que: quitadas.length > 1 ? "Opciones que se quitan" : "Opción que se quita", antes: quitadas.map(t).join(", ") });
  if (nuevas.length) out.push({ que: nuevas.length > 1 ? "Opciones que se añaden" : "Opción que se añade", despues: nuevas.map(t).join(", ") });
  for (const o of otras) out.push({ que: "Texto de una opción", antes: t(de.get(o.valor)), despues: t(o) });
  return out.length ? out : [{ que: "Orden o ajustes de las opciones" }];
}

/** Si la cuenta es la misma y solo cambian las respuestas que entran, cuáles. null si cambió algo más. */
function soloRespuestas(e, a, b, campos) {
  if (CUENTA.some((k) => k in campos && k !== "cond" && k !== "base")) return null;
  const out = [];
  for (const en of ["cond", "base"]) {
    if (!(en in campos)) continue; const x = a[en] ?? [], y = b[en] ?? []; if (x.length !== y.length || x.some((c, k) => c.v !== y[k].v || !respuesta(e, c) || !respuesta(e, y[k]))) return null;
    x.forEach((c, k) => { const [r, t] = [respuesta(e, c), respuesta(e, y[k])], n = nombreVariable(variableDe(e, c.v)); if (r !== t) out.push([en === "base" ? `Límite de la base, ${n}` : n, r, t]); });
  }
  return out.length ? out : null;
}

function deCampos(e, clase, x, campos) {
  const a = junto(x, campos, "antes"), b = junto(x, campos, "despues"), hay = (l) => l.some((k) => k in campos), out = [], poner = (que, antes, despues) => out.push({ que, ...(antes && { antes }), ...(despues && { despues }) });
  if (clase === "indicadores") {
    if (hay(CUENTA)) for (const [que, x, y] of soloRespuestas(e, a, b, campos) ?? [["Cuenta", formula(e, a), formula(e, b)]]) poner(que, x, y);
    if (hay(["meta", "sentido"]) && (hayMeta(a) || hayMeta(b))) poner("Meta", metaEnTexto(e, a) || "Sin meta", metaEnTexto(e, b) || "Sin meta");
  }
  if (clase === "bases") {
    const t = (id) => { const v = id && variableDe(e, id); return v ? nombreVariable(v) : "Otra pregunta"; };
    if (hay(["uno"])) poner("Cada fila, en singular", a.uno || "En blanco", b.uno || "En blanco"); if (hay(["varios"])) poner("Cada fila, en plural", a.varios || "En blanco", b.varios || "En blanco"); if (hay(["liga"])) poner("Se une por", t(a.liga), t(b.liga));
    campos = Object.fromEntries(Object.entries(campos).filter(([k]) => !["uno", "varios", "liga"].includes(k)));
  }
  if (clase === "variables" && hay(["clase"])) poner("Tipo de respuesta", TIPOS[a.clase], TIPOS[b.clase]);
  if ("opciones" in campos && (conOpciones(a) || conOpciones(b))) out.push(...deOpciones(a.opciones, b.opciones));
  if (hay(SALTO)) poner("Condición de la pregunta", salto(e, a), salto(e, b));
  for (const [k, c] of Object.entries(campos)) {
    if (k === "nombre" && "pregunta" in campos && limpio(b.nombre) === limpio(b.pregunta)) continue;
    if (k in SI_NO) poner(SI_NO[k], c.antes ? "Sí" : "No", c.despues ? "Sí" : "No");
    else if (k in ROTULOS) { const t = (y) => (y === undefined || y === null || y === "" ? "En blanco" : (k === "minimo" || k === "maximo") && esFecha(b) ? fechaEnTexto(y) : String(y)); poner(esFecha(b) && k === "minimo" ? "Primera fecha" : esFecha(b) && k === "maximo" ? "Última fecha" : ROTULOS[k], t(c.antes), t(c.despues)); }
    else if (k === "seccion") { const t = (id) => (id ? nombreSeccion((e.secciones ?? []).find((s) => s.id === id) ?? { nombre: "Otra sección" }) : "Sin sección"); poner("Sección", t(c.antes), t(c.despues)); }
    else if (k in OTROS) poner(OTROS[k]);
  }
  const vistos = out.filter((y, i) => y.antes !== y.despues || (!y.antes && !y.despues && out.findIndex((z) => z.que === y.que) === i));
  return vistos.length ? vistos : [{ que: "Ajustes" }];
}

/**
 * @returns [{ clase, id, nombre, lineas: [{ que, antes?, despues? }] }] , una entrada por elemento. Sin antes ni despues, solo se sabe que cambió
 */
export function describir(e, partes) {
  return partes.map((p) => {
    if (p.clase === "orden") return { clase: "orden", id: p.id, nombre: ORDEN[p.id], lineas: [] };
    if (p.nuevo || p.quitado) return { clase: p.clase, id: p.id, nombre: nombreDe(p.clase, p.nuevo ?? p.quitado), lineas: [{ que: p.nuevo ? "Se añade" : "Se quita" }] };
    if (p.clase === "estudio") return { clase: "estudio", id: "estudio", nombre: "Estudio", lineas: deCampos(e, "estudio", {}, p.campos) };
    if (!CLASES[p.clase] || p.campos.decision) return { clase: p.clase, id: p.id, nombre: CLASES[p.clase] ?? "Cambio", lineas: [{ que: p.campos.decision.despues ? "Se cambió la decisión" : "Se retiró la decisión" }] };
    const x = (e[p.clase] ?? []).find((y) => y.id === p.id || y.id === p.de) ?? { id: p.id, cond: [], base: [], tipo: p.campos.tipo?.despues ?? "porcentaje", nombre: p.campos.nombre?.despues };
    return { clase: p.clase, id: x.id, nombre: nombreDe(p.clase, x), lineas: [...(p.de && p.de !== p.id ? [{ que: "Columna en la base", antes: p.de, despues: p.id }] : []), ...(Object.keys(p.campos).length ? deCampos(e, p.clase, x, p.campos) : [])] };
  });
}
const EN_PLURAL = { indicadores: "indicadores", variables: "preguntas", secciones: "secciones" }, corta = (y) => (y.antes && y.despues && (y.antes + y.despues).length < 60 ? `${y.que}: de ${y.antes} a ${y.despues}` : null);
/** Un cambio en pocas palabras, para una lista: "Meta: de 80 % o más a 75 % o más". */
export function enBreve(e, partes) {
  const l = describir(e, partes), [x] = l, y = x?.lineas[0];
  if (!x) return "Sin cambios";
  const b = partes.find((p) => p.clase === "bases" && (p.nuevo || p.quitado)); if (b && l.length > 1) return `Se ${b.nuevo ? "añade" : "quita"} la base "${nombreDe("bases", b.nuevo ?? b.quitado)}"`; // sus preguntas van con ella
  if (l.length > 1) { const varios = (l.every((z) => z.clase === x.clase) && EN_PLURAL[x.clase]) || "elementos", [k] = l.map((z) => z.lineas[0]); return k?.antes && l.every((z) => z.lineas.length === 1 && z.lineas[0].que === k.que && z.lineas[0].antes === k.antes && z.lineas[0].despues === k.despues) ? `${corta(k) ?? k.que}, en ${l.length} ${varios}` : `Cambios en ${l.length} ${varios}`; }
  return !y ? x.nombre : corta(y) && x.lineas.length === 1 ? corta(y) : `${y.que}${x.lineas.length > 1 ? ` y ${x.lineas.length - 1} más` : y.antes || y.despues ? `${y.antes && y.despues ? "" : `: ${y.antes ?? y.despues}`}` : ""}`;
}
/** Por qué una parte de una solicitud no se aplicaría, con lo que hay hoy. */
export function choqueEnTexto(e, { parte: p, motivo, campo }) {
  const quien = p.clase === "orden" ? ORDEN[p.id] : `"${nombreDe(p.clase, (e[p.clase] ?? []).find((x) => x.id === p.id || x.id === p.de) ?? p.nuevo ?? p.quitado ?? { nombre: p.campos?.nombre?.antes ?? p.id })}"`;
  if (motivo === "falta") return `${quien} ya no está en el estudio.`;
  if (motivo === "archivos") return `${quien} tiene un archivo cargado. Se quita desde Bases.`;
  if (motivo === "relacion") return `${quien} depende de una base o de una pregunta que no entra.`;
  if (motivo === "existe") return `${quien} ya existe y es distinto.`;
  const x = campo && p.campos && describir(e, [{ ...p, de: undefined, campos: { [campo]: p.campos[campo] } }])[0]?.lineas[0];
  return x && x.que !== "Ajustes" ? `${quien}: ${x.que.toLowerCase()} se cambió después de la propuesta.` : `${quien} se cambió después de la propuesta.`;
}
