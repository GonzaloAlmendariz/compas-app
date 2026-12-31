// Dónde va cada grupo de un lienzo y por dónde pasan sus flechas. Funciones puras, en pixeles.
//
// grupos: [{ id, cabeza: alto de su título (0 si no tiene), nodos: [id] }], en el orden en que se leen.
// aristas: [{ id, de, a }], de un nodo o un grupo a otro. Las que salen del mismo nodo comparten el camino hasta donde se separan.
export const M = { ancho: 248, alto: 60, aire: 10, borde: 14, columna: 620, carril: 9, separa: 28, entra: 18, sale: 42 };

/** Coloca los grupos en columnas, de arriba abajo y de izquierda a derecha. Un grupo que la persona movió queda donde lo dejó. @param movidos { grupo: { x, y } } */
export function ubicar(grupos, aristas, movidos = {}) {
  const de = new Map(grupos.flatMap((g) => [[g.id, g], ...g.nodos.map((n) => [n, g])])), validas = aristas.filter((a) => de.has(a.de) && de.has(a.a) && a.de !== a.a);
  // Carriles dentro de un grupo: dos flechas de distinto origen que se cruzan en altura no comparten carril
  const interno = new Map(), dentro = new Map();
  for (const g of grupos) {
    const lista = g.nodos.map((n, k) => { const van = validas.filter((a) => a.de === n && g.nodos.includes(a.a)).map((a) => g.nodos.indexOf(a.a)); return van.length ? { n, de: Math.min(k, ...van), a: Math.max(k, ...van) } : null; }).filter(Boolean).sort((x, y) => x.a - x.de - (y.a - y.de)), carriles = [];
    for (const x of lista) { let k = carriles.findIndex((l) => l.every((y) => x.a < y.de || x.de > y.a)); if (k < 0) k = carriles.push([]) - 1; carriles[k].push(x); interno.set(x.n, k); }
    dentro.set(g.id, carriles.length);
  }
  const alto = (g) => g.cabeza + g.nodos.length * (M.alto + M.aire) - (g.nodos.length ? M.aire : 0) + (g.cabeza && g.nodos.length ? M.borde : 0), ancho = (g) => M.ancho + (g.cabeza ? 2 * M.borde : 0) + (dentro.get(g.id) ? M.carril * dentro.get(g.id) + 6 : 0);
  // Columnas: un grupo más entra debajo del anterior mientras no pase del alto de la columna más alta
  const tope = Math.max(M.columna, ...grupos.map(alto)), columnas = [];
  for (const g of grupos.filter((x) => !movidos[x.id])) { const c = columnas.at(-1); if (c && c.alto + M.separa + alto(g) <= tope) { c.alto += M.separa + alto(g); c.grupos.push(g); } else columnas.push({ alto: alto(g), grupos: [g] }); }
  const donde = new Map(columnas.flatMap((c, k) => c.grupos.map((g) => [g.id, k]))), salen = columnas.map(() => new Set()), entran = columnas.map(() => new Set());
  for (const a of validas) { const g = de.get(a.de), h = de.get(a.a), p = donde.get(g.id), q = donde.get(h.id); if (g === h) continue; if (p !== undefined) salen[p].add(a.de); if (q !== undefined && q !== p && q !== p + 1) entran[q].add(a.de); }
  const cajas = new Map(), nodos = new Map(); let x = 0;
  const poner = (g, gx, gy) => { cajas.set(g.id, { x: gx, y: gy, w: ancho(g), h: alto(g) }); g.nodos.forEach((n, k) => nodos.set(n, { x: gx + (g.cabeza ? M.borde : 0), y: gy + g.cabeza + k * (M.alto + M.aire), w: M.ancho, h: M.alto })); };
  columnas.forEach((c, k) => {
    x += k ? 2 * M.separa + M.carril * (salen[k - 1].size + entran[k].size) : 0; let y = 0;
    for (const g of c.grupos) { poner(g, x, y); y += alto(g) + M.separa; }
    c.x = x; c.w = Math.max(...c.grupos.map(ancho)); x += c.w;
  });
  for (const g of grupos) if (movidos[g.id]) poner(g, movidos[g.id].x, movidos[g.id].y);
  // Lo que se rodea: cada columna, y cada grupo movido por su cuenta
  const unidad = new Map(), unidades = [...columnas.map((c) => ({ x: c.x, w: c.w, cajas: c.grupos.map((g) => cajas.get(g.id)), ids: c.grupos.map((g) => g.id) })), ...grupos.filter((g) => movidos[g.id]).map((g) => ({ x: cajas.get(g.id).x, w: cajas.get(g.id).w, cajas: [cajas.get(g.id)], ids: [g.id] }))];
  for (const u of unidades) for (const id of u.ids) unidad.set(id, u);
  return { cajas, nodos, rutas: trazar({ validas, de, cajas, nodos, unidad, unidades, interno }), ...marco([...cajas.values()]) };
}
/** El rectángulo que encierra a otros. */
export function marco(cajas) {
  if (!cajas.length) return { caja: { x: 0, y: 0, w: 1, h: 1 } };
  const x = Math.min(...cajas.map((c) => c.x)), y = Math.min(...cajas.map((c) => c.y));
  return { caja: { x, y, w: Math.max(...cajas.map((c) => c.x + c.w)) - x, h: Math.max(...cajas.map((c) => c.y + c.h)) - y } };
}

function trazar({ validas, de, cajas, nodos, unidad, unidades, interno }) {
  const sitio = (a) => { const n = nodos.get(a.de) ?? cajas.get(a.de), g = cajas.get(a.a), d = nodos.get(a.a) ?? { x: g.x, y: g.y, w: g.w, h: de.get(a.a).cabeza || M.alto }; return { n, d, u: unidad.get(de.get(a.de).id), v: unidad.get(de.get(a.a).id), y1: nodos.has(a.de) ? n.y + M.sale : n.y + n.h / 2, y2: nodos.has(a.a) ? d.y + M.entra : d.y + d.h / 2 }; };
  const casos = validas.map((a) => {
    const s = sitio(a), adentro = de.get(a.de) === de.get(a.a), x1 = s.u.x + s.u.w, x2 = s.d.x;
    if (adentro) return { a, ...s, caso: "dentro" };
    if (s.u === s.v) return { a, ...s, caso: "columna" };
    const libre = x2 - x1 >= M.separa && !unidades.some((u) => u !== s.u && u !== s.v && u.x < x2 && u.x + u.w > x1 && u.cajas.some((c) => s.y2 > c.y - 8 && s.y2 < c.y + c.h + 8));
    return { a, ...s, caso: libre ? "directo" : "arriba" };
  });
  // Cada origen tiene su carril al salir de su columna, y otro al llegar si rodeó por arriba. El de más abajo sale más cerca: así se cruzan menos
  const turno = (lista, clave) => { const m = new Map(); for (const c of lista) { const u = clave(c); if (!m.has(u)) m.set(u, []); if (!m.get(u).includes(c.a.de)) m.get(u).push(c.a.de); } return (c) => m.get(clave(c)).indexOf(c.a.de); };
  const fuera = casos.filter((c) => c.caso !== "dentro").sort((p, q) => q.y1 - p.y1), sale = turno(fuera, (c) => c.u), rodean = fuera.filter((c) => c.caso === "arriba"), entra = turno([...rodean].sort((p, q) => q.n.x - p.n.x || p.y1 - q.y1), (c) => c.v), nivel = turno([...rodean].sort((p, q) => q.n.x - p.n.x || p.y1 - q.y1), () => "");
  return new Map(casos.map((c) => {
    const { a, n, d, u, v, y1, y2 } = c, x0 = n.x + n.w, borde = u.x + u.w, fin = d.x + d.w;
    if (c.caso === "dentro") { const x = x0 + 14 + M.carril * interno.get(a.de); return [a.id, [[x0, y1], [x, y1], [x, y2], [x0, y2]]]; }
    const x = borde + 14 + M.carril * sale(c);
    if (c.caso === "columna") return [a.id, [[x0, y1], [x, y1], [x, y2], [fin, y2]]];
    if (c.caso === "directo") return [a.id, [[x0, y1], [x, y1], [x, y2], [d.x, y2]]];
    const xe = Math.min(d.x, v.x) - 16 - M.carril * entra(c), pasa = unidades.filter((w) => w.x < Math.max(x, xe, borde) && w.x + w.w > Math.min(x, xe, v.x)), techo = Math.min(...[...pasa, v].flatMap((w) => w.cajas.map((z) => z.y))) - 20 - M.carril * nivel(c);
    return [a.id, [[x0, y1], [x, y1], [x, techo], [xe, techo], [xe, y2], [d.x, y2]]];
  }));
}

/** Los puntos de una ruta como camino SVG con esquinas redondeadas. */
export function enCurva(puntos, radio = 8) {
  const p = puntos.filter((q, k) => !k || Math.hypot(q[0] - puntos[k - 1][0], q[1] - puntos[k - 1][1]) > 0.5); let d = `M${p[0].join(" ")}`;
  for (let k = 1; k < p.length - 1; k++) {
    const [a, b, c] = [p[k - 1], p[k], p[k + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lb = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(radio, la / 2, lb / 2);
    d += `L${b.map((n, i) => n + ((a[i] - n) / la) * r).join(" ")}Q${b.join(" ")} ${b.map((n, i) => n + ((c[i] - n) / lb) * r).join(" ")}`;
  }
  return `${d}L${p.at(-1).join(" ")}`;
}
