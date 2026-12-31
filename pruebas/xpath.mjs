// Evalúa las expresiones de un XLSForm como lo hace el formulario en el equipo de campo, sin usar el código de la app.
// Un dato en blanco es "". Comparado con un número da falso, y sumado o dividido da NaN.
const TOKEN = /\s*(?:(\$\{[^}]+\})|('[^']*'|"[^"]*")|(\d+(?:\.\d+)?)|(!=|>=|<=|[=<>+*(),.]|-(?=\s|\$|\(|\d))|([a-z][a-z-]*))/y;
// Una fecha es su texto AAAA-MM-DD y, como número, los días desde 1970.
const FECHA = /^\d{4}-\d{2}-\d{2}$/, PARTE = { "%Y": [0, 4], "%m": [5, 7], "%d": [8, 10] };
const num = (x) => (typeof x === "boolean" ? Number(x) : typeof x === "number" ? x : String(x).trim() === "" ? NaN : FECHA.test(x) ? Date.parse(x) / 864e5 : Number(x)), si = (x) => (typeof x === "number" ? Boolean(x) : typeof x === "string" ? x !== "" : x);
/** @param leer función que da la respuesta de una pregunta, o la lista de respuestas si se repite. @param propia la respuesta que revisa una restricción */
export function evaluar(texto, leer, propia = "") {
  const t = []; TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < texto.trimEnd().length) { const m = TOKEN.exec(texto); if (!m) throw new Error(`No se entiende: ${texto}`); t.push(m[1] ? { v: m[1].slice(2, -1) } : m[2] ? { s: m[2].slice(1, -1) } : m[3] ? { n: Number(m[3]) } : { o: m[4] ?? m[5] }); }
  let i = 0; const es = (...o) => o.includes(t[i]?.o) && t[i++].o, pide = (o) => { if (!es(o)) throw new Error(`Falta "${o}" en ${texto}`); };
  const nivel = (abajo, ops, f) => () => { let a = abajo(), o; while ((o = es(...ops))) a = f(o, a, abajo()); return a; };
  const F = { int: (x) => Math.trunc(num(x)), if: (c, a, b) => (si(c) ? a : b), not: (x) => !si(x), selected: (x, y) => String(x).split(" ").includes(y), "count-selected": (x) => String(x).split(" ").filter(Boolean).length, number: num, round: (x, c) => Number(num(x).toFixed(c)), date: (x) => x, "decimal-date-time": num, "format-date": (x, f) => String(x).slice(...PARTE[f]), sum: (l) => l.reduce((a, b) => a + num(b), 0) };
  const uno = () => {
    const x = t[i++]; if (!x) throw new Error(`Termina antes: ${texto}`);
    if ("v" in x) return leer(x.v); if ("s" in x) return x.s; if ("n" in x) return x.n; if (x.o === ".") return propia; if (x.o === "-") return -num(uno());
    if (x.o === "(") { const y = o(); pide(")"); return y; }
    if (!F[x.o]) throw new Error(`Sin función ${x.o}`); pide("("); const args = [o()]; while (es(",")) args.push(o()); pide(")"); return F[x.o](...args);
  };
  const por = nivel(uno, ["*", "div"], (p, a, b) => (p === "*" ? num(a) * num(b) : num(a) / num(b))), mas = nivel(por, ["+", "-"], (p, a, b) => (p === "+" ? num(a) + num(b) : num(a) - num(b)));
  const orden = nivel(mas, [">=", "<=", ">", "<"], (p, a, b) => ({ ">=": num(a) >= num(b), "<=": num(a) <= num(b), ">": num(a) > num(b), "<": num(a) < num(b) })[p]);
  const igual = nivel(orden, ["=", "!="], (p, a, b) => { const y = typeof a === "number" || typeof b === "number" ? num(a) === num(b) : String(a) === String(b); return p === "=" ? y : !y; });
  const y = nivel(igual, ["and"], (_, a, b) => si(a) && si(b)), o = nivel(y, ["or"], (_, a, b) => si(a) || si(b)), r = o();
  if (i < t.length) throw new Error(`Sobra texto en ${texto}`); return r;
}
