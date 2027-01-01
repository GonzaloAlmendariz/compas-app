// Respuestas abiertas en los informes. Conteos hechos a mano sobre la encuesta de la biblioteca: 47 visitantes, 16 respuestas, 2 con un dato personal.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { archivoEnIngles, paginaEnIngles } from "../src/datos/en-ingles.js";
import { escribirInforme } from "../src/datos/docx.js";
import { escribirLectura } from "../src/datos/lectura-html.js";
import { escribirPresentacion } from "../src/datos/pptx.js";
import { cambiosDesdeEntrega, expediente, registrarEntrega } from "../src/dominio/medicion/entregas.js";
import { delFormulario, paraInforme, textosDeInforme } from "../src/dominio/medicion/idiomas-informe.js";
import { cambiosDesdeInforme, informe, registrarInforme } from "../src/dominio/medicion/informe.js";
import { elegirRespuesta, huellaDeRespuesta, ponerTodas, respuestasPosibles } from "../src/dominio/medicion/informe-abiertas.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { unirCopia } from "../src/dominio/medicion/unir.js";
import { conservar, dejarDeRetirar, retirarTexto } from "../src/dominio/medicion/personales.js";
import { sinMarcas } from "../src/textos/traductor.js";
import { ESTUDIO_SATISFACCION as E } from "../src/ejemplo/satisfaccion.js";
import { abrirApp } from "./navegador.mjs";

const MS = [{ id: "registro", nombre: "Registro" }], k = huellaDeRespuesta;
const con = (e, c) => ({ ...e, ...c }), elegir = (e, ...t) => t.reduce((x, y) => con(x, elegirRespuesta(x, "mejora", k(y), true)), e);
const M = (e, a) => informe(e, ordenar(e), "1 ene 2027", a), texto = (x) => x.replace(/<[^>]+>/g, " ").replaceAll("&quot;", '"');
const word = (m) => strFromU8(unzipSync(escribirInforme(m))["word/document.xml"]);
const laminas = (m) => Object.entries(unzipSync(escribirPresentacion(m))).filter(([n]) => /slides\/slide\d+\.xml$/.test(n)).map(([, x]) => texto(strFromU8(x)));
const DOMINGOS = "Abrir también los domingos", ROSA = "Todo bien, gracias a la señora Rosa Quispe que me ayudó", FONO = "La espera. Pueden avisarme al 999 888 777 cuando haya cambios";

test("sin elegir nada, ningún archivo lleva una respuesta abierta", () => {
  for (const a of ["word", "impreso", "presentacion", "lectura"]) assert.deepEqual(M(E, a).abiertas, []);
  const m = M(E, "word"); assert.ok(!word(m).includes("domingos")); assert.ok(!word(m).includes("Respuestas abiertas")); assert.ok(!escribirLectura(m).includes("domingos"));
});
test("una respuesta elegida va con cuántas personas respondieron y sin el código del caso", () => {
  const e = elegir(E, DOMINGOS), [q] = M(e, "word").abiertas;
  assert.equal(q.pregunta, "¿Qué se podría mejorar?"); assert.deepEqual(q.respondieron, ["Respondieron 16 de 47 visitantes."]);
  assert.deepEqual(q.citas.map((c) => c.texto), [DOMINGOS]); assert.match(q.nota, /^El equipo eligió esta respuesta de 16\. No indica/);
  const t = texto(word(M(e, "word"))); assert.ok(t.includes(`"${DOMINGOS}"`)); assert.ok(!t.includes("Más enchufes")); assert.ok(!/encuesta-0*5\b/i.test(t));
});
test("los datos personales no salen, y lo que retira el equipo tampoco", () => {
  const e = elegir(E, ROSA, FONO), todo = (x) => [word(M(x, "word")), escribirLectura(M(x, "lectura")), ...laminas(M(x, "presentacion"))].join(" ");
  const t = todo(e); assert.ok(!/Quispe|999 888 777/.test(t)); assert.ok(t.includes("[dato retirado]"));
  const d = con(elegir(E, DOMINGOS), retirarTexto(E, "DOMÍNGOS")); assert.ok(!/domingos/.test(todo(d))); assert.ok(todo(d).includes("[dato retirado]"));
  // Retirar y dejar pasar se excluyen
  const s = con(d, conservar(d, "domingos", true)); assert.deepEqual(s.retirados, []); assert.ok(todo(s).includes(DOMINGOS));
  assert.deepEqual(con(s, retirarTexto(s, "domingos")).conservados, []);
});
test("una palabra retirada se busca entera", () => {
  const e = con(elegir(E, DOMINGOS), retirarTexto(E, "domingo")); assert.equal(M(e, "word").abiertas[0].citas[0].texto, DOMINGOS);
});
test("si la fuente cambia, la respuesta elegida no se reemplaza por otra", () => {
  const e = elegir(E, DOMINGOS), f = JSON.parse(JSON.stringify(e).replace(DOMINGOS, "Mi vecino vende cosas en la puerta"));
  assert.deepEqual(M(f, "word").abiertas, []); assert.equal(respuestasPosibles(f, ordenar(f), MS)[0].perdidas, 1);
});
test("el anexo lleva las 16 en orden alfabético, solo en el informe", () => {
  const e = con(E, ponerTodas(E, "mejora", true)), [q] = M(e, "word").abiertas, l = q.anexo[0].textos;
  assert.equal(l.length, 16); assert.equal(l[0], "Abrir los domingos"); assert.equal(q.nota, "");
  assert.ok(texto(word(M(e, "word"))).includes("Anexo. Respuestas abiertas")); assert.ok(!escribirLectura(M(e, "lectura")).includes("enchufes")); assert.ok(!laminas(M(e, "presentacion")).join().includes("enchufes"));
});
test("la presentación reparte en láminas las respuestas que no caben", () => {
  const todas = respuestasPosibles(E, ordenar(E), MS)[0].textos.map((t) => t.k), e = todas.reduce((x, y) => con(x, elegirRespuesta(x, "mejora", y, true)), E);
  const l = laminas(M(e, "presentacion")).filter((t) => t.includes("Respuestas abiertas")); assert.ok(l.length > 1); assert.ok(l[0].includes(`1 de ${l.length}`)); assert.ok(l.join().includes("Más enchufes"));
  assert.equal(M(e, "word").abiertas[0].citas.length, 16);
});
test("el informe queda desactualizado al elegir otra, retirar un texto o, en Word, pedir el anexo", () => {
  const e = elegir(E, DOMINGOS), x = con(e, { informe: registrarInforme({ ...e, informe: registrarInforme(e, "word", "2027-01-01") }, "lectura", "2027-01-01") });
  const dice = (y, a) => cambiosDesdeInforme(y, a).includes("las respuestas abiertas");
  assert.ok(!dice(x, "word")); assert.ok(dice(elegir(x, "Más enchufes"), "word")); assert.ok(dice(con(x, retirarTexto(x, "domingos")), "lectura"));
  const t = con(x, ponerTodas(x, "mejora", true)); assert.ok(dice(t, "word")); assert.ok(!dice(t, "lectura"));
  const c = con(E, { entrega: registrarEntrega(E, "2027-01-01") }); assert.deepEqual(cambiosDesdeEntrega(c), []); assert.deepEqual(cambiosDesdeEntrega(con(c, retirarTexto(c, "domingos"))), ["las decisiones"]);
});
test("en inglés se traduce lo elegido y el anexo queda como se escribió", () => {
  let e = elegir(E, DOMINGOS); e = con(e, ponerTodas(e, "mejora", true));
  const fila = textosDeInforme(e, "word").find((t) => t.id.startsWith("abierta:")); assert.equal(fila.texto, DOMINGOS);
  const pide = (x) => delFormulario(x).some((t) => t.texto === "¿Qué se podría mejorar?"); assert.ok(pide(e)); assert.ok(!pide(E));
  // Las marcas no cambian nada: sin ellas, queda el informe en español
  const a = paraInforme(e); assert.deepEqual(JSON.parse(sinMarcas(JSON.stringify(M(a.estudio, "word").abiertas))), JSON.parse(JSON.stringify(M(e, "word").abiertas)));
  e = fila.poner(e, "en", "Open on Sundays too"); const p = delFormulario(e).find((t) => t.texto === "¿Qué se podría mejorar?"); e = p.poner(e, "en", "What could be improved?");
  const b = paraInforme(e), t = texto(strFromU8(unzipSync(archivoEnIngles(escribirInforme(M(b.estudio, "word")), b.traducir))["word/document.xml"]));
  for (const x of ["Open-ended answers", "16 of 47", '"Open on Sundays too"', "What could be improved?", "Annex. Open-ended answers", "Más enchufes", "The team selected this answer out of 16."]) assert.ok(t.includes(x), x);
  for (const f of [escribirPresentacion, escribirInforme]) archivoEnIngles(f(M(b.estudio, f === escribirInforme ? "word" : "presentacion")), b.traducir); assert.match(texto(paginaEnIngles(escribirLectura(M(b.estudio, "lectura")), b.traducir)), /"Open on Sundays too"/);
  assert.deepEqual([...b.traducir.pendientes.fijos], []);
});
test("sin ninguna letra fuera del dato retirado, la respuesta no se ofrece", () => {
  const e = JSON.parse(JSON.stringify(E).replace("Más enchufes", "999 777 666")); assert.equal(respuestasPosibles(e, ordenar(e), MS)[0].textos.length, 15);
});

test("expediente sin indicadores: la hoja preguntas lleva los resultados con fórmulas y no quedan hojas vacías", () => {
  const h = expediente(E, ordenar(E)), nombres = h.map((x) => x.nombre); assert.deepEqual(nombres, ["ficha", "preguntas", "base", "libro", "decisiones", "respuestas_abiertas"]);
  const filas = h[1].filas, desde = (t) => filas.slice(filas.findIndex((f) => f[0]?.v === t) + 1), fila = (p, t) => desde(p).find((f) => f[0]?.v === t).slice(1).map((x) => x.v), V = E.fuentes[0].filas;
  const si = V.filter((r) => r.volveria === "Sí").length; assert.equal(si, 35); assert.deepEqual(fila("¿Volvería a la biblioteca?", "Sí"), [35, (35 / 47) * 100]); assert.deepEqual(fila("¿Volvería a la biblioteca?", "Con dato"), [47, ""]);
  const pct = desde("¿Volvería a la biblioteca?").find((f) => f[0].v === "Sí")[2].f; assert.match(pct, /^IF\(B\d+=0,"",B\d+\/B\d+\*100\)$/);
  // 2 muy insatisfechos, 4, 8, 19 y 13: (2 + 8 + 24 + 76 + 65) / 46 = 175 / 46
  assert.ok(Math.abs(fila("¿Qué tan satisfecho quedó con su visita?", "Promedio de puntos, de 1 a 5")[1] - 175 / 46) < 1e-9);
  assert.match(desde("¿Qué hizo hoy en la biblioteca?").find((f) => f[0].v === "Leer en sala")[1].f, /^SUMPRODUCT\(.*FIND\("; Leer en sala;"/);
});

test("lo que retira el equipo se puede devolver", () => { const e = con(E, retirarTexto(E, "domingos")); assert.deepEqual(con(e, dejarDeRetirar(e, "domingos")).retirados, []); });
test("pantalla: se elige una respuesta, se ve en la vista previa y se retira un nombre", async () => {
  const a = await abrirApp({ hash: "#entregas-informes", ejemplo: "satisfaccion" }), previa = () => a.texto(".impreso"), casilla = (t) => [...a.d.querySelectorAll(".casillas--textos label")].find((x) => x.textContent.startsWith(t)).querySelector("input");
  assert.doesNotMatch(previa(), /Respuestas abiertas/); await a.pulsar(casilla("Más mesas")); assert.match(previa(), /"Más mesas para trabajar en grupo"/); assert.match(previa(), /Respondieron 16 de 47 visitantes/);
  assert.equal(a.trabajo().estudio.informe.abiertas.mejora.citas.length, 1); assert.doesNotMatch(JSON.stringify(a.trabajo().estudio.informe), /Más mesas/);
  await a.escribir(a.d.querySelector(".retirar-texto input"), "mesas"); await a.pulsar(a.d.querySelector(".retirar-texto .boton")); assert.match(previa(), /"Más \[dato retirado\] para trabajar en grupo"/); assert.deepEqual(a.trabajo().estudio.retirados, ["mesas"]);
});
test("al unir una copia se retira lo que indicó cualquiera de las dos", () => { const a = con(E, retirarTexto(E, "mesas")), b = con(E, retirarTexto(E, "domingos")); assert.deepEqual(unirCopia(a, b).cambio.retirados, ["mesas", "domingos"]); });
test("lo que indica el equipo vale aunque antes se haya dejado pasar, entero o en parte", () => {
  const e = elegir(E, ROSA, DOMINGOS), cita = (x, n) => M(x, "word").abiertas[0].citas[n].texto, pasa = con(e, conservar(e, "Rosa Quispe", true)); assert.equal(cita(pasa, 0), ROSA);
  assert.equal(cita(con(pasa, retirarTexto(pasa, "Rosa")), 0), "Todo bien, gracias a la señora [dato retirado] Quispe que me ayudó");
  // "Quispe que" cruza el nombre encontrado: se retira todo junto, sin dejar una parte
  assert.equal(cita(con(e, retirarTexto(e, "Quispe que")), 0), "Todo bien, gracias a la señora [dato retirado] me ayudó");
  // La copia que llega retira "domingos", y aquí se había dejado pasar
  const aqui = con(e, conservar(e, "domingos", true)), otra = con(E, retirarTexto(E, "domingos")), { cambio } = unirCopia(aqui, otra); assert.deepEqual(cambio.conservados, []); assert.equal(cita(con(aqui, cambio), 1), "Abrir también los [dato retirado]");
});
