// Un grupo de botones queda en una fila o en una columna, nunca en varias filas de ancho distinto.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { ordenarGrupo, partido } from "../src/ui/grupos.js";

const fila = (top, height = 32) => ({ top, height, width: 100 });

test("un grupo está partido si un botón queda en otra fila", () => {
  assert.equal(partido([fila(0), fila(0), fila(0)]), false);
  assert.equal(partido([fila(0), fila(4, 24)]), false); // mismo centro, distinto alto: sigue siendo una fila
  assert.equal(partido([fila(0), fila(0), fila(40)]), true);
  assert.equal(partido([fila(0)]), false);
});

test("un grupo partido pasa a columna y vuelve a fila cuando cabe", () => {
  const d = new JSDOM('<div class="botones"><button class="boton"><svg></svg>Uno</button><button class="boton"><svg></svg>Dos</button><button class="boton boton--enlace">Ver</button></div>').window.document;
  const g = d.querySelector(".botones"), poner = (tops) => [...g.children].forEach((b, i) => { b.getBoundingClientRect = () => fila(tops[i]); });
  poner([0, 40, 0]); ordenarGrupo(g); assert.equal(g.dataset.columna, "si");
  poner([0, 0, 40]); ordenarGrupo(g); assert.equal(g.dataset.columna, undefined); // un enlace suelto no parte el grupo
});

test("las acciones iguales pasan a columna si un rótulo pide más que su parte", () => {
  const d = new JSDOM('<div class="botones botones--iguales"><button class="boton">Guardar</button><button class="boton">Con contraseña</button></div>').window.document;
  const g = d.querySelector(".botones"), poner = (anchos) => [...g.children].forEach((b, i) => { b.getBoundingClientRect = () => ({ ...fila(0), width: anchos[i] }); });
  poner([146, 152]); ordenarGrupo(g); assert.equal(g.dataset.columna, "si");
  poner([149, 149.5]); ordenarGrupo(g); assert.equal(g.dataset.columna, undefined);
  g.classList.remove("botones--iguales"); poner([146, 152]); ordenarGrupo(g); assert.equal(g.dataset.columna, undefined); // fuera de ese caso, cada botón mide lo que su rótulo
});
