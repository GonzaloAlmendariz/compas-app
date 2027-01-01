// El gráfico de un cuadro del tablero. El mismo dibujo sirve en la pantalla y en la vista previa de una lámina; el archivo de PowerPoint lleva uno editable con los mismos datos.
import { COLOR as C, enGrafico, sobreTono } from "../../datos/ooxml.js";

const tinte = (h) => `var(--t-${h}, #${h})`, LETRA = 0.55; // ancho medio de una letra, respecto de su tamaño
const ancho = (t, s) => String(t).length * s * LETRA;
/** Parte un nombre en renglones de n letras, dos como máximo. Lo que no entra termina en puntos suspensivos y se lee completo al pasar el cursor. */
function enRenglones(texto, n, tope = 2) {
  const l = []; for (const p of String(texto).split(" ")) { const u = l.at(-1); if (u && `${u} ${p}`.length <= n) l[l.length - 1] = `${u} ${p}`; else l.push(p); }
  const r = l.length > tope ? [...l.slice(0, tope - 1), l.slice(tope - 1).join(" ")] : l; return r.map((x) => (x.length > n && n > 3 ? `${x.slice(0, Math.max(1, n - 1)).trimEnd()}\u2026` : x));
}
const T = ({ c = C.tinta, b, children, ...p }) => <text fill={tinte(c)} fontWeight={b ? 600 : 400} {...p}>{children}</text>;
/** Dónde va cada nombre de la leyenda: { claves: [{ n, x, r }], renglones }. */
function leyendaDe(nombres, w, t) { let x = 0, r = 0; const claves = nombres.map((n) => { const a = ancho(n, t) + t * 1.5; if (x && x + a > w) { x = 0; r++; } const c = { n, x, r }; x += a + t; return c; }); return { claves, renglones: r + 1 }; }
const CON_LEYENDA = (g) => g.filas[0].length > 2, RENGLON = 1.55;
/** Alto que pide un gráfico con un ancho dado. */
export function altoDe(g, w) {
  const n = g.filas.length - 1, k = g.filas[0].length - 1, t = g.t, pie = CON_LEYENDA(g) ? leyendaDe(g.filas[0].slice(1), w, t).renglones * t * RENGLON + t * 0.8 : 0;
  if (g.forma === "barras") return n * (k > 1 ? (g.encima ? t * 1.7 : t * 0.6) + k * t * 1.35 + 6 : g.encima ? t * 2.9 : t * 2.3) + pie;
  if (g.forma === "apiladas") return n * (n > 1 && g.encima ? t * 4.2 : t * 2.9) + pie;
  return 168 + pie;
}

/** @param g lo que recibe graficoSeries, más rotulos: textos en lugar de los números, y encima: el nombre va sobre su barra @param alPasar recibe la fila bajo el cursor, o null */
export function GraficoDeSeries({ g, w, h, k: escalaLetra = 1, elegida = null, alPasar }) {
  let baja = h;
  const [[, ...todas], ...filas] = g.filas, meta = g.meta ?? null, nombres = meta !== null && todas.at(-1) === "Meta" && todas.length > g.tonos.length ? todas.slice(0, -1) : todas, t = g.t * escalaLetra, k = nombres.length, n = filas.length, L = CON_LEYENDA(g) && k > 1 ? leyendaDe(nombres, w, t) : null, pie = L ? L.renglones * t * RENGLON + t * 0.8 : 0, H = h - pie, hay = (v) => typeof v === "number", cifra = (v, i, j) => g.rotulos?.[i]?.[j] ?? (hay(v) ? enGrafico(v, g.escala) : "Sin dato");
  const fondo = (i, x, y, a, b) => alPasar && <rect key={`f${i}`} x={x} y={y} width={a} height={b} fill="transparent" onPointerEnter={() => alPasar(i)} onPointerDown={() => alPasar(i)} />, tenue = (i) => (elegida !== null && elegida !== i ? 0.55 : 1);
  let dentro;
  if (g.forma === "barras" || g.forma === "apiladas") {
    const junta = g.forma === "apiladas", { maximo } = g.escala, minimo = Math.min(0, g.escala.minimo), encima = g.encima, sin = junta && n === 1 && filas[0][0] === "Total", natural = (altoDe({ ...g, t }, w) - pie) / n, paso = Math.min(H / n, natural); baja = Math.min(h, n * paso + pie);
    const mayor = Math.max(...filas.map((f, i) => Math.max(...f.slice(1, k + 1).map((v, j) => ancho(cifra(v, i, j), t))))), x0 = encima || sin ? 0 : Math.min(w * 0.4, Math.max(...filas.map((f) => ancho(f[0], t))) + 12), x1 = junta || (encima && k === 1) ? w : w - mayor - 8, largo = (v) => (Math.max(0, v - 0) / ((maximo - minimo) || 1)) * (x1 - x0), caben = Math.floor((encima ? w - (k === 1 && !junta ? mayor + 8 : 0) : x0 - 10) / (t * LETRA));
    dentro = filas.map(([nombre, ...v], i) => {
      const y = i * paso, arriba = encima && !sin ? t * 1.55 : 0, caja = paso - arriba - (encima ? t * 0.55 : t * 0.5), alto = junta ? Math.min(caja, t * 2.4) : Math.min(caja, k > 1 ? k * t * 1.5 : encima ? 10 : t * 1.5), y0 = encima ? y + arriba : y + (paso - alto) / 2, a = alto / k; let x = x0;
      const renglones = enRenglones(nombre, caben, encima ? 1 : 2);
      return <g key={i} opacity={tenue(i)}><title>{nombre}</title>{!sin && (encima ? <T x={0} y={y + t}>{renglones[0]}</T> : renglones.map((r, q) => <T key={q} x={x0 - 10} y={y0 + alto / 2 + t * (0.35 + (q - (renglones.length - 1) / 2) * 1.15)} textAnchor="end">{r}</T>))}
        {junta ? v.slice(0, k).map((p, j) => { const q = ((p ?? 0) / 100) * (w - x0), xi = x; x += q; return q > 0 && <g key={j}><rect x={xi} y={y0} width={Math.max(0.5, q - 2)} height={alto} rx={2} fill={tinte(g.tonos[j])} />{q > t * 2.6 && <T x={xi + q / 2 - 1} y={y0 + alto / 2 + t * 0.35} textAnchor="middle" c={sobreTono(g.tonos[j])}>{enGrafico(p, g.escala)}</T>}</g>; })
          : v.slice(0, k).map((p, j) => <g key={j}>{encima && k === 1 && <rect x={0} y={y0} width={w} height={alto} rx={3} fill="var(--superficie-2, #E7E9F1)" />}{hay(p) && p > 0 && <rect x={x0} y={y0 + j * a} width={Math.max(1, largo(p))} height={Math.max(2, a - (k > 1 ? 2 : 0))} rx={3} fill={tinte(g.mayor > p ? C.marca3 : g.tonos[j])} />}{encima && k === 1 ? <T x={w} y={y + t} textAnchor="end" b>{cifra(p, i, j)}</T> : <T x={x0 + (hay(p) ? largo(p) : 0) + 6} y={y0 + j * a + a / 2 + t * 0.35} b={k === 1}>{cifra(p, i, j)}</T>}</g>)}{fondo(i, 0, y, w, paso)}</g>;
    });
  } else {
    const una = k === 1, linea = g.forma === "linea", sinEje = una && !linea && g.escala.minimo === 0 && meta === null, { minimo } = g.escala, maximo = sinEje ? Math.max(...filas.map((f) => f[1] ?? 0)) || 1 : g.escala.maximo, ejes = [minimo, (minimo + maximo) / 2, maximo].map((v) => String(Number(v.toFixed(2)))), x0 = sinEje ? 0 : Math.max(...ejes.map((x) => ancho(x, t))) + 8, finX = w - (meta !== null ? ancho("Meta", t) + 8 : 0), paso = (finX - x0) / n, caben = Math.max(3, Math.floor(paso / (t * LETRA))), corto = filas.every((f) => String(f[0]).length <= caben), dos = !corto && !linea && n <= 8, salto = corto || dos ? 1 : Math.ceil(n / Math.max(1, Math.floor((finX - x0) / (Math.max(...filas.map((f) => ancho(f[0], t))) + t)))), piso = H - t * (dos ? 2.9 : 1.8), tope = t * 1.7, y = (v) => piso - ((v - minimo) / (maximo - minimo || 1)) * (piso - tope), centro = (i) => x0 + paso * (i + 0.5), cero = y(Math.max(minimo, Math.min(maximo, 0))), a = Math.min(una ? (w > 620 ? 64 : 44) : 30, (paso * 0.72) / k), va = (i) => (una ? cadaCuanto(i, n, paso, Math.max(...filas.map((f, q) => ancho(cifra(f[1], q, 0), t)))) : a >= t * 2.2);
    dentro = <>
      {sinEje ? <path d={`M0 ${piso}H${w}`} stroke={tinte(C.linea)} /> : ejes.map((e, q) => <g key={q}><path d={`M${x0} ${y(Number(e))}H${finX}`} stroke={tinte(C.linea)} /><T x={x0 - 8} y={y(Number(e)) + t * 0.35} textAnchor="end" c={C.tinta3}>{e}</T></g>)}
      {meta !== null && meta >= minimo && meta <= maximo && <><path d={`M${x0} ${y(meta)}H${finX}`} stroke={tinte(C.tinta2)} strokeWidth="1.5" strokeDasharray="6 4" /><T x={finX + 6} y={y(meta) + t * 0.35} c={C.tinta2}>Meta</T></>}
      {elegida !== null && filas[elegida] && linea && <path d={`M${centro(elegida)} ${tope}V${piso}`} stroke={tinte("7D8296")} />}
      {filas.map((f, i) => (i % salto === (n - 1) % salto) && (dos ? enRenglones(f[0], caben) : [f[0]]).map((r, q) => <T key={`${i}-${q}`} x={centro(i)} y={piso + t * (1.35 + q * 1.15)} textAnchor="middle" c={C.tinta2}>{r}</T>))}
      {!linea && filas.map((f, i) => <g key={i} opacity={tenue(i)}>{f.slice(1, k + 1).map((v, j) => { const x = centro(i) - (a * k) / 2 + j * a; return hay(v) && <g key={j}><rect x={x + (una ? 0 : 1)} y={Math.min(y(v), cero)} width={Math.max(1, a - (una ? 0 : 2))} height={Math.max(v ? 1.5 : 0, Math.abs(cero - y(v)))} rx={Math.min(3, a / 4)} fill={tinte(una && (g.nuevos || g.mayor > v || (g.ultima && i < n - 1)) ? C.marca3 : g.tonos[j])} />{g.nuevos?.[i] > 0 && <rect x={x} y={y(v)} width={a} height={Math.max(1.5, cero - y(Math.min(v, g.nuevos[i]) + Math.min(0, minimo)))} rx={Math.min(3, a / 4)} fill={tinte(g.tonos[j])} />}{va(i) && <T x={x + a / 2} y={Math.min(y(v), cero) - t * 0.4} textAnchor="middle" stroke="var(--halo, #fff)" strokeWidth="3" paintOrder="stroke" b={una && (!g.ultima || i === n - 1)}>{una ? cifra(v, i, j) : enGrafico(v, g.escala)}</T>}</g>; })}</g>)}
      {linea && nombres.map((_, j) => { const tramos = [[]]; filas.forEach((f, i) => (hay(f[j + 1]) ? tramos.at(-1).push(`${centro(i)},${y(f[j + 1])}`) : tramos.push([]))); return <g key={j}>{tramos.filter((l) => l.length > 1).map((l) => <polyline key={l[0]} points={l.join(" ")} fill="none" stroke={tinte(g.tonos[j])} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />)}{filas.map((f, i) => hay(f[j + 1]) && <g key={i}><circle cx={centro(i)} cy={y(f[j + 1])} r={elegida === i ? 6 : n > 30 ? 2.5 : 4.5} fill={tinte(g.tonos[j])} stroke="var(--halo, #fff)" strokeWidth="2" />{una && va(i) && <T x={centro(i)} y={y(f[1]) + (meta !== null && Math.abs(y(f[1]) - t * 1.15 - y(meta)) < t * 0.8 ? t * 1.7 : -t * 0.8)} textAnchor="middle" b stroke="var(--halo, #fff)" strokeWidth="3" paintOrder="stroke">{cifra(f[1], i, 0)}</T>}</g>)}</g>; })}
      {filas.map((_, i) => fondo(i, x0 + paso * i, 0, paso, H))}
    </>;
  }
  return <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} fontSize={t} style={{ fontFamily: "var(--i-letra, inherit)", display: "block", overflow: "visible" }} onPointerLeave={alPasar && (() => alPasar(null))}>{dentro}
    {L && L.claves.map(({ n: nombre, x, r }, j) => { const y = baja - pie + t * 1.5 + r * t * RENGLON; return <g key={nombre}><rect x={x} y={y - t * 0.75} width={t * 0.8} height={t * 0.8} rx={2} fill={tinte(g.tonos[j])} /><T x={x + t * 1.2} y={y} c={C.tinta2}>{nombre}</T></g>; })}</svg>;
}
/** Con cifras más anchas que su columna, se escriben solo algunas, contadas desde la última. */
const cadaCuanto = (i, n, paso, a) => { const s = Math.max(1, Math.ceil((a + 6) / paso)); return (n - 1 - i) % s === 0; };
