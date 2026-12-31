// Une todo en un solo archivo, publicado/app.html, que se abre con doble clic y funciona sin internet.
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const { outputFiles } = await build({
  entryPoints: ["src/main.jsx"], bundle: true, write: false, format: "iife", target: ["es2022", "safari16.4"], jsx: "automatic", charset: "utf8", legalComments: "none",
  minify: process.argv.includes("--minimo"), define: { "process.env.NODE_ENV": '"production"' }, loader: { ".css": "text", ".xlsx": "binary", ".json": "json" },
});
const letra = readFileSync("node_modules/@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2").toString("base64");
const css = `@font-face{font-family:"Public Sans Variable";font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${letra}) format("woff2")}\n`
  + ["tokens", "base", "modulos", "ayuda"].map((f) => readFileSync(`src/estilos/${f}.css`, "utf8")).join("\n") + readFileSync("src/modulos/reporte/reporte.css", "utf8");
const js = outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = readFileSync("src/plantilla.html", "utf8").replace("/*ESTILOS*/", () => css).replace("/*PROGRAMA*/", () => js);
mkdirSync("publicado", { recursive: true });
writeFileSync("publicado/app.html", html);
console.log(`publicado/app.html, ${(html.length / 1024).toFixed(0)} KB`);
