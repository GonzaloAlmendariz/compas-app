import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const CARPETA = new URL("../src/estilos/", import.meta.url);
/** Clases que un archivo define solas, fuera de las reglas para otro ancho o para imprimir. */
function clasesDe(css) {
  const out = new Set(); let n = 0, s = "";
  for (const c of css.replace(/\/\*[^]*?\*\//g, "")) {
    if (c === "{") { if (!n) for (const x of s.split(",")) if (/^\.[\w-]+$/.test(x.trim())) out.add(x.trim()); n++; s = ""; } else if (c === "}") { n--; s = ""; } else if (!n) s += c;
  }
  return out;
}
test("estilos: dos archivos no definen la misma clase, porque una pantalla cambia la otra sin avisar", () => {
  assert.deepEqual([...clasesDe(".a { b: c } @media x { .z { } } .d, .e > f { }")], [".a", ".d"]);
  const SABIDAS = new Set([".previa"]), donde = new Map(); // .previa: medicion.css solo añade el margen al desplazarse
  for (const f of readdirSync(CARPETA)) for (const c of clasesDe(readFileSync(new URL(f, CARPETA), "utf8"))) donde.set(c, [...(donde.get(c) ?? []), f]);
  assert.deepEqual([...donde].filter(([c, l]) => l.length > 1 && !SABIDAS.has(c)), []);
});
