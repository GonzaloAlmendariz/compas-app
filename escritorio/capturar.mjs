// Abre el programa empaquetado y captura su ventana tal como la muestra el sistema, con su barra de título. Solo datos inventados.
// Uso en Mac: node capturar.mjs <Compas.app> <carpeta>. En Linux guarda solo el contenido, para revisar el recorrido.
import { execFileSync, execSync, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { ESTUDIO_SATISFACCION as E } from "../src/ejemplo/satisfaccion.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { elegirRespuesta, ponerTodas, respuestasPosibles } from "../src/dominio/medicion/informe-abiertas.js";

const requerir = createRequire(import.meta.url), [programa, carpeta] = process.argv.slice(2), MAC = process.platform === "darwin"; mkdirSync(carpeta, { recursive: true });
let pw; try { pw = requerir("playwright"); } catch { pw = requerir(join(execSync("npm root -g").toString().trim(), "playwright")); }
if (MAC) execFileSync("open", ["-a", programa, "--args", "--remote-debugging-port=9333"]); else spawn(programa, ["--no-sandbox", import.meta.dirname, "--remote-debugging-port=9333"], { stdio: "ignore" });
setTimeout(() => { console.error("Se detuvo"); process.exit(1); }, 110000).unref();
let nav; for (let i = 0; !nav && i < 60; i++) { await new Promise((r) => setTimeout(r, 500)); nav = await pw.chromium.connectOverCDP("http://127.0.0.1:9333").catch(() => null); }
const p = nav.contexts()[0].pages()[0]; await p.waitForSelector("h1"); await p.waitForTimeout(1500); console.log("abierto");
const VENTANA = `import CoreGraphics
for v in CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as! [[String: Any]] { let b = v["kCGWindowBounds"] as! [String: Any]; print(v["kCGWindowNumber"]!, v["kCGWindowOwnerName"] ?? "", v["kCGWindowLayer"]!, b["Width"]!, b["Height"]!, separator: "|") }`;
let id; if (MAC) { writeFileSync("/tmp/ventanas.swift", VENTANA); const l = execFileSync("swift", ["/tmp/ventanas.swift"]).toString(); console.log(l); id = l.split("\n").map((x) => x.split("|")).find(([, n, capa, an]) => /^Comp/.test(n.normalize("NFD")) && capa === "0" && an > 600)[0]; }
const foto = async (n) => {
  const aviso = p.locator(".emergente button:last-child"); if (await aviso.count()) await aviso.first().click().catch(() => {});
  await p.mouse.move(5, 5); await p.waitForTimeout(900);
  if (!MAC) return p.screenshot({ path: join(carpeta, `${n}.png`) });
  execFileSync("screencapture", ["-x", `-l${id}`, join(carpeta, `${n}.png`)]); execFileSync("screencapture", ["-x", join(carpeta, `${n}-pantalla.png`)]);
};
const abrir = async (estudio, nombre) => { await p.evaluate(([t, n]) => globalThis.compasAbrirArchivo(new File([t], n)), [JSON.stringify({ tipo: "compas-estudio", formato: 1, estudio }), nombre]); await p.waitForTimeout(1200); };
const ir = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(700); };

let e = { ...E, semilla: "capturatres" }; for (const k of [0, 1, 3, 5, 11]) e = { ...e, ...elegirRespuesta(e, "mejora", respuestasPosibles(E, ordenar(E), [{ id: "registro" }])[0].textos[k].k, true) }; e = { ...e, ...ponerTodas(e, "mejora", true) };
await abrir(e, "Encuesta de la biblioteca.compas"); await ir("#entregas-informes"); await p.locator("summary:has-text('Respuestas abiertas')").first().click(); await p.waitForTimeout(400);
await p.locator(".impreso__abiertas").first().scrollIntoViewIfNeeded(); await p.evaluate(() => { const q = document.querySelector(".impreso__abiertas"); q.scrollIntoView({ block: "center" }); }); await foto("1-informe");
await p.locator("summary:has-text('Respuestas abiertas')").first().evaluate((x) => x.scrollIntoView({ block: "start" })); await foto("2-elegir");
await p.locator(".segmentado >> text=Presentación").first().click(); await p.waitForTimeout(700); await p.getByText("Respondieron 16 de 47", { exact: false }).first().evaluate((x) => x.scrollIntoView({ block: "center" })).catch(() => console.log("sin lamina")); await foto("3-presentacion");
await ir("#entregas"); await p.evaluate(() => document.querySelectorAll("*").forEach((x) => { x.scrollTop = 0; })); await foto("4-archivos");
console.log(await p.evaluate(() => (document.body.innerText.match(/.*navegador.*/gi) ?? []).join("\n")));
process.exit(0); // el equipo de pruebas se descarta
