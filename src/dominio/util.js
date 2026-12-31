// Funciones puras que comparten las reglas.

/** Texto sin espacios sobrantes. null y undefined pasan a "". */
export const limpio = (v) => (v === null || v === undefined ? "" : String(v).replace(/\s+/g, " ").trim());

/** Con la primera letra en mayúscula, también si el texto lleva una marca de traducción delante. */
export const mayuscula = (t) => t.replace(/^[\uE000\uE002]?\p{L}/u, (x) => x.toUpperCase());

/** Forma comparable: sin tildes, sin mayúsculas y sin signos al borde. */
export const clave = (v) =>
  limpio(v)
    .normalize("NFD")
    .replace(/[\u0300-\u036f\uE000-\uE002]/g, "") // las tildes, y las marcas de un texto que se va a traducir
    .toLowerCase();

/** Un texto y sus traducciones: Kobo puede exportar en cualquiera de los idiomas del formulario. */
export const enIdiomas = (x, campo) => [x?.[campo], ...Object.values(x?.idiomas ?? {}).map((l) => l[campo]?.texto)].filter((t) => limpio(t));

/** Redondeo a n decimales que no falla con 1.005 ni con sumas de 0.1. */
export const redondear = (x, n = 1) => {
  const f = 10 ** n;
  return (Math.sign(x) * Math.round(Math.abs(x) * f + 1e-7)) / f || 0;
};

/** Número escrito con punto o con coma decimal. Devuelve null si no es un número. */
export const numero = (v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const t = limpio(v).replace(",", ".");
  return /^[-+]?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
};

export const suma = (lista, f = (x) => x) => lista.reduce((s, x) => s + f(x), 0);

/** Fecha en formato AAAA-MM-DD, o "" si no se reconoce. */
export const fechaIso = (v) => {
  const t = limpio(v);
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) {
    const d = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (d) m = [0, d[3], d[2].padStart(2, "0"), d[1].padStart(2, "0")];
  }
  if (!m) return "";
  const [a, b, c] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(Date.UTC(a, b - 1, c));
  return f.getUTCFullYear() === a && f.getUTCMonth() === b - 1 && f.getUTCDate() === c
    ? `${m[1]}-${m[2]}-${m[3]}`
    : "";
};

/** Identificador corto a partir de un texto. */
export const idDesde = (texto, usados = []) => {
  const base = clave(texto).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 32) || "x";
  let id = base;
  for (let i = 2; usados.includes(id); i++) id = `${base}_${i}`;
  return id;
};

const COMPARADOR = new Intl.Collator("es", { numeric: true });
/** Orden de nombres como los lee una persona: "Zona 2" va antes que "Zona 10". */
export const porNombre = (a, b) => COMPARADOR.compare(a, b);
/** Plural de una palabra. Vale como propuesta: quien usa la app lo puede corregir. */
export const plural = (t) => (/[aeiouáéó]$/i.test(t) ? `${t}s` : /z$/i.test(t) ? `${t.slice(0, -1)}ces` : /s$/i.test(t) ? t : /[áéíóú]n$/i.test(t) ? `${t.slice(0, -2)}${"aeiou"["áéíóú".indexOf(t.at(-2).toLowerCase())]}nes` : /joven$/i.test(t) ? `${t.slice(0, -4)}óvenes` : `${t}es`);
