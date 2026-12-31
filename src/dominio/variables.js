// Variables para un programa estadístico: nombres que aceptan SPSS, Stata y R, y valores numéricos con su rótulo.
const RESERVADOS = new Set("all and by eq ge gt le lt ne not or to with if in using byte int long float double if else repeat while function for next break true false null na inf nan".split(" "));
/** Da nombres que empiezan con letra, de hasta 32 caracteres y sin repetirse, tampoco en mayúsculas. */
export function nombrador() {
  const usados = new Set();
  return (texto) => {
    const s = String(texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w]+/g, "_").replace(/_+$/, ""), base = (/^[a-z]/i.test(s) && !RESERVADOS.has(s.toLowerCase()) ? s : `v_${s}`).slice(0, 32); let n = base;
    for (let k = 2; usados.has(n.toLowerCase()); k++) n = `${base.slice(0, 31 - String(k).length)}_${k}`;
    usados.add(n.toLowerCase()); return n;
  };
}
export const SI_NO = [[0, "No"], [1, "Sí"]], numerados = (l) => l.map((t, k) => [k + 1, t]), lugarEn = (l, x) => { const k = l.indexOf(x); return k < 0 ? null : k + 1; };
/** Reúne columnas { valor(fila) } y arma { variables, filas } como las pide escribirSav(). */
export function columnasDeBase() {
  const l = [], nombrar = nombrador();
  return { poner: (nombre, etiqueta, valor, mas = {}) => l.push({ nombre: nombrar(nombre), etiqueta, tipo: "numero", medida: "nominal", decimales: 0, valores: [], ...mas, valor }), armar: (filas) => ({ variables: l.map(({ valor, ...c }) => c), filas: filas.map((f) => l.map((c) => c.valor(f))) }) };
}
