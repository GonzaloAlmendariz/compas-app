// El estándar de un estudio: indicadores, variables y padrón. Es un objeto de datos.
//
// estudio = {
//   nombre, revisor, uno: "hogar", varios: "hogares",
//   indicadores: [{ id, nombre, origen, meta, sentido, tipo: "porcentaje" | "conteo" | "suma" | "promedio" | "razon", une: "todas" | "alguna" | "minimo", cuantas, cond, base, num, den }]
//     une "minimo": se cumplen al menos "cuantas" de las condiciones
//     cond y base: [{ id, v: variable, vals: [valor] } o { id, v: variable, op: ">=" | "<=" | "=" | ">" | "<", n }]
//     vals en una pregunta de varias opciones: basta una, o con todas: true hacen falta todas. sentido: "baja" si la meta es llegar a esa cifra o menos
//     conteo: cuántos registros cumplen cond. Sin condiciones, cuántos hay en la base. suma: el total de num. Los dos se acumulan con cada registro que llega
//     pct: true en una razón: se expresa como porcentaje, por ejemplo personas que cumplen entre todas las personas
//     distintos: en un conteo, la variable cuyos valores distintos se cuentan: personas y no asistencias
//     num y den: variable que se promedia o se suma, y variable del divisor
//   secciones: [{ id, nombre, si, pantalla, tabla }]                                     grupos de preguntas. si y ademas: igual que en una pregunta. pantalla: true si va en una sola pantalla. tabla: true si además va como tabla
//   variables: [{ id, nombre, pregunta, ayuda, clase, cruce, si, seccion, enArchivo: su columna en el XLSForm del que vino, si es otra }]
//     clase "codigo":    uso: "identificacion", prefijo, cifras. Hay una sola. auto: true si nadie lo escribe: viene de Kobo o se asigna al cargar
//     clase "opciones":  opciones: [{ valor, rotulo }]
//     en las dos, segun: otra pregunta de una opción, y en cada opción de: su valor con el que aparece (listas.js)
//     en las dos, especifica: true en la opción que pide escribir cuál (especificar.js)
//     clase "multiple":  opciones: [{ valor, rotulo, sola }]. El valor son nombres separados por espacio, en el orden de la lista. sola: no se combina
//     clase "entero":    minimo, maximo, unidad, tramos: [desde], decimales: true si admite decimales, noSabe: 99 si ese número dice que no se sabe, y noResponde: 98 si otro dice que no responde. fecha: true si es una fecha, que se guarda como un número de días (fechas.js)
//     clase "calculada": a, op: "div" | "por" | "mas" | "menos", b, unidad. b puede ser un número fijo, como 7. Con op: "dias" | "semanas" | "meses" | "anos", el tiempo de la fecha a a la fecha b. O bien op: "cuenta", cuentan: [condición con id]: cuántas se cumplen. O bien op: "total", suman: [id de un número o de una pregunta con puntos], media: true si es el promedio, pesos: { [id]: número mayor que cero, si no es 1 }. Un cálculo puede usar otro
//     clase "codigo" con enlaza: true: el código de un caso de otra base, como la persona de cada asistencia. No identifica al registro
//     base: id de la base relacionada de la que viene. No se pregunta (bases.js)
//     conserva: true si va en el formulario por sí sola, sin un indicador que la use. La lleva toda pregunta añadida a mano o traída de Kobo
//     auto: true en una fecha que no se pregunta: el formulario pone el día en que se llena. En papel y en plantillas se escribe
//     hastaHoy: true en una fecha que no puede ser posterior al día del registro. Lo comprueba el formulario. tope: cuántas respuestas se pueden marcar. mensaje: lo que se lee si la respuesta no se admite, en lugar del aviso de la app
//     obligatoria: true si el formulario no deja seguir sin contestarla. forma: cómo se presenta, sin cambiar el dato (formas.js)
//     cruce: true si los resultados se separan por ella. si: null | condición sin id, se pregunta solo si se cumple. ademas: [condición], las otras que también deben cumplirse. abren: "alguna" si basta con una
//   repeticiones: preguntas por cada integrante, parcela o compra, y su resumen en una variable con resume. Están descritas en repeticiones.js
//   reglas y mantenidos: coherencia entre dos respuestas. Están descritas en reglas.js
//   control:   datos que identifican o verifican el registro y no se calculan. Están descritos en control.js
//   idiomas:   textos del formulario en otros idiomas. Están descritos en idiomas.js
//   noSabe?:   "sinDato" | "respuesta"     cómo cuentan las opciones que dicen "No sabe" (no-sabe.js)
//   bases, sueltos: otras bases relacionadas por un código. Están descritas en bases.js
//   continuo?: true si los registros siguen llegando y van todos juntos, sin línea base ni cierre
//   fecha?:    id de la variable con la fecha de cada registro. Sin elegir, la primera del formulario. null: ninguna (tablero.js)
//   fijada:    null | { fecha, autor, conDatos, indicadores, variables }     copia de la definición
//   padron:    [{ codigo, grupo }]                                            casos previstos
//   fuentes:   [{ id, nombre, archivo, cargada, medicion, preguntas: { [variable]: "igual" | "distinta" | "sin_confirmar" }, sinOpciones: { [variable]: [valor] },
//                 pesos?: encabezado de la columna con pesos de muestreo. El de cada fila va en "#peso" (pesos.js),
//                 origen?: "recuerdo" | "registros", si los datos se obtuvieron después de la medición,
//                 columnas: { [variable]: encabezado }, filas: [{ [variable]: valor como llegó }] }]
//   distintos?: [clave]   códigos parecidos que una persona revisó y son casos distintos (parecidos.js)
//   periodos?: { [medición]: texto }                                          cuándo se hizo cada medición, como lo escribe el equipo
//   ponderar?: true si las cifras usan los pesos de muestreo de las fuentes (pesos.js). fijada lo guarda
//   valores:   { [clave de lectura]: { valor, autor, fecha, motivo } }   valor null: queda sin dato, por decisión
//   repetidos: { [medición|código]: { registro, autor, fecha, motivo } }
// }
// Las pantallas reciben una vista del estudio con "indicador", el elegido. La crea conIndicador y no se guarda.
import { usadasEn } from "./repeticiones.js";
import { conPuntos } from "./puntos.js";
import { listaSegun, sinLugar } from "./listas.js";
import { erroresDeControl } from "./control.js";
import { numerosDe } from "./en-orden.js";
import { erroresDeRepeticion, resumenEnTexto } from "./repeticiones.js";
import { clave, idDesde, limpio, redondear } from "../util.js";
import { TIEMPOS, fechaEnTexto } from "./fechas.js";

// En orden de tiempo. Hasta cuatro seguimientos: cada uno se ofrece cuando el anterior ya se usa
export const MEDICIONES = [{ id: "base", nombre: "Línea base" }, { id: "seguimiento", nombre: "Seguimiento" }, ...[2, 3, 4].map((n) => ({ id: `seguimiento${n}`, nombre: `Seguimiento ${n}` })), { id: "cierre", nombre: "Cierre" }, { id: "registro", nombre: "Registro continuo" }];
// Los registros siguen llegando y no hay un antes y un después que comparar: todos van juntos y se separan por su fecha
export const CONTINUO = "registro";
/** La medición que se propone para lo primero que llega. */
export const primeraMedicion = (e) => (e.continuo ? CONTINUO : "base");
/** Las mediciones que se pueden elegir en este estudio. ya: la elegida en ese momento, que se ofrece siempre. */
export function medicionesPara(e, ya) {
  const usa = (id) => id === ya || [...(e.fuentes ?? []), ...(e.pedidos ?? [])].some((x) => x.medicion === id);
  if (e.continuo) return MEDICIONES.filter((m) => m.id === CONTINUO || usa(m.id)).sort((a, b) => (b.id === CONTINUO) - (a.id === CONTINUO));
  return MEDICIONES.filter((m, i) => m.id === CONTINUO ? usa(m.id) : !/\d$/.test(m.id) || usa(m.id) || usa(MEDICIONES[i - 1].id));
}
/** La medición que nombra un valor escrito, o undefined. "Seguimiento 1" es el primero. */
export const medicionDe = (valor) => { const t = clave(valor).replace(/^(seguimiento) ?1$/, "$1"); return MEDICIONES.find((m) => m.id !== CONTINUO && (clave(m.nombre) === t || m.id === t))?.id; };
/** La medición dentro de una oración: "la línea base", "el seguimiento 2". */
export const enOracion = (id) => `${id === "base" ? "la" : "el"} ${nombreMedicion(id).toLowerCase()}`;
/** Cuándo se obtuvieron los datos de una fuente. Sin origen, en la medición. */
export const OBTENCION = [["", "En la medición"], ["recuerdo", "Después, por recuerdo"], ["registros", "Después, con registros de la época"]];
const TARDIO = { recuerdo: (f) => `Los datos de "${f.nombre}" se obtuvieron después, por lo que las personas recordaban. No se puede medir cuánto cambia eso la cifra`, registros: (f) => `Los datos de "${f.nombre}" se obtuvieron después, de registros de la época. No se puede medir cuánto cambia eso la cifra` };
/** Advertencia de una fuente reconstruida, o "". */
export const reconstruida = (f) => TARDIO[f.origen]?.(f) ?? "";
export const periodoDe = (e, m) => (typeof e.periodos?.[m] === "string" ? limpio(e.periodos[m]) : "");
/** "Línea base: marzo de 2026. Cierre: noviembre de 2026.", o "". */
export const periodosEnTexto = (e, ms) => ms.filter((m) => periodoDe(e, m.id)).map((m) => `${m.nombre}: ${periodoDe(e, m.id).replace(/\.$/, "")}.`).join(" ");
export const nombreMedicion = (id) => MEDICIONES.find((m) => m.id === id)?.nombre ?? "";
/** Para nombrarla junto a una fuente o un registro. En un registro continuo no hace falta: hay una sola. */
export const medicionAparte = (id) => (id === CONTINUO ? "" : nombreMedicion(id));
/** Dentro de una frase: "en línea base" o "en este estudio". */
export const medicionEnFrase = (id) => (id === CONTINUO ? "este estudio" : nombreMedicion(id).toLowerCase());
export const ORIGENES = ["Equipo técnico", "Financiador"];

export const TIPOS = [
  { id: "porcentaje", nombre: "Porcentaje", detalle: "Registros que cumplen, entre los que tienen dato" },
  { id: "conteo", nombre: "Conteo", detalle: "Cuántos registros hay, o cuántos cumplen" },
  { id: "suma", nombre: "Suma", detalle: "Total de una variable numérica" },
  { id: "promedio", nombre: "Promedio", detalle: "Media de una variable numérica" },
  { id: "mediana", nombre: "Mediana", detalle: "Valor del medio de una variable numérica" },
  { id: "razon", nombre: "Razón de totales", detalle: "Total de una variable entre el total de otra" },
  { id: "parte", nombre: "Porcentaje de un total", detalle: "Personas que cumplen, entre todas las personas" },
];
/** El tipo como se elige. "parte" es una razón que se expresa en porcentaje, y "mediana", un promedio que se resume con su valor del medio. */
export const tipoDe = (i) => (i.tipo === "razon" && i.pct ? "parte" : esMediana(i) ? "mediana" : i.tipo);
export const conTipo = ({ pct: _, mediana: __, ...i }, tipo) => (tipo === "parte" ? { ...i, tipo: "razon", pct: true } : tipo === "mediana" ? { ...i, tipo: "promedio", mediana: true } : { ...i, tipo });
export const esMediana = (i) => i.tipo === "promedio" && Boolean(i.mediana);
/** Si se define con condiciones sobre cada registro: un porcentaje o un conteo. */
export const porCondiciones = (i) => i.tipo === "porcentaje" || i.tipo === "conteo";
/** Si la cifra es una cantidad que crece con cada registro. */
export const seAcumula = (i) => i.tipo === "conteo" || i.tipo === "suma";
/** Si la cifra se lee en la unidad de una sola variable. */
const enSuUnidad = (i) => i.tipo === "promedio" || i.tipo === "suma";
/** Si la cifra es un porcentaje. */
export const esPct = (i) => i.tipo === "porcentaje" || tipoDe(i) === "parte";
export const SIGNOS = { ">=": "o más", "<=": "o menos", "=": "exactamente", ">": "más de", "<": "menos de" };
export const esEstricto = (op) => op === ">" || op === "<"; // el signo se lee antes del número: "más de 3"
/** Variables de las que sale una calculada. Ninguna si no lo es. */
export const origenesDe = (v) => [...new Set(v.clase !== "calculada" ? [] : v.op === "cuenta" ? v.cuentan.map((c) => c.v) : v.op === "total" ? v.suman : [v.a, v.b].filter((x) => x !== null && typeof x !== "number"))];
export const esFecha = (v) => v?.clase === "entero" && Boolean(v.fecha);
/** Tiempo entre dos fechas. */
export const esTiempo = (v) => v?.clase === "calculada" && Object.hasOwn(TIEMPOS, v.op);
/** Fechas que puede usar un cálculo de tiempo. */
export const fechasDe = (e) => e.variables.filter(esFecha);
/** El segundo término de una operación es un número y no otra variable. null mientras se escribe. */
export const conFijo = (v) => v?.clase === "calculada" && !v.cuentan && !v.suman && !esTiempo(v) && (v.b === null || typeof v.b === "number");
export const esConteo = (v) => v?.clase === "calculada" && v.op === "cuenta";
/** Suma de varios números. El que no correspondía suma cero, y si falta uno no hay total. */
/** Cuánto pesa una parte de un total. Sin decirlo, 1. */
export const pesoDe = (v, id) => (v.pesos?.[id] === undefined ? 1 : v.pesos[id]);
/** "0.4 × Piso", o "Piso" si pesa 1. */
export const conPeso = (e, v, id) => `${pesoDe(v, id) > 0 && pesoDe(v, id) !== 1 ? `${pesoDe(v, id)} × ` : ""}${nombreVariable(variableDe(e, id))}`;
/** Los pesos de las partes que quedan, sin los que valen 1. */
export const soloPesos = (v, suman, pesos = v.pesos) => { const l = Object.entries(pesos ?? {}).filter(([id, w]) => suman.includes(id) && w !== 1 && w !== undefined); return l.length ? Object.fromEntries(l) : undefined; };
export const conPesosDistintos = (v) => esTotal(v) && v.suman.some((id) => v.pesos?.[id] !== undefined && v.pesos[id] !== 1);
export const esTotal = (v) => v?.clase === "calculada" && v.op === "total";
export const OPERACIONES = { div: "÷", por: "×", mas: "+", menos: "−" };

export const variableDe = (e, id) => e.variables.find((v) => v.id === id);
export const identificacion = (e) => e.variables.find((v) => v.clase === "codigo" && !v.enlaza);
/** El código de un caso de otra base. */
export const esEnlace = (v) => v?.clase === "codigo" && Boolean(v.enlaza);
/** Viene de otra base, o se calcula con algo que viene de ella: el formulario no lo puede preguntar ni calcular. */
export const deOtraBase = (e, v) => Boolean(v?.base) || (v?.clase === "calculada" && origenesDe(v).some((id) => deOtraBase(e, variableDe(e, id))));
const ligaDe = (e, v) => (v?.base ? e.bases?.find((b) => b.id === v.base)?.liga : undefined);
/** Un código que nadie escribe: viene en el archivo de Kobo o lo pone Compás al cargar. No se pregunta ni se pide. */
export const esAuto = (v) => v?.clase === "codigo" && Boolean(v.auto);
/** La fecha que pone el formulario: el día en que se llena. En papel o en una plantilla sí se escribe, porque ahí nadie la pone. */
export const esDelDia = (v) => esFecha(v) && Boolean(v.auto);
/** Lo que el formulario registra sin preguntarlo. */
export const sinPreguntar = (v) => esAuto(v) || esDelDia(v);
/** La fecha con que un registro se ubica en el tiempo: la elegida, o la primera del formulario que no sea de nacimiento. e.fecha null: ninguna. */
export const fechaDelRegistro = (e) => (e.fecha === null ? null : e.variables.find((v) => v.id === e.fecha && esFecha(v)) ?? e.variables.find((v) => esFecha(v) && !v.base && !/nacim|nacio/.test(clave(`${v.id} ${v.nombre} ${v.pregunta}`))) ?? null);
export const cruces = (e) => e.variables.filter((v) => v.cruce);
export const conOpciones = (v) => v?.clase === "opciones" || v?.clase === "multiple";
export const seccionDe = (e, v) => (v.seccion && e.secciones?.find((s) => s.id === v.seccion)) || null;
export const nombreSeccion = (s) => limpio(s.nombre) || "Sección sin nombre";
export const completa = (c) => Boolean(c?.o ? c.o.every(completa) : c?.vals ? c.vals.length : typeof c?.n === "number");
/** Condiciones propias de una pregunta o una sección. */
export const saltosDe = (x) => [x?.si, ...(x?.ademas ?? [])].filter(Boolean);
export const conSaltos = (x, lista, basta = bastaUna(x)) => { const { ademas, abren, ...y } = x; return { ...y, si: lista[0] ?? null, ...(lista.length > 1 && { ademas: lista.slice(1), ...(basta && { abren: "alguna" }) }) }; };
/** Si basta con que se cumpla una de sus condiciones. */
export const bastaUna = (x) => x?.abren === "alguna" && saltosDe(x).length > 1;
/** Las mismas, como condiciones que deben cumplirse todas. Las unidas con "o" van juntas en una sola: { o: [condiciones] }. */
const exigidas = (x) => (bastaUna(x) ? [{ o: saltosDe(x) }] : saltosDe(x));
/** La pregunta numérica que dice cuántas veces se repite lo que resume una variable, o null. */
export const vecesDe = (e, v) => (v.resume && variableDe(e, e.repeticiones?.find((r) => r.id === v.resume.grupo)?.veces)) || null;
/** Todas las condiciones de una pregunta: las de su sección, las propias y, si resume lo que se repite, las de la pregunta que dice cuántas veces. */
const todosLosSaltos = (e, v) => [...exigidas(seccionDe(e, v)), ...exigidas(v), ...(vecesDe(e, v) ? todosLosSaltos(e, vecesDe(e, v)) : [])];
/** Condiciones que deben cumplirse para hacer una pregunta. Sin respuesta elegida, una condición todavía no rige. */
export const condicionesDe = (e, v) => todosLosSaltos(e, v).filter(completa);
/** Variables de las que depende otra para estar en el formulario: las de su cálculo o la que dice cuántas veces se repite. */
export const dependeDe = (e, v) => (ligaDe(e, v) ? [ligaDe(e, v)] : vecesDe(e, v) ? [vecesDe(e, v).id] : origenesDe(v));
/** Si una variable sale de otra, por su cálculo o por una condición, directamente o a través de otras. */
export function sale(e, id, de) {
  const vistas = new Set([id]);
  for (const x of vistas) { const v = variableDe(e, x); for (const y of !v ? [] : [...dependeDe(e, v), ...saltosDe(v).map((c) => c.v), ...saltosDe(seccionDe(e, v)).map((c) => c.v)]) { if (y === de) return true; vistas.add(y); } }
  return false;
}
/** Números que pueden entrar en un cálculo: preguntas u otros cálculos que no salgan de él. */
export const operandos = (e, id) => e.variables.filter((x) => esNumero(x) && x.id !== id && !sale(e, x.id, id));
/** Lo que puede entrar en un total: números, y preguntas de opciones por los puntos de cada respuesta. */
export const sumables = (e, id) => e.variables.filter((x) => (esNumero(x) || conOpciones(x)) && x.id !== id && !sale(e, x.id, id));
/** Una variable que sale de sí misma, o undefined. */
export const circular = (e) => e.variables.find((v) => sale(e, v.id, v.id));
export const esNumero = (v) => (v?.clase === "entero" && !v.fecha) || v?.clase === "calculada";
export const rotuloDe = (v, valor) => v.opciones?.find((o) => o.valor === valor)?.rotulo ?? "";
export const nombreVariable = (v) => (limpio(v.nombre) || limpio(v.pregunta) || v.id)?.replace(/\$\{\s*([^{}]+?)\s*\}/g, "[$1]");
export const nombreIndicador = (i) => limpio(i.nombre) || "Indicador sin nombre";

/** Vista del estudio con un indicador elegido, o el primero. Lleva también cómo se llama cada registro. */
export function conIndicador(e, id) {
  const i = e.indicadores.find((x) => x.id === id) ?? e.indicadores[0];
  return { ...e, indicador: i ? { ...i, uno: e.uno, varios: e.varios } : null };
}
export const elegido = (e) => e.indicador ?? e.indicadores[0];

export const enLista = (a, y = "y") => { if (a.length < 2) return a.join(""); const u = clave(a.at(-1)).replace(/^"/, ""); return `${a.slice(0, -1).join(", ")} ${y === "y" && /^h?i(?!e)/.test(u) ? "e" : y === "o" && /^h?o/.test(u) ? "u" : y} ${a.at(-1)}`; };

// ---------- Relaciones ----------
/** Variables que un indicador nombra. */
/** Todas las que se preguntan: primero las que usa el formulario, después las que nadie usa todavía. Una fuente guarda ambas, así un cruce nuevo no obliga a cargarla otra vez. */
export const paraCargar = (e) => { const p = preguntasDe(e); return [...p, ...e.variables.filter((v) => v.clase !== "calculada" && !v.base && !p.includes(v))]; };
export const variablesDe = (i) => [...new Set([...(porCondiciones(i) ? i.cond.map((c) => c.v) : [i.num, i.tipo === "razon" ? i.den : null]), ...i.base.map((c) => c.v), i.tipo === "conteo" ? i.distintos : null].filter(Boolean))];
/** Las que nombra y las que hacen falta para conocerlas: partes de un cálculo y condiciones de una pregunta. */
export function necesarias(e, i) {
  const out = new Set(variablesDe(i));
  for (const id of out) { const v = variableDe(e, id); for (const x of !v ? [] : [...origenesDe(v), ...(ligaDe(e, v) ? [ligaDe(e, v)] : []), ...todosLosSaltos(e, v).flatMap((c) => (c.o ?? [c]).map((x) => x.v))]) out.add(x); }
  return out;
}
/** Preguntas de las que depende el indicador, sin las calculadas. */
export const preguntasDelIndicador = (e, i = elegido(e)) => { const n = necesarias(e, i); return e.variables.filter((v) => n.has(v.id) && v.clase !== "calculada" && !v.base); };

/** Las edades por fecha de nacimiento que usa un resumen: necesitan la fecha hasta la que se cuentan. */
const edadesDe = (e, v) => { const r = v.resume && e.repeticiones?.find((x) => x.id === v.resume.grupo); return r?.preguntas.some((p) => p.nace) ? usadasEn(r, [v]).filter((p) => p.nace) : []; };
/** Para qué sirve cada variable: Map(id → [{ tipo, id, nombre }]). Lo que no sirve para nada queda fuera del formulario, salvo lo que se conserva. conservadas: false deja solo los usos de un indicador, un cruce o una condición. */
export function usos(e, conservadas = true) {
  const u = new Map(e.variables.map((v) => [v.id, []])), poner = (id, x) => u.get(id)?.push(x);
  for (const v of e.variables) {
    if (v.clase === "codigo" && !v.enlaza) poner(v.id, { tipo: "identificacion", nombre: "Identificación" });
    if (v.cruce) poner(v.id, { tipo: "cruce", nombre: "Cruce de resultados" });
    if (conservadas && v.conserva && v.clase !== "codigo") poner(v.id, CONSERVADA);
  }
  for (const b of e.bases ?? []) poner(b.liga, { tipo: "relacion", base: b.id, nombre: `Relación con ${limpio(b.nombre)}` });
  if (e.continuo || e.fecha) { const f = fechaDelRegistro(e); if (f) poner(f.id, { tipo: "fecha", nombre: "Fecha del registro" }); }
  // Lo que se conserva por cada integrante necesita saber cuántos son y hasta qué fecha se cuenta su edad
  if (conservadas) for (const r of e.repeticiones ?? []) { const l = usadasEn(r, [], true); if (l.length) for (const x of new Set([r.veces, ...l.map((p) => p.nace?.hasta)])) poner(x, { tipo: "repite", nombre: `Preguntas por cada ${limpio(r.uno) || "integrante"}` }); }
  for (const i of e.indicadores) for (const id of variablesDe(i)) poner(id, { tipo: "indicador", id: i.id, nombre: nombreIndicador(i) });
  for (const c of e.control ?? []) for (const x of new Set(saltosDe(c).map((y) => y.v))) poner(x, { tipo: "salto", control: c.id, nombre: `Condición de "${limpio(c.pregunta) || "un dato de control"}"` });
  const hechas = new Set(), secciones = new Set();
  for (let otra = true; otra;) {
    otra = false;
    for (const v of e.variables) {
      if (hechas.has(v) || !u.get(v.id).length) continue;
      hechas.add(v); otra = true;
      for (const x of new Set(saltosDe(v).map((c) => c.v))) poner(x, { tipo: "salto", id: v.id, nombre: `Condición de "${nombreVariable(v)}"` });
      if (listaSegun(e, v)) poner(v.segun, { tipo: "salto", id: v.id, nombre: `Lista de "${nombreVariable(v)}"` });
      const s = seccionDe(e, v);
      if (s && !secciones.has(s)) { secciones.add(s); for (const x of new Set(saltosDe(s).map((c) => c.v))) poner(x, { tipo: "salto", seccion: s.id, nombre: `Condición de la sección "${nombreSeccion(s)}"` }); }
      for (const p of edadesDe(e, v)) poner(p.nace.hasta, { tipo: "calculo", id: v.id, nombre: `Cálculo de "${nombreVariable(p)}"` });
      if (!v.base) for (const x of dependeDe(e, v)) poner(x, { tipo: "calculo", id: v.id, nombre: `Cálculo de "${nombreVariable(v)}"` });
    }
  }
  for (const [id, l] of u) if (l.length > 1) u.set(id, l.filter((x) => x !== CONSERVADA));
  return u;
}
const CONSERVADA = { tipo: "conservada", nombre: "Sin indicador" };
export const usoDe = (e, v) => usos(e).get(v.id).map((x) => x.nombre).join(", ") || "Sin uso";
/** Las que ningún indicador, cruce ni condición necesita, se conserven o no. */
export const sinUsar = (e) => { const u = usos(e, false); return e.variables.filter((v) => !u.get(v.id).length); };
/** Variables que entran al formulario. */
export const enFormulario = (e) => { const u = usos(e); return e.variables.filter((v) => u.get(v.id).length && !deOtraBase(e, v)); };
/** Las del formulario y las que vienen de otras bases: todo lo que se sabe de un registro. */
export const enRegistro = (e) => { const u = usos(e); return e.variables.filter((v) => u.get(v.id).length); };
/** De esas, las que se preguntan o se leen de un archivo. */
export const preguntasDe = (e) => enFormulario(e).filter((v) => v.clase !== "calculada");

// ---------- La definición en palabras ----------
/** La respuesta que pide una condición. "" si falta definirla. */
export function respuesta(e, c, comillas = false) {
  const v = variableDe(e, c.v);
  if (!v) return "";
  if (conOpciones(v)) { const r = v.opciones.filter((o) => c.vals?.includes(o.valor)).map((o) => o.rotulo || "Sin texto"), y = v.clase === "multiple" && c.todas ? "y" : "o"; return enLista(comillas ? r.map((x) => `"${x}"`) : r, y); }
  return typeof c.n !== "number" ? "" : c.op === "=" ? `${c.n}` : esEstricto(c.op) ? `${SIGNOS[c.op]} ${c.n}` : `${c.n} ${SIGNOS[c.op]}`;
}
/** Motivo por el que un indicador todavía no se puede calcular, o "". */
export function faltaEn(e, i) {
  if (i.tipo === "porcentaje" && !i.cond.length) return "Falta una variable";
  if (i.tipo === "suma" && !i.num) return "Falta la variable que se suma";
  if (i.tipo === "promedio" && !i.num) return esMediana(i) ? "Falta la variable de la mediana" : "Falta la variable que se promedia";
  if (i.tipo === "razon" && (!i.num || !i.den)) return i.num ? "Falta la variable del divisor" : "Falta la variable del total";
  const c = [...(porCondiciones(i) ? i.cond : []), ...i.base].find((x) => !respuesta(e, x));
  if (!c && porCondiciones(i) && i.cond.length && i.une === "minimo" && !(i.cuantas >= 1 && i.cuantas <= i.cond.length)) return `Las condiciones que deben cumplirse van de 1 a ${i.cond.length}`;
  return !c ? "" : variableDe(e, c.v) ? `Falta la respuesta de "${nombreVariable(variableDe(e, c.v))}"` : "Falta una variable";
}
export const definicion = (e, id) => variableDe(e, id) ? nombreVariable(variableDe(e, id)) : "";
/** La cuenta completa en una oración. "" si le falta algo. */
export function cuenta(e, i = elegido(e)) {
  if (!i || faltaEn(e, i)) return "";
  const cond = (c) => `${definicion(e, c.v)} ${conOpciones(variableDe(e, c.v)) ? respuesta(e, c, true) : `de ${respuesta(e, c)}`}`;
  const sinBase = () => `${e.varios} ${i.base.length ? `con ${enLista(i.base.map(cond))} y ` : ""}con dato`;
  if (i.tipo === "suma") return `Suma de ${definicion(e, i.num)} de ${sinBase()}`;
  if (i.tipo === "conteo") { const l = i.cond.length ? [i.une === "minimo" ? `al menos ${i.cuantas} de ${i.cond.length}: ${enLista(i.cond.map(cond))}` : enLista(i.cond.map(cond), i.une === "alguna" ? "o" : "y")] : []; return `Número de ${sinRepetir(i) ? `${loQueCuenta(e, i)} sin repetir, en ${e.varios}` : e.varios}${l.length ? ` con ${l[0]}` : ""}${i.base.length ? `${l.length ? ", entre los que tienen" : " con"} ${enLista(i.base.map(cond))}` : ""}`; }
  const que = i.tipo === "porcentaje" ? `Porcentaje de ${e.varios} con ${enLista(i.cond.map(cond), i.une === "alguna" ? "o" : "y")}`.replace(/ con /, i.une === "minimo" ? ` con al menos ${i.cuantas} de ${i.cond.length}: ` : " con ") : i.tipo === "promedio" ? `${esMediana(i) ? "Mediana" : "Promedio"} de ${definicion(e, i.num)}` : `${esPct(i) ? "Porcentaje que representa" : "Total de"} ${definicion(e, i.num)} ${esPct(i) ? "en" : "entre"} el total de ${definicion(e, i.den)}`;
  return `${que}, ${esMediana(i) ? "en" : "entre el total de"} ${e.varios} ${i.base.length ? `con ${enLista(i.base.map(cond))} y ` : ""}con dato`;
}
/** Si un conteo cuenta cada caso una sola vez: personas y no asistencias. */
export const sinRepetir = (i) => i.tipo === "conteo" && Boolean(i.distintos);
/** Con qué base relaciona un código, en palabras. */
export const relacionaCon = (e, v) => { const b = e.bases?.find((x) => x.liga === v.id); return b ? `Relaciona con ${b.nombre}` : "Código de otra base"; };
/** Lo que se puede contar sin repetir: los casos de cada base relacionada y los de un código que todavía no tiene la suya. */
export const contables = (e) => [...(e.bases ?? []).map((b) => ({ id: b.liga, nombre: `${limpio(b.varios)} sin repetir`, detalle: `Cada ${limpio(b.uno)} cuenta una vez` })), ...e.variables.filter((v) => esEnlace(v) && !e.bases?.some((b) => b.liga === v.id)).map((v) => ({ id: v.id, nombre: `${nombreVariable(v)}, sin repetir`, detalle: "Cada código cuenta una vez" }))].filter((x, k, l) => l.findIndex((y) => y.id === x.id) === k);
/** Lo que cuenta un conteo: los registros o, sin repetir, los casos de otra base. */
export const loQueCuenta = (e, i) => (!sinRepetir(i) ? limpio(e.varios) : limpio(e.bases?.find((b) => b.liga === i.distintos)?.varios) || `valores de ${definicion(e, i.distintos)}`);
/** La base de donde viene lo que necesita un indicador, o null si todo se pregunta en el registro. */
export const baseQueUsa = (e, i) => e.bases?.find((b) => [...necesarias(e, i)].some((id) => variableDe(e, id)?.base === b.id)) ?? null;
/** Unidad de la cifra: "%" o la de su variable. */
export const unidadDe = (e, i = elegido(e)) => (esPct(i) ? "%" : i.tipo === "conteo" ? loQueCuenta(e, i) : enSuUnidad(i) ? limpio(variableDe(e, i.num)?.unidad) : `${definicion(e, i.num)} ÷ ${definicion(e, i.den)}`);
/** Un número con coma en los miles: "1,250". */
export const conMiles = (t) => String(t).replace(/^(-?\d+)/, (n) => n.replace(/\B(?=(\d{3})+$)/g, ","));
/** Cifra con un decimal. Una cantidad entera va sin decimales. Solo un porcentaje lleva %. */
export const cifraEnTexto = (i, x) => (x === null || x === undefined ? "Sin dato" : seAcumula(i) ? conMiles(redondear(x, 1).toFixed(Number.isInteger(redondear(x, 1)) ? 0 : 1)) : `${redondear(x, 1).toFixed(1)}${esPct(i) ? "\u00a0%" : ""}`);

export const hayMeta = (i) => i.meta !== null && i.meta !== undefined;
/** Dónde quedaría la cifra con los datos que faltan. Con sus dos extremos iguales a la vista, uno solo. */
export const quedaria = (pc, c) => (pc(c.minimo) === pc(c.maximo) ? `quedaría en ${pc(c.minimo)}` : `quedaría entre ${pc(c.minimo)} y ${pc(c.maximo)}`);
/** "80 % o más", o "50 litros o menos" si la meta es bajar. "" si no hay meta. */
export const metaEnTexto = (e, i) => (!hayMeta(i) ? "" : `${seAcumula(i) ? conMiles(i.meta) : i.meta}${esPct(i) ? "\u00a0%" : i.tipo !== "razon" && unidadDe(e, i) ? ` ${unidadDe(e, i)}` : ""} o ${i.sentido === "baja" ? "menos" : "más"}`);
/** Si una cifra llega a la meta. null si falta la cifra o la meta. */
export const llega = (i, x) => (!hayMeta(i) || x === null || x === undefined ? null : i.sentido === "baja" ? x <= i.meta + 1e-9 : x >= i.meta - 1e-9);

/** Texto de un tramo de una variable numérica. */
export const tramosDe = (v) => {
  const t = v.tramos?.length ? v.tramos : [v.minimo];
  return t.map((desde, i) => { const fin = i + 1 < t.length, hasta = fin ? t[i + 1] - 1 : v.maximo; if (v.decimales) return { desde, rotulo: fin ? `De ${desde} a menos de ${t[i + 1]}` : `De ${desde} a ${v.maximo}` }; return { desde, hasta, rotulo: desde === hasta ? String(desde) : `De ${desde} a ${hasta}` }; });
};

export const NOMBRE = /^[a-z_][a-z0-9_]*$/;
/** Motivo que impide llamar así a una variable, o "". */
export const errorDeNombre = (e, v, id) => (!NOMBRE.test(id) ? "Usa minúsculas, números y guion bajo, sin empezar en número" : RESERVADOS.test(id) ? "Ese nombre lo usa una columna de la base que se entrega" : [...e.variables, ...e.indicadores, ...(e.control ?? []), ...(e.repeticiones ?? []).flatMap((r) => [r, ...r.preguntas])].some((x) => x !== v && x.id === id) ? "Ya hay una variable con ese nombre" : "");
export const RESERVADOS = /^(start|end|caso|medicion|grupo|fuente|estado|peso_muestral|original_.*)$/; // columnas propias de la base que se entrega
const entero = (n) => Number.isInteger(n) && n >= 0;
/** Si un número cabe en una pregunta numérica. */
export const admite = (v, n) => (Number.isFinite(n) && codigosSinDato(v).includes(n)) || Number.isFinite(n) && (v.decimales || Number.isInteger(n)) && n >= v.minimo && n <= v.maximo;
export const reglaNumero = (v) => esFecha(v) ? `una fecha del ${fechaEnTexto(v.minimo)} al ${fechaEnTexto(v.maximo)}` : `${v.decimales ? "un número" : "un número entero"} de ${v.minimo} a ${v.maximo}${codigosSinDato(v).length ? `${codigosSinDato(v).length > 1 ? "," : " o"} ${codigosEnTexto(v)}` : ""}`;
/** "99 si no se sabe o 98 si no responde". */
export const codigosEnTexto = (v) => [[v.noSabe, "si no se sabe"], [v.noResponde, "si no responde"]].filter(([n]) => n !== undefined && n !== null).map((x) => x.join(" ")).join(" o ");
const conNoSabe = (v) => v?.noSabe !== undefined && v.noSabe !== null;
/** "No sabe" y "No responde", si el estándar dice que cuentan como sin dato: nombres de opciones, o el código de una pregunta numérica. */
export const codigosSinDato = (v) => (conOpciones(v) ? v.opciones.filter((o) => o.sinDato).map((o) => o.valor) : v?.clase === "entero" ? [v.noSabe, v.noResponde].filter((n) => n !== undefined && n !== null) : []);
/** Textos con que un cuestionario dice que no hay respuesta. Solo se ofrece contarlos como sin dato: a veces son la respuesta que interesa. */
export const diceNoSabe = (t) => /^(no (sabe|responde|opina|precisa|recuerda|contesta|quiere|desea)|ns|nr|ns[ /-]*n[rc]|prefiere no|se niega|do ?n.?t know|does ?n.?t know|do not know|refuse[sd]?|no (answer|response)|prefers? not|dk|sin (respuesta|dato|informacion)|rechaza)([^a-z]|$)/.test(clave(t));
/** Si alguna condición o regla de coherencia del estudio usa esa opción. */
export const enCondiciones = (e, id, valor) => [...e.indicadores.flatMap((i) => [...i.cond, ...i.base]), ...e.variables.flatMap((v) => [...saltosDe(v), ...(esConteo(v) ? v.cuentan : [])]), ...(e.secciones ?? []).flatMap(saltosDe), ...(e.control ?? []).flatMap(saltosDe), ...(e.reglas ?? []).flatMap((r) => [r.si, r.debe])].some((c) => c?.v === id && c.vals?.includes(valor));
/** El valor como entra a las cuentas: null si es uno de esos códigos. */
export const aDato = (v, valor) => { const c = valor === null || valor === undefined ? [] : codigosSinDato(v); return !c.length ? valor : (v.clase === "multiple" ? String(valor).split(" ").some((x) => c.includes(x)) : c.includes(valor)) ? null : valor; };

/** Errores del estándar. { texto, variable?, indicador?, calculo }. calculo: también impide calcular; los demás solo impiden descargar el formulario. */
export function validarEstandar(e) {
  const errores = [], er = (texto, x = {}) => errores.push({ texto, calculo: false, ...x });
  if (!limpio(e.uno) || !limpio(e.varios)) er("Falta decir qué es un registro, en singular y en plural", { calculo: true });
  const u = usos(e), vistos = new Set(); let orden = null; const enN = () => (orden ??= numerosDe(e)); // el número que se ve en la pantalla
  for (const v of e.variables) {
    const n = `"${nombreVariable(v)}"`, calc = { variable: v.id, calculo: true };
    if (!NOMBRE.test(v.id)) er(`${n} necesita un nombre de variable con minúsculas, números y guion bajo, sin empezar en número`, calc);
    if (!e.fuentes.length && RESERVADOS.test(v.id)) er(`${n} no puede llamarse "${v.id}": lo usa una columna de la base que se entrega`, calc);
    if (vistos.has(v.id)) er(`Hay dos variables con el nombre "${v.id}"`, calc);
    vistos.add(v.id);
    if (!u.get(v.id).length) continue; // sin uso no entra al formulario
    if (v.clase !== "calculada" && !v.resume && !v.base && !limpio(v.pregunta) && !esAuto(v)) er(limpio(v.nombre) || !enN().get(v.id) ? `Falta la pregunta de ${n}` : `Falta escribir la pregunta ${enN().get(v.id)}`, { variable: v.id });
    if (conFijo(v) && (v.b === null || (v.op === "div" && v.b === 0))) er(v.b === 0 ? `${n} no se puede dividir entre cero` : `Falta un número en ${n}`, calc);
    if (esTiempo(v) && ![v.a, v.b].every((x) => esFecha(variableDe(e, x)))) er(`Falta una fecha en ${n}`, calc);
    else if (esTiempo(v) && v.a === v.b) er(`${n} usa dos veces la misma fecha`, calc);
    if (esTotal(v) && v.suman.length < 2 && !conOpciones(variableDe(e, v.suman[0]))) er(`${n} necesita dos números o más que sumar`, calc);
    if (esTotal(v) && v.suman.some((x) => !(pesoDe(v, x) > 0))) er(`En ${n}, cada peso debe ser un número mayor que cero`, calc);
    if (esTotal(v)) for (const o of v.suman.map((x) => variableDe(e, x)).filter((x) => conOpciones(x) && !conPuntos(x))) er(`En "${nombreVariable(o)}", una respuesta no tiene puntos y "${nombreVariable(v)}" los suma`, { variable: o.id });
    if (esConteo(v) && !v.cuentan.length) er(`Falta una condición en ${n}`, calc);
    if (esConteo(v) && v.cuentan.some((c) => !completa(c))) er(`Falta la respuesta de una condición de ${n}`, calc);
    if (saltosDe(v).some((c) => !completa(c))) er(`Falta la respuesta que abre ${n}`, { variable: v.id });
    if (conOpciones(v)) {
      if (v.opciones.length < 2) er(`${n} necesita al menos dos opciones`, calc);
      const sueltas = listaSegun(e, v) ? sinLugar(v) : []; if (sueltas.length) er(`En ${n}, ${sueltas.length === 1 ? `la opción "${limpio(sueltas[0].rotulo)}" no dice` : `${sueltas.length} opciones no dicen`} a qué respuesta de "${nombreVariable(listaSegun(e, v))}" ${sueltas.length === 1 ? "corresponde" : "corresponden"}`, { variable: v.id });
      if (v.opciones.some((o) => !limpio(o.rotulo))) er(`${n} tiene una opción sin texto`, calc);
      if (v.opciones.filter((o) => !o.sinDato).length < 2) er(`${n} necesita dos opciones que no cuenten como sin dato`, calc);
      if (v.clase === "multiple" && v.tope !== undefined && v.tope !== null && !(Number.isInteger(v.tope) && v.tope > 1)) er(`En ${n}, el máximo de respuestas debe ser 2 o más`, calc);
      const r = v.opciones.map((o) => clave(o.rotulo)).filter(Boolean);
      if (new Set(r).size !== r.length) er(`${n} tiene dos opciones iguales`, calc);
      if (new Set(v.opciones.map((o) => o.valor)).size !== v.opciones.length) er(`${n} tiene dos opciones con el mismo nombre en Kobo`, calc);
    } else if (esFecha(v)) { if (!entero(v.minimo) || !entero(v.maximo) || v.minimo >= v.maximo) er(`${n} necesita una primera fecha anterior a la última`, calc);
    } else if (v.clase === "entero") {
      const sirve = v.decimales ? (x) => Number.isFinite(x) && x >= 0 : entero;
      if (!sirve(v.minimo) || !sirve(v.maximo) || v.minimo >= v.maximo) er(`${n} necesita un mínimo menor que el máximo${v.decimales ? "" : ", en números enteros"}`, calc);
      else if (conNoSabe(v) && codigosSinDato(v).some((x) => !sirve(x) || (x >= v.minimo && x <= v.maximo))) er(`En ${n}, el código de "${sirve(v.noSabe) && !(v.noSabe >= v.minimo && v.noSabe <= v.maximo) ? "no responde" : "no sabe"}" debe quedar fuera de ${v.minimo} a ${v.maximo}`, calc);
      else if (conNoSabe(v) && v.noSabe === v.noResponde) er(`En ${n}, los códigos de "no sabe" y "no responde" son iguales`, calc);
      else if (conNoSabe(v) && (e.repeticiones ?? []).some((r) => r.veces === v.id)) er(`${n} dice cuántas veces se repite un grupo y no puede tener un código de "no sabe"`, calc);
      else if (v.cruce && (!v.tramos?.length || v.tramos[0] !== v.minimo || v.tramos.some((t, k) => !sirve(t) || t > v.maximo || (k && t <= v.tramos[k - 1])))) er(`Los tramos de ${n} deben empezar en ${v.minimo}, ir de menor a mayor y no pasar de ${v.maximo}`, calc);
    } else if (v.clase === "codigo" && (!entero(v.cifras) || v.cifras > 12)) er(`${n} admite de 0 a 12 cifras`, calc);
  }
  for (const b of e.bases ?? []) { const v = variableDe(e, b.liga); if (!v || v.base || (v.clase !== "codigo" && v.clase !== "opciones")) er(`Falta la pregunta que relaciona los registros con "${limpio(b.nombre)}"`, { base: b.id, calculo: true }); }
  // Una condición no puede esperar una respuesta que cuenta como sin dato
  const usan = (l, x) => { for (const c of l ?? []) { const v = c && variableDe(e, c.v), o = v?.opciones?.find((y) => y.sinDato && c.vals?.includes(y.valor)); if (o) er(`"${limpio(o.rotulo)}", de "${nombreVariable(v)}", cuenta como sin dato y no puede estar en una condición`, x); } };
  for (const v of e.variables.filter((x) => u.get(x.id).length)) usan([...saltosDe(v), ...(esConteo(v) ? v.cuentan : [])], { variable: v.id, calculo: true });
  for (const s of e.secciones ?? []) usan(saltosDe(s), { seccion: s.id, calculo: true });
  for (const i of e.indicadores) usan([...i.cond, ...i.base], { indicador: i.id, calculo: true });
  for (const s of e.secciones ?? []) {
    if (!e.variables.some((v) => v.seccion === s.id && u.get(v.id).length)) continue; // vacía no entra al formulario
    if (!limpio(s.nombre)) er("Falta el nombre de una sección", { seccion: s.id });
    if (saltosDe(s).some((c) => !completa(c))) er(`Falta la respuesta que abre la sección "${nombreSeccion(s)}"`, { seccion: s.id });
  }
  for (const r of e.reglas ?? []) if (reglaIncompleta(e, r)) er("Falta completar una regla de coherencia", { regla: r.id });
  for (const x of erroresDeRepeticion(e, e.variables.filter((v) => u.get(v.id).length))) er(x.texto, x);
  for (const c of e.control ?? []) for (const t of erroresDeControl({ ...e, control: [c] })) er(t, { control: c.id });
  // Un estudio puede tener solo preguntas. Los indicadores se definen antes o después
  if (!e.indicadores.length && !e.variables.some((v) => v.clase !== "codigo" && u.get(v.id).length)) er("Falta una pregunta", { calculo: true });
  for (const i of e.indicadores) {
    const de = (texto) => er(e.indicadores.length > 1 ? `${nombreIndicador(i)}: ${texto.charAt(0).toLowerCase()}${texto.slice(1)}` : texto, { indicador: i.id }), falta = faltaEn(e, i);
    if (!limpio(i.nombre)) er("Falta el nombre de un indicador", { indicador: i.id });
    if (vistos.has(i.id)) de(`Su columna, "${i.id}", tiene el nombre de otra`);
    vistos.add(i.id);
    if (falta) de(falta);
    else if (i.tipo === "porcentaje" && siempre(e, i)) de("Con todas las respuestas marcadas la cifra siempre sería 100 %");
  }
  return errores;
}
const reglaIncompleta = (e, r) => { const [a, b] = r.tipo === "comparar" ? [r.a, r.b] : [r.si?.v, r.debe?.v]; return !variableDe(e, a) || !variableDe(e, b) || a === b || (r.tipo === "implica" && !(completa(r.si) && completa(r.debe))); };
/** Si cada condición admite todas las respuestas, no separa nada. */
const siempre = (e, i) => i.cond.filter((c) => { const v = variableDe(e, c.v); return conOpciones(v) && !c.todas && !condicionesDe(e, v).length && c.vals.length === v.opciones.filter((o) => !o.sinDato).length; }).length >= ({ alguna: 1, minimo: i.cuantas }[i.une] ?? i.cond.length);
/** Si hay preguntas que van por sí solas y dan resultados sin un indicador. */
export const conPreguntasSolas = (e) => e.variables.some((v) => v.clase !== "codigo" && v.conserva);
/** Lo que impide calcular. Un indicador a medio definir no detiene a los demás ni a los resultados por pregunta. */
export const impiden = (e, errores = validarEstandar(e)) => { const graves = errores.filter((x) => x.calculo); return graves.length || !e.indicadores.length || conPreguntasSolas(e) || e.indicadores.some((i) => !faltaEn(e, i)) ? graves : errores; };

/** El nombre de una opción en Kobo sigue a su texto mientras no haya datos ni definición fijada que dependan de él. Lo mismo vale para el nombre y el tipo de una variable. */
/** La fuente trae esa pregunta: en una columna, o con un valor igual para todas sus filas. f.fijos = { [variable]: valor de una opción } */
export const trae = (f, id) => Boolean(f.columnas[id]) || f.fijos?.[id] !== undefined;
/** "Región: Ribera", por cada valor igual en toda la fuente. */
export const fijosEnTexto = (e, f) => Object.entries(f.fijos ?? {}).map(([id, x]) => { const v = e.variables.find((y) => y.id === id); return v && `${nombreVariable(v)}: ${v.opciones?.find((o) => o.valor === x)?.rotulo ?? x}`; }).filter(Boolean);
export const bloqueada = (e, id) => [...e.fuentes, ...(e.bases ?? []).flatMap((b) => b.fuentes)].some((f) => trae(f, id)) || Boolean(e.fijada && [...e.fijada.variables, ...e.fijada.indicadores].some((x) => x.id === id));
export function cambiarOpcion(v, valor, rotulo, libre) {
  const nuevo = libre ? idDesde(rotulo, v.opciones.filter((o) => o.valor !== valor).map((o) => o.valor)) : valor;
  return { valor: nuevo, variable: { ...v, opciones: v.opciones.map((o) => (o.valor === valor ? { ...o, valor: nuevo, rotulo } : o)) } };
}

/** Deja constancia de la definición vigente. */
export const fijar = (e, autor, fecha) => ({ ...e, fijada: { fecha, autor, conDatos: e.fuentes.length > 0, indicadores: structuredClone(e.indicadores), variables: structuredClone(e.variables), secciones: structuredClone(e.secciones ?? []), ...(e.ponderar && { ponderar: true }), ...(e.repeticiones && { repeticiones: structuredClone(e.repeticiones) }) } });
const resumenDe = (e, v) => v.resume && [v.resume, e.repeticiones?.find((r) => r.id === v.resume.grupo)?.preguntas.map((p) => [p.id, limpio(p.pregunta), sinIdiomas(p), p.minimo, p.maximo, p.noSabe, p.noResponde, ...(p.nace ? [p.nace] : []), ...(saltosDe(p).length ? [saltosDe(p)] : []), ...(bastaUna(p) ? ["alguna"] : [])])];
const definicionDe = (i) => JSON.stringify([tipoDe(i), ...(porCondiciones(i) ? [i.une, ...(i.une === "minimo" ? [i.cuantas] : []), ...(i.distintos && i.tipo === "conteo" ? [`distintos ${i.distintos}`] : []), i.cond.map(({ id, ...c }) => ({ ...c, vals: c.vals && [...c.vals].sort() }))] : [i.num, i.den]), i.base.map(({ id, ...c }) => ({ ...c, vals: c.vals && [...c.vals].sort() }))]);
/** El indicador como se fijó, o null si se añadió después. */
export const comoSeFijo = (e, i = elegido(e)) => e.fijada?.indicadores.find((x) => x.id === i.id) ?? null;
const sinIdiomas = (v) => v.opciones?.map(({ idiomas: _, ...o }) => o); // traducir no cambia la definición
const pesosDe = (v) => (conPesosDistintos(v) ? v.suman.map((x) => pesoDe(v, x)) : null);
/** Qué cambió en un indicador desde que se fijó. Lista vacía si nada. */
export function cambiosDesdeFijada(e, i = elegido(e)) {
  const f = e.fijada, antes = comoSeFijo(e, i), out = [];
  if (!f) return out;
  if (!antes) return ["indicador añadido"];
  if (definicionDe(antes) !== definicionDe(i)) out.push("cuenta");
  if (Boolean(f.ponderar) !== Boolean(e.ponderar)) out.push("pesos de muestreo");
  const pares = e.variables.filter((v) => necesarias(e, i).has(v.id)).map((v) => [f.variables.find((x) => x.id === v.id), v]).filter(([a]) => a);
  if (pares.some(([a, v]) => limpio(a.pregunta) !== limpio(v.pregunta))) out.push("pregunta");
  if (pares.some(([a, v]) => JSON.stringify([sinIdiomas(a), a.minimo, a.maximo, a.decimales, a.noSabe, a.noResponde]) !== JSON.stringify([sinIdiomas(v), v.minimo, v.maximo, v.decimales, v.noSabe, v.noResponde]))) out.push("opciones");
  if (pares.some(([a, v]) => JSON.stringify([condicionesDe(f, a), a.a, a.op, a.b, a.cuentan, a.suman, a.media, pesosDe(a), resumenDe(f, a)]) !== JSON.stringify([condicionesDe(e, v), v.a, v.op, v.b, v.cuentan, v.suman, v.media, pesosDe(v), resumenDe(e, v)]))) out.push("condiciones");
  return out;
}

/** La pregunta de una variable o, si no se pregunta, de dónde sale. */
export const enunciado = (e, v) => (v.clase === "calculada" ? `Calculada: ${nombreVariable(v)}` : v.base ? `Viene de "${limpio(e.bases?.find((b) => b.id === v.base)?.nombre)}"` : v.resume ? `Resumen: ${resumenEnTexto(e, v)}` : esAuto(v) ? "Se asigna al cargar el registro" : v.pregunta);
export const patronCodigo = (v) => `^${v.prefijo ? `${v.prefijo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-` : ""}[0-9]{${v.cifras}}$`;
/** Lo que admite, con los códigos que valen cuando no hay respuesta. Para quien llena o transcribe. */
export const reglaConCodigos = (v) => `${reglaDe(v)}${v.clase === "entero" && codigosSinDato(v).length ? `, o ${codigosEnTexto(v)}` : ""}`;
export const reglaDe = (v) => (v.clase === "opciones" ? `Una opción de ${v.opciones.length}` : v.clase === "multiple" ? `Una o varias opciones de ${v.opciones.length}` : esFecha(v) ? `Fecha del ${fechaEnTexto(v.minimo)} al ${fechaEnTexto(v.maximo)}` : v.clase === "entero" ? `${v.decimales ? "Número" : "Entero"} de ${v.minimo} a ${v.maximo}`
  : v.clase === "calculada" ? "Calculada" : v.cifras ? `${v.prefijo ? `${v.prefijo}, guion y ` : ""}${v.cifras} ${v.cifras === 1 ? "cifra" : "cifras"}` : "Texto sin formato fijo");
/** Escala de un gráfico: de 0 a 100 en un porcentaje, o de 0 a un número redondo que cubre los valores. */
export function escalaDe(e, i, valores) {
  if (esPct(i) && valores.every((x) => !(x > 100))) return { minimo: 0, maximo: 100, unidad: "%" }; // el total de una razón puede pasar de 100 %
  const v = valores.filter((x) => Number.isFinite(x)), redondo = (x) => { if (x <= 0) return 0; const p = 10 ** Math.floor(Math.log10(x)); return [1, 2, 2.5, 5, 10].find((k) => k * p >= x - 1e-9) * p; };
  return { minimo: -redondo(-Math.min(0, ...v)) || 0, maximo: redondo(Math.max(0, ...v)) || 1, unidad: unidadDe(e, i) };
}
