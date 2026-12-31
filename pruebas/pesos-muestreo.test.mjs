import assert from "node:assert/strict";
import { test } from "node:test";
import { columnaDePesos } from "../src/datos/fuentes.js";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { escribirR, escribirSps } from "../src/datos/sintaxis.js";
import { actualizarFuente } from "../src/dominio/medicion/actualizar.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { cambiosDesdeFijada, conIndicador, fijar } from "../src/dominio/medicion/estandar.js";
import { parecido } from "../src/dominio/medicion/grupos.js";
import { calcular, contraFijada, cruzar, efectoFuentes, efectos, equivalencia } from "../src/dominio/medicion/indicador.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { lectorDePesos, medianaPonderada, PESO } from "../src/dominio/medicion/pesos.js";
import { tabular } from "../src/dominio/medicion/tabulados.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { leerPrevia } from "../src/modulos/medicion/previa.js";
import { abrirApp } from "./navegador.mjs";

const hoja = (h, v) => ({ filas: [["Código", h], ...v.map((x, i) => [`H-${i}`, x])] });
test("pesos de muestreo: se reconocen por el encabezado y por sus valores", () => {
  for (const h of ["Factor de expansión", "FACTOR_EXPANSION", "fexp", "Factor07", "Ponderador", "peso muestral", "Sampling weight", "factor"]) assert.equal(columnaDePesos(hoja(h, [120.5, "98,2", 301])), h, h);
  for (const h of ["Peso del niño (kg)", "Peso", "Factor de riesgo", "Personas", ""]) assert.equal(columnaDePesos(hoja(h, [12, 13, 14])), "", h);
  assert.equal(columnaDePesos(hoja("Ponderador", [1, 1, 1])), ""); assert.equal(columnaDePesos(hoja("Ponderador", ["alto", "bajo"])), ""); assert.equal(columnaDePesos({ filas: [] }), "");
});
test("pesos escritos como texto: el decimal se lee con toda la columna", () => {
  const lee = (l) => { const f = lectorDePesos(l); return l.map(f); };
  assert.deepEqual(lee(["120,5", "98", "1.250,75"]), [120.5, 98, 1250.75]); assert.deepEqual(lee(["120.5", "98", "1,250.75"]), [120.5, 98, 1250.75]);
  assert.deepEqual(lee(["980", "1.250"]), [980, 1250]); assert.deepEqual(lee(["0.250", "1.125"]), [0.25, 1.125]); assert.deepEqual(lee([3, "", "x", -1, "-2", 0]), [3, null, null, null, null, 0]);
});

const base = estudioVacio(), id = base.variables[0].id, op = (valor, rotulo) => ({ valor, rotulo });
const V = [{ ...base.variables[0], prefijo: "H" }, { id: "agua", clase: "opciones", nombre: "Agua", pregunta: "¿Trata el agua?", ayuda: "", opciones: [op("si", "Sí"), op("no", "No")] },
  { id: "zona", clase: "opciones", nombre: "Zona", pregunta: "¿Zona?", ayuda: "", cruce: true, opciones: [op("rural", "Rural"), op("urbana", "Urbana")] },
  { id: "litros", clase: "entero", nombre: "Litros", pregunta: "¿Litros?", ayuda: "", minimo: 0, maximo: 100, unidad: "litros" }, { id: "personas", clase: "entero", nombre: "Personas", pregunta: "¿Personas?", ayuda: "", minimo: 1, maximo: 10, unidad: "personas" }];
const I = (x) => ({ nombre: x.id, origen: "Equipo técnico", meta: null, une: "todas", cond: [], base: [], num: null, den: null, ...x });
const INDICADORES = [I({ id: "trata", tipo: "porcentaje", cond: [{ id: "c", v: "agua", vals: ["si"] }] }), I({ id: "medio", tipo: "promedio", num: "litros" }), I({ id: "tipico", tipo: "promedio", mediana: true, num: "litros" }), I({ id: "por_persona", tipo: "razon", num: "litros", den: "personas" }),
  I({ id: "rural", tipo: "porcentaje", cond: [{ id: "c", v: "agua", vals: ["si"] }], base: [{ id: "b", v: "zona", vals: ["rural"] }] })];
/** fila: [agua, zona, litros, personas, peso]. El código sale de su lugar en la lista, o de fila[5] */
const fuente = (k, filas, pesos = "fexp", medicion = "cierre") => ({ id: `f${k}`, nombre: `Hoja ${k}`, archivo: "x.csv", cargada: "2026-01-01", medicion, ...(pesos && { pesos }), columnas: { [id]: "cod", agua: "a", zona: "z", litros: "l", personas: "p" }, preguntas: {}, sinOpciones: {},
  filas: filas.map(([agua, zona, litros, personas, w, c], j) => ({ [id]: c ?? `H-${k}${String(j).padStart(2, "0")}`, agua, zona, litros, personas, ...(pesos && { [PESO]: w ?? "" }) })) });
const estudio = (fuentes, mas) => ({ ...base, nombre: "Prueba", uno: "hogar", varios: "hogares", semilla: "s", variables: V, indicadores: INDICADORES, fuentes, ponderar: true, ...mas });
const cifras = (e, m = "cierre") => { const o = ordenar(e); return Object.fromEntries(e.indicadores.map((i) => [i.id, calcular(conIndicador(e, i.id), o, m)])); };
const cerca = (a, b, t) => (a === null || b === null ? assert.equal(a, b, t) : assert.ok(Math.abs(a - b) < 1e-7, `${t}: ${a} y ${b}`));

const CUATRO = [["Sí", "Rural", 10, 2, 10], ["No", "Rural", 20, 4, 20], ["Sí", "Urbana", 30, 5, 30], ["No", "Urbana", 40, 5, 40]];
test("con pesos, cuentas hechas a mano", () => {
  const c = cifras(estudio([fuente(1, CUATRO)])), s = cifras(estudio([fuente(1, CUATRO)], { ponderar: false }));
  cerca(c.trata.cifra, 40, "(10+30)/100"); cerca(s.trata.cifra, 50, "2 de 4"); assert.deepEqual([c.trata.si, c.trata.conDato, c.trata.pesada], [2, 4, { si: 40, conDato: 100 }]);
  cerca(c.medio.cifra, 30, "(100+400+900+1600)/100"); cerca(s.medio.cifra, 25, "100/4"); cerca(c.por_persona.cifra, 3000 / (20 + 80 + 150 + 200), "razón"); cerca(c.rural.cifra, 100 / 3, "10/30");
  cerca(c.tipico.cifra, 30, "la mitad de 100 cae en el tercero"); assert.equal(s.trata.pesada, undefined);
});
test("un dato por revisar pesa lo suyo en el rango, y un registro sin peso no entra ni vale cero", () => {
  const e = estudio([fuente(1, [...CUATRO, ["quizá", "Rural", "", 3, 100], ["Sí", "Rural", 50, 1, ""]])]), c = cifras(e);
  assert.deepEqual([c.trata.cifra, c.trata.minimo, c.trata.maximo, c.trata.pendientes, c.trata.sinPeso], [40, 20, 70, 1, 1]); // 40/200 y 140/200
  assert.deepEqual([c.medio.cifra, c.medio.minimo, c.medio.maximo], [30, 15, 65]); assert.equal(cifras({ ...e, ponderar: false }).trata.sinPeso, undefined);
  assert.match(JSON.stringify(informe(e, ordenar(e))), /1 hogar sin peso de muestreo no entra/);
});
test("una fuente sin pesos no entra si otra de su medición los trae, y una medición sin pesos se compara con reservas", () => {
  const sin = fuente(2, [["Sí", "Rural", 5, 1]], ""), e = estudio([fuente(1, CUATRO), sin, fuente(3, CUATRO, "", "base")]), c = cifras(e);
  assert.deepEqual([c.trata.cifra, c.trata.sinPeso], [40, 1]); assert.equal(cifras(e, "base").trata.cifra, 50);
  assert.match(equivalencia(conIndicador(e, "trata"), "base", "cierre").razones.map((r) => r.texto).join(), /Solo una de las dos mediciones trae pesos/);
  assert.match(JSON.stringify(informe(e, ordenar(e))), /no trae pesos de muestreo, así que sus registros no entran/);
});
test("el peso puede venir en otra fuente del mismo caso", () => {
  const a = fuente(1, [["Sí", "Rural", 10, 2, null, "H-001"], ["No", "Rural", 20, 2, null, "H-002"]], ""), b = fuente(2, [["Sí", "Rural", 10, 2, 3, "H-001"], ["No", "Rural", 20, 2, 1, "H-002"]]);
  assert.equal(cifras(estudio([a, b])).trata.cifra, 75);
});
test("mediana ponderada: la mitad justa toma el punto medio", () => { assert.equal(medianaPonderada([[1, 2], [5, 1], [9, 1]]), 3); assert.equal(medianaPonderada([[1, 1], [5, 1], [9, 3]]), 9); assert.equal(medianaPonderada([[1, 0]]), null); });

// Un peso entero equivale a repetir el registro esa cantidad de veces: la cuenta sin pesos sirve de comprobación
let semilla = 11; const azar = (n) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor((semilla / 2147483648) * n); }, uno = (l) => l[azar(l.length)];
const alAzar = () => [uno(["Sí", "No", "quizá", ""]), uno(["Rural", "Urbana", ""]), uno([azar(100), azar(100), azar(100), ""]), uno([1 + azar(10), 1 + azar(10), ""]), 1 + azar(5)];
const repetida = (l) => l.flatMap((f) => Array.from({ length: f[4] }, () => f));
test("en estudios al azar, pesar 3 es lo mismo que repetir tres veces", () => {
  for (let k = 0; k < 150; k++) {
    const [a, b] = [Array.from({ length: 2 + azar(9) }, alAzar), Array.from({ length: 1 + azar(5) }, alAzar)], e = estudio([fuente(1, a), fuente(2, b)]), r = estudio([fuente(1, repetida(a), ""), fuente(2, repetida(b), "")], { ponderar: false }), o = ordenar(e), p = ordenar(r);
    for (const i of INDICADORES) {
      const [x, y] = [conIndicador(e, i.id), conIndicador(r, i.id)], c = calcular(x, o, "cierre"), d = calcular(y, p, "cierre");
      for (const q of ["cifra", "minimo", "maximo"]) cerca(c[q], d[q], `${k} ${i.id} ${q}`);
      const [s, t] = [cruzar(x, o, "cierre", "zona"), cruzar(y, p, "cierre", "zona")]; s.forEach((z, j) => cerca(z.cifra, t[j].cifra, `${i.id} por zona`));
      const f = (l) => new Map(l.map((z) => [z.fuente.id, z])), [u, v] = [f(efectoFuentes(x, o, "cierre")), f(efectoFuentes(y, p, "cierre"))]; for (const [n, z] of u) if (v.has(n)) { cerca(z.propia.cifra, v.get(n).propia.cifra, "propia"); cerca(z.sin.cifra, v.get(n).sin.cifra, "sin"); }
    }
    const [s, t] = [tabular(e, o, "cierre"), tabular(r, p, "cierre")]; s.preguntas.forEach((q) => q.filas.forEach((f, j) => f.valores.forEach((z, n) => cerca(z, t.preguntas.find((w) => w.id === q.id).filas[j].valores[n], `tabulado ${q.id} ${f.nombre}`))));
  }
});
test("el efecto de una decisión es el de volver a calcular con otra respuesta y con sus pesos", () => {
  const e = estudio([fuente(1, [...CUATRO, ["quizá", "Rural", 5, 3, 25]])]), k = revision(e, ordenar(e)).pendientes[0].clave, decide = (valor) => ({ ...e, valores: { [k]: { valor, autor: "A", fecha: "2026-01-01", motivo: "" } } }), d = decide("si"), [x] = efectos(conIndicador(d, "trata"), ordenar(d), "cierre");
  cerca(x.minimo, cifras(decide("no")).trata.cifra, "40/125"); cerca(x.minimo, 32, "a mano");
});
test("parecido de los grupos con pesos", () => {
  const e = estudio([fuente(1, CUATRO)], { padron: [["H-100", "A"], ["H-101", "A"], ["H-102", "B"], ["H-103", "B"]].map(([codigo, grupo]) => ({ codigo, grupo })) }), f = parecido(e, ordenar(e), "cierre").filas.find((x) => x.nombre === "trata");
  cerca(f.celdas[0].cifra, 100 / 3, "10/30"); cerca(f.celdas[1].cifra, 300 / 7, "30/70");
});
test("usar pesos es parte de la definición: si cambia después de fijarla, se dice y se da la cifra de antes", () => {
  const e = conIndicador({ ...fijar(estudio([fuente(1, CUATRO)], { ponderar: false }), "A", "2026-01-01"), ponderar: true }, "trata"); assert.deepEqual(cambiosDesdeFijada(e), ["pesos de muestreo"]); assert.equal(contraFijada(e, "cierre").cifra, 50);
  assert.deepEqual(cambiosDesdeFijada(fijar(e, "A", "2026-01-02")), []); assert.equal(fichaDesdeHojas(hojasDeFicha(e)).ponderar, true); assert.equal(fichaDesdeHojas(hojasDeFicha({ ...e, ponderar: false })).ponderar, undefined);
});
test("al actualizar una fuente se guardan los pesos nuevos y cuentan como cambio", () => {
  const e = estudio([fuente(1, CUATRO)]), n = { ...fuente(1, CUATRO.map((f, j) => (j ? f : [...f.slice(0, 4), 110]))), archivo: "y.csv" }, r = actualizarFuente(e, e.fuentes[0], n); assert.equal(r.resumen.cambiadas, 1); assert.equal(cifras({ ...e, fuentes: r.fuentes }).trata.cifra, 70);
});
test("el libro suma pesos con fórmulas, y la sintaxis de SPSS y R los usa", () => {
  const e = estudio([fuente(1, [...CUATRO, ["Sí", "Rural", 50, 1, ""]])]), o = ordenar(e), h = expediente(e, o), calculo = h.find((x) => x.nombre === "calculo").filas, b = h.find((x) => x.nombre === "base").filas;
  assert.ok(b[0].includes("peso_muestral")); assert.ok(b.some((f) => f.includes("Sin peso"))); assert.match(calculo.find((f) => f[0] === "Suma de pesos de los que cumplen")[1].f, /^SUMIFS\(base!/); assert.ok(calculo.some((f) => /^SUMPRODUCT\(/.test(f[1]?.f)));
  assert.match(escribirSps(e, o), /WEIGHT BY peso_muestral\./); assert.match(escribirR(e, o), /sum\(w \* x\[va\]\) \/ sum\(w\)/); assert.doesNotMatch(escribirSps({ ...e, ponderar: false }, o), /WEIGHT/);
});
test("pantalla: se elige la columna al cargar y en Resultados si la cifra la usa", async () => {
  const a = await abrirApp({ hash: "#fuentes" }), csv = (t) => new TextEncoder().encode(t);
  await a.archivo("Archivo de una fuente", "encuesta cierre.csv", csv("Código;Región;Tratamiento del agua;Factor de expansión\nH-801;Ribera;Hierve;120,5\nH-802;Ribera;Clora;98\n"));
  assert.match(a.texto(".previa"), /Suman 218\.5\. En Resultados se decide si la cifra los usa/); await a.pulsar(/^Cargar en cierre/);
  const f = a.trabajo().estudio.fuentes.at(-1); assert.equal(f.pesos, "Factor de expansión"); assert.deepEqual(f.filas.map((x) => x[PESO]), [120.5, 98]);
  assert.equal(Boolean(a.trabajo().estudio.ponderar), false); await a.pulsar(/^Ver Resultados$/); assert.match(a.texto(".pesos"), /Con pesos, .*Sin pesos, /);
  await a.pulsar(/^Con pesos$/); assert.equal(a.trabajo().estudio.ponderar, true); const u = a.trabajo().estudio.cambios.at(-1); assert.deepEqual(u.partes, [{ clase: "estudio", id: "estudio", campos: { ponderar: { despues: true } } }]); assert.match(u.fecha, /T.*Z$/); assert.ok(u.id.length > 10); assert.match(a.texto(".pesos"), /no trae pesos de muestreo, así que sus registros no entran/); assert.deepEqual(a.errores, []); a.w.close();
});
test("dos fuentes con pesos distintos para el mismo caso: no vale el de la primera, lo elige una persona", () => {
  const f = (k, w) => fuente(k, [["Sí", "Rural", 10, 1, w[0], "H-900"], ["Sí", "Rural", 90, 1, w[1], "H-901"]]), a = f(1, [1, 9]), b = f(2, [9, 1]);
  for (const fuentes of [[a, b], [b, a]]) {
    const e = estudio(fuentes), o = ordenar(e), c = calcular(conIndicador(e, "medio"), o, "cierre");
    assert.equal(c.cifra, null); assert.equal(c.sinPeso, 2); assert.equal(revision(e, o).repetidos.length, 2);
    const elige = (k) => ({ ...e, repetidos: Object.fromEntries(["H-900", "H-901"].map((h, i) => [`cierre|${h}`, { registro: `f${k}:${i}`, autor: "Ana", fecha: "2026-01-02", motivo: "Peso final" }])) });
    assert.equal(cifras(elige(1)).medio.cifra, 82); assert.equal(cifras(elige(2)).medio.cifra, 18); // (10×1 + 90×9) / 10 y (10×9 + 90×1) / 10
    assert.equal(revision(elige(1), ordenar(elige(1))).repetidos.length, 0);
    const sin = { ...e, ponderar: false }; assert.equal(revision(sin, ordenar(sin)).repetidos.length, 0); assert.equal(cifras(sin).medio.cifra, 50);
  }
});
test("al actualizar una fuente vale la columna de pesos que ya se había elegido", async () => {
  const e = estudio([{ ...fuente(1, CUATRO), pesos: "ajuste" }]), t = "cod;a;z;l;p;ajuste\nH-100;Sí;Rural;10;2;10\nH-101;No;Rural;20;4;20\n", archivo = { name: "x.csv", arrayBuffer: async () => new TextEncoder().encode(t).buffer };
  assert.equal((await leerPrevia(e, archivo, "f1")).pesos, "ajuste"); assert.equal((await leerPrevia(e, archivo)).pesos, undefined);
});
test("pantalla: los pesos distintos de un mismo caso se eligen en Revisión", async () => {
  const a = await abrirApp({ hash: "#fuentes" }), carga = async (n, w) => { await a.archivo("Archivo de una fuente", `${n} seguimiento.csv`, new TextEncoder().encode(`Código;Región;Tratamiento del agua;Factor de expansión\nH-801;Ribera;Hierve;${w}\nH-802;Ribera;Clora;98\n`)); await a.pulsar(/^Cargar en seguimiento/); };
  await carga("encuesta", 120); await carga("oficina", 150); await a.pulsar(/^Ver Resultados$/); await a.pulsar(/^Con pesos$/); a.w.location.hash = "#decisiones"; await a.espera(80);
  assert.equal(a.trabajo().estudio.fuentes.at(-1).columnas.h_litros, undefined); const t = a.texto("main"); assert.match(t, /H-801/); assert.match(t, /pesos de muestreo distintos/); assert.match(t, /Peso de muestreo: 120\.0/); assert.match(t, /Peso de muestreo: 150\.0/); assert.deepEqual(a.errores, []); a.w.close();
});
