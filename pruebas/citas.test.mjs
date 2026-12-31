// Cifras dentro de los textos del equipo, que se actualizan con los datos.
import assert from "node:assert/strict";
import { test } from "node:test";
import { avisosDeCifras, cifrasDe, citador, porcentajesSueltos } from "../src/dominio/citas.js";
import { citasDe, conTextos, informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", NB = "\u00a0";
test("citas: se reemplazan sin importar tildes ni mayúsculas, y la que no existe queda pendiente", () => {
  const citar = citador([{ nombre: "Hogares: línea base", valor: "70.0 %" }]);
  assert.equal(citar("De {Hogares: línea base} a {hogares: LINEA BASE}. {Otra: cierre}."), "De 70.0 % a 70.0 %. [Cifra pendiente: Otra: cierre]."); assert.equal(citar(undefined), "");
});
test("citas: porcentajes escritos a mano que no están en el informe", () => {
  // 83.3 vale como 83.3, 83, su complemento 16.7 y con coma. 82.5 no está. 0 y 100 no se avisan
  assert.deepEqual(porcentajesSueltos("Subió a 83.3 %, un 83 %; falta el 16,7 %. Antes 82.5 % y 80 por ciento. Es el 100 %.", [83.3333]), ["82.5 %", "80 por ciento"]);
  assert.deepEqual([...cifrasDe({ cifra: 50, n: 7, x: [{ meta: 80, otro: 12.6 }], escala: { maximo: 100.5 } })], [50, 80, 12.6]);
  assert.deepEqual(avisosDeCifras("{Nada: cierre} y 40 %", [], []), ["{Nada: cierre} no corresponde a ninguna cifra del informe.", "40 % no está entre las cifras del informe."]);
});
test("citas en el informe: la cifra sigue a los datos y el texto guardado no cambia", () => {
  const n = "Hogares que tratan el agua que beben", texto = `Pasó de {${n}: línea base} a {${n}: cierre}, con {${n}: base de cierre} y meta de {${n}: meta}: {${n}: cambio}.`, e = { ...E, informe: { textos: { conclusiones: texto, objetivos: "{Igual}" } } }, M = informe(e, ordenar(e), HOY);
  assert.equal(M.textos.conclusiones, `Pasó de 70.0${NB}% a 83.3${NB}%, con 15 de 18 hogares y meta de 80${NB}% o más: +13.3.`); assert.equal(M.textos.objetivos, "{Igual}"); assert.equal(e.informe.textos.conclusiones, texto);
  // Sin la encuesta de otra oficina ni sus decisiones, la línea base es 4 de 5, 80 %
  const f = { ...e, fuentes: e.fuentes.filter((x) => x.id !== "encuesta"), valores: {} }; assert.match(informe(f, ordenar(f), HOY).textos.conclusiones, /^Pasó de 80\.0\u00a0%/);
  assert.equal(new Set(citasDe(M).map((c) => c.nombre)).size, citasDe(M).length); assert.equal(conTextos(M, { ...e, informe: { comentarios: { i_trata: `{${n}: cierre}` } } }).indicadores[0].comentario, `83.3${NB}%`);
});
test("citas en la app: se insertan desde una lista y avisan si la cifra no existe", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); await a.escribir("Conclusiones", "El cierre llega a"); await a.escribir("Insertar cifra u oración en Conclusiones", "Hogares que tratan el agua que beben: cierre"); await a.espera(150);
  assert.equal(a.trabajo().estudio.informe.textos.conclusiones, "El cierre llega a {Hogares que tratan el agua que beben: cierre}"); assert.match(a.texto(".impreso"), /El cierre llega a 83\.3/);
  await a.escribir("Conclusiones", "Llega a 71.9 %"); assert.match(a.texto(".informes__textos"), /71\.9 % no está entre las cifras del informe/);
  const b = await abrirApp({ hash: "#informes" }); await b.escribir("Insertar cifra u oración en Conclusiones", "Alcanza el mínimo"); await b.espera(150); assert.match(b.texto(".impreso"), /Conclusiones39\.6/); assert.deepEqual([a.errores, b.errores], [[], []]);
});
