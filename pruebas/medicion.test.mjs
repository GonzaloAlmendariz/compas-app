// Cuentas hechas a mano sobre el estudio de ejemplo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
import { armarFuente, emparejar, faltaParaCargar, leerPadron } from "../src/datos/fuentes.js";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { escribirXlsx, leerXlsx } from "../src/datos/xlsx.js";
import { cambiarOpcion, cambiosDesdeFijada, cuenta, enLista, fijar, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { cambiosDesdeEntrega, claveDeCasos, expediente, registrarEntrega } from "../src/dominio/medicion/entregas.js";
import { avance, calcular, comparar, contraFijada, cruzar, efectos } from "../src/dominio/medicion/indicador.js";
import { claveLectura, leer, leerCodigo, ordenar, ordenarRegistros, revision, valorDecidido } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";

const nuevo = () => structuredClone(ESTUDIO_EJEMPLO), r1 = (x) => Math.round(x * 10) / 10, de = (e, id) => e.variables.find((v) => v.id === id);
const f = { autor: "Ana Prueba", fecha: "2026-12-30", motivo: "Prueba" };
const cifras = (c) => [c.si, c.conDato, c.pendientes, r1(c.cifra), r1(c.minimo), r1(c.maximo)];
const cuentan = (e, vals) => { e.indicadores[0].cond[0].vals = vals; }, sinId = (i) => ({ ...i, cond: i.cond.map(({ id, ...c }) => c), base: i.base.map(({ id, ...c }) => c) });
/** Acepta todas las propuestas y elige el registro de Kobo en el repetido. */
function aceptar(e) {
  for (const l of revision(e, ordenar(e)).pendientes) if (l.propuesta) e.valores[l.clave] = { valor: l.propuesta.valor, ...f };
  e.repetidos["base|H-003"] = { registro: "kobo:2", ...f };
  return e;
}

test("medición: cifra y rango antes de revisar", () => {
  // 17 hogares. Con dato: Kobo sin H-003 (001, 002, 004, 005 suman; 006 no) y encuesta 012, 014, 017 suman; 013, 015 no. 7 de 10. Quedan 7.
  const e = nuevo(); assert.deepEqual(cifras(calcular(e, ordenar(e), "base")), [7, 10, 7, 70, 41.2, 82.4]); // 7/17 y 14/17
});
test("medición: propuestas aceptadas", () => {
  // Suman además 007, 008 y 011. Entra H-003 de Kobo, que no trata. "ninguno" y "a veces" no tienen propuesta, y el 9 tampoco. 10 de 14.
  const e = aceptar(nuevo()); assert.deepEqual(cifras(calcular(e, ordenar(e), "base")), [10, 14, 3, 71.4, 58.8, 76.5]);
  e.valores["h_tratamiento|zonal|=ninguno"] = { valor: "no_trata", ...f };
  assert.deepEqual(cifras(calcular(e, ordenar(e), "base")), [10, 15, 2, 66.7, 58.8, 70.6]); // la misma cuenta que la propuesta aprobada
  e.repetidos["base|H-003"].registro = "zonal:0"; assert.deepEqual(cifras(calcular(e, ordenar(e), "base")).slice(0, 3), [11, 15, 2]);
});
test("medición: propuestas con motivo y sin adivinar", () => {
  const e = nuevo(), t = de(e, "h_tratamiento"), p = (x) => leer(t, x).propuesta?.valor ?? null;
  assert.deepEqual(["hervida", "cloro", "clorada", "filtro", "a veces", "ninguno", "9", "no hierve", "h"].map(p), ["hierve", "clora", "clora", "filtra", null, null, null, null, null]);
  assert.equal(leer(t, " HIERVE ").valor, "hierve"); assert.equal(leer(t, "no_trata").valor, "no_trata");
  assert.equal(leer(de(e, "h_region"), "Lad.").propuesta.valor, "ladera"); assert.equal(leer(de(e, "h_region"), "La").propuesta, undefined);
});
test("medición: códigos y números", () => {
  const e = nuevo(), c = de(e, "h_codigo"), n = de(e, "h_integrantes");
  assert.deepEqual(["h3", "012", "H 18", 7, "H-0007", "X-3", "1234", ""].map((x) => leerCodigo(c, x)), ["H-003", "H-012", "H-018", "H-007", "H-007", null, null, null]);
  assert.equal(leer(n, "5").valor, 5); assert.equal(leer(n, 5).valor, 5); assert.equal(leer(n, "21").falta, "fueraDeRango"); assert.equal(leer(n, "2.5").falta, "noReconocido"); assert.equal(leer(n, "5 pers.").propuesta.valor, 5); assert.equal(leer(n, "3 a 4").falta, "noReconocido");
  assert.ok(valorDecidido(n, "30").error); assert.equal(valorDecidido(c, "h9").valor, "H-009");
});
test("medición: una equivalencia se propone en la fuente siguiente y no se aplica sola", () => {
  const e = aceptar(nuevo()); e.valores["h_tratamiento|zonal|=ninguno"] = { valor: "no_trata", ...f };
  e.fuentes.push({ ...structuredClone(e.fuentes[1]), id: "lista", nombre: "Lista", filas: [{ h_codigo: "h18", h_tratamiento: "ninguno", h_region: "Ribera", h_integrantes: 3 }, { h_codigo: "h19", h_tratamiento: "1", h_region: "Ribera", h_integrantes: 3 }] });
  const x = revision(e, ordenar(e)).pendientes.filter((l) => l.fuente.id === "lista");
  assert.deepEqual(x.map((l) => [l.crudo, l.propuesta?.valor ?? null]), [["ninguno", "no_trata"], ["1", null]]); // el código 1 es de otro cuestionario
  assert.match(x[0].propuesta.motivo, /oficina zonal/);
});
test("medición: el dato original no cambia y una decisión se retira", () => {
  const e = nuevo(), antes = JSON.stringify(e.fuentes), c = calcular(e, ordenar(e), "base");
  aceptar(e); expediente(e, ordenar(e)); assert.equal(JSON.stringify(e.fuentes), antes);
  for (const k of Object.keys(e.valores)) if (e.valores[k].autor === f.autor) delete e.valores[k];
  e.repetidos = {}; assert.deepEqual(calcular(e, ordenar(e), "base"), c);
});
test("medición: repetidos iguales no piden decisión y los que difieren en un cruce no afectan el total", () => {
  const e = nuevo(); e.fuentes[1].filas[0] = { h_codigo: "3", h_tratamiento: "No trata", h_region: "Ribera", h_integrantes: 4 };
  assert.equal(revision(e, ordenar(e)).repetidos.length, 0); assert.equal(calcular(e, ordenar(e), "base").conDato, 11);
  e.fuentes[1].filas[0].h_region = "Ladera"; const o = ordenar(e);
  assert.equal(revision(e, o).repetidos.length, 1); assert.equal(calcular(e, o, "base").conDato, 11);
  assert.equal(cruzar(e, o, "base", "h_region").at(-1).nombre, null);
});
test("medición: un registro sin código válido queda por revisar", () => {
  const e = aceptar(nuevo()); e.fuentes[0].filas[0].h_codigo = "sin dato"; const o = ordenar(e), c = calcular(e, o, "base");
  assert.deepEqual([c.si, c.conDato, c.total], [9, 13, 17]);
  e.valores[claveLectura(de(e, "h_codigo"), "kobo", 0, "sin dato")] = { valor: "H-001", ...f }; assert.equal(calcular(e, ordenar(e), "base").si, 10);
});
test("medición: los cruces suman el total", () => {
  const e = aceptar(nuevo()), o = ordenar(e), t = calcular(e, o, "base");
  for (const c of ["h_region", "h_integrantes", "grupo"]) assert.deepEqual(cruzar(e, o, "base", c).reduce((a, x) => [a[0] + x.si, a[1] + x.conDato, a[2] + x.total], [0, 0, 0]), [t.si, t.conDato, t.total], c);
  // Ribera: 001 hierve, 003 no trata, 007 hierve
  assert.deepEqual(cifras(cruzar(e, o, "base", "h_region").find((x) => x.nombre === "Ribera")).slice(0, 4), [2, 3, 0, 66.7]);
});
test("medición: efecto de cada decisión", () => {
  const e = aceptar(nuevo()); e.valores["h_tratamiento|zonal|=ninguno"] = { valor: "no_trata", ...f };
  const x = efectos(e, ordenar(e), "base"), n = (t) => x.find((y) => y.nombre === t);
  assert.equal(r1(n('"1"').minimo), 53.3); assert.equal(r1(n('"4"').maximo), 80); assert.equal(r1(n('"ninguno"').maximo), 73.3); // 8, 12 y 11 de 15
  assert.equal(r1(n("H-003, repetido").minimo), 73.3); // hervida, 11 de 15
  // "hervida" está en H-003, que se apartó, y en H-007: 9 de 15
  assert.equal(r1(n('"hervida"').minimo), 60); assert.ok(x.every((y, i) => !i || x[i - 1].mueve >= y.mueve));
});
test("medición: el efecto coincide con recalcular toda la base", () => {
  const e = aceptar(nuevo()), o = ordenar(e);
  for (const x of efectos(e, o, "base").filter((y) => y.tipo === "valor")) {
    const v = de(e, "h_tratamiento").opciones.filter((q) => q.valor !== e.valores[x.clave].valor).map((q) => { const c = structuredClone(e); c.valores[x.clave].valor = q.valor; return calcular(c, ordenar(c), "base").cifra; });
    assert.ok(Math.abs(Math.min(...v) - x.minimo) < 1e-9 && Math.abs(Math.max(...v) - x.maximo) < 1e-9, x.nombre);
  }
});
test("medición: comparación entre mediciones y grupos", () => {
  const e = aceptar(nuevo()); e.valores["h_tratamiento|zonal|=ninguno"] = { valor: "no_trata", ...f };
  const c = comparar(e, ordenar(e), "base", "cierre");
  // Cierre: 19 hogares, uno sin respuesta, 3 no tratan: 15 de 18
  assert.deepEqual(cifras(c.total.despues), [15, 18, 1, 83.3, 78.9, 84.2]); assert.equal(r1(c.total.cambio.valor), 16.7); // 83.3 - 66.7
  assert.deepEqual([r1(c.total.cambio.minimo), r1(c.total.cambio.maximo)], [8.4, 25.4]); // 15/19 - 12/17 y 16/19 - 10/17
  // Con intervención, línea base: 001 004 005 008 suman; 003 009 015 no; 010 por revisar: 4 de 7. Cierre: 001 003 004 005 008 009 015 019 suman; 010 no: 8 de 9
  assert.deepEqual(cifras(c.grupos[0].antes).slice(0, 3), [4, 7, 1]); assert.deepEqual(cifras(c.grupos[0].despues).slice(0, 3), [8, 9, 0]);
  // De comparación, línea base: 002 007 011 012 014 017 suman; 006 013 no; 016 por revisar: 6 de 8. Cierre: 002 007 011 012 013 017 018 suman; 006 016 no; 014 por revisar: 7 de 9
  assert.deepEqual(cifras(c.grupos[1].antes).slice(0, 3), [6, 8, 1]); assert.deepEqual(cifras(c.grupos[1].despues).slice(0, 3), [7, 9, 1]);
  assert.equal(r1(c.entre.valor), 29); // (88.9 - 57.1) - (77.8 - 75)
  assert.equal(c.nivel, "comparable"); assert.equal(c.enAmbas, 17);
  // Por otro cruce: cada registro cuenta en la categoría de su medición, y las categorías suman el total
  const r = comparar(e, ordenar(e), "base", "cierre", "h_region"); assert.deepEqual(r.total, c.total);
  for (const k of ["antes", "despues"]) assert.equal(r.grupos.reduce((s, g) => s + g[k].si, 0), c.total[k].si); assert.ok(r.grupos.length > 1);
  e.fuentes[1].sinOpciones = { h_tratamiento: ["filtra"] }; assert.equal(comparar(e, ordenar(e), "base", "cierre").nivel, "reservas");
  e.fuentes[2].preguntas.h_tratamiento = "distinta"; assert.equal(comparar(e, ordenar(e), "base", "cierre").nivel, "no");
});
test("medición: definición fijada", () => {
  const e = aceptar(nuevo()); assert.deepEqual(cambiosDesdeFijada(e), []); assert.equal(contraFijada(e, "base"), null);
  cuentan(e, ["hierve", "clora"]); assert.deepEqual(cambiosDesdeFijada(e), ["cuenta"]); assert.equal(r1(contraFijada(e, "base").cifra), 71.4);
  assert.equal(fijar(e, "Ana", "2026-12-30").fijada.conDatos, true);
});
test("medición: la definición fijada se calcula con sus propias opciones", () => {
  const e = nuevo(), t = de(e, "h_tratamiento"); t.opciones = t.opciones.filter((o) => o.valor !== "filtra"); cuentan(e, ["hierve", "clora"]);
  assert.deepEqual(cifras(calcular(e, ordenar(e), "base")).slice(0, 2), [6, 9]); assert.deepEqual(cifras(contraFijada(e, "base")).slice(0, 2), [7, 10]);
  const n = nuevo(), u = de(n, "h_tratamiento"); u.opciones = u.opciones.filter((o) => o.valor !== "no_trata"); // retirar la que no suma llevaría la cifra a 100 %
  assert.deepEqual(cifras(contraFijada(n, "base")).slice(0, 2), [7, 10]);
});
test("medición: dos variables con el mismo nombre dan un error y no una falla", () => {
  const e = nuevo(); for (const v of e.variables) if (v.id === "h_tratamiento") v.id = "h_codigo";
  assert.ok(validarEstandar(e).some((x) => /dos variables/.test(x.texto)));
});
test("medición: avance de la muestra", () => {
  const e = nuevo(), a = avance(e, ordenar(e), "base"); assert.deepEqual([a.previstos, a.recibidos, a.faltan], [20, 17, ["H-018", "H-019", "H-020"]]);
});
test("medición: formulario de Kobo", () => {
  const [s, c, a] = xlsform(nuevo(), "20261230");
  assert.deepEqual(s.filas.map((f2) => f2[0]), ["type", "start", "end", "text", "begin_group", "select_one h_region_op", "integer", "end_group", "begin_group", "select_one h_tratamiento_op", "integer", "select_one h_recipiente_op", "integer", "calculate", "end_group", ...Array(4).fill("calculate")]); // Litros por persona, tres porcentajes y la base del hervor
  assert.equal(s.filas[3][6], "regex(., '^H-[0-9]{3}$')"); assert.equal(s.filas[6][6], ". >= 1 and . <= 20"); assert.equal(c.filas.length, 13); assert.equal(a.filas[1][0], "Agua en seis regiones"); assert.equal(s.filas.find((x) => x[1] === "h_minutos")[5], "${h_tratamiento} = 'hierve'");
  const e = nuevo(); e.variables = e.variables.filter((v) => v.id !== "h_region"); assert.ok(!JSON.stringify(xlsform(e, "1")).includes("h_region"));
});
test("medición: errores del estándar", () => {
  assert.deepEqual(validarEstandar(nuevo()), []); assert.ok(validarEstandar(estudioVacio("x")).length >= 3);
  const e = nuevo(); cuentan(e, ["hierve", "clora", "filtra", "no_trata"]); assert.match(validarEstandar(e)[0].texto, /100 %/);
  const t = nuevo(); de(t, "h_integrantes").tramos = [1, 6, 4]; assert.equal(validarEstandar(t).length, 1);
  const o = cambiarOpcion(de(nuevo(), "h_tratamiento"), "filtra", "Usa filtro", true); assert.equal(o.valor, "usa_filtro"); assert.equal(cambiarOpcion(de(nuevo(), "h_tratamiento"), "filtra", "Usa filtro", false).valor, "filtra");
  assert.equal(enLista(['"Sí"', '"Otro"'], "o"), '"Sí" u "Otro"'); assert.match(cuenta(nuevo()), /"Hierve", "Clora" o "Filtra"/);
});
test("medición: emparejar columnas por nombre y por contenido", () => {
  const e = nuevo(), hoja = { nombre: "x", filas: [["ID", "Nombre", "REG", "Agua", "N1", "N2"], ["012", "Rosa", "CUMBRE", "hervida", "4", "1"], ["013", "Luis", "LADERA", "cloro", "5", "4"], ["014", "Eva", "QUEBRADA", "hierve", "3", "2"]] };
  const m = emparejar(e, hoja); assert.deepEqual([m.h_codigo.columna, m.h_region.columna, m.h_tratamiento.columna, m.h_integrantes], [0, 2, 3, undefined]); // dos columnas de números: no se elige
  const s = emparejar(e, { nombre: "s", filas: [["ID", "P14", "P03"], ["012", "1", "4"]] }); assert.deepEqual([s.h_integrantes, s.h_tratamiento], [{ columna: 2, por: "fuente", de: "Encuesta de otra oficina" }, { columna: 1, por: "fuente", de: "Encuesta de otra oficina" }]); // otra fuente ya trajo esas columnas
  const k = emparejar(e, { nombre: "k", filas: [["_id", "datos/h_codigo", "h_tratamiento", "h_region", "h_integrantes"], [1, "H-001", "hierve", "ribera", 3]] }); assert.equal(k.h_codigo.columna, 1); assert.equal(k.h_codigo.por, "nombre");
  const columnas = { h_codigo: 0, h_tratamiento: 3, h_region: 2 }; assert.equal(faltaParaCargar(e, columnas, "Nueva"), ""); assert.match(faltaParaCargar(e, { h_codigo: 0 }, "Nueva"), /Ningún indicador tiene todas sus columnas/);
  const x = armarFuente(e, { hoja, columnas, nombre: "Nueva", archivo: "a.xlsx", medicion: "base", pregunta: "igual", cargada: "2026-12-30" }); assert.ok(!JSON.stringify(x).includes("Rosa")); assert.equal(x.filas.length, 3);
});
test("medición: el número de fila no se toma como código", () => {
  const e = nuevo(), m = (cab, ...f2) => emparejar(e, { nombre: "x", filas: [cab, ...f2] });
  const x = m(["N°", "Cód. hogar", "Tratamiento", "Personas"], [1, "H 18", "hervida", 3], [2, "H 19", "clorada", "4 pers."], [3, 20, "Hierve", 6]);
  assert.deepEqual([x.h_codigo.columna, x.h_tratamiento.columna, x.h_integrantes.columna], [1, 2, 3]);
  assert.equal(m(["N°", "Tratamiento"], [1, "Hierve"], [2, "Clora"]).h_codigo, undefined); // sin indicio, elige la persona
});
test("medición: una fuente sin un cruce no llena la revisión", () => {
  const e = nuevo(), antes = revision(e, ordenar(e)).pendientes.length; delete e.fuentes[3].columnas.h_region; for (const x of e.fuentes[3].filas) delete x.h_region;
  assert.equal(revision(e, ordenar(e)).pendientes.length, antes); assert.equal(cruzar(e, ordenar(e), "cierre", "h_region").length, 1);
});
test("medición: padrón pegado", () => {
  const c = de(nuevo(), "h_codigo"), p = leerPadron("Código\tGrupo\nh1\tCon\nH-002\tSin\nh1\tCon\nxx9\t", (x) => leerCodigo(c, x)); assert.deepEqual(p, { filas: [{ codigo: "H-001", grupo: "Con" }, { codigo: "H-002", grupo: "Sin" }], malos: ["xx9"] });
});
test("medición: la ficha en Excel va y vuelve igual", () => {
  const e = nuevo(), x = fichaDesdeHojas(leerXlsx(escribirXlsx(hojasDeFicha(e)))); assert.deepEqual(x.variables, e.variables); assert.deepEqual(x.indicadores.map(sinId), e.indicadores.map(sinId)); assert.deepEqual([x.uno, x.varios], [e.uno, e.varios]);
  assert.throws(() => fichaDesdeHojas([{ nombre: "Hoja1", filas: [] }]), /plantilla/);
});
test("medición: el expediente no lleva códigos y su cuenta es la de la app", () => {
  const e = aceptar(nuevo()), o = ordenar(e), hojas = expediente(e, o, { semilla: "s" }), todo = JSON.stringify(hojas), h = (n) => hojas.find((x) => x.nombre === n).filas;
  assert.ok(!/H-\d{3}/.test(todo)); assert.ok(!/"h\d+"/.test(todo));
  assert.deepEqual(h("calculo").slice(3, 6).map((x) => x[1].v), [10, 14, 3]); assert.deepEqual(h("calculo").slice(3, 6).map((x) => x[2].v), [15, 18, 1]);
  const casos = h("base").filter((x) => x[0] === claveDeCasos(e, o, "s").get("H-001")); assert.equal(casos.length, 2); // el mismo caso en las dos mediciones
  assert.match(JSON.stringify(expediente(e, o, { sinCodigos: false })), /H-001/);
});
test("medición: el expediente avisa qué cambió desde que se descargó", () => {
  const e = nuevo(); assert.deepEqual(cambiosDesdeEntrega(e), []); e.entrega = registrarEntrega(e, "2026-12-31"); e.revisor = "Otra"; assert.deepEqual(cambiosDesdeEntrega(e), []);
  e.fuentes[0].medicion = "cierre"; assert.deepEqual(cambiosDesdeEntrega(e), ["las fuentes"]); e.indicadores[0].meta = 90; assert.deepEqual(cambiosDesdeEntrega(e), ["el estándar", "las fuentes"]);
});
test("medición: una variable no toma el nombre de una columna de la base", () => {
  const v = estudioVacio("x"); v.variables[1].id = "medicion"; v.indicadores[0].cond[0].v = "medicion"; assert.ok(validarEstandar(v).some((x) => /medicion/.test(x.texto)));
  // Un estudio que ya tenía datos conserva su nombre, y la fórmula lee la columna de la respuesta: caso, medicion, grupo, región, tamaño y respuesta es la F. El papel de cada caso está en la K
  const e = JSON.parse(JSON.stringify(nuevo()).replaceAll("h_tratamiento", "estado")), h = expediente(e, ordenar(e), { semilla: "s" }).find((x) => x.nombre === "calculo").filas;
  assert.match(h[3][1].f, /base!\$K\$2/); assert.match(expediente(e, ordenar(e), { semilla: "s" }).find((x) => x.nombre === "base").filas[1][10].f, /\$F2="Hierve"/);
});
test("medición: dos opciones con el mismo nombre en Kobo no se aceptan", () => {
  const e = nuevo(), o = de(e, "h_tratamiento").opciones; o[3].valor = "hierve"; assert.ok(validarEstandar(e).some((x) => /mismo nombre en Kobo/.test(x.texto)));
  assert.throws(() => fichaDesdeHojas(leerXlsx(escribirXlsx(hojasDeFicha(e)))), /repite el nombre en Kobo "hierve"/);
});
test("alcance: ordena los datos por revisar por cuánto pueden mover la cifra, sin decir hacia dónde", async () => {
  const { alcance } = await import("../src/dominio/medicion/indicador.js"), { ESTUDIO_EJEMPLO: e } = await import("../src/ejemplo/estudio.js"), { ordenar, revision } = await import("../src/dominio/medicion/ordenar.js");
  const o = ordenar(e), r = revision(e, o), a = alcance(e, o, r.pendientes, r.repetidos), de = (c) => a.get(r.pendientes.find((l) => l.crudo === c && l.variable.id === "h_tratamiento").clave);
  // Línea base, 7 de 10 con dato. Si "hervida" fuera "No trata", H-007 no cumple y H-003 deja de contradecirse: 7 de 12
  assert.ok(Math.abs(de("hervida").mueve - (70 - 700 / 12)) < 1e-9); assert.equal(de("hervida").indicador.id, "i_trata"); assert.deepEqual(Object.keys(de("cloro")).sort(), ["indicador", "mueve", "parte"]);
});

test("orden de la base: por opción del catálogo o por número, y lo que falta siempre al final", () => {
  const vars = [{ id: "c", clase: "codigo" }, { id: "t", clase: "opciones", opciones: [{ valor: "z" }, { valor: "a" }] }, { id: "n", clase: "entero" }];
  const r = [["H-10", "a", 9], ["H-2", null, 10], ["H-1", "z", null]].map(([codigo, t, n]) => ({ codigo, valores: { c: codigo, t, n } })), ver = (campo, sentido) => ordenarRegistros(r, vars, { campo, sentido }).map((x) => x.codigo).join();
  assert.equal(ver("codigo", 1), "H-10,H-2,H-1".split(",").reverse().join());
  assert.equal(ver("t", 1), "H-1,H-10,H-2");
  assert.equal(ver("n", -1), "H-2,H-10,H-1");
});
test("alcance: una fecha que falta y la usa un indicador también se mide, sin opciones que recorrer", async () => {
  const { alcance } = await import("../src/dominio/medicion/indicador.js");
  const e = { ...ESTUDIO_EJEMPLO, indicadores: [{ ...ESTUDIO_EJEMPLO.indicadores[0], id: "i_f", tipo: "promedio", num: "h_integrantes", cond: [], base: [], meta: null }], fuentes: ESTUDIO_EJEMPLO.fuentes.map((f, k) => (k ? f : { ...f, filas: f.filas.map((x, j) => (j ? x : { ...x, h_integrantes: "" })) })) };
  const o = ordenar(e), l = revision(e, o).pendientes.filter((x) => x.variable.id === "h_integrantes").map((x) => ({ ...x, variable: { ...x.variable, fecha: true } })); assert.ok(l.length);
  assert.ok(alcance(e, o, l, []).get(l[0].clave).mueve > 0);
});
