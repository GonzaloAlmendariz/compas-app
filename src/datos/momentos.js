// Las formas de nombrar una medición en una hoja: "LB", "pre", "final", "2024".
import { MEDICIONES, medicionDe, nombreMedicion } from "../dominio/medicion/estandar.js";
import { clave, limpio } from "../dominio/util.js";
import { DE_TABLA } from "./al-lado.js";
import { DE_HOJA } from "./hojas.js";

const DICHO = [["base", /\b(linea (de )?base|linea basal|baseline|lb|ex ante|pre|antes|inicial|inicio)\b/], ["cierre", /\b((linea (de )?)?(cierre|salida|final)|endline|lf|ex post|post|despues)\b/], ["seguimiento", /\b(seguimiento( \d)?|midline|intermedi[ao])\b/], ["", /\b(19|20)\d\d\b/]];
/** El momento que nombra un encabezado y lo que queda sin él: { momento: "Línea base", resto: "tratamiento del agua" }. Un año se deja como está. */
export function momentoEn(t) {
  const signos = (x) => x.replace(/[_\-./(),:;[\]|]/g, " "), original = signos(limpio(t).normalize("NFC")), k = [...original].map((c) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() || " ").join(""); // k va letra a letra con el original
  const dichos = DICHO.flatMap(([id, r]) => { const x = r.exec(k); return x ? [{ id, x: x[0], i: x.index }] : []; }), l = dichos.length > 1 ? dichos.filter((x) => x.id) : dichos; if (l.length !== 1) return null; // en "Línea base 2024" manda la medición
  const [{ id, x, i }] = l, m = id && (medicionDe(x) ?? (id === "seguimiento" ? "seguimiento" : id)), letras = [...original];
  const resto = limpio(limpio([...letras.slice(0, i), " ", ...letras.slice(i + x.length)].join("").replace(id ? /(?<!\d)(19|20)\d\d(?!\d)/ : /$^/, " ")).replace(/^(del|de|en|la|al) (?=\S)|(?<=\S) (en|del|de|la|el|al)$/gi, ""));
  return { momento: m ? nombreMedicion(m) : x, resto };
}
/** La medición que nombra una celda completa, también abreviada o con su año. undefined si es solo un año o no es una medición. */
export const medicionDicha = (x) => { const m = medicionDe(x); if (m) return m; const y = momentoEn(x); return y && !/\p{L}/u.test(y.resto) ? medicionDe(y.momento) : undefined; };
/** La medición que dice el nombre de una hoja del libro: "LF" o "Cierre 2026". "" si no dice. */
export const medicionDeHoja = (h) => (h.deHojas ? "" : medicionDicha(h.nombre) ?? "");
const DE_MOMENTO = /\b(medicion|momento|ronda|etapa|periodo|fase|visita|levantamiento|encuesta|ano|corte)\b/;
/** La columna que separa los registros de un mismo caso: "Momento" con "LB" y "Final", o "Año" con 2024 y 2026. Con un año, la medición la elige la persona. @returns { columna, valor } o null */
export function corteQueRepite(hoja, codigo) {
  const [cab, ...filas] = hoja.filas, deHojas = [DE_HOJA, DE_TABLA]; if (codigo === undefined) return null;
  const codigos = filas.map((f) => clave(f[codigo])).filter(Boolean), distintos = new Set(codigos).size; if (distintos === codigos.length) return null;
  const casiTodos = codigos.length >= distintos * 1.5; // dos hojas con los mismos casos son dos mediciones. Con pocos casos en común, son dos lugares con algún repetido
  const orden = (v) => { const i = MEDICIONES.findIndex((m) => m.id === medicionDicha(v)); return i < 0 ? 99 : i; };
  const p = hoja.partes.find(({ columna, valores }) => { const j = cab.indexOf(columna), dichas = valores.map(medicionDicha), claves = filas.filter((f) => limpio(f[codigo])).map((f) => `${clave(f[codigo])}|${clave(f[j])}`);
    return (DE_MOMENTO.test(clave(columna)) || (deHojas.includes(columna) && (casiTodos || dichas.every(Boolean)))) && new Set(claves).size === claves.length && (deHojas.includes(columna) || dichas.every((m) => !m) || (dichas.every(Boolean) && new Set(dichas).size === dichas.length)); });
  return p ? { columna: p.columna, valor: [...p.valores].sort((a, b) => orden(a) - orden(b) || (clave(a) < clave(b) ? -1 : 1))[0] } : null;
}
