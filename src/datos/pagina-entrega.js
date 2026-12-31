// Página de entrega: esta misma app en un archivo .html, con el encargo de una persona dentro. Se abre con doble clic y no necesita internet.
const JS = "script";

/** El programa y los estilos de la página abierta, o null si no se pueden leer. */
export function programaAbierto(d = document) {
  const js = d.getElementById("programa")?.textContent, css = d.getElementById("estilos")?.textContent;
  return js && css ? { js, css } : null;
}
/** @param datos resultado de paraPagina() */
export function paginaDeEntrega(datos, { js, css }) {
  const titulo = `${datos.estudio.pedidos[0].nombre}, ${datos.estudio.nombre}`.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  return `<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<title>${titulo}</title>\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<style id="estilos">${css}</style>\n</head>\n<body>\n<div id="raiz"><p style="padding:24px">Abriendo la página de entrega</p></div>\n`
    + `<${JS} type="application/json" id="encargo">${JSON.stringify(datos).replace(/</g, "\\u003c")}</${JS}>\n<${JS} id="programa">${js}</${JS}>\n</body>\n</html>\n`;
}
/** El encargo que trae esta página, o null si es la app completa. */
export function encargoAbierto(d = globalThis.document) { try { return JSON.parse(d.getElementById("encargo").textContent); } catch { return null; } }
