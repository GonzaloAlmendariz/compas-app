// Contenido del informe de resultados y de la presentación. Funciones puras: los archivos y la vista previa leen este mismo objeto.
//
// avance hacia la meta = (última - primera) / (meta - primera). Con mediciones no comparables no hay cambio ni avance.
import { conPortada, portadaDe } from "./portada.js";
import { tablaDeCompletitud } from "./completitud.js";
import { parecido, perdidos } from "./grupos.js";
import { citador } from "../citas.js";
import { mayuscula, redondear } from "../util.js";
import { estadoRegistro } from "./ordenar.js";
import { historiaDe } from "./fijados.js";
import { cuantasPreguntas } from "./control.js";
import { CONTINUO, fechaDelRegistro, periodoDe, periodosEnTexto, MEDICIONES, reconstruida, enOracion, cambiosDesdeFijada, cifraEnTexto, conIndicador, conOpciones, cuenta, enRegistro, enLista, escalaDe, esPct, seAcumula, fijosEnTexto, identificacion, llega as alcanza, metaEnTexto, nombreIndicador, nombreMedicion, nombreVariable, preguntasDelIndicador, reglaDe, respuesta, tramosDe, unidadDe, usoDe, variableDe, enunciado, quedaria } from "./estandar.js";
import { cambiosDesdeEntrega, registrarEntrega } from "./entregas.js";
import { avisoDePesos, ponderada } from "./pesos.js";
import { aportaRegistro, completos, entra, valorDe } from "./evaluar.js";
import { POCOS, panorama } from "./informe-panorama.js";
import { avance, calcular, comparar, contraFijada, crucesDe, cruzar, deMedicion, efectoFuentes, efectos, equivalencia, gruposDe, loQueFalta, medicionesConDatos, noAportan, pasos, sinSuPareja, conReservas } from "./indicador.js";
import { cambio as cambioInformada, contraste, informadasDe } from "./informadas.js";
import { notasDe, RELACION } from "./notas.js";
import { TIPOS_MUESTRA, NOTA_CAMBIO, intervalo, intervaloDelCambio, intervaloDeDiferencia, muestraDe, muestreoDePreguntas, muestreoEnTexto, notaDeMuestra, seleccionEnTexto } from "./muestra.js";
import { limitesAparte } from "./notas-de-informe.js";
import { huellaDeImagen, imagenesDelEquipo } from "./imagenes.js";
import { oracionesDe } from "./oraciones.js";
import { conSustento, recomendacionesDe } from "./recomendaciones.js";
import { conReferencias, referenciasDe } from "./referencias.js";
import { notaDePregunta, preguntasDeEvaluacion } from "./evaluacion.js";
import { estadoPedidos } from "./pedidos.js";
import { buscador, retirador } from "./personales.js";
import { PASOS, seguidos } from "./seguidos.js";
import { alcanceDeFechas } from "./tablero.js";
import { citasDePreguntas, comentarioDePregunta, preguntasEnInforme, resultadosPorPregunta } from "./informe-preguntas.js";
import { abiertasEnInforme, abiertasUsadas, conMarcadas } from "./informe-abiertas.js";
import { alcanceEnTexto, evolucionDe, pasoElegido, tablaPorPeriodo } from "./informe-periodos.js";

/** Partes que escribe el equipo. */
export const TEXTOS = [
  { id: "resumen", nombre: "Resumen ejecutivo" }, { id: "objetivos", nombre: "Objetivos y alcance" }, { id: "campo", nombre: "Muestra y trabajo de campo" },
  { id: "comentario", nombre: "Comentario del resultado" }, { id: "limitaciones", nombre: "Limitaciones del trabajo de campo" },
  { id: "conclusiones", nombre: "Conclusiones" }, { id: "recomendaciones", nombre: "Recomendaciones" },
];
/** Partes del equipo que usa cada archivo. */
export const USA = { word: TEXTOS.map((t) => t.id), impreso: TEXTOS.map((t) => t.id), resumen: ["resumen", "conclusiones", "recomendaciones"], presentacion: ["conclusiones", "recomendaciones"], seguimiento: ["comentario"], lectura: ["resumen", "comentario", "limitaciones", "conclusiones", "recomendaciones"] };
export const textosDe = (e) => Object.fromEntries(TEXTOS.map((t) => [t.id, String(e.informe?.textos?.[t.id] ?? "").trim()]));
/** Un comentario cuenta como pendiente si le falta a algún indicador del informe. */
export const faltanTextos = (e, archivo) => { const t = textosDe(e); return TEXTOS.filter((x) => USA[archivo].includes(x.id) && (x.id === "comentario" ? incluidos(e).some((i) => !comentarioDe(e, i.id)) : !t[x.id] && !(x.id === "recomendaciones" && recomendacionesDe(e).length))).concat(preguntasDelInforme(e, archivo).some((q) => !q.respuesta) ? [{ id: "evaluacion", nombre: "Respuestas a las preguntas de evaluación" }] : []); };
/** Las preguntas de evaluación que lleva un archivo. [] si no le corresponden o el equipo quitó esa parte. */
const preguntasDelInforme = (e, archivo) => ((CON_PARTES[archivo] ?? []).includes("evaluacion") && !partesFuera(e, archivo).includes("evaluacion") ? preguntasDeEvaluacion(e) : []);

/** Partes con cifras que el equipo puede dejar fuera. Los límites de la cifra no se pueden quitar. */
export const PARTES = [
  { id: "periodos", nombre: "Evolución por periodo", hay: (M) => M.periodos.length > 0 || M.solas.some((q) => q.evolucion) },
  { id: "panorama", nombre: "Todos los indicadores por cruce", hay: (M) => M.panorama.length > 0 },
  { id: "evaluacion", nombre: "Preguntas de evaluación", hay: (M) => M.evaluacion?.length > 0 },
  { id: "referencias", nombre: "Valores de referencia", hay: (M) => M.referencias?.length > 0 },
  { id: "solas", nombre: "Preguntas sin indicador", hay: (M) => M.solas.length > 0 && M.indicadores.length > 0 }, // sin indicadores son el contenido del informe y no se quitan
  { id: "abiertas", nombre: "Respuestas abiertas", hay: (M) => M.abiertas.length > 0 },
  { id: "respuestas", nombre: "Respuestas a cada pregunta", hay: (M) => M.indicadores.some((m) => m.preguntas.length) }, { id: "cruces", nombre: "Resultados por cruce", hay: (M) => M.indicadores.some((m) => m.cruces.length) || M.solas.some((q) => q.grupos.length) },
  { id: "inicio", nombre: "Grupos al inicio y casos perdidos", hay: (M) => Boolean(M.inicio) }, { id: "pasos", nombre: "Registros en cada paso de la cuenta", hay: (M) => M.indicadores.some((m) => m.pasos) }, { id: "fuentes", nombre: "Efecto de cada fuente en la cifra", hay: (M) => M.indicadores.some((m) => m.porFuente.length) }, { id: "mismos", nombre: "Mismos casos en ambas mediciones", hay: (M) => M.indicadores.some((m) => m.mismos) },
  { id: "notas", nombre: "Notas cualitativas", hay: (M) => M.indicadores.some((m) => m.notas.length) },
  { id: "grupos", nombre: "Comparación entre grupos", hay: (M) => M.indicadores.some((m) => m.grupos) }, { id: "informadas", nombre: "Anexo de cifras informadas antes", hay: (M) => M.informadas.length > 0 }, { id: "variables", nombre: "Anexo de preguntas y valores", hay: (M) => M.variables.length > 0 }, { id: "completitud", nombre: "Anexo de datos por pregunta", hay: (M) => Boolean(M.completitud) }, { id: "decisiones", nombre: "Anexo de decisiones con efecto en la cifra", hay: (M) => M.decisiones.conEfecto.length > 0 },
];
const CON_PARTES = { word: PARTES.map((p) => p.id), impreso: PARTES.map((p) => p.id), presentacion: ["periodos", "referencias", "evaluacion", "panorama", "solas", "abiertas", "respuestas", "cruces", "mismos", "grupos"], lectura: ["periodos", "referencias", "evaluacion", "panorama", "solas", "abiertas", "grupos", "respuestas", "cruces", "notas"] };
const MUCHOS = 4;
/** Con más de cuatro indicadores, la presentación da los cruces en las tablas del panorama. Una lámina por cruce e indicador serían decenas. */
export const enTablas = (M) => M.indicadores.length > MUCHOS && M.panorama.length > 0;
/** Un cruce con más de 12 categorías llenaría varias láminas por indicador. Si ya tiene su tabla con todos los indicadores, la presentación usa solo esa. */
export const soloEnTabla = (M, c) => enTablas(M) || (c.filas.length > 12 && M.panorama.some((p) => p.cruce === c.nombre));
/** Partes que el equipo puede quitar de un archivo. M: el informe completo. Con varios indicadores, la presentación lleva los cruces y el panorama. */
export const partesDe = (M, archivo, fuera = []) => PARTES.filter((p) => (CON_PARTES[archivo] ?? []).includes(p.id) && p.hay(M) && (archivo !== "presentacion" || !M.varias || ["periodos", "panorama", "evaluacion", "referencias", "solas", "abiertas"].includes(p.id) || (p.id === "cruces" && (M.solas.some((q) => q.grupos.length) || !enTablas(M) || fuera.includes("panorama")))));
export const partesFuera = (e, archivo) => (e.informe?.fuera ?? []).filter((id) => (CON_PARTES[archivo] ?? []).includes(id));

const n1 = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Porcentaje que da cada respuesta a una pregunta, entre los registros con dato en ella. Con varias opciones suman más de 100. */
export function distribucion(e, orden, m, p) {
  const i = e.indicador, filas = deMedicion(orden, m).filter((r) => !r.apartado && aportaRegistro(e, r, i) && entra(e, r, i)).map((r) => valorDe(e, r, p.id)).filter((d) => d.estado === "dato"), cuentan = i.cond.find((c) => c.v === p.id)?.vals ?? [];
  return p.opciones.map((o) => { const n = filas.filter((d) => (p.clase === "multiple" ? d.x.split(" ").includes(o.valor) : d.x === o.valor)).length; return { valor: o.valor, rotulo: o.rotulo, suma: cuentan.includes(o.valor), base: filas.length, n, pct: filas.length ? (n / filas.length) * 100 : null }; });
}

/** Avance hacia la meta, en porcentaje. null si falta un dato o la meta ya estaba cumplida en la primera medición. baja: la meta es reducir la cifra. */
export const avanceMeta = (primera, ultima, meta, baja = false) => (primera === null || ultima === null || meta === null || meta === undefined || (baja ? meta >= primera : meta <= primera) ? null : ((ultima - primera) / (meta - primera)) * 100);

/** Registros que aporta cada fuente: en el estándar, por revisar, sin dato o repetidos. Las cuatro partes dan el total. */
export const aporteDe = (orden, f) => { const l = orden.registros.filter((r) => r.fuente.id === f.id), estado = (r) => (r.unido && r.apartado ? (r.abiertas?.size ? "revisar" : "estandar") : estadoRegistro(r)), c = (x) => l.filter((r) => estado(r) === x).length; return { registros: l.length, conDato: c("estandar"), porRevisar: c("revisar"), sinDato: c("sinDato"), repetidos: c("apartado") }; };

/** Indicadores que entran en los informes: los que el equipo eligió, o todos los que se pueden calcular. */
export const incluidos = (e) => { const l = completos(e), q = e.informe?.incluye, r = q ? l.filter((i) => q.includes(i.id)) : l; return r.length ? r : l; };
/** Comentario de cada indicador. El primero conserva el que se escribió cuando el estudio tenía uno solo. */
export const comentarioDe = (e, id) => String(e.informe?.comentarios?.[id] ?? (e.indicadores[0]?.id === id ? e.informe?.textos?.comentario : "") ?? "").trim();

/**
 * El cambio de los casos que están en ambas mediciones, sin sus códigos. casos: cuántos hay en cada casilla, por grupo.
 * cifras: la cifra solo con ellos y la de todos los registros. Si difieren, parte del cambio viene de que los casos no son los mismos.
 */
function mismosCasos(e, orden, a, b, pc) {
  const s = seguidos(e, orden, a.id, b.id);
  if (!s) return null;
  const fila = (nombre, x, y) => ({ nombre, antes: x, despues: y, cambio: x.cifra === null || y.cifra === null ? null : y.cifra - x.cifra });
  const solos = [[a, s.solo.antes], [b, s.solo.despues]].filter(([, x]) => x.codigos.length).map(([m, x]) => `Solo en ${enOracion(m.id)}: ${n1(x.codigos.length, e.uno, e.varios)}${x.cifra === null ? "" : `, con una cifra de ${pc(x.cifra)}`}.`);
  return { n: s.mismos.n, casos: s.casillas.length ? { casillas: s.casillas.map((k) => PASOS[k]), filas: [...s.grupos, s.total].map((f) => ({ nombre: f.nombre, valores: s.casillas.map((k) => f.casos[k].length), total: f.total })) } : null, cifras: [fila("En ambas mediciones", s.mismos.antes, s.mismos.despues), fila("Todos los registros", a, b)], solos };
}

const ANTES = ["contradice", "explica", "coincide"];
/** Notas de un indicador, sin datos personales. Primero las que contradicen la cifra, que nadie debe pasar por alto. No entran en la cuenta. */
const citas = (e, id, quitar) => ANTES.flatMap((q) => MEDICIONES.flatMap((m) => notasDe(e, id, m.id).filter((n) => n.relacion === q).map((n) => ({ relacion: RELACION[q], texto: quitar(n.texto), origen: `${quitar(n.fuente)}, ${m.nombre.toLowerCase()}` }))));

/** Un estudio que solo tiene registros continuos: su única cifra es el total hasta la última actualización. */
const soloContinuo = (e) => { const l = medicionesConDatos(e); return l.length === 1 && l[0].id === CONTINUO; };
const conNombre = (l, solo) => (solo ? l.map((m) => ({ ...m, nombre: "Total" })) : l);

/** Resultado de un indicador, listo para mostrar. null si ninguna medición tiene un registro con dato */
function resultado(e, orden, quitar, fuera) {
  const i = e.indicador, { uno, varios } = e, es = i.tipo === "porcentaje", pct = esPct(i), baja = i.sentido === "baja", unidad = pct ? "" : unidadDe(e, i), pc = (x) => cifraEnTexto(i, x), con = (x) => (x === null || !unidad || i.tipo === "razon" ? pc(x) : `${pc(x)} ${unidad}`);
  const muestra = muestraDe(e), recibidos = new Map(), casosDe = (id) => { if (!recibidos.has(id)) recibidos.set(id, deMedicion(orden, id).filter((r) => !r.apartado).length); return recibidos.get(id); }, conError = (id, v) => ({ ...v, intervalo: intervalo(i, v, muestra, casosDe(id)) });
  const solo = soloContinuo(e), acumula = seAcumula(i), ms = conNombre(medicionesConDatos(e), solo).map((m) => ({ id: m.id, nombre: m.nombre, ...conError(m.id, calcular(e, orden, m.id)) })).filter((m) => m.conDato && m.cifra !== null);
  if (!ms.length) return null;
  const meta = i.meta ?? null, a = ms[0], b = ms.at(-1), dos = ms.length > 1, nombre = nombreIndicador(i), acota = (m) => m.minimo !== null && m.maximo !== null;
  const comparacion = dos ? equivalencia(e, a.id, b.id) : null, comparable = dos && comparacion.nivel !== "no", cumple = (x) => alcanza(i, x);
  const cambio = comparable ? b.cifra - a.cifra : null, logro = comparable ? avanceMeta(a.cifra, b.cifra, meta, baja) : null;
  const juntos = comparable && a.intervalo && b.intervalo ? seguidos(e, orden, a.id, b.id) : null, intervaloCambio = comparable && a.intervalo && b.intervalo ? intervaloDelCambio(i, a, b, muestra, juntos?.parejas) : null;
  const vacia = { si: 0, conDato: 0, cifra: null };
  const porCruce = crucesDe(e).map((c) => {
    const de = ms.map((m) => cruzar(e, orden, m.id, c.id).map((v) => conError(m.id, v))), tablas = dos ? [de[0], de.at(-1)] : [de[0]], v = variableDe(e, c.id), todas = c.id === "grupo" ? gruposDe(e) : v.clase === "entero" ? tramosDe(v).map((t) => t.rotulo) : v.opciones.map((o) => o.rotulo), hay = new Set(de.flat().map((x) => x.nombre)), nombres = todas.filter((x) => hay.has(x));
    const filas = nombres.map((x) => ({ nombre: x, valores: tablas.map((t) => t.find((f) => f.nombre === x) ?? vacia), todos: de.map((t) => t.find((f) => f.nombre === x) ?? vacia) })).filter((f) => f.valores.some((v) => v.cifra !== null));
    return { ...c, filas, sinCategoria: tablas.map((t) => t.find((f) => f.nombre === null)?.conDato ?? 0) };
  }).filter((c) => c.filas.length), cruces = fuera.has("cruces") ? [] : porCruce, vistos = fuera.has("panorama") ? cruces : porCruce;

  const que = es ? "la cifra es" : i.tipo === "promedio" ? (i.mediana ? "la mediana es" : "el promedio es") : pct ? "la cifra es" : i.tipo === "conteo" ? "la cuenta es" : i.tipo === "suma" ? "el total es" : "la razón es", metaTexto = metaEnTexto(e, i) || "Sin meta";
  const todo = solo && i.tipo === "conteo" && !i.cond.length && !b.pesada; // la cuenta de todos los registros es su propia base
  const frase = (m) => (todo ? `La cuenta es ${con(m.cifra)}.` : `${solo ? mayuscula(que) : `En ${enOracion(m.id)}, ${que}`} ${con(m.cifra)}${es && !m.pesada ? `: ${m.si} de ${n1(m.conDato, uno, varios)} con dato` : `, ${m.pesada ? "con pesos de muestreo, " : ""}entre ${n1(m.conDato, uno, varios)} con dato`}.`);
  const dif = cambio === null ? "" : seAcumula(i) ? cifraEnTexto(i, Math.abs(cambio)) : redondear(Math.abs(cambio), 1).toFixed(1), enUnidad = pct ? "puntos porcentuales " : i.tipo !== "razon" && unidad ? `${unidad} ` : "";
  const oraciones = [...(dos ? [frase(a), frase(b)] : [frase(a)]),
    ...(cambio === null ? [] : [!redondear(cambio, 1) ? "La cifra no cambió entre ambas." : `Son ${dif} ${enUnidad}${cambio > 0 ? "más" : "menos"}.`]),
    ...(dos && !comparable ? ["Las dos mediciones no son comparables, así que no se calcula el cambio."] : []),
    ...(meta === null ? [] : [`La meta es ${metaTexto}.`])];

  // Alcanzar la meta depende de los datos que faltan cuando el rango la contiene
  const abierta = meta !== null && b.pendientes > 0 && (!acota(b) || cumple(b.minimo) !== cumple(b.maximo)), llega = meta !== null && cumple(b.cifra);
  const estadoMeta = meta === null ? "" : llega ? (abierta ? "Alcanzada, por confirmar" : "Alcanzada") : logro === null ? (seAcumula(i) && !baja && meta > 0 && b.cifra !== null ? `${redondear((100 * b.cifra) / meta, 0)}\u00a0% de la meta` : e.continuo ? (abierta ? "Por confirmar" : "Por alcanzar") : "") : logro <= 0 ? "Sin avance" : `${redondear(logro, 0)}\u00a0% de avance`;

  const f = e.fijada, cambios = cambiosDesdeFijada(e), rango = (m) => (acota(m) ? quedaria(pc, m) : "no se puede acotar"), c2 = comparable ? comparar(e, orden, a.id, b.id) : null;
  // La diferencia entre los cambios de dos grupos describe los datos. No estima un efecto causal
  const grupos = !fuera.has("grupos") && c2 && c2.grupos.length > 1 && c2.grupos.some((g) => g.cambio) ? { filas: c2.grupos, entre: c2.entre && { ...c2.entre, intervalo: a.intervalo && b.intervalo ? intervaloDeDiferencia(i, c2.grupos.map((g) => ({ ...g, parejas: juntos?.parejasDe(g.nombre) ?? [] })), muestra) : null } } : null;
  // Decisiones de Revisión que cambiarían la cifra si hubieran sido otras, primero las que más la mueven
  const decisiones = ms.flatMap((m) => efectos(e, orden, m.id).map((x) => ({ indicador: nombre, medicion: m.nombre, nombre: x.tipo === "repetido" ? "Registro repetido" : quitar(x.nombre), fuente: quitar(x.fuente), elegido: quitar(x.elegido), registros: x.registros, cifra: m.cifra, minimo: x.minimo, maximo: x.maximo, mueve: x.mueve, otra: x.minimo === null ? "Sin dato" : x.minimo === x.maximo ? pc(x.minimo) : `${pc(x.minimo)} a ${pc(x.maximo)}` }))).sort((x, y) => y.mueve - x.mueve);
  const limites = [...ms.filter((m) => m.sinPeso).map((m) => `${m.nombre}: ${n1(m.sinPeso, uno, varios)} sin peso de muestreo no ${m.sinPeso === 1 ? "entra" : "entran"} en la cifra ni en su rango.`), ...ms.filter((m) => m.pendientes).map((m) => `${m.nombre}: ${loQueFalta(m).replace(/^(\d+)/, (n) => n1(Number(n), uno, varios))}. Con ${m.pendientes === 1 ? "ese dato" : "esos datos"}, la cifra ${rango(m)}.`),
    ...(abierta ? [`${b.nombre}: con los datos que faltan, la cifra podría quedar ${!llega ? `en la meta o por ${baja ? "debajo" : "encima"}` : `por ${baja ? "encima" : "debajo"} de la meta`}.`] : []), ...new Set([...(comparacion?.razones ?? []).map((r) => r.texto), ...ms.flatMap((m) => conReservas(e, m.id).flatMap((f) => [reconstruida(f), avisoDePesos(e, f)].filter(Boolean)))].map((t) => quitar(`${t}.`))),
    ...ms.flatMap((m) => sinSuPareja(e, orden, m.id).map((x) => `${m.nombre}: ${n1(x.registros, uno, varios)} de "${quitar(x.fuente.nombre)}" no ${x.registros === 1 ? "figura" : "figuran"} en otra fuente con ${enLista(x.faltan.map((v) => `"${nombreVariable(v)}"`))}. ${x.registros === 1 ? "Cuenta" : "Cuentan"} como sin dato.`)),
    ...ms.flatMap((m) => [...Map.groupBy(noAportan(e, orden, m.id), (x) => enLista(x.faltan.map((v) => `"${nombreVariable(v)}"`)))].map(([faltan, l]) => `${m.nombre}: ${enLista(l.map((x) => `"${quitar(x.fuente.nombre)}"${x.registros < x.de ? ` (${x.registros} de ${x.de} registros)` : ""}`))} no ${l.length > 1 ? "traen" : "trae"} ${faltan} y no ${l.length > 1 ? "entran" : "entra"} en esta cifra.`)),
    ...(cambios[0] === "indicador añadido" ? ["El indicador se añadió después de fijar la definición."] : cambios.length ? [`Después de fijar la definición cambió: ${enLista(cambios)}.${ms.map((m) => { const c = contraFijada(e, m.id); return c && c.cifra !== null ? ` ${m.nombre}, con la definición fijada: ${pc(c.cifra)}.` : ""; }).join("")}`] : []),
    ...vistos.flatMap((c) => (dos ? [a, b] : [a]).map((m, k) => [m, c.sinCategoria[k]]).filter(([, n]) => n).map(([m, n]) => `${m.nombre}: ${n1(n, uno, varios)} sin dato de ${c.nombre.toLowerCase()}. ${n === 1 ? "Suma" : "Suman"} al total y no ${n === 1 ? "aparece" : "aparecen"} en ese cruce.`)),
    ...ms.map((m) => [m, notasDe(e, i.id, m.id).filter((n) => n.relacion === "contradice").length]).filter(([, n]) => n).map(([m, n]) => `${m.nombre}: ${n1(n, "nota cualitativa contradice", "notas cualitativas contradicen")} la cifra.`),
    ...ms.filter((m) => m.conDato > 0 && m.conDato < POCOS && !todo).map((m) => `${m.nombre}: la cifra sale de solo ${n1(m.conDato, uno, varios)} con dato. Un solo caso la cambia mucho.`),
    ...(vistos.some((c) => c.filas.some((x) => x.valores.some((v) => v.conDato && v.conDato < POCOS))) ? [`Hay categorías con menos de ${POCOS} ${varios} con dato. En ellas, un solo caso cambia mucho la cifra.`] : [])];

  // Una pregunta con opciones de la que depende la suma se muestra completa. Un número se resume en la cifra
  const preguntas = es && !fuera.has("respuestas") ? [...new Set(i.cond.map((c) => c.v))].map((v) => variableDe(e, v)).filter(conOpciones).map((v) => ({ pregunta: v.pregunta, varias: v.clase === "multiple", distribucion: ms.map((m) => ({ nombre: m.nombre, partes: distribucion(e, orden, m.id, v) })) })) : [];
  const de = es && !fuera.has("pasos") && (i.cond.length > 1 || i.base.length) ? ms.map((m) => pasos(e, orden, m.id)) : [], nombrePaso = (p) => (p.id === "todos" ? "Con todas las preguntas del indicador" : p.id === "base" ? "Cumplen la condición de la base" : p.id === "dato" ? "Con dato" : p.alMenos ? `Cumplen al menos ${p.alMenos} de ${i.cond.length}` : `${i.une === "alguna" ? "Suman con" : "Cumplen"} ${nombreVariable(variableDe(e, p.condicion.v))}: ${respuesta(e, p.condicion)}`);
  // Una fila por fuente y medición: la cifra con esa fuente sola y sin ella
  const porFuente = fuera.has("fuentes") ? [] : ms.flatMap((m) => unaVez(orden, basadoEn(e), `fuentes ${i.id} ${m.id}`, () => efectoFuentes(e, orden, m.id)).map((x) => ({ fuente: quitar(x.fuente.nombre), medicion: m.nombre, propia: x.propia.cifra === null ? "Sin dato" : pc(x.propia.cifra), base: n1(x.propia.conDato, uno, varios), sin: x.sin.cifra === null ? "Sin dato" : pc(x.sin.cifra), mueve: x.mueve === null ? "" : acumula ? `${x.mueve > 0 ? "+" : x.mueve < 0 ? "\u2212" : ""}${pc(Math.abs(x.mueve))}` : conSigno(x.mueve) })));
  const lista = preguntasDelIndicador(e).map((v) => enunciado(e, v)), deCruces = cruces.flatMap((c) => c.filas.flatMap((x) => x.todos.map((v) => v.cifra)));
  const registros = solo && !fuera.has("periodos") ? deMedicion(orden, CONTINUO) : null, periodos = registros && evolucionDe(e, registros, i, unaVez(orden, basadoEn(e), "alcance", () => alcanceDeFechas(e, registros)));
  // Un conteo o una suma va sin decimales si todo lo que se dibuja es entero. Su meta es del total, así que los grupos y los periodos llevan otra escala
  const escalaCon = (l) => { const x = escalaDe(e, i, l); return acumula ? { ...x, entero: l.every((y) => y === null || Number.isInteger(redondear(y, 1))) } : x; }, escala = escalaCon([meta, ...ms.map((m) => m.cifra), ...(acumula ? [] : deCruces)]);
  return {
    id: i.id, indicador: nombre, clase: i.tipo, mediana: Boolean(i.mediana), es, pct, unidad, baja, acumula, solo, unidadAparte: i.tipo === "promedio" || i.tipo === "suma" ? unidad : "", metaDeGrupos: acumula ? null : meta, escalaDeGrupos: acumula ? escalaCon(deCruces) : escala, periodos, escalaDePeriodos: periodos && escalaCon([meta, ...periodos.serie.flatMap((x) => [x.v.cifra, x.total])]), escala, pc, con, metaTexto, base: (v, n = "") => (es && !v.pesada ? `${v.si} de ${v.conDato}${n && ` ${n}`}` : n1(v.conDato, uno, varios)), notaCambio: pct ? "puntos porcentuales" : i.tipo !== "razon" ? unidad : "", uno, varios,
    cuenta: `${cuenta(e)}.`, meta, mediciones: ms, primera: a, ultima: b, dos, cambio, intervaloCambio, avance: logro, estadoMeta, comparacion, cruces, porCruce, oraciones, limites, porCompletar: ms.map((m) => (m.pendientes ? { falta: loQueFalta(m), rango: acota(m) ? `De ${pc(m.minimo)} a ${pc(m.maximo)}` : "No se puede acotar" } : null)), rangoTexto: (m) => (acota(m) ? `entre ${pc(m.minimo)} y ${pc(m.maximo)}` : "sin poder acotar la cifra"),
    notas: fuera.has("notas") ? [] : citas(e, i.id, quitar), grupos, mismos: comparable && !fuera.has("mismos") ? mismosCasos(e, orden, a, b, pc) : null, decisiones: { conEfecto: decisiones.filter((d) => d.mueve >= 0.05), total: decisiones.length }, preguntas, pregunta: preguntas[0]?.pregunta ?? "", distribucion: preguntas[0]?.distribucion ?? [],
    porFuente, pasos: de.length ? { mediciones: ms.map((m) => m.nombre), filas: de[0].map((p, k) => [nombrePaso(p), ...de.map((x) => x[k].n)]) } : null,
    definicion: [["Indicador", nombre], ["Cuenta", `${cuenta(e)}.`], [lista.length > 1 ? "Preguntas" : "Pregunta", lista.join("\n") || "Ninguna. Se cuentan los registros."], ["Meta", metaTexto], ["Definición", !f ? "No se fijó" : cambios[0] === "indicador añadido" ? "Se añadió después de fijar las demás" : `Fijada ${f.conDatos ? "con datos ya cargados" : "antes de cargar datos"}`]],
    fijadaEl: f && cambios[0] !== "indicador añadido" ? f.fecha : "",
  };
}

/** Límites de todos los indicadores. Uno que se repite se dice una vez, con los indicadores a los que toca. */
function juntas(l, sinRangos) {
  // Los primeros límites de cada indicador son los rangos de sus mediciones con datos por completar
  const m = new Map(); for (const x of l) for (const t of sinRangos ? limitesAparte(x) : x.limites) m.set(t, [...(m.get(t) ?? []), x.indicador]);
  // Si toca a más de la mitad de una lista larga, se nombran los demás
  const aQuien = (n) => { const resto = l.map((x) => x.indicador).filter((x) => !n.includes(x)); return l.length > 5 && n.length > resto.length ? `Todos los indicadores, salvo ${resto.length === 1 ? "" : "estos: "}${enLista(resto)}` : enLista(n); };
  return [...m].map(([t, n]) => (n.length === l.length ? t : `${aQuien(n)}. ${t}`));
}
/** Los grupos en la primera medición, con los indicadores del informe, y los casos que no llegaron a la última. null si no hay nada que decir. */
function alInicio(e, orden, [a, b], elegidos) {
  const p = parecido(e, orden, a.id), q = b ? perdidos(e, orden, a.id, b.id) : null, van = new Set(elegidos.map(nombreIndicador)), faltan = q?.total.codigos.length > 0;
  return p || faltan ? { id: a.id, medicion: a.nombre, grupos: p?.grupos ?? [], filas: (p?.filas ?? []).filter((x) => x.de !== "indicador" || van.has(x.nombre)), despues: b?.nombre ?? "",
    perdidos: faltan ? [...q.grupos, q.total].map((f) => ({ nombre: f.nombre, antes: f.antes, siguen: f.siguen, perdidos: f.codigos.length, tasa: f.tasa })) : null } : null;
}
/** Cuántos casos de la primera medición no tienen registro en la última, con el porcentaje de cada grupo. */
const pierde = (x, uno, varios) => { const t = x.perdidos.at(-1), g = x.perdidos.slice(0, -1), pct = (v) => `${redondear(v, 1).toFixed(1)}\u00a0%`; return `${x.despues}: no hay registro de ${t.perdidos} de ${t.antes} ${t.antes === 1 ? uno : varios} que ${t.antes === 1 ? "estaba" : "estaban"} en ${enOracion(x.id)} (${pct(t.tasa)}).${g.length ? ` Por grupo: ${g.map((f) => `${f.nombre}, ${pct(f.tasa)}`).join("; ")}.` : ""}`; };
/** Cuántos casos reúnen datos de más de una fuente. Vacío si ninguno. */
export function unionesEnTexto(e, orden) {
  const n = orden.registros.filter((r) => !r.apartado && r.aportes).length;
  return n ? `${n1(n, e.uno, e.varios)} ${n === 1 ? "reúne" : "reúnen"} preguntas de más de una fuente, unidas por su código.` : "";
}
/**
 * Contenido de los informes de un estudio. indicadores: el resultado de cada uno. Los datos del primero están también en la raíz.
 * solas: resultados de las preguntas que ningún indicador usa. Sin indicadores son todas, e indicadores queda vacío.
 * @param hoy fecha AAAA-MM-DD, para saber qué fuente prevista ya venció, y partes que se dejan fuera @returns null si ni un indicador ni una pregunta tiene un registro con dato
 */
// La pantalla arma el informe completo y el que lleva solo las partes elegidas. Lo más largo se calcula una vez para los dos
const hechos = new WeakMap();
function unaVez(orden, de, clave, f) { let x = hechos.get(orden); if (!x || de.some((y, i) => y !== x.de[i])) hechos.set(orden, (x = { de, m: new Map() })); if (!x.m.has(clave)) x.m.set(clave, f()); return x.m.get(clave); }
const basadoEn = (e) => [e.variables, e.indicadores, e.fuentes, e.valores, e.repetidos, e.mantenidos, e.reglas, e.informadas, e.secciones, e.repeticiones, e.ponderar, e.fecha, e.bases, e.sueltos];

/** Cifras del informe que difieren de la última vez que se informaron, con sus causas. Un texto escrito por el equipo puede traer un dato personal. */
function informadasAntes(e, orden, elegidos, ms, quitar, fija = false) {
  const ultima = new Map(), clave = (c) => `${c.indicador} ${c.medicion}`, van = new Set(elegidos.flatMap((i) => ms.map((m) => clave({ indicador: i.id, medicion: m.id }))));
  for (const x of informadasDe(e)) if (Boolean(x.fija) === fija) for (const c of x.cifras) if (van.has(clave(c))) ultima.set(clave(c), x);
  const difieren = [...new Set(ultima.values())].flatMap((x) => unaVez(orden, basadoEn(e), x, () => contraste(e, orden, x)).filas.filter((f) => ultima.get(clave(f)) === x && f.hoy !== null && cambioInformada(f)).map((f) => [x, f]));
  return elegidos.flatMap((i) => ms.flatMap((m) => difieren.filter(([, f]) => f.indicador === i.id && f.medicion === m.id).map(([x, f]) => ({
    indicador: nombreIndicador(i), medicion: m.nombre, documento: quitar(x.documento), fecha: x.fecha, antes: cifraEnTexto(i, f.cifra), hoy: cifraEnTexto(i, f.hoy), cambio: conSigno(f.cambio),
    causas: f.causas.map((c) => `${quitar(c.texto)}${c.mueve === null ? "" : ` (${conSigno(c.mueve)})`}`),
  }))));
}
const conSigno = (x) => `${!redondear(x, 1) ? "" : x > 0 ? "+" : "\u2212"}${redondear(Math.abs(x), 1).toFixed(1)}`;
const avisoInformadas = (l) => (l.length > 3 ? [`${l.length} cifras de este informe difieren de las que ya se informaron.`] : l.map((x) => `"${x.indicador}", ${x.medicion.toLowerCase()}: se informó ${x.antes} en "${x.documento}" y ahora es ${x.hoy}.`));
/** Una cifra que cambió después de fijar los datos: no se había informado a nadie, así que va en las limitaciones y no en el anexo. */
const avisoAlFijar = (l) => (l.length > 3 ? [`${l.length} cifras cambiaron después de fijar los datos.`] : l.map((x) => `"${x.indicador}", ${x.medicion.toLowerCase()}: era ${x.antes} al fijar los datos y ahora es ${x.hoy}.`));

/** Casos recibidos frente al padrón. Con más de tres mediciones incompletas, todas en una sola oración. */
const recibidos = (l, uno, varios) => (l.length > 3 && new Set(l.map(([, v]) => v.previstos)).size === 1 ? [`No se recibieron todos los casos del padrón, que tiene ${l[0][1].previstos} ${varios}: ${enLista(l.map(([m, v]) => `${v.recibidos} en ${enOracion(m.id)}`))}.`]
  : l.map(([m, v]) => `${m.nombre}: se recibieron ${v.recibidos} de ${n1(v.previstos, `${uno} previsto`, `${varios} del padrón`)}.`));

/** Ficha técnica: los datos generales del estudio, como se ponen al inicio de la metodología. [[nombre, valor]] */
function fichaTecnica(e, orden, ms, muestra, quitar, alcance) {
  const contados = (m) => deMedicion(orden, m.id).filter((r) => !r.apartado).length, q = cuantasPreguntas(e), cruza = crucesDe(e).map((c) => c.nombre);
  return [["Unidad de análisis", mayuscula(e.uno)], ...ms.map((m) => [m.id === CONTINUO ? nombreMedicion(m.id) : m.nombre, `${n1(contados(m), "registro", "registros")}${periodoDe(e, m.id) ? `\n${quitar(periodoDe(e, m.id))}` : alcance && m.id === CONTINUO ? `\n${alcanceEnTexto(alcance).replace(/^Registros del/, "Del").replace(/\.$/, "")}` : ""}`]),
    ...(e.padron.length ? [["Padrón", n1(e.padron.length, e.uno, e.varios)]] : []), ...(muestra.tipo ? [["Selección", TIPOS_MUESTRA.find((t) => t.id === muestra.tipo).nombre]] : []),
    ["Instrumento", `Formulario de ${n1(q, "pregunta", "preguntas")}`], ["Fuentes", n1(e.fuentes.length, "fuente", "fuentes")],
    ...(cruza.length ? [["Desagregación", enLista(cruza)]] : [])];
}

/** Lo que lee la raíz del informe cuando no hay ningún indicador. */
const sinIndicador = ({ uno, varios }, solo, oraciones) => ({ id: "", indicador: "", clase: "", es: false, pct: false, dos: false, solo, acumula: false, unidad: "", notaCambio: "", uno, varios, cuenta: "", meta: null, metaTexto: "", cambio: null, mediciones: [], cruces: [], porCruce: [], preguntas: [], distribucion: [], notas: [], limites: [], definicion: [], oraciones });

export function informe(e, orden, hoy = "", sin = []) {
  const fuera = new Set(sin);
  const quitar = retirador(e, orden, new Map()), elegidos = incluidos(e); if (elegidos.length < 2) fuera.add("panorama"); // los nombres de fuentes pueden traer un dato personal
  const todos = elegidos.map((i) => [i, resultado(conIndicador(e, i.id), orden, quitar, fuera)]), l = todos.map(([, m]) => m).filter(Boolean);
  const solo = soloContinuo(e), alcance = solo ? unaVez(orden, basadoEn(e), "alcance", () => alcanceDeFechas(e, deMedicion(orden, CONTINUO))) : null, paso = pasoElegido(e, alcance);
  const solas = unaVez(orden, basadoEn(e), `solas ${paso} ${fuera.has("periodos")} ${fuera.has("solas")} ${fuera.has("cruces")} ${e.informe?.sinPreguntas ?? ""}`, () => resultadosPorPregunta(e, orden, conNombre(medicionesConDatos(e), solo), fuera, solo, paso));
  if (!l.length && !solas.length) return null;
  const { uno, varios, fijada: f } = e, id = identificacion(e), porMes = tablaPorPeriodo(l, alcance, uno, varios), ms = conNombre(MEDICIONES.filter((x) => (l.length ? l : solas).some((m) => m.mediciones.some((y) => y.id === x.id))), solo), nombres = ms.length > 1 ? [ms[0], ms.at(-1)] : ms;
  const pedidos = estadoPedidos(e, orden, hoy), porRecibir = pedidos.filter((q) => q.estado !== "recibida").map((q) => ({ nombre: quitar(q.nombre), responsable: q.responsable || "Sin responsable", medicion: nombreMedicion(q.medicion), limite: q.limite, vencida: q.estado === "vencida", afecta: ms.some((m) => m.id === q.medicion) }));
  const van = todos.filter(([, m]) => m).map(([i]) => i), antes = informadasAntes(e, orden, van, ms, quitar), alFijar = informadasAntes(e, orden, van, ms, quitar, true).filter((x) => !antes.some((y) => y.indicador === x.indicador && y.medicion === x.medicion && y.antes === x.antes));
  const inicio = alInicio(e, orden, nombres, elegidos);
  const muestra = muestraDe(e), hayError = l.some((m) => m.mediciones.some((x) => x.intervalo)), excede = muestra.poblacion !== null && ms.some((m) => deMedicion(orden, m.id).filter((r) => !r.apartado).length >= muestra.poblacion), sinError = l.filter((m) => m.clase === "razon" || m.mediana).map((m) => `"${m.indicador}"`);
  const generales = [...(!l.length ? [] : !f ? [`La definición ${l.length > 1 ? "de los indicadores" : "del indicador"} no se fijó antes de cargar los datos.`] : f.conDatos ? [`La definición ${l.length > 1 ? "de los indicadores" : "del indicador"} se fijó con datos ya cargados.`] : []),
    ...(e.padron.length ? recibidos(ms.map((m) => [m, avance(e, orden, m.id)]).filter(([, v]) => v.faltan.length), uno, varios) : []),
    ...(inicio?.perdidos ? [pierde(inicio, uno, varios)] : []),
    ...porRecibir.filter((q) => q.afecta).map((q) => `${q.medicion}: falta recibir la fuente "${q.nombre}". Sus registros no están en ${l.length > 1 ? "las cifras" : "la cifra"}.`),
    ...todos.filter(([, m]) => !m).map(([i]) => `"${nombreIndicador(i)}" no tiene registros con dato y no aparece en el informe.`),
    ...avisoInformadas(antes), ...avisoAlFijar(alFijar),
    ...(solas.some((q) => q.mediciones.length > 1) ? [`${l.length ? "Las preguntas sin indicador muestran" : "El informe muestra"} juntas las respuestas de cada medición. No se comprobó si se pueden comparar y no se calcula el cambio.`] : []),
    ...(hayError && solas.length ? ["Las preguntas sin indicador no llevan intervalo de confianza."] : []),
    `${l.length ? muestreoEnTexto(muestra, excede) : muestreoDePreguntas(muestra)} El informe no estima el efecto causal.`];
  const efecto = { conEfecto: fuera.has("decisiones") ? [] : l.flatMap((m) => m.decisiones.conEfecto), total: l.reduce((n, m) => n + m.decisiones.total, 0) };
  return conTextos({
    evaluacion: fuera.has("evaluacion") ? null : [], referencias: fuera.has("referencias") ? null : [],
    ...(l[0] ?? sinIndicador(e, solo, ms.length > 1 ? [] : [`El informe reúne las respuestas de ${n1(deMedicion(orden, ms[0].id).filter((r) => !r.apartado).length, uno, varios)} a ${n1(solas.length, "pregunta", "preguntas")}.`])), solas, abiertas: fuera.has("abiertas") ? [] : abiertasEnInforme(e, orden, ms), indicadores: l, varias: l.length > 1, generales, limitaciones: [...juntas(l), ...generales], sinRangos: [...juntas(l, true), ...generales], decisiones: efecto, informadas: fuera.has("informadas") ? [] : antes, panorama: fuera.has("panorama") ? [] : panorama(l, ms.at(-1)), inicio: fuera.has("inicio") ? null : inicio,
    muestreo: hayError ? { cifras: notaDeMuestra(muestra, varios, sinError), nota: `${notaDeMuestra(muestra, varios, sinError)}${l.some((m) => m.cambio !== null) ? ` ${NOTA_CAMBIO}` : ""}` } : null,
    seleccion: [seleccionEnTexto(muestra, varios), ms.some((m) => ponderada(e, m.id)) ? "Las cifras usan los pesos de muestreo de cada fuente. La base se cuenta sin ponderar." : ""].filter(Boolean).join(" "), estudio: e.nombre, tipoBase: solo ? "Informe de resultados" : `Informe de ${enLista(nombres.map((m) => m.nombre.toLowerCase()))}`, ejemplo: Boolean(e.ejemplo),
    tecnica: fichaTecnica(e, orden, ms, muestra, quitar, alcance), periodos: porMes ? [porMes] : [], alcance, fechas: quitar(periodosEnTexto(e, MEDICIONES.filter((q) => e.fuentes.some((x) => x.medicion === q.id)))) || alcanceEnTexto(alcance),
    fuentes: MEDICIONES.flatMap((q) => e.fuentes.filter((x) => x.medicion === q.id)).map((x) => ({ nombre: quitar(x.nombre), medicion: nombreMedicion(x.medicion), responsable: pedidos.find((q) => q.fuente === x.id)?.responsable ?? "", fijos: fijosEnTexto(e, x).map(quitar), ...aporteDe(orden, x), cargada: x.cargada })), porRecibir, uniones: unionesEnTexto(e, orden), fijados: ms.filter((m) => historiaDe(e, m.id).length).map((m) => ({ medicion: m.nombre, pasos: historiaDe(e, m.id).map((x) => ({ ...x, motivo: quitar(x.motivo ?? "") })) })),
    completitud: fuera.has("completitud") ? null : unaVez(orden, basadoEn(e), "completitud", () => tablaDeCompletitud(e, orden, ms)),
    variables: fuera.has("variables") ? [] : enRegistro(e).map((v) => ({ nombre: v === id ? "Código" : nombreVariable(v), pregunta: v.base ? `Viene de ${e.bases.find((b) => b.id === v.base).nombre}` : v.clase === "calculada" ? "Se calcula" : enunciado(e, v), valores: v.opciones ? v.opciones.map((o) => o.rotulo).join(", ") : reglaDe(v), uso: usoDe(e, v) })),
  }, e);
}

/** El mismo informe con los textos, el color y el logo de ahora. Un texto no cambia ninguna cifra, así que no hace falta calcular otra vez. */
export function conTextos(M, e) {
  const citar = citador(citasDe(M)), t = textosDe(e), comentario = (id) => citar(comentarioDe(e, id));
  const evaluacion = M.evaluacion && preguntasDeEvaluacion(e).map((q) => { const van = M.indicadores.filter((m) => q.indicadores.includes(m.id)).map((m) => m.id); return { ...q, van, nota: notaDePregunta(q, van), respuesta: citar(q.respuesta) }; });
  return { ...M, ...conPortada(e, M.tipoBase), numerar: Boolean(e.informe?.numerar), evaluacion, referencias: M.referencias && conReferencias(M, e), recomendaciones: conSustento(M, e, citar), imagenes: imagenesDelEquipo(e), textos: Object.fromEntries(Object.entries(t).map(([id, x]) => [id, CON_CITAS.has(id) ? citar(x) : x])), aspecto: e.informe?.aspecto ?? {}, comentario: comentario(M.id), indicadores: M.indicadores.map((m) => ({ ...m, comentario: comentario(m.id) })), solas: M.solas.map((q) => ({ ...q, comentario: citar(comentarioDePregunta(e, q.id)) })), abiertas: conMarcadas(M.abiertas, e) };
}
/** Textos que pueden llevar cifras. Los objetivos y el trabajo de campo también van en el plan, que no tiene resultados. */
export const CON_CITAS = new Set(["resumen", "comentario", "limitaciones", "conclusiones", "recomendaciones"]);
export const intervaloEnTexto = (m, x) => (x?.intervalo ? `${m.pc(x.intervalo[0])} a ${m.pc(x.intervalo[1])}` : "");
export const intervaloDelCambioEnTexto = (m) => (m.intervaloCambio ? `${conSigno(m.intervaloCambio[0])} a ${conSigno(m.intervaloCambio[1])}` : "");
/** Cifras que se pueden poner en un texto: la de cada medición con su base, el cambio y la meta de cada indicador. */
export const citasDe = (M) => M.indicadores.flatMap((m) => [
  ...m.mediciones.flatMap((x) => [[x.nombre.toLowerCase(), x.nombre, m.pc(x.cifra)], [`base de ${x.nombre.toLowerCase()}`, `Base de ${x.nombre.toLowerCase()}`, m.base(x, m.varios)], ...(x.intervalo ? [[`intervalo de ${x.nombre.toLowerCase()}`, `Intervalo de ${x.nombre.toLowerCase()}`, intervaloEnTexto(m, x)]] : [])]),
  ...(m.cambio === null ? [] : [["cambio", "Cambio", conSigno(m.cambio)], ...(m.intervaloCambio ? [["intervalo del cambio", "Intervalo del cambio", intervaloDelCambioEnTexto(m)]] : [])]), ...(m.meta === null ? [] : [["meta", "Meta", m.metaTexto]]),
].map(([id, corto, valor]) => ({ grupo: m.indicador, corto, nombre: `${m.indicador}: ${id}`, valor })).concat(oracionesDe(m))).concat(citasDePreguntas(M.solas));
/** Si dos versiones del estudio dan las mismas cifras en el informe: solo cambian textos, aspecto o constancias. */
export const mismasCifras = (a, b) => a.informe?.incluye?.join() === b.informe?.incluye?.join() && a.informe?.muestra === b.informe?.muestra && a.informe?.periodo === b.informe?.periodo && a.informe?.sinPreguntas?.join() === b.informe?.sinPreguntas?.join() && a.informe?.abiertas === b.informe?.abiertas && [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => k === "informe" || k === "publicacion" || (k === "indicador" ? a[k]?.id === b[k]?.id : a[k] === b[k])); // indicador se arma de nuevo cada vez desde indicadores

/** Posibles datos personales en los textos del equipo: { id del texto: [lo encontrado] }. Se avisan y no se cambian. */
export function personalesEnTextos(e, orden, buscar = buscador(e, orden)) {
  const t = textosDe(e);
  const de = (x) => [...new Set(buscar(x).map((h) => h.texto))];
  return Object.fromEntries([...TEXTOS.filter((x) => x.id !== "comentario").map((x) => [x.id, de(t[x.id])]), ...incluidos(e).map((i) => [`comentario:${i.id}`, de(comentarioDe(e, i.id))]), ...preguntasEnInforme(e).map((v) => [`comentario:pregunta:${v.id}`, de(comentarioDePregunta(e, v.id))]), ...preguntasDeEvaluacion(e).map((q) => [`evaluacion:${q.id}`, de(`${q.texto}\n${q.respuesta}`)]), ...referenciasDe(e).map((x) => [`referencia:${x.id}`, de(x.fuente)]), ...recomendacionesDe(e).map((x) => [`recomendacion:${x.id}`, de(`${x.texto}\n${x.dirigida}`)]), ...imagenesDelEquipo(e).map((x) => [`imagen:${x.id}`, de(`${x.titulo}\n${x.fuente}`)])].filter(([, l]) => l.length));
}

/** Constancia de un archivo generado: con qué estudio y con qué textos se hizo. */
export const registrarInforme = (e, archivo, fecha) => ({ ...e.informe, [archivo]: { ...registrarEntrega(e, fecha), textos: textosUsados(e, archivo), aspecto: huella(e), previstas: previstas(e), fechas: fechasDe(e), fijados: fijados(e), muestra: JSON.stringify(muestraDe(e)), incluye: incluidos(e).map((i) => i.id).join(), quitadas: quitadas(e, archivo), ...(suyas(e, archivo).length && { preguntas: suyas(e, archivo).join() }), ...(abiertasDe(e, archivo) && { abiertas: abiertasDe(e, archivo) }), ...(e.informe?.periodo && { periodo: e.informe.periodo }), ...(e.continuo && { porFecha: porFecha(e) }) } });
/** Las respuestas abiertas que lleva un archivo. "" si ninguna. */
const abiertasDe = (e, archivo) => ((CON_PARTES[archivo] ?? []).includes("abiertas") && !partesFuera(e, archivo).includes("abiertas") ? abiertasUsadas(e, ["word", "impreso"].includes(archivo)) : "");
/** La pregunta que ubica cada registro en su periodo. Al cambiarla cambia la evolución aunque los datos sean los mismos. */
const porFecha = (e) => fechaDelRegistro(e)?.id ?? "";
/** Las preguntas que lleva un archivo por sí solas, sin un indicador. El resumen las lleva solo si no hay indicadores. */
const suyas = (e, archivo) => (archivo === "seguimiento" || (completos(e).length && (archivo === "resumen" || partesFuera(e, archivo).includes("solas"))) ? [] : preguntasEnInforme(e).map((v) => v.id));
const textosUsados = (e, archivo) => { const t = textosDe(e); return USA[archivo].map((k) => (k === "comentario" ? incluidos(e).map((i) => comentarioDe(e, i.id)).join("|") : t[k])).concat(preguntasDelInforme(e, archivo).map((q) => JSON.stringify([q.texto, q.criterio, q.indicadores, q.respuesta]))).concat(archivo === "resumen" || ((CON_PARTES[archivo] ?? []).includes("referencias") && !partesFuera(e, archivo).includes("referencias")) ? referenciasDe(e).map((x) => JSON.stringify(x)) : []).concat(archivo === "seguimiento" ? [] : recomendacionesDe(e).map((x) => JSON.stringify(x))).concat(archivo === "seguimiento" || !e.informe?.portada ? [] : [JSON.stringify(portadaDe(e))]).concat(imagenesDe(e, archivo).map(huellaDeImagen)).concat(archivo === "resumen" ? [] : suyas(e, archivo).map((id) => comentarioDePregunta(e, id)).filter(Boolean)); };
/** Las imágenes que lleva un archivo. */
const imagenesDe = (e, archivo) => (["word", "impreso", "presentacion"].includes(archivo) ? imagenesDelEquipo(e).filter((x) => archivo !== "presentacion" || x.lamina) : []);
const quitadas = (e, archivo) => partesFuera(e, archivo).join() + (e.informe?.numerar && ["word", "impreso"].includes(archivo) ? "|numerar" : "");
const fechasDe = (e) => periodosEnTexto(e, MEDICIONES);
const huella = (e) => { const a = e.informe?.aspecto; return [a?.color ?? "", a?.logo?.datos.length ?? 0, a?.logo?.datos.slice(-40) ?? ""].join("|") + (a?.letra ? `|${a.letra}` : "") + (a?.color2 || a?.color3 || a?.nombre ? `|${[a.color2, a.color3, a.nombre].join("|")}` : ""); };
const fijados = (e) => JSON.stringify(e.fijados ?? {});
const previstas = (e) => JSON.stringify((e.pedidos ?? []).map((p) => [p.nombre, p.responsable, p.medicion, p.limite, p.fuente]));
/** Qué cambió desde que se generó. Lista vacía si nada. */
export function cambiosDesdeInforme(e, archivo) {
  const x = e.informe?.[archivo];
  if (!x) return [];
  return [...cambiosDesdeEntrega({ ...e, entrega: x }), ...(JSON.stringify(x.textos) === JSON.stringify(textosUsados(e, archivo)) ? [] : ["los textos del equipo"]), ...((x.aspecto ?? "|0|") === huella(e) ? [] : ["la identidad de la institución"]), ...(archivo === "seguimiento" || (x.fechas ?? "") === fechasDe(e) ? [] : ["las fechas de las mediciones"]), ...((x.incluye ?? incluidos(e).map((i) => i.id).join()) === incluidos(e).map((i) => i.id).join() ? [] : ["los indicadores incluidos"]), ...((x.preguntas ?? "") === suyas(e, archivo).join() ? [] : ["las preguntas incluidas"]), ...((x.abiertas ?? "") === abiertasDe(e, archivo) ? [] : ["las respuestas abiertas"]), ...((x.quitadas ?? "") === quitadas(e, archivo) ? [] : ["las partes incluidas"]), ...((x.periodo ?? "") === (e.informe?.periodo ?? "") ? [] : ["el periodo de la evolución"]), ...(x.porFecha === undefined || x.porFecha === porFecha(e) ? [] : ["la fecha del registro"]), ...((x.muestra ?? JSON.stringify(muestraDe({}))) === JSON.stringify(muestraDe(e)) ? [] : ["la selección de los casos"]), ...(!["word", "impreso"].includes(archivo) || (x.previstas ?? "[]") === previstas(e) ? [] : ["las fuentes previstas"]), ...(!["word", "impreso"].includes(archivo) || (x.fijados ?? "{}") === fijados(e) ? [] : ["los datos fijados"])];
}
