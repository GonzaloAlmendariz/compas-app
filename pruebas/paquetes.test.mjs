// Integridad de los archivos de Office: lo que hace que Word, PowerPoint o Excel avisen que un archivo está dañado.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { posix } from "node:path";
import { test } from "node:test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { escribirConsolidado } from "../src/datos/consolidado-docx.js";
import { escribirPresentacionConsolidada } from "../src/datos/consolidado-pptx.js";
import { escribirInforme, escribirResumen } from "../src/datos/docx.js";
import { escribirFichas } from "../src/datos/fichas-docx.js";
import { escribirPlan } from "../src/datos/plan-docx.js";
import { escribirPresentacion } from "../src/datos/pptx.js";
import { hojasDeSeguimiento } from "../src/datos/seguimiento-xlsx.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { consolidado } from "../src/dominio/consolidado.js";
import { fichas } from "../src/dominio/medicion/fichas.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { planDeMedicion } from "../src/dominio/medicion/plan.js";
import { procesar } from "../src/dominio/registros.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { FICHA_EJEMPLO } from "../src/ejemplo/ficha.js";

const HOY = "2026-12-31", todos = (x, re) => [...x.matchAll(re)].map((m) => m[1]), repetidos = (l) => l.filter((x, i) => l.indexOf(x) !== i);
function fallas(bytes) {
  const z = unzipSync(bytes), partes = Object.keys(z), hay = new Set(partes), leer = (n) => strFromU8(z[n]), tipos = leer("[Content_Types].xml"), sueltas = new Set(todos(tipos, /<Default[^>]*Extension="([^"]+)"/g)), propias = new Set(todos(tipos, /PartName="\/([^"]+)"/g)), l = [];
  for (const p of propias) if (!hay.has(p)) l.push(`tipo de una parte que no existe: ${p}`);
  for (const p of partes) {
    if (p !== "[Content_Types].xml" && !propias.has(p) && !sueltas.has(p.split(".").at(-1))) l.push(`parte sin tipo: ${p}`);
    if (p.endsWith(".xlsx")) l.push(...fallas(z[p]).map((x) => `${p}: ${x}`));
    if (p.endsWith(".rels")) {
      const base = posix.dirname(posix.dirname(p)), origen = posix.join(base, posix.basename(p, ".rels")), rel = [...leer(p).matchAll(/<Relationship\b[^>]*>/g)].map(([r]) => ({ id: r.match(/\bId="([^"]+)"/)[1], a: r.match(/Target="([^"]+)"/)[1], fuera: r.includes('TargetMode="External"') })), ids = rel.map((r) => r.id);
      if (repetidos(ids).length) l.push(`relación repetida en ${p}`);
      for (const r of rel) if (!r.fuera && !hay.has(r.a.startsWith("/") ? r.a.slice(1) : posix.join(base, r.a))) l.push(`${p} apunta a ${r.a}, que no existe`);
      if (hay.has(origen)) for (const id of new Set(todos(leer(origen), /\br:(?:id|embed|link)="([^"]+)"/g))) if (!ids.includes(id)) l.push(`${origen} usa ${id} sin relación`);
    }
    if (!p.endsWith(".xml")) continue;
    const x = leer(p), marcas = todos(x, /<w:bookmarkStart[^>]*w:name="([^"]+)"/g);
    if (repetidos(todos(x, /<(?:wp:docPr|p:cNvPr)\b[^>]*?\bid="(\d+)"/g)).length) l.push(`dibujo repetido en ${p}`);
    if (repetidos(marcas).length) l.push(`marcador repetido en ${p}`);
    for (const a of new Set(todos(x, /w:anchor="([^"]+)"/g))) if (!marcas.includes(a)) l.push(`enlace a ${a}, que no existe`);
    if (/<\/w:tcPr><\/w:tc>|<\/w:tbl><\/w:tc>|<w:tc\/>/.test(x)) l.push(`celda sin párrafo en ${p}`);
    if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x)) l.push(`carácter no válido en ${p}`);
    if (/>(undefined|NaN|null|\[object Object\])</.test(x)) l.push(`valor vacío escrito en ${p}`);
  }
  return l;
}

test("archivos de Office: sin referencias rotas, identificadores repetidos ni partes sin tipo", () => {
  const largo = { ...ESTUDIO_EJEMPLO, informe: { textos: { resumen: "Con \u0001 un carácter pegado y <etiqueta> & \"comillas\"." }, evaluacion: [{ id: "a", texto: "¿Se alcanzó la meta?", criterio: "Eficacia", indicadores: [ESTUDIO_EJEMPLO.indicadores[0].id], respuesta: "Sí." }] } };
  const orden = ordenar(largo), M = informe(largo, orden, HOY), registros = JSON.parse(readFileSync(new URL("../src/ejemplo/registros.json", import.meta.url))), C = consolidado(FICHA_EJEMPLO, procesar(FICHA_EJEMPLO, { registros }, HOY).productores, { hoy: HOY });
  const archivos = { informe: escribirInforme(M, HOY), resumen: escribirResumen(M, HOY), presentacion: escribirPresentacion(M, HOY), seguimiento: escribirXlsx(hojasDeSeguimiento(M)), fichas: escribirFichas(fichas(M, "h_region"), HOY), plan: escribirPlan(planDeMedicion(largo, orden), HOY), consolidado: escribirConsolidado(C, HOY), "presentación de la ficha": escribirPresentacionConsolidada(C, HOY) };
  for (const [nombre, z] of Object.entries(archivos)) assert.deepEqual(fallas(z), [], nombre);
  // La comprobación sí ve un archivo roto
  const roto = unzipSync(archivos.informe); delete roto["word/charts/chart2.xml"]; roto["word/document.xml"] = strToU8(strFromU8(roto["word/document.xml"]).replace('w:name="_Toc000001"', 'w:name="_Toc000002"'));
  assert.equal(fallas(zipSync(roto)).length, 4);
});
