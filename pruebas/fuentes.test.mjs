// Plantillas, hojas desordenadas y actualización de una fuente. Cuentas hechas a mano sobre el estudio de ejemplo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
import { armarFuente, emparejar, proponerFijos } from "../src/datos/fuentes.js";
import { filaDeEncabezado, hojasConDatos, tablaDesde } from "../src/datos/hojas.js";
import { hojasDePlantilla, leerPlantilla } from "../src/datos/plantilla.js";
import { escribirXlsx, leerXlsx } from "../src/datos/xlsx.js";
import { actualizarFuente } from "../src/dominio/medicion/actualizar.js";
import { cruzar } from "../src/dominio/medicion/indicador.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { porRepetir, repetirPedidos, agregarPedido, casosParaPlantilla, estadoPedidos, faltaEnPedido, mensajeDe, pedidoDelArchivo, preguntasDelPedido, sinFuente } from "../src/dominio/medicion/pedidos.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";

const nuevo = () => structuredClone(ESTUDIO_EJEMPLO), f = { autor: "Ana Prueba", fecha: "2026-12-31", motivo: "Prueba" };
const columnas = (pares) => Object.fromEntries(Object.entries(pares).map(([v, x]) => [v, x.columna]));

test("plantilla: va y vuelve por Excel con sus columnas emparejadas y sin las filas sin responder", () => {
  const e = nuevo(), p = e.pedidos[2], casos = casosParaPlantilla(e, ordenar(e), "seguimiento");
  assert.equal(casos.length, 20); assert.deepEqual(casosParaPlantilla(e, ordenar(e), "cierre"), ["H-020"]); // el cierre ya tiene 19 de 20
  const hojas = leerXlsx(escribirXlsx(hojasDePlantilla(e, p, casos)));
  assert.deepEqual(hojas.map((h) => h.nombre), ["Instrucciones", "Registros", "Listas", "compas"]);
  assert.equal(leerPlantilla(e, hojas).vacia, true);
  hojas[1].filas[2] = ["H-002", "Clora", "Ladera", 3]; hojas[1].filas[5] = ["H-005", "", "Laguna", ""];
  const r = leerPlantilla(e, hojas); assert.equal(r.pedido.id, p.id); assert.equal(r.deOtro, false); assert.equal(r.hoja.filas.length, 3);
  const pares = emparejar(e, r.hoja); assert.deepEqual(Object.values(pares).map((x) => [x.columna, x.por]), [0, 1, 2, 3, 4, 5, 6].map((n) => [n, "nombre"]));
  const otro = nuevo(); otro.semilla = "distinta"; assert.equal(leerPlantilla(otro, hojas).deOtro, true);
  assert.equal(leerPlantilla(e, [{ nombre: "Datos", filas: [["a"], ["b"]] }]), null);
});
test("fuentes previstas: estado, requisitos y mensaje", () => {
  const e = nuevo(), estado = (hoy) => estadoPedidos(e, ordenar(e), hoy).map((p) => [p.estado, p.registros, p.porRevisar]);
  assert.deepEqual(estado("2026-12-31"), [["recibida", 6, 8], ["recibida", 6, 1], ["pendiente", 0, 0]]); // zonal: 5 textos, "5 pers.", "Lad." y el repetido H-003
  assert.equal(estado("2027-01-29")[2][0], "pendiente"); assert.equal(estado("2027-01-30")[2][0], "vencida");
  e.fuentes = e.fuentes.filter((x) => x.id !== "encuesta"); assert.equal(estado("2026-12-31")[1][0], "vencida"); // al retirarla vuelve a faltar
  assert.equal(faltaEnPedido(e, { nombre: "", responsable: "A", medicion: "base" }), "Falta el nombre de la fuente");
  assert.match(faltaEnPedido(e, { nombre: "registro de PROMOTORES", responsable: "A", medicion: "seguimiento" }), /Ya hay/);
  assert.equal(agregarPedido(e, { nombre: " Postas ", responsable: "Luis", medicion: "cierre" }).pedidos[3].id, "postas_cierre");
  assert.match(mensajeDe(e, e.pedidos[2], () => "29 ene 2027"), /una fila por hogar[^]*hasta el 29 ene 2027/);
});
test("hojas: encuentra el encabezado bajo los títulos, separa totales y nombra columnas vacías", () => {
  const e = nuevo(), hoja = { nombre: "Consolidado", filas: [["REPORTE DE HOGARES"], ["Oficina zonal", "", "2026"], [], ["Código", "Tratamiento del agua", "Región", "", "Región"], ["H-001", "Hierve", "Ribera", "x", "R1"], ["H-002", "Clora", "Ladera", "", "R2"], ["TOTAL", 2]] };
  assert.equal(filaDeEncabezado(e, hoja.filas), 3);
  const t = tablaDesde(hoja, 3); assert.deepEqual(t.filas[0], ["Código", "Tratamiento del agua", "Región", "Columna D", "Región (columna E)"]);
  assert.equal(t.totales, 1); assert.equal(t.filas.length, 3); assert.equal(tablaDesde(hoja, 3, { sinTotales: false }).filas.length, 4);
  // Sin nombres del estándar, decide el ancho de la tabla
  assert.equal(filaDeEncabezado(e, [["Padrón de agua potable"], ["N", "FAMILIA", "FORMA"], [1, "H-1", "hervida"], [2, "H-2", "cloro"]]), 1);
  assert.equal(filaDeEncabezado(e, [["HOGAR", "agua_trat"], ["h3", "hervida"]]), 0);
  assert.deepEqual(hojasConDatos([{ nombre: "a", filas: [["x"]] }, { nombre: "b", filas: [["x"], ["y"]] }]).map((h) => h.nombre), ["b"]);
});
test("actualizar una fuente: cuenta los cambios y conserva solo las decisiones que siguen siendo válidas", () => {
  const e = nuevo(), z = e.fuentes[1];
  e.valores = { ...e.valores, "h_tratamiento|zonal|=hervida": { valor: "hierve", ...f }, "h_tratamiento|zonal|=ninguno": { valor: "no_trata", ...f }, "h_integrantes|zonal|#1": { valor: 5, ...f } };
  e.repetidos = { "base|H-003": { registro: "zonal:0", ...f } };
  // Llega en otro orden, sin h9, con h8 corregido y con un hogar nuevo
  const filas = [["h20", "cloro", "meseta", "3"], ["h7", "hervida", "ribera", "5 pers."], ["h3", "hervida", "ribera", "4"], ["h8", "cloro", "ladera", "4"], ["h10", "a veces", "meseta", "3"], ["h11", "filtro", "quebrada", "2"]];
  const hoja = { nombre: "H", filas: [["HOGAR", "agua_trat", "ZONA", "miembros"], ...filas] }, nueva = armarFuente(e, { hoja, columnas: { h_codigo: 0, h_tratamiento: 1, h_region: 2, h_integrantes: 3 }, nombre: z.nombre, archivo: "nuevo.xlsx", cargada: "2026-12-31" });
  const r = actualizarFuente(e, z, nueva), { codigosRetirados, ...n } = r.resumen;
  assert.deepEqual(n, { nuevas: 1, cambiadas: 1, iguales: 4, retiradas: 1, conservadas: 3, perdidas: 1 }); assert.deepEqual(codigosRetirados, ["H-009"]);
  assert.equal(r.valores["h_integrantes|zonal|#1"].valor, 5); assert.equal(r.valores["h_tratamiento|zonal|=ninguno"], undefined); assert.equal(r.repetidos["base|H-003"].registro, "zonal:2");
  assert.equal(r.valores["h_tratamiento|encuesta|=1"].valor, "hierve"); assert.equal(r.fuentes[1].archivo, "nuevo.xlsx"); assert.equal(r.fuentes[1].nombre, z.nombre);
  const x = { ...e, ...r }, rev = revision(x, ordenar(x)); assert.equal(rev.elegidos.length, 1);
});
test("actualizar una fuente: un segundo registro del mismo caso reabre la elección", () => {
  const e = nuevo(), k = e.fuentes[0]; e.repetidos = { "base|H-003": { registro: "zonal:0", ...f } };
  const r = actualizarFuente(e, k, { ...k, filas: [...k.filas, { ...k.filas[2], h_tratamiento: "Clora" }] });
  assert.deepEqual(r.repetidos, {}); assert.equal(r.resumen.perdidas, 1); assert.equal(r.resumen.nuevas, 1);
  const igual = actualizarFuente(e, k, { ...k }); assert.deepEqual(igual.repetidos, e.repetidos); assert.equal(igual.resumen.iguales, 6);
});
test("corregir un valor ya reconocido: vale solo para ese registro, cambia la cifra y se puede retirar", async () => {
  const { claveCorreccion } = await import("../src/dominio/medicion/ordenar.js"), { calcular, efectos } = await import("../src/dominio/medicion/indicador.js"), { expediente } = await import("../src/dominio/medicion/entregas.js");
  const e = nuevo(), v = e.variables.find((x) => x.id === "h_tratamiento"), k = claveCorreccion(v, "kobo", 0);
  assert.equal(calcular(e, ordenar(e), "base").si, 7);
  e.valores[k] = { valor: "no_trata", ...f }; const o = ordenar(e), c = calcular(e, o, "base");
  assert.deepEqual([c.si, c.conDato, c.pendientes], [6, 10, 7]); assert.equal(o.registros[0].crudo.h_tratamiento, "Hierve"); // el original no se toca
  assert.equal(o.registros[3].valores.h_tratamiento, "hierve"); assert.equal(revision(e, o).resueltas.filter((l) => l.falta === "corregido").length, 1);
  const x = efectos(e, o, "base").find((y) => y.clave === k); assert.equal(Math.round(x.maximo * 10) / 10, 70); // con cualquiera de las otras tres respuestas vuelve a 7 de 10
  assert.ok(expediente(e, o).find((h) => h.nombre === "decisiones").filas.some((r) => r[3] === "Hierve" && r[4] === "No trata"));
  e.valores[k] = { valor: null, ...f }; assert.deepEqual([calcular(e, ordenar(e), "base").conDato, calcular(e, ordenar(e), "base").pendientes], [9, 8]);
  // Se corrige un código mal escrito y una región que ya estaba bien leída
  e.valores = { [claveCorreccion(e.variables[0], "kobo", 1)]: { valor: "H-018", ...f }, [claveCorreccion(e.variables.find((x) => x.id === "h_region"), "kobo", 1)]: { valor: "meseta", ...f } };
  const r = ordenar(e).registros[1]; assert.deepEqual([r.codigo, r.valores.h_region], ["H-018", "meseta"]);
  const mas = actualizarFuente(e, e.fuentes[0], { ...e.fuentes[0], filas: [{ h_codigo: "H-099", h_tratamiento: "Clora", h_region: "Ladera", h_integrantes: 1 }, ...e.fuentes[0].filas] });
  assert.equal(mas.valores["h_region|kobo|!2"].valor, "meseta"); // la corrección sigue a su fila
});
test("revisión: junta las filas con el mismo valor en una fuente y deja separarlas", async () => {
  const { juntarIguales } = await import("../src/dominio/medicion/ordenar.js"), e = nuevo(), k = e.fuentes[0].filas;
  k[0].h_integrantes = 99; k[1].h_integrantes = "99"; k[2].h_tratamiento = ""; k[3].h_tratamiento = ""; k[4].h_codigo = ""; k[5].h_codigo = "";
  const p = revision(e, ordenar(e)).pendientes.filter((l) => l.fuente.id === "kobo"), n = (x) => x.map((l) => [l.crudo, l.claves.length]);
  assert.deepEqual(n(juntarIguales(p)), [["99", 2], ["", 2], ["", 1], ["", 1]]); // los códigos vacíos quedan aparte
  assert.deepEqual(n(juntarIguales(p, new Set(["h_integrantes|kobo|99"]))), [["99", 1], ["99", 1], ["", 2], ["", 1], ["", 1]]);
});
test("un valor igual en todo el archivo: se propone por el nombre, cuenta en los cruces y no se inventa como dato llegado", () => {
  const e = nuevo(), hoja = { nombre: "Datos", filas: [["Código", "Tratamiento del agua", "Tamaño del hogar"], ["H-018", "Hierve", 4], ["H-019", "No trata", 3]] }, columnas = { h_codigo: 0, h_tratamiento: 1, h_integrantes: 2 };
  assert.deepEqual(proponerFijos(e, ["Hogares quebrada 2026"], columnas), { h_region: "quebrada" });
  assert.deepEqual(proponerFijos(e, ["Ribera y Ladera"], columnas), {}); // dos opciones: no se elige ninguna
  assert.deepEqual(proponerFijos(e, ["Quebradas"], columnas), {});
  assert.deepEqual(proponerFijos(e, ["Quebrada"], { ...columnas, h_region: 2 }), {}); // ya tiene columna
  const f = armarFuente(e, { hoja, columnas, nombre: "Quebrada", archivo: "q.xlsx", medicion: "seguimiento", pregunta: "igual", cargada: "2026-12-31", fijos: { h_region: "quebrada" } });
  e.fuentes.push(f); assert.deepEqual(f.filas[0], { h_codigo: "H-018", h_tratamiento: "Hierve", h_integrantes: 4 });
  const o = ordenar(e), suyos = o.registros.filter((r) => r.fuente === f);
  assert.deepEqual(suyos.map((r) => r.valores.h_region), ["quebrada", "quebrada"]); assert.equal(revision(e, o).pendientes.some((l) => l.fuente === f), false);
  assert.deepEqual(cruzar(e, o, "seguimiento", "h_region").filter((x) => x.conDato).map((x) => [x.nombre, x.si, x.conDato]), [["Quebrada", 1, 2]]);
  // Al actualizar con un archivo que sí trae la columna, manda la columna
  const otra = armarFuente(e, { hoja: { nombre: "D", filas: [["Código", "Tratamiento del agua", "Región"], ["H-018", "Hierve", "Meseta"]] }, columnas: { h_codigo: 0, h_tratamiento: 1, h_region: 2 }, nombre: "Quebrada", archivo: "q.xlsx", medicion: "seguimiento", pregunta: "igual", cargada: "2026-12-31", fijos: { h_region: "quebrada" } });
  assert.equal(otra.fijos, undefined); assert.equal(ordenar({ ...e, ...actualizarFuente(e, f, otra) }).registros.at(-1).valores.h_region, "meseta");
});
test("fuentes previstas por parte: una por región, con sus códigos y sin preguntar la región", () => {
  const e = nuevo(), n = { nombre: "Hogares", responsable: "", medicion: "seguimiento", parte: { variable: "h_region", cada: true } };
  assert.equal(faltaEnPedido(e, n), ""); Object.assign(e, agregarPedido(e, n));
  assert.equal(e.pedidos.length, 9); assert.equal(e.pedidos[3].nombre, "Hogares, Cumbre"); assert.match(faltaEnPedido(e, n), /cada opción/);
  const p = e.pedidos.find((x) => x.parte?.valor === "cumbre"), casos = casosParaPlantilla(e, ordenar(e), "seguimiento", p.parte);
  assert.deepEqual(casos, ["H-004", "H-012", "H-013"]);
  const hojas = leerXlsx(escribirXlsx(hojasDePlantilla(e, p, casos))); assert.equal(hojas[1].filas[0].includes("Región"), false);
  hojas[1].filas[1][1] = "Hierve"; assert.deepEqual(leerPlantilla(e, hojas).fijos, { h_region: "cumbre" });
  assert.match(mensajeDe(e, p, String), /^Hola:[^]*solo a Región: Cumbre/);
});
test("fuentes previstas: cada responsable recibe solo las preguntas de sus indicadores", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO); e.pedidos = agregarPedido({ ...e, pedidos: [] }, { nombre: "Medidores", responsable: "Elsa Yupanqui", medicion: "seguimiento", limite: "", parte: null, indicadores: ["i_litros"] }).pedidos;
  const p = e.pedidos[0]; assert.deepEqual(preguntasDelPedido(e, p).map((v) => v.id), ["h_codigo", "h_integrantes", "h_litros"]); assert.match(mensajeDe(e, p, String), /Trae solo las preguntas de "Litros de agua por persona al día"/);
  const h = hojasDePlantilla(e, p, ["H-001"]); assert.equal(h.find((x) => x.nombre === "Registros").filas[0].length, 3);
  // Nadie trae todavía la región, el tratamiento, los minutos ni el recipiente
  assert.deepEqual(sinFuente(e)[0].preguntas.map((v) => v.id), ["h_region", "h_tratamiento", "h_minutos", "h_recipiente"]);
  e.pedidos = agregarPedido(e, { nombre: "Hogares", responsable: "Rosa Inga", medicion: "seguimiento", indicadores: null }).pedidos; assert.deepEqual(sinFuente(e), []);
});
test("fuentes previstas: se reconoce por el nombre del archivo, si solo una coincide", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO), id = (x) => pedidoDelArchivo(e, x)?.id ?? null;
  assert.equal(id("REGISTRO_promotores seguimiento v2.xlsx"), "promotores_seguimiento"); assert.equal(id("encuesta otra oficina.xlsx"), null); // ya se recibió
  assert.equal(id("avance diciembre.xlsx"), null); e.pedidos.push({ id: "p2", nombre: "Promotores", responsable: "", medicion: "cierre", fuente: null });
  assert.equal(id("promotores.xlsx"), null); assert.equal(id("promotores cierre.xlsx"), "p2");
});

test("fuentes previstas: se repiten en otra medición con las mismas personas, sin duplicar", () => {
  const e = { ...structuredClone(ESTUDIO_EJEMPLO), pedidos: [{ id: "a_base", nombre: "Hogares", responsable: "Rosa", medicion: "base", limite: "2026-03-20", parte: { variable: "h_region", valor: "ladera" }, indicadores: ["i_trata"], fuente: "zonal" }, { id: "b_base", nombre: "Postas", responsable: "", medicion: "base", limite: "", parte: null, indicadores: null, fuente: null }, { id: "b_cierre", nombre: "Postas", responsable: "Luis", medicion: "cierre", limite: "", fuente: null }] };
  assert.deepEqual(porRepetir(e, "base", "cierre").map((p) => p.id), ["a_base"]); assert.deepEqual(porRepetir(e, "base", "base"), []);
  const l = repetirPedidos(e, "base", "cierre", "2026-11-30").pedidos; assert.equal(l.length, 4);
  assert.deepEqual(l[3], { id: "hogares_cierre", nombre: "Hogares", responsable: "Rosa", medicion: "cierre", limite: "2026-11-30", parte: { variable: "h_region", valor: "ladera" }, indicadores: ["i_trata"], fuente: null });
  assert.equal(repetirPedidos({ ...e, pedidos: l }, "base", "cierre", "").pedidos.length, 4); assert.equal(repetirPedidos(e, "base", "seguimiento", "").pedidos.length, 5); // la que no tiene responsable también, y se completa después
});
