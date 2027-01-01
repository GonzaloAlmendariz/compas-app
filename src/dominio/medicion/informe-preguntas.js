// Resultados por pregunta de los informes: lo mismo que muestra la app en Resultados, listo para un gráfico, una tabla y una oración. Funciones puras.
//
// 1. Sin ningún indicador van todas las preguntas que se pueden contar. Con indicadores, solo las que ninguno usa.
// 2. El porcentaje es sobre quienes tienen dato en la pregunta. Con pesos de muestreo los usa, y la base se cuenta sin ellos.
// 3. Entre dos mediciones se muestran las dos cifras y no se calcula el cambio: la app no comprobó que la pregunta se pueda comparar.
import { corto, decimal } from "../../textos/formatos.js";
import { redondear } from "../util.js";
import { completos } from "./evaluar.js";
import { categoriasDe, crucesDe } from "./indicador.js";
import { conOpciones, enLista, enOracion, esFecha, fechaDelRegistro, nombreVariable } from "./estandar.js";
import { POCOS } from "./informe-panorama.js";
import { ponderada } from "./pesos.js";
import { porPregunta, preguntasSolas, tramoEnTexto } from "./por-pregunta.js";

export const MUCHAS = 12; // opciones que caben en un gráfico sin ordenarlas
const TONOS = { 2: ["BFC3D2", "5B61E7"], 3: ["BFC3D2", "ADB9FE", "353991"], 4: ["7D8296", "BFC3D2", "5B61E7", "353991"], 5: ["7D8296", "BFC3D2", "ADB9FE", "5B61E7", "353991"] };
const EN_BARRA = 5, FILAS_BARRA = 10; // respuestas y categorías que se leen en una barra de 100 %
const pct = (x) => (x === null ? "Sin dato" : `${decimal(x)}\u00a0%`), igual = (a, b) => redondear(a, 1) === redondear(b, 1), contados = (n, e) => `${n} ${n === 1 ? e.uno : e.varios}`;

/** Preguntas que pueden ir en el informe. La fecha del registro ya da el alcance de los datos y no se repite. */
export const posiblesEnInforme = (e) => { const f = e.continuo && fechaDelRegistro(e); return preguntasSolas(e).filter((v) => v !== f && (conOpciones(v) || ["entero", "calculada"].includes(v.clase))); };
/** Las que el equipo dejó en el informe. Se guardan las que quitó, así una pregunta nueva entra sola. */
export const preguntasEnInforme = (e) => { const fuera = new Set(e.informe?.sinPreguntas ?? []); return posiblesEnInforme(e).filter((v) => !fuera.has(v.id)); };
export const claveDePregunta = (id) => `pregunta:${id}`;
export const comentarioDePregunta = (e, id) => String(e.informe?.comentarios?.[claveDePregunta(id)] ?? "").trim();

/** Las respuestas más frecuentes de una medición. [] si nadie respondió. */
const primeras = (filas) => { const alto = Math.max(...filas.map((f) => f.valores[0] ?? 0)); return alto > 0 ? filas.filter((f) => f.valores[0] !== null && igual(f.valores[0], alto)) : []; };

/** Cifra principal, su detalle y la oración de una pregunta en una medición. donde: "En la línea base, " o vacío */
function lectura(e, q, donde, pesada) {
  const inicio = (t) => (donde ? donde + t : t[0].toUpperCase() + t.slice(1)), base = `${contados(q.base[0], e)} con dato`, unidad = q.unidad ? ` ${q.unidad}` : "";
  if (q.v.fecha || (q.clase === "numero" && q.filas.length === 2)) { const [a, z] = q.filas.map((f) => f.valores[0]); return { cifra: null, lineas: [`Del ${a}`, `al ${z}`], oraciones: [inicio(`las fechas van del ${a} al ${z}.`)] }; }
  if (q.clase === "numero") {
    const [prom, med, min, max] = q.filas.map((f) => f.valores[0]); if (prom === null) return { cifra: null, lineas: ["Sin dato"], oraciones: [] };
    return { cifra: { valor: decimal(prom), de: "", rotulo: q.unidad ? `${q.unidad}, en promedio` : "En promedio" }, promedio: prom, lineas: [`${decimal(prom)}${unidad} en promedio`, `Mediana: ${corto(med, 1)}`], oraciones: [inicio(`el promedio es ${decimal(prom)}${unidad} y la mediana, ${corto(med, 1)}, entre ${base}.`), `Los valores van de ${corto(min)} a ${corto(max)}.`] };
  }
  const altas = primeras(q.filas), p = q.puntos?.valores[0] ?? null, una = altas.length === 1 ? altas[0] : null, nombres = altas.map((f) => `"${f.nombre}"`);
  const deUna = una ? inicio(`la respuesta más frecuente es ${nombres[0]}, con ${pct(una.valores[0])}: ${pesada ? `la base es de ${base}` : `${una.casos[0]} de ${base}`}.`) : altas.length && altas.length <= 3 ? inicio(`las respuestas más frecuentes son ${enLista(nombres)}, con ${pct(altas[0].valores[0])} cada una, entre ${base}.`) : "";
  const linea = una ? `${una.nombre}, ${pct(una.valores[0])}` : altas.length ? `${altas.length} respuestas con ${pct(altas[0].valores[0])}` : "Sin dato";
  if (p !== null) return { cifra: { valor: decimal(p), de: q.puntos.maximo, rotulo: "puntos, en promedio" }, promedio: p, lineas: [`${decimal(p)} de ${q.puntos.maximo} puntos en promedio`, linea], oraciones: [inicio(`el promedio es ${decimal(p)} de ${q.puntos.maximo} puntos.`), deUna].filter(Boolean) };
  return { cifra: una ? { valor: decimal(una.valores[0]), de: "%", rotulo: una.nombre } : null, lineas: [linea], oraciones: [deUna].filter(Boolean) };
}

/** Las respuestas separadas por un cruce, en la última medición. dist: para una barra de 100 % por categoría. filas: una tabla, con la cabecera primero. */
function separadas(e, q, r, cruce, medicion, van) {
  const cols = r.columnas.map((c, k) => ({ nombre: c.nombre, k, base: q.base[k] })).filter((c) => c.base > 0); if (cols.length < 3 || q.v.fecha) return null; // el total y dos categorías, como mínimo
  const numero = q.clase === "numero", celda = (x) => (x === null ? "Sin dato" : typeof x === "string" ? x : numero ? decimal(x) : pct(x)), filas = q.filas.filter((f) => !van || van.has(f.nombre));
  const rango = q.puntos && new Map([...q.v.opciones.filter((o) => !o.sinDato)].sort((a, b) => a.puntos - b.puntos).map((o, i) => [o.rotulo, i])), tonos = TONOS[filas.length], orden = (f, i) => (rango ? rango.get(f.nombre) ?? i : filas.length - 1 - i);
  const barra = q.clase === "una" && tonos && filas.length <= EN_BARRA && cols.length <= FILAS_BARRA, pocos = cols.filter((c) => c.base < POCOS).map((c) => `"${c.nombre}"`);
  return { cruce: cruce.nombre, medicion, bases: cols.map((c) => [c.nombre, c.base]), promedios: q.puntos ? cols.map((c) => [c.nombre, decimal(q.puntos.valores[c.k])]) : [],
    dist: barra ? cols.map((c) => ({ nombre: c.nombre, partes: filas.map((f, i) => ({ rotulo: f.nombre, pct: f.valores[c.k], tono: tonos[orden(f, i)] })) })) : null,
    filas: [[numero ? "Valor" : "Respuesta", ...cols.map((c) => c.nombre)], ...filas.map((f) => [f.nombre, ...cols.map((c) => celda(f.valores[c.k]))]), ...(q.puntos ? [["Promedio de puntos", ...cols.map((c) => decimal(q.puntos.valores[c.k]))]] : []), ["Con dato", ...cols.map((c) => String(c.base))]],
    nota: pocos.length ? `Con menos de ${POCOS} ${e.varios} con dato: ${enLista(pocos)}. Ahí un solo caso cambia mucho la cifra.` : "" };
}

/**
 * @param ms mediciones con datos: [{ id, nombre }] @param fuera Set de partes que el equipo quitó @param solo el estudio solo tiene registro continuo
 * @returns [{ id, nombre, pregunta, clase, varias, escala, unidad, mediciones: [{ id, nombre, base, cifra, lineas }], series: [nombre], respuestas: [{ rotulo, valores: [{ n, pct }] }], oraciones, notas, evolucion, grupos }]
 *   series y respuestas: lo que dibuja el gráfico, la primera y la última medición. Un número y una fecha, solo la última, porque sus tramos cambian.
 *   evolucion: la cifra de cada periodo en un registro continuo, igual que en el tablero. null si no la lleva.
 */
export function resultadosPorPregunta(e, orden, ms, fuera, solo, paso = "") {
  if (completos(e).length && fuera.has("solas")) return [];
  const lista = preguntasEnInforme(e); if (!lista.length) return [];
  const porMedicion = ms.map((m) => [m, porPregunta(e, orden, m.id, { paso: solo && !fuera.has("periodos") ? paso : null })]).filter(([, r]) => r), cruces = fuera.has("cruces") ? [] : crucesDe(e).filter((c) => categoriasDe(e, c.id).length > 1), separadasPor = new Map();
  const deCruce = (m, c) => { const k = `${m.id} ${c.id}`; if (!separadasPor.has(k)) separadasPor.set(k, porPregunta(e, orden, m.id, { por: c.id })); return separadasPor.get(k); };
  return lista.flatMap((v) => {
    const con = porMedicion.map(([m, r]) => ({ m, r, q: r.preguntas.find((x) => x.v.id === v.id) })).filter((x) => x.q); if (!con.length) return [];
    const u = con.at(-1), q = u.q, dos = con.length > 1, numero = q.clase === "numero", lecturas = con.map(({ m, q: x }) => lectura(e, x, solo || !dos ? "" : `En ${enOracion(m.id)}, `, ponderada(e, m.id)));
    const pares = numero || !dos ? [u] : [con[0], u], todas = numero ? q.tramos.map((t) => ({ rotulo: tramoEnTexto(t.rotulo), valores: [{ n: t.n, pct: t.pct }] })) : q.filas.map((f, i) => ({ rotulo: f.nombre, valores: pares.map(({ q: x }) => ({ n: x.filas[i].casos[0], pct: x.filas[i].valores[0] })) }));
    const larga = !numero && todas.length > MUCHAS, usadas = larga ? todas.filter((f) => f.valores.some((x) => x.n)) : todas, respuestas = larga ? usadas.toSorted((a, b) => (b.valores.at(-1).pct ?? 0) - (a.valores.at(-1).pct ?? 0)) : usadas, vacias = todas.length - respuestas.length;
    const donde = (m) => (dos ? `${m.nombre}: ` : "");
    return [{ id: v.id, nombre: nombreVariable(v), pregunta: !q.pregunta || q.pregunta === "Se calcula" ? q.nombre : q.pregunta, clase: esFecha(v) ? "fecha" : q.clase, varias: q.clase === "varias", escala: Boolean(q.puntos), unidad: q.unidad,
      mediciones: con.map(({ m, q: x }, i) => ({ id: m.id, nombre: m.nombre, base: x.base[0], cifra: lecturas[i].cifra, promedio: lecturas[i].promedio ?? null, lineas: lecturas[i].lineas })), series: pares.map((x) => x.m.nombre), respuestas,
      oraciones: lecturas.flatMap((x) => x.oraciones), notas: [...(q.clase === "varias" ? ["Cada registro puede dar varias respuestas, por eso pueden sumar más de 100\u00a0%."] : []), ...(larga ? [`Las respuestas van de la más a la menos frecuente.${vacias ? ` No ${vacias === 1 ? "aparece 1 opción" : `aparecen ${vacias} opciones`} sin respuestas.` : ""}`] : []), ...(numero && dos && respuestas.length ? ["El gráfico corresponde a la última medición."] : []), ...(con.length > 2 && !numero ? ["El gráfico lleva la primera medición y la última."] : []),
        ...con.flatMap(({ m, q: x }) => [...(x.sinDato ? [`${donde(m)}${contados(x.sinDato, e)} sin dato o por revisar.`] : []), ...(x.noCorresponde ? [`${donde(m)}${dos ? "l" : "L"}a pregunta no correspondía a ${contados(x.noCorresponde, e)}.`] : [])])],
      evolucion: q.evolucion ?? null,
      grupos: cruces.filter((c) => c.id !== v.id).flatMap((c) => { const r = deCruce(u.m, c), x = r?.preguntas.find((y) => y.v.id === v.id), g = x && separadas(e, x, r, c, dos ? u.m.nombre : "", larga && new Set(respuestas.map((y) => y.rotulo))); return g ? [g] : []; }) }];
  });
}

/** Cifras de una pregunta que se pueden poner en un texto: su base, su promedio y el porcentaje de cada respuesta, en la última medición. */
export const citasDePreguntas = (l) => l.flatMap((q) => { const u = q.mediciones.at(-1), cita = (id, valor) => ({ grupo: q.nombre, corto: id[0].toUpperCase() + id.slice(1), nombre: `${q.nombre}: ${id}`, valor });
  return [...(u.promedio === null ? [] : [cita("promedio", decimal(u.promedio))]), ...(["una", "varias"].includes(q.clase) ? q.respuestas.map((f) => cita(f.rotulo, pct(f.valores.at(-1).pct))) : []), cita("base", String(u.base))]; });
