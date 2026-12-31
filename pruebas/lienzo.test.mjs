// El lienzo: cámara, lugares y caminos, con cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { acercar, ajustar, aLaVista, aLienzo, deRueda, inicial, mostrar, sujetar } from "../src/dominio/lienzo/camara.js";
import { M, enCurva, ubicar } from "../src/dominio/lienzo/trazado.js";

const V = { w: 1000, h: 600 };
test("cámara: al acercar, el punto bajo el cursor no se mueve", () => {
  const c = { x: 20, y: -30, z: 0.5 }, antes = aLienzo(c, 400, 300), d = acercar(c, 1.6, 400, 300), y = aLienzo(d, 400, 300);
  assert.equal(d.z, 0.8); assert.ok(Math.abs(antes.x - y.x) < 1e-9 && Math.abs(antes.y - y.y) < 1e-9);
  assert.equal(acercar(c, 100, 0, 0).z, 2); assert.equal(acercar(c, 0.001, 0, 0).z, 0.1);
});
test("cámara: ajustar centra, el primer encuadre se lee y mostrar mueve lo justo", () => {
  assert.deepEqual(ajustar(V, { x: 0, y: 0, w: 1872, h: 400 }), { z: 0.5, x: 32, y: 200 }); // (1000 - 64) / 1872
  assert.deepEqual(ajustar(V, { x: 100, y: 0, w: 200, h: 100 }), { z: 1, x: 300, y: 250 }); // no amplía lo pequeño
  assert.deepEqual(inicial(V, { x: 0, y: 0, w: 4000, h: 400 }), { z: 1, x: 32, y: 32 });
  const c = { x: 0, y: 0, z: 1 }; assert.equal(mostrar(c, V, { x: 100, y: 100, w: 200, h: 60 }), c);
  assert.deepEqual(mostrar(c, V, { x: 1100, y: 100, w: 200, h: 60 }), { x: -324, y: 0, z: 1 }); // 1000 - 24 - 1300
  assert.deepEqual(aLaVista({ x: -100, y: 50, z: 0.5 }, V), { x: 200, y: -100, w: 2000, h: 1200 });
  assert.equal(sujetar({ x: -5000, y: 0, z: 1 }, V, { x: 0, y: 0, w: 1200, h: 500 }).x, -1120);
});
test("cámara: la rueda de un ratón acerca, dos dedos desplazan y Ctrl siempre acerca, con tope por paso", () => {
  assert.ok(deRueda({ deltaY: -100, wheelDeltaY: 120 }).factor > 1); assert.ok(deRueda({ deltaY: 3, deltaMode: 1 }).factor < 1);
  assert.deepEqual(deRueda({ deltaX: 4, deltaY: 40, wheelDeltaY: -120 }), { dx: -4, dy: -40 }); assert.deepEqual(deRueda({ deltaY: 40, wheelDeltaY: -120 }), { dx: -0, dy: -40 });
  assert.equal(deRueda({ deltaY: 900, ctrlKey: true }).factor, 0.87); assert.equal(deRueda({ deltaY: 20, shiftKey: true, wheelDeltaY: -120 }).dx, -20);
});

const cruza = (p, q, c) => Math.min(p[0], q[0]) < c.x + c.w - 1 && Math.max(p[0], q[0]) > c.x + 1 && Math.min(p[1], q[1]) < c.y + c.h - 1 && Math.max(p[1], q[1]) > c.y + 1;
const G = [{ id: "s1", cabeza: 52, nodos: ["a", "b", "c"] }, { id: "s2", cabeza: 52, nodos: ["d", "e", "f", "g", "h", "i", "j"] }, { id: "s3", cabeza: 52, nodos: ["k", "l", "m", "n", "o", "p", "q"] }, { id: "g4", cabeza: 0, nodos: ["r"] }];
test("trazado: los grupos no se pisan, cada flecha es de tramos rectos y ninguna pasa por encima de una pregunta", () => {
  const aristas = [["a", "c"], ["a", "e"], ["b", "e"], ["a", "k"], ["b", "s3"], ["d", "g"], ["e", "f"], ["c", "r"], ["h", "q"]].map(([de, a]) => ({ id: `${de}${a}`, de, a })), r = ubicar(G, aristas), cajas = [...r.cajas.values()];
  for (const [k, a] of cajas.entries()) for (const b of cajas.slice(k + 1)) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
  assert.equal(r.rutas.size, aristas.length);
  for (const { id, de, a } of aristas) { const l = r.rutas.get(id); l.slice(1).forEach((q, k) => { assert.ok(q[0] === l[k][0] || q[1] === l[k][1], id); for (const [n, c] of r.nodos) if (n !== de && n !== a) assert.ok(!cruza(l[k], q, c), `${id} pasa sobre ${n}`); }); }
  // Lo que sale del mismo origen comparte el primer tramo, y lo que llega al mismo destino, el último punto
  assert.deepEqual(r.rutas.get("ae").slice(0, 2), r.rutas.get("ak").slice(0, 2)); assert.deepEqual(r.rutas.get("ae").at(-1), r.rutas.get("be").at(-1));
  // Hacia una sección que no es la siguiente, la flecha rodea por arriba
  assert.ok(Math.min(...r.rutas.get("ak").map((p) => p[1])) < 0); assert.equal(r.nodos.get("a").w, M.ancho);
});
test("trazado: un grupo movido queda donde se dejó y sus flechas lo siguen", () => {
  const r = ubicar(G, [{ id: "x", de: "a", a: "k" }], { s3: { x: -500, y: 40 } }), c = r.cajas.get("s3"); assert.deepEqual([c.x, c.y], [-500, 40]);
  const l = r.rutas.get("x"); assert.deepEqual(l.at(-1), [r.nodos.get("k").x, r.nodos.get("k").y + M.entra]); assert.ok(l.at(-2)[0] < l.at(-1)[0], "entra por la izquierda");
});
test("trazado: las esquinas se redondean y un tramo sin largo no deja restos", () => {
  assert.equal(enCurva([[0, 0], [20, 0], [20, 40]]), "M0 0L12 0Q20 0 20 8L20 40"); assert.equal(enCurva([[0, 5], [10, 5], [10, 5], [30, 5]]), "M0 5L5 5Q10 5 15 5L30 5");
});
