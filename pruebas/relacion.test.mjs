// Dos fuentes relacionadas por el código: a quien solo está en una le falta un dato, y la meta no se da por alcanzada si ese dato puede cambiarla.
import assert from "node:assert/strict";
import { test } from "node:test";
import { archivoEnIngles } from "../src/datos/en-ingles.js";
import { escribirInforme } from "../src/datos/docx.js";
import { cifrasPorMedicion } from "../src/dominio/medicion/atencion.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { fichas } from "../src/dominio/medicion/fichas.js";
import { paraInforme } from "../src/dominio/medicion/idiomas-informe.js";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { calcular, efectoFuentes, noAportan, pasos, sinSuPareja } from "../src/dominio/medicion/indicador.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { mapa } from "../src/dominio/medicion/panorama.js";
import { calculoEn } from "../src/dominio/medicion/sintaxis.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const M = "seguimiento", n = (k) => `P-${String(k).padStart(3, "0")}`, SI_NO = [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }];
const fuente = (id, cols, filas) => ({ id, nombre: id, medicion: M, cargada: "2026-12-31", columnas: Object.fromEntries(cols.map((c) => [c, c])), preguntas: {}, sinOpciones: {}, filas: filas.map((f) => Object.fromEntries(cols.map((c, k) => [c, f[k]]))) });
const CURSO = () => fuente("Curso", ["cod", "mercado", "termino"], Array.from({ length: 10 }, (_, k) => [n(k + 1), k % 2 ? "Sur" : "Norte", k < 8 ? "Sí" : "No"]));
const EXCEL = () => fuente("Recojo", ["cod", "entrega"], [[1, "Sí"], [2, "Sí"], [3, "Sí"], [4, "Sí"], [5, "No"], [6, "No"], [20, "Sí"], [21, "No"]].map(([k, x]) => [n(k), x]));
/** Terminaron el curso ocho: cuatro entregan separado, dos no, y P-007 y P-008 no figuran en la segunda fuente. P-020 y P-021 solo figuran en ella. */
const estudio = (fuentes = [CURSO(), EXCEL()], meta = 60) => conIndicador({ ...estudioVacio("x"), nombre: "Mercados", uno: "vendedor", varios: "vendedores", fuentes, valores: {}, repetidos: {}, padron: [],
  variables: [{ id: "cod", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "¿Cuál es el código?", ayuda: "", prefijo: "P", cifras: 3 }, { id: "mercado", clase: "opciones", cruce: true, nombre: "Mercado", pregunta: "¿Qué mercado?", ayuda: "", opciones: [{ valor: "norte", rotulo: "Norte" }, { valor: "sur", rotulo: "Sur" }] },
    { id: "termino", clase: "opciones", nombre: "Terminó el curso", pregunta: "¿Terminó el curso?", ayuda: "", opciones: SI_NO }, { id: "entrega", clase: "opciones", nombre: "Entrega separado", pregunta: "¿Entrega separado?", ayuda: "", opciones: SI_NO }],
  indicadores: [{ id: "i1", nombre: "Entregan separado", origen: "Equipo", meta, tipo: "porcentaje", une: "todas", cond: [{ id: "c", v: "entrega", vals: ["si"] }], base: [{ id: "b", v: "termino", vals: ["si"] }], num: null, den: null }] }, "i1");
const cifra = (e) => { const c = calcular(e, ordenar(e), M); return [c.si, c.conDato, c.pendientes, c.sinDato, ...[c.cifra, c.minimo, c.maximo].map((x) => x && Number(x.toFixed(1)))]; };

test("relación: a quien no figura en la otra fuente le falta un dato, y la cifra lleva su rango", () => {
  // 4 de 6. Si los dos que faltan no entregan, 4 de 8. Si entregan, 6 de 8
  const e = estudio(), o = ordenar(e); assert.deepEqual(cifra(e), [4, 6, 2, 2, 66.7, 50, 75]); assert.deepEqual(cifra(estudio([EXCEL(), CURSO()])), cifra(e));
  assert.deepEqual(sinSuPareja(e, o, M).map((x) => [x.fuente.nombre, x.registros, x.faltan.map((v) => v.id)]), [["Curso", 2, ["entrega"]]]);
  assert.deepEqual(noAportan(e, o, M).map((x) => [x.fuente.nombre, x.registros, x.de]), [["Recojo", 2, 8]]); // de ellos no se sabe si terminaron el curso
  assert.deepEqual(pasos(e, o, M).map((x) => x.n), [10, 8, 6, 4]);
  assert.deepEqual(efectoFuentes(e, o, M), []); // ninguna de las dos da una cifra sola
});
test("relación: la meta solo se da por alcanzada si lo que falta no puede cambiarla", () => {
  const meta = (m) => { const e = estudio(undefined, m); return [cifrasPorMedicion(e, ordenar(e)).filas[0].meta, informe(e, ordenar(e), "2026-12-31").indicadores[0].estadoMeta]; };
  assert.deepEqual([meta(60), meta(50)], [["Por confirmar", "Alcanzada, por confirmar"], ["Alcanzada", "Alcanzada"]]); assert.equal(meta(80)[0], "No alcanzada");
});
test("relación: dos fuentes sin casos en común no se complementan, y la que preguntó menos queda fuera", () => {
  const otra = fuente("Otra", ["cod", "termino"], [[n(30), "Sí"], [n(31), "Sí"]]), todo = fuente("Todo", ["cod", "termino", "entrega"], [[n(1), "Sí", "Sí"], [n(2), "Sí", "No"]]), e = estudio([todo, otra]);
  assert.deepEqual(cifra(e), [1, 2, 0, 0, 50, 50, 50]); assert.deepEqual(noAportan(e, ordenar(e), M).map((x) => x.fuente.nombre), ["Otra"]);
  const lista = fuente("Lista", ["cod", "mercado"], [[n(1), "Norte"], [n(40), "Norte"]]); assert.deepEqual(cifra(estudio([todo, lista])), [1, 2, 0, 0, 50, 50, 50]); // no trae ninguna pregunta del indicador
  const menos = fuente("Menos", ["cod", "termino"], [[n(1), "Sí"], [n(41), "Sí"]]); assert.deepEqual(cifra(estudio([todo, menos])), [1, 2, 0, 0, 50, 50, 50]); // repite P-001 de una que ya lo trae todo
  // Una tercera fuente completa no borra lo que falta entre las otras dos: P-050 y P-051 se suman a las cuentas de antes
  assert.deepEqual(cifra(estudio([CURSO(), EXCEL(), fuente("Promotor", ["cod", "termino", "entrega"], [[n(50), "Sí", "Sí"], [n(51), "Sí", "No"]])])), [5, 8, 2, 2, 62.5, 50, 70]);
});
test("relación: con tres fuentes, el orden de carga no cambia el rango", () => {
  // Hace falta terminar el curso (base), entregar y vivir en el mercado Norte. P-001 está en A y B, y le falta el mercado, que C trae. P-002 cumple: la cifra va de 1 de 2 a 2 de 2
  const A = () => fuente("A", ["cod", "termino"], [[n(1), "Sí"]]), B = () => fuente("B", ["cod", "entrega"], [[n(1), "Sí"], [n(2), "Sí"]]), C = () => fuente("C", ["cod", "termino", "mercado"], [[n(2), "Sí", "Norte"]]), D = () => fuente("D", ["cod", "termino", "entrega"], [[n(1), "Sí", "Sí"]]);
  const con = (l) => { const e = estudio(l); e.indicadores[0].cond.push({ id: "m", v: "mercado", vals: ["norte"] }); return cifra(conIndicador(e, "i1")); }, ordenes = (l) => (l.length < 2 ? [l] : l.flatMap((x, k) => ordenes(l.toSpliced(k, 1)).map((y) => [x, ...y])));
  for (const l of [...ordenes([A, B, C]), ...ordenes([D, B, C]), ...ordenes([A, B, C, D])]) assert.deepEqual(con(l.map((f) => f())), [1, 1, 1, 1, 100, 50, 100], l.map((f) => f.name).join());
});
test("relación: Panorama, informe, fichas, Excel y sintaxis llevan el mismo rango", () => {
  const e = estudio(), o = ordenar(e), I = informe(e, o, "2026-12-31"), m = I.indicadores[0], t = m.limites.join(" ");
  assert.match(t, /2 vendedores de "Curso" no figuran en otra fuente con "Entrega separado"\. Cuentan como sin dato\./); assert.match(t, /entre 50\.0\s%\sy\s75\.0\s%/); assert.match(t, /"Recojo" \(2 de 8 registros\) no trae "Terminó el curso"/);
  // Norte: P-001, 003 y 005 con dato y P-007 sin dato, de 2 de 4 a 3 de 4. Sur: P-002, 004 y 006, y P-008
  assert.deepEqual(m.cruces[0].filas.map((f) => { const v = f.valores.at(-1); return [f.nombre, v.minimo, v.maximo]; }), [["Norte", 50, 75], ["Sur", 50, 75]]); assert.deepEqual(fichas(I, "mercado").fichas.map((f) => f.filas[0].meta), ["Por confirmar", "Por confirmar"]);
  assert.match(JSON.stringify(mapa(e, o, "mercado", M)), /"pendientes":1/);
  const h = expediente(e, o), l = h.find((x) => /c[aá]lculo/i.test(x.nombre)).filas, v = (r) => l.find((f) => f[0] === r)[1].v; assert.deepEqual([v("Cifra, en porcentaje").toFixed(1), v("Cifra mínima"), v("Cifra máxima"), v("vendedores por revisar o sin dato")], ["66.7", 50, 75, 2]);
  assert.equal(calculoEn(e, o, "r").indicadores[0].mediciones[0].cifra.toFixed(1), "66.7");
  const { estudio: x, traducir } = paraInforme(e); archivoEnIngles(escribirInforme(informe(x, ordenar(x), "2026-12-31"), "2026-12-31"), traducir); assert.deepEqual([...traducir.pendientes.fijos], []);
});
test("relación, pantalla: Resultados muestra el rango y quiénes faltan, e Inicio no da la meta por alcanzada", async () => {
  const a = await abrirApp({ hash: "#indicador", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: { ...estudio(), semilla: "prueba" } }) }); const t = a.texto("main");
  assert.match(t, /66\.7/); assert.match(t, /entre 50\.0/); assert.match(t, /La cifra la alcanza, y los datos que faltan pueden cambiarlo/); assert.match(t, /2 vendedores de "Curso" no figuran en otra fuente con entrega separado/); assert.deepEqual(a.errores, []);
});
test("relación: en un conteo y una suma, quien no figura en la otra fuente sube el máximo y no la cifra", () => {
  // Los que terminaron y entregan son 4. P-007 y P-008 terminaron y no figuran en la otra: hasta 6
  const e = estudio(), i = e.indicadores[0], con = (x, f, mas = []) => conIndicador({ ...e, ...(f && { fuentes: f }), variables: [...e.variables, ...mas], indicadores: [{ ...i, meta: null, ...x }] }, "i1");
  const c = calcular(con({ tipo: "conteo" }), ordenar(con({ tipo: "conteo" })), M); assert.deepEqual([c.cifra, c.minimo, c.maximo, c.pendientes, c.sinDato], [4, 4, 6, 2, 2]);
  // Entregas de 10, 20, 30, 40, 5 y 5 suman 110. De los dos que faltan, entre 0 y 100 cada uno. P-020 entregó 90 y no se sabe si terminó: queda fuera
  const dos = fuente("Recojo", ["cod", "kilos"], [[1, 10], [2, 20], [3, 30], [4, 40], [5, 5], [6, 5], [20, 90]].map(([k, x]) => [n(k), x])), s = con({ tipo: "suma", cond: [], num: "kilos" }, [CURSO(), dos], [{ id: "kilos", clase: "entero", nombre: "Kilos", pregunta: "¿Cuántos kilos?", ayuda: "", minimo: 0, maximo: 100, unidad: "kg" }]);
  for (const x of [s, { ...s, fuentes: [dos, s.fuentes[0]] }]) { const t = calcular(x, ordenar(x), M); assert.deepEqual([t.cifra, t.minimo, t.maximo, t.sinDato], [110, 110, 310, 2]); }
});
