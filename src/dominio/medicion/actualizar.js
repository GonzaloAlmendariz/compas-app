// Cambia los datos de una fuente por los de un archivo más reciente y conserva las decisiones que siguen siendo válidas.
//
// 1. Dos filas son la misma si son idénticas o, si no, si tienen el mismo código. Con códigos repetidos se emparejan en orden. Si el archivo no trae código, también la que sigue en su lugar con más de la mitad de sus datos iguales.
// 2. Una decisión sobre una fila se conserva solo si el valor que llegó no cambió. Una equivalencia, mientras el valor siga apareciendo.
// 3. La elección de un repetido se retira si el registro elegido cambió o si llegó otro con el mismo código.
// 4. Las respuestas abiertas se reemplazan por las nuevas y no cuentan como cambio: ninguna decisión depende de ellas.
import { clave, limpio } from "../util.js";
import { ajustado } from "./ajustes.js";
import { esAuto, identificacion } from "./estandar.js";
import { leer } from "./ordenar.js";
import { PESO } from "./pesos.js";
import { claveTabla, repeticionDe, repeticionesDe } from "./repeticiones.js";

const dentroDe = (fila, v, k) => Object.values(fila).some((x) => Array.isArray(x) && x.some((y) => clave(y[v]) === k)); // lo que contestó un integrante
const texto = (x) => (Array.isArray(x) ? JSON.stringify(x) : limpio(x));
export function actualizarFuente(e, f, nueva) {
  const id = identificacion(e), codigo = (fila) => { const l = leer(id, ajustado(nueva.ajustes?.[id.id], id, fila[id.id])); return l.falta ? clave(fila[id.id]) : l.valor; };
  const vars = [...new Set([...Object.keys(f.columnas), ...Object.keys(nueva.columnas), ...repeticionesDe(e).map(claveTabla), PESO])], tablaDe = (v) => { const r = repeticionDe(e, e.variables.find((x) => x.id === v)?.resume?.grupo); return r && claveTabla(r); }, huella = (x) => JSON.stringify(vars.map((v) => texto(x[v])));
  const mapa = new Map(), usadas = new Set();
  const unir = (clavede) => {
    const libres = new Map();
    nueva.filas.forEach((x, i) => { if (usadas.has(i)) return; const k = clavede(x); if (!k) return; if (libres.has(k)) libres.get(k).push(i); else libres.set(k, [i]); });
    f.filas.forEach((x, i) => { if (mapa.has(i)) return; const j = libres.get(clavede(x))?.shift(); if (j !== undefined) { mapa.set(i, j); usadas.add(j); } });
  };
  // Un código que puso Compás no viene en el archivo: cada fila que sigue igual conserva el suyo y las nuevas siguen la cuenta
  const puesto = esAuto(id) && !f.transcripcion && !nueva.columnas[id.id];
  unir(huella); if (!puesto) unir(codigo);
  // Sin código en el archivo, una fila corregida sigue siendo la misma si está en su lugar, después de la misma fila, y conserva más de la mitad de lo que traía
  if (puesto) f.filas.forEach((x, i) => {
    if (mapa.has(i)) return; let p = i - 1; while (p >= 0 && !mapa.has(p)) p--;
    const j = p < 0 ? i : mapa.get(p) + i - p, y = nueva.filas[j]; if (!y || usadas.has(j)) return;
    const con = vars.filter((v) => v !== id.id && (texto(x[v]) || texto(y[v])));
    if (con.filter((v) => texto(x[v]) === texto(y[v])).length * 2 > con.length) { mapa.set(i, j); usadas.add(j); }
  });
  if (puesto) {
    let n = Math.max(0, ...f.filas.map((x) => Number(/-(\d+)$/.exec(limpio(x[id.id]))?.[1] ?? 0)));
    const de = new Map([...mapa].map(([i, j]) => [j, limpio(f.filas[i][id.id])])), raiz = f.id.toUpperCase().replace(/_/g, "-");
    nueva = { ...nueva, filas: nueva.filas.map((x, j) => ({ ...x, [id.id]: de.get(j) || `${raiz}-${++n}` })) };
  }
  const cambio = (i, v) => texto(f.filas[i][v]) !== texto(nueva.filas[mapa.get(i)][v]);
  const cambiadas = [...mapa.keys()].filter((i) => vars.some((v) => cambio(i, v))), nuevas = nueva.filas.map((_, i) => i).filter((i) => !usadas.has(i)), retiradas = f.filas.map((_, i) => i).filter((i) => !mapa.has(i));
  const valores = {}, repetidos = {}, perdidas = [];
  for (const [k, d] of Object.entries(e.valores)) {
    const [v, fuente] = k.split("|"), resto = k.slice(v.length + fuente.length + 2);
    if (fuente !== f.id) { valores[k] = d; continue; }
    if (resto.startsWith("=")) { if (nueva.filas.some((x) => clave(x[v]) === resto.slice(1) || dentroDe(x, v, resto.slice(1)))) valores[k] = d; else perdidas.push(k); continue; }
    const i = Number(resto.slice(1));
    if (mapa.has(i) && !cambio(i, v) && !(tablaDe(v) && cambio(i, tablaDe(v)))) valores[`${v}|${fuente}|${resto[0]}${mapa.get(i)}`] = d; else perdidas.push(k);
  }
  const codigosNuevos = new Set(nuevas.map((i) => codigo(nueva.filas[i])));
  for (const [k, d] of Object.entries(e.repetidos)) {
    const corte = d.registro.lastIndexOf(":"), suya = d.registro.slice(0, corte) === f.id, i = Number(d.registro.slice(corte + 1));
    if (codigosNuevos.has(k.slice(k.indexOf("|") + 1)) && k.startsWith(`${f.medicion}|`)) { perdidas.push(k); continue; }
    if (!suya) repetidos[k] = d;
    else if (mapa.has(i) && !vars.some((v) => cambio(i, v))) repetidos[k] = { ...d, registro: `${f.id}:${mapa.get(i)}` };
    else perdidas.push(k);
  }
  // Una contradicción que se dejó como estaba sigue a su fila. Su clave lleva los dos valores: si uno cambió, vuelve a Revisión
  const mantenidos = {}; for (const [k, d] of Object.entries(e.mantenidos ?? {})) {
    const [regla, r, ...x] = k.split("|"), corte = r.lastIndexOf(":"), i = Number(r.slice(corte + 1));
    if (r.slice(0, corte) !== f.id) mantenidos[k] = d; else if (mapa.has(i)) mantenidos[[regla, `${f.id}:${mapa.get(i)}`, ...x].join("|")] = d; else perdidas.push(k);
  }
  const propias = (o) => Object.keys(o).filter((k) => k.split("|")[1] === f.id).length;
  return {
    fuentes: e.fuentes.map((x) => (x === f ? { ...f, archivo: nueva.archivo, cargada: nueva.cargada, corte: nueva.corte, columnas: nueva.columnas, fijos: nueva.fijos, ajustes: nueva.ajustes, lugar: nueva.lugar, pesos: nueva.pesos, sinConsentimiento: nueva.sinConsentimiento, escritas: nueva.escritas, filas: nueva.filas } : x)), valores, repetidos, mantenidos,
    resumen: { nuevas: nuevas.length, cambiadas: cambiadas.length, iguales: mapa.size - cambiadas.length, retiradas: retiradas.length, conservadas: propias(valores) + Object.values(repetidos).filter((d) => d.registro.startsWith(`${f.id}:`)).length + Object.keys(mantenidos).filter((k) => k.split("|")[1].startsWith(`${f.id}:`)).length, perdidas: perdidas.length, codigosRetirados: retiradas.map((i) => codigo(f.filas[i])).filter(Boolean) },
  };
}
