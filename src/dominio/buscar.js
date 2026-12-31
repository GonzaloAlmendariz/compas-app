// Buscador de la app. Funciones puras, sin interfaz.
// entrada = { id, tipo, texto, detalle?, alias?: [texto], ir: [vista, elemento], elegido? }
import { clave } from "./util.js";

/** Distancia de edición, hasta un máximo. Sirve para una letra de más, de menos o cambiada, o dos vecinas invertidas. */
function distancia(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let antes = null, fila = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const otra = [i];
    for (let j = 1; j <= b.length; j++) {
      otra[j] = Math.min(fila[j] + 1, otra[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (antes && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) otra[j] = Math.min(otra[j], antes[j - 2] + 1);
    }
    antes = fila; fila = otra;
  }
  return fila[b.length];
}
const palabras = (t) => t.split(/[^\p{L}\d]+/u).filter(Boolean);

/** 0 si no corresponde. Más alto, más cerca de lo escrito. */
function puntaje(en, t, partes) {
  const n = clave(en.texto), otros = (en.alias ?? []).map(clave);
  if (n === t || otros.includes(t)) return 6;
  if (n.startsWith(t)) return 5;
  if (partes.every((p) => palabras(n).some((w) => w.startsWith(p)))) return 4;
  if (otros.some((o) => partes.every((p) => palabras(o).some((w) => w.startsWith(p))))) return 3;
  return t.length > 2 && (n.includes(t) || otros.some((o) => o.includes(t))) ? 2 : 0;
}

/** { filas, cercanas }: cercanas es true si nada coincide y se muestra lo más parecido. */
export function buscar(entradas, texto, limite = 12) {
  const t = clave(texto), partes = palabras(t);
  if (!partes.length) return { filas: entradas.filter((x) => x.inicial).slice(0, limite), cercanas: false };
  const van = entradas.map((x, i) => ({ x, i, p: puntaje(x, t, partes) })).filter((y) => y.p).sort((a, b) => b.p - a.p || a.i - b.i);
  if (van.length) return { filas: van.slice(0, limite).map((y) => y.x), cercanas: false };
  // Un código o un número parecido es otro registro: no se propone
  const largas = partes.filter((p) => p.length > 3 && !/\d/.test(p));
  if (!largas.length) return { filas: [], cercanas: false };
  const cerca = entradas.filter((x) => !x.exacta).map((x, i) => { const w = [x.texto, ...(x.alias ?? [])].flatMap((s) => palabras(clave(s))); return { x, i, d: largas.reduce((s, p) => { const max = p.length > 6 ? 2 : 1; return s + Math.min(...w.map((q) => distancia(p, q.length > p.length + max ? q.slice(0, p.length) : q, max)), max + 1) - (max + 1); }, 0) }; });
  return { filas: cerca.filter((y) => y.d < 0).sort((a, b) => a.d - b.d || a.i - b.i).slice(0, 5).map((y) => y.x), cercanas: true };
}
