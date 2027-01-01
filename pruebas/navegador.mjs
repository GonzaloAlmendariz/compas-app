// Abre la app construida en jsdom, un navegador simulado sin pantalla: ejecuta la lógica y los clics, no dibuja.
import { readFileSync } from "node:fs";
import { JSDOM, VirtualConsole } from "jsdom";

/** equipo: el nombre de quien usa este equipo. html: el contenido de otra página, como la de entrega. Sin él se abre la app construida. */
export async function abrirApp({ hash = "#resultados", guardado = null, sinAlmacen = false, html = null, ejemplo = "agua", equipo = "" } = {}) {
  const errores = [], descargas = [];
  const consola = new VirtualConsole();
  consola.on("jsdomError", (e) => { if (!/Not implemented/.test(e.message)) errores.push(e.message + (e.detail?.stack ?? "")); });
  consola.on("error", (...a) => errores.push(a.join(" ")));
  const dom = new JSDOM(html ?? readFileSync(new URL("../publicado/app.html", import.meta.url), "utf8"), {
    url: `https://ejemplo.test/app.html${ejemplo ? `?ejemplo=${ejemplo}` : ""}${hash}`, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: consola,
    beforeParse(w) {
      Object.assign(w, { TextDecoder, TextEncoder, structuredClone, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
      Object.defineProperty(w, "crypto", { value: globalThis.crypto }); // jsdom no trae las funciones de cifrado
      w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
      w.HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); this.dispatchEvent(new w.Event("close")); };
      w.Element.prototype.scrollIntoView = () => {};
      w.URL.createObjectURL = (b) => { descargas.push(b); return "blob:x"; };
      w.URL.revokeObjectURL = () => {};
      const pulsar = w.HTMLElement.prototype.click;
      w.HTMLAnchorElement.prototype.click = function () { if (this.download) descargas.at(-1).nombre = this.download; else pulsar.call(this); };
      if (equipo) w.localStorage.setItem("compas.persona", equipo);
      if (sinAlmacen) Object.defineProperty(w, "localStorage", { get() { throw new Error("sin acceso"); } });
      else if (guardado) w.localStorage.setItem("compas.trabajo", guardado);
    },
  });
  const w = dom.window, d = w.document;
  const espera = (ms = 15) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 100 && !d.querySelector("h1"); i++) await espera(20);
  await espera(30);
  const visible = (e) => !e.closest("[hidden]");
  const app = {
    w, d, errores, descargas, espera,
    texto: (s = "body") => (d.querySelector(s)?.textContent ?? "").replace(/\s+/g, " ").trim(),
    /** Busca un control por su texto o su nombre accesible */
    boton(t, dentro = d) {
      const b = [...dentro.querySelectorAll("button, a[href], summary")].filter(visible).find((e) => [e.textContent, e.ariaLabel, e.getAttribute("aria-label")].some((x) => x && (t instanceof RegExp ? t.test(x.replace(/\s+/g, " ").trim()) : x.replace(/\s+/g, " ").trim() === t)));
      if (!b) throw new Error(`No hay un control "${t}"`);
      return b;
    },
    async pulsar(t, dentro) { for (let i = 0; i < 40 && !(t instanceof w.Element); i++) { try { app.boton(t, dentro); break; } catch { await espera(25); } } const b = t instanceof w.Element ? t : app.boton(t, dentro); if (b.disabled) throw new Error(`"${t}" está deshabilitado`); b.click(); await espera(); },
    campo(rotulo, dentro = d) {
      const l = [...dentro.querySelectorAll("label")].find((x) => (x.querySelector(".campo__rotulo") ?? x).textContent.trim().startsWith(rotulo));
      const c = l?.querySelector("input, select, textarea") ?? [...dentro.querySelectorAll("input, select, textarea")].find((x) => x.getAttribute("aria-label") === rotulo);
      if (!c) throw new Error(`No hay un campo "${rotulo}"`);
      return c;
    },
    async escribir(rotulo, valor, dentro) {
      const c = typeof rotulo === "string" ? app.campo(rotulo, dentro) : rotulo;
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(c), "value").set.call(c, valor);
      c.dispatchEvent(new w.Event(c.localName === "select" ? "change" : "input", { bubbles: true }));
      await espera();
    },
    async archivo(etiqueta, nombre, bytes) { await this.archivos(etiqueta, [[nombre, bytes]]); },
    async archivos(etiqueta, lista) {
      const c = [...d.querySelectorAll("input[type=file]")].find((x) => x.getAttribute("aria-label") === etiqueta);
      const antes = d.querySelector(".emergente")?.textContent, nuevo = () => d.querySelector(".previa, [role=alert]") || (d.querySelector(".emergente") && d.querySelector(".emergente").textContent !== antes);
      const l = lista.map(([nombre, bytes]) => ({ name: nombre, arrayBuffer: async () => Uint8Array.from(bytes).buffer, text: async () => new TextDecoder().decode(bytes) }));
      Object.defineProperty(c, "files", { value: l, configurable: true });
      c.dispatchEvent(new w.Event("change", { bubbles: true }));
      for (let i = 0; i < 50 && !nuevo(); i++) await espera(20);
      await espera();
    },
    trabajo: () => JSON.parse(w.localStorage.getItem("compas.trabajo")),
  };
  return app;
}
