// Abre el programa ya empaquetado con un archivo de estudio, como un doble clic, y comprueba que lo abrió, lo guardó en el equipo y lo recuerda.
// Uso: node probar-instalado.mjs <ruta del programa>. Usa la carpeta de datos real, así que se corre en un equipo de pruebas.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, lstatSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const programa = process.argv[2], MAC = process.platform === "darwin";
const datos = join(MAC ? join(homedir(), "Library/Application Support") : process.env.APPDATA ?? join(homedir(), ".config"), "Compas");
assert.ok(!existsSync(datos), `Ya hay datos en ${datos}`);
const opciones = [{ id: "si", texto: "Sí" }, { id: "no", texto: "No" }];
const estudio = { semilla: "pruebainstalado", nombre: "Estudio con tilde: campaña ñandú", uno: "registro", varios: "registros", continuo: true, revisor: "", mediciones: [], variables: [{ id: "codigo", nombre: "Código", clase: "codigo", uso: "identificacion", auto: true, cifras: 0, pregunta: "" }, { id: "asiste", nombre: "Asiste", clase: "opciones", pregunta: "¿Asiste?", opciones }], indicadores: [], padron: [], fuentes: [], valores: {}, repetidos: {} };
const archivo = join(mkdtempSync(join(tmpdir(), "compas-")), "Mi estudio ñ.compas"); writeFileSync(archivo, JSON.stringify({ tipo: "compas-estudio", formato: 1, estudio }));
const leer = (n) => { try { return JSON.parse(readFileSync(join(datos, n), "utf8")); } catch { return null; } };
const hasta = async (que, f) => { for (let i = 0; i < 120; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 500)); } assert.fail(`No ocurrió: ${que}`); };

let proceso; if (MAC) execFileSync("open", ["-a", programa, archivo]); else proceso = spawn(programa, [...(process.platform === "linux" ? ["--no-sandbox"] : []), archivo], { stdio: "ignore" });
await hasta("abrir el archivo", () => leer("trabajo/compas.trabajo.json")?.estudio?.nombre === estudio.nombre);
await hasta("recordar el archivo", () => leer("programa.json")?.recientes.some((r) => r.normalize("NFC").endsWith("Mi estudio ñ.compas")));
if (MAC) { execFileSync("osascript", ["-e", 'quit app id "pe.compas.app"']); await hasta("cerrar el programa", () => { try { lstatSync(join(datos, "SingletonLock")); return false; } catch { return true; } }); } else proceso.kill();
console.log("El programa empaquetado abrió el archivo y lo guardó en el equipo");
