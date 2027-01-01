// Compás como programa: ventana, menú y archivos. La app es la misma de publicado/app.html.
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, safeStorage, session, shell, screen } = require("electron");
const fs = require("node:fs"), path = require("node:path");
const { abrirAlmacen, escribirEntero } = require("./almacen.cjs"), { abrirKobo } = require("./kobo.cjs");

const MAC = process.platform === "darwin", ORIGEN = "compas://app/", ESTUDIO = /\.(compas|json)$/i;
if (process.env.COMPAS_DATOS && !app.isPackaged) app.setPath("userData", process.env.COMPAS_DATOS); // para las pruebas
else app.setPath("userData", path.join(app.getPath("appData"), "Compas"));
app.setName("Compás");
protocol.registerSchemesAsPrivileged([{ scheme: "compas", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

// La pantalla no sale a internet. Lo único que sale es lo de kobo.cjs, a pedido. Tampoco sale lo que Chromium busca por su cuenta, como diccionarios: ningún nombre de internet se resuelve
for (const [k, v] of [["disable-component-update"], ["disable-background-networking"], ["no-proxy-server"], ["host-resolver-rules", "MAP * ~NOTFOUND"]]) app.commandLine.appendSwitch(k, v);

let ventana = null, almacen = null, preparada = false, cerrar = false, porAbrir = null, enCurso = null;
let actual = { semilla: "", nombre: "", cambios: false, destinos: [] };
const AJUSTES = () => path.join(app.getPath("userData"), "programa.json");
let ajustes = { enlaces: {}, recientes: [], ventana: null, carpeta: "" };
const anotar = (x) => { ajustes = { ...ajustes, ...x }; try { escribirEntero(AJUSTES(), JSON.stringify(ajustes), false); } catch { /* solo se pierden los recientes y el tamaño de la ventana */ } };
const fechaDe = (ruta) => { try { return fs.statSync(ruta).mtimeMs; } catch { return 0; } };
const enlaceDe = (semilla) => { const x = ajustes.enlaces[semilla]; return x ? { ...x, nombre: path.basename(x.ruta), existe: fs.existsSync(x.ruta) } : null; };
const entregados = new Set(); // solo se abre o se muestra un archivo que este programa acaba de guardar

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", (_, args) => { const r = deArgumentos(args); if (ventana) { if (ventana.isMinimized()) ventana.restore(); ventana.focus(); } if (r) abrir(r); });
  app.on("open-file", (x, ruta) => { x.preventDefault(); abrir(ruta); }); // doble clic en Mac
  app.whenReady().then(iniciar);
  app.on("window-all-closed", () => app.quit());
  app.on("will-quit", () => almacen?.asegurar());
}
const deArgumentos = (l) => l.slice(1).find((x) => !x.startsWith("-") && ESTUDIO.test(x) && fs.existsSync(x));

function iniciar() {
  try { ajustes = { ...ajustes, ...JSON.parse(fs.readFileSync(AJUSTES(), "utf8")) }; } catch { /* primera vez */ }
  almacen = abrirAlmacen(app.getPath("userData")); setInterval(() => almacen.asegurar(), 2000).unref();
  const html = fs.readFileSync(path.join(__dirname, "app", "app.html"));
  protocol.handle("compas", (p) => (new URL(p.url).pathname === "/" ? new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }) : new Response("", { status: 404 })));
  // Solo se atiende la propia app
  session.defaultSession.webRequest.onBeforeRequest((d, f) => f({ cancel: !/^(compas|blob|data|devtools|chrome-extension):/.test(d.url) }));
  if (!MAC) session.defaultSession.setSpellCheckerEnabled(false); // en Windows, el corrector necesita descargar diccionarios
  session.defaultSession.setPermissionRequestHandler((_, permiso, f) => f(["clipboard-sanitized-write", "fullscreen"].includes(permiso)));
  if (MAC) app.setAboutPanelOptions({ applicationName: "Compás", applicationVersion: app.getVersion(), copyright: "" });
  porAbrir ??= deArgumentos(process.argv);
  crearVentana(); armarMenu();
}

function crearVentana() {
  const v = ajustes.ventana, cabe = v && screen.getAllDisplays().some(({ workArea: a }) => v.x < a.x + a.width - 80 && v.x + v.width > a.x + 80 && v.y >= a.y - 10 && v.y < a.y + a.height - 80);
  ventana = new BrowserWindow({ width: 1360, height: 860, ...(cabe ? { x: v.x, y: v.y, width: v.width, height: v.height } : {}), minWidth: 900, minHeight: 600, show: false, title: "Compás", backgroundColor: "#ffffff",
    ...(MAC ? { titleBarStyle: "hidden", trafficLightPosition: { x: 16, y: 15 } } : {}), // en Mac, la barra de la app es la de la ventana y el estudio se nombra una sola vez
    webPreferences: { preload: path.join(__dirname, "precarga.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: MAC } });
  if (v?.maximizada) ventana.maximize();
  ventana.once("ready-to-show", () => ventana.show());
  ventana.on("page-title-updated", (x) => x.preventDefault());
  ventana.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  ventana.webContents.on("will-navigate", (x, url) => { if (!url.startsWith(ORIGEN)) { x.preventDefault(); if (/^https:/.test(url)) shell.openExternal(url); } });
  ventana.webContents.on("render-process-gone", (_, d) => { if (d.reason === "clean-exit") return; preparada = false; ventana.webContents.reload(); });
  ventana.webContents.on("context-menu", (_, p) => { // el menú de edición que cualquier programa da en un campo de texto
    if (p.isEditable || p.selectionText.trim()) Menu.buildFromTemplate([...p.dictionarySuggestions.map((s) => ({ label: s, click: () => ventana.webContents.replaceMisspelling(s) })), ...(p.dictionarySuggestions.length ? [{ type: "separator" }] : []), ...(p.isEditable ? [{ role: "cut", label: "Cortar", enabled: p.editFlags.canCut }] : []), { role: "copy", label: "Copiar", enabled: p.editFlags.canCopy }, ...(p.isEditable ? [{ role: "paste", label: "Pegar", enabled: p.editFlags.canPaste }] : [])]).popup();
  });
  const completa = () => ventana.webContents.send("completa", ventana.isFullScreen());
  if (MAC) { ventana.on("enter-full-screen", completa); ventana.on("leave-full-screen", completa); ventana.webContents.on("did-finish-load", completa); }
  ventana.on("close", alCerrar);
  ventana.on("session-end", () => { cerrar = true; });
  ventana.loadURL(ORIGEN);
}

/** El trabajo ya está guardado en el equipo. Solo se pregunta si el archivo elegido por la persona quedó atrás. */
async function alCerrar(x) {
  const b = ventana.getNormalBounds(); anotar({ ventana: { ...b, maximizada: ventana.isMaximized() } });
  const enlace = enlaceDe(actual.semilla);
  if (cerrar || !actual.cambios || !enlace) return;
  x.preventDefault(); if (enCurso === "cerrar") return; enCurso = "cerrar";
  const { response } = await dialog.showMessageBox(ventana, { type: "question", message: `¿Guardar los cambios en "${enlace.nombre}"?`, detail: "Si no los guardas ahora, siguen en Compás y los verás al volver a abrirlo. El archivo quedará como estaba.", buttons: ["Guardar", "No guardar", "Cancelar"], defaultId: 0, cancelId: 2, noLink: true });
  enCurso = null;
  if (response === 2) return;
  if (response === 0 && !(await ordenarYEsperar("guardar"))) return;
  cerrar = true; ventana.close();
}

const ordenar = (que, x = {}) => ventana?.webContents.send("orden", { que, ...x });
let numero = 0; const esperando = new Map();
const ordenarYEsperar = (que) => new Promise((si) => { const id = ++numero; esperando.set(id, si); ordenar(que, { id, elEstudio: true }); });
ipcMain.on("terminado", (_, id, bien) => { esperando.get(id)?.(bien); esperando.delete(id); });

function abrir(ruta) {
  if (!preparada) { porAbrir = ruta; return; }
  try { ordenar("abrir", { archivo: { ruta, nombre: path.basename(ruta), texto: fs.readFileSync(ruta, "utf8"), fecha: fechaDe(ruta) } }); }
  catch (e) { anotar({ recientes: ajustes.recientes.filter((r) => r !== ruta) }); armarMenu(); dialog.showMessageBox(ventana, { type: "error", message: `No se pudo abrir "${path.basename(ruta)}"`, detail: e.code === "ENOENT" ? "El archivo ya no está en esa carpeta." : e.message }); }
}
async function elegir(carpeta) {
  const { canceled, filePaths } = await dialog.showOpenDialog(ventana, { title: "Abrir un estudio", defaultPath: carpeta ?? (ajustes.carpeta || app.getPath("documents")), properties: ["openFile"], filters: [{ name: "Estudios de Compás", extensions: ["compas", "json"] }] });
  if (canceled) return; if (!carpeta) anotar({ carpeta: path.dirname(filePaths[0]) }); abrir(filePaths[0]);
}
const reciente = (ruta) => { anotar({ recientes: [ruta, ...ajustes.recientes.filter((r) => r !== ruta)].slice(0, 8) }); app.addRecentDocument(ruta); armarMenu(); };
const enlazar = (semilla, ruta, protegido) => { anotar({ enlaces: { ...ajustes.enlaces, [semilla]: { ruta, fecha: fechaDe(ruta), protegido: Boolean(protegido), cambios: false } } }); reciente(ruta); titular(); return enlaceDe(semilla); };

ipcMain.on("almacen", (x, que, k, v) => { x.returnValue = { leer: () => almacen.leer(k), claves: () => almacen.claves(), escribir: () => almacen.escribir(k, v), quitar: () => { try { almacen.quitar(k); } catch { /* sigue en su lugar */ } return ""; } }[que](); });
ipcMain.on("enlace", (x, semilla) => { x.returnValue = enlaceDe(semilla); });
ipcMain.on("fecha", (x, ruta) => { x.returnValue = fechaDe(ruta); });
ipcMain.on("listo", () => { preparada = true; if (porAbrir) { const r = porAbrir; porAbrir = null; abrir(r); } });
ipcMain.on("estado", (_, x) => {
  const antes = JSON.stringify(actual.destinos); actual = x;
  const e = ajustes.enlaces[x.semilla]; if (e && e.cambios !== x.cambios) anotar({ enlaces: { ...ajustes.enlaces, [x.semilla]: { ...e, cambios: x.cambios } } });
  titular(); if (JSON.stringify(x.destinos) !== antes) armarMenu();
});
ipcMain.handle("enlazar", (_, semilla, { ruta, protegido }) => enlazar(semilla, ruta, protegido));

const NO_VA = /[\\/:*?"<>|\u0000-\u001f]/g, limpio = (n) => n.replace(NO_VA, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 120) || "Estudio";
/** @returns { estado: "listo", enlace } | { estado: "cancelado" } | { estado: "error", texto } */
ipcMain.handle("guardar-estudio", async (_, { semilla, nombre, texto, como, protegido }) => {
  const e = enlaceDe(semilla); let ruta = !como && e && fs.existsSync(path.dirname(e.ruta)) ? e.ruta : "";
  if (ruta && e.existe && Math.abs(fechaDe(ruta) - e.fecha) > 1) {
    const { response } = await dialog.showMessageBox(ventana, { type: "warning", message: `"${e.nombre}" cambió desde que lo abriste`, detail: "Otra persona o otro programa lo guardó. Si lo reemplazas, esos cambios se pierden. Para juntar las dos versiones, guarda la tuya con otro nombre y usa \"Unir otra copia\".", buttons: ["Guardar con otro nombre", "Reemplazar", "Cancelar"], defaultId: 0, cancelId: 2, noLink: true });
    if (response === 2) return { estado: "cancelado" }; if (response === 0) ruta = "";
  }
  if (!ruta) {
    const r = await dialog.showSaveDialog(ventana, { title: "Guardar el estudio", defaultPath: e ? e.ruta : path.join(ajustes.carpeta || app.getPath("documents"), `${limpio(nombre)}.compas`), filters: [{ name: "Estudio de Compás", extensions: ["compas"] }] });
    if (r.canceled) return { estado: "cancelado" }; ruta = ESTUDIO.test(r.filePath) ? r.filePath : `${r.filePath}.compas`; anotar({ carpeta: path.dirname(ruta) });
  }
  try { escribirEntero(ruta, texto); return { estado: "listo", enlace: enlazar(semilla, ruta, protegido) }; } catch (x) { return { estado: "error", texto: `No se pudo guardar "${path.basename(ruta)}": ${x.message}` }; }
});
ipcMain.handle("descargar", async (_, nombre, datos) => {
  const ext = path.extname(nombre).slice(1), r = await dialog.showSaveDialog(ventana, { title: "Guardar", defaultPath: path.join(ajustes.entregas || app.getPath("downloads"), nombre), filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : [] });
  if (r.canceled) return { estado: "cancelado" };
  try { escribirEntero(r.filePath, typeof datos === "string" ? datos : Buffer.from(datos)); } catch (x) { await dialog.showMessageBox(ventana, { type: "error", message: `No se pudo guardar "${path.basename(r.filePath)}"`, detail: x.message }); return { estado: "cancelado" }; }
  anotar({ entregas: path.dirname(r.filePath) }); entregados.add(r.filePath); return { estado: "listo", ruta: r.filePath, nombre: path.basename(r.filePath) };
});
// La clave de Kobo va en su propio archivo, cifrada por el sistema
const CLAVE = () => path.join(app.getPath("userData"), "kobo.clave"); let kobo = null;
const claveDeKobo = { leer: () => { try { return safeStorage.decryptString(fs.readFileSync(CLAVE())); } catch { return ""; } }, escribir: (t) => { try { if (safeStorage.isEncryptionAvailable() && (process.platform !== "linux" || safeStorage.getSelectedStorageBackend() !== "basic_text")) fs.writeFileSync(CLAVE(), safeStorage.encryptString(t), { mode: 0o600 }); } catch { /* dura hasta cerrar */ } }, quitar: () => fs.rmSync(CLAVE(), { force: true }) };
ipcMain.handle("kobo", async (_, que, x) => {
  if (!["cuenta", "conectar", "desconectar", "publicar", "respuestas"].includes(que)) return { error: "Solicitud desconocida" };
  const prueba = !app.isPackaged && process.env.COMPAS_KOBO; // en las pruebas, otra dirección y la clave solo en memoria
  kobo ??= prueba ? abrirKobo({ leer: () => "", escribir() {}, quitar() {} }, { servidores: { global: prueba }, pausa: 50 }) : abrirKobo(claveDeKobo);
  try { return { dato: await kobo[que](x) }; } catch (f) { return { error: f.message, uid: f.uid }; }
});
ipcMain.handle("mostrar", (_, ruta, como) => { if (!entregados.has(ruta)) return; if (como === "carpeta") shell.showItemInFolder(ruta); else return shell.openPath(ruta); });

async function guardarPdf() {
  const r = await dialog.showSaveDialog(ventana, { title: "Guardar la pantalla como PDF", defaultPath: path.join(ajustes.entregas || app.getPath("downloads"), `${limpio(actual.nombre)}.pdf`), filters: [{ name: "PDF", extensions: ["pdf"] }] });
  if (r.canceled) return;
  try { escribirEntero(r.filePath, await ventana.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, pageSize: "A4" })); anotar({ entregas: path.dirname(r.filePath) }); shell.showItemInFolder(r.filePath); }
  catch (x) { dialog.showMessageBox(ventana, { type: "error", message: "No se pudo guardar el PDF", detail: x.message }); }
}

function titular() {
  if (!ventana || ventana.isDestroyed()) return; const e = enlaceDe(actual.semilla), nombre = actual.nombre || "Compás";
  if (MAC) { ventana.setTitle(nombre); ventana.setRepresentedFilename(e?.existe ? e.ruta : ""); ventana.setDocumentEdited(Boolean(e && actual.cambios)); } else ventana.setTitle(`${e && actual.cambios ? "*" : ""}${nombre} - Compás`);
}

function armarMenu() {
  const s = { type: "separator" }, item = (label, accelerator, click, x) => ({ label, accelerator, click, ...x }), recientes = ajustes.recientes.filter((r) => fs.existsSync(r));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(MAC ? [{ label: "Compás", submenu: [{ role: "about", label: "Acerca de Compás" }, s, { role: "hide", label: "Ocultar Compás" }, { role: "hideOthers", label: "Ocultar otros" }, { role: "unhide", label: "Mostrar todo" }, s, { role: "quit", label: "Salir de Compás" }] }] : []),
    { label: "Archivo", submenu: [
      item("Nuevo estudio", "CmdOrCtrl+N", () => ordenar("nuevo")), item("Abrir...", "CmdOrCtrl+O", () => elegir()),
      { label: "Abrir reciente", enabled: recientes.length > 0, submenu: [...recientes.map((r) => ({ label: path.basename(r), sublabel: MAC ? undefined : path.dirname(r), click: () => abrir(r) })), s, item("Borrar la lista", undefined, () => { app.clearRecentDocuments(); anotar({ recientes: [] }); armarMenu(); })] }, s,
      item("Guardar", "CmdOrCtrl+S", () => ordenar("guardar")), item("Guardar como...", "CmdOrCtrl+Shift+S", () => ordenar("guardar-como")), item("Guardar con contraseña...", undefined, () => ordenar("guardar-con-clave")), s,
      item("Guardar la pantalla como PDF...", undefined, guardarPdf), item("Imprimir...", "CmdOrCtrl+P", () => ventana.webContents.print({ printBackground: true }, () => {})), s,
      item("Abrir un respaldo...", undefined, () => { fs.mkdirSync(almacen.respaldos, { recursive: true }); elegir(almacen.respaldos); }), ...(MAC ? [s, { role: "close", label: "Cerrar" }] : [s, { role: "quit", label: "Salir" }]) ] },
    { label: "Edición", submenu: [item("Deshacer", "CmdOrCtrl+Z", () => ordenar("deshacer")), { role: "redo", label: "Rehacer" }, s, { role: "cut", label: "Cortar" }, { role: "copy", label: "Copiar" }, { role: "paste", label: "Pegar" }, { role: "selectAll", label: "Seleccionar todo" }, s, item("Buscar...", "CmdOrCtrl+K", () => ordenar("buscar"))] },
    { label: "Ir", submenu: actual.destinos.length ? actual.destinos.map((d) => (d ? item(d.nombre, d.tecla ? `CmdOrCtrl+${d.tecla}` : undefined, () => ordenar("ir", { a: d.a })) : s)) : [{ label: "Inicio", enabled: false }] },
    { label: "Ver", submenu: [{ role: "zoomIn", label: "Acercar", accelerator: "CmdOrCtrl+Plus" }, { role: "zoomOut", label: "Alejar" }, { role: "resetZoom", label: "Tamaño original" }, s, { role: "togglefullscreen", label: "Pantalla completa" }] },
    { label: "Ventana", role: "windowMenu", submenu: [{ role: "minimize", label: "Minimizar" }, { role: "zoom", label: MAC ? "Zoom" : "Maximizar" }] },
    { label: "Ayuda", role: "help", submenu: [item("Atajos de teclado", MAC ? undefined : "F1", () => ordenar("atajos")), ...(MAC ? [] : [s, item("Acerca de Compás", undefined, () => dialog.showMessageBox(ventana, { message: "Compás", detail: `Versión ${app.getVersion()}`, icon: undefined }))])] },
  ]));
}
