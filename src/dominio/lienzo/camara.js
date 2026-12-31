// Cámara de un lienzo: qué parte se ve y a qué tamaño. Funciones puras, en pixeles.
//
// camara = { x, y, z }: un punto del lienzo (px, py) se ve en (x + px * z, y + py * z).
export const MINIMO = 0.1, MAXIMO = 2;
const entre = (n, a, b) => Math.max(a, Math.min(b, n));

/** Acerca o aleja sin mover el punto de la ventana (vx, vy): lo que está bajo el cursor sigue ahí. */
export function acercar(c, factor, vx, vy) {
  const z = entre(c.z * factor, MINIMO, MAXIMO), k = z / c.z;
  return { z, x: vx - (vx - c.x) * k, y: vy - (vy - c.y) * k };
}
export const aLienzo = (c, vx, vy) => ({ x: (vx - c.x) / c.z, y: (vy - c.y) / c.z });
/** La parte del lienzo que se ve. */
export const aLaVista = (c, ventana) => ({ x: -c.x / c.z, y: -c.y / c.z, w: ventana.w / c.z, h: ventana.h / c.z });

/** Todo el contenido a la vista, centrado. No amplía más de su tamaño real. @param tapado lo que ocupa un panel a la derecha */
export function ajustar(ventana, caja, { margen = 32, tapado = 0, tope = 1 } = {}) {
  const w = Math.max(1, ventana.w - tapado), z = entre(Math.min((w - 2 * margen) / caja.w, (ventana.h - 2 * margen) / caja.h, tope), MINIMO, MAXIMO);
  return { z, x: (w - caja.w * z) / 2 - caja.x * z, y: (ventana.h - caja.h * z) / 2 - caja.y * z };
}
/** Primer encuadre: se lee sin acercar. Si no cabe entero, empieza por arriba a la izquierda, que es por donde empieza el formulario. */
export function inicial(ventana, caja, { margen = 32, tapado = 0, legible = 1 } = {}) {
  const c = ajustar(ventana, caja, { margen, tapado }); if (c.z >= legible) return { ...c, y: Math.min(c.y, margen * 2 - caja.y * c.z) };
  const z = entre((ventana.w - tapado - 2 * margen) / caja.w, legible, 1), w = ventana.w - tapado;
  return { z, x: caja.w * z <= w - 2 * margen ? (w - caja.w * z) / 2 - caja.x * z : margen - caja.x * z, y: margen - caja.y * z };
}
/** Mueve lo justo para que una caja quede a la vista. Si ya se ve, la cámara no cambia. tapado y pie: lo que cubren un panel a la derecha y los controles de abajo. */
export function mostrar(c, ventana, caja, { margen = 24, tapado = 0, pie = 0 } = {}) {
  const w = ventana.w - tapado, eje = (p, a, largo, v) => { const ini = p + a * c.z, fin = ini + largo * c.z; return ini >= margen && fin <= v - margen ? p : largo * c.z > v - 2 * margen || ini < margen ? margen - a * c.z : v - margen - (a + largo) * c.z; };
  const y = { ...c, x: eje(c.x, caja.x, caja.w, w), y: eje(c.y, caja.y, caja.h, ventana.h - pie) };
  return y.x === c.x && y.y === c.y ? c : y;
}
/** El contenido no se pierde: siempre queda a la vista una parte. */
export function sujetar(c, ventana, caja, minimo = 80) {
  const eje = (p, a, largo, v) => entre(p, minimo - (a + largo) * c.z, v - minimo - a * c.z);
  return { ...c, x: eje(c.x, caja.x, caja.w, ventana.w), y: eje(c.y, caja.y, caja.h, ventana.h) };
}

/** Lo que pide la rueda: { factor } acerca, { dx, dy } desplaza. Con Ctrl o Comando, o al pellizcar, acerca. La rueda de un ratón también acerca y dos dedos en un panel táctil desplazan. */
export function deRueda({ deltaX = 0, deltaY = 0, deltaMode = 0, ctrlKey, metaKey, shiftKey, wheelDeltaY }) {
  const paso = deltaMode === 1 ? 16 : deltaMode === 2 ? 400 : 1, dx = deltaX * paso, dy = deltaY * paso;
  const raton = !shiftKey && !dx && (deltaMode === 1 || (Boolean(wheelDeltaY) && wheelDeltaY % 120 === 0 && Math.abs(wheelDeltaY + 3 * deltaY) > 1)); // un panel táctil da siempre tres veces su avance
  if (ctrlKey || metaKey || raton) return { factor: entre(Math.exp(-dy * (raton || Math.abs(dy) > 50 ? 0.0015 : 0.01)), 0.87, 1.15) };
  return shiftKey && !dx ? { dx: -dy, dy: 0 } : { dx: -dx, dy: -dy };
}
