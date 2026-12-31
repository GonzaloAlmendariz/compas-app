// El reporte individual lleva el color y el logo elegidos en Informes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FICHA_EJEMPLO } from "../src/ejemplo/ficha.js";
import { colorLegible } from "../src/datos/aspecto.js";
import { abrirApp } from "./navegador.mjs";

const PUNTO = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", registros = JSON.parse(readFileSync(new URL("../src/ejemplo/registros.json", import.meta.url))).slice(0, 2);
const abrir = async (informeFicha) => { const a = await abrirApp({ hash: "#resultados", guardado: JSON.stringify({ formato: 1, ficha: FICHA_EJEMPLO, registros, correcciones: [], decisiones: { repetidos: {}, homonimos: {} }, ...(informeFicha && { informeFicha }) }) }); a.d.querySelector("tbody .fila__nombre, tbody tr").click(); await a.espera(100); await a.pulsar("Ver reporte"); return a; };
test("el reporte por persona usa el color y el logo de la organización", async () => {
  const a = await abrir({ aspecto: { color: "#0a7d4f", logo: { datos: PUNTO, ancho: 1, alto: 1 } } }), r = a.d.querySelector(".reporte");
  assert.equal(r.style.getPropertyValue("--r-marca"), `#${colorLegible("#0a7d4f")}`); assert.match(r.querySelector(".r-logo").src, /^data:image\/png;base64,iVBOR/);
  await a.pulsar(/^Descargar/); assert.match(a.descargas.at(-1).nombre, /^reporte-.*\.html$/); assert.deepEqual(a.errores, []); a.w.close();
  const b = await abrir(), s = b.d.querySelector(".reporte"); assert.equal(s.getAttribute("style"), null); assert.equal(s.querySelector(".r-logo"), null); b.w.close();
});
