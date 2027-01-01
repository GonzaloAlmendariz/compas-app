// Hoja "preguntas" del expediente: las respuestas de las preguntas que no tienen un indicador, con fórmulas que leen la hoja "base". Función pura.
//
// Cada medición ocupa dos columnas: los registros que dieron la respuesta, y el porcentaje o el valor. Las cifras son las de tabular(), y la fórmula da la misma.
// Con pesos de muestreo, el porcentaje y el promedio los usan. Los registros se cuentan sin peso.
import { variableDe } from "./estandar.js";
import { posiblesEnInforme } from "./informe-preguntas.js";
import { ESTADO_REGISTRO } from "./ordenar.js";
import { conPuntos } from "./puntos.js";
import { tabular } from "./tabulados.js";

const letra = (i) => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const texto = (t) => `"${String(t).replace(/"/g, '""')}"`, criterio = (t) => `"=${String(t).replace(/[~*?]/g, "~$&").replace(/"/g, '""')}"`;
const nada = (estilo = "texto") => ({ v: "", estilo });
const LARGO = 200; // Excel admite textos de hasta 255 caracteres en una fórmula

/** @param donde { col: k → rango de la hoja base, medicion, estado, peso: número de columna (peso: null sin pesos), de: id → número de columna, noCorresponde } @returns la hoja, o null si no hay preguntas que mostrar */
export function hojaDePreguntas(e, orden, ms, { col, medicion, estado, peso, de, noCorresponde }) {
  const t = ms.map((m) => tabular(e, orden, m.id)), filas = [], cabeza = (v) => ({ v, estilo: "cabeza" }), F = (f, v, estilo = "texto") => ({ f, v: v ?? "", estilo });
  for (const { id } of posiblesEnInforme(e)) {
    const q = t.map((x) => x?.preguntas.find((y) => y.id === id)), una = q.find(Boolean), v = variableDe(e, id); if (!una || v.fecha) continue;
    const c = col(de(id)), con = ms.map((m) => `${col(medicion)},${criterio(m.nombre)},${col(estado)},"<>${ESTADO_REGISTRO.apartado}",${col(estado)},"<>${ESTADO_REGISTRO.unido}"`), junto = ms.map((m) => `(${col(medicion)}=${texto(m.nombre)})*(${col(estado)}<>${texto(ESTADO_REGISTRO.apartado)})*(${col(estado)}<>${texto(ESTADO_REGISTRO.unido)})`);
    const hay = una.clase === "numero" ? `${c},">=-1E+300"` : `${c},"<>",${c},"<>${noCorresponde}"`, pesada = (k) => t[k].pesada && peso !== null;
    filas.push([], [{ v: una.pregunta === "Se calcula" ? una.nombre : una.pregunta, estilo: "fuerte" }, ...ms.flatMap(() => [nada("fuerte"), nada("fuerte")])]);
    const n = una.clase === "numero" ? 0 : una.filas.length, primera = filas.length + 2, base = primera + n, celdas = (k, r) => [`${letra(1 + 2 * k)}${r}`, `${letra(2 + 2 * k)}${r}`]; // en Excel la fila 1 es la cabecera
    const fila = (rotulo, g) => filas.push([{ v: rotulo, estilo: "texto" }, ...ms.flatMap((_, k) => (q[k] ? g(k, q[k]) : [nada(), nada()]))]);
    if (n) una.filas.forEach((f, j) => fila(f.nombre, (k, y) => {
      const r = primera + j, x = y.filas[j]; if (f.nombre.length > LARGO) return [{ v: x.casos[0], estilo: "texto" }, { v: x.valores[0], estilo: "decimal" }];
      const varias = `ISNUMBER(FIND(${texto(`; ${f.nombre};`)},"; "&${c}&";"))`;
      return [F(una.clase === "varias" ? `SUMPRODUCT(${junto[k]}*${varias})` : `COUNTIFS(${con[k]},${c},${criterio(f.nombre)})`, x.casos[0]),
        F(`IF(${celdas(k, base)[0]}=0,"",${pesada(k) ? `${una.clase === "varias" ? `SUMPRODUCT(${junto[k]}*${varias},${col(peso)})` : `SUMIFS(${col(peso)},${con[k]},${c},${criterio(f.nombre)})`}/SUMIFS(${col(peso)},${con[k]},${hay})` : `${celdas(k, r)[0]}/${celdas(k, base)[0]}`}*100)`, x.valores[0], "decimal")];
    }));
    fila("Con dato", (k, y) => [F(`COUNTIFS(${con[k]},${hay})`, y.base[0], "fuerte"), nada("fuerte")]);
    const sin = (k, f) => `IF(${celdas(k, base)[0]}=0,"",${f})`;
    if (!n) {
      const [media, mediana, menor, mayor] = [0, 1, 2, 3].map((j) => (y) => y.filas[j].valores[0]), elegidos = (k) => `IF(${junto[k]}=1,IF(ISNUMBER(${c}),${c}))`;
      fila(`Promedio${una.unidad ? `, en ${una.unidad}` : ""}`, (k, y) => [nada(), F(sin(k, pesada(k) ? `SUMPRODUCT(${junto[k]}*ISNUMBER(${c}),${c},${col(peso)})/SUMIFS(${col(peso)},${con[k]},${hay})` : `SUMIFS(${c},${con[k]},${hay})/${celdas(k, base)[0]}`), media(y), "decimal")]);
      for (const [nombre, f, valor] of [["Mediana", "MEDIAN", mediana], ["Mínimo", "MIN", menor], ["Máximo", "MAX", mayor]]) fila(nombre, (k, y) => [nada(), pesada(k) && f === "MEDIAN" ? { v: valor(y), estilo: "decimal" } : { ...F(sin(k, `${f}(${elegidos(k)})`), valor(y), "decimal"), matriz: true }]);
    } else if (v.clase === "opciones" && conPuntos(v)) {
      const van = v.opciones.map((o, j) => [o, j]).filter(([o]) => !o.sinDato && typeof o.puntos === "number");
      fila(`Promedio de puntos, de ${Math.min(...van.map(([o]) => o.puntos))} a ${Math.max(...van.map(([o]) => o.puntos))}`, (k, y) => [nada(), F(sin(k, `(${van.map(([o, j]) => `${celdas(k, primera + j)[1]}*${o.puntos < 0 ? `(${o.puntos})` : o.puntos}`).join("+")})/(${van.map(([, j]) => celdas(k, primera + j)[1]).join("+")})`), ((s) => (s ? van.reduce((a, [o, j]) => a + (y.filas[j].valores[0] ?? 0) * o.puntos, 0) / s : null))(van.reduce((a, [, j]) => a + (y.filas[j].valores[0] ?? 0), 0)), "decimal")]);
    }
  }
  return filas.length ? { nombre: "preguntas", horizontal: true, anchos: [60, ...ms.flatMap(() => [22, 22])], filas: [[cabeza("Pregunta y respuesta"), ...ms.flatMap((m) => [cabeza(ms.length > 1 ? `${m.nombre}, ${e.varios}` : e.varios[0].toUpperCase() + e.varios.slice(1)), cabeza(ms.length > 1 ? `${m.nombre}, % o valor` : "Porcentaje o valor")])], ...filas] } : null;
}
