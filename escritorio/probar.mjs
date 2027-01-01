// Recorre el programa como lo haría una persona: abrir, cambiar, guardar, cerrar y volver. Los diálogos del sistema se responden solos.
// Uso: npm run probar (en Linux, con xvfb-run). COMPAS_CAPTURAS guarda imágenes en esa carpeta.
import { execSync } from "node:child_process";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CLAVE, koboFalso } from "../pruebas/kobo-falso.mjs";

const requerir = createRequire(import.meta.url);
let pw; try { pw = requerir("playwright"); } catch { pw = requerir(join(execSync("npm root -g").toString().trim(), "playwright")); }
const aqui = fileURLToPath(new URL(".", import.meta.url)).replace(/[\\/]$/, ""), casa = mkdtempSync(join(tmpdir(), "compas-")), datos = join(casa, "datos"), trabajo = join(datos, "trabajo", "compas.trabajo.json");
const hasta = async (f) => { const va = () => { try { return f(); } catch { return false; } }; for (let i = 0; i < 50 && !va(); i++) await new Promise((si) => setTimeout(si, 100)); }; // el programa escribe el archivo después de responder al menú
const leer = (r) => JSON.parse(readFileSync(r, "utf8")), CAPTURAS = process.env.COMPAS_CAPTURAS;
const fallas = [], pedidos = [], kobo = await koboFalso();

async function abrir(...args) {
  const app = await pw._electron.launch({ executablePath: requerir("electron"), args: [...(process.platform === "linux" ? ["--no-sandbox"] : []), aqui, ...args], env: { ...process.env, COMPAS_DATOS: datos, COMPAS_KOBO: kobo.url } });
  const p = await app.firstWindow(); p.on("pageerror", (e) => fallas.push(e.message)); p.on("request", (r) => { if (/^https?:/.test(r.url())) pedidos.push(r.url()); });
  await p.waitForSelector("h1"); await p.waitForTimeout(400);
  // respuestas: lo que elige la persona en cada diálogo, en orden. Uno que no se espera es una falla
  const responder = (l) => app.evaluate(({ dialog }, r) => { globalThis.vistos = []; const cola = [...r], dar = (tipo) => async (_, o) => { globalThis.vistos.push({ tipo, texto: o?.message ?? o?.defaultPath }); const x = cola.shift(); if (!x) throw new Error(`Diálogo sin respuesta: ${tipo} ${o?.message ?? ""}`); return x; }; dialog.showSaveDialog = dar("guardar"); dialog.showOpenDialog = dar("abrir"); dialog.showMessageBox = dar("mensaje"); }, l);
  await responder([]);
  const menu = async (...ruta) => { await app.evaluate(({ Menu }, r) => { let m = Menu.getApplicationMenu(), i; for (const n of r) { i = m.items.find((x) => x.label === n); m = i.submenu; } i.click(); }, ruta); await p.waitForTimeout(500); };
  return { app, p, responder, menu, vistos: () => app.evaluate(() => globalThis.vistos), titulo: () => app.evaluate(({ BrowserWindow }) => { const v = BrowserWindow.getAllWindows()[0]; return (v.isDocumentEdited() ? "*" : "") + v.getTitle(); }),
    foto: (n) => CAPTURAS && p.screenshot({ path: join(CAPTURAS, `${n}.png`) }), cerrar: async () => { const fin = app.waitForEvent("close", { timeout: 15000 }); app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].close(); }).catch(() => {}); await fin; } };
}
const nombrar = async (p, n) => { await p.evaluate(() => { location.hash = "#estandar"; }); const c = p.locator("aside").getByLabel("Nombre", { exact: true }).first(); await c.waitFor({ timeout: 8000 }); await c.fill(n); await p.waitForTimeout(250); };
const guardarEn = (r) => ({ canceled: false, filePath: r }), elegir = (r) => ({ canceled: false, filePaths: [r] }), boton = (response) => ({ response });
let enPaso = ""; setTimeout(() => { console.error(`Se detuvo en: ${enPaso}`); process.exit(1); }, 240000).unref();
const paso = async (n, f) => { enPaso = n; await f(); console.log(`Bien: ${n}`); };
const uno = join(casa, "Huertos.compas"), otro = join(casa, "Con contraseña.compas"), viejo = join(casa, "guardado desde el navegador.json");

try {
  let c = await abrir();
  await paso("crear un estudio y guardarlo en un archivo", async () => {
    await c.menu("Archivo", "Nuevo estudio"); const crear = c.p.locator("dialog[open]").getByRole("button", { name: "Crear estudio" }); if (await crear.count()) await crear.click(); // la portada pide antes sus datos
    await nombrar(c.p, "Huertos");
    await c.responder([guardarEn(uno)]); await c.menu("Archivo", "Guardar");
    assert.equal(leer(uno).estudio.nombre, "Huertos"); assert.match(await c.titulo(), /^Huertos/); await c.foto("guardado");
  });
  await paso("un cambio se marca, y guardar no vuelve a preguntar dónde", async () => {
    await nombrar(c.p, "Huertos del sur"); assert.match(await c.titulo(), /^\*Huertos del sur/); assert.equal(leer(uno).estudio.nombre, "Huertos");
    await c.responder([]); await c.menu("Archivo", "Guardar"); await hasta(() => leer(uno).estudio.nombre === "Huertos del sur"); assert.equal(leer(uno).estudio.nombre, "Huertos del sur"); assert.match(await c.titulo(), /^Huertos del sur/);
  });
  await paso("cancelar el cierre deja la ventana abierta", async () => {
    await nombrar(c.p, "Huertos del norte"); await c.responder([boton(2)]); await c.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()); await c.p.waitForTimeout(400); assert.equal((await c.vistos()).length, 1); assert.ok(await c.p.title());
  });
  await paso("cerrar sin guardar en el archivo no pierde el cambio", async () => {
    await c.responder([boton(1)]); await c.cerrar(); assert.equal(leer(uno).estudio.nombre, "Huertos del sur");
    c = await abrir(); assert.match(await c.titulo(), /^\*Huertos del norte/);
  });
  await paso("el menú lleva a cada pantalla con su tecla y abre los atajos", async () => {
    const ir = await c.app.evaluate(({ Menu }) => Menu.getApplicationMenu().items.find((x) => x.label === "Ir").submenu.items.filter((x) => x.label).map((x) => [x.label, x.accelerator])); assert.deepEqual(ir.slice(0, 3), [["Inicio", "CmdOrCtrl+1"], ["Preguntas", "CmdOrCtrl+2"], ["Indicadores", "CmdOrCtrl+3"]]); assert.ok(!ir.find(([n]) => /ficha: Resultados/.test(n))[1]);
    await c.menu("Ir", "Tablero"); assert.equal(await c.p.locator("h1").innerText(), "Tablero"); await c.menu("Ayuda", "Atajos de teclado"); assert.match(await c.p.locator("dialog[open]").innerText(), /Atajos de teclado/); await c.p.keyboard.press("Escape"); await c.p.waitForSelector("dialog", { state: "detached" });
    await c.p.evaluate(() => { location.hash = "#estudios"; }); await c.p.waitForSelector(".app--portada"); // ahí no hay botón de buscar ni pie
    for (const [menu, orden] of [["Ayuda", "Atajos de teclado"], ["Edición", "Buscar..."]]) { await c.menu(menu, orden); await c.p.waitForSelector("dialog[open]", { timeout: 3000 }); await c.p.keyboard.press("Escape"); await c.p.waitForSelector("dialog", { state: "detached" }); }
    await c.p.evaluate(() => { location.hash = "#inicio"; });
  });
  await paso("abrir el mismo archivo trae los cambios que le faltan", async () => { await c.responder([elegir(uno)]); await c.menu("Archivo", "Abrir..."); assert.match(await c.titulo(), /^\*Huertos del norte/); });
  await paso("cerrar guardando pasa el cambio al archivo", async () => { await c.responder([boton(0)]); await c.cerrar(); assert.equal(leer(uno).estudio.nombre, "Huertos del norte"); });
  await paso("un cierre forzado no pierde lo escrito", async () => {
    c = await abrir(); await nombrar(c.p, "Huertos de la costa"); const p = c.app.process(); await Promise.all([new Promise((r) => p.once("exit", r)), process.platform === "win32" ? execSync(`taskkill /F /T /PID ${p.pid}`) : p.kill("SIGKILL")]); await new Promise((r) => setTimeout(r, 1500)); // el sistema tarda en soltar los archivos
    c = await abrir(); assert.match(await c.titulo(), /^\*Huertos de la costa/);
  });
  await paso("si otra persona cambió el archivo, se avisa antes de reemplazarlo", async () => {
    const x = leer(uno); x.estudio.nombre = "Cambiado por otra persona"; writeFileSync(uno, JSON.stringify(x)); await c.responder([boton(2)]); await c.menu("Archivo", "Guardar");
    assert.match((await c.vistos())[0].texto, /cambió desde/); assert.equal(leer(uno).estudio.nombre, "Cambiado por otra persona");
    const con = join(casa, "Mi versión.compas"); await c.responder([boton(0), guardarEn(con)]); await c.menu("Archivo", "Guardar"); assert.equal(leer(con).estudio.nombre, "Huertos de la costa");
  });
  await paso("una contraseña se conserva al volver a guardar", async () => {
    await c.responder([guardarEn(otro)]); await c.menu("Archivo", "Guardar con contraseña..."); const k = c.p.locator("dialog input[type=password]"); await k.nth(0).fill("una clave larga"); await k.nth(1).fill("una clave larga"); await c.p.getByRole("button", { name: "Guardar archivo" }).click();
    await c.p.waitForSelector("dialog", { state: "detached" }); assert.equal(leer(otro).tipo, "compas-estudio-cifrado");
    const antes = leer(otro).datos; await nombrar(c.p, "Huertos protegidos"); await c.menu("Archivo", "Guardar"); await c.p.waitForTimeout(1500); assert.equal(leer(otro).tipo, "compas-estudio-cifrado"); assert.notEqual(leer(otro).datos, antes);
    await c.cerrar(); c = await abrir(otro); // también al abrirlo con doble clic
    await c.p.locator("dialog input[type=password]").fill("una clave larga"); await c.p.getByRole("button", { name: "Abrir archivo" }).click(); await c.p.waitForSelector("dialog", { state: "detached" }); assert.match(await c.titulo(), /^Huertos protegidos/);
  });
  await paso("el botón de la app abre el archivo con su contraseña y su lugar", async () => {
    const x = join(casa, "Otra copia.compas"), y = leer(otro); writeFileSync(x, JSON.stringify(y));
    await c.p.evaluate(() => { location.hash = "#estudios"; }); await c.p.locator('input[aria-label="Archivo de un estudio"]').setInputFiles(x); await c.p.locator("dialog input[type=password]").fill("una clave larga"); await c.p.getByRole("button", { name: "Abrir archivo" }).click(); await c.p.waitForSelector("dialog", { state: "detached" });
    await nombrar(c.p, "Desde el botón"); await c.responder([]); await c.menu("Archivo", "Guardar"); await c.p.waitForTimeout(1500); assert.equal(leer(x).tipo, "compas-estudio-cifrado"); assert.notEqual(leer(x).datos, y.datos);
  });
  await paso("en la evaluación con ficha, la contraseña protege todo el trabajo", async () => {
    const x = join(casa, "ficha.json"); await c.p.evaluate(() => { location.hash = "#ficha"; }); await c.p.waitForTimeout(300); await c.responder([guardarEn(x)]); await c.menu("Archivo", "Guardar con contraseña..."); const k = c.p.locator("dialog input[type=password]"); await k.nth(0).fill("otra clave larga"); await k.nth(1).fill("otra clave larga"); await c.p.getByRole("button", { name: "Guardar archivo" }).click(); await c.p.waitForSelector("dialog", { state: "detached" });
    const { descifrar } = await import("../src/datos/cifrado.js"), t = await descifrar(leer(x), "otra clave larga"); assert.ok(t.ficha && t.registros.length); await c.p.evaluate(() => { location.hash = "#inicio"; });
  });
  await paso("un estudio guardado antes desde el navegador se abre", async () => {
    const x = leer(join(casa, "Mi versión.compas")); x.estudio.nombre = "Del navegador"; x.estudio.semilla = "otrasemilla"; writeFileSync(viejo, JSON.stringify(x));
    await c.responder([elegir(viejo)]); await c.menu("Archivo", "Abrir..."); assert.match(await c.titulo(), /^Del navegador/); assert.match(await c.p.locator("[aria-label='Copia del estudio']").innerText(), /Copia al día/); // el archivo del que se abrió es su copia
    assert.ok(readdirSync(join(datos, "trabajo")).filter((n) => n.startsWith("compas.estudio.")).length >= 1, "el estudio anterior se conserva");
  });
  await paso("un archivo ajeno o que ya no está se explica", async () => {
    const mal = join(casa, "otra cosa.json"); writeFileSync(mal, "{}"); await c.responder([elegir(mal)]); await c.menu("Archivo", "Abrir..."); assert.match(await c.p.locator(".emergente").first().innerText(), /no es un estudio/);
    await c.responder([elegir(join(casa, "no existe.compas")), boton(0)]); await c.menu("Archivo", "Abrir..."); assert.match((await c.vistos())[1].texto, /No se pudo abrir/);
  });
  await paso("una entrega se guarda donde la persona elige, y cancelar no la da por hecha", async () => {
    await c.p.evaluate(() => { location.hash = "#archivo"; }); const xls = join(casa, "formulario.xlsx"), b = c.p.getByRole("button", { name: "Descargar", exact: true }).first();
    await c.responder([{ canceled: true }, guardarEn(xls)]); await b.click(); await c.p.waitForTimeout(300); assert.equal(existsSync(xls), false); await b.click(); await c.p.getByRole("button", { name: "Mostrar en la carpeta" }).waitFor(); assert.equal(readFileSync(xls).subarray(0, 2).toString(), "PK"); await c.foto("entrega");
  });
  await paso("la pantalla se guarda como PDF", async () => { const pdf = join(casa, "pantalla.pdf"); await c.app.evaluate(({ shell }) => { shell.showItemInFolder = () => {}; }); await c.responder([guardarEn(pdf)]); await c.menu("Archivo", "Guardar la pantalla como PDF..."); await c.p.waitForTimeout(1500); assert.equal(readFileSync(pdf).subarray(0, 5).toString(), "%PDF-"); });
  await paso("caben estudios más grandes que en un navegador", async () => { const n = await c.p.evaluate(() => { localStorage.setItem("compas.prueba", "x".repeat(3e7)); const l = localStorage.getItem("compas.prueba").length; localStorage.removeItem("compas.prueba"); return l; }); assert.equal(n, 3e7); });
  await paso("la encuesta se publica en Kobo desde Compás y sus respuestas llegan al tablero", async () => {
    const { p } = c, b = (n) => p.getByRole("button", { name: n, exact: true }); await c.menu("Archivo", "Nuevo estudio"); await p.locator("dialog[open]").getByRole("button", { name: "Crear estudio" }).click();
    // En una ventana angosta los tipos se abren desde "Añadir pregunta"
    const tipo = p.locator(".tipos .pieza:visible", { hasText: /^Sí o no/ }); const abre = p.locator("main button:visible", { hasText: /^Añadir pregunta$/ }); await tipo.or(abre).first().waitFor(); if (!(await tipo.count())) await abre.first().click(); await tipo.click(); await p.keyboard.type("¿Volvería?"); await b("Publicar").click();
    await p.getByLabel("Clave de la cuenta").fill(CLAVE); await b("Conectar cuenta").click(); await b("Publicar encuesta").click(); kobo.espera = 2500; await p.locator("dialog[open]").getByRole("button", { name: "Publicar encuesta" }).click();
    // Se abre otro estudio antes de que Kobo responda: el enlace queda en el que se publicó
    await p.evaluate(() => { location.hash = "#estudios"; }); await p.getByRole("button", { name: /^Abrir el ejemplo Encuesta al público/ }).click(); await p.locator(".emergente", { hasText: "Encuesta publicada en Kobo" }).waitFor(); kobo.espera = 0;
    await p.evaluate(() => { location.hash = "#publicacion"; }); assert.equal(await p.locator("input[type=url]").inputValue(), "https://example.com/encuesta-obra");
    await p.evaluate(() => { location.hash = "#estudios"; }); await p.getByRole("button", { name: /^Abrir (?!el ejemplo).*Estudio nuevo/ }).first().click(); await p.evaluate(() => { location.hash = "#publicacion"; });
    await p.waitForFunction(() => document.querySelector("input[type=url]")?.value === "https://ee.kobotoolbox.org/single/AbCd"); await c.foto("publicada");
    kobo.respuestas = ["si", "si", "no"].map((volveria, k) => ({ _id: k + 1, _uuid: `u${k}`, fecha: "2026-12-04", volveria })); await b("Traer respuestas").click(); await p.locator(".emergente", { hasText: "3 respuestas traídas" }).waitFor();
    kobo.respuestas.push({ _id: 9, _uuid: "u9", fecha: "2026-12-11", volveria: "si" }); await c.menu("Ir", "Tablero"); await b("Traer respuestas").click(); await p.locator(".emergente", { hasText: "1 respuesta nueva" }).waitFor(); assert.match(await p.locator("main").innerText(), /75\.0 % \(3\)/);
    kobo.respuestas = []; await b("Traer respuestas").click(); await p.locator(".emergente", { hasText: "4 respuestas retiradas en Kobo" }).waitFor(); assert.doesNotMatch(await p.locator("main").innerText(), /75\.0 %/);
  });
  await paso("la app no sale a internet", async () => { assert.equal(await c.p.evaluate(() => fetch("https://example.com").then(() => "sí", () => "no")), "no"); assert.deepEqual(pedidos.filter((u) => u !== "https://example.com/"), []); });
  await kobo.cerrar(); await c.responder([boton(1)]); await c.cerrar(); assert.equal(leer(trabajo).formato, 1); assert.deepEqual(fallas, []);
  console.log("Todo el recorrido pasó");
} catch (e) { console.error(`Falló: ${enPaso}\n${e.stack}`); process.exit(1); }
try { rmSync(casa, { recursive: true, force: true }); } catch { /* en Windows, un archivo puede seguir en uso */ }
process.exit(0);
