// Criterios que admiten varias respuestas, con cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { cuestionarioDeFicha, fichaDesdeTabla, formularioDeFicha, hojasDeLaFicha, leerRespuestas } from "../src/datos/ficha-hojas.js";
import { fichaDesdeXlsform } from "../src/datos/xlsform.js";
import { escribirXlsx, leerXlsx } from "../src/datos/xlsx.js";
import { evaluar, leerRespuesta } from "../src/dominio/evaluar.js";
import { validarFicha } from "../src/dominio/ficha.js";
import { manualDeFicha } from "../src/dominio/manual-ficha.js";
import { conMejoras, mejorables } from "../src/dominio/mejoras.js";
import { abrirApp } from "./navegador.mjs";

globalThis.DOMParser = new JSDOM("").window.DOMParser;
const C = { id: "practicas", columna: "practicas", texto: "¿Qué prácticas aplica?", peso: 1, critico: true, clase: "varias", opciones: [{ valor: "compost", rotulo: "Compost", puntos: 40 }, { valor: "rotacion", rotulo: "Rotación", puntos: 40 }, { valor: "zanjas", rotulo: "Zanjas", puntos: 40 }, { valor: "quema", rotulo: "Quema", puntos: 0, falla: true }, { valor: "ninguna", rotulo: "Ninguna", puntos: 0, sola: true }, { valor: "na", rotulo: "No aplica", noAplica: true }] };
const F = { nombre: "Ficha", version: 1, nombres: {}, campos: { codigo: "codigo", nombre: "nombre", region: "region", tipo: "tipo", fecha: "fecha", evaluador: "" }, catalogos: { region: [], tipo: [{ valor: "t", rotulo: "T" }] }, partes: [{ id: "p", nombre: "P", peso: 100 }],
  secciones: [{ id: "s", parte: "p", nombre: "S", peso: 100, tipos: [], criterios: [C, { id: "k", columna: "k", texto: "¿Lleva cuaderno?", peso: 1, critico: false, clase: "opciones", opciones: [{ valor: "si", rotulo: "Sí", puntos: 100 }, { valor: "no", rotulo: "No", puntos: 0 }] }] }], niveles: [{ id: "a", nombre: "Alcanza", desde: 70 }, { id: "b", nombre: "No alcanza", desde: 0 }] };
const L = (t) => { const r = leerRespuesta(C, t); return [r.estado, r.respuesta, r.puntos, r.falla]; };

test("varias respuestas: suma los puntos marcados, hasta 100", () => {
  assert.deepEqual(L("compost zanjas"), ["ok", "Compost, Zanjas", 80, false]); assert.deepEqual(L("zanjas compost rotacion"), ["ok", "Compost, Rotación, Zanjas", 100, false]); // 120 cuenta como 100
  assert.deepEqual(L("Compost; Rotación"), ["ok", "Compost, Rotación", 80, false]); assert.deepEqual(L("ninguna"), ["ok", "Ninguna", 0, false]); assert.deepEqual(L("compost quema"), ["ok", "Compost, Quema", 40, true]);
  assert.equal(L("na")[0], "noAplica"); for (const t of ["ninguna compost", "na compost", "compost riego"]) assert.equal(L(t)[0], "noReconocido", t); assert.equal(L("")[0], "vacio");
});
test("varias respuestas: puntaje, plan de mejora y errores de la ficha", () => {
  assert.deepEqual(validarFicha(F), []); const e = (practicas) => evaluar(F, { tipo: "t", respuestas: { practicas, k: "si" } }); assert.equal(e("compost zanjas").puntaje, 90); assert.equal(e("quema compost").estado, "critico");
  const p = { tipo: "t", valores: { practicas: "compost quema", k: "si" }, evaluacion: e("compost quema") }, [m] = mejorables(p); assert.equal(m.critico, true); assert.equal(m.suma, 30); assert.equal(conMejoras(F, p, ["practicas"]).evaluacion.puntaje, 100); // de 40 a 100 con la mitad del peso
  const mala = structuredClone(F); mala.secciones[0].criterios[0].opciones[0].valor = "abono natural"; assert.match(validarFicha(mala)[0].texto, /valor con espacios/);
});
test("varias respuestas: ida y vuelta por Kobo y por Excel, papel y manual", () => {
  const h = formularioDeFicha(F, "2026-12-31"), fila = h[0].filas.find((f) => f[1] === "practicas"); assert.match(fila[0], /^select_multiple /); assert.equal(fila[6], "not(selected(., 'ninguna') and count-selected(.) > 1) and not(selected(., 'na') and count-selected(.) > 1)");
  const { ficha, omitidas } = fichaDesdeXlsform(escribirXlsx(h), F), c = ficha.secciones[0].criterios[0]; assert.deepEqual(omitidas, []); assert.equal(c.clase, "varias"); assert.deepEqual(c.opciones.map((o) => o.puntos ?? null), [25, 25, 25, 25, 0, null]); assert.equal(c.opciones[4].sola, true);
  const vuelta = fichaDesdeTabla(leerXlsx(escribirXlsx(hojasDeLaFicha(F))), F).ficha; assert.deepEqual(vuelta.secciones[0].criterios[0].opciones, C.opciones); assert.equal(vuelta.secciones[0].criterios[0].clase, "varias");
  assert.deepEqual(leerRespuestas("Varias respuestas\nAbono\nRiego\nNinguna").opciones.map((o) => o.puntos), [50, 50, 0]);
  const q = cuestionarioDeFicha(F).bloques.at(-1).preguntas[0]; assert.equal(q.clase, "multiple"); assert.deepEqual(q.opciones.filter((o) => o.sola).map((o) => o.rotulo), ["Ninguna", "No aplica"]); assert.match(manualDeFicha(F).secciones[0].preguntas[0].registro, /^Todas las que correspondan: .*"Ninguna" y "No aplica" no se combinan/);
});
test("pantalla: un criterio pasa a varias opciones, y una evaluación se registra marcándolas", async () => {
  const a = await abrirApp({ hash: "#ficha" }); await a.pulsar(/^¿Lleva al día el cuaderno/); await a.escribir("Respuesta", "varias"); assert.match(a.texto(".panel"), /No se combina.*Juntas suman 100/);
  await a.escribir("Respuesta", "opciones"); assert.doesNotMatch(a.texto(".panel"), /No se combina/); assert.deepEqual(a.errores, []); a.w.close();
  const b = await abrirApp({ hash: "#archivo", guardado: JSON.stringify({ formato: 1, ficha: F, registros: [], correcciones: [], decisiones: { repetidos: {}, homonimos: {} } }) }); await b.pulsar("Registrar una evaluación"); await b.escribir("Código", "X-1"); await b.escribir("Nombre", "Ana Ficticia");
  for (const t of ["Compost", "Zanjas"]) { [...b.d.querySelectorAll(".varias label")].find((x) => x.textContent === t).querySelector("input").click(); await b.espera(50); }
  await b.pulsar("Guardar y seguir"); await b.espera(500); assert.equal(b.trabajo().registros[0].valores.practicas, "compost zanjas"); assert.deepEqual(b.errores, []); b.w.close();
});
