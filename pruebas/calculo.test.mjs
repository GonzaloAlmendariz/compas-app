import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluar, leerRespuesta, resultadoDe } from "../src/dominio/evaluar.js";
import { validarFicha } from "../src/dominio/ficha.js";
import { redondear, suma } from "../src/dominio/util.js";
import { FICHA_EJEMPLO } from "../src/ejemplo/ficha.js";

// Ficha mínima con cuentas que se hacen a mano: general 20 %, específica 80 %
const op = (id, peso, extra = {}) => ({ id, columna: id, texto: `Criterio ${id}`, peso, critico: false, clase: "opciones", opciones: [{ valor: "si", rotulo: "Sí", puntos: 100 }, { valor: "parcial", rotulo: "En parte", puntos: 50 }, { valor: "no", rotulo: "No", puntos: 0 }, { valor: "na", rotulo: "No aplica", noAplica: true }], ...extra });
const ficha = () => ({
  nombre: "Prueba", version: 1, campos: { codigo: "codigo", nombre: "nombre", region: "region", tipo: "tipo", fecha: "fecha" },
  catalogos: { region: [], tipo: [{ valor: "a", rotulo: "Agrícola" }, { valor: "b", rotulo: "Pecuaria" }] },
  partes: [{ id: "g", nombre: "General", peso: 20 }, { id: "e", nombre: "Específica", peso: 80 }],
  secciones: [
    { id: "s1", parte: "g", nombre: "Uno", peso: 100, tipos: [], criterios: [op("g1", 1), op("g2", 1)] },
    { id: "s2", parte: "e", nombre: "Dos", peso: 60, tipos: ["a"], criterios: [op("a1", 3), op("a2", 1)] },
    { id: "s3", parte: "e", nombre: "Tres", peso: 40, tipos: ["a"], criterios: [
      { id: "veneno", columna: "veneno", texto: "¿Usó?", peso: 1, critico: true, clase: "opciones", opciones: [{ valor: "si", rotulo: "Sí", puntos: 0, falla: true }, { valor: "no", rotulo: "No", puntos: 100 }] },
      { id: "metros", columna: "metros", texto: "Metros", peso: 1, critico: false, clase: "numero", minimo: 0, maximo: 50, unidad: "m", tramos: [{ desde: 0, puntos: 0 }, { desde: 2, puntos: 50 }, { desde: 5, puntos: 100 }] }] },
    { id: "s4", parte: "e", nombre: "Cuatro", peso: 100, tipos: ["b"], criterios: [op("b1", 1)] },
  ],
  niveles: [{ id: "alto", nombre: "Alcanza", desde: 75 }, { id: "medio", nombre: "Mejoras", desde: 60 }, { id: "bajo", nombre: "No alcanza", desde: 0 }],
});
const todo = { g1: "si", g2: "si", a1: "si", a2: "si", veneno: "no", metros: 6 };
const calc = (r, f = ficha(), tipo = "a") => evaluar(f, { tipo, respuestas: r });

test("todo cumplido da 100 y nada cumplido da 0", () => {
  assert.equal(calc(todo).puntaje, 100);
  assert.equal(calc({ ...todo, g1: "no", g2: "no", a1: "no", a2: "no", metros: 0 }).puntaje, 16); // queda el criterio crítico: 80 × 40 % × 1/2
});

test("suma ponderada hecha a mano", () => {
  // General: (100+50)/2 = 75 → 15. Dos: (3×50 + 1×100)/4 = 62.5 → 80×0.6×0.625 = 30. Tres: (100+50)/2 = 75 → 80×0.4×0.75 = 24. Total 69
  const e = calc({ g1: "si", g2: "parcial", a1: "parcial", a2: "si", veneno: "no", metros: 3 });
  assert.equal(e.puntaje, 69);
  assert.deepEqual(e.partes.map((p) => redondear(p.aporte, 4)), [15, 54]);
  assert.equal(resultadoDe(e), "medio");
});

test("cada tipo de producción usa solo sus secciones", () => {
  const e = calc({ g1: "si", g2: "no", b1: "parcial" }, ficha(), "b"); // 10 + 40
  assert.equal(e.puntaje, 50);
  assert.deepEqual(e.partes[1].secciones.map((s) => s.seccion.id), ["s4"]);
});

test("'No aplica' reparte su peso dentro de la sección", () => {
  const e = calc({ ...todo, a1: "na", a2: "parcial" }); // Dos vale 50 → 24, resto 20 + 32
  assert.equal(e.puntaje, 76);
  assert.equal(e.partes[1].secciones[0].criterios[0].peso, 0);
  assert.equal(e.pendientes.length, 0);
});

test("una sección completa que no aplica reparte su peso en la parte", () => {
  const e = calc({ ...todo, a1: "na", a2: "na", metros: 3 }); // Tres pasa a valer 80 y tiene 75 puntos → 60 + 20
  assert.equal(e.puntaje, 80);
  assert.equal(redondear(e.partes[1].secciones[1].peso, 6), 80);
});

test("si toda una parte no aplica, no hay puntaje", () => {
  const e = calc({ ...todo, g1: "na", g2: "na" });
  assert.equal(e.puntaje, null);
  assert.equal(e.sinBase, "General");
  assert.equal(resultadoDe(e), "incompleto");
});

test("una respuesta vacía deja la evaluación incompleta y da el rango posible", () => {
  const e = calc({ ...todo, a2: "" }); // a2 pesa 80×0.6×1/4 = 12
  assert.equal(e.puntaje, null);
  assert.deepEqual([e.minimo, e.maximo], [88, 100]);
  assert.equal(resultadoDe(e), "incompleto");
  assert.equal(calc({ ...todo, a2: undefined }).minimo, 88);
});

test("fuera de rango y no reconocido se tratan como pendientes, nunca como cero", () => {
  assert.equal(calc({ ...todo, metros: 500 }).pendientes[0].estado, "fueraDeRango");
  assert.equal(calc({ ...todo, metros: "seis" }).pendientes[0].estado, "noReconocido");
  assert.equal(calc({ ...todo, a1: "tal vez" }).pendientes[0].estado, "noReconocido");
  assert.equal(calc({ ...todo, metros: -1 }).pendientes[0].estado, "fueraDeRango");
});

test("los extremos del rango y de los tramos", () => {
  const m = ficha().secciones[2].criterios[1];
  for (const [v, p] of [[0, 0], [1.99, 0], [2, 50], ["2,5", 50], [4.9, 50], [5, 100], [50, 100]]) assert.equal(leerRespuesta(m, v).puntos, p, `${v}`);
  assert.equal(leerRespuesta(m, 50.01).estado, "fueraDeRango");
});

test("un criterio crítico incumplido manda aunque el puntaje sea alto o falten respuestas", () => {
  const e = calc({ ...todo, veneno: "si" }); // 100 - 16
  assert.equal(e.puntaje, 84);
  assert.equal(resultadoDe(e), "critico");
  assert.equal(e.alertas[0].criterio.id, "veneno");
  assert.equal(resultadoDe(calc({ ...todo, veneno: "si", a1: "" })), "critico");
});

test("un criterio crítico sin responder no se da por cumplido", () => {
  const e = calc({ ...todo, veneno: "" });
  assert.equal(resultadoDe(e), "incompleto");
  assert.equal(e.alertas.length, 0);
});

test("un criterio con peso 0 solo alerta", () => {
  const f = ficha(); f.secciones[2].criterios[0].peso = 0;
  assert.equal(calc({ ...todo, metros: 3 }, f).puntaje, 84); // Tres depende solo de metros: 16
  assert.equal(resultadoDe(calc({ ...todo, veneno: "si" }, f)), "critico");
});

test("se acepta el valor del formulario o su rótulo, con o sin tildes y mayúsculas", () => {
  for (const v of ["si", "Sí", "SI", " sí "]) assert.equal(calc({ ...todo, a1: v }).puntaje, 100, v);
  assert.equal(calc(todo, ficha(), "Agrícola").puntaje, 100);
});

test("tipo vacío o desconocido no se calcula", () => {
  assert.equal(calc(todo, ficha(), "").sinBase, "tipo");
  assert.equal(calc(todo, ficha(), "z").puntaje, null);
});

test("el mínimo se compara con el puntaje redondeado que se ve", () => {
  const f = ficha(); f.niveles[0].desde = 69; // caso hecho a mano: 69 exacto
  assert.equal(resultadoDe(calc({ g1: "si", g2: "parcial", a1: "parcial", a2: "si", veneno: "no", metros: 3 }, f)), "alto");
  f.niveles[0].desde = 69.1;
  assert.equal(resultadoDe(calc({ g1: "si", g2: "parcial", a1: "parcial", a2: "si", veneno: "no", metros: 3 }, f)), "medio");
  assert.equal(redondear(74.95), 75); assert.equal(redondear(74.949), 74.9); assert.equal(redondear(1.005, 2), 1.01);
});

test("pesos que no suman 100", () => {
  assert.deepEqual(validarFicha(ficha()), []);
  const casos = [
    [(f) => { f.partes[0].peso = 10; }, /partes suman 90 %. Faltan 10/],
    [(f) => { f.partes[0].peso = 30; }, /partes suman 110 %. Sobran 10/],
    [(f) => { f.secciones[1].peso = 50; }, /"Específica", agrícola suman 90 %/],
    [(f) => { f.secciones[3].peso = 101; }, /"Específica", pecuaria suman 101 %/],
    [(f) => { f.secciones[0].peso = null; }, /El peso de "Uno" no es un número/],
    [(f) => { f.secciones[0].criterios.forEach((c) => { c.peso = 0; }); }, /ningún criterio tiene peso/],
  ];
  for (const [g, r] of casos) { const f = ficha(); g(f); assert.ok(validarFicha(f).some((e) => r.test(e.texto)), `${r} en ${JSON.stringify(validarFicha(f))}`); }
  const tres = ficha(); tres.partes = [33.33, 33.33, 33.34].map((peso, i) => ({ id: ["g", "e", "x"][i], nombre: `P${i}`, peso })); tres.secciones.push({ ...tres.secciones[0], id: "s5", parte: "x", criterios: [op("x1", 1)] });
  assert.deepEqual(validarFicha(tres), []);
});

test("otros errores de la ficha", () => {
  const casos = [
    [(f) => { f.secciones = f.secciones.filter((s) => s.id !== "s4"); }, /no tiene secciones para pecuaria/],
    [(f) => { f.secciones[0].criterios[1].columna = "g1"; }, /misma columna/],
    [(f) => { f.secciones[0].criterios[0].opciones[0].puntos = 120; }, /fuera de 0 a 100/],
    [(f) => { delete f.secciones[2].criterios[0].opciones[0].falla; }, /no indica qué respuesta lo incumple/],
    [(f) => { f.secciones[2].criterios[1].tramos[1].desde = 9; }, /de menor a mayor/],
    [(f) => { f.secciones[2].criterios[1].tramos[0].desde = 1; }, /primer tramo/],
    [(f) => { f.secciones[0].criterios[0].opciones[1].valor = "SI"; }, /dos opciones con el mismo valor/],
    [(f) => { f.niveles[1].desde = 80; }, /de mayor a menor/], [(f) => { f.niveles[2].desde = 5; }, /empezar en 0/],
    [(f) => { f.campos.codigo = ""; }, /Código del productor/], [(f) => { f.secciones[0].criterios = []; }, /no tiene criterios/],
  ];
  for (const [g, r] of casos) { const f = ficha(); g(f); assert.ok(validarFicha(f).some((e) => r.test(e.texto)), String(r)); }
});

test("en 3000 casos al azar, los aportes suman el puntaje y todo queda entre 0 y 100", () => {
  let s = 7; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const criterios = FICHA_EJEMPLO.secciones.flatMap((x) => x.criterios);
  for (let i = 0; i < 3000; i++) {
    const respuestas = Object.fromEntries(criterios.map((c) => [c.columna, azar() < 0.03 ? "" : c.clase === "numero" ? Math.floor(azar() * c.maximo) : c.opciones[Math.floor(azar() * c.opciones.length)].valor]));
    const e = evaluar(FICHA_EJEMPLO, { tipo: ["agricola", "pecuaria", "transformacion"][i % 3], respuestas });
    if (e.sinBase) continue;
    const pesos = suma(e.partes.flatMap((p) => p.secciones.flatMap((x) => x.criterios)), (x) => x.peso);
    assert.ok(Math.abs(pesos - 100) < 1e-9, "los pesos efectivos suman 100");
    assert.ok(e.minimo >= 0 && e.maximo <= 100 && e.minimo <= e.maximo);
    if (e.puntaje !== null) assert.ok(Math.abs(suma(e.partes.flatMap((p) => p.secciones.flatMap((x) => x.criterios)), (x) => x.aporte ?? 0) - e.puntaje) <= 0.0501);
  }
});
