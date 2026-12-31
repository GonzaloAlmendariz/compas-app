// Identidad de la institución: nombre, logo, paleta y letra en lo que se entrega, sin que una paleta quite legibilidad.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { coloresDeImagen, colorLegible, contraste, escribirIdentidad, leerIdentidad, paletaDesde, secundarioLegible, temaDe } from "../src/datos/aspecto.js";
import { escribirInforme } from "../src/datos/docx.js";
import { COLOR } from "../src/datos/ooxml.js";
import { escribirPresentacion } from "../src/datos/pptx.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", PUNTO = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const PROPIA = { nombre: "Fundación Río Alto", color: "#0b7a75", color2: "#7fc8a9", color3: "#f2784b", letra: "Georgia" }, LOGO = { datos: PUNTO, ancho: 300, alto: 100 };
const armar = (aspecto, escribir) => { const e = { ...structuredClone(ESTUDIO_EJEMPLO), informe: { aspecto } }; return Object.fromEntries(Object.entries(unzipSync(escribir(informe(e, ordenar(e), HOY), HOY))).map(([k, v]) => [k, /\.(xml|rels)$/.test(k) ? strFromU8(v) : v])); };

test("paleta: con 4,096 pares de colores, el texto blanco se lee y las dos mediciones se distinguen también en grises", () => {
  const n = ["00", "55", "aa", "ff"], todos = n.flatMap((r) => n.flatMap((g) => n.map((b) => `#${r}${g}${b}`)));
  for (const color of todos) for (const color2 of todos) {
    const t = temaDe({ color, color2 }), p = t[COLOR.marca], s = t[COLOR.base], de = `${color} ${color2}`;
    assert.ok(contraste(p, "FFFFFF") >= 5.5, de); assert.ok(contraste(s, "FFFFFF") >= 2.95, de); assert.ok(contraste(p, "FFFFFF") / contraste(s, "FFFFFF") >= 1.79, de);
    assert.ok(contraste(t[COLOR.marca2], "FFFFFF") >= 4.5, de); assert.ok(contraste(t[COLOR.marca3], COLOR.tinta) >= 4.5, de);
  }
});
test("paleta: un color que ya cumple no cambia, y sin paleta quedan los tonos de Compás", () => {
  assert.equal(colorLegible("#7a1f2b"), "7A1F2B"); assert.equal(secundarioLegible("#8a8fa8", "7A1F2B"), "8A8FA8"); assert.deepEqual(temaDe({}), {}); assert.deepEqual(temaDe({ color3: "#ffc400" }), { [COLOR.acento]: "FFC400" });
});
test("colores del logo: los que más ocupan, sin el blanco, lo transparente ni los bordes", () => {
  const p = (n, ...c) => Array.from({ length: n }, () => c).flat(), rgba = [...p(500, 255, 255, 255, 255), ...p(300, 0, 0, 255, 40), ...p(120, 255, 196, 0, 255), ...p(60, 46, 125, 50, 255), ...p(30, 34, 34, 34, 255), ...p(2, 200, 0, 0, 255)];
  assert.deepEqual(coloresDeImagen(rgba), ["#ffc400", "#2e7d32", "#222222"]);
  assert.deepEqual(paletaDesde(["#ffc400", "#222222", "#2e7d32"]), { color: "#2e7d32", color2: "#222222", color3: "#ffc400" }); // el amarillo no admite texto blanco y el negro es neutro
  assert.deepEqual(coloresDeImagen(p(9, 255, 255, 255, 255)), []);
});
test("archivo de identidad: vuelve igual, y lo que no tiene la forma esperada se descarta", () => {
  const a = { ...PROPIA, logo: { ...LOGO, colores: ["#0b7a75"] } }; assert.deepEqual(leerIdentidad(escribirIdentidad({ ...a, otro: 1 })), a);
  assert.deepEqual(leerIdentidad(JSON.stringify({ formato: "identidad-compas", color: "red", letra: '"><x', nombre: 4 })), {});
  for (const datos of ['"><script>', "iVBOR", PUNTO.slice(0, 40), "", 7]) assert.throws(() => leerIdentidad(JSON.stringify({ formato: "identidad-compas", color: "#112233", logo: { datos, ancho: 300, alto: 100 } })), /logo de este archivo está dañado/); assert.throws(() => leerIdentidad("{}"), /No es un archivo de identidad/); assert.throws(() => leerIdentidad("x"), /No es un archivo/);
});
test("Word y presentación: nombre sin logo, logo con descripción y colores propios en los gráficos", () => {
  const w = armar(PROPIA, escribirInforme), d = w["word/document.xml"];
  assert.match(d, /Fundación Río Alto/); assert.match(d, /<w:top [^>]*w:color="F2784B"/); assert.match(d, /<w:titlePg\/>/); assert.match(w["word/header1.xml"], /Fundación Río Alto/); assert.match(w["[Content_Types].xml"], /header1\.xml/);
  const l = armar({ ...PROPIA, logo: LOGO }, escribirInforme); assert.match(l["word/document.xml"], /descr="Logo de Fundación Río Alto"/); assert.match(l["word/_rels/header1.xml.rels"], /media\/logo\.png/);
  const s = armar(PROPIA, escribirPresentacion), graficos = Object.entries(s).filter(([k]) => /charts\/chart\d+\.xml$/.test(k)).map(([, v]) => v).join(""), base = secundarioLegible(PROPIA.color2, colorLegible(PROPIA.color));
  assert.match(s["ppt/slides/slide1.xml"], /Fundación Río Alto/); assert.ok(graficos.includes(`"${base}"`)); assert.ok(!graficos.includes(`"${COLOR.base}"`)); assert.ok(!graficos.includes(`"${COLOR.marca}"`));
  const sin = armar({}, escribirInforme); assert.equal(sin["word/header1.xml"], undefined); assert.doesNotMatch(sin["word/document.xml"], new RegExp(COLOR.acento));
});
test("pantalla: nombre y colores escritos llegan a la vista previa, y un código incompleto se avisa sin aplicarse", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }), codigo = (n) => a.d.querySelector(`input[aria-label="Código de color ${n}"]`), poner = async (el, v) => { Object.getOwnPropertyDescriptor(a.w.HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new a.w.Event("input", { bubbles: true })); await a.espera(150); };
  await a.escribir("Nombre de la institución", "Red Semilla Sur"); await a.espera(400); assert.match(a.d.querySelector(".impreso").textContent, /Red Semilla Sur/);
  await poner(codigo("principal"), "FFC400"); assert.equal(a.d.querySelector("input[type=color]").value, "#ffc400"); assert.match(a.d.querySelector(".informes__aspecto").textContent, /Se usa un tono más oscuro/);
  await poner(codigo("principal"), "#12"); assert.match(a.d.querySelector(".informes__aspecto").textContent, /seis cifras o letras/); assert.equal(a.d.querySelector("input[type=color]").value, "#ffc400");
  await a.pulsar("Usar colores de Compás"); assert.equal(a.d.querySelector("input[type=color]").value, "#4347b0"); assert.deepEqual(a.errores, []); a.w.close();
});
