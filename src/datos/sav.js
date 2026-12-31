// Escribe un archivo de SPSS (.sav) sin comprimir, en UTF-8, con etiquetas de variables y de valores. También lo abren Stata, R y PSPP.
// El formato no tiene documentación oficial. Se siguió la que publica PSPP, y se comprueba con otro lector: ReadStat.
const PERDIDO = -Number.MAX_VALUE, MAX_TEXTO = 255, MAX_VARIABLE = 255, MAX_VALOR = 120, utf8 = new TextEncoder();
/** Los bytes de un texto, sin partir una letra al cortarlo. */
function cortar(texto, max) { let b = utf8.encode(String(texto ?? "")); if (b.length <= max) return b; let n = max; while (n && (b[n] & 0xc0) === 0x80) n--; return b.subarray(0, n); }

/** Bytes que crecen. */
function rollo() {
  let b = new Uint8Array(1 << 16), v = new DataView(b.buffer), n = 0;
  const lugar = (k) => { if (n + k <= b.length) return; const x = new Uint8Array(Math.max(b.length * 2, n + k)); x.set(b); b = x; v = new DataView(b.buffer); };
  const bytes = (x, largo = x.length, relleno = 32) => { lugar(largo); b.fill(relleno, n, n + largo); b.set(x.subarray(0, largo), n); n += largo; };
  return { bytes, texto: (t, largo) => bytes(cortar(t, largo), largo), i32: (...l) => l.forEach((x) => { lugar(4); v.setInt32(n, x, true); n += 4; }), f64: (...l) => l.forEach((x) => { lugar(8); v.setFloat64(n, x, true); n += 8; }), fin: () => b.slice(0, n) };
}

/**
 * @param base { variables: [{ nombre, etiqueta, tipo, medida, decimales, valores }], filas } como la da baseEstadistica()
 * @param x { titulo, fecha: Date }
 */
export function escribirSav({ variables, filas }, { titulo = "", fecha = new Date() } = {}) {
  const w = rollo(), cols = variables.map((v, k) => {
    const textos = v.tipo === "texto" ? filas.map((f) => cortar(f[k], MAX_TEXTO)) : null, ancho = textos ? textos.reduce((n, t) => Math.max(n, t.length), 1) : 0;
    return { ...v, k, textos, ancho, casilleros: textos ? Math.ceil(ancho / 8) : 1, corto: `V${String(k + 1).padStart(5, "0")}` };
  });
  const total = cols.reduce((n, c) => n + c.casilleros, 0), dos = (n) => String(n).padStart(2, "0"), MES = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  w.texto("$FL2", 4); w.texto("@(#) SPSS DATA FILE Compas", 60); w.i32(2, total, 0, 0, filas.length); w.f64(100);
  w.texto(`${dos(fecha.getDate())} ${MES[fecha.getMonth()]} ${dos(fecha.getFullYear() % 100)}`, 9); w.texto([fecha.getHours(), fecha.getMinutes(), fecha.getSeconds()].map(dos).join(":"), 8); w.texto(titulo, 64); w.bytes(new Uint8Array(3), 3, 0);
  let casillero = 1;
  for (const c of cols) {
    const formato = c.ancho ? (1 << 16) | (c.ancho << 8) : (5 << 16) | ((c.decimales ? 10 : 8) << 8) | (c.decimales || 0), etiqueta = cortar(c.etiqueta, MAX_VARIABLE); c.desde = casillero; casillero += c.casilleros;
    w.i32(2, c.ancho, etiqueta.length ? 1 : 0, 0, formato, formato); w.texto(c.corto, 8);
    if (etiqueta.length) { w.i32(etiqueta.length); w.bytes(etiqueta, Math.ceil(etiqueta.length / 4) * 4); }
    for (let j = 1; j < c.casilleros; j++) { w.i32(2, -1, 0, 0, 0, 0); w.texto("", 8); } // cada 8 bytes de un texto ocupan un lugar en el diccionario
  }
  for (const c of cols) if (c.valores?.length && !c.ancho) {
    w.i32(3, c.valores.length);
    for (const [n, t] of c.valores) { const b = cortar(t, MAX_VALOR); w.f64(n); w.bytes(Uint8Array.of(b.length)); w.bytes(b, Math.ceil((b.length + 1) / 8) * 8 - 1); }
    w.i32(4, 1, c.desde);
  }
  w.i32(7, 3, 4, 8, 1, 0, 0, -1, 1, 1, 2, 65001); w.i32(7, 4, 8, 3); w.f64(PERDIDO, Number.MAX_VALUE, -1.7976931348623155e308);
  w.i32(7, 11, 4, cols.length * 3); for (const c of cols) w.i32(c.medida === "escala" ? 3 : 1, Math.min(40, Math.max(10, c.ancho)), c.ancho ? 0 : 1);
  const nombres = utf8.encode(cols.map((c) => `${c.corto}=${c.nombre}`).join("\t")); w.i32(7, 13, 1, nombres.length); w.bytes(nombres);
  w.i32(7, 20, 1, 5); w.texto("UTF-8", 5); w.i32(999, 0);
  for (let i = 0; i < filas.length; i++) for (const c of cols) { if (c.ancho) w.bytes(c.textos[i], c.casilleros * 8); else { const x = filas[i][c.k]; w.f64(typeof x === "number" && Number.isFinite(x) ? x : PERDIDO); } }
  return w.fin();
}
