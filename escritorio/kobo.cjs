// La única salida a internet del programa: la cuenta de Kobo de la institución, y solo cuando la persona lo pide.
//
// 1. Se habla solo con los dos servidores públicos de Kobo. Ninguna otra dirección se acepta, tampoco si la da una respuesta.
// 2. La clave se guarda cifrada con la del sistema y no vuelve a la pantalla ni entra en el estudio. Si el sistema no puede cifrar, dura hasta cerrar el programa.
const https = require("node:https"), http = require("node:http");
const SERVIDORES = { global: "https://kf.kobotoolbox.org", europa: "https://eu.kobotoolbox.org" };
const POR_PAGINA = 1000, ESPERA = 30000, INTENTOS = 40, MAXIMO = 300e6;

class Falla extends Error {}
const dormir = (ms) => new Promise((si) => setTimeout(si, ms));
const MOTIVOS = { 401: "Kobo no reconoce la clave. Cópiala de nuevo en la configuración de la cuenta", 403: "La cuenta no tiene permiso para hacer esto en Kobo", 404: "El proyecto no está en esta cuenta de Kobo. Puede que se haya borrado o que sea de otra cuenta", 413: "El formulario pesa más de lo que Kobo admite", 429: "Kobo recibió demasiadas solicitudes. Espera un minuto y vuelve a intentarlo" };

/** @param guardado { leer(): texto | "", escribir(texto), quitar() } @param servidores solo para las pruebas */
function abrirKobo(guardado, { servidores = SERVIDORES, pausa = 1500 } = {}) {
  let cuenta = null; try { cuenta = JSON.parse(guardado.leer() || "null"); } catch { /* ilegible: se vuelve a conectar */ }
  if (cuenta && !servidores[cuenta.servidor]) cuenta = null;
  const visible = () => (cuenta ? { servidor: cuenta.servidor, usuario: cuenta.usuario } : null);

  function pedir(metodo, ruta, { cuerpo, tipo, clave = cuenta?.clave, servidor = cuenta?.servidor } = {}) {
    const base = servidores[servidor]; if (!base) throw new Falla("Falta conectar la cuenta de Kobo");
    const url = new URL(ruta, base); if (url.origin !== new URL(base).origin) throw new Falla("Kobo respondió con una dirección de otro servidor");
    return new Promise((si, no) => {
      const q = (url.protocol === "http:" ? http : https).request(url, { method: metodo, timeout: ESPERA, headers: { accept: "application/json", authorization: `Token ${clave}`, ...(cuerpo && { "content-type": tipo, "content-length": cuerpo.length }) } }, (r) => {
        const l = []; let n = 0; r.on("data", (x) => { n += x.length; if (n > MAXIMO) q.destroy(new Falla("La respuesta de Kobo es demasiado grande")); else l.push(x); }); r.on("error", no);
        r.on("end", () => {
          const texto = Buffer.concat(l).toString("utf8"); let x = null; try { x = texto ? JSON.parse(texto) : {}; } catch { /* no es JSON */ }
          if (r.statusCode >= 200 && r.statusCode < 300 && x) return si(x);
          no(new Falla(MOTIVOS[r.statusCode] ?? (r.statusCode >= 500 ? "Kobo no está disponible ahora. Vuelve a intentarlo en unos minutos" : `Kobo no aceptó la solicitud (${r.statusCode})${typeof x?.detail === "string" ? `: ${x.detail.slice(0, 200)}` : ""}`)));
        });
      });
      q.on("timeout", () => q.destroy(new Falla("Kobo tardó demasiado en responder. Vuelve a intentarlo")));
      q.on("error", (x) => no(x instanceof Falla ? x : new Falla("No se pudo llegar a Kobo. Revisa la conexión a internet")));
      q.end(cuerpo);
    });
  }
  const json = (x) => ({ cuerpo: Buffer.from(JSON.stringify(x)), tipo: "application/json" });
  function formulario(campos, archivo) {
    const raya = `compas${Date.now()}${Math.random().toString(36).slice(2)}`, l = Object.entries(campos).map(([k, v]) => Buffer.from(`--${raya}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
    return { tipo: `multipart/form-data; boundary=${raya}`, cuerpo: Buffer.concat([...l, Buffer.from(`--${raya}\r\nContent-Disposition: form-data; name="file"; filename="${archivo.nombre}"\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`), Buffer.from(archivo.datos), Buffer.from(`\r\n--${raya}--\r\n`)]) };
  }
  const uidValido = (u) => { if (!/^[\w-]{5,60}$/.test(u ?? "")) throw new Falla("El proyecto de Kobo no tiene un código válido"); return u; };
  const proyecto = (uid) => `/api/v2/assets/${uidValido(uid)}/`;

  return {
    cuenta: visible,
    async conectar({ servidor, clave }) {
      const c = String(clave ?? "").trim(); if (!servidores[servidor]) throw new Falla("Falta elegir el servidor"); if (!/^[\w-]{20,100}$/.test(c)) throw new Falla("La clave no está completa. Son unas 40 letras y números");
      const yo = await pedir("GET", "/me/?format=json", { clave: c, servidor }); if (!yo.username) throw new Falla(MOTIVOS[401]);
      cuenta = { servidor, clave: c, usuario: String(yo.username).slice(0, 80) }; guardado.escribir(JSON.stringify(cuenta)); return visible();
    },
    desconectar() { cuenta = null; guardado.quitar(); return null; },
    /** Crea la encuesta, o cambia la que ya está si se da su uid, la publica y permite responder sin usuario. @returns { uid, enlace } */
    async publicar({ nombre, datos, uid = "" }) {
      let r = await pedir("POST", "/api/v2/imports/", formulario({ name: nombre, library: "false", ...(uid && { destination: new URL(proyecto(uid), servidores[cuenta?.servidor]).href }) }, { nombre: "formulario.xlsx", datos }));
      const importacion = `/api/v2/imports/${uidValido(r.uid)}/`; for (let k = 0; !["complete", "error"].includes(r.status); k++) { if (k >= INTENTOS) throw new Falla("Kobo no terminó de leer el formulario. Vuelve a intentarlo"); await dormir(pausa); r = await pedir("GET", importacion); }
      if (r.status === "error") throw new Falla(`Kobo no aceptó el formulario${r.messages?.error ? `: ${String(r.messages.error).slice(0, 300)}` : ""}`);
      const suyo = uidValido(uid || r.messages?.created?.[0]?.uid || r.messages?.updated?.[0]?.uid), ruta = proyecto(suyo);
      try {
      const a = await pedir("GET", ruta);
      if (a.has_deployment ?? a.deployment__identifier) await pedir("PATCH", `${ruta}deployment/`, json({ active: true, version_id: a.version_id })); else await pedir("POST", `${ruta}deployment/`, json({ active: true }));
      const base = servidores[cuenta.servidor]; await pedir("POST", `${ruta}permission-assignments/`, json({ user: `${base}/api/v2/users/AnonymousUser/`, permission: `${base}/api/v2/permissions/add_submissions/` }));
      const { deployment__links: e = {} } = await pedir("GET", ruta), enlace = e.single_url || e.url || e.offline_url; if (!/^https?:\/\//.test(enlace ?? "")) throw new Falla("La encuesta se publicó, pero Kobo no dio su enlace. Cópialo en \"Collect data\"");
      return { uid: suyo, enlace };
      } catch (f) { f.uid = suyo; throw f; } // el proyecto ya existe: al reintentar se usa ese y no se crea otro
    },
    /** Todas las respuestas, de la más antigua a la más reciente. */
    async respuestas(uid) {
      const l = []; for (let total = Infinity; l.length < total;) { const r = await pedir("GET", `${proyecto(uid)}data/?format=json&limit=${POR_PAGINA}&start=${l.length}&sort=${encodeURIComponent('{"_id":1}')}`); if (!Array.isArray(r.results)) throw new Falla("Kobo respondió algo que no son respuestas"); l.push(...r.results); total = r.results.length ? r.count ?? 0 : 0; }
      return [...new Map(l.map((x) => [x._id, x])).values()].sort((a, b) => a._id - b._id);
    },
  };
}
module.exports = { abrirKobo, SERVIDORES };
