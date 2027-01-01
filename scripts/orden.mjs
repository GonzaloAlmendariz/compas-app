// Orden de botones y contenedores. Se mide lo dibujado, en píxeles: las reglas están en LEEME.md, "Orden de botones y contenedores".
// La función corre dentro de la página, así que no usa nada de fuera.
export function medirOrden() {
  const fallas = [], raiz = document.querySelector("dialog[open], [aria-modal=true]") ?? document.body, TOLERA = 1.5;
  const decir = (e) => `"${String(e.textContent.trim() || e.ariaLabel || e.className).replace(/\s+/g, " ").slice(0, 32)}"`;
  const falla = (regla, es, extra = "") => fallas.push(`${regla}: ${es.slice(0, 4).map(decir).join(", ")} ${extra}`.trim());
  const visible = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 2 && !/inset\((50|100)%/.test(getComputedStyle(e).clipPath);
  const caja = (e) => { const r = e.getBoundingClientRect(); return { e, x: r.left, d: r.right, y: r.top, b: r.bottom, w: r.width, h: r.height }; };
  const marcado = (e) => { const s = getComputedStyle(e); return parseFloat(s.borderTopWidth) > 0 && !/transparent|, 0\)/.test(s.borderTopColor) || !/transparent|, 0\)/.test(s.backgroundColor); };
  // Lo que la persona ve como botón: con borde o fondo. Una palabra dentro de una frase, el menú, un lienzo o una hoja impresa no forman grupos
  const AJENO = ".frase, .superficie__mundo, .superficie__pie, .nota-l, .impreso, .lamina, .hoja-word, .lateral, .camino, .segmentado, table.calendario, .telefono";
  const esBoton = (e) => e.matches("button, .boton") && !e.matches(".boton--icono, .boton--enlace, .boton--plano, .ranura:not(.boton)") && !e.closest(AJENO) && visible(e) && marcado(e);
  const igual = (a, b) => Math.abs(a - b) <= TOLERA;
  const enFilas = (cajas) => { const filas = []; for (const c of [...cajas].sort((a, b) => a.y - b.y || a.x - b.x)) { const f = filas.find((g) => c.y < g[0].b - 4 && c.b > g[0].y + 4); f ? f.push(c) : filas.push([c]); } return filas.map((f) => f.sort((a, b) => a.x - b.x)); };
  const padres = new Map(); // un botón con su motivo va en una caja propia: cuenta para el grupo de esa caja
  for (const b of raiz.querySelectorAll("button, .boton")) if (esBoton(b)) { const p = b.parentElement.matches(".con-motivo, .pareja") ? b.parentElement.parentElement : b.parentElement; padres.set(p, [...(padres.get(p) ?? []), caja(b)]); }
  for (const g of padres.values()) {
    if (g.length < 2) continue;
    const filas = enFilas(g), es = g.map((c) => c.e);
    for (const f of filas) if (f.some((c) => !igual(c.h, f[0].h) || !igual(c.y, f[0].y))) falla("Botones de una fila con distinta altura", f.map((c) => c.e));
    if (filas.length > 1 && filas.slice(1).some((f) => f.some((c, k) => !filas[0][k] || !igual(c.x, filas[0][k].x) || !igual(c.w, filas[0][k].w)))) falla("Botones en mosaico", es, `en ${filas.length} filas`);
  }
  // Dos botones seguidos, uno debajo del otro, son una columna aunque cada uno esté en su propio contenedor
  for (const g of raiz.querySelectorAll(".botones--iguales")) { const cs = [...g.querySelectorAll(".boton")].filter(esBoton).map(caja); if (cs.some((c) => !igual(c.w, cs[0].w))) falla("Acciones iguales de distinto ancho", cs.map((c) => c.e), cs.map((c) => Math.round(c.w)).join("/")); }
  const PANEL = ".bloque, .tarjeta, .editor, .preg, aside, dialog";
  const aLaVista = (e) => { const c = caja(e), x = document.elementFromPoint(c.x + c.w / 2, c.y + c.h / 2); return !x || e.contains(x); }; // no cuenta lo que queda detrás de un pie fijo
  const sueltos = [...raiz.querySelectorAll(".boton")].filter((e) => esBoton(e) && aLaVista(e)).map(caja);
  for (const c of sueltos) for (const o of sueltos) if (o.y >= c.b - 1 && o.y - c.b <= 24 && igual(o.x, c.x) && !igual(o.w, c.w) && o.e.parentElement !== c.e.parentElement && c.e.closest(PANEL) && o.e.closest(PANEL) === c.e.closest(PANEL)) falla("Botones apilados de distinto ancho", [c.e, o.e], `${Math.round(c.w)}/${Math.round(o.w)}`);
  // El texto de un botón va centrado en toda la app
  for (const b of raiz.querySelectorAll(".boton:not(.boton--enlace, .boton--plano)")) if (visible(b) && !b.closest(AJENO) && getComputedStyle(b).justifyContent !== "center") falla("Texto de botón sin centrar", [b]);
  // El mapa de indicadores cabe a lo ancho antes de que la persona lo acerque
  for (const m of raiz.querySelectorAll(".superficie .mapa")) if (caja(m).d > caja(m.closest(".superficie")).d + 1) falla("Mapa cortado a lo ancho", [m]);
  // Una oración que se edita por partes: todas las partes empiezan y terminan en el mismo borde
  for (const f of raiz.querySelectorAll(".frase")) { const ps = [...f.querySelectorAll(".ranura:not(.ranura--union)")].filter(visible).map(caja); if (ps.some((c) => !igual(c.x, ps[0].x) || !igual(c.w, ps[0].w))) falla("Oración en mosaico", ps.map((c) => c.e)); }
  // En una pregunta abierta, el texto, la respuesta y el pie comparten sus bordes
  for (const q of raiz.querySelectorAll(".preg--abierta")) { const ps = [...q.querySelectorAll(":scope > .preg__caja .preg__escribir, :scope > .preg__caja .preg__ayuda, :scope > .preg__pie")].filter((e) => visible(e) && !e.closest(".cuadro__texto")).map(caja); if (ps.some((c) => !igual(c.x, ps[0].x) || !igual(c.d, ps[0].d))) falla("Pregunta con bordes distintos", ps.map((c) => c.e)); }
  // En una lista o una tabla, la acción de cada fila forma una columna
  for (const l of raiz.querySelectorAll("ul, ol, tbody, .lista")) {
    if (l.closest(AJENO) || !visible(l)) continue;
    const porLugar = new Map();
    for (const f of l.children) { const bs = [...f.querySelectorAll("button, .boton")].filter((b) => esBoton(b) && b.closest("ul, ol, tbody, .lista") === l).map(caja); if (bs.length === 1) { const c = bs[0], r = caja(f); if (c.x > r.x + r.w / 2) porLugar.set("fin", [...(porLugar.get("fin") ?? []), c]); } }
    for (const cs of porLugar.values()) if (cs.some((c) => !igual(c.x, cs[0].x) || !igual(c.w, cs[0].w))) falla("Acciones que no forman columna", cs.map((c) => c.e), cs.map((c) => Math.round(c.w)).join("/"));
  }
  // Contenedores hermanos: misma altura en una fila y el mismo margen por dentro
  const CAJAS = ".bloque, .tarjeta, .opcion, .conteo__dato, .pieza-t";
  const hermanos = new Map();
  for (const c of raiz.querySelectorAll(CAJAS)) if (!c.closest(AJENO) && visible(c)) hermanos.set(c.parentElement, [...(hermanos.get(c.parentElement) ?? []), caja(c)]);
  for (const g of hermanos.values()) for (const f of enFilas(g)) if (f.length > 1 && f.some((c) => !igual(c.y, f[0].y) || !igual(c.b, f[0].b))) falla("Contenedores de una fila con distinta altura", f.map((c) => c.e), f.map((c) => Math.round(c.h)).join("/"));
  for (const c of raiz.querySelectorAll(".bloque")) {
    if (c.closest(AJENO) || !visible(c)) continue;
    const s = getComputedStyle(c), r = caja(c), izq = r.x + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), der = r.d - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight);
    if (!igual(parseFloat(s.paddingLeft), parseFloat(s.paddingRight))) falla("Márgenes laterales distintos", [c], `${s.paddingLeft} y ${s.paddingRight}`);
    for (const h of c.children) { if (!visible(h) || ["absolute", "fixed"].includes(getComputedStyle(h).position)) continue; const k = caja(h); if (k.x < izq - TOLERA || k.d > der + TOLERA) falla("Contenido fuera del margen", [h], `${Math.round(k.x - izq)} y ${Math.round(der - k.d)}`); else if (!igual(k.x, izq) && !igual(k.x - izq, der - k.d) /* centrado */ && getComputedStyle(c).display !== "grid" && !/row/.test(getComputedStyle(c).display === "flex" ? getComputedStyle(c).flexDirection : "")) falla("Contenido con otra sangría", [h], `${Math.round(k.x - izq)} px`); }
  }
  // Dentro de un contenedor en columna, ninguna parte queda más cerca de lo previsto ni a más de 40 px
  for (const c of raiz.querySelectorAll(".bloque")) {
    const s = getComputedStyle(c); if (c.closest(AJENO) || !visible(c) || s.display !== "flex" || s.flexDirection !== "column") continue;
    const hs = [...c.children].filter((h) => visible(h) && !["absolute", "fixed"].includes(getComputedStyle(h).position)).map(caja);
    for (let k = 1; k < hs.length; k++) { const hueco = hs[k].y - hs[k - 1].b; if (hueco < parseFloat(s.rowGap) - TOLERA || hueco > 40 + TOLERA) falla("Distancia irregular", [hs[k - 1].e, hs[k].e], `${Math.round(hs[k].y - hs[k - 1].b)} en lugar de ${s.rowGap}`); }
  }
  return [...new Set(fallas)];
}
