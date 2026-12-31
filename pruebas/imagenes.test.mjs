// Los gráficos de la vista previa como imágenes: qué título, leyenda y base lleva cada uno. El dibujo se revisa en el navegador.
import assert from "node:assert/strict";
import { test } from "node:test";
import { figurasDe } from "../src/ui/imagenes.js";
import { abrirApp } from "./navegador.mjs";

test("cada gráfico lleva su título, el indicador, la leyenda y la base", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }), l = figurasDe(a.d.querySelector(".impreso")), grupo = l.find((x) => x.titulo === "Grupo"), pregunta = l.find((x) => x.titulo.startsWith("¿Qué hacen")), todos = l[0];
  assert.equal(l.length, a.d.querySelectorAll(".impreso figure").length); assert.equal(new Set(l.map((x) => x.nombre)).size, l.length); assert.ok(l.every((x) => x.titulo && /^\d\d-[a-z0-9_]+(-[a-z0-9_]+)?\.png$/.test(x.nombre)));
  assert.equal(pregunta.titulo, "¿Qué hacen con el agua antes de beberla?"); assert.equal(pregunta.de, "Hogares que tratan el agua que beben"); assert.equal(pregunta.nota, "Porcentaje de hogares con dato. Base: línea base, 10; cierre, 18."); assert.deepEqual(pregunta.leyenda, []); // la leyenda de las respuestas ya está en el gráfico
  assert.equal(todos.titulo, "Indicadores en porcentaje"); assert.equal(todos.de, "Agua en seis regiones"); assert.equal(todos.nota, "Porcentaje de hogares con dato. Base, en el mismo orden: línea base, 10, 6, 2; cierre, 18, 19, 8.");
  assert.deepEqual(grupo.leyenda.map((x) => [x[1], x[2]]), [["Línea base", false], ["Cierre", false], ["Meta 80\u00a0% o más".replace("\u00a0", " "), true]]); assert.match(grupo.nota, /^Base por grupo/); a.w.close();
});
test("en la evaluación con ficha, el título de la parte basta si el gráfico no tiene otro", async () => {
  const a = await abrirApp({ hash: "#informes" }), l = figurasDe(a.d.querySelector(".impreso")), s = l.find((x) => x.titulo === "Puntaje por sección"); assert.equal(s.de, ""); assert.match(s.nota, /Base: Registros y participación/); assert.match(s.nombre, /puntaje_por_seccion\.png$/); a.w.close();
});
