// Un Kobo de mentira para las pruebas: responde lo que dice la documentación de su API. Nada de aquí llega a internet.
import { createServer } from "node:http";
export const CLAVE = "a".repeat(40);
export async function koboFalso({ tarda = 1, rechaza = "" } = {}) {
  const k = { pedidos: [], proyectos: new Map(), importaciones: new Map(), respuestas: [], falla: "", espera: 0 };
  const s = createServer(async (q, r) => {
    const l = []; for await (const x of q) l.push(x); const cuerpo = Buffer.concat(l), u = new URL(q.url, "http://k"), dar = (c, x) => { r.writeHead(c, { "content-type": "application/json" }); r.end(JSON.stringify(x)); };
    k.pedidos.push(`${q.method} ${u.pathname}`); if (q.headers.authorization !== `Token ${CLAVE}`) return dar(u.pathname === "/me/" ? 401 : 403, { detail: "Invalid token." });
    if (k.espera && u.pathname.endsWith("/deployment/")) await new Promise((si) => setTimeout(si, k.espera));
    if (k.falla && u.pathname.includes(k.falla)) return dar(500, {});
    if (u.pathname === "/me/") return dar(200, { username: "teatro_inventado" });
    if (q.method === "POST" && u.pathname === "/api/v2/imports/") { const t = cuerpo.toString("latin1"), id = `i${String(k.importaciones.size).padStart(6, "0")}`, destino = /name="destination"\r\n\r\n\S*assets\/(\w+)\//.exec(t)?.[1]; k.importaciones.set(id, { faltan: tarda, destino, archivo: cuerpo.includes("PK") }); return dar(201, { uid: id, status: "processing" }); }
    let m = /^\/api\/v2\/imports\/(\w+)\/$/.exec(u.pathname); if (m) { const i = k.importaciones.get(m[1]); if (i.faltan-- > 0) return dar(200, { uid: m[1], status: "processing" }); if (rechaza) return dar(200, { status: "error", messages: { error: rechaza } }); const uid = i.destino ?? `a${String(k.proyectos.size).padStart(6, "0")}`; k.proyectos.set(uid, { ...k.proyectos.get(uid), version_id: `v${k.pedidos.length}` }); return dar(200, { status: "complete", messages: i.destino ? { updated: [{ uid }] } : { created: [{ uid }] } }); }
    m = /^\/api\/v2\/assets\/(\w+)\/(.*)$/.exec(u.pathname); const p = m && k.proyectos.get(m[1]); if (!p) return dar(404, { detail: "Not found." });
    if (m[2] === "") return dar(200, { uid: m[1], version_id: p.version_id, has_deployment: Boolean(p.publicado), deployment__links: p.publicado ? { url: "https://ee.kobotoolbox.org/x/AbCd", single_url: "https://ee.kobotoolbox.org/single/AbCd" } : {} });
    if (m[2] === "deployment/") { const x = JSON.parse(cuerpo); if (q.method === "POST" ? p.publicado : !p.publicado) return dar(405, {}); p.publicado = q.method === "POST" ? p.version_id : x.version_id; return dar(200, {}); }
    if (m[2] === "permission-assignments/") { p.permiso = JSON.parse(cuerpo); return dar(201, {}); }
    if (m[2] === "data/") { const de = Number(u.searchParams.get("start")), n = Math.min(Number(u.searchParams.get("limit")), 1000); return dar(200, { count: k.respuestas.length, next: null, results: k.respuestas.slice(de, de + n) }); }
    dar(404, {});
  });
  await new Promise((si) => s.listen(0, "127.0.0.1", si)); return Object.assign(k, { url: `http://127.0.0.1:${s.address().port}`, cerrar: () => new Promise((si) => { s.closeAllConnections?.(); s.close(si); }) });
}
