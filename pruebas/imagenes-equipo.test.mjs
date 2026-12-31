// Mapas y fotos del equipo en el informe y en la presentación.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirInforme, escribirResumen } from "../src/datos/docx.js";
import { escribirPresentacion } from "../src/datos/pptx.js";
import { imagenesDelEquipo, nuevaImagen, TOPE_IMAGENES } from "../src/dominio/medicion/imagenes.js";
import { cambiosDesdeInforme, informe, personalesEnTextos, registrarInforme } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", mapa = { titulo: "Zonas & regiones", fuente: "Elaboración propia.", lugar: "objetivos", lamina: true, datos: "QUJD", ancho: 1000, alto: 500 }, foto = { titulo: "", fuente: "", lugar: "anexo", lamina: false, datos: "REVG", ancho: 500, alto: 1000 };
const con = (imagenes, mas = {}) => ({ ...structuredClone(ESTUDIO_EJEMPLO), informe: { textos: {}, imagenes, ...mas } }), L = [mapa, foto].reduce(nuevaImagen, []), M = (e) => informe(e, ordenar(e), HOY);
test("imágenes: solo entran las que se pueden mostrar, hasta el tope", () => {
  assert.deepEqual(L.map((x) => x.id), ["imagen", "imagen_2"]); assert.deepEqual(imagenesDelEquipo(con([{ ...mapa, datos: '"><script>' }, { ...mapa, ancho: 0 }, null, { ...mapa, lugar: "otro" }])).map((x) => x.lugar), ["anexo"]);
  assert.equal(imagenesDelEquipo(con(Array(9).fill(mapa))).length, TOPE_IMAGENES); assert.deepEqual(imagenesDelEquipo({}), []);
});
test("imágenes: en el Word van con su título, su fuente y su tamaño, y el resumen no las lleva", () => {
  const z = unzipSync(escribirInforme(M(con(L)), HOY)), d = strFromU8(z["word/document.xml"]);
  assert.equal(strFromU8(z["word/media/imagen1.jpeg"]), "ABC"); assert.equal(strFromU8(z["word/media/imagen2.jpeg"]), "DEF"); assert.match(strFromU8(z["[Content_Types].xml"]), /Extension="jpeg"/);
  // 1000 × 500 a 17 cm de ancho: 6 120 000 × 3 060 000. 500 × 1000 a 12 cm de alto: 2 160 000 × 4 320 000
  assert.match(d, /cx="6120000" cy="3060000"\/><wp:docPr id="901" name="Imagen 1" descr="Zonas &amp; regiones"/); assert.match(d, /cx="2160000" cy="4320000"/);
  const t = d.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, ""); assert.match(t, /Objetivos y alcance\n[^\n]*\nZonas &amp; regiones\n\nFuente: Elaboración propia\.\nMetodología/); assert.match(t, /Anexo\. Imágenes\n\[Pendiente: título de la imagen\]/); assert.doesNotMatch(d, /<!--/);
  assert.ok(!Object.keys(unzipSync(escribirResumen(M(con(L)), HOY))).some((k) => k.includes("imagen")));
});
test("imágenes: con numeración llevan la suya y su índice", () => {
  const d = strFromU8(unzipSync(escribirInforme(M(con(L, { numerar: true })), HOY))["word/document.xml"]), t = d.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "");
  assert.equal(t.match(/Imagen 1\. Zonas &amp; regiones/g).length, 2); assert.match(t, /Imágenes\n.*TOC .*"Imagen"/); assert.equal(t.match(/^Zonas &amp; regiones$/gm), null);
});
test("imágenes: la presentación lleva solo las elegidas, centradas y sin deformar", () => {
  const z = unzipSync(escribirPresentacion(M(con(L)), HOY)); assert.deepEqual(Object.keys(z).filter((k) => k.includes("media")), ["ppt/media/imagen1.jpeg"]);
  // caben 1152 × 500: 1000 × 500 queda igual, desde (1280 - 1000) / 2 = 140
  assert.match(strFromU8(z["ppt/slides/slide2.xml"]), new RegExp(`<a:off x="${140 * 9525}" y="${124 * 9525}"/><a:ext cx="${1000 * 9525}" cy="${500 * 9525}"/>`)); assert.match(strFromU8(z["ppt/slides/_rels/slide2.xml.rels"]), /rIdF1".*imagen1\.jpeg/);
});
test("imágenes: cambiarlas deja por actualizar los archivos que las llevan, y un nombre en el título se avisa", () => {
  const e = con(L), otra = (k, y) => ({ ...e, informe: { ...e.informe, imagenes: L.map((x, i) => (i === k ? { ...x, ...y } : x)) } }); for (const a of ["word", "presentacion", "resumen"]) e.informe = registrarInforme(e, a, HOY);
  assert.deepEqual(["word", "presentacion"].map((a) => cambiosDesdeInforme(e, a)), [[], []]); assert.deepEqual(cambiosDesdeInforme(otra(1, { titulo: "Pozo" }), "word"), ["los textos del equipo"]); assert.deepEqual(cambiosDesdeInforme(otra(1, { titulo: "Pozo" }), "presentacion"), []); assert.deepEqual(cambiosDesdeInforme(otra(0, { datos: "QUJE" }), "presentacion"), ["los textos del equipo"]); assert.deepEqual(cambiosDesdeInforme(otra(0, { titulo: "X" }), "resumen"), []);
  const x = otra(0, { titulo: "Pozo, cel. 987 654 321" }); assert.deepEqual(Object.keys(personalesEnTextos(x, ordenar(x))), ["imagen:imagen"]);
});
test("pantalla: la imagen se ve en la vista previa y se puede quitar y devolver", async () => {
  const a = await abrirApp({ hash: "#entregas-informes", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: con(L) }) }); assert.equal(a.d.querySelectorAll(".impreso__imagen").length, 2); assert.match(a.texto(".impreso"), /Zonas & regiones/);
  await a.pulsar("Quitar imagen"); await a.espera(400); assert.equal(a.d.querySelectorAll(".impreso__imagen").length, 1); await a.pulsar("Deshacer"); await a.espera(400); assert.equal(a.d.querySelectorAll(".impreso__imagen").length, 2); assert.deepEqual(a.errores, []); a.w.close();
});
