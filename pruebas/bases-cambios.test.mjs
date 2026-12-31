// Las bases relacionadas en el control de cambios.
import assert from "node:assert/strict";
import { test } from "node:test";
import { aceptar, anotar, aplicar, cambiosDe, diferencia, impideVolver, invertir, traer, volverAtras } from "../src/dominio/medicion/cambios.js";
import { choqueEnTexto, describir, enBreve } from "../src/dominio/medicion/cambios-texto.js";
import { sinBase, uniones } from "../src/dominio/medicion/bases.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { unirCopia } from "../src/dominio/medicion/unir.js";
import { revisarEstudio } from "../src/datos/almacen.js";
import { empacar } from "../src/datos/paquete.js";
import { ESTUDIO_ASISTENCIAS as CON } from "../src/ejemplo/asistencias.js";
import { abrirApp } from "./navegador.mjs";

const B = CON.bases[0], firma = (id, mas) => ({ id, fecha: `2026-12-0${id.at(-1)}T10:00:00Z`, autor: "Ana", ...mas }), hacer = (a, b, x) => ({ ...a, ...b, cambios: anotar(a, a, { ...a, ...b }, x) });
const suyas = CON.variables.filter((v) => v.base === B.id), usan = new Set(suyas.map((v) => v.id));
const LIBRE = { ...CON, cambios: [], indicadores: CON.indicadores.filter((i) => ![...i.cond, ...i.base].some((c) => usan.has(c.v)) && !usan.has(i.num) && !usan.has(i.den)) }, SIN = { ...LIBRE, ...sinBase(LIBRE, B) };
const guardado = (e) => JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: empacar(e) });
const abre = (e) => assert.doesNotThrow(() => revisarEstudio(structuredClone(JSON.parse(JSON.stringify(e)))));

test("relacionar una base queda anotado, sin copiar sus registros", () => {
  const p = diferencia(SIN, LIBRE), b = p.find((x) => x.clase === "bases"); assert.equal(p.filter((x) => x.clase === "variables").length, suyas.length);
  assert.deepEqual(b.nuevo.fuentes, []); assert.deepEqual(b.nuevo.columnas, B.fuentes[0].columnas); assert.deepEqual(diferencia(LIBRE, { ...LIBRE, bases: [{ ...B, fuentes: [...B.fuentes, { ...B.fuentes[0], id: "otro" }] }] }), []);
  assert.deepEqual(describir(LIBRE, [b])[0], { clase: "bases", id: B.id, nombre: B.nombre, lineas: [{ que: "Se añade" }] }); assert.equal(enBreve(LIBRE, p), 'Se añade la base "Personas"');
});
test("volver atrás no borra un archivo cargado ni deja la base sin sus preguntas, y dice por qué", () => {
  const e = hacer(SIN, LIBRE, firma("c1")), c = cambiosDe(e)[0], r = aplicar(e, invertir(c.partes)); assert.deepEqual(r.cambio, {}); assert.equal(r.choques.length, 1 + suyas.length);
  assert.match(choqueEnTexto(e, r.choques.find((x) => x.motivo === "archivos")), /tiene un archivo cargado\. Se quita desde Bases/); assert.match(impideVolver(e, c), /archivo/);
});
test("quitar una base se devuelve: vuelve con sus preguntas y pide su archivo", () => {
  const e = hacer(LIBRE, sinBase(LIBRE, B), firma("c1")), v = { ...e, ...volverAtras(e, "c1", firma("c2")) }; abre(v);
  assert.deepEqual(v.variables.map((x) => x.id), LIBRE.variables.map((x) => x.id)); assert.deepEqual(v.bases[0].fuentes, []);
  const o = ordenar(v), [u] = uniones(v, o); assert.deepEqual([u.casos, u.unidos, u.sueltos.length], [0, 0, 0]); assert.equal(revision(v, o).sueltos.length, 0); // sin archivo no se sabe quién falta
});
test("una base que propone otra copia entra con sus preguntas al aceptarla, y su archivo al unir la copia otra vez", () => {
  const otra = hacer(SIN, LIBRE, firma("c1")), u = unirCopia(SIN, otra), e = { ...SIN, ...u.cambio }; abre(e); assert.equal(e.bases?.length ?? 0, 0); assert.equal(e.solicitudes.length, 1);
  const a = { ...e, ...aceptar(e, e.solicitudes[0].id, firma("c2")) }; abre(a); assert.equal(a.bases[0].id, B.id);
  const b = { ...a, ...unirCopia(a, otra).cambio }; abre(b); assert.equal(b.bases[0].fuentes[0].filas.length, B.fuentes[0].filas.length); assert.equal(uniones(b, ordenar(b))[0].unidos, uniones(LIBRE, ordenar(LIBRE))[0].unidos);
  assert.equal(traer(b, otra).solicitudes.length, 1);
});
test("una pregunta de otra base no entra sola: el estudio no se podría abrir", () => {
  const p = diferencia(SIN, LIBRE).filter((x) => x.clase === "variables"), r = aplicar(SIN, p); assert.deepEqual(r.cambio, {}); assert.ok(r.choques.every((x) => x.motivo === "relacion"));
  const q = diferencia(LIBRE, { ...LIBRE, variables: LIBRE.variables.filter((v) => v.id !== B.liga) }); assert.equal(aplicar(LIBRE, q).cambio.variables, undefined); // la pregunta que une
});
test("cambiar el nombre de una base se dice en palabras y se devuelve", () => {
  const e = hacer(LIBRE, { bases: [{ ...B, nombre: "Participantes", uno: "participante" }] }, firma("c1")), [d] = describir(e, cambiosDe(e)[0].partes);
  assert.deepEqual(d.lineas, [{ que: "Cada fila, en singular", antes: B.uno, despues: "participante" }, { que: "Nombre", antes: B.nombre, despues: "Participantes" }]);
  assert.deepEqual({ ...e, ...volverAtras(e, "c1", firma("c2")) }.bases, LIBRE.bases);
});
test("un código sin encontrar: la primera decisión ya lleva su autor; cambiarla o retirarla se anota", () => {
  const k = `${B.id}|p-103`, uno = { ...LIBRE, sueltos: { [k]: { autor: "Ana", fecha: "2026-12-01", motivo: "No está inscrita" } } }; assert.deepEqual(diferencia(LIBRE, uno), []);
  const e = hacer(uno, { sueltos: {} }, firma("c1")); assert.equal(enBreve(e, cambiosDe(e)[0].partes), "Se retiró la decisión"); assert.deepEqual({ ...e, ...volverAtras(e, "c1", firma("c2")) }.sueltos, uno.sueltos);
});
test("pantalla: la base que volvió sin archivo lo pide", async () => {
  const e = hacer(LIBRE, sinBase(LIBRE, B), firma("c1")), v = { ...e, ...volverAtras(e, "c1", firma("c2")) }, a = await abrirApp({ hash: "#bases", guardado: guardado(v) });
  assert.match(a.texto("main"), /Falta su archivo/); assert.ok(a.boton("Cargar archivo"));
  const f = B.fuentes[0], subir = async (sin) => { // sin una columna, esa pregunta no tendría de dónde leerse en los archivos siguientes
    const cols = Object.entries(f.columnas).filter(([, c]) => c !== sin), csv = [cols.map(([, c]) => c), ...f.filas.map((r) => cols.map(([v]) => r[v] ?? ""))].map((x) => x.join(",")).join("\n"), c = a.d.querySelector('input[aria-label="Archivo de la otra base"]');
    await a.pulsar(a.boton("Cargar archivo")); Object.defineProperty(c, "files", { value: [{ name: "personas.csv", text: async () => csv, arrayBuffer: async () => new TextEncoder().encode(csv).buffer }], configurable: true }); c.dispatchEvent(new a.w.Event("change", { bubbles: true })); await a.espera(300);
  };
  await subir("EDAD"); assert.match(a.texto("main"), /No tiene "EDAD"/); assert.match(a.texto("main"), /Falta su archivo/);
  await subir(); assert.match(a.texto("main"), /32 personas/); assert.doesNotMatch(a.texto("main"), /Falta su archivo/); assert.deepEqual(a.errores, []);
});
