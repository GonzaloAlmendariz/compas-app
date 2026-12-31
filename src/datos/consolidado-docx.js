// Informe consolidado de una evaluación con ficha, en Word. Las evaluaciones van por código, sin nombres.
import { redondear } from "../dominio/util.js";
import { fecha } from "../textos/formatos.js";
import { ANCHO, INDICE, documento, h1, h2, lienzo, logo, nuevaPagina, p, r, salto, tabla, bloqueDeCifras, textoDelEquipo } from "./docx.js";
import { COLOR as C, bases, demas, graficoBarras, graficoRespuestas } from "./ooxml.js";
import { enFrase } from "../dominio/ficha.js";

export const TONO = { critico: "7D8296", incompleto: C.no }; // el gris oscuro distingue el criterio crítico
const POR_GRAFICO = 12, d1 = (x) => redondear(x, 1).toFixed(1), negrita = (t) => p(r(String(t), { b: 1, s: 9.5 }), { despues: 0 });
const nota = (t) => p(r(t, { c: C.tinta3, s: 8.5 }));

const pct = (x) => `${d1(x)}\u00a0%`, tonos = (l) => l.map((x) => ({ ...x, partes: x.partes.map((y) => ({ ...y, tono: TONO[y.id] })) }));
export const porTipo = (m) => `Resultados por ${enFrase(m.nombres.tipo)}`, porRegion = (m) => `Resultados por ${enFrase(m.nombres.region)}`;
/** "Tipo de producción" ocupa mucho en la cabecera de una columna. */
export const columnaTipo = (m) => (/^tipo /i.test(m.nombres.tipo) ? "Tipo" : m.nombres.tipo);
/** Cifras de la primera página: [rótulo, valor, nota]. */
export function cifrasDelConsolidado(m) {
  const g = m.general, [alto] = g.partes, de = (x) => `${x.n} de ${g.total}`, critico = g.partes.find((x) => x.id === "critico"), incompleto = g.partes.find((x) => x.id === "incompleto");
  return [[alto.rotulo, pct(alto.pct), de(alto)], ["Mediana del puntaje", g.mediana === null ? "Sin puntaje" : d1(g.mediana), `${g.conPuntaje} con puntaje`], ["Crítico incumplido", pct(critico.pct), de(critico)], ["Incompletas", pct(incompleto.pct), de(incompleto)]];
}
/** Tablas del informe. La primera fila es la cabecera. */
export function tablasDelConsolidado(m) {
  const g = m.general, fila = (f, nombre = f.nombre) => [nombre, ...f.partes.map((x) => x.n), f.total, f.mediana === null ? "" : d1(f.mediana)];
  return {
    cruce: (columna, filas) => [[columna, ...g.partes.map((x) => x.rotulo), "Total", "Mediana"], ...filas.map((f) => fila(f)), fila(g, "Total")],
    criticos: m.criticos.length ? [["Criterio", "Incumplen", "Respondieron"], ...m.criticos.map((x) => [x.texto, `${x.n} (${pct((100 * x.n) / x.base)})`, x.base])] : null,
    ficha: [["Parte y sección", "Peso", "Criterios", m.nombres.tipo], ...m.ficha.partes.flatMap((x) => [[x.nombre, `${x.peso}\u00a0%`, "", ""], ...x.secciones.map((s) => [s.nombre, `${s.peso}\u00a0%`, s.criterios, s.tipos])])], niveles: [["Nivel", "Puntaje"], ...m.ficha.niveles],
    casos: [["Código", m.nombres.region, columnaTipo(m), "Fecha", "Puntaje", "Resultado"], ...m.casos.map((x) => [x.codigo, x.region, x.tipo, fecha(x.fecha) || "Sin fecha", x.puntaje !== null ? d1(x.puntaje) : x.minimo === null ? "Sin puntaje" : `${d1(x.minimo)} a ${d1(x.maximo)}`, x.resultado])],
  };
}
/** Textos y tabla del plan de mejora de un conjunto, sin nombres. null si no hay mejoras. */
export function piezasDelPlan(m) {
  const n = (x, uno, varios) => `${x} ${x === 1 ? uno : varios}`, estados = (q) => q.estados.map((x) => `${x.nombre.toLowerCase()}, ${x.n}`).join("; ");
  if (!m.planes && !m.previas) return null;
  return { textos: [...(m.planes ? [`${n(m.planes.total, "mejora acordada", "mejoras acordadas")} en ${n(m.planes.personas, "caso", "casos")}: ${estados(m.planes)}.`] : []),
    ...(m.previas ? [`De ${n(m.previas.total, "mejora acordada", "mejoras acordadas")} en ${m.cambio.nombres[0]} con quienes se evaluaron de nuevo: ${estados(m.previas)}. El estado sale de la respuesta a cada criterio en ${m.cambio.nombres[1]}.`] : [])],
    tabla: m.planes ? [["Criterio", "Mejoras"], ...m.planes.criterios.map((x) => [x.texto, x.n])] : null };
}
const signo = (x) => `${x > 0.049 ? "+" : x < -0.049 ? "\u2212" : ""}${d1(Math.abs(x))}`, MOSTRAR = 5;
/** Tablas, barras y textos del cambio entre dos periodos. c: m.cambio */
export function piezasDelCambio(c) {
  const [a, b] = c.nombres, parte = (k) => ({ nombre: c.nombres[k], partes: c.resultados.map((x) => ({ id: x.id, rotulo: x.nombre, suma: !["critico", "incompleto"].includes(x.id), n: k ? x.despues : x.antes, pct: (100 * (k ? x.despues : x.antes)) / c.n })) });
  const suben = c.criterios.filter((x) => x.cambio > 0).slice(0, MOSTRAR), bajan = c.criterios.filter((x) => x.cambio < 0).slice(-MOSTRAR), p = c.puntaje, ev = (n) => `${n} ${n === 1 ? "evaluación" : "evaluaciones"}`;
  return {
    titulo: `Cambio desde ${a}`, partes: [parte(0), parte(1)],
    base: `${ev(c.n)} de ${b} ${c.n === 1 ? "tiene" : "tienen"} otra de ${a} con el mismo código y tipo. ${c.soloDespues} no la ${c.soloDespues === 1 ? "tiene" : "tienen"}. De ${a}, ${c.soloAntes} no se ${c.soloAntes === 1 ? "repitió" : "repitieron"} en ${b}.`,
    puntaje: p.base ? `De ${ev(p.base)} con puntaje completo en ambos periodos, ${p.suben} ${p.suben === 1 ? "sube" : "suben"}, ${p.bajan} ${p.bajan === 1 ? "baja" : "bajan"} y ${p.base - p.suben - p.bajan} no ${p.base - p.suben - p.bajan === 1 ? "cambia" : "cambian"}. La mediana del cambio es ${signo(p.mediana)} puntos.` : "Ninguna tiene puntaje completo en ambos periodos.",
    pasos: [[`Resultado en ${a}`, ...c.resultados.map((x) => x.nombre), "Total"], ...c.pasos.map((f) => [f.nombre, ...f.a, f.a.reduce((s, x) => s + x, 0)])], notaPasos: `Filas: resultado en ${a}. Columnas: resultado en ${b}.`,
    criterios: suben.length + bajan.length ? [["Criterio", a, b, "Cambio", "Base"], ...[...suben, ...bajan].map((x) => [x.texto, d1(x.antes), d1(x.despues), signo(x.cambio), x.base])] : null, notaCriterios: "Promedio de 0 a 100 puntos entre quienes respondieron en ambos periodos. Hasta cinco que suben y cinco que bajan.",
  };
}
/** Barras de un cruce, partidas si tiene muchas categorías. cm y px: alto en el documento y en la vista previa. */
export function barrasDelConsolidado(filas, columna) {
  const l = tonos(filas); return Array.from({ length: Math.ceil(l.length / POR_GRAFICO) }, (_, i) => l.slice(i * POR_GRAFICO, (i + 1) * POR_GRAFICO)).map((x) => ({ g: graficoRespuestas(x, 9, columna), cm: 1.5 + x.length * 0.75, px: 75 + x.length * 28, texto: x.map((f) => `${f.nombre}: ${f.partes.map((y) => `${y.rotulo}, ${d1(y.pct)} %`).join("; ")}`).join(". ") }));
}
export const barrasDeCriterios = (m) => ({ g: graficoBarras(m.bajos.map((x) => [x.criterio.texto, x.promedio]), "Criterio", ["Promedio"]), cm: 1 + m.bajos.length * (0.85 + demas(m.bajos.map((x) => x.criterio.texto))), px: Math.round(38 + m.bajos.length * (32 + 38 * demas(m.bajos.map((x) => x.criterio.texto)))), texto: m.bajos.map((x) => `${x.criterio.texto}: ${d1(x.promedio)}`).join("; ") });
/** Puntaje por sección, partido si la ficha tiene muchas. */
export const barrasDeSecciones = (m) => Array.from({ length: Math.ceil(m.secciones.length / POR_GRAFICO) }, (_, i) => m.secciones.slice(i * POR_GRAFICO, (i + 1) * POR_GRAFICO)).map((l) => ({ g: graficoBarras(l.map((x) => [x.nombre, x.promedio]), "Sección", ["Promedio"]), cm: 1 + l.length * (0.85 + demas(l.map((x) => x.nombre))), px: Math.round(38 + l.length * (32 + 38 * demas(l.map((x) => x.nombre)))), texto: l.map((x) => `${x.nombre}: ${d1(x.promedio)}`).join("; ") }));
export const NOTAS = {
  secciones: (m) => `Promedio de 0 a 100 puntos entre las evaluaciones con la sección completa. ${bases(m.secciones.map((x) => [x.nombre, x.base]))}.`,
  cruce: (filas) => `Porcentaje de evaluaciones. ${bases(filas.map((f) => [f.nombre, f.total]))}.`,
  bajos: (m) => `Promedio de 0 a 100 puntos entre quienes respondieron. Base, en el mismo orden: ${m.bajos.map((x) => x.base).join(", ")}.`,
  pesos: "El peso de cada sección es dentro de su parte y de su tipo. Lo que no aplica sale del cálculo y su peso se reparte.",
  niveles: "Un criterio crítico incumplido define el resultado, sin importar el puntaje.", sinCriticos: "Ninguna evaluación incumple un criterio crítico.",
  fechas: (m) => (!m.desde ? "" : `Las evaluaciones se hicieron ${m.desde === m.hasta ? `el ${fecha(m.desde)}` : `entre el ${fecha(m.desde)} y el ${fecha(m.hasta)}`}.`),
};

/** @param m objeto de consolidado() @param hoy fecha AAAA-MM-DD @returns Uint8Array */
export function escribirConsolidado(m, hoy) {
  const { graficos, grafico } = lienzo(), T = tablasDelConsolidado(m), X = m.cambio && piezasDelCambio(m.cambio), kx = X && Math.floor(7000 / (X.pasos[0].length - 1)), k = Math.floor(5600 / m.general.partes.length), chica = (t) => p(r(t, { c: C.tinta2, s: 9.5 }), { antes: 120 }), dibujo = (x) => grafico(x.g, x.cm, x.texto);
  const plan = piezasDelPlan(m), cuadro = (columna, filas) => { const f = T.cruce(columna, filas), q = filas.some((x) => x.nombre.length > 30) ? Math.min(k, Math.floor(5250 / m.general.partes.length)) : k; return tabla([ANCHO - q * m.general.partes.length - 1650, ...m.general.partes.map(() => q), 700, 950], f.map((x, i) => (i === f.length - 1 ? x.map(negrita) : x)), { cabeza: 1 }); };
  const cruce = (titulo, columna, filas) => [titulo && h2(titulo), ...barrasDelConsolidado(filas, columna).map(dibujo), nota(NOTAS.cruce(filas)), cuadro(columna, filas)];
  const cuerpo = [
    logo(m, 7, 2.4, 0), p(r(m.tipo, { c: C.marca, b: 1, s: 12 }), { antes: m.aspecto.logo ? 2600 : 3600, despues: 120 }), p(r(m.estudio), { estilo: "Ttulo" }), p(r(`Ficha, versión ${m.version}${m.periodo ? `. Periodo: ${m.periodo}` : ""}${m.filtros ? `. ${m.filtros}` : ""}`, { c: C.tinta2, s: 14 }), { despues: 900 }), ...m.creditos.map((x) => p(r(x, { s: 11 }), { despues: 40 })), p(r(fecha(hoy), { c: C.tinta2, s: 11 })), ...(m.ejemplo ? [p(r("Datos inventados", { c: C.tinta2, s: 11 }))] : []), salto,
    INDICE, nuevaPagina("Resumen ejecutivo"), bloqueDeCifras(cifrasDelConsolidado(m)), p(m.oraciones.join(" "), { antes: 200 }), textoDelEquipo(m.textos.resumen, "resumen ejecutivo"),
    ...(m.tipos.length > 1 ? cruce(porTipo(m), columnaTipo(m), m.tipos) : []), nuevaPagina(porRegion(m)), ...cruce("", m.nombres.region, m.regiones),
    h1("Criterios críticos incumplidos"), T.criticos ? tabla([ANCHO - 3000, 1500, 1500], T.criticos, { cabeza: 1 }) : p(NOTAS.sinCriticos),
    ...(m.secciones.length > 1 ? [h1("Puntaje por sección"), ...barrasDeSecciones(m).map(dibujo), nota(NOTAS.secciones(m))] : []),
    ...(m.bajos.length ? [h1("Criterios con menor puntaje"), dibujo(barrasDeCriterios(m)), nota(NOTAS.bajos(m))] : []),
    ...(X ? [nuevaPagina(X.titulo), p(X.base), ...barrasDelConsolidado(X.partes, "Periodo").map(dibujo), nota(`Porcentaje de evaluaciones. Base en cada periodo: ${m.cambio.n}.`), p(X.puntaje), h2("Paso de un resultado a otro"), tabla([ANCHO - kx * (X.pasos[0].length - 1), ...X.pasos[0].slice(1).map(() => kx)], X.pasos, { cabeza: 1 }), chica(X.notaPasos), ...(X.criterios ? [h2("Criterios que más cambian"), tabla([ANCHO - 4000, 1000, 1000, 1000, 1000], X.criterios, { cabeza: 1 }), chica(X.notaCriterios)] : [])] : []),
    ...(plan ? [h1("Plan de mejora"), ...plan.textos.map((x) => p(x)), ...(plan.tabla ? [tabla([ANCHO - 1500, 1500], plan.tabla, { cabeza: 1 })] : [])] : []),
    h1("Conclusiones"), textoDelEquipo(m.textos.conclusiones, "conclusiones"), h1("Recomendaciones"), textoDelEquipo(m.textos.recomendaciones, "recomendaciones"),
    h1("Alcance y limitaciones"), ...(m.desde ? [p(NOTAS.fechas(m))] : []), ...m.limitaciones.map((x) => p(x, { lista: 1 })),
    nuevaPagina("Anexo. Ficha de evaluación"), tabla([4238, 1300, 1300, 2800], T.ficha.map((f) => (f[2] === "" ? f.map(negrita) : f)), { cabeza: 1 }), chica(NOTAS.pesos), h2("Niveles"), tabla([4238, 5400], T.niveles, { cabeza: 1 }), chica(NOTAS.niveles), ...(m.prueba ? [h2("Prueba de la ficha"), p(m.prueba)] : []),
    nuevaPagina("Anexo. Resultado por código"), tabla(m.casos.some((x) => x.region.length > 30) ? [1000, 3000, 1500, 1200, 1238, 1700] : [1150, 1900, 1900, 1250, 1338, 2100], T.casos, { cabeza: 1, alto: 50 }),
  ].join("");
  return documento(m, cuerpo, graficos, true);
}
