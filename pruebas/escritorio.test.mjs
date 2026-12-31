// El guardado en disco del programa de escritorio y la preparación de la app. El recorrido completo está en escritorio/probar.mjs.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { paraEscritorio } from "../escritorio/preparar.mjs";

const { abrirAlmacen } = createRequire(import.meta.url)("../escritorio/almacen.cjs");
const carpeta = (t) => { const c = mkdtempSync(join(tmpdir(), "compas-")); t.after(() => rmSync(c, { recursive: true, force: true })); return c; };

test("lo guardado sigue al abrir de nuevo, con cualquier nombre de clave", (t) => {
  const c = carpeta(t), a = abrirAlmacen(c); assert.equal(a.escribir("compas.estudio.ñ/1", "uno"), ""); a.escribir("otra", "dos"); a.quitar("otra");
  const b = abrirAlmacen(c); assert.deepEqual(b.claves(), ["compas.estudio.ñ/1"]); assert.equal(b.leer("compas.estudio.ñ/1"), "uno"); assert.equal(b.leer("otra"), null);
});
test("cada día guarda cómo estaba antes del primer cambio, y conserva 14 días", (t) => {
  const c = carpeta(t); let dia = "2027-01-01"; const a = abrirAlmacen(c, () => dia), de = (d) => readFileSync(join(c, "respaldos", d, "k.json"), "utf8");
  a.escribir("k", "v0"); assert.equal(existsSync(join(c, "respaldos")), false); // no había nada antes
  for (let i = 2; i <= 20; i++) { dia = `2027-01-${String(i).padStart(2, "0")}`; a.escribir("k", `v${i}`); a.escribir("k", `v${i} otra vez`); }
  assert.equal(de("2027-01-20"), "v19 otra vez"); const l = readdirSync(join(c, "respaldos")); assert.equal(l.length, 14); assert.equal(l[0], "2027-01-07");
});
test("lo que se borra queda en el respaldo del día", (t) => { const c = carpeta(t), a = abrirAlmacen(c, () => "2027-01-01"); a.escribir("k", "v"); a.escribir("k", "w"); a.quitar("k"); assert.equal(readFileSync(join(c, "respaldos/2027-01-01/k.json"), "utf8"), "w"); });
test("si no se puede escribir lo dice y conserva lo anterior", (t) => { const c = carpeta(t), a = abrirAlmacen(c); a.escribir("k", "v"); rmSync(join(c, "trabajo"), { recursive: true }); writeFileSync(join(c, "trabajo"), ""); assert.notEqual(a.escribir("k", "w"), ""); assert.equal(a.leer("k"), "v"); });
test("la app del programa es la publicada, con el guardado en disco antes que su código", () => {
  const html = readFileSync(new URL("../publicado/app.html", import.meta.url), "utf8"), t = paraEscritorio(html);
  assert.ok(t.indexOf('"localStorage", {') < t.indexOf('<script id="programa">')); assert.ok(!/(en|de) este navegador/.test(t)); assert.match(t, /en este equipo/); assert.throws(() => paraEscritorio("<html>"));
});
