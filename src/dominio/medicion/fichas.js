// Fichas por categoría de un cruce, como una por región: todos los indicadores de esa categoría frente al total del estudio.
// Parten del objeto de informe(), así que cada cifra es la misma del informe.
import { MEDICIONES } from "./estandar.js";
import { redondear } from "../util.js";

const POCOS = 5;
/** Cruces del informe con los que se puede armar una ficha por categoría. */
export const crucesDeFichas = (M) => [...new Map(M.indicadores.flatMap((m) => m.cruces.map((c) => [c.id, { id: c.id, nombre: c.nombre }]))).values()];

const llega = (m, x) => (m.baja ? x <= m.meta : x >= m.meta);
/** La meta es del total. En una categoría solo se compara, y queda por confirmar si los datos que faltan pueden cambiar la respuesta. */
function frenteAMeta(m, v) {
  if (m.meta === null || v.cifra === null) return "";
  const abierta = v.pendientes > 0 && (v.minimo === null || v.maximo === null || llega(m, v.minimo) !== llega(m, v.maximo));
  return abierta ? "Por confirmar" : llega(m, v.cifra) ? "Alcanzada" : "No alcanzada";
}

/**
 * @param M objeto de informe() con los cruces incluidos @param id cruce
 * @returns null si nadie tiene ese cruce, o { cruce, mediciones, fichas: [{ nombre, filas, limites, rangos: tabla o null }] }.
 * fila = { indicador, m, valores: [de cada medición o null], total: valor de la última, cambio, diferencia: última menos el total, meta }
 */
export function fichas(M, id) {
  const con = M.indicadores.map((m) => [m, m.cruces.find((c) => c.id === id)]), hay = con.filter(([, c]) => c);
  if (!hay.length) return null;
  const mediciones = [...new Map(M.indicadores.flatMap((m) => m.mediciones.map((x) => [x.id, x.nombre]))).entries()].map(([k, nombre]) => ({ id: k, nombre })), orden = MEDICIONES.map((m) => m.id);
  mediciones.sort((a, b) => orden.indexOf(a.id) - orden.indexOf(b.id));
  const extremos = mediciones.length > 1 ? [mediciones[0], mediciones.at(-1)] : mediciones, fin = extremos.at(-1);
  // El orden de las categorías es el de su catálogo. Ningún indicador tiene por qué traerlas todas
  const nombres = hay.reduce((l, [, c]) => { let k = 0; for (const f of c.filas) { const i = l.indexOf(f.nombre); if (i >= 0) k = i + 1; else l.splice(k++, 0, f.nombre); } return l; }, []);
  const lista = nombres.map((nombre) => {
    const filas = con.map(([m, c]) => {
      const f = c?.filas.find((x) => x.nombre === nombre), de = (q) => { const k = m.mediciones.findIndex((x) => x.id === q.id), v = k < 0 ? null : f?.todos[k]; return v && v.cifra !== null ? v : null; };
      const valores = extremos.map(de), u = valores.at(-1), total = m.mediciones.find((x) => x.id === fin.id) ?? null;
      return { indicador: m.indicador, m, valores, total, cambio: valores.length > 1 && m.cambio !== null && valores[0] && u ? u.cifra - valores[0].cifra : null, diferencia: u && total ? u.cifra - total.cifra : null, meta: u ? frenteAMeta(m, u) : "" };
    });
    const vistos = filas.flatMap((x) => x.valores.map((v, k) => [x, v, extremos[k].nombre])).filter(([, v]) => v), n1 = (n) => `${n} ${n === 1 ? M.uno : M.varios}`;
    const pocos = vistos.filter(([, v]) => v.conDato < POCOS);
    // Con más de dos cifras por completar, sus rangos van en una tabla y no en una oración por cifra
    const abiertas = vistos.filter(([, v]) => v.pendientes), enTabla = abiertas.length > 2, celda = (x, v) => (!v ? "Sin dato" : !v.pendientes ? "Completa" : `${v.minimo === null || v.maximo === null ? "No se puede acotar" : `De ${x.m.pc(v.minimo)} a ${x.m.pc(v.maximo)}`}\n${v.pendientes} por revisar o sin dato`);
    const rangos = enTabla ? [["Indicador", ...extremos.map((q) => q.nombre)], ...filas.filter((x) => x.valores.some((v) => v?.pendientes)).map((x) => [x.indicador, ...x.valores.map((v) => celda(x, v))])] : null;
    const limites = [
      ...(pocos.length ? [`${pocos.length === vistos.length ? "Todas las cifras salen" : pocos.length === 1 ? "1 cifra sale" : `${pocos.length} cifras salen`} de menos de ${POCOS} ${M.varios} con dato. Un solo caso las cambia mucho.`.replace(/^(1 cifra.*)las cambia/, "$1la cambia")] : []),
      ...(enTabla ? [] : abiertas).map(([x, v, q]) => `${q}, ${x.indicador}: ${n1(v.pendientes)} por revisar o sin dato. ${v.minimo === null || v.maximo === null ? "No se puede acotar la cifra" : `La cifra quedaría entre ${x.m.pc(v.minimo)} y ${x.m.pc(v.maximo)}`}.`),
    ];
    return { nombre, filas, limites, rangos };
  });
  return { cruce: hay[0][1].nombre, mediciones: extremos.map((x) => x.nombre), dos: extremos.length > 1, fichas: lista, estudio: M.estudio, autor: M.autor, ejemplo: M.ejemplo, aspecto: M.aspecto, uno: M.uno, varios: M.varios, muestreo: M.muestreo, tipo: `Resultados por ${hay[0][1].nombre.toLowerCase()}`, indicadores: M.indicadores };
}
/** Barras de una ficha: los indicadores en porcentaje, con el total y la categoría en la última medición. null si ninguno tiene dato. */
export function barrasDeFicha(x) {
  const filas = x.filas.filter((f) => f.m.pct && f.valores.at(-1) && f.total && f.total.cifra <= 100 && f.valores.at(-1).cifra <= 100).map((f) => [f.indicador, redondear(f.total.cifra, 1), redondear(f.valores.at(-1).cifra, 1)]);
  return filas.length ? { filas, series: ["Total del estudio", x.nombre] } : null;
}
