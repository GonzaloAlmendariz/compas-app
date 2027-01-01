// Un grupo de botones va en una fila o, si no cabe, en una columna de botones del mismo ancho. Nunca en varias filas de ancho distinto.
// CSS no sabe si el contenido cabe, así que se mide aquí, para todos los grupos de la app y antes de que se pinte la pantalla.
const GRUPO = ".botones:not(.botones--parejos)", CON_CUERPO = ":scope > .boton:not(.boton--enlace, .boton--plano, .boton--icono), :scope > .con-motivo > .boton";

/** Las posiciones verticales de los botones dicen si el grupo se partió. */
export const partido = (cajas) => cajas.length > 1 && cajas.some((c) => Math.abs(c.top + c.height / 2 - cajas[0].top - cajas[0].height / 2) > cajas[0].height / 2);

/** Acciones iguales que no llegan a medir lo mismo: un rótulo pide más que su parte, y eso cambia con la letra de cada sistema. */
export const desiguales = (cajas) => cajas.some((c) => Math.abs(c.width - cajas[0].width) > 1);

export function ordenarGrupo(g) {
  const botones = [...g.querySelectorAll(CON_CUERPO)];
  delete g.dataset.columna;
  const cajas = botones.map((b) => b.getBoundingClientRect()).filter((c) => c.width);
  if (partido(cajas) || (g.matches(".botones--iguales") && desiguales(cajas))) g.dataset.columna = "si";
}

/** Vigila los grupos que aparecen, cambian o reciben otro ancho. */
export function ordenarGrupos(raiz = document.body) {
  if (typeof ResizeObserver === "undefined") return;
  const anchos = new Map(), tamano = new ResizeObserver((l) => { for (const { target: g, contentRect: r } of l) if (Math.abs((anchos.get(g) ?? -1) - r.width) > 0.5) { anchos.set(g, r.width); ordenarGrupo(g); } });
  const mirar = () => { for (const g of anchos.keys()) if (!g.isConnected) { tamano.unobserve(g); anchos.delete(g); } for (const g of raiz.querySelectorAll(GRUPO)) { if (!anchos.has(g)) { anchos.set(g, g.clientWidth); tamano.observe(g); } ordenarGrupo(g); } };
  new MutationObserver(mirar).observe(raiz, { childList: true, subtree: true, characterData: true });
  mirar();
}
