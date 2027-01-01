// Abre el programa empaquetado y captura su ventana tal como la muestra el sistema, con su barra de título. Solo datos inventados.
// Uso en Mac: node capturar.mjs <Compas.app> <carpeta>. En Linux guarda solo el contenido, para revisar el recorrido.
import { execFileSync, execSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { CUESTIONARIO_LARGO } from "../pruebas/cuestionario-largo.mjs";
import { ESTUDIO_TALLERES } from "../src/ejemplo/talleres.js";

const requerir = createRequire(import.meta.url), [programa, carpeta] = process.argv.slice(2), MAC = process.platform === "darwin"; mkdirSync(carpeta, { recursive: true });
let pw; try { pw = requerir("playwright"); } catch { pw = requerir(join(execSync("npm root -g").toString().trim(), "playwright")); }
const app = await pw._electron.launch({ executablePath: MAC ? join(programa, "Contents/MacOS/Compas") : programa, args: MAC ? [] : ["--no-sandbox", import.meta.dirname] });
setTimeout(() => { console.error("Se detuvo"); process.exit(1); }, 150000).unref();
const p = await app.firstWindow(); await p.waitForSelector("h1"); await p.waitForTimeout(1500);
console.log(await app.evaluate(({ screen }) => JSON.stringify(screen.getPrimaryDisplay().bounds) + screen.getPrimaryDisplay().scaleFactor));
await app.evaluate(({ BrowserWindow, app: a, screen }) => { const v = BrowserWindow.getAllWindows()[0], w = screen.getPrimaryDisplay().workArea, an = Math.min(1440, w.width - 60), al = Math.min(900, w.height - 30); v.setBounds({ x: w.x + Math.round((w.width - an) / 2), y: w.y + Math.round((w.height - al) / 2), width: an, height: al }); v.show(); v.focus(); a.focus({ steal: true }); });
const foto = async (n) => {
  const aviso = p.locator(".emergente button:last-child"); if (await aviso.count()) await aviso.first().click().catch(() => {});
  await p.mouse.move(5, 5); await p.waitForTimeout(900);
  if (!MAC) return p.screenshot({ path: join(carpeta, `${n}.png`) });
  const id = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getMediaSourceId().split(":")[1]);
  execFileSync("screencapture", ["-x", `-l${id}`, join(carpeta, `${n}.png`)]); execFileSync("screencapture", ["-x", join(carpeta, `${n}-pantalla.png`)]);
};
const abrir = async (estudio, nombre) => { await p.evaluate(([t, n]) => globalThis.compasAbrirArchivo(new File([t], n)), [JSON.stringify({ tipo: "compas-estudio", formato: 1, estudio }), nombre]); await p.waitForTimeout(1200); };
const ir = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(700); };

await foto("0-al-abrir");
await abrir({ ...ESTUDIO_TALLERES, semilla: "capturauno" }, "Talleres de huertos.compas"); await ir("#inicio"); await foto("1-inicio");
await p.getByRole("link", { name: "Resultados" }).first().click(); await p.waitForTimeout(700); await foto("3-resultados");
await abrir({ ...CUESTIONARIO_LARGO, semilla: "capturados" }, "Encuesta de jóvenes.compas"); await ir("#estandar-formulario"); await p.getByText("Condiciones", { exact: true }).first().click(); await p.waitForTimeout(800); await p.locator("[data-soltar='v:asiste'] button").first().click(); await foto("2-lienzo");
console.log(await p.evaluate(() => (document.body.innerText.match(/.*navegador.*/gi) ?? []).join("\n")));
app.process().kill(); process.exit(0);
