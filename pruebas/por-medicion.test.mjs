// Una fila por caso y una columna por medición debe dar lo mismo que dos archivos, uno por medición.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { momentoEn } from "../src/datos/momentos.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { alCargar, conIntegrantes, conParte, leerPrevia, porMirar } from "../src/modulos/medicion/previa.js";
import { E, azar, tabla } from "./formas.test.mjs";
import { abrirApp } from "./navegador.mjs";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;

const VARS = E.variables.filter((v) => v.clase !== "calculada"), fijas = VARS.filter((v) => v.clase === "codigo" || v.id === "h_region"), otras = VARS.filter((v) => !fijas.includes(v));
const xlsx = (filas) => new File([escribirXlsx([{ nombre: "Datos", filas }])], "datos.xlsx");
const cargar = (e, p) => ({ ...e, ...alCargar(e, p, "2026-03-01").cambio }), resumen = (e) => ordenar(e).registros.map((r) => `${r.medicion} ${r.codigo} ${JSON.stringify(r.valores)}`).sort();
/** Carga todas las partes de un archivo, como lo hace Fuentes. */
async function partes(e, a, medicion = () => null) {
  const p = await leerPrevia(e, a), l = p.hoja.partes.find((x) => x.columna === p.corte?.columna)?.valores ?? [];
  return l.reduce((y, valor) => { const q = conParte(y, p, { columna: p.corte.columna, valor }); return cargar(y, { ...q, medicion: medicion(valor) ?? q.medicion }); }, e);
}

test("una columna por medición da los mismos registros que un archivo por medición", async () => {
  const NOMBRES = [["Línea base", "Cierre"], ["LB", "LF"], ["pre", "post"], ["inicial", "final"], ["línea base", "seguimiento"]];
  for (let s = 1; s <= Number(process.env.N ?? 40); s++) {
    const R = azar(s * 104729), a = tabla(R), b = tabla(R).slice(0, a.length).map((f, i) => ({ ...f, h_region: a[i].h_region })), [x, y] = NOMBRES[s % NOMBRES.length], seg = y === "seguimiento" ? "seguimiento" : "cierre", forma = Math.floor(R() * 4), de = (t, m) => (forma === 1 ? `${m}_${t}` : forma === 2 ? `${t} (${m})` : `${t}, ${m}`);
    const juntas = R() < 0.5, cols = juntas ? [...otras.map((v) => [v, 0]), ...otras.map((v) => [v, 1])] : otras.flatMap((v) => [[v, 0], [v, 1]]), M = [x, y];
    const cab = [...fijas.map((v) => v.nombre), ...cols.map(([v, m]) => (forma === 3 && juntas ? v.nombre : de(v.nombre, M[m])))], arriba = forma === 3 && juntas ? [[...fijas.map(() => ""), ...cols.map(([, m], k) => (k % otras.length ? "" : M[m]))]] : [];
    const ancha = [...(R() < 0.3 ? [["Seguimiento de hogares"], []] : []), ...arriba, cab, ...a.map((f, i) => [...fijas.map((v) => f[v.id]), ...cols.map(([v, m]) => (m ? b[i]?.[v.id] : f[v.id]) ?? "")])];
    const recta = async (e, l, m) => cargar(e, { ...(await leerPrevia(e, xlsx([VARS.map((v) => v.nombre), ...l.map((f) => VARS.map((v) => f[v.id]))]))), medicion: m });
    const con = (l) => l.filter((f) => otras.some((v) => f[v.id] !== "")), esperado = resumen(await recta(await recta(E, con(a), "base"), con(b), seg)), sale = resumen(await partes(E, xlsx(ancha)));
    assert.deepEqual(sale, esperado, `semilla ${s}, ${x} y ${y}, forma ${forma}`);
  }
});
test("con años, o con una columna que repite los códigos, la persona elige la medición", async () => {
  const C = ["Código", "Región", "Tratamiento del agua"], F = [["H-001", "Ribera", "Hierve"], ["H-002", "Cumbre", "Clora"]];
  for (const t of [[["Código", "Región", "Tratamiento del agua 2024", "Tratamiento del agua 2026"], ...F.map((f) => [...f, "Filtra"])], [[...C, "Año"], ...F.map((f) => [...f, 2024]), ...F.map((f) => [...f, 2026])]]) {
    const p = await leerPrevia(E, xlsx(t)); assert.equal(p.corte.valor, "2024"); assert.equal(p.medicion, ""); assert.equal(p.porElegir, true); assert.match(porMirar(E, p), /medición/); assert.equal(p.hoja.filas.length, 3);
    const e = await partes(E, xlsx(t), (v) => (v === "2024" ? "base" : "cierre")); assert.deepEqual(e.fuentes.map((f) => [f.medicion, f.filas.length]), [["base", 2], ["cierre", 2]]);
  }
  const p = await leerPrevia(E, xlsx([[...C, "Momento"], ...F.map((f) => [...f, "Final"]), ...F.map((f) => [...f, "LB"])])); assert.deepEqual([p.corte.valor, p.medicion], ["LB", "base"]);
});
test("no se parte una hoja cuyas columnas o respuestas solo mencionan un momento", async () => {
  const F = [["H-001", "Ribera", "Hierve", "Antes"], ["H-002", "Cumbre", "Clora", "Después"], ["H-003", "Cumbre", "Clora", "Antes"], ["H-004", "Cumbre", "Clora", "Después"]];
  for (const c of ["Lavado de manos", "Etapa"]) assert.equal((await leerPrevia(E, xlsx([["Código", "Región", "Tratamiento del agua", c], ...F]))).corte, null);
  assert.equal((await leerPrevia(E, xlsx([["Código", "Región", "Tratamiento del agua final"], ...F.map((f) => f.slice(0, 3))]))).hojas.length, 1);
  const peso = (id, nombre) => ({ ...E.variables.find((v) => v.clase === "entero"), id, nombre, pregunta: nombre, minimo: 0, maximo: 200 }), K = { ...E, variables: [...E.variables, peso("p1", "Peso inicial"), peso("p2", "Peso final")] };
  const k = await leerPrevia(K, xlsx([["Código", "Región", "Tratamiento del agua", "Peso inicial", "Peso final"], ...F.map((f) => [...f.slice(0, 3), 50, 55])])); assert.equal(k.hojas.length, 1); assert.ok(k.columnas.p1 >= 0 && k.columnas.p2 >= 0);
  assert.equal(momentoEn("Litros al día"), null); assert.deepEqual(momentoEn("LB_Litros al día"), { momento: "Línea base", resto: "Litros al día" }); assert.equal(momentoEn("De línea base a cierre"), null);
});
test("Fuentes avisa que un código se repite por año", async () => {
  const a = await abrirApp({ hash: "#fuentes" }), d = a.w?.document ?? a.document, entrada = d.querySelector('input[type="file"]');
  Object.defineProperty(entrada, "files", { value: [xlsx([["Código", "Región", "Tratamiento del agua 2024", "Tratamiento del agua 2026"], ["H-001", "Ribera", "Hierve", "Clora"], ["H-002", "Cumbre", "Clora", "Clora"]])], configurable: true }); entrada.dispatchEvent(new d.defaultView.Event("change", { bubbles: true })); await a.espera(300);
  assert.match(a.texto(), /Un mismo código aparece una vez en cada "Medición"/); assert.deepEqual(a.errores, []);
});
test("un estudio nuevo parte de una hoja con una columna por medición, y el cierre se carga después desde el mismo archivo", async () => {
  const { conColumnasPorMedicionSinEstandar: con } = await import("../src/datos/por-medicion.js"), T = [["Código", "Zona", "Ingreso inicial", "Ingreso final"], ["A1", "Norte", 100, 120], ["A2", "Sur", 90, 95]];
  assert.deepEqual(con([{ nombre: "x", filas: T }])[0].filas, [["Código", "Zona", "Ingreso", "Medición"], ["A1", "Norte", 100, "Línea base"], ["A2", "Sur", 90, "Línea base"], ["A1", "Norte", 120, "Cierre"], ["A2", "Sur", 95, "Cierre"]]);
  assert.equal(con([{ nombre: "x", filas: [["Código", "Cosecha 2023", "Cosecha 2024"], ["A1", 10, 12], ["A2", 9, 8]] }]).length, 1);
  const f = xlsx([["Código", "Región", "Tratamiento LB", "Tratamiento LF"], ["H-001", "Ribera", "Hierve", "Clora"], ["H-002", "Cumbre", "Clora", "Clora"]]), p = await leerPrevia(E, f), e = cargar(E, p);
  assert.equal(p.medicion, "base"); const q = await leerPrevia(e, f); assert.equal(q.medicion, "cierre"); assert.deepEqual(q.hechas, ["Línea base"]); // no vuelve a ofrecer la que ya está
});
test("al actualizar se cargan las filas de la misma medición, aunque el archivo la nombre de otra forma", async () => {
  const C = ["Código", "Región", "Tratamiento del agua"], F = [["H-001", "Ribera", "Hierve"], ["H-002", "Cumbre", "Clora"]], junta = (a, b, col = "Momento") => xlsx([[...C, col], ...F.map((f) => [...f, a]), ...F.map((f) => [...f, b])]);
  for (const primero of [junta("Línea base", "Cierre", "Medición"), xlsx([C, ...F])]) {
    const e = cargar(E, { ...(await leerPrevia(E, primero)), medicion: "base" }), id = e.fuentes[0].id;
    for (const [a, b, col] of [["LB", "LF"], ["Final", "Inicial", "Medición"], ["Línea base", "Cierre", "Medición"]]) { const p = await leerPrevia(e, junta(a, b, col), id); assert.equal(p.hoja.filas.length, 3); assert.equal(p.corte.valor, [a, b].find((v) => ["LB", "Inicial", "Línea base"].includes(v))); }
  }
  const e = cargar(E, await leerPrevia(E, junta("Línea base", "Cierre", "Medición"))), sin = conIntegrantes(e, await leerPrevia(e, junta("Cierre", "Seguimiento", "Medición"), e.fuentes[0].id)); assert.equal(sin.falta, 'Ninguna fila tiene "Línea base" en "Medición"');
});
test("un archivo con dos mediciones para una fuente prevista de cierre propone las filas del cierre", async () => {
  const e = { ...E, pedidos: [{ id: "q1", nombre: "Oficina zonal", responsable: "Rosa Inga", medicion: "cierre", fuente: "" }] }, f = xlsx([["Código", "Región", "Tratamiento LB", "Tratamiento LF"], ["H-001", "Ribera", "Hierve", "Clora"], ["H-002", "Cumbre", "Clora", "Clora"]]);
  const p = await leerPrevia(e, new File([await f.arrayBuffer()], "oficina zonal.xlsx")); assert.deepEqual([p.pedido, p.medicion, p.corte.valor], ["q1", "cierre", "Cierre"]);
});
test("una hoja por medición: se carga una a la vez, también si se llaman LB y LF, por año o de otra forma", async () => {
  const C = ["Código", "Región", "Tratamiento del agua"], F = [["H-001", "Ribera", "Hierve"], ["H-002", "Cumbre", "Clora"], ["H-003", "Cumbre", "Clora"]], libro = (a, b, suyas = F, mas = []) => new File([escribirXlsx([{ nombre: a, filas: [C, ...F] }, { nombre: b, filas: [[...C, ...mas], ...suyas.map((f) => [...f, ...mas.map(() => 20)])] }])], "datos.xlsx");
  const ver = async (...x) => { const p = await leerPrevia(E, libro(...x)); return [p.corte?.valor ?? null, p.medicion, p.hoja.filas.length - 1]; };
  assert.deepEqual(await ver("LF", "LB"), ["LB", "base", 3]); assert.deepEqual(await ver("Línea base 2024", "Cierre 2026"), ["Línea base 2024", "base", 3]);
  assert.deepEqual(await ver("2024", "2026"), ["2024", "", 3]); assert.deepEqual(await ver("Entrada", "Hoja2"), ["Entrada", "", 3]);
  assert.deepEqual(await ver("Norte", "Sur", [["H-004", "Ribera", "Hierve"], ["H-005", "Cumbre", "Clora"], ["H-001", "Cumbre", "Clora"]]), [null, "base", 6]); // dos lugares con un caso repetido
  const p = await leerPrevia(E, libro("LB", "LF", F, ["Litros al día"])); assert.deepEqual([p.hojas[p.iHoja].nombre, p.medicion, p.aparte], ["LF", "cierre", ["LB"]]); // con preguntas distintas no se unen por el código
  for (const [a, m] of [["hogares_LB.csv", "base"], ["hogares LF 2026.csv", "cierre"], ["base final.csv", "base"]]) assert.equal((await leerPrevia({ ...E, fuentes: [] }, new File([[C, ...F].map((f) => f.join(";")).join("\n")], a))).medicion, m);
});
test("dos mediciones con firmas al pie, totales, bloques por región o región al inicio del grupo", async () => {
  const A = Array.from({ length: 8 }, (_, i) => [`H-10${i}`, i < 4 ? "Ribera" : "Cumbre", "Hierve", "Con tapa"]), Z = A.map((f) => [f[0], f[1], "Clora", "Sin tapa"]), C = ["Código", "Región", "Tratamiento del agua", "Recipiente"], pie = [[], ["Elaborado por:", "Ana"], ["Fecha:", "12/03/2026"]], total = [["TOTAL", 8]];
  const grupo = (l) => l.map((f, i) => (i % 4 ? [f[0], "", ...f.slice(2)] : f)), bloques = (l) => [0, 4].flatMap((k) => [[`REGIÓN ${l[k][1].toUpperCase()}`], ...l.slice(k, k + 4).map((f) => [f[0], ...f.slice(2)])]), libro = (...hojas) => new File([escribirXlsx(hojas.map(([nombre, filas]) => ({ nombre, filas })))], "datos.xlsx");
  const formas = { ancha: libro(["Datos", [["Código", "Región", "Tratamiento del agua línea base 2024", "Recipiente línea base 2024", "Tratamiento del agua cierre 2026", "Recipiente cierre 2026"], ...A.map((f, i) => [...f, ...Z[i].slice(2)]), ...total, ...pie]]),
    grupo: libro(["LB", [C, ...grupo(A), ...total, ...pie]], ["LF", [C, ...grupo(Z), ...pie]]), columna: libro(["Datos", [[...C, "Momento"], ...grupo(A).map((f) => [...f, "LB"]), ...grupo(Z).map((f) => [...f, "LF"]), ...pie]]), bloques: libro(["LB", [[C[0], C[2], C[3]], ...bloques(A), ...pie]], ["LF", [[C[0], C[2], C[3]], ...bloques(Z), ...pie]]) };
  const bien = [["base", A, "hierve", "con_tapa"], ["cierre", Z, "clora", "sin_tapa"]].flatMap(([m, l, t, r]) => l.map((f) => `${m} ${f[0]} ${f[1].toLowerCase()} ${t} ${r}`)).sort();
  for (const [k, a] of Object.entries(formas)) assert.deepEqual(ordenar(await partes({ ...E, padron: [] }, a)).registros.map((r) => `${r.medicion} ${["h_codigo", "h_region", "h_tratamiento", "h_recipiente"].map((v) => r.valores[v]).join(" ")}`).sort(), bien, k);
});
