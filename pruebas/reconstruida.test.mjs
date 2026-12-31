import assert from "node:assert/strict";
import { test } from "node:test";
import { calcular, equivalencia, conReservas } from "../src/dominio/medicion/indicador.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const con = (id, c) => ({ ...E, fuentes: E.fuentes.map((f) => (f.id === id ? { ...f, ...c } : f)) }), base = E.fuentes.find((f) => f.medicion === "base");
test("fuente reconstruida: la comparación queda con reservas y la cifra no cambia", () => {
  const antes = equivalencia(E, "base", "cierre"); assert.ok(!antes.razones.some((r) => /se obtuvieron después/.test(r.texto)));
  for (const [origen, dice] of [["recuerdo", /por lo que las personas recordaban/], ["registros", /de registros de la época/]]) {
    const e = con(base.id, { origen }), x = equivalencia(e, "base", "cierre"); assert.notEqual(x.nivel, "comparable"); assert.equal(x.razones.filter((r) => dice.test(r.texto)).length, 1); assert.equal(x.razones.length, antes.razones.length + 1);
    assert.deepEqual(calcular(e, ordenar(e), "base"), calcular(E, ordenar(E), "base")); assert.deepEqual(conReservas(e, "base").map((f) => f.id), [base.id]); assert.deepEqual(conReservas(e, "cierre"), []);
  }
  assert.equal(equivalencia(con(base.id, { origen: "otro" }), "base", "cierre").razones.length, antes.razones.length); // un valor que no existe no inventa una advertencia
});
test("fuente reconstruida: el informe y el expediente lo dicen, una sola vez y también sin comparación", () => {
  const e = con(base.id, { origen: "recuerdo" }), veces = (x) => JSON.stringify(informe(x, ordenar(x))).split("se obtuvieron después").length - 1, sola = { ...e, fuentes: e.fuentes.filter((f) => f.medicion === "base") };
  assert.ok(veces(e) >= 1); assert.ok(veces(sola) >= 1); assert.equal(veces(E), 0);
  const l = informe(e, ordenar(e)).indicadores?.[0]?.limites ?? informe(e, ordenar(e)).limites; assert.equal(l.filter((t) => /se obtuvieron después/.test(t)).length, 1);
  assert.match(JSON.stringify(expediente(e, ordenar(e))), /Después, por recuerdo/);
});
test("pantalla: se indica en Fuentes, se lee en la tarjeta y se puede deshacer", async () => {
  const a = await abrirApp({ hash: "#fuentes" }); const t = () => a.d.querySelector(`article[aria-label="${base.nombre}"]`);
  await a.escribir("Obtención de los datos", "recuerdo", t()); assert.equal(a.trabajo().estudio.fuentes.find((f) => f.id === base.id).origen, "recuerdo"); assert.match(t().textContent, /Datos obtenidos después por recuerdo/);
  await a.pulsar("Deshacer"); assert.equal(a.trabajo().estudio.fuentes.find((f) => f.id === base.id).origen, undefined); assert.deepEqual(a.errores, []); a.w.close();
});
test("pantalla: las preguntas por confirmar se resuelven desde la comparación", async () => {
  const x = E.fuentes.find((f) => f.medicion === "cierre"), e = { ...con(x.id, { preguntas: {} }), semilla: "s", ejemplo: false };
  const a = await abrirApp({ hash: "#indicador", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: e }) }); await a.pulsar(/^Comparación/);
  const zona = () => a.texto("[aria-label='Comparación entre mediciones']"); assert.match(zona(), /Comparable con reservas.*Preguntas por confirmar/); assert.ok(!/Falta confirmar si/.test(zona()));
  await a.pulsar(/^Equivalente: /); assert.ok(!/Preguntas por confirmar/.test(zona())); assert.match(zona(), /cierreComparable(?! con)/); assert.equal(Object.values(a.trabajo().estudio.fuentes.find((f) => f.id === x.id).preguntas)[0], "igual");
  await a.pulsar("Deshacer"); await a.pulsar(/^No equivalente: /); assert.match(zona(), /No comparable/); assert.deepEqual(a.errores, []); a.w.close();
});
