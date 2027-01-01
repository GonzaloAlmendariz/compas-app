// Armado del formulario: tipos de pregunta, escalas y preguntas listas, cambio de tipo, opciones y cuadros. Funciones puras.
import { clave, idDesde, limpio } from "../util.js";
import { CONTROLES, TOMA_EL_TELEFONO, controlNuevo, controlesDe } from "./control.js";
import { colocar, colocarSeccion, columnaPara, llevar, normalizarClase, opcionesDesdeLista, retirarOpcion, seccionNueva, variableNueva } from "./editar.js";
import { bloqueada, conOpciones, dependeDe, diceNoSabe, esFecha, esNumero, fechasDe, nombreIndicador, nombreSeccion, nombreVariable, saltosDe, variableDe } from "./estandar.js";
import { conPuntos, tienePuntos } from "./puntos.js";
import { enRegla } from "./reglas.js";
import { enTabla } from "./xlsform.js";

/** Respuestas ordenadas, de menos a más. Sus puntos son 1, 2, 3 y así: con ellos la pregunta tiene promedio. */
export const ESCALAS = [
  { id: "satisfaccion", nombre: "Satisfacción", respuestas: ["Muy insatisfecho", "Insatisfecho", "Ni satisfecho ni insatisfecho", "Satisfecho", "Muy satisfecho"] },
  { id: "acuerdo", nombre: "Acuerdo", respuestas: ["Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"] },
  { id: "calidad", nombre: "Calidad", respuestas: ["Muy malo", "Malo", "Regular", "Bueno", "Muy bueno"] },
  { id: "frecuencia", nombre: "Frecuencia", respuestas: ["Nunca", "Casi nunca", "A veces", "Casi siempre", "Siempre"] },
  { id: "importancia", nombre: "Importancia", respuestas: ["Nada importante", "Poco importante", "Algo importante", "Importante", "Muy importante"] },
];
export const escalaDeId = (id) => ESCALAS.find((x) => x.id === id);
/** Opciones con su nombre en Kobo. */
export const comoOpciones = (textos, puntos = false) => { const usados = []; return textos.map((rotulo, k) => { const valor = idDesde(rotulo, usados); usados.push(valor); return { valor, rotulo, ...(puntos && { puntos: k + 1 }) }; }); };

/** Los tipos con que se arma un formulario. control: lo que se pide y no entra en las cuentas. */
export const TIPOS_DE_PREGUNTA = [
  { id: "sino", nombre: "Sí o no", grupo: "Opciones" },
  { id: "opciones", nombre: "Una opción", grupo: "Opciones" },
  { id: "multiple", nombre: "Varias opciones", grupo: "Opciones" },
  { id: "escala", nombre: "Escala", detalle: "Satisfacción, acuerdo o frecuencia, con su promedio", grupo: "Opciones" },
  { id: "cuadro", nombre: "Cuadro", detalle: "Varias preguntas con las mismas respuestas", grupo: "Opciones" },
  { id: "entero", nombre: "Número", grupo: "Número y fecha" },
  { id: "puntuacion", nombre: "Puntuación", detalle: "De 0 a 10, con una barra", grupo: "Número y fecha" },
  { id: "estrellas", nombre: "Estrellas", detalle: "De 1 a 5", grupo: "Número y fecha" },
  { id: "fecha", nombre: "Fecha", grupo: "Número y fecha" },
];
export const CALCULOS = [
  { id: "calculada", nombre: "Operación", detalle: "Entre dos números" },
  { id: "total", nombre: "Total o promedio", detalle: "De números o de escalas" },
  { id: "tiempo", nombre: "Tiempo", detalle: "Entre dos fechas" },
  { id: "conteo", nombre: "Conteo", detalle: "Cuántas condiciones se cumplen" },
];
/** Por qué todavía no se puede añadir un cálculo. */
export const faltaParaCalculo = (e, id) => (id === "tiempo" ? (fechasDe(e).length > 1 ? "" : "Necesita dos preguntas de fecha") : id === "conteo" ? (e.variables.some((v) => v.clase !== "codigo") ? "" : "Necesita una pregunta") : id === "total" ? (e.variables.some((v) => esNumero(v) || conOpciones(v)) ? "" : "Necesita un número o una escala") : e.variables.some(esNumero) ? "" : "Necesita una pregunta numérica");

/** Preguntas de uso común, con sus respuestas. Todas se pueden cambiar. */
export const FRECUENTES = [
  { id: "edad", nombre: "Edad", tipo: "entero", datos: { nombre: "Edad", pregunta: "¿Cuántos años cumplidos tiene?", minimo: 0, maximo: 110, unidad: "años", tramos: [0] } },
  { id: "sexo", nombre: "Sexo", tipo: "opciones", respuestas: ["Mujer", "Hombre", "Prefiere no responder"], datos: { nombre: "Sexo", pregunta: "¿Cuál es su sexo?" } },
  { id: "educacion", nombre: "Nivel educativo", tipo: "opciones", respuestas: ["Ninguno", "Primaria", "Secundaria", "Superior técnica", "Superior universitaria"], datos: { nombre: "Nivel educativo", pregunta: "¿Cuál es el nivel educativo más alto que completó?" } },
  { id: "satisfaccion", nombre: "Satisfacción", tipo: "escala", datos: { nombre: "Satisfacción", pregunta: "En general, ¿qué tan satisfecho está con el servicio?" } },
  { id: "recomendacion", nombre: "Recomendación", tipo: "puntuacion", datos: { nombre: "Recomendación", pregunta: "¿Qué tan probable es que recomiende el servicio?", ayuda: "0 es nada probable y 10 es muy probable." } },
  { id: "fecha", nombre: "Fecha de la visita", tipo: "fecha", datos: { nombre: "Fecha de la visita", pregunta: "¿Qué día fue la visita?" } },
  { id: "mejora", nombre: "Sugerencias", tipo: "texto", datos: { pregunta: "¿Qué se podría mejorar?" } },
];

/** Una pregunta nueva de un tipo. Se pregunta por sí sola y se debe contestar. */
export function preguntaDeTipo(e, tipo, datos = {}, respuestas) {
  const clase = { sino: "opciones", escala: "opciones", puntuacion: "entero", estrellas: "entero" }[tipo] ?? tipo, v = { ...variableNueva(e, clase), conserva: true }; if (v.clase === "calculada") return v;
  const propio = tipo === "escala" ? { opciones: comoOpciones(respuestas ?? ESCALAS[0].respuestas, true) } : conOpciones(v) && tipo !== "sino" ? { opciones: respuestas ? comoOpciones(respuestas) : [1, 2].map((n) => ({ valor: `opcion_${n}`, rotulo: "" })) } : tipo === "puntuacion" ? { minimo: 0, maximo: 10, tramos: [0], forma: "barra" } : tipo === "estrellas" ? { minimo: 1, maximo: 5, tramos: [1], forma: "estrellas" } : {};
  return { ...v, obligatoria: true, ...propio, ...datos };
}
/** Pone una pregunta en un lugar: { tras: id }, { antes: id }, { seccion: id } o { tras: "s:id" }, después de una sección. Sin lugar, o si ahí no puede ir, al final. */
export function insertar(e, v, lugar) {
  if (lugar?.tras?.startsWith("s:")) { const k = e.variables.findLastIndex((x) => x.seccion === lugar.tras.slice(2)); return { variables: k < 0 ? [...e.variables, v] : e.variables.toSpliced(k + 1, 0, v) }; }
  const y = { ...e, variables: [...e.variables, v] }, de = lugar?.tras ?? lugar?.antes;
  const r = de && variableDe(e, de) ? colocar(y, v.id, de, lugar.tras ? "despues" : "antes") : lugar?.seccion ? llevar(y, v.id, lugar.seccion) : y;
  return { variables: (r.motivo ? y : r).variables };
}
/** Un cuadro nuevo: una sección en una tabla, con tres preguntas y una escala. @returns { cambio: { secciones, variables }, id, primera } */
export function cuadroNuevo(e, lugar) {
  const s = { ...seccionNueva(e), pantalla: true, tabla: true }; let y = { ...e, secciones: [...(e.secciones ?? []), s] }; const ids = [];
  for (let k = 0; k < 3; k++) { const v = { ...preguntaDeTipo(y, "escala"), seccion: s.id }; ids.push(v.id); y = { ...y, variables: [...y.variables, v] }; }
  const de = lugar?.tras ?? lugar?.antes ?? (lugar?.seccion && `s:${lugar.seccion}`), r = de && (de.startsWith("s:") || variableDe(e, de)) ? colocarSeccion(y, s.id, de, lugar.antes ? "antes" : "despues") : y;
  return { cambio: { secciones: y.secciones, variables: (r.motivo ? y : r).variables }, id: s.id, primera: ids[0] };
}

const SI_NO = (v) => v.clase === "opciones" && v.opciones.length === 2 && clave(v.opciones[0].rotulo) === "si" && clave(v.opciones[1].rotulo) === "no";
/** Qué tipo es una pregunta que ya está. */
export const tipoDePregunta = (v) => (v.clase === "opciones" ? (SI_NO(v) && !tienePuntos(v) ? "sino" : conPuntos(v) ? "escala" : "opciones") : v.clase === "multiple" ? "multiple" : v.clase !== "entero" || v.resume ? null : esFecha(v) ? "fecha" : v.forma === "estrellas" ? "estrellas" : v.forma === "barra" ? "puntuacion" : "entero");
const FAMILIA = { sino: "o", opciones: "o", multiple: "o", escala: "o", entero: "n", puntuacion: "n", estrellas: "n", fecha: "f" };
const vacias = (v) => v.opciones.every((o) => !limpio(o.rotulo)) || SI_NO(v);
/** Por qué una pregunta no puede pasar a otro tipo. Vacío si puede. */
export function motivoDeTipo(e, id, tipo) {
  const v = variableDe(e, id), de = tipoDePregunta(v), otro = FAMILIA[de] !== FAMILIA[tipo]; if (de === tipo) return "";
  if (bloqueada(e, id) && (otro || [de, tipo].includes("multiple") || tipo === "sino")) return "Ya hay datos cargados o una definición fijada";
  const u = otro || (tipo === "sino" && !vacias(v)) ? quienUsa(e, id) : "";
  return u && (otro ? `La usa ${u}` : `Sus respuestas las usa ${u}`);
}
/** Qué depende de una pregunta, con su nombre. Vacío si nada. */
export function quienUsa(e, id) {
  const cita = (...l) => l.flat().some((c) => c?.v === id);
  const i = e.indicadores.find((x) => [x.num, x.den, x.distintos].includes(id) || cita(x.cond, x.base)); if (i) return `el indicador "${nombreIndicador(i)}"`;
  const v = e.variables.find((x) => x.id !== id && (x.segun === id || dependeDe(e, x).includes(id) || cita(saltosDe(x)))); if (v) return `"${nombreVariable(v)}"`;
  const s = (e.secciones ?? []).find((x) => cita(saltosDe(x))); if (s) return `la sección "${nombreSeccion(s)}"`;
  if ((e.repeticiones ?? []).some((r) => r.veces === id || r.preguntas.some((p) => p.nace?.hasta === id))) return "un grupo de preguntas que se repite";
  if ((e.reglas ?? []).some((r) => enRegla(r).includes(id))) return "una regla de coherencia";
  if ((e.control ?? []).some((c) => cita(saltosDe(c)))) return "la condición de otra pregunta";
  return e.fecha === id ? "el registro, como su fecha" : (e.bases ?? []).some((b) => b.liga === id) ? "una base relacionada" : "";
}
/** Cambia el tipo de una pregunta y conserva su texto, su lugar y su condición. Las opciones se conservan entre los tipos que las tienen. */
export function cambiarTipo(e, id, tipo) {
  if (motivoDeTipo(e, id, tipo) || tipoDePregunta(variableDe(e, id)) === tipo) return e;
  const v = variableDe(e, id), poner = (x, f) => ({ ...x, variables: x.variables.map((y) => (y.id === id ? f(y) : y)) }), sinForma = ({ forma: _, ...y }) => y;
  if (conOpciones(v) && FAMILIA[tipo] === "o") {
    let x = tipo === "multiple" ? normalizarClase(e, id, "multiple") : v.clase === "multiple" ? normalizarClase(e, id, "opciones") : e;
    if (tipo === "sino") x = opcionesDesdeLista(x, id, ["Sí", "No"]);
    if (tipo === "escala" && vacias(v)) x = opcionesDesdeLista(x, id, ESCALAS[0].respuestas);
    return poner(x, (y) => { const z = sinForma(y); let n = 0; return { ...z, opciones: z.opciones.map(({ puntos: _, ...o }) => (tipo === "escala" && !o.sinDato && !diceNoSabe(o.rotulo) ? { ...o, puntos: ++n } : tipo === "escala" ? { ...o, sinDato: true } : o)) }; });
  }
  const nuevo = preguntaDeTipo(e, tipo), { id: _, nombre: __, pregunta: ___, ayuda: ____, conserva: _____, obligatoria: ______, ...cuerpo } = nuevo;
  const { clase: a, opciones: b, minimo: c, maximo: d, unidad: f, tramos: g, decimales: h, noSabe: i, noResponde: j, fecha: k, forma: l, cruce: m, segun: n, tope: o, hastaHoy: p, mensaje: q, auto: r, ...comun } = v, numero = FAMILIA[tipo] === "n" && FAMILIA[tipoDePregunta(v)] === "n";
  return poner(e, () => ({ ...comun, ...cuerpo, ...(numero && { unidad: f, ...(m && { cruce: m }), ...(tipo === "entero" && { minimo: c, maximo: d, tramos: g }) }) }));
}
/** Pone una escala lista en una pregunta de una opción, con sus puntos. Un "No sabe" que tenía se conserva al final. */
export function conEscala(e, id, escala) {
  const v = variableDe(e, id), quedan = v.opciones.filter((o) => o.sinDato || diceNoSabe(o.rotulo)), l = escalaDeId(escala).respuestas, y = opcionesDesdeLista(e, id, [...l, ...quedan.map((o) => o.rotulo)]);
  return { ...y, variables: y.variables.map((x) => (x.id !== id ? x : { ...x, opciones: x.opciones.map(({ puntos: _, ...o }, k) => (k < l.length ? { ...o, puntos: k + 1 } : o)) })) };
}

/** Las preguntas que cambian juntas sus opciones: las de un cuadro. En las demás, solo ella. */
export function filasDe(e, id) { const v = variableDe(e, id), s = v?.seccion && (e.secciones ?? []).find((x) => x.id === v.seccion); return s && enTabla(e, s) ? e.variables.filter((x) => x.seccion === s.id && x.clase === "opciones").map((x) => x.id) : [id]; }
export const enFilas = (e, id, f) => filasDe(e, id).reduce(f, e);
/** Opciones después de otra, o al final. Los puntos de una escala siguen el orden. */
export function anadirOpciones(e, id, textos, tras) {
  return enFilas(e, id, (y, cual) => ({ ...y, variables: y.variables.map((v) => {
    if (v.id !== cual) return v;
    const usados = v.opciones.map((o) => o.valor), nuevas = textos.map((t) => { const rotulo = limpio(t), valor = idDesde(rotulo || "opcion", usados); usados.push(valor); return { valor, rotulo, ...(v.clase === "opciones" && tienePuntos(v) && { puntos: 0 }) }; });
    const fin = v.opciones.findIndex((o) => o.especifica || o.sola || o.sinDato || diceNoSabe(o.rotulo)), k = tras !== undefined ? v.opciones.findIndex((o) => o.valor === tras) + 1 : fin < 0 ? v.opciones.length : fin; // "Otro" y "No sabe" quedan al final
    return enOrden(v, v.opciones.toSpliced(k, 0, ...nuevas));
  }) }));
}
/** Los puntos 1, 2, 3 siguen a las opciones si iban en ese orden. Si la persona puso otros, no cambian. */
function enOrden(v, opciones) {
  const p = v.opciones.filter((o) => typeof o.puntos === "number").map((o) => o.puntos), seguidos = p.length > 1 && p.every((x, k) => x === k + 1); let n = 0;
  return { ...v, opciones: seguidos ? opciones.map((o) => (typeof o.puntos === "number" ? { ...o, puntos: ++n } : o)) : opciones };
}
export function moverOpcion(e, id, valor, destino, lado) {
  return enFilas(e, id, (y, cual) => ({ ...y, variables: y.variables.map((v) => {
    if (v.id !== cual || valor === destino) return v;
    const o = v.opciones.find((x) => x.valor === valor), resto = v.opciones.filter((x) => x !== o), k = resto.findIndex((x) => x.valor === destino) + (lado === "despues" ? 1 : 0);
    return enOrden(v, resto.toSpliced(k, 0, o));
  }) }));
}
export const quitarOpcion = (e, id, valor) => enFilas(e, id, (y, cual) => { const v = variableDe(y, cual), x = retirarOpcion(y, cual, valor), w = variableDe(x, cual); return { ...x, variables: x.variables.map((z) => (z === w ? enOrden(v, w.opciones) : z)) }; });
/** "Otro, ¿cuál?" o "No sabe" al final, si no está. */
export function opcionEspecial(e, id, cual) {
  return enFilas(e, id, (y, q) => ({ ...y, variables: y.variables.map((v) => {
    if (v.id !== q) return v; const usados = v.opciones.map((o) => o.valor);
    if (cual === "otro") { if (v.opciones.some((o) => o.especifica)) return v; const k = v.opciones.findIndex((o) => o.sinDato || o.sola || diceNoSabe(o.rotulo)); return { ...v, opciones: v.opciones.toSpliced(k < 0 ? v.opciones.length : k, 0, { valor: idDesde("otro", usados), rotulo: "Otro", especifica: true }) }; }
    if (v.opciones.some((o) => diceNoSabe(o.rotulo))) return v;
    return { ...v, opciones: [...v.opciones, { valor: idDesde("no sabe", usados), rotulo: "No sabe", ...((e.noSabe === "sinDato" || tienePuntos(v)) && { sinDato: true }), ...(v.clase === "multiple" && { sola: true }) }] };
  }) }));
}

/**
 * Las respuestas que pueden abrir otra pregunta: las bajas y las altas de una escala o una puntuación, o cada opción. Nada en un número sin escala.
 * @returns [{ id, nombre, detalle, condicion: { vals } | { op, n }, pregunta: texto propuesto }]
 */
export function gruposDeRespuesta(v) {
  const tipo = tipoDePregunta(v), GUSTO = ["¿Por qué no le gustó?", "¿Qué fue lo que más le gustó?"];
  if (tipo === "puntuacion" || tipo === "estrellas") { // de 0 a 10, hasta 6 y desde 9. De 1 a 5, hasta 2 y desde 4
    const ancho = v.maximo - v.minimo, [baja, alta] = ancho >= 10 ? [v.minimo + Math.round(ancho * 0.6), v.minimo + Math.round(ancho * 0.9)] : [v.minimo + Math.ceil(ancho / 2) - 1, v.minimo + Math.floor(ancho / 2) + 1];
    return [{ id: "bajas", nombre: `De ${v.minimo} a ${baja}`, condicion: { op: "<=", n: baja }, pregunta: GUSTO[0] }, { id: "altas", nombre: `De ${alta} a ${v.maximo}`, condicion: { op: ">=", n: alta }, pregunta: GUSTO[1] }];
  }
  if (!conOpciones(v)) return [];
  const l = v.opciones.filter((o) => limpio(o.rotulo) && !o.sinDato && !diceNoSabe(o.rotulo)), cada = l.map((o) => ({ id: o.valor, nombre: limpio(o.rotulo), condicion: { vals: [o.valor] }, pregunta: tipo === "sino" && clave(o.rotulo) === "no" ? "¿Por qué no?" : "" }));
  const p = l.filter((o) => typeof o.puntos === "number").sort((a, b) => a.puntos - b.puntos); if (tipo !== "escala" || p.length < 3) return cada;
  const medio = (p[0].puntos + p.at(-1).puntos) / 2, gusta = ["satisfaccion", "calidad"].some((id) => clave(escalaDeId(id).respuestas.at(-1)) === clave(p.at(-1).rotulo)), lado = (id, lista, pregunta) => ({ id, nombre: lista.map((o) => limpio(o.rotulo)).join(" o "), condicion: { vals: lista.map((o) => o.valor) }, pregunta });
  return [lado("bajas", p.filter((o) => o.puntos < medio), gusta ? GUSTO[0] : "¿Por qué?"), lado("altas", p.filter((o) => o.puntos > medio), gusta ? GUSTO[1] : "¿Por qué?")];
}
/**
 * Una pregunta que se hace solo con ciertas respuestas de otra, justo después de ella y de las que ya la siguen.
 * @param grupo uno de gruposDeRespuesta @param tipo "texto" o un tipo de pregunta. @returns { cambio, lugar: { tipo: "v" | "c", id } }
 */
export function preguntaSegun(e, id, grupo, tipo = "texto") {
  const v = variableDe(e, id), si = { v: id, ...grupo.condicion };
  if (tipo === "texto") { const c = { ...controlNuevo(e, "texto"), guarda: true, pregunta: grupo.pregunta, al: "tras", de: id, si }; return { cambio: { control: [...controlesDe(e), c] }, lugar: { tipo: "c", id: c.id } }; }
  const k = e.variables.indexOf(v); let ancla = id; // después de las otras que ya abre
  for (const x of e.variables.slice(k + 1)) { if (!saltosDe(x).some((c) => c.v === id) || (x.seccion ?? null) !== (v.seccion ?? null)) break; ancla = x.id; }
  const nueva = { ...preguntaDeTipo(e, tipo, { pregunta: grupo.pregunta }), si };
  return { cambio: insertar(e, nueva, { tras: ancla }), lugar: { tipo: "v", id: nueva.id } };
}

const SOBRAN = new Set("a al con cual cuales cuando cuanta cuantas cuanto cuantos de del desde donde el ella en entre era es esta estan este ese fue ha han hasta hay la las le les lo los mas me mi muy no o para por que quien quienes se ser si sin sobre son su sus tan te tiene tienen tu un una unas uno unos usted y ya general".split(" "));
/** Columna de una pregunta sin nombre corto: sus primeras palabras con sentido. "¿Cuántos minutos esperó en la cola?" → minutos_espero_cola */
export const columnaDePregunta = (e, texto) => { const l = clave(texto).split(/[^a-z0-9]+/).filter((x) => x && !SOBRAN.has(x)).slice(0, 3); return l.length ? columnaPara(e, l.join(" ")) : null; };
const SIN_COLUMNA = /^variable(_\d+)?$/;
/** Pone nombre de columna a las preguntas que todavía no lo tienen y ya tienen texto. @returns { e, cambios: Map(antes → después) } */
export function conColumnas(e, renombrar, solo = () => true) {
  const cambios = new Map(); let x = e;
  for (const { id } of e.variables) { const v = variableDe(x, id); if (!SIN_COLUMNA.test(id) || !solo(id) || bloqueada(e, id)) continue; const nueva = limpio(v.nombre) ? columnaPara(x, v.nombre) : limpio(v.pregunta) ? columnaDePregunta(x, v.pregunta) : null; if (nueva) { x = renombrar(x, id, nueva); cambios.set(id, nueva); } }
  return { e: x, cambios };
}
/** Todas o ninguna obligatoria, en el formulario o en una sección. */
export const obligatorias = (e, si, seccion) => ({ variables: e.variables.map((x) => { if (seccion && x.seccion !== seccion) return x; const { obligatoria: _, ...v } = x; return si && sePregunta(v) ? { ...v, obligatoria: true } : v; }) });
export const sePregunta = (v) => v.clase !== "calculada" && v.clase !== "codigo" && !v.resume && !v.base && !v.auto;
/** Lo obligatorio que una prueba deja sin contestar, en el orden del formulario. @param hechas ids de lo que se muestra, también los datos de control */
export const sinContestar = (e, respuestas, hechas) => [...hechas].flatMap((id) => { const v = e.variables.find((x) => x.id === id), c = !v && controlesDe(e).find((x) => x.id === id), pide = v ? v.obligatoria : c && pideControl(c) && !TOMA_EL_TELEFONO.has(c.clase); return pide && (respuestas[id] === undefined || respuestas[id] === "") ? [{ id, nombre: v ? nombreVariable(v) : c.pregunta || CONTROLES[c.clase].nombre }] : []; });
/** Un dato de control que Kobo exige. */
export const pideControl = (c) => Boolean(c.obligatorio) && c.clase !== "nota";
/** El tipo que sugiere el texto de una pregunta que todavía no tiene respuestas. null si nada lo indica. */
export function tipoSugerido(texto) {
  const t = clave(texto).replace(/^[¿\s\d.)-]+/, "");
  if (/^(cuantos|cuantas|que edad|a que edad|cuanto (mide|pesa|gasta|gana|dinero|tiempo|cuesta|pago))\b/.test(t)) return "entero";
  if (/^(en que fecha|que dia|cuando|fecha de)\b/.test(t)) return "fecha";
  if (/\bdel? (0|1|cero|uno) al? (10|diez)\b/.test(t)) return "puntuacion";
  if (/\b(que tan|satisfech[oa]|de acuerdo|con que frecuencia|como califica(ria)?)\b/.test(t)) return "escala";
  if (/\b(marque todas|todas las que|cuales de)\b/.test(t)) return "multiple";
  return null;
}
/** Una sección nueva después de una pregunta suelta. Toma las que siguen hasta la sección siguiente, como un título que se intercala. Sin pregunta, va al final y vacía. @returns { cambio, id, n } */
export function seccionEn(e, tras) {
  const s = seccionNueva(e), k = e.variables.findIndex((v) => v.id === tras), van = new Set();
  if (k >= 0 && !e.variables[k].seccion) for (const v of e.variables.slice(k + 1)) { if (v.seccion || v.base || v.clase === "codigo") break; van.add(v.id); }
  return { cambio: { secciones: [...(e.secciones ?? []), s], variables: e.variables.map((v) => (van.has(v.id) ? { ...v, seccion: s.id } : v)) }, id: s.id, n: van.size };
}
/** Filas nuevas de un cuadro, con las mismas respuestas que las demás, después de una de ellas. @returns { variables, ids } */
export function filasNuevas(e, tras, textos) {
  const m = variableDe(e, tras); let y = e; const ids = [];
  for (const pregunta of textos) { const v = { ...preguntaDeTipo(y, "opciones"), seccion: m.seccion, opciones: m.opciones, pregunta, obligatoria: m.obligatoria }; y = { ...y, variables: y.variables.toSpliced(y.variables.findIndex((x) => x.id === (ids.at(-1) ?? tras)) + 1, 0, v) }; ids.push(v.id); }
  return { variables: y.variables, ids };
}
/** Al dejar una pregunta: retira las opciones y las filas de cuadro que quedaron en blanco, si las escritas bastan. Lo que ya usa algo no se toca. */
export function sinBlancos(e, solo = () => true) {
  let x = e;
  for (const { id, seccion } of e.variables) {
    if (!solo(id) || bloqueada(e, id)) continue; const v = variableDe(x, id), s = seccion && (x.secciones ?? []).find((y) => y.id === seccion);
    if (s && sePregunta(v) && !limpio(v.pregunta) && enTabla(x, s) && x.variables.filter((y) => y.seccion === seccion && sePregunta(y) && limpio(y.pregunta)).length > 1 && !quienUsa(x, id)) { x = { ...x, variables: x.variables.filter((y) => y.id !== id) }; continue; }
    if (conOpciones(v) && v.opciones.some((o) => !limpio(o.rotulo)) && v.opciones.filter((o) => limpio(o.rotulo)).length > 1) for (const o of v.opciones) if (!limpio(o.rotulo)) x = quitarOpcion(x, id, o.valor);
  }
  return x;
}
