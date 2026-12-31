// Un solo lugar para cada formato.
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];

export const hoyIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/** 2026-12-11 pasa a "11 dic 2026" */
export const fecha = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? ""); return m ? `${Number(m[3])} ${MESES[Number(m[2]) - 1]} ${m[1]}` : ""; };
/** El día, en la hora de este equipo, de un momento con hora. "2026-12-12T01:00:00Z" en Lima es "11 dic 2026". */
export const dia = (momento) => { const d = new Date(momento); return Number.isNaN(d.getTime()) ? "" : `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`; };
export const decimal = (x, n = 1) => (x === null || x === undefined ? "" : Number(x).toFixed(n));
/** Hasta n decimales, sin ceros al final */
export const corto = (x, n = 2) => String(Number(Number(x).toFixed(n)));
export const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const porcentaje = (n, total) => (total ? `${decimal((100 * n) / total)} %` : "");
