// Une propuesta/constructor/ en un solo archivo, propuesta/constructor.html, que se abre con doble clic.
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";

const dir = "propuesta/constructor";
const { outputFiles } = await build({
  entryPoints: [`${dir}/main.jsx`], bundle: true, write: false, format: "iife", target: ["es2022", "safari16.4"], jsx: "automatic", charset: "utf8", legalComments: "none", minifySyntax: true, minifyWhitespace: true,
  define: { "process.env.NODE_ENV": '"production"' },
});
const css = readFileSync(`${dir}/constructor.css`, "utf8"), js = outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
writeFileSync("propuesta/constructor.html", `<!DOCTYPE html>
<html lang="es-PE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Compás, opciones para el constructor</title>
<meta name="claude:search" content="Prototipo de un constructor de indicadores y formularios de encuesta. Compara tres vistas del mismo caso inventado: un mapa de variables unidas con líneas, una frase que se completa y una matriz. Incluye un formulario que se puede llenar y descargar como XLSForm.">
<style>${css}</style></head><body><div id="app"></div><script>${js}</script></body></html>
`);
console.log(`propuesta/constructor.html, ${(js.length / 1024).toFixed(0)} KB de programa`);
