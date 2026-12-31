// Contenido del informe de resultados y de la presentación. Funciones puras: los archivos y la vista previa leen este mismo objeto.
//
// avance hacia la meta = (última - primera) / (meta - primera). Con mediciones no comparables no hay cambio ni avance.
import { redondear } from "../util.js";
import { estadoRegistro } from "./ordenar.js";
import { MEDICIONES, cambiosDesdeFijada, conIndicador, cuenta, enFormulario, enLista, identificacion, nombreMedicion, nombreVariable, preguntasDelIndicador, reglaDe, usoDe } from "./estandar.js";
import { cambiosDesdeEntrega, registrarEntrega } from "./entregas.js";
import { valorDe } from "./evaluar.js";
import { avance, calcular, comparar, contraFijada, crucesDe, cruzar, deMedicion, efectos, equivalencia, medicionesConDatos } from "./indicador.js";
import { estadoPedidos } from "./pedidos.js";
import { buscador, retirador } from "./personales.js";

/** Partes que escribe el equipo. */
export const TEXTOS = [
  { id: "resumen", nombre: "Resumen ejecutivo" }, { id: "objetivos", nombre: "Objetivos y alcance" }, { id: "campo", nombre: "Muestra y trabajo de campo" },
  { id: "comentario", nombre: "Comentario del resultado" }, { id: "limitaciones", nombre: "Limitaciones del trabajo de campo" },
  { id: "conclusiones", nombre: "Conclusiones" }, { id: "recomendaciones", nombre: "Recomendaciones" },
];
/** Partes del equipo que usa cada archivo. */
export const USA = { word: TEXTOS.map((t) => t.id), resumen: ["resumen", "conclusiones", "recomendaciones"], presentacion: ["conclusiones", "recomendaciones"], seguimiento: ["comentario"] };
export const textosDe = (e) => Object.fromEntries(TEXTOS.map((t) => [t.id, String(e.informe?.textos?.[t.id] ?? "").trim()]));
export const faltanTextos = (e, archivo) => { const t = textosDe(e); return TEXTOS.filter((x) => USA[archivo].includes(x.id) && !t[x.id]); };

const pc = (x) => (x === null ? "sin dato" : `${redondear(x, 1).toFixed(1)}\u00a0%`);
const POCOS = 5; // base mínima de una categoría sin advertencia
const pts = (x) => redondear(x, 1).toFixed(1);
const n1 = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Primera pregunta con opciones del indicador. Falta mostrar las demás cuando tiene varias condiciones. */
const principal = (e) => preguntasDelIndicador(e).find((v) => v.opciones) ?? { id: "", pregunta: "", opciones: [] };
/** Porcentaje que da cada respuesta, entre los registros con dato. */
export function distribucion(e, orden, m) {
  const p = principal(e), filas = deMedicion(orden, m).filter((r) => !r.apartado).map((r) => valorDe(e, r, p.id)).filter((d) => d.estado === "dato"), cuentan = e.indicador.cond.find((c) => c.v === p.id)?.vals ?? [];
  return p.opciones.map((o) => { const n = filas.filter((d) => d.x === o.valor).length; return { valor: o.valor, rotulo: o.rotulo, suma: cuentan.includes(o.valor), n, pct: filas.length ? (n / filas.length) * 100 : null }; });
}

/** Avance hacia la meta, en porcentaje. null si falta un dato o la meta ya estaba cumplida en la primera medición. */
export const avanceMeta = (primera, ultima, meta) => (primera === null || ultima === null || meta === null || meta === undefined || meta <= primera ? null : ((ultima - primera) / (meta - primera)) * 100);

/** Registros que aporta cada fuente: suman a la cifra, quedan por revisar o están repetidos. Las tres partes dan el total. */
export const aporteDe = (orden, f) => { const l = orden.registros.filter((r) => r.fuente.id === f.id), c = (x) => l.filter((r) => estadoRegistro(r) === x).length; return { registros: l.length, conDato: c("estandar"), porRevisar: c("revisar"), repetidos: c("apartado") }; };

/** @param hoy fecha AAAA-MM-DD, para saber qué fuente prevista ya venció @returns el informe, o null si ninguna medición tiene un registro con dato */
export function informe(x, orden, hoy = "") {
  const e = x.indicador ? x : conIndicador(x);
  const ms = medicionesConDatos(e).map((m) => ({ id: m.id, nombre: m.nombre, ...calcular(e, orden, m.id) })).filter((m) => m.conDato);
  if (!ms.length) return null;
  const { uno, varios, nombre } = e.indicador, meta = e.indicador.meta ?? null, a = ms[0], b = ms.at(-1), dos = ms.length > 1;
  const comparacion = dos ? equivalencia(e, a.id, b.id) : null, comparable = dos && comparacion.nivel !== "no";
  const cambio = comparable ? b.cifra - a.cifra : null, logro = comparable ? avanceMeta(a.cifra, b.cifra, meta) : null;
  const vacia = { si: 0, conDato: 0, cifra: null };
  const cruces = crucesDe(e).map((c) => {
    const de = ms.map((m) => cruzar(e, orden, m.id, c.id)), tablas = dos ? [de[0], de.at(-1)] : [de[0]], nombres = [...new Set(de.flat().map((x) => x.nombre))];
    const filas = nombres.filter((x) => x !== null).map((x) => ({ nombre: x, valores: tablas.map((t) => t.find((f) => f.nombre === x) ?? vacia), todos: de.map((t) => t.find((f) => f.nombre === x) ?? vacia) })).filter((f) => f.valores.some((v) => v.cifra !== null));
    return { ...c, filas, sinCategoria: tablas.map((t) => t.find((f) => f.nombre === null)?.conDato ?? 0) };
  }).filter((c) => c.filas.length);

  const frase = (m) => `En ${m.id === "cierre" ? "el cierre" : m.id === "base" ? "la línea base" : "el seguimiento"}, la cifra es ${pc(m.cifra)}: ${m.si} de ${n1(m.conDato, uno, varios)} con dato.`;
  const oraciones = [...(dos ? [frase(a), frase(b)] : [frase(a)]),
    ...(cambio === null ? [] : [Math.abs(cambio) < 0.05 ? "La cifra no cambió entre ambas." : `Son ${pts(Math.abs(cambio))} puntos porcentuales ${cambio > 0 ? "más" : "menos"}.`]),
    ...(dos && !comparable ? ["Las dos mediciones no son comparables, así que no se calcula el cambio."] : []),
    ...(meta === null ? [] : [`La meta es ${meta}\u00a0%.`])];

  // Alcanzar la meta depende de los datos por revisar cuando el rango la contiene
  const lado = meta === null || !b.pendientes || (b.minimo >= meta) === (b.maximo >= meta) ? null : b.cifra >= meta ? "por debajo de" : "en";
  const estadoMeta = meta === null ? "" : b.cifra >= meta ? (lado ? "Alcanzada, por confirmar" : "Alcanzada") : logro === null ? "" : logro <= 0 ? "Sin avance" : `${redondear(logro, 0)}\u00a0% de avance`;

  const quitar = retirador(e, orden, new Map()); // los nombres de fuentes pueden traer un dato personal
  const p = principal(e), id = identificacion(e), f = e.fijada, cambios = cambiosDesdeFijada(e);
  const deterioro = ms.filter((m) => m.pendientes).map((m) => `${m.nombre}: ${n1(m.pendientes, `${uno} por revisar`, `${varios} por revisar`)}. Con ${m.pendientes === 1 ? "ese dato" : "esos datos"}, la cifra quedaría entre ${pc(m.minimo)} y ${pc(m.maximo)}.`);
  // La diferencia entre los cambios de dos grupos describe los datos. No estima un efecto causal
  const c2 = comparable ? comparar(e, orden, a.id, b.id) : null, grupos = c2 && c2.grupos.length > 1 && c2.grupos.some((g) => g.cambio) ? { filas: c2.grupos, entre: c2.entre } : null;
  // Decisiones de Revisión que cambiarían la cifra si hubieran sido otras, primero las que más la mueven
  const decisiones = ms.flatMap((m) => efectos(e, orden, m.id).map((x) => ({ medicion: m.nombre, nombre: x.tipo === "repetido" ? "Registro repetido" : quitar(x.nombre), fuente: quitar(x.fuente), elegido: quitar(x.elegido), registros: x.registros, cifra: m.cifra, minimo: x.minimo, maximo: x.maximo, mueve: x.mueve }))).sort((x, y) => y.mueve - x.mueve);
  const pedidos = estadoPedidos(e, orden, hoy), porRecibir = pedidos.filter((q) => q.estado !== "recibida").map((q) => ({ nombre: quitar(q.nombre), responsable: q.responsable, medicion: nombreMedicion(q.medicion), limite: q.limite, vencida: q.estado === "vencida", afecta: ms.some((m) => m.id === q.medicion) }));
  const limitaciones = [...deterioro, ...(lado ? [`${b.nombre}: con los datos por revisar, la cifra podría quedar ${lado} la meta${lado === "en" ? " o por encima" : ""}.`] : []), ...(comparacion?.razones ?? []).map((r) => quitar(`${r.texto}.`)),
    ...(!f ? ["La definición del indicador no se fijó antes de cargar los datos."] : f.conDatos ? ["La definición del indicador se fijó con datos ya cargados."] : []),
    ...(cambios.length ? [`Después de fijar la definición cambió: ${enLista(cambios)}.${ms.map((m) => { const c = contraFijada(e, m.id); return c && c.cifra !== null ? ` ${m.nombre}, con la definición fijada: ${pc(c.cifra)}.` : ""; }).join("")}`] : []),
    ...(e.padron.length ? ms.map((m) => [m, avance(e, orden, m.id)]).filter(([, v]) => v.faltan.length).map(([m, v]) => `${m.nombre}: se recibieron ${v.recibidos} de ${n1(v.previstos, `${uno} previsto`, `${varios} del padrón`)}.`) : []),
    ...porRecibir.filter((q) => q.afecta).map((q) => `${q.medicion}: falta recibir la fuente "${q.nombre}". Sus registros no están en la cifra.`),
    ...cruces.flatMap((c) => (dos ? [a, b] : [a]).map((m, i) => [m, c.sinCategoria[i]]).filter(([, n]) => n).map(([m, n]) => `${m.nombre}: ${n1(n, uno, varios)} sin dato de ${c.nombre.toLowerCase()}. ${n === 1 ? "Suma" : "Suman"} al total y no ${n === 1 ? "aparece" : "aparecen"} en ese cruce.`)),
    ...(cruces.some((c) => c.filas.some((x) => x.valores.some((v) => v.conDato && v.conDato < POCOS))) ? [`Hay categorías con menos de ${POCOS} ${varios} con dato. En ellas, un solo caso cambia mucho la cifra.`] : []),
    "Los rangos cubren los datos por revisar, no el error de muestreo. El informe no estima el efecto causal."];

  return {
    estudio: e.nombre, autor: e.revisor || "", tipo: dos ? `Informe de ${a.nombre.toLowerCase()} y ${b.nombre.toLowerCase()}` : `Informe de ${a.nombre.toLowerCase()}`, ejemplo: Boolean(e.ejemplo),
    indicador: nombre, uno, varios, pregunta: p.pregunta, cuenta: `${cuenta(e)}.`, meta, mediciones: ms, primera: a, ultima: b, dos, cambio, avance: logro, estadoMeta, comparacion,
    grupos, decisiones: { conEfecto: decisiones.filter((d) => d.mueve >= 0.05), total: decisiones.length },
    distribucion: ms.map((m) => ({ nombre: m.nombre, partes: distribucion(e, orden, m.id) })), cruces, oraciones, limitaciones, textos: textosDe(e), aspecto: e.informe?.aspecto ?? {},
    definicion: [["Indicador", nombre], ["Cuenta", `${cuenta(e)}.`], ["Pregunta", p.pregunta], ["Meta", meta === null ? "Sin meta" : `${meta}\u00a0%`], ["Definición", f ? `Fijada ${f.conDatos ? "con datos ya cargados" : "antes de cargar datos"}` : "No se fijó"]],
    fijadaEl: f?.fecha ?? "",
    fuentes: MEDICIONES.flatMap((q) => e.fuentes.filter((x) => x.medicion === q.id)).map((x) => ({ nombre: quitar(x.nombre), medicion: nombreMedicion(x.medicion), responsable: pedidos.find((q) => q.fuente === x.id)?.responsable ?? "", ...aporteDe(orden, x), cargada: x.cargada })), porRecibir,
    variables: enFormulario(e).map((v) => ({ nombre: v === id ? "Código" : nombreVariable(v), pregunta: v.pregunta, valores: v.opciones ? v.opciones.map((o) => o.rotulo).join(", ") : reglaDe(v), uso: usoDe(e, v) })),
  };
}

/** Posibles datos personales en los textos del equipo: { id del texto: [lo encontrado] }. Se avisan y no se cambian. */
export function personalesEnTextos(e, orden) {
  const buscar = buscador(e, orden), t = textosDe(e);
  return Object.fromEntries(TEXTOS.map((x) => [x.id, [...new Set(buscar(t[x.id]).map((h) => h.texto))]]).filter(([, l]) => l.length));
}

/** Constancia de un archivo generado: con qué estudio y con qué textos se hizo. */
export const registrarInforme = (e, archivo, fecha) => ({ ...e.informe, [archivo]: { ...registrarEntrega(e, fecha), textos: textosUsados(e, archivo), aspecto: huella(e), previstas: previstas(e) } });
const textosUsados = (e, archivo) => { const t = textosDe(e); return USA[archivo].map((k) => t[k]); };
const huella = (e) => { const a = e.informe?.aspecto; return [a?.color ?? "", a?.logo?.datos.length ?? 0, a?.logo?.datos.slice(-40) ?? ""].join("|"); };
const previstas = (e) => JSON.stringify((e.pedidos ?? []).map((p) => [p.nombre, p.responsable, p.medicion, p.limite, p.fuente]));
/** Qué cambió desde que se generó. Lista vacía si nada. */
export function cambiosDesdeInforme(e, archivo) {
  const x = e.informe?.[archivo];
  if (!x) return [];
  return [...cambiosDesdeEntrega({ ...e, entrega: x }), ...(JSON.stringify(x.textos) === JSON.stringify(textosUsados(e, archivo)) ? [] : ["los textos del equipo"]), ...((x.aspecto ?? "|0|") === huella(e) ? [] : ["el color o el logo"]), ...(archivo !== "word" || (x.previstas ?? "[]") === previstas(e) ? [] : ["las fuentes previstas"])];
}
