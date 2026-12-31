// Índice de los informes en pantalla, que también va en el PDF y en la página descargada.
import assert from "node:assert/strict";
import { test } from "node:test";
import { abrirApp } from "./navegador.mjs";

test("índice del informe: un enlace por título, y pulsarlo no cambia la dirección de la app", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }), d = a.w.document, hoja = d.querySelector(".impreso"), enlaces = [...hoja.querySelectorAll(".impreso__indice a")], titulos = [...hoja.querySelectorAll("section h3")];
  assert.ok(enlaces.length >= 4); assert.deepEqual(enlaces.map((x) => x.textContent), titulos.map((x) => x.textContent));
  for (const x of enlaces) assert.equal(d.querySelector(x.getAttribute("href")).textContent, x.textContent);
  a.w.HTMLElement.prototype.scrollIntoView = () => {}; const antes = a.w.location.hash;
  enlaces.at(-1).dispatchEvent(new a.w.MouseEvent("click", { bubbles: true, cancelable: true }));
  assert.equal(a.w.location.hash, antes); assert.equal(d.activeElement, titulos.at(-1));
});
