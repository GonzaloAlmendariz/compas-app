// Fechas y tiempo entre dos fechas. Funciones puras.
//
// Una fecha se guarda como un número de días, el mismo que usa Excel: el 1 de enero de 2024 es 45292. Así tiene límites, se compara y se resta como un número.
// El tiempo se cuenta en días, o en meses o años cumplidos: del 31 de enero al 28 de febrero no hay un mes cumplido.
import { fechaIso, limpio } from "../util.js";

const DIA = 86400000, CERO = 25569, MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
const NOMBRES = { sep: 8, jan: 0, apr: 3, aug: 7, dec: 11, ...Object.fromEntries(MESES.map((m, k) => [m, k])) };
export const aSerie = (iso) => (iso ? Math.round(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DIA) + CERO : null);
export const deSerie = (n) => (Number.isFinite(n) ? new Date((n - CERO) * DIA).toISOString().slice(0, 10) : "");
const partes = (n) => deSerie(n).split("-").map(Number);
/** "4 mar 2019". */
export const fechaEnTexto = (n) => { if (!Number.isFinite(n)) return ""; const [a, m, d] = partes(n); return `${d} ${MESES[m - 1]} ${a}`; };

const armar = (a, m, d) => aSerie(fechaIso(`${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`));
const CON_CIFRAS = /^(\d{1,2})\s*[/.\-\s]\s*(\d{1,2})\s*[/.\-\s]\s*(\d{2}|\d{4})(?:\s+\d{1,2}:.*)?$/;
/** En qué orden escribe una columna sus fechas: "mes" si alguna solo se entiende con el mes primero, "mezcla" si otra solo con el día, o "". Sin esto, "03/04/2019" en una columna con "03/25/2019" pasaría por el 3 de abril. */
export function ordenDeFechas(valores) {
  let mes = false, dia = false;
  for (const v of valores) { const x = CON_CIFRAS.exec(limpio(v)); if (!x) continue; if (x[1] > 12 && x[2] <= 12) dia = true; if (x[2] > 12 && x[1] <= 12) mes = true; }
  return mes ? (dia ? "mezcla" : "mes") : "";
}
/** Una fecha como llegó. { n } si se entiende, { propone, motivo } si hay que confirmarla, o null. Día, mes y año van en ese orden. @param orden el de su columna, según ordenDeFechas */
export function leerFecha(crudo, orden = "") {
  const t = limpio(crudo).toLowerCase();
  if (/^\d{4}-\d{2}-\d{2}([t\s].*)?$/.test(t)) { const n = aSerie(fechaIso(t)); return n === null ? null : { n }; }
  const x = CON_CIFRAS.exec(t), y = /^(\d{1,2})[\s/.\-]*(?:de\s+)?([a-záéíóú]{3,})\.?[\s/.\-]*(?:del?\s+)?(\d{4}|\d{2})$/.exec(t);
  if (y) { const m = NOMBRES[y[2].normalize("NFD").replace(/\p{M}/gu, "").slice(0, 3)], n = m === undefined ? null : armar(siglo(y[3]), m + 1, y[1]); return n === null ? null : y[3].length === 4 ? { n } : { propone: n, motivo: "El año viene con dos cifras" }; }
  if (!x) return null;
  const n = armar(siglo(x[3]), x[2], x[1]), alReves = n === null ? armar(siglo(x[3]), x[1], x[2]) : null;
  if (orden && n !== null && x[1] <= 12 && x[1] - x[2]) return orden === "mes" ? { propone: armar(siglo(x[3]), x[1], x[2]), motivo: "En esta columna el mes viene antes que el día" } : { propone: n, motivo: "La columna mezcla fechas con el día primero y con el mes primero" };
  if (n !== null) return x[3].length === 4 ? { n } : { propone: n, motivo: "El año viene con dos cifras" };
  return alReves === null ? null : { propone: alReves, motivo: "El mes viene antes que el día" };
}
/** "5 de agosto", sin el año: se propone solo si un único año cabe entre los límites de la pregunta. */
export function fechaSinAnio(crudo, minimo, maximo) {
  const y = /^(\d{1,2})[\s/.\-]*(?:de\s+)?([a-záéíóú]{3,})\.?$/.exec(limpio(crudo).toLowerCase()), m = y && NOMBRES[y[2].normalize("NFD").replace(/\p{M}/gu, "").slice(0, 3)]; if (!Number.isInteger(m) || !Number.isFinite(minimo) || !Number.isFinite(maximo)) return null;
  const [a, b] = [partes(minimo)[0], partes(maximo)[0]], l = Array.from({ length: Math.min(120, b - a + 1) }, (_, k) => a + k).map((x) => [x, armar(x, m + 1, y[1])]).filter(([, n]) => n !== null && n >= minimo && n <= maximo);
  return l.length === 1 ? { propone: l[0][1], motivo: `No trae el año. Entre los límites de la pregunta solo cabe ${l[0][0]}` } : null;
}
const siglo = (a) => (a.length === 4 ? a : String(Number(a) + (Number(a) > new Date().getUTCFullYear() % 100 ? 1900 : 2000)));

/** Unidades del tiempo entre dos fechas. */
export const TIEMPOS = { dias: "días", semanas: "semanas", meses: "meses", anos: "años" };
export const TIEMPO_EN_TEXTO = { dias: "días", semanas: "semanas cumplidas", meses: "meses cumplidos", anos: "años cumplidos" };
/** Tiempo de a hasta b, o null si b es anterior. */
export function tiempo(op, a, b) {
  if (b < a) return null;
  if (op === "dias") return b - a;
  if (op === "semanas") return Math.floor((b - a) / 7);
  const [x, y] = [partes(a), partes(b)], m = (y[0] - x[0]) * 12 + y[1] - x[1] - (y[2] < x[2] ? 1 : 0);
  return op === "meses" ? m : Math.floor(m / 12);
}
