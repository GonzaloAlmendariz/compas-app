import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { JSDOM } from "jsdom";
import { escribirExpediente } from "../src/datos/expediente-xlsx.js";
import { leerXlsx } from "../src/datos/xlsx.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { PESO } from "../src/dominio/medicion/pesos.js";
import { tablero } from "../src/dominio/medicion/tablero.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { ESTUDIO_TALLERES } from "../src/ejemplo/talleres.js";
import { abrirApp } from "./navegador.mjs";

globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
const T = ESTUDIO_TALLERES, v = (c) => (c && typeof c === "object" ? c.v : c), libro = (e) => expediente(e, ordenar(e), { semilla: "s" }), hoja = (h, n) => h.find((x) => x.nombre === n);
/** Las filas de un indicador en la hoja "periodos", por su rótulo, sin la columna del rótulo. */
const bloque = (h, nombre) => { const f = hoja(h, "periodos").filas, k = f.findIndex((x) => String(v(x[0])).startsWith(nombre)), fin = f.findIndex((x, n) => n > k && !x.length); return Object.fromEntries(f.slice(k + 1, fin < 0 ? undefined : fin).map((x) => [v(x[0]), x.slice(1)])); };
const enTablero = (h, nombre) => { const f = hoja(h, "tablero").filas, cab = f.find((x) => v(x[0]) === "Indicador").map(v), x = f.find((y) => v(y[0]) === nombre); return Object.fromEntries(cab.map((c, k) => [c, x[k]])); };

// Cuatro visitas: dos en enero, una en marzo y una sin fecha
const dia = (m, d) => `2026-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, V = T.variables;
const chico = (filas, mas) => ({ ...T, informe: { periodo: "mes" }, reglas: [], fuentes: [{ ...T.fuentes[0], cargada: "2026-04-01", filas: filas.map(([fecha, distrito, asistentes, w], k) => ({ codigo: `e-${k}`, fecha, distrito, tema: "Riego", asistentes, mujeres: 1, acta: k ? "Sí" : "No", ...(w && { [PESO]: w }) })), ...(filas[0][3] && { pesos: "peso" }) }], ...mas });
const FILAS = [[dia(1, 5), "Quilla", 10], [dia(1, 20), "Quilla", 20], [dia(3, 2), "Río Claro", 30], ["", "Quilla", 40]];

test("periodos: cada cifra, lo acumulado y los registros sin fecha, contados a mano", () => {
  const h = libro(chico(FILAS)), f = hoja(h, "periodos").filas, personas = bloque(h, "Asistencias a los talleres"), acta = bloque(h, "Talleres con lista"), media = bloque(h, "Asistentes por taller");
  assert.deepEqual(h.slice(0, 3).map((x) => x.nombre), ["tablero", "periodos", "ficha"]);
  assert.deepEqual(f[0].map(v), ["Periodo", "Total", "ene 2026", "feb 2026", "mar 2026"]); assert.deepEqual(f[3].map(v).slice(1), [4, 2, 0, 1]); assert.equal(v(f[4][1]), 1, "una sin fecha");
  assert.deepEqual(personas["En el periodo"].map(v), ["", 30, "", 30]); assert.deepEqual(personas["Acumulado antes"].map(v), ["", 0, 30, 30]); assert.deepEqual(personas.Acumulado.map(v), [100, 30, 30, 60]); assert.deepEqual(personas.Meta.map(v), [1500, 1500, 1500, 1500]);
  assert.deepEqual(acta.Cifra.map(v), [75, 50, "", 100]); assert.deepEqual(media.Cifra.map(v), [25, 15, "", 30]);
  const t = enTablero(h, "Asistencias a los talleres"); assert.equal(v(t.Cifra), 100); assert.ok(Math.abs(v(t["% de la meta"]) - 100 / 15) < 1e-9); assert.equal(v(t.Estado), "Por alcanzar"); assert.match(t.Cifra.f, /^IF\(calculo!B\d+=""/);
  assert.equal(v(enTablero(h, "Mujeres entre quienes asisten").Estado), "Por alcanzar"); assert.equal(v(enTablero(h, "Asistentes por taller").Estado), ""); // 4 de 100, y sin meta
});
test("periodos: con pesos y con un conteo sin repetir", () => {
  const i = { ...T.indicadores[0], id: "dis", nombre: "Distritos con taller", distintos: "distrito", meta: 3 }, filas = [...FILAS.slice(0, 3), [dia(3, 9), "Quilla", 5]], b = bloque(libro(chico(filas, { indicadores: [i] })), "Distritos con taller");
  assert.deepEqual(b["En el periodo"].map(v), ["", 1, "", 2]); assert.deepEqual(b["Por primera vez"].map(v), ["", 1, 0, 1]); assert.deepEqual(b.Acumulado.map(v), [2, 1, 1, 2]); assert.match(b.Acumulado[1].f, /SUMPRODUCT\(.*COUNTIFS\(/);
  const p = libro(chico(FILAS.map((f, k) => [...f, [1, 3, 2, 4][k]]), { ponderar: true })); assert.deepEqual(bloque(p, "Talleres con lista").Cifra.map(v), [90, 75, "", 100]); assert.deepEqual(bloque(p, "Asistentes por taller").Cifra.map(v), [29, 17.5, "", 30]); // (10 + 60 + 60 + 160) / 10 y (10 + 60) / 4
  assert.equal(p[0].filas.some((f) => /va como valor/.test(v(f[0]))), false); const m = libro(chico(FILAS.map((f) => [...f, 1.5]), { ponderar: true, indicadores: [{ ...T.indicadores.at(-1), mediana: true }] })); assert.ok(m[0].filas.some((f) => /"Asistentes por taller" no cambia: va como valor/.test(v(f[0]))));
});
test("el Excel da las cifras del tablero de la app, con el mismo periodo", () => {
  for (const periodo of ["", "semana", "trimestre"]) {
    const e = { ...T, informe: { periodo } }, h = libro(e);
    for (const x of tablero(e, ordenar(e), { paso: periodo }).tarjetas) {
      const b = bloque(h, x.indicador.nombre), [, ...propias] = (b.Cifra ?? b["En el periodo"]).map(v); assert.deepEqual(propias, x.serie.map((y) => y.propia.cifra ?? ""), `${x.indicador.nombre}, ${periodo}`);
      if (b.Acumulado) assert.deepEqual(b.Acumulado.map(v).slice(1), x.serie.map((y) => y.acumulada.cifra ?? "")); assert.equal(v(enTablero(h, x.indicador.nombre).Cifra), x.total.cifra);
    }
    const eligen = hoja(h, "tablero").validaciones; assert.equal(eligen[0]?.uno, { "": '"Mes,Trimestre"', semana: '"Semana,Mes,Trimestre"' }[periodo]); // con trimestres no queda otro que elegir
  }
});
test("con varias mediciones se comparan entre sí, con las metas al final del cálculo", () => {
  const h = libro(ESTUDIO_EJEMPLO), t = hoja(h, "tablero"), c = hoja(h, "calculo").filas; assert.equal(hoja(h, "periodos"), undefined); assert.deepEqual(t.filas.find((f) => v(f[0]) === "Indicador").map(v).slice(2, 5), ["Línea base", "Cierre", "Meta"]);
  const g = t.graficos[0], r = Number(g.celdas.C.match(/\$(\d+):/)[1]); assert.equal(g.celdas.A, "calculo!$B$1:$C$1"); assert.deepEqual(c[r - 1].map(v), [ESTUDIO_EJEMPLO.indicadores[0].nombre, 80, 80]); assert.match(c[r - 1][1].f, /tablero!\$E\$\d+/);
  const sin = libro({ ...T, indicadores: [] }); assert.equal(hoja(sin, "tablero"), undefined);
});
test("el archivo lleva gráficos que leen sus celdas, y los colores, la letra y el logo de la institución", () => {
  const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", aspecto = { nombre: "Red de Huertos", color: "#0F766E", letra: "Georgia", logo: { datos: PNG, ancho: 100, alto: 50 } }, e = { ...T, informe: { aspecto } };
  const bytes = escribirExpediente(libro(e), aspecto), z = unzipSync(bytes), de = (k) => strFromU8(z[k]), cs = Object.keys(z).filter((k) => k.startsWith("xl/charts/"));
  assert.equal(cs.length, 5); for (const k of cs) { assert.doesNotMatch(de(k), /datos!|undefined|externalData|4347B0/); assert.match(de(k), /<c:f>periodos!\$C\$\d+:\$H\$\d+<\/c:f>/); }
  assert.match(de("xl/styles.xml"), /FF0F746C/); assert.match(de("xl/styles.xml"), /"Georgia"/); assert.doesNotMatch(de("xl/styles.xml"), /FF4347B0|"Calibri"/); assert.ok(z["xl/media/imagen1.png"]); assert.match(de("xl/drawings/drawing1.xml"), /descr="Logo de Red de Huertos"/);
  const l = leerXlsx(bytes); assert.equal(l[0].nombre, "tablero"); assert.ok(l[0].filas.some((f) => f[0] === "Talleres realizados" && f[2] === 58)); assert.equal(Object.keys(unzipSync(escribirExpediente(libro({ ...T, indicadores: [] })))).some((k) => /drawing|chart/.test(k)), false);
});
test("pantalla: el expediente descargado trae el tablero", async () => {
  const a = await abrirApp({ hash: "#entregas", ejemplo: "talleres" }); assert.match(a.texto("main"), /Tablero con gráficos y metas/);
});
test("el tablero lee la cifra de su propio indicador, aunque no tenga unidad", () => {
  const sin = (l) => l.map((x) => ({ ...x, unidad: "" })), media = T.indicadores.find((i) => i.nombre === "Asistentes por taller"), suma = T.indicadores.find((i) => i.nombre === "Asistencias a los talleres");
  for (const indicadores of [[media], [suma], [media, suma]]) {
    const h = libro(chico(FILAS, { variables: sin(V), indicadores: sin(indicadores), indicador: indicadores[0].id })), c = hoja(h, "calculo").filas;
    for (const i of indicadores) {
      const celda = enTablero(h, i.nombre).Cifra, fila = Number(celda.f.match(/calculo!B(\d+)/)[1]); assert.ok(fila > c.findIndex((f) => f[0] === i.nombre) + 1, i.nombre);
      assert.equal(c[fila - 1][0], "Cifra"); assert.equal(v(c[fila - 1][1]), i === media ? 25 : 100); // (10 + 20 + 30 + 40) / 4 y su suma
    }
  }
});
