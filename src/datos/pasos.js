// Una cuenta larga de un XLSForm ajeno, como "${vendido} div ${total} * 100", en operaciones de dos números: cada paso es un
// cálculo más. También la que va dentro de una condición: "${personas} div ${cuartos} > 3".
import { V, leerPuntos, partesDeSi, partir, pelar, separar, sinAdornos } from "./expresiones.js";

const PIEZA = /\s*(?:\$\{\s*([^}\s]+)\s*\}|(\d+(?:\.\d+)?)|(div(?![\w-])|[+*()]|-)|(number)\s*(?=\())/iy, NIVEL = { "+": 1, "-": 1, "*": 2, div: 2 };
/** Árbol { op, a, b } con hojas { v } o { n }. null si hay algo que no es una cuenta. */
function cuentaDe(t) {
  const l = []; PIEZA.lastIndex = 0; const s = t.trim();
  while (PIEZA.lastIndex < s.length) { const m = PIEZA.exec(s); if (!m) return null; if (!m[4]) l.push(m[1] ? { v: m[1] } : m[2] ? { n: Number(m[2]) } : m[3].toLowerCase()); }
  let i = 0; const hoja = () => { const x = l[i++]; if (x === "(") { const y = suma(1); return l[i++] === ")" ? y : null; } return typeof x === "object" ? x : null; };
  const suma = (nivel) => { let a = nivel === 3 ? hoja() : suma(nivel + 1); while (a && NIVEL[l[i]] === nivel) { const op = l[i++], b = suma(nivel + 1); a = b && { op, a, b }; } return a; };
  const x = suma(1); return i === l.length ? x : null;
}
const usan = (x) => (x.v ? [x.v] : x.op ? [...usan(x.a), ...usan(x.b)] : []), veces = (x) => (x.op ? 1 + veces(x.a) + veces(x.b) : 0);
/** Suma con pesos, como "0.4 * ${a} + 0.6 * ${b}", o su promedio: entra como un total. */
const ponderada = (x) => { if (x?.op === "div" && x.b.n > 0) { const w = ponderada(x.a); return w && Math.abs(w - x.b.n) < 1e-6 ? w : 0; } const t = (y) => (y.op === "+" ? [...t(y.a), ...t(y.b)] : [y]), l = x?.op === "+" ? t(x).map((y) => (y.v ? [y.v, 1] : y.op === "*" && (y.a.v ?? y.b.v) && (y.a.n ?? y.b.n) > 0 ? [y.a.v ?? y.b.v, y.a.n ?? y.b.n] : null)) : []; return l.length > 1 && l.every(Boolean) && new Set(l.map(([v]) => v)).size === l.length ? l.reduce((s, [, w]) => s + w, 0) : 0; };
const escrito = (x) => (x.v ? `\${${x.v}}` : String(x.n));
const DIVIDE = /(!=|>=|<=|=|>|<)/;
/** Parte "cuenta > 3" en sus dos lados, fuera de paréntesis. */
function lados(t) { for (const s of [">=", "<=", "!=", ">", "<", "="]) { const p = separarPor(t, s); if (p) return { a: p[0], op: s, b: p[1] }; } return null; }
function separarPor(t, s) { let n = 0, c = ""; for (let i = 0; i < t.length; i++) { const x = t[i]; if (c) { if (x === c) c = ""; } else if (x === "'" || x === '"') c = x; else if (x === "(") n++; else if (x === ")") n--; else if (!n && t.startsWith(s, i)) return [t.slice(0, i).trim(), t.slice(i + s.length).trim()]; } return null; }

/** @param listas opciones de cada lista, para contar las marcadas @param texto rótulo de una fila @returns las filas con los pasos que hicieron falta */
export function enPasos(filas, listas, texto) {
  const nombres = new Set(filas.map((f) => f.name?.toLowerCase())), numeros = new Set(filas.filter((f) => /^(integer|decimal|range)$/i.test(f.type)).map((f) => f.name)), varias = new Map(filas.map((f) => [f, /^select_multiple\s+(\S+)/i.exec(f.type)]).filter(([, m]) => m && listas[m[1]]).map(([f, m]) => [f.name, { f, l: listas[m[1]] }]));
  for (const f of filas) if (/^calculate$/i.test(f.type) && new RegExp(`^sum\\s*\\(\\s*${V}\\s*\\)$`, "i").test(pelar(f.calculation ?? ""))) numeros.add(f.name);
  const out = [], hechos = new Map(); let repite = 0;
  const nuevo = (base) => { let n = 1; while (nombres.has(`${base}_${n}`.toLowerCase())) n++; nombres.add(`${base}_${n}`.toLowerCase()); return `${base}_${n}`; };
  const anadir = (calculation, f, rotulo) => { if (hechos.has(calculation)) return hechos.get(calculation); const name = nuevo(`${f.name}_paso`); out.push({ type: "calculate", name, label: rotulo, calculation, esPaso: true }); hechos.set(calculation, name); numeros.add(name); return name; };
  const marcadas = (n) => varias.get(n)?.l.map((o) => `if(selected(\${${n}}, '${o.original}'), 1, 0)`).join(" + "), cuentaMarcadas = (t) => { const m = new RegExp(`^count-selected\\s*\\(\\s*${V}\\s*\\)$`, "i").exec(pelar(t)); return m && varias.get(m[1])?.l.length > 1 ? m[1] : null; };
  /** Una cuenta en una sola operación, con sus pasos ya añadidos. null si no se puede. */
  const reducir = (x, f, rotulo) => {
    if (!x.op) return x; const a = reducir(x.a, f, rotulo), b = reducir(x.b, f, rotulo); if (!a || !b) return null;
    if (a.n !== undefined && (b.n !== undefined || /^(-|div)$/.test(x.op))) return null; // Compás no parte de un número fijo para restar o dividir
    return { v: anadir(a.n !== undefined ? `${escrito(b)} ${x.op} ${escrito(a)}` : `${escrito(a)} ${x.op} ${escrito(b)}`, f, rotulo) };
  };
  const sirve = (x) => x && usan(x).length > 0 && usan(x).every((n) => numeros.has(n)), puede = (x) => !x.op || (puede(x.a) && puede(x.b) && !(x.a.n !== undefined && (x.b.n !== undefined || /^(-|div)$/.test(x.op))));
  const enCondicion = (t, f, rotulo) => {
    const s = pelar(t); for (const y of ["or", "and"]) { const p = partir(s, y); if (p.length > 1) { const l = p.map((x) => enCondicion(x, f, rotulo)); return l.every((x, k) => x === p[k]) ? t : l.map((x) => `(${x})`).join(` ${y} `); } }
    const n = /^not\s*(\(.*\))$/is.exec(s); if (n) { const d = pelar(n[1]), x = enCondicion(d, f, rotulo); return x === d ? t : `not(${x})`; }
    const c = DIVIDE.test(s) && lados(s); if (!c) return t; const m = cuentaMarcadas(c.a), fijo = /^\d+(?:\.\d+)?$/.test(c.b); if (m && fijo) return `\${${anadir(marcadas(m), f, `Cuántas marcó en "${texto(varias.get(m).f)}"`)}} ${c.op} ${c.b}`;
    const a = cuentaDe(c.a), b = cuentaDe(c.b); if (!a || !b || c.op === "!=") return t; const x = fijo ? a : { op: "-", a, b }; if (!sirve(x) || !veces(x) || !puede(x)) return t; // "${gasto} > ${ingreso}" es una resta mayor que cero
    return `\${${reducir(x, f, rotulo).v}} ${c.op} ${fijo ? c.b : 0}`;
  };
  const enSi = (t, f, rotulo) => { const p = partesDeSi(t); if (!p) return t; const l = [enCondicion(p[0], f, rotulo), enSi(p[1], f, rotulo), enSi(p[2], f, rotulo)]; return l.every((x, k) => x === p[k]) ? t : `if(${l.join(", ")})`; };
  // Los puntos de cada respuesta, o un 1 y 0, en su propio cálculo: van a la suma que los junta
  const sueltos = new Map(filas.filter((f) => /^calculate$/i.test(f.type) && f.calculation).map((f) => [f.name, sinAdornos(f.calculation)]).filter(([, t]) => { const p = partesDeSi(t); return leerPuntos(t) || (p && /^['"]?1['"]?$/.test(pelar(p[1])) && /^['"]?0['"]?$/.test(pelar(p[2]))); })), juntados = new Set();
  const juntar = (t) => {
    const s = pelar(t), entre = /^(\(.*\))(\s*div\s*\d+(?:\.\d+)?)$/s.exec(s), cuerpo = entre ? pelar(entre[1]) : s, l = separar(cuerpo, "+"), pares = l.map((x) => { const p = separar(pelar(x), "*"), k = p.length === 2 ? p.findIndex((y) => /^\d+(\.\d+)?$/.test(y)) : -1; return k < 0 ? [x, ""] : [p[1 - k], `${p[k]} * `]; }), n = pares.map(([x]) => new RegExp(`^${V}$`).exec(sinAdornos(x))?.[1]); if (l.length < 2 || !n.every(Boolean) || !n.some((x) => sueltos.has(x))) return t;
    n.filter((x) => sueltos.has(x)).forEach((x) => juntados.add(x)); const y = n.map((x, k) => `${pares[k][1]}${sueltos.get(x) ?? `\${${x}}`}`).join(" + "); return entre ? `(${y})${entre[2]}` : y;
  };
  for (const f of filas) {
    if (/^begin[ _]repeat/i.test(f.type)) repite++; if (/^end[ _]repeat/i.test(f.type)) repite--;
    const y = { ...f }; if (repite) { out.push(y); continue; } const rotulo = texto(f) || f.name;
    if (f.relevant) y.relevant = enCondicion(f.relevant, f, `Cuenta para "${rotulo}"`);
    if (/^calculate$/i.test(f.type) && f.calculation) {
      const con = juntar(f.calculation); if (con !== f.calculation) { y.calculation = con; numeros.add(f.name); out.push(y); continue; }
      const m = cuentaMarcadas(f.calculation), redondo = /^round\s*(\(.*\))$/is.exec(pelar(f.calculation)), args = redondo && separar(pelar(redondo[1]), ","), espera = !redondo && partesDeSi(f.calculation), si = espera && /^(''|"")$/.test(pelar(espera[2])), cuerpo = args?.length === 2 ? args[0] : si ? espera[1] : f.calculation, x = cuentaDe(cuerpo);
      if (m) { y.calculation = marcadas(m); numeros.add(f.name); }
      else if (sirve(x)) { const suma = /^[^*]*$/.test(cuerpo) && !/\bdiv\b|-/.test(cuerpo) && usan(x).length === veces(x) + 1; // una suma sola entra como total
        if (veces(x) > 1 && !suma && !ponderada(x) && puede(x)) { const paso = (z) => reducir(z, f, `${rotulo}, paso`), a = paso(x.a), b = paso(x.b), t = a.n !== undefined ? `${escrito(b)} ${x.op} ${escrito(a)}` : `${escrito(a)} ${x.op} ${escrito(b)}`; y.calculation = args?.length === 2 ? `round(${t}, ${args[1]})` : si ? `if(${espera[0]}, ${t}, '')` : t; }
        numeros.add(f.name); }
      else y.calculation = enSi(f.calculation, f, `Cuenta para "${rotulo}"`);
    }
    out.push(y);
  }
  for (const f of out) if (juntados.has(f.name)) f.juntado = "si";
  return out;
}

const PARTE = new RegExp(`\\bsum\\s*\\(\\s*${V}\\s*\\)|\\bcount\\s*\\(\\s*${V}\\s*(\\[[^[\\]]*\\])?\\s*\\)`, "gi");
/** "sum(${ingreso}) div ${personas}": el resumen de lo que se repite pasa a su propio cálculo, y la cuenta lo usa. "count(${persona})" es la pregunta que dice cuántas veces. esResumen: si toda la cuenta ya es un resumen. */
export function conResumenes(filas, esResumen, texto) {
  const nombres = new Set(filas.map((f) => f.name?.toLowerCase())), dentro = new Map(), veces = new Map(), pila = [];
  for (const f of filas) { if (/^begin[ _]repeat/i.test(f.type)) { pila.push(f.name); veces.set(f.name, new RegExp(`^${V}$`).exec((f.repeat_count ?? "").trim())?.[1]); } else if (/^end[ _]repeat/i.test(f.type)) pila.pop(); else if (pila.length && f.name) dentro.set(f.name, pila.at(-1)); }
  const hechos = new Map(); let n = 0;
  return filas.flatMap((f) => {
    if (/^begin[ _]repeat/i.test(f.type)) n++; if (/^end[ _]repeat/i.test(f.type)) n--;
    if (n || !/^calculate$/i.test(f.type) || !f.calculation || esResumen(f.calculation)) return [f];
    const pasos = [], calculation = f.calculation.replace(PARTE, (t, x, g, si) => {
      if (g && !si) return veces.get(g) ? `\${${veces.get(g)}}` : t; if (x ? !dentro.has(x) : !veces.has(g)) return t;
      if (si && pelar(f.calculation) === t.trim()) return t; // ya es solo eso
      if (!hechos.has(t)) { let k = 1; while (nombres.has(`${f.name}_resumen_${k}`.toLowerCase())) k++; const name = `${f.name}_resumen_${k}`; nombres.add(name.toLowerCase()); hechos.set(t, name); pasos.push({ type: "calculate", name, label: `${texto(f) || f.name}, resumen`, calculation: t, esPaso: true }); }
      return `\${${hechos.get(t)}}`;
    });
    return [...pasos, calculation === f.calculation ? f : { ...f, calculation }];
  });
}
const CUENTA = new RegExp(`^count\\s*\\(\\s*${V}\\s*\\[(.*)\\]\\s*\\)$`, "is");
/** "count(${persona}[${edad} < 5])" cuenta dentro de lo que se repite: se escribe como un 1 o 0 en cada vuelta y su suma. */
export function conCuentas(filas) {
  const nombres = new Set(filas.map((f) => f.name?.toLowerCase())), grupos = new Map(), pila = [], dentro = new Map(), cambia = new Map();
  for (const f of filas) { if (/^begin[ _]repeat/i.test(f.type)) { pila.push(f.name); grupos.set(f.name, new Set()); } else if (/^end[ _]repeat/i.test(f.type)) pila.pop(); else if (pila.length === 1 && f.name) grupos.get(pila[0]).add(f.name); }
  for (const f of filas) {
    if (!/^calculate$/i.test(f.type) || !f.calculation) continue; const c = CUENTA.exec(sinAdornos(f.calculation)), g = c?.[1]; if (!grupos.has(g) || grupos.get(g).has(f.name)) continue;
    // Dentro de los corchetes el nombre puede ir solo, como "edad < 5" o "./edad < 5"
    const propias = grupos.get(g), cond = c[2].split(/('[^']*'|"[^"]*")/).map((x, k) => (k % 2 ? x : x.replace(/\$\{[^}]*\}|(?:\.\/)?[A-Za-z_][\w.-]*/g, (y) => { const n = y.replace(/^\.\//, ""); return propias.has(n) ? `\${${n}}` : y; }))).join("");
    if (/[[\]]/.test(cond)) continue; let n = `${f.name}_cada`, k = 2; while (nombres.has(n.toLowerCase())) n = `${f.name}_cada_${k++}`; nombres.add(n.toLowerCase());
    dentro.set(g, [...(dentro.get(g) ?? []), { type: "calculate", name: n, calculation: `if(${cond}, 1, 0)`, interna: true }]); cambia.set(f, `sum(\${${n}})`);
  }
  const abiertos = []; return !cambia.size ? filas : filas.flatMap((f) => { if (/^begin[ _]repeat/i.test(f.type)) abiertos.push(f.name); if (/^end[ _]repeat/i.test(f.type)) return [...(dentro.get(abiertos.pop()) ?? []), f]; return [cambia.has(f) ? { ...f, calculation: cambia.get(f) } : f]; });
}

/** Un cálculo puede estar antes que las preguntas que usa. Aquí va después de la última, sin salir del grupo con condición ni de la repetición en que está. */
export function despuesDeLoQueUsan(filas) {
  let out = filas;
  for (let vez = 0; vez < 5; vez++) {
    const lugar = new Map(), pila = [], fijo = () => pila.findLast((g) => g.fijo)?.k ?? -1; let cambio = false;
    out.forEach((f, k) => { const t = f.type.toLowerCase(), abre = /^begin[ _](group|repeat)/.exec(t); if (abre) pila.push({ k, fijo: abre[1] === "repeat" || Boolean(f.relevant), repite: abre[1] === "repeat" }); else if (/^end[ _](group|repeat)/.test(t)) { const g = pila.pop(); if (g?.repite) for (const x of lugar.values()) if (x.k > g.k) Object.assign(x, { tras: k, en: fijo() }); } else if (f.name) lugar.set(f.name, { k, tras: k, en: fijo() }); });
    const mueve = new Map(); for (const [k, f] of out.entries()) { const aqui = lugar.get(f.name); if (!/^calculate$/i.test(f.type) || !f.calculation || aqui?.k !== k || aqui.tras !== k) continue; const usa = [...`${f.calculation} ${f.relevant ?? ""}`.matchAll(/\$\{\s*([^}\s]+)\s*\}/g)].filter((m) => m[1] !== f.name).map((m) => lugar.get(m[1])).filter(Boolean), ultimo = usa.reduce((a, x) => (x.tras > a.tras ? x : a), { tras: -1 }); if (ultimo.tras > k && ultimo.en === aqui.en) { mueve.set(k, ultimo.tras); cambio = true; } }
    if (!cambio) break; out = out.flatMap((f, k) => [...(mueve.has(k) ? [] : [f]), ...[...mueve].filter(([, a]) => a === k).map(([de]) => out[de])]);
  }
  return out;
}
