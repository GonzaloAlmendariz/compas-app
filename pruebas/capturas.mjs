// Imágenes de cada pantalla sin abrir un navegador: jsdom ejecuta la app y WeasyPrint dibuja el resultado.
// Sirve para revisar orden, textos y desbordes. WeasyPrint no es un navegador: el resultado es aproximado.
// node pruebas/capturas.mjs <carpeta de salida> [filtro]     Necesita python3 con weasyprint, y pdftoppm
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { abrirApp } from "./navegador.mjs";

const [salida = "/tmp/capturas", filtro = ""] = process.argv.slice(2);
mkdirSync(salida, { recursive: true });

function cssPara(css, ancho, alto, dedo) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let fuera = "", i = 0;
  while (i < css.length) { // resuelve @media
    const m = css.indexOf("@media", i);
    if (m < 0) { fuera += css.slice(i); break; }
    fuera += css.slice(i, m);
    const a = css.indexOf("{", m), cond = css.slice(m + 6, a);
    let n = 1, j = a + 1;
    for (; n; j++) n += css[j] === "{" ? 1 : css[j] === "}" ? -1 : 0;
    const max = cond.match(/max-width:\s*(\d+)px/), bajo = cond.match(/max-height:\s*(\d+)px/);
    if (bajo ? alto <= Number(bajo[1]) : max ? ancho <= Number(max[1]) : /coarse/.test(cond) ? dedo : false) fuera += css.slice(a + 1, j - 1);
    i = j;
  }
  const vars = {};
  for (const b of fuera.matchAll(/:root\s*\{([^}]*)\}/g)) for (const [, k, v] of b[1].matchAll(/(--[\w-]+):\s*([^;]+)/g)) vars[k] = v.trim();
  for (let k = 0; k < 6; k++) fuera = fuera.replace(/var\((--[\w-]+)\)/g, (_, v) => vars[v] ?? "0");
  const px = (e) => e.replace(/env\([^)]*\)/g, "0px").replace(/([\d.]+)(dvh|vh|vw|px)/g, (_, n, u) => (u === "px" ? n : (Number(n) / 100) * (u === "vw" ? ancho : alto)));
  for (let k = 0; k < 4; k++) fuera = fuera.replace(/(?<![\w-])(calc|min|max|clamp)\(((?:[^()]|\((?:[^()])*\))*)\)/g, (t, f, e) => {
    const x = px(e);
    if (/%|fr|var|minmax/.test(x)) return t;
    try { const args = x.split(",").map((y) => Function(`return ${y.replace(/calc/g, "")}`)()); return `${f === "min" ? Math.min(...args) : f === "max" ? Math.max(...args) : f === "clamp" ? Math.max(args[0], Math.min(args[1], args[2])) : args[0]}px`; } catch { return t; }
  });
  return fuera.replace(/([\d.]+)(dvh|vh|vw)/g, (_, n, u) => `${(Number(n) / 100) * (u === "vw" ? ancho : alto)}px`)
    .replace(/translate: ([^;}]+)/g, (_, v) => `transform: translate(${v.trim().split(/\s+/).join(",")})`)
    .replace(/position: (fixed)/g, "position: absolute").replace(/position: sticky/g, "position: relative");
}

/** completa: deja crecer la página para ver todo el contenido */
function dibujar(app, nombre, ancho, alto, { dedo = false, completa = true } = {}) {
  const { d } = app;
  for (const e of d.querySelectorAll("input, textarea")) { if (e.type === "checkbox" || e.type === "radio") { e.toggleAttribute("checked", e.checked); continue; } if (e.type !== "file") e.setAttribute("value", e.value || e.placeholder || ""); if (e.localName === "textarea") e.textContent = e.value; }
  const copia = d.documentElement.cloneNode(true);
  const origen = d.querySelectorAll("select");
  copia.querySelectorAll("select").forEach((s, i) => { const o = origen[i]; const x = d.createElement("span"); x.className = "falso-select"; x.textContent = `${o.selectedOptions[0]?.textContent ?? ""} ▾`; s.replaceWith(x); });
  copia.querySelectorAll("textarea").forEach((s) => { const x = d.createElement("span"); x.className = "falso-select"; x.textContent = s.textContent; s.replaceWith(x); });
  copia.querySelectorAll("input[type=file], script").forEach((s) => s.remove());
  copia.querySelectorAll("details:not([open]) > :not(summary)").forEach((s) => s.remove());
  // WeasyPrint trata los botones como piezas de tamaño fijo: se dibujan como texto con la misma clase
  copia.querySelectorAll("button").forEach((b) => { const x = d.createElement("span"); for (const a of b.attributes) x.setAttribute(a.name, a.value); x.classList.add("btn"); x.append(...b.childNodes); b.replaceWith(x); });
  // Tampoco convierte filas de tabla en rejillas: en el teléfono esas tablas pasan a ser elementos genéricos
  if (ancho <= 760) copia.querySelectorAll(".tabla--resultados, .tabla--regiones, .tabla--criterios, .r-calculo").forEach((t) => [t, ...t.querySelectorAll("*")].forEach((n) => { if (!/^(table|thead|tbody|tfoot|tr|td|th)$/.test(n.localName)) return; const x = d.createElement(`x-${n.localName}`); for (const a of n.attributes) x.setAttribute(a.name, a.value); x.append(...n.childNodes); n.replaceWith(x); }));
  const css = [...copia.querySelectorAll("style")].map((s) => { const t = s.textContent; s.remove(); return t; }).join("\n");
  const e = d.createElement("style");
  e.textContent = `${cssPara(css, ancho, alto, dedo).replace(/(?<![\w.-])button(?![\w-])/g, ".btn").replace(/(?<![\w.-])(table|thead|tbody|tfoot|tr|td|th)(?![\w-])/g, ":is($1, x-$1)").replace(/@page\s*\{[^}]*\}/g, "")}
    @page { size: ${ancho}px ${completa ? 6000 : alto}px; margin: 0; }
    .falso-select { display: inline-flex; align-items: center; min-height: ${dedo ? 44 : 36}px; padding: 0 12px; border: 1px solid #7f8a91; border-radius: 8px; background: #fff; }
    .campo .falso-select { display: flex; } input::before { line-height: ${dedo ? 42 : 34}px; } input { overflow: hidden; }
    /* WeasyPrint no reparte bien los botones flexibles: aquí se dibujan como bloques en línea */
    .boton:not(.boton--enlace), .orden { display: inline-block; line-height: ${dedo ? 42 : 34}px; min-height: 0; white-space: nowrap; } .boton--enlace { display: inline-block; } .boton svg, .orden svg, .conteo__dato svg, .leyenda svg, .estado svg { vertical-align: -3px; margin-right: 6px; display: inline-block; } .boton--icono svg { margin: 0; } .boton--icono { text-align: center; } .panel__${ancho > 760 ? "atras" : "cerrar"} { display: none !important; } .lista__fila { display: grid; }
    ${alto > 700 ? ".conteo__dato, .conteo__dato b, .conteo__dato span {display:block}" : ""} .estado, .leyenda li { display: block; } .estado { display: inline-block; } .fila__nombre { min-height: 0; } .leyenda li { display: inline-block; margin-right: 20px; } .leyenda { display: block; } .muestra { display: inline-block; margin-right: 6px; } .leyenda b { margin-left: 6px; }
    .buscar svg { transform: none; top: 10px; } .buscar input { padding-left: 36px; } .barra .falso-select, .barra .buscar { height: ${dedo ? 44 : 36}px; } .barra .falso-select { white-space: nowrap; } .cabecera nav a span { white-space: nowrap; } .panel__pie .boton { flex: none; }
    .criterio { min-height: 0; padding-top: 7px; padding-bottom: 7px; } .segmentado button { line-height: ${dedo ? 44 : 30}px; min-height: 0; } .apilada__tramo { line-height: ${dedo ? 44 : 24}px; text-align: center; } .puntaje__cifra { flex: 1; }
    /* Y las columnas flexibles anidadas, como bloques: con ellas tarda minutos */
    ${[["vista__principal", 16], ["desplaza", 24], ["grupo", 12], ["parte-secciones", 12], ["panel__cuerpo", 16], ["formulario", 16], ["campo", 4], ["cuenta", 20], ["vista", 20], ["bloque", 16], ["previa", 16], ["opciones:not(.opciones--fila)", 8], ["dialogo__cuerpo", 20]].map(([c, g]) => `.${c}{display:block !important} .${c} > * + *{margin-top:${g}px}`).join("\n")}
    .panel { display: block; } .vista--lista { display: ${ancho > 760 ? "grid" : "block"} !important; } .con-panel > .vista__principal { display: ${ancho > 760 ? "block" : "none"} !important; }
    x-table { display: block; } x-td, x-th { display: block; }
    dialog[open] { display: block; position: absolute; left: ${(ancho - Math.min(560, ancho - 32)) / 2}px; top: 80px; z-index: 30; background: #fff; }
    ${completa ? ".app{display:block !important; height:auto !important} .vista--lista{height:auto !important} main,.tabla-caja,.desplaza,.panel__cuerpo{overflow:visible !important; flex:none !important}" : ""}`;
  copia.querySelector("head").append(e);
  const base = `${salida}/${nombre}-${ancho}`;
  writeFileSync(`${base}.html`, "<!DOCTYPE html>" + copia.outerHTML);
  execFileSync("python3", ["-I", "-c", "import sys,logging,weasyprint;logging.disable(50);weasyprint.HTML(sys.argv[1]).write_pdf(sys.argv[2])", `${base}.html`, `${base}.pdf`]);
  execFileSync("pdftoppm", ["-r", "96", "-png", "-singlefile", `${base}.pdf`, base]);
  if (completa) execFileSync("python3", ["-I", "-c", "import sys\nfrom PIL import Image,ImageChops\nim=Image.open(sys.argv[1]).convert('RGB');bg=Image.new('RGB',im.size,im.getpixel((im.width-1,im.height-1)));b=ImageChops.difference(im,bg).getbbox();im.crop((0,0,im.width,min(im.height,(b[3] if b else 100)+16))).save(sys.argv[1])", `${base}.png`]);
  console.log(`${base}.png`);
}

const reg = JSON.parse((await import("node:fs")).readFileSync(new URL("../src/ejemplo/registros.json", import.meta.url)));
const uuid = (c) => reg.find((r) => r.valores.codigo_productor === c).uuid;
const VISTAS = {
  resultados: ["#resultados"], detalle: [`#resultados-${uuid("PR-002")}`], critico: [`#resultados-${uuid("PR-003")}`], incompleto: [`#resultados-${uuid("PR-009")}`],
  revision: ["#revision"], correccion: [`#revision-${uuid("PR-012")}`], repetido: [`#revision-${uuid("PR-007")}`], homonimo: ["#revision", async (a) => { await a.pulsar(/El mismo nombre aparece/); }],
  regiones: ["#regiones"], ficha: ["#ficha"], criterio: ["#ficha", async (a) => { await a.pulsar(/plaguicidas/); }],
  errores: ["#ficha", async (a) => { await a.escribir(a.d.querySelectorAll(".parte .numero input")[0], "30"); }],
  impacto: ["#ficha", async (a) => { await a.escribir(a.d.querySelectorAll(".nivel .numero input")[0], "85"); await a.pulsar("Ver cuáles"); }],
  archivo: ["#archivo"], previa: ["#archivo", async (a) => { await a.archivo("Archivo exportado de Kobo", "exportacion-ejemplo-actualizada.xlsx", (await import("node:fs")).readFileSync(new URL("../ejemplo/exportacion-ejemplo-actualizada.xlsx", import.meta.url))); }],
  descargas: ["#resultados", async (a) => { await a.pulsar("Descargar resultados"); }], reporte: [`#reporte-${uuid("PR-003")}`],
};
for (const [n, [hash, accion]] of Object.entries(VISTAS)) {
  if (filtro && !filtro.split(",").includes(n)) continue; // para ir más rápido, varias llamadas a la vez con filtros distintos
  for (const [ancho, alto, dedo] of [[1440, 900, false], [1024, 600, false], [360, 780, true]]) {
    if (process.env.ANCHO && Number(process.env.ANCHO) !== ancho) continue;
    const a = await abrirApp({ hash });
    await accion?.(a);
    dibujar(a, n, ancho, alto, { dedo, completa: !process.env.VENTANA });
    a.w.close();
  }
}
process.exit(0);
