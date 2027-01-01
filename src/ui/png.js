/** Un SVG como PNG, con ese ancho en píxeles. Se dibuja en el equipo. */
export async function enPng(svg, ancho) {
  const i = new Image(); i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; await i.decode();
  const c = document.createElement("canvas"); c.width = ancho; c.height = Math.round((ancho * i.naturalHeight) / i.naturalWidth); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
  return new Uint8Array(await (await new Promise((si) => c.toBlob(si, "image/png"))).arrayBuffer());
}
