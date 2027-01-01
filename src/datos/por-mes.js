// Una columna por mes: "Enero", "Febrero"… o "Talleres ene-26". Pasa a una fila por cada mes, con la fecha de su primer día.
//
// 1. El año sale del encabezado, del título, del nombre de la hoja o del archivo. Si no se encuentra uno solo, la hoja queda como está.
// 2. Una celda en blanco entre meses con datos es un dato que falta y se conserva. Los meses que todavía no llegan, sin nada en ninguna fila, no entran.
import { clave, limpio } from "../dominio/util.js";
import { TOTAL, ajenas } from "./hojas.js";
import { hereda } from "./origen.js";

export const POR_MES = ", con una fila por mes", MES = "Mes", CANTIDAD = "Cantidad";
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "se(?:p)?tiembre", "octubre", "noviembre", "diciembre"], CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "(?:set|sep)", "oct", "nov", "dic"];
const DICE = MESES.map((m, i) => new RegExp(`(^|[^a-z])(?:${m}|${CORTOS[i]})\\.?(?![a-z])`)), ANIO = /(?<!\d)((?:19|20)\d\d)(?!\d)/;
/** El mes que dice un encabezado: { mes: 1 a 12, anio o null, resto: lo demás }. null si no dice uno solo. */
export function mesEn(t) {
  const x = limpio(t), iso = /^(\d{4})-(\d{2})(-\d{2})?$/.exec(x), num = /^(0?[1-9]|1[0-2])[/-](\d{4})$/.exec(x); if (iso) return { mes: Number(iso[2]), anio: Number(iso[1]), resto: "" }; if (num) return { mes: Number(num[1]), anio: Number(num[2]), resto: "" };
  const k = clave(x), l = DICE.flatMap((r, i) => { const m = r.exec(k); return m ? [{ i, m }] : []; }); if (l.length !== 1 || k.length !== [...x].length) return null;
  const [{ i, m }] = l, desde = m.index + m[1].length, hasta = m.index + m[0].length, cola = /^[\s\-_/.']*(?:de\s+|del\s+)?((?:19|20)\d\d|\d\d)(?!\d)/.exec(k.slice(hasta)), anio = cola ? (cola[1].length === 2 ? 2000 + Number(cola[1]) : Number(cola[1])) : ANIO.exec(k) ? Number(ANIO.exec(k)[1]) : null;
  const resto = limpio(`${x.slice(0, desde)} ${x.slice(hasta + (cola ? cola[0].length : 0))}`.replace(/(?<!\d)(19|20)\d\d(?!\d)/, " ").replace(/^[\s\-_,.:/()]+|[\s\-_,.:/()]+$/g, "")).replace(/\s(de|en|del)$/i, "");
  return { mes: i + 1, anio, resto };
}
function leer(filas) {
  for (let i = 0; i < Math.min(15, filas.length); i++) {
    const f = filas[i], arriba = filas[i - 1] ?? []; let va = null;
    const encima = f.map((_, j) => { if (limpio(arriba[j])) { const m = mesEn(arriba[j]); va = m && !m.resto ? m : null; } return va; }), propios = f.map((x) => (limpio(x) ? mesEn(x) : null)), directos = propios.filter(Boolean).length;
    const columnas = f.map((x, j) => (directos > 1 ? propios[j] && { j, ...propios[j] } : limpio(x) && encima[j] ? { j, mes: encima[j].mes, anio: encima[j].anio, resto: TOTAL.test(clave(x)) ? null : limpio(x) } : null)).filter((c) => c && c.resto !== null);
    if (directos > 1 && columnas.filter((c) => limpio(arriba[c.j]) && !mesEn(arriba[c.j])).length > 1) return null; // ya hubo un encabezado: son fechas de los registros
    const meses = new Set(columnas.map((c) => `${c.anio}-${c.mes}`)), restos = new Set(columnas.map((c) => clave(c.resto)));
    if (meses.size > 1 && columnas.length >= meses.size && restos.size <= Math.max(1, columnas.length / 2) && f.some((x, j) => limpio(x) && !columnas.some((c) => c.j === j) && !TOTAL.test(clave(x)))) return { i, columnas };
  }
  return null;
}
/** Añade delante cada hoja con una fila por mes. La original sigue disponible. */
export function conColumnasPorMes(hojas, archivo = "") {
  return [...hojas.flatMap((h) => {
    const x = h.deHojas ? null : leer(h.filas); if (!x) return [];
    const { i, columnas } = x, titulos = h.filas.slice(0, i).map((f) => f.map(limpio).filter(Boolean)).filter((l) => l.length === 1 && !mesEn(l[0])?.mes).flat(), anios = new Set([...titulos, h.nombre, archivo].flatMap((t) => limpio(t).match(/(?<!\d)(19|20)\d\d(?!\d)/g) ?? [])), anio = anios.size === 1 ? Number([...anios][0]) : null;
    if (!anio && columnas.some((c) => !c.anio)) return [];
    const suyas = new Set(columnas.map((c) => c.j)), cab = h.filas[i], comunes = cab.map((_, j) => j).filter((j) => limpio(cab[j]) && !suyas.has(j) && !TOTAL.test(clave(cab[j]))), restos = [...new Map(columnas.map((c) => [clave(c.resto), c.resto]))];
    const cuerpo = h.filas.slice(i + 1), sobran = ajenas(cuerpo), filas = cuerpo.filter((f) => !sobran.has(f) && f.filter((y) => limpio(y)).length > 1 && !TOTAL.test(clave(f.find((y) => limpio(y)))));
    const de = new Map(); for (const c of columnas) { const k = `${c.anio ?? anio}-${String(c.mes).padStart(2, "0")}-01`; de.set(k, { ...de.get(k), [clave(c.resto)]: c.j }); }
    const meses = [...de].sort(([a], [b]) => (a < b ? -1 : 1)), con = meses.map(([, c]) => filas.some((f) => Object.values(c).some((j) => limpio(f[j])))), ultimo = con.lastIndexOf(true); if (ultimo < 0) return [];
    return [{ nombre: `${h.nombre}${POR_MES}`, porMes: true, deHojas: [h.nombre], filas: [...titulos.map((t) => [t]), [...comunes.map((j) => cab[j]), ...restos.map(([, t]) => t || CANTIDAD), MES], ...filas.flatMap((f) => meses.slice(0, ultimo + 1).map(([m, c]) => hereda([...comunes.map((j) => f[j] ?? ""), ...restos.map(([r]) => f[c[r]] ?? ""), m], f)))] }];
  }), ...hojas];
}
