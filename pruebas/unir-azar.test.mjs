// Dos personas revisan copias del mismo estudio y las unen: debe quedar igual que si todo se hubiera hecho en uno solo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { actualizarFuente } from "../src/dominio/medicion/actualizar.js";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { calcular, medicionesConDatos } from "../src/dominio/medicion/indicador.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { unirCopia } from "../src/dominio/medicion/unir.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";

test("unir copias al azar da las mismas cifras que trabajar en un solo estudio, en cualquier orden", () => {
  let s = 29; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, el = (l) => l[Math.floor(r() * l.length)];
  const V = { h_region: ["Ribera", "Rivera", "Ladera", "", "x"], h_integrantes: ["3", "5", "tres", "", "15", "14"], h_tratamiento: ["Hierve", "hervida", "Clora", "cloro", "No trata", "", "S/D"], h_minutos: ["3", "1", "", "90"], h_recipiente: ["Con tapa", "tapa", "Sin tapa", ""], h_litros: ["60", "12", "11", "", "400"] }, cs = Object.keys(V);
  const fuente = (id, m) => ({ ...E.fuentes[0], id, nombre: `Fuente ${id}`, archivo: `${id}.csv`, medicion: m, transcripcion: undefined, fijos: {}, columnas: Object.fromEntries(["h_codigo", ...cs].map((c) => [c, c])), preguntas: {}, sinOpciones: {}, filas: Array.from({ length: 4 + Math.floor(r() * 10) }, () => ({ h_codigo: `H-0${10 + Math.floor(r() * 14)}`, ...Object.fromEntries(cs.map((c) => [c, el(V[c])])) })) });
  const cifras = (e) => { const o = ordenar(e); return JSON.stringify(medicionesConDatos(e).flatMap((m) => e.indicadores.map((i) => { const c = calcular(conIndicador(e, i.id), o, m.id); return [m.id, i.id, c.cifra === null ? null : +c.cifra.toFixed(9), c.conDato, c.pendientes, c.total]; }))); };
  let decididas = 0;
  for (let k = 0; k < 60; k++) {
    const base = { ...E, semilla: `u${k}`, ejemplo: false, informadas: [], valores: {}, repetidos: {}, mantenidos: {}, pedidos: [], notas: [], fuentes: [fuente("a", "base"), fuente("b", "base"), fuente("c", "cierre")] }, v = revision(base, ordenar(base));
    const partes = [{ valores: {}, repetidos: {} }, { valores: {}, repetidos: {} }], firma = (n) => ({ autor: `Persona ${n + 1}`, fecha: "2026-01-01", motivo: "" });
    for (const l of v.pendientes) if (r() < 0.7) { const n = r() < 0.5 ? 0 : 1, x = l.variable; partes[n].valores[l.clave] = { valor: r() < 0.2 ? null : x.opciones ? el(x.opciones).valor : x.clase === "codigo" ? "H-030" : el([1, 4, 9]), ...firma(n) }; decididas++; }
    for (const g of v.repetidos) if (r() < 0.7) { const n = r() < 0.5 ? 0 : 1; partes[n].repetidos[g.clave] = { registro: el(g.registros).id, ...firma(n) }; }
    const nueva = fuente("d", "cierre"), copia = (p, mas = []) => structuredClone({ ...base, ...p, fuentes: [...base.fuentes, ...mas] }), A = copia(partes[0]), B = copia(partes[1], [nueva]);
    const junto = { ...base, fuentes: [...base.fuentes, nueva], valores: { ...partes[0].valores, ...partes[1].valores }, repetidos: { ...partes[0].repetidos, ...partes[1].repetidos } };
    const ab = { ...A, ...unirCopia(A, B).cambio }, ba = { ...B, ...unirCopia(B, A).cambio };
    assert.equal(cifras(ab), cifras(junto), `estudio ${k}, A con B`); assert.equal(cifras(ba), cifras(junto), `estudio ${k}, B con A`);
    assert.equal(cifras({ ...ab, ...unirCopia(ab, B).cambio }), cifras(junto), `estudio ${k}, B otra vez`); // unir dos veces no cambia nada
  }
  assert.ok(decididas > 300);
  // Actualizar una fuente con el mismo archivo en otro orden no pierde ninguna decisión ni cambia una cifra
  let mantenidas = 0;
  for (let k = 0; k < 60; k++) {
    const base = { ...E, semilla: `v${k}`, ejemplo: false, informadas: [], valores: {}, repetidos: {}, mantenidos: {}, pedidos: [], notas: [], fuentes: [fuente("a", "base"), fuente("b", "base")] }, v = revision(base, ordenar(base)), firma = { autor: "Ana", fecha: "2026-01-01", motivo: "" };
    let e = { ...base, valores: Object.fromEntries(v.pendientes.filter(() => r() < 0.7).map((l) => [l.clave, { valor: l.variable.opciones ? el(l.variable.opciones).valor : l.variable.clase === "codigo" ? "H-030" : el([1, 4, 9]), ...firma }])) };
    const c = revision(e, ordenar(e)).contradicciones; mantenidas += c.length; e = { ...e, mantenidos: Object.fromEntries(c.map((x) => [x.clave, firma])) };
    const f = e.fuentes[0], a = actualizarFuente(e, f, { ...f, filas: f.filas.map((x) => [r(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]) }), y = { ...e, fuentes: a.fuentes, valores: a.valores, repetidos: a.repetidos, mantenidos: a.mantenidos };
    assert.equal(a.resumen.perdidas, 0); assert.equal(cifras(y), cifras(e), `estudio ${k}`); assert.equal(revision(y, ordenar(y)).contradicciones.length, 0, `estudio ${k}: una contradicción mantenida volvió a Revisión`);
  }
  assert.ok(mantenidas > 20, String(mantenidas));
});
