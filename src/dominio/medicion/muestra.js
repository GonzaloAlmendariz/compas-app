// Cómo se eligieron los casos y el intervalo de confianza que eso permite. Funciones puras.
//
// estudio.informe.muestra = { tipo, poblacion, efecto }. Lo declara el equipo: la app no lo deduce ni comprueba que la selección haya sido al azar.
// Porcentaje: intervalo de Wilson. Promedio: media más o menos t por su error estándar. Ambos con n / (efecto de diseño * (1 - fracción de la población)).
// No cubre los datos por revisar o sin dato: eso lo dice el rango.
export const TIPOS_MUESTRA = [
  { id: "", nombre: "Sin declarar" }, { id: "todos", nombre: "Se buscó a todos los casos" }, { id: "azar", nombre: "Al azar, caso por caso" },
  { id: "grupos", nombre: "Al azar, por conglomerados o estratos" }, { id: "otra", nombre: "Sin selección al azar" },
];
const mayor = (x, de) => (typeof x === "number" && Number.isFinite(x) && x >= de ? x : null);
/** Lo declarado, sin valores imposibles. efecto: cuántas veces crece la varianza frente a elegir caso por caso. pesos: una fuente trae pesos de muestreo. Estas fórmulas suponen que cada registro pesa lo mismo, así que con ellos no se calcula el intervalo, los use o no la cifra. */
export function muestraDe(e) {
  const m = e.informe?.muestra ?? {}, tipo = TIPOS_MUESTRA.some((t) => t.id === m.tipo) ? m.tipo : "";
  return { tipo, poblacion: mayor(m.poblacion, 1), efecto: tipo === "grupos" ? mayor(m.efecto, 0.1) : 1, ...((e.fuentes ?? []).some((f) => f.pesos) && { pesos: e.ponderar ? "usados" : "sinUsar" }) };
}
export const conIntervalo = (x) => (x.tipo === "azar" || x.tipo === "grupos") && x.efecto !== null && !x.pesos;

const Z = 1.959964, T = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042];
/** Valor de t para 95 %. Desde 31 grados de libertad, su desarrollo alrededor de la normal: difiere en menos de 0.001. */
const t95 = (gl) => T[gl - 1] ?? Z + (Z ** 3 + Z) / (4 * gl) + (5 * Z ** 5 + 16 * Z ** 3 + 3 * Z) / (96 * gl * gl);

/**
 * Intervalo de confianza de 95 % de una cifra. null si no corresponde o no alcanzan los datos.
 * @param i indicador @param v resultado de calcular() @param x muestraDe() @param recibidos casos de la medición, para descontar la parte de la población que ya se conoce
 */
export function intervalo(i, v, x, recibidos) {
  if (!conIntervalo(x) || v.cifra === null || !v.conDato || (x.poblacion !== null && recibidos >= x.poblacion)) return null;
  const n = v.conDato / (x.efecto * (1 - (x.poblacion === null ? 0 : recibidos / x.poblacion)));
  if (i.tipo === "porcentaje") {
    const p = v.si / v.conDato, d = 1 + Z ** 2 / n, centro = (p + Z ** 2 / (2 * n)) / d, m = (Z / d) * Math.sqrt((p * (1 - p)) / n + Z ** 2 / (4 * n * n));
    return [Math.max(0, centro - m) * 100, Math.min(1, centro + m) * 100];
  }
  if (i.tipo !== "promedio" || i.mediana || v.conDato < 2) return null;
  const s2 = Math.max(0, (v.cuadrados - v.totales[0] ** 2 / v.conDato) / (v.conDato - 1)), m = t95(v.conDato - 1) * Math.sqrt(s2 / n);
  return [v.cifra - m, v.cifra + m];
}

/** Casos con dato que necesita cada medición para dar el intervalo del cambio. En un porcentaje, además, cuántos deben cumplir y cuántos no. */
const CASOS = 30, LADO = 5;
/** Varianza del cambio de una cifra, en proporción o en su unidad. null si no corresponde o hay pocos casos. */
function varianzaDelCambio(i, a, b, x, parejas) {
  if (!conIntervalo(x) || !["porcentaje", "promedio"].includes(i.tipo) || i.mediana || [a, b].some((v) => v.cifra === null || v.conDato < CASOS || (i.tipo === "porcentaje" && Math.min(v.si, v.conDato - v.si) < LADO))) return null;
  const s2 = (v) => (i.tipo === "porcentaje" ? v.si * (1 - v.si / v.conDato) : v.cuadrados - v.totales[0] ** 2 / v.conDato) / (v.conDato - 1), m = parejas.length, media = (k) => parejas.reduce((t, p) => t + p[k], 0) / m;
  const [p, q] = m > 1 ? [media(0), media(1)] : [0, 0], cov = m > 1 ? parejas.reduce((t, [y, z]) => t + (y - p) * (z - q), 0) / (m - 1) : 0;
  const varianza = x.efecto * (s2(a) / a.conDato + s2(b) / b.conDato - (2 * m * cov) / (a.conDato * b.conDato)); return varianza > 1e-12 ? varianza : null;
}
/** Del centro a cada lado, con la varianza y los casos de la medición más pequeña. tope: lo más que puede dar un porcentaje */
const alrededor = (i, d, varianza, n, tope) => { const k = i.tipo === "porcentaje" ? 100 : 1, margen = k * (k === 100 ? Z : t95(n - 1)) * Math.sqrt(varianza); return k === 100 ? [Math.max(-tope, d - margen), Math.min(tope, d + margen)] : [d - margen, d + margen]; };
/**
 * Intervalo de confianza de 95 % de la diferencia entre los cambios de dos grupos: el del primero menos el del segundo. null si alguno de los dos no tiene el suyo.
 * Los grupos no comparten casos, así que sus varianzas se suman. Describe el error de muestreo de la diferencia. No dice qué la causó.
 * @param grupos [{ antes, despues, parejas }, { antes, despues, parejas }]
 */
export function intervaloDeDiferencia(i, grupos, x) {
  const v = grupos.map((g) => varianzaDelCambio(i, g.antes, g.despues, x, g.parejas)); if (v.length !== 2 || v.includes(null)) return null;
  const [p, q] = grupos.map((g) => g.despues.cifra - g.antes.cifra); return alrededor(i, p - q, v[0] + v[1], Math.min(...grupos.flatMap((g) => [g.antes.conDato, g.despues.conDato])), 200);
}
/**
 * Intervalo de confianza de 95 % del cambio entre dos mediciones. null si no corresponde o hay pocos casos.
 * Error estándar: raíz(efecto * (s1^2/n1 + s2^2/n2 - 2 * m * cov / (n1 * n2))). m y cov salen de los casos con dato en ambas.
 * Sin casos en común es la fórmula de dos muestras independientes, y si son los mismos, la de datos pareados. No descuenta la población: el intervalo queda algo más ancho.
 * @param parejas valores [antes, después] de cada caso con dato en ambas. En un porcentaje, 1 si cumple y 0 si no
 */
export function intervaloDelCambio(i, a, b, x, parejas = []) {
  const v = varianzaDelCambio(i, a, b, x, parejas); return v === null ? null : alrededor(i, b.cifra - a.cifra, v, Math.min(a.conDato, b.conDato), 100);
}
export const NOTA_CAMBIO = `El del cambio toma en cuenta qué casos están en ambas mediciones, y se calcula con ${CASOS} casos o más en cada una. En un porcentaje, al menos ${LADO} deben cumplir y ${LADO} no. Si incluye el cero, los datos no permiten decir que la cifra cambió en la población.`;

/** Lo mismo en un informe sin indicadores: sus porcentajes y promedios no llevan rango ni intervalo. */
export const muestreoDePreguntas = (x) => `Los datos por revisar y sin dato no entran en los porcentajes ni en los promedios. ${x.tipo === "todos" ? "Se buscó a todos los casos, así que no hay error de muestreo." : x.tipo === "otra" ? "Los casos no se eligieron al azar: las cifras describen los casos registrados y no tienen un margen de error para los demás." : "Las cifras no llevan un margen de error de muestreo."}`;
/** Lo que el informe dice del error de muestreo en sus limitaciones. */
export function muestreoEnTexto(x, excede) {
  const rangos = "Los rangos cubren los datos por revisar y sin dato";
  if (x.tipo === "todos") return `${rangos}. Se buscó a todos los casos, así que no hay error de muestreo.`;
  if (x.tipo === "otra") return `${rangos}. Los casos no se eligieron al azar: las cifras describen los casos registrados y no tienen un margen de error para los demás.`;
  if (x.pesos && x.tipo) return `${rangos}, no el error de muestreo: ${x.pesos === "usados" ? "las cifras usan pesos de muestreo y su intervalo se calcula con un programa estadístico" : "una fuente trae pesos de muestreo que la cifra no usa"}.`;
  if (excede) return `${rangos}, no el error de muestreo: hay tantos registros como la población declarada, o más.`;
  if (conIntervalo(x)) return `${rangos}. El error de muestreo va aparte, en los intervalos de confianza.`;
  return `${rangos}, no el error de muestreo${x.tipo === "grupos" ? ": falta el efecto de diseño de la muestra" : ""}.`;
}
/** Qué supone el intervalo. */
export const notaDeMuestra = (x, varios, sin = []) => `Intervalos de confianza de 95\u00a0%. Suponen una selección al azar${x.tipo === "grupos" ? `, con un efecto de diseño de ${x.efecto},` : ""} y que quienes no tienen dato se parecen a los demás.${x.poblacion === null ? "" : ` Consideran una población de ${x.poblacion} ${varios}.`} Que dos intervalos se crucen no prueba que la cifra sea la misma.${sin.length ? ` No se calculan para ${sin.join(" y ")}: Compás los da en porcentajes de casos y en promedios.` : ""}`;
/** Cómo se eligieron los casos, para el plan y la metodología. "" si no se declaró. */
export const seleccionEnTexto = (x, varios) => (!x.tipo ? "" : [{ todos: "Se busca a todos los casos de la población", azar: "Los casos se eligen al azar, uno por uno", grupos: "Los casos se eligen al azar, por conglomerados o estratos", otra: "Los casos no se eligen al azar" }[x.tipo], ...(x.poblacion !== null && x.tipo !== "otra" ? [`La población es de ${x.poblacion} ${varios}`] : []), ...(x.tipo === "grupos" && x.efecto !== null ? [`El efecto de diseño es ${x.efecto}`] : [])].map((t) => `${t}.`).join(" "));
