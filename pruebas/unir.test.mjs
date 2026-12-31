// Dos personas avanzan en copias del mismo estudio. Cuentas hechas a mano sobre el estudio de ejemplo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { unirCopia } from "../src/dominio/medicion/unir.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";

const copia = () => structuredClone(ESTUDIO_EJEMPLO), d = (valor, autor = "Ana Prueba") => ({ valor, autor, fecha: "2026-12-31", motivo: "Prueba" });
const nueva = (id, filas) => ({ ...structuredClone(ESTUDIO_EJEMPLO.fuentes[1]), id, nombre: id, archivo: `${id}.xlsx`, medicion: "seguimiento", filas });

test("unir: agrega lo nuevo, cuenta lo igual y no decide lo que difiere", () => {
  const a = copia(), b = copia(), H = "h_tratamiento|zonal|=hervida", C = "h_tratamiento|zonal|=cloro";
  a.valores[H] = d("hierve"); b.valores[H] = d("hierve", "Luis Prueba"); b.valores[C] = d("clora"); a.valores["h_tratamiento|zonal|=ninguno"] = d("no_trata"); b.valores["h_tratamiento|zonal|=ninguno"] = d(null);
  b.repetidos["base|H-003"] = { registro: "kobo:2", ...d() }; b.padron.push({ codigo: "H-021", grupo: null }); b.fuentes.push(nueva("ribera", [{ h_codigo: "H-001", h_tratamiento: "hierve", h_region: "ribera", h_integrantes: "4" }])); b.pedidos[2].fuente = "ribera";
  const r = unirCopia(a, b); // iguales: H y las tres del ejemplo
  assert.deepEqual(r.resumen, { fuentes: ["ribera"], decisiones: 2, iguales: 4, casos: 1, notas: 0 }); assert.deepEqual(r.diferencias.map((x) => x.id), ["valor|h_tratamiento|zonal|=ninguno"]);
  assert.equal(r.cambio.valores["h_tratamiento|zonal|=ninguno"].valor, "no_trata"); assert.equal(r.cambio.valores[H].autor, "Ana Prueba"); assert.equal(r.cambio.pedidos[2].fuente, "ribera"); assert.equal(r.estandar, false);
  const s = unirCopia(a, b, { "valor|h_tratamiento|zonal|=ninguno": "otra" }); assert.equal(s.cambio.valores["h_tratamiento|zonal|=ninguno"].valor, null);
  const u = { ...a, ...r.cambio }; assert.equal(revision(u, ordenar(u)).repetidos.length, 0);
  assert.deepEqual(unirCopia(u, b).resumen, { fuentes: [], decisiones: 0, iguales: 6, casos: 0, notas: 0 }); // unir dos veces no agrega nada
  assert.equal(JSON.stringify(a.fuentes), JSON.stringify(copia().fuentes));
});
test("unir: otra versión de una fuente lleva sus propias decisiones", () => {
  const a = copia(), b = copia(), clave = "h_integrantes|zonal|#1"; a.valores[clave] = d(5); b.fuentes[1].filas.reverse(); b.fuentes[1].archivo = "hogares-zonal-2.xlsx"; b.valores[clave] = d(6);
  const r = unirCopia(a, b); assert.deepEqual(r.diferencias.map((x) => x.id), ["fuente|zonal"]); assert.equal(r.cambio.valores[clave].valor, 5); // la de la copia no se aplica a otras filas
  const s = unirCopia(a, b, { "fuente|zonal": "otra" }); assert.equal(s.cambio.valores[clave].valor, 6); assert.equal(s.cambio.fuentes[1].archivo, "hogares-zonal-2.xlsx"); assert.equal(s.resumen.decisiones, 1);
});
test("unir: dos fuentes distintas con el mismo nombre se cargan las dos, y otro estudio no se une", () => {
  const a = copia(), b = copia(); a.fuentes.push(nueva("hogares", [{ h_codigo: "H-001", h_tratamiento: "x" }])); b.fuentes.push({ ...nueva("hogares", [{ h_codigo: "H-002", h_tratamiento: "y" }]), archivo: "otro.xlsx", medicion: "cierre" }); b.valores["h_tratamiento|hogares|=y"] = d("clora");
  const r = unirCopia(a, b); assert.deepEqual(r.cambio.fuentes.slice(4).map((f) => f.id), ["hogares", "hogares_2"]); assert.equal(r.cambio.valores["h_tratamiento|hogares_2|=y"].valor, "clora");
  assert.match(unirCopia(a, { ...b, semilla: "z" }).error, /otro estudio/);
});
