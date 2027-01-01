// Encuentra dónde empieza la tabla en una hoja con títulos encima, celdas de encabezado vacías y filas de totales.
import { clave, enIdiomas, limpio } from "../dominio/util.js";
import { medicionDe } from "../dominio/medicion/estandar.js";
import { hereda } from "./origen.js";

const letra = (i) => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const llenas = (f) => f.filter((x) => limpio(x)).length;
export const TOTAL = /^(sub)?total(es)?\b|^(suma|promedio)( total| general)?:?$/;

/** Los nombres de las variables, para reconocerlos al inicio de un título. */
export const nombresDe = (e) => e.variables.map((v) => clave(v.nombre)).filter(Boolean);

const MENORES = new Set(["del", "los", "las", "por", "para", "con", "que", "una", "uno"]);
/** Las palabras que distinguen un nombre: sin tildes, sin plurales y sin "de" ni "por". */
export const palabras = (t) => clave(t).split(/[^\p{L}\d]+/u).filter((x) => x.length > 2 && !MENORES.has(x)).map((x) => x.replace(/(?<=[^aeiou])es$|s$/, ""));
/** Un nombre más corto que dice parte de otro: "Litros" en "Litros al día". */
export const dentro = (a, b) => a.some((x) => x.length > 3) && a.every((x) => b.includes(x));

/** Cuenta las celdas que nombran una variable del estándar, por completo o en parte. */
const queNombran = (e) => { const nombra = nombraUna(e); return (f) => f.filter(nombra).length; };
/** Dice si un texto nombra una variable del estándar. */
export function nombraUna(e) {
  const nombres = new Set(e.variables.flatMap((v) => [v.id, v.nombre, ...enIdiomas(v, "pregunta")]).map(clave).filter(Boolean)), partes = e.variables.map((v) => palabras(v.nombre));
  return (x) => { const k = clave(x), u = k.split("/").at(-1); return Boolean(k) && (nombres.has(k) || nombres.has(u) || partes.some((w) => dentro(palabras(u), w))); };
}
/** Fila que hace de encabezado: la que nombra más variables del estándar. Si ninguna, la primera tan ancha como la tabla. */
export function filaDeEncabezado(e, filas) {
  const primeras = filas.slice(0, 20), hallados = queNombran(e);
  const mejor = primeras.map((f, i) => ({ i, n: hallados(f) })).sort((a, b) => b.n - a.n || a.i - b.i)[0];
  if (mejor?.n >= 2) return mejor.i;
  // El ancho usual de la tabla: la mediana de celdas llenas. Un título ocupa una o dos
  const anchos = filas.slice(0, 200).map(llenas).filter(Boolean).sort((a, b) => a - b), ancho = anchos[Math.floor(anchos.length / 2)] ?? 0;
  const i = primeras.findIndex((f) => llenas(f) >= Math.max(1, ancho * 0.7) && f.filter((x) => typeof x === "string" && limpio(x)).length >= llenas(f) * 0.6);
  return i < 0 ? Math.max(0, primeras.findIndex((f) => llenas(f))) : i;
}

const forma = (t) => limpio(t).replace(/\p{L}/gu, "A").replace(/\d+/g, "9");
/** Una hoja sin encabezados empieza con un registro: su primera fila se escribe como las de abajo. Se le ponen encima "Columna A", "Columna B", para no perderlo. */
export function conCabecera(e, h) {
  const i = filaDeEncabezado(e, h.filas), f = h.filas[i] ?? [], abajo = h.filas.slice(i + 1, i + 200).filter((x) => llenas(x) > 1); if (abajo.length < 2 || llenas(f) < 2 || queNombran(e)(f)) return h;
  const igual = (x, j) => { const l = abajo.map((y) => limpio(y[j])).filter(Boolean), t = limpio(x); return l.length > 0 && (/\d/.test(t) ? l.filter((y) => forma(y) === forma(t)).length >= l.length * 0.8 : l.some((y) => clave(y) === clave(t))); };
  const con = f.map((x, j) => [x, j]).filter(([x]) => limpio(x)), n = con.filter(([x, j]) => igual(x, j)).length;
  if (!igual(...con[0]) || n < con.length * 0.6) return h;
  return { ...h, sinCabecera: true, ...(h.escondidas && { escondidas: h.escondidas.map((x) => (x >= i ? x + 1 : x)) }), filas: [...h.filas.slice(0, i), Array.from({ length: Math.max(f.length, ...abajo.map((x) => x.length)) }, (_, j) => `Columna ${letra(j)}`), ...h.filas.slice(i)] };
}

export const DE_BLOQUE = "Título de cada bloque";
export const LUGAR = /^(region|provincia|distrito|comunidad|localidad|zona|sede|barrio|sector|cuenca|municipio|red|ugel|institucion|escuela|grupo)$/;
/** "DISTRITO: El Carmen" y "DISTRITO: Los Olivos" dicen de qué trata el título: { nombre: "Distrito", valor: (t) => "El Carmen" } */
function deQueTrata(titulos) {
  const partir = (t) => { const x = /^([^:]{3,40}?)\s*:\s*(\S.*)$/.exec(limpio(t)) ?? /^(\S+)\s+(\S.*)$/.exec(limpio(t)); return x && (limpio(t).includes(":") || LUGAR.test(clave(x[1]))) ? [x[1], x[2]] : null; };
  const p = titulos.map(partir), k = p[0] && clave(p[0][0]);
  return p.length > 1 && p.every((x) => x && clave(x[0]) === k) ? { nombre: p[0][0].charAt(0).toUpperCase() + p[0][0].slice(1).toLowerCase(), valor: (t) => partir(t)[1] } : null;
}
/** "RIBERA (2)" y "RIBERA (2 hogares)": el conteo no es parte del nombre. */
const sinConteo = (t) => limpio(t).replace(/\s*\((n\s*=\s*)?\d+[^)\d]*\)$/i, "");
/** Un reporte por bloques pone "REGIÓN RIBERA" en una fila sola y debajo sus registros. Ese título pasa a una columna. Devuelve null si la tabla no está armada así. */
function porBloques(cuerpo, quita) {
  const solo = (f) => (llenas(f) === 1 ? f.findIndex((x) => limpio(x)) : -1), j = cuerpo.length ? solo(cuerpo[0]) : -1, titulo = (f) => solo(f) === j && typeof f[j] === "string" && !/\d/.test(sinConteo(f[j])) && limpio(f[j]).length > 2 && !TOTAL.test(clave(f[j]));
  if (j < 0 || j > 1 || !titulo(cuerpo[0])) return null;
  const datos = cuerpo.filter((f) => llenas(f) > 1 && !TOTAL.test(clave(f.find((x) => limpio(x))))), con = datos.filter((f) => limpio(f[j]));
  if (datos.length < 2 || con.filter((f) => /\d/.test(limpio(f[j]))).length < con.length / 2) return null; // si esa columna guarda nombres, una fila sola puede ser un registro incompleto
  const nombre = (t) => { const k = clave(t), q = quita.find((x) => k.startsWith(`${x} `) || k.startsWith(`${x}:`)); return limpio(q ? limpio(t).slice(q.length).replace(/^\s*[:\-]\s*/, "") : t); };
  const abre = (f, i) => titulo(f) && cuerpo[i + 1] && !TOTAL.test(clave(cuerpo[i + 1].find((x) => limpio(x)))), titulos = cuerpo.filter(abre).map((f) => sinConteo(f[j])), tema = deQueTrata(titulos);
  let actual = ""; const filas = [];
  cuerpo.forEach((f, i) => { if (abre(f, i)) actual = tema ? tema.valor(sinConteo(f[j])) : nombre(sinConteo(f[j])); else filas.push([f, actual]); });
  return { filas, bloques: titulos.length, columna: tema?.nombre ?? DE_BLOQUE };
}

/** Una exportación de Kobo: cada fila es un envío completo. */
export const esEnvio = (cab) => cab.some((t) => ["_uuid", "_submission_time"].includes(limpio(t)));
/** Filas que no son registros porque su código no tiene la forma de los demás, "H-001": un segundo encabezado con los nombres en otro idioma, y las firmas o la leyenda que siguen a una fila en blanco. */
export function ajenas(filas, envios) {
  const con = filas.filter((f) => llenas(f)), n = Math.max(0, ...con.slice(0, 200).map((f) => f.length)), mixto = (t) => /\p{L}/u.test(t) && /\d/.test(t);
  for (let j = 0; j < n; j++) {
    const l = filas.map((f) => limpio(f[j])), cuenta = new Map(); for (const t of l) if (mixto(t)) cuenta.set(forma(t), (cuenta.get(forma(t)) ?? 0) + 1);
    const [k, veces] = [...cuenta].sort((a, b) => b[1] - a[1])[0] ?? [], i = l.findIndex((t) => forma(t) === k), u = l.findLastIndex((t) => forma(t) === k), dentro = l.slice(i, u + 1).filter((t, c) => t && llenas(filas[i + c]) > 1);
    if (!veces || veces < dentro.length * 0.8 || new Set(dentro.map(clave)).size < dentro.length * 0.3 || dentro.length < filas.slice(i, u + 1).filter((f) => llenas(f) > 1).length * 0.6) continue; // un código está en casi todas las filas; una respuesta como "op1", no siempre
    const siguen = filas.slice(u + 1), cola = siguen.slice(Math.max(0, siguen.findIndex((f) => !TOTAL.test(clave(f.find((x) => limpio(x))))))), pie = cola.length && !llenas(cola[0]) && cola.every((f) => !mixto(limpio(f[j])) && llenas(f) <= Math.max(2, n / 2)) ? cola.filter(llenas) : [];
    const nadieLoRepite = () => filas[0].every((x, c) => !limpio(x) || (!/\d/.test(limpio(x)) && filas.slice(1).every((f) => clave(f[c]) !== clave(x)))); // la segunda línea de un encabezado
    const unicos = new Set(dentro.map(clave)).size >= dentro.length * 0.8, otra = unicos && !envios && i === 1 && (l[0] ? veces > 2 && !/\d/.test(l[0]) && llenas(filas[0]) > n / 2 : veces > 5 && nadieLoRepite());
    return new Set([...(otra ? [filas[0]] : []), ...pie]);
  }
  return new Set();
}
/** Tabla desde su encabezado. Las columnas sin nombre toman su letra. nombres: los de las variables, para leer "Región Ribera" como "Ribera". */
export function tablaDesde(hoja, fila, { sinTotales = true, corte = null, nombres = [] } = {}) {
  // Un encabezado que se repite más abajo, como al imprimir o al pegar otra tabla debajo, no es un registro
  const rotulos = (hoja.filas[fila] ?? []).map(clave), otroEncabezado = (f) => llenas(f) > 1 && f.every((x, j) => !limpio(x) || clave(x) === rotulos[j]);
  const entero = hoja.filas.slice(fila + 1).filter((f) => f.some((x) => limpio(x)) && !otroEncabezado(f)), sobran = ajenas(hoja.filas.slice(fila + 1), esEnvio(hoja.filas[fila] ?? [])), bloques = porBloques(entero, nombres), m = bloques ? Math.max(hoja.filas[fila]?.length ?? 0, ...bloques.filas.map(([f]) => f.length)) : 0;
  const cuerpo = bloques ? bloques.filas.map(([f, t]) => (llenas(f) > 1 && !sobran.has(f) ? hereda([...Array.from({ length: m }, (_, j) => f[j] ?? ""), t], f) : f)) : entero, n = Math.max(hoja.filas[fila]?.length ?? 0, ...cuerpo.slice(0, 500).map((f) => f.length));
  const conDatos = (j) => cuerpo.some((f) => limpio(f[j]));
  const propio = (j) => limpio(hoja.filas[fila]?.[j]), arriba = hoja.filas[fila - 1] ?? [], repetidos = new Set((hoja.filas[fila] ?? []).map(limpio).filter((x, j, l) => x && l.indexOf(x) !== j));
  // Con dos niveles de encabezado, "Hombres" bajo "Docentes" y "Hombres" bajo "Alumnos" se distinguen por el de arriba
  const conSuperior = (j) => { const t = propio(j); if (!repetidos.has(t) || llenas(arriba) < 2) return t; let k = j; while (k >= 0 && !limpio(arriba[k])) k--; return k >= 0 && limpio(arriba[k]) !== t ? `${limpio(arriba[k])}, ${t}` : t; };
  const vistos = new Map(), cab = Array.from({ length: n }, (_, j) => {
    const t = (bloques && j === m ? bloques.columna : "") || conSuperior(j) || (conDatos(j) ? `Columna ${letra(j)}` : "");
    const veces = (vistos.get(t) ?? 0) + 1; vistos.set(t, veces);
    return t && veces > 1 ? `${t} (columna ${letra(j)})` : t; // dos encabezados iguales se distinguen por su columna
  });
  const aclara = (f) => f === cuerpo[0] && llenas(f) > 1 && f.every((x) => !limpio(x) || /^\(.*\)$/.test(limpio(x))); // "(nombre)", "(litros)" bajo el encabezado
  const esTotal = (f) => aclara(f) || sobran.has(f) || TOTAL.test(clave(f.find((x) => limpio(x)))) || (n > 2 && llenas(f) === 1 && /\S+ \S+ \S+/.test(limpio(f.find((x) => limpio(x))))), totales = cuerpo.filter(esTotal).length;
  const filas = sinTotales && totales ? cuerpo.filter((f) => !esTotal(f)) : cuerpo, k = corte ? cab.indexOf(corte.columna) : -1;
  return { nombre: hoja.nombre, filas: [cab, ...(k < 0 ? filas : filas.filter((f) => clave(f[k]) === clave(corte.valor)))], totales, ...(bloques && { bloques: bloques.bloques }), partes: partesDe(cab, filas) };
}
/** Columnas que parten la tabla en pocos conjuntos, como la medición, el año o el distrito. */
function partesDe(cab, filas) {
  if (filas.length < 4) return [];
  return cab.flatMap((columna, j) => {
    if (!columna || columna.startsWith("_")) return [];
    const v = new Map(); for (const f of filas) { const t = limpio(f[j]); if (t && !v.has(clave(t))) v.set(clave(t), t); if (v.size > 12) return []; }
    return v.size > 1 && v.size <= filas.length / 2 ? [{ columna, valores: [...v.values()] }] : [];
  });
}
/** La parte que corresponde a una medición, si una columna nombra al menos dos: "Línea base", "Cierre". */
export function corteDeMedicion(partes, mediciones) {
  const nombre = medicionDe, p = partes.find((x) => x.valores.every(nombre));
  return p ? { columna: p.columna, valor: [...p.valores].sort((a, b) => mediciones.findIndex((m) => m.id === nombre(a)) - mediciones.findIndex((m) => m.id === nombre(b)))[0] } : null;
}

/** Filas ocultas en Excel debajo del encabezado. En una hoja que se armó con otras se cuentan las de todas. */
export const filasOcultas = (h, fila, hojas) => (h.deHojas ? hojas.filter((x) => h.deHojas.includes(x.nombre)).reduce((s, x) => s + (x.escondidas?.length ?? 0), 0) : (h.escondidas ?? []).filter((i) => i > fila).length);
export const sinOcultas = (h) => { const x = new Set(h.escondidas); return { ...h, filas: h.filas.map((f, i) => (x.has(i) ? [] : f)) }; };
/** Hojas visibles con al menos dos filas llenas. Las ocultas solo si no hay otras. */
export const hojasConDatos = (hojas) => { const l = hojas.filter((h) => h.filas.filter((f) => f.some((x) => limpio(x))).length > 1), v = l.filter((h) => !h.oculta); return v.length ? v : l; };

export const DE_HOJA = "Nombre de la hoja";
/** Si varias hojas tienen los mismos encabezados, como una por distrito, añade delante todas unidas, con el nombre de cada hoja en una columna. */
export function conHojasUnidas(e, hojas) {
  const grupos = new Map();
  for (const h of hojas) {
    const i = filaDeEncabezado(e, h.filas), t = tablaDesde(h, i, { nombres: nombresDe(e) }), nombres = t.filas[0].filter(Boolean), k = nombres.map(clave).sort().join("|");
    if (nombres.length > 1 && t.filas.length > 1) grupos.set(k, [...(grupos.get(k) ?? []), { h, t }]);
  }
  const unidas = [...grupos.values()].filter((g) => g.length > 1).map((g) => {
    const cab = g[0].t.filas[0].filter(Boolean);
    return { nombre: g.length === 2 ? `${g[0].h.nombre} y ${g[1].h.nombre}, unidas` : `${g.length} hojas unidas`, deHojas: g.map((x) => x.h.nombre), filas: [[...cab, DE_HOJA], ...g.flatMap(({ h, t }) => { const lugar = cab.map((c) => t.filas[0].findIndex((x) => clave(x) === clave(c))); return t.filas.slice(1).map((f) => hereda([...lugar.map((j) => f[j] ?? ""), h.nombre], f)); })] };
  });
  return [...unidas, ...hojas];
}
export const GIRADA = ", con las filas como columnas";
/** Si los nombres de las variables están en una columna y cada registro ocupa la suya, añade delante la hoja girada. La original sigue disponible. */
export function conHojasGiradas(e, hojas) {
  const hallados = queNombran(e);
  const giradas = hojas.flatMap((h) => {
    const filas = h.filas.slice(0, 300), ancho = Math.max(0, ...filas.map((f) => f.length)); if (h.filas.length > 300 || ancho < 2 || filas.slice(0, 20).some((f) => hallados(f) > 1)) return [];
    const j = [0, 1, 2].map((k) => ({ k, n: hallados(filas.map((f) => f[k] ?? "")) })).sort((a, b) => b.n - a.n || a.k - b.k)[0]; if (j.n < 2) return [];
    return [{ nombre: `${h.nombre}${GIRADA}`, deHojas: h.deHojas ?? [h.nombre], filas: Array.from({ length: ancho - j.k }, (_, c) => filas.map((f) => f[c + j.k] ?? "")).filter((f, c) => !c || f.some((x) => limpio(x))) }];
  });
  return [...giradas, ...hojas];
}
/** La hoja que más se parece al estándar. Si empatan, la que tiene más filas. */
export function hojaDelEstandar(e, hojas) {
  const nombres = new Set(e.variables.flatMap((v) => [v.id, v.nombre, ...enIdiomas(v, "pregunta")]).map(clave).filter(Boolean));
  const n = (h) => new Set((h.filas[filaDeEncabezado(e, h.filas)] ?? []).map(clave).filter((k) => k && (nombres.has(k) || nombres.has(k.split("/").at(-1))))).size;
  const l = hojas.map((h, i) => ({ i, n: n(h), filas: h.filas.length })).sort((a, b) => b.n - a.n || b.filas - a.filas || a.i - b.i);
  return l[0].i;
}
