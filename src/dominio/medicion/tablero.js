// Cómo va cada indicador con los registros que han llegado: por semana, mes, trimestre o año, por grupo o por medición. Funciones puras.
//
// 1. Un registro cuenta en el periodo de su fecha, no en el día en que se cargó. Sin fecha entra en la cifra total y se informa aparte.
// 2. Un conteo o una suma se acumula de un periodo al siguiente. Un porcentaje, un promedio o una razón es el de cada periodo y no se suma.
// 3. Un periodo sin registros aparece igual: un mes en blanco también es información.
import { conIndicador, CONTINUO, cruces, faltaEn, fechaDelRegistro, hayMeta, llega, MEDICIONES, nombreVariable, seAcumula } from "./estandar.js";
import { valorDe } from "./evaluar.js";
import { categoriasDe, contar, crucesDe } from "./indicador.js";
import { categoria } from "./ordenar.js";
import { aSerie, deSerie } from "./fechas.js";

export const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
export const PASOS = [{ id: "semana", nombre: "Semana" }, { id: "mes", nombre: "Mes" }, { id: "trimestre", nombre: "Trimestre" }, { id: "anio", nombre: "Año" }];
const partes = (n) => deSerie(n).split("-").map(Number), serie = (a, m) => aSerie(`${a + Math.floor(m / 12)}-${String((((m % 12) + 12) % 12) + 1).padStart(2, "0")}-01`);
/** El primer día del periodo en que cae una fecha. La semana empieza el lunes. */
export function inicioDe(paso, n) {
  if (paso === "semana") return n - ((n + 5) % 7); // el día 2 de la cuenta de Excel fue lunes
  const [a, m] = partes(n); return serie(a, paso === "anio" ? 0 : paso === "trimestre" ? Math.floor((m - 1) / 3) * 3 : m - 1);
}
/** El primer día del periodo que sigue. */
export const siguiente = (paso, n) => { if (paso === "semana") return n + 7; const [a, m] = partes(n); return serie(a, m - 1 + { mes: 1, trimestre: 3, anio: 12 }[paso]); };
/** Nombre corto para el eje y completo para leerlo. */
export function nombreDePeriodo(paso, n) {
  const [a, m, d] = partes(n);
  if (paso === "anio") return { corto: String(a), nombre: String(a) };
  if (paso === "mes") return { corto: MESES[m - 1], nombre: `${MESES[m - 1]} ${a}` };
  if (paso === "trimestre") return { corto: `${MESES[m - 1]} a ${MESES[m + 1]}`, nombre: `${MESES[m - 1]} a ${MESES[m + 1]} ${a}` };
  return { corto: `${d} ${MESES[m - 1]}`, nombre: `semana del ${d} ${MESES[m - 1]} ${a}` };
}
/** El paso que deja entre 2 y unas 20 columnas. */
export const pasoPara = (desde, hasta) => { const dias = hasta - desde; return dias < 98 ? "semana" : dias < 549 ? "mes" : dias < 1827 ? "trimestre" : "anio"; };
const TOPE = 60;

const fechaDe = (e, r, v) => { const x = v && valorDe(e, r, v.id); return x?.estado === "dato" ? x.x : null; };
/** Desde y hasta cuándo hay registros. null si ninguno tiene fecha. */
export function alcanceDeFechas(e, registros) {
  const v = fechaDelRegistro(e); let desde = Infinity, hasta = -Infinity;
  if (v) for (const r of registros) { if (r.apartado) continue; const n = fechaDe(e, r, v); if (n !== null) { desde = Math.min(desde, n); hasta = Math.max(hasta, n); } }
  return hasta === -Infinity ? null : { desde, hasta };
}
/** Los registros de cada periodo, del primero al último y también los vacíos: { paso, periodos: [{ desde, corto, nombre, registros }], sinFecha } o null si no hay fechas. */
export function enPeriodos(e, registros, paso = "") {
  const alcance = alcanceDeFechas(e, registros), v = fechaDelRegistro(e); if (!alcance) return null;
  const p = paso || pasoPara(alcance.desde, alcance.hasta), de = new Map(); let sinFecha = 0;
  for (const r of registros) { if (r.apartado) continue; const n = fechaDe(e, r, v); if (n === null) { sinFecha++; continue; } const k = inicioDe(p, n); if (de.has(k)) de.get(k).push(r); else de.set(k, [r]); }
  const inicios = []; for (let n = inicioDe(p, alcance.desde), f = inicioDe(p, alcance.hasta); n <= f; n = siguiente(p, n)) inicios.push(n);
  if (inicios.length > TOPE && p !== "anio") return enPeriodos(e, registros, PASOS[PASOS.findIndex((x) => x.id === p) + 1].id); // un año mal escrito no llena la pantalla de semanas vacías
  return { paso: p, sinFecha, periodos: inicios.map((n) => ({ desde: n, ...nombreDePeriodo(p, n), registros: de.get(n) ?? [] })) };
}
/**
 * La cifra de un indicador en cada periodo, con la acumulada si le corresponde.
 * @returns { paso, periodos: [{ desde, corto, nombre, propia, acumulada }], sinFecha } o null si no hay fechas. acumulada es null en lo que no se suma
 */
export function porPeriodo(e, registros, i, paso = "") {
  const p = enPeriodos(e, registros, paso); if (!p) return null; const acumula = seAcumula(i), hasta = [];
  return { ...p, periodos: p.periodos.map(({ registros: suyos, ...x }) => { hasta.push(...suyos); return { ...x, propia: contar(e, suyos, i), acumulada: acumula ? contar(e, hasta, i) : null }; }) };
}
/** Cuánto de la meta se alcanzó, de 0 a 100 o más. Solo en lo que se acumula: 45 % de una meta de 50 % no es "90 % de la meta". */
export const parteDeMeta = (i, x) => (seAcumula(i) && hayMeta(i) && i.meta > 0 && i.sentido !== "baja" && typeof x === "number" ? (x / i.meta) * 100 : null);
/** "alcanzada", "falta", "depende" si lo que falta por revisar decide, o "" sin meta o sin datos. */
export function estadoDeMeta(i, c) {
  if (!hayMeta(i) || c.cifra === null) return "";
  const l = [c.minimo ?? null, c.maximo ?? null].map((x) => (x === null ? null : llega(i, x))), si = llega(i, c.cifra);
  if (!c.pendientes) return si ? "alcanzada" : "falta";
  return l.every((x) => x === si) ? (si ? "alcanzada" : "falta") : "depende";
}

/** La medición que se muestra: la elegida, o la última con registros. En un registro continuo, la única. */
const cual = (orden, medicion) => { const con = MEDICIONES.filter((m) => orden.registros.some((r) => r.medicion === m.id)); return con.some((m) => m.id === medicion) ? medicion : con.at(-1)?.id ?? CONTINUO; };

/**
 * Todo lo que muestra el tablero.
 * @param opciones paso: "" elige solo. ver: "" evolución, o el id de un cruce. filtro: { id, nombre } un cruce y una de sus categorías. medicion: una del estudio
 * @returns { medicion, mediciones, registros, corte, tarjetas: [{ indicador, total, forma: "periodos" | "mediciones" | "grupos" | "", serie, sinFecha, paso }], falta: [indicador] }
 */
export function tablero(e, orden, { paso = "", ver = "", filtro = null, medicion = "" } = {}) {
  const m = cual(orden, medicion), pasa = (r) => !filtro || categoria(e, r, filtro.id) === filtro.nombre, vivos = orden.registros.filter((r) => !r.apartado && pasa(r)), suyos = vivos.filter((r) => r.medicion === m);
  const mediciones = MEDICIONES.filter((x) => orden.registros.some((r) => r.medicion === x.id)), listos = e.indicadores.filter((i) => !faltaEn(e, i)), porGrupo = ver && crucesDe(e).some((c) => c.id === ver) ? ver : "";
  const tarjetas = listos.map((i) => {
    const w = conIndicador(e, i.id), x = w.indicador, t = { indicador: x, total: contar(w, suyos, x), forma: "", serie: [], sinFecha: 0, paso: "" };
    if (!porGrupo) {
      const p = porPeriodo(w, suyos, x, paso);
      if (p && (p.periodos.length > 1 || paso)) return { ...t, forma: "periodos", serie: p.periodos, sinFecha: p.sinFecha, paso: p.paso };
      if (mediciones.length > 1) return { ...t, forma: "mediciones", serie: mediciones.map((y) => ({ id: y.id, corto: y.nombre, nombre: y.nombre, propia: contar(w, vivos.filter((r) => r.medicion === y.id), x), acumulada: null })) };
    }
    const c = porGrupo || (filtro ? "" : cruces(e)[0]?.id ?? ""); if (!c) return t;
    const serie = [...categoriasDe(e, c), null].map((n) => ({ corto: n ?? "Sin dato", nombre: n ?? "Sin dato", propia: contar(w, suyos.filter((r) => categoria(w, r, c) === n), x), acumulada: null })).filter((y) => y.propia.total);
    return serie.length ? { ...t, forma: "grupos", grupo: c, serie } : t;
  });
  return { medicion: m, mediciones, registros: suyos.length, fechas: alcanceDeFechas(e, suyos), corte: e.fuentes.map((f) => f.cargada).filter(Boolean).sort().at(-1) ?? "", tarjetas, falta: e.indicadores.filter((i) => faltaEn(e, i)) };
}
/** Los cruces con los que se puede separar o filtrar el tablero, con sus categorías. */
export const filtrosDe = (e) => crucesDe(e).map((c) => ({ ...c, categorias: categoriasDe(e, c.id) }));
export const nombreDeFecha = (e) => { const v = fechaDelRegistro(e); return v ? nombreVariable(v) : ""; };
