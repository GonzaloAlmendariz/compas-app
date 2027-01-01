// Une todo en un solo archivo, publicado/app.html, que se abre con doble clic y funciona sin internet.
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const { outputFiles } = await build({
  entryPoints: ["src/main.jsx"], bundle: true, write: false, format: "iife", target: ["es2022", "safari16.4"], jsx: "automatic", charset: "utf8", legalComments: "none",
  minify: process.argv.includes("--minimo"), define: { "process.env.NODE_ENV": '"production"' }, loader: { ".css": "text", ".xlsx": "binary", ".json": "json" },
});
const css = ["tokens", "base", "modulos", "medicion", "constructor", "preguntas", "informes", "ayuda", "tablero", "indicadores", "cambios", "comienzo", "escritorio", "lienzo", "publicacion", "jerarquia", "integrar"].map((f) => readFileSync(`src/estilos/${f}.css`, "utf8")).join("\n") + readFileSync("src/modulos/reporte/reporte.css", "utf8") + readFileSync("src/modulos/medicion/impreso.css", "utf8");
const js = outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = readFileSync("src/plantilla.html", "utf8").replace("/*ESTILOS*/", () => css).replace("/*PROGRAMA*/", () => js);
mkdirSync("publicado", { recursive: true });
writeFileSync("publicado/app.html", html);
console.log(`publicado/app.html, ${(html.length / 1024).toFixed(0)} KB`);
