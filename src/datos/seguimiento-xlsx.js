// Tabla de seguimiento de indicadores en Excel: una fila por indicador y otra por cada categoría de sus cruces.
import { fecha } from "../textos/formatos.js";
const COMPARACION = { comparable: "Comparable", reservas: "Comparable con reservas", no: "No comparable" };
const L = (i) => String.fromCharCode(65 + i);

/** @param ms lista de objetos de informe(), uno por indicador @returns hojas para escribirXlsx */
export function hojasDeSeguimiento(ms) {
  const dos = ms.some((m) => m.dos), una = ms[0], cab = ["Indicador", "Unidad", "Cruce", "Categoría", una.primera.nombre, `Base, ${una.primera.nombre.toLowerCase()}`, ...(dos ? [una.ultima.nombre, `Base, ${una.ultima.nombre.toLowerCase()}`, "Cambio, en puntos"] : []), "Meta", "Porcentaje de la meta", ...(dos ? ["Avance hacia la meta"] : []), "Por revisar", "Cifra mínima", "Cifra máxima", ...(dos ? ["Comparación"] : []), "Motivo de la diferencia"];
  const en = (nombre) => cab.indexOf(nombre), A = 4, B = dos ? 6 : 4, META = en("Meta");
  const filas = [cab.map((v) => ({ v, estilo: "cabeza" }))];
  const fila = (m, cruce, nombre, x, y) => {
    const n = filas.length + 1, total = !cruce, num = total ? "decimalFuerte" : "decimal", txt = total ? "fuerte" : "texto", c = (i) => `${L(i)}${n}`, u = y ?? x;
    const hay = dos && x.cifra !== null && y?.cifra !== null && m.cambio !== null, conMeta = total && m.meta !== null && u.cifra !== null;
    filas.push([{ v: m.indicador, estilo: txt }, { v: `Porcentaje de ${m.varios}`, estilo: txt }, { v: cruce || "Total", estilo: txt }, { v: nombre, estilo: txt }, { v: x.cifra, estilo: num }, { v: x.conDato, estilo: txt },
      ...(dos ? [{ v: y?.cifra ?? null, estilo: total ? "marca" : num }, { v: y?.conDato ?? null, estilo: txt }, hay ? { f: `${c(B)}-${c(A)}`, v: y.cifra - x.cifra, estilo: num } : { v: m.comparacion?.nivel === "no" ? "No comparable" : "", estilo: txt }] : []),
      { v: total ? m.meta : null, estilo: num }, conMeta && m.meta > 0 ? { f: `${c(B)}/${c(META)}*100`, v: (u.cifra / m.meta) * 100, estilo: num } : { v: "", estilo: num },
      ...(dos ? [total && m.avance !== null ? { f: `(${c(B)}-${c(A)})/(${c(META)}-${c(A)})*100`, v: m.avance, estilo: num } : { v: "", estilo: num }] : []),
      { v: u.pendientes ?? null, estilo: txt }, { v: u.pendientes ? u.minimo : null, estilo: num }, { v: u.pendientes ? u.maximo : null, estilo: num }, ...(dos ? [{ v: total && m.comparacion ? COMPARACION[m.comparacion.nivel] : "", estilo: txt }] : []), { v: total ? m.textos.comentario : "", estilo: txt }]);
  };
  for (const m of ms) {
    fila(m, "", "", m.primera, m.dos ? m.ultima : undefined);
    for (const c of m.cruces) for (const f of c.filas) fila(m, c.nombre, f.nombre, ...f.valores);
  }
  const definiciones = [["Término", "Definición"], ...ms.flatMap((m) => [[m.indicador, m.cuenta], ["Pregunta", m.pregunta], ["Definición", m.definicion.find(([k]) => k === "Definición")[1] + (m.fijadaEl ? `, el ${fecha(m.fijadaEl)}` : "")]]),
    ["Porcentaje de la meta", "Última cifra entre la meta. No descuenta la línea base."], ...(dos ? [["Avance hacia la meta", "Cambio logrado entre el cambio que pedía la meta. Vacío si la meta ya se cumplía en la primera medición o si las mediciones no son comparables."]] : []),
    ["Por revisar", `Registros de la última medición sin un dato utilizable. La cifra mínima y la máxima son las que habría según lo que resulten.`], ["Base", "Registros con dato."], ...(una.ejemplo ? [["Datos", "Inventados"]] : [])];
  const texto = (f) => f.map((v) => ({ v, estilo: "texto" }));
  return [{ nombre: "seguimiento", filas, columnas: 1, horizontal: true, anchos: cab.map((x) => ({ Indicador: 34, Unidad: 22, Cruce: 18, Categoría: 20, "Motivo de la diferencia": 50, Comparación: 18 })[x] ?? 13) }, { nombre: "definiciones", filas: [definiciones[0].map((v) => ({ v, estilo: "cabeza" })), ...definiciones.slice(1).map(texto)], anchos: [34, 100], horizontal: true }];
}
