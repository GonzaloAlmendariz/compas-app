// El mapa como imagen: qué se dibuja y que nada se pise, con un ancho de letra supuesto.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dibujoDelMapa } from "../src/dominio/medicion/dibujo-mapa.js";
import { MODELOS, conModelo } from "../src/dominio/medicion/modelos.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";

const medir = (t, tam) => t.length * tam * 0.55, textos = (d) => d.piezas.filter((p) => p.tipo === "texto").map((p) => p.t);

test("dibujo del mapa: variables con uso, condiciones, metas y una línea por unión", () => {
  const e = ESTUDIO_EJEMPLO, d = dibujoDelMapa(e, medir), t = textos(d), de = (c) => d.piezas.filter((p) => p.clase === c).length;
  for (const x of ["Agua en seis regiones", "Datos del hogar", "Tratamiento del agua: Hierve, Clora o Filtra", "y Recipiente: Con tapa", "Solo si Tratamiento del agua: Hierve", "Meta: 80\u00a0% o más", "Litros al día ÷ Tamaño del hogar", "De 1 a 20 personas. Cruce"]) assert.ok(t.includes(x), x);
  assert.deepEqual([de("variable"), de("indicador")], [e.variables.length, e.indicadores.length]);
  assert.deepEqual([de("suma"), de("base"), de("interna")], [5 + 1, 1 + 1, 3 + 1]); // cada clase lleva además su muestra al pie
  const suelta = { ...e.variables[1], id: "suelta", nombre: "Sin uso alguno", cruce: false, seccion: null }; assert.ok(!textos(dibujoDelMapa({ ...e, variables: [...e.variables, suelta] }, medir)).includes("Sin uso alguno"));
});

test("dibujo del mapa: con textos largos y en cada modelo, las cajas no se pisan y el texto cabe", () => {
  const largo = { ...ESTUDIO_EJEMPLO, indicadores: ESTUDIO_EJEMPLO.indicadores.map((i) => ({ ...i, nombre: `${i.nombre} `.repeat(6) })), variables: ESTUDIO_EJEMPLO.variables.map((v) => ({ ...v, nombre: `${v.nombre} `.repeat(9) })) };
  for (const e of [largo, estudioVacio(), ...MODELOS.map((m) => ({ ...estudioVacio(), ...conModelo(estudioVacio(), m.id).cambio }))]) {
    const d = dibujoDelMapa(e, medir), cajas = d.piezas.filter((p) => p.tipo === "caja");
    for (const [k, a] of cajas.entries()) { assert.ok(a.y + a.h <= d.alto); for (const b of cajas.slice(k + 1)) assert.ok(a.x !== b.x || a.y + a.h <= b.y || b.y + b.h <= a.y); }
    for (const p of d.piezas) if (p.tipo === "texto") { assert.ok(p.x + medir(p.t, p.tam) <= d.ancho, p.t); const c = cajas.find((c) => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h); if (c) assert.ok(p.x + medir(p.t, p.tam) <= c.x + c.w, p.t); }
    assert.ok(!/undefined|NaN/.test(JSON.stringify(d)));
  }
});
