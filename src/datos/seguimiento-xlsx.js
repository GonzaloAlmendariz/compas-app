// Tabla de seguimiento de indicadores en Excel: una fila por indicador y otra por cada categoría de sus cruces.
import { MEDICIONES } from "../dominio/medicion/estandar.js";
import { fecha } from "../textos/formatos.js";
const COMPARACION = { comparable: "Comparable", reservas: "Comparable con reservas", no: "No comparable" };
const L = (i) => String.fromCharCode(65 + i);

/** @param M objeto de informe() @returns hojas para escribirXlsx */
export function hojasDeSeguimiento(M) {
  const ms = M.indicadores, cambio = ms.every((m) => m.pct) ? "Cambio, en puntos" : "Cambio", mediciones = MEDICIONES.flatMap((x) => ms.flatMap((m) => m.mediciones.filter((y) => y.id === x.id)).slice(0, 1)), dos = mediciones.length > 1, conCambio = ms.some((m) => m.intervaloCambio);
  const cab = ["Indicador", "Unidad", "Cruce", "Categoría", ...mediciones.flatMap((x) => [x.nombre, `Base, ${x.nombre.toLowerCase()}`]), ...(dos ? [cambio] : []), "Meta", "Porcentaje de la meta", ...(dos ? ["Avance hacia la meta"] : []), "Por revisar", "Sin dato", "Cifra mínima", "Cifra máxima", ...(M.muestreo ? mediciones.flatMap((x) => [`Intervalo desde, ${x.nombre.toLowerCase()}`, `Intervalo hasta, ${x.nombre.toLowerCase()}`]) : []), ...(conCambio ? ["Intervalo del cambio, desde", "Intervalo del cambio, hasta"] : []), ...(dos ? ["Comparación"] : []), "Motivo de la diferencia"];
  const META = cab.indexOf("Meta"), col = (id) => 4 + 2 * mediciones.findIndex((x) => x.id === id), filas = [cab.map((v) => ({ v, estilo: "cabeza" }))];
  /** valores: un resultado por medición del indicador, en su orden */
  const fila = (m, cruce, nombre, valores) => {
    const n = filas.length + 1, total = !cruce, num = total ? "decimalFuerte" : "decimal", txt = total ? "fuerte" : "texto", c = (i) => `${L(i)}${n}`;
    const x = valores[0], u = valores.at(-1), A = col(m.primera.id), B = col(m.ultima.id), unidad = m.es ? `Porcentaje de ${m.varios}` : m.pct ? "Porcentaje" : m.unidad, hay = m.dos && x.cifra !== null && u.cifra !== null && m.cambio !== null, conMeta = total && m.meta !== null && m.meta > 0 && u.cifra !== null;
    filas.push([{ v: m.indicador, estilo: txt }, { v: unidad, estilo: txt }, { v: cruce || "Total", estilo: txt }, { v: nombre, estilo: txt },
      ...mediciones.flatMap((q) => { const k = m.mediciones.findIndex((y) => y.id === q.id), y = valores[k]; return [{ v: y?.cifra ?? null, estilo: total && q.id === m.ultima.id ? "marca" : num }, { v: y?.conDato ?? null, estilo: txt }]; }),
      ...(dos ? [hay ? { f: `${c(B)}-${c(A)}`, v: u.cifra - x.cifra, estilo: num } : { v: m.comparacion?.nivel === "no" ? "No comparable" : "", estilo: txt }] : []),
      { v: total ? m.meta : null, estilo: num }, conMeta && !m.baja ? { f: `${c(B)}/${c(META)}*100`, v: (u.cifra / m.meta) * 100, estilo: num } : { v: "", estilo: num },
      ...(dos ? [total && m.avance !== null ? { f: `(${c(B)}-${c(A)})/(${c(META)}-${c(A)})*100`, v: m.avance, estilo: num } : { v: "", estilo: num }] : []),
      { v: u.pendientes === undefined ? null : u.pendientes - u.sinDato, estilo: txt }, { v: u.sinDato ?? null, estilo: txt }, { v: u.pendientes ? u.minimo : null, estilo: num }, { v: u.pendientes ? u.maximo : null, estilo: num }, ...(M.muestreo ? mediciones.flatMap((q) => { const y = valores[m.mediciones.findIndex((z) => z.id === q.id)]?.intervalo; return [0, 1].map((k) => ({ v: y ? y[k] : null, estilo: num })); }) : []), ...(conCambio ? [0, 1].map((k) => ({ v: total && m.intervaloCambio ? m.intervaloCambio[k] : null, estilo: num })) : []), ...(dos ? [{ v: total && m.comparacion ? COMPARACION[m.comparacion.nivel] : "", estilo: txt }] : []), { v: total ? m.comentario : "", estilo: txt }]);
  };
  for (const m of ms) {
    fila(m, "", "", m.mediciones);
    for (const c of m.cruces) for (const f of c.filas) fila(m, c.nombre, f.nombre, f.todos);
  }
  const van = ms.filter((m) => m.periodos);
  const definiciones = [["Término", "Definición"], ...ms.flatMap((m) => [[m.indicador, m.cuenta], m.definicion[2], ["Definición", m.definicion.find(([k]) => k === "Definición")[1] + (m.fijadaEl ? `, el ${fecha(m.fijadaEl)}` : "")]]),
    ["Porcentaje de la meta", `Última cifra entre la meta.${dos ? " No descuenta la línea base." : ""}${ms.some((m) => m.baja) ? " Vacío si la meta es reducir la cifra." : ""}`], ...(dos ? [["Avance hacia la meta", "Cambio logrado entre el cambio que pedía la meta. Vacío si la meta ya se cumplía en la primera medición o si las mediciones no son comparables."]] : []),
    ["Por revisar", `Registros de la última medición con un dato que todavía no se interpreta. "Sin dato" cuenta los que el equipo confirmó que no lo tienen y los que no figuran en otra fuente que hace falta. La cifra mínima y la máxima son las que habría según lo que resulten.`], ["Base", "Registros con dato."], ...(van.length ? [["Acumulado", "Suma de los periodos hasta esa fila, sin los registros que no tienen fecha. Solo en un conteo o una suma."]] : []), ...(M.muestreo ? [["Intervalo", M.muestreo.nota]] : []), ...(M.ejemplo ? [["Datos", "Inventados"]] : [])];
  const porPeriodo = van.length ? [["Indicador", "Unidad", van[0].periodos.nombre, "Cifra del periodo", "Acumulado", "Base", "Meta"].map((v) => ({ v, estilo: "cabeza" })), ...van.flatMap((m) => m.periodos.serie.map((x) => [
    ...[m.indicador, m.es ? `Porcentaje de ${m.varios}` : m.pct ? "Porcentaje" : m.unidad, x.nombre].map((v) => ({ v, estilo: "texto" })), { v: x.v.cifra, estilo: "decimal" }, { v: x.total, estilo: "decimal" }, { v: x.v.conDato, estilo: "texto" }, { v: m.meta, estilo: "decimal" }]))] : null;
  const texto = (f) => f.map((v) => ({ v, estilo: "texto" }));
  return [{ nombre: "seguimiento", filas, columnas: 1, horizontal: true, anchos: cab.map((x) => ({ Indicador: 34, Unidad: 22, Cruce: 18, Categoría: 20, "Motivo de la diferencia": 50, Comparación: 18 })[x] ?? 13) }, ...(porPeriodo ? [{ nombre: "periodos", filas: porPeriodo, columnas: 1, horizontal: true, anchos: [34, 22, 20, 16, 13, 11, 11] }] : []), { nombre: "definiciones", filas: [definiciones[0].map((v) => ({ v, estilo: "cabeza" })), ...definiciones.slice(1).map(texto)], anchos: [34, 100], horizontal: true }];
}
