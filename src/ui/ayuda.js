// Recorrido guiado: resalta una zona y la explica. Los textos están en textos/recorridos.js
const aLaVista = (en) => [...document.querySelectorAll(`[data-ayuda="${en}"]`)].find((e) => e.getClientRects().length);

export function iniciarRecorrido(pasos = []) {
  const lista = pasos.filter((p) => aLaVista(p.en)), m = 8;
  if (!lista.length) return;
  const d = document.createElement("dialog");
  d.className = "recorrido";
  d.setAttribute("aria-labelledby", "recorrido-titulo");
  d.innerHTML = `<div class="recorrido__foco"></div>
    <section class="recorrido__globo">
      <div aria-live="polite"><h2 id="recorrido-titulo"></h2><p></p></div>
      <footer><span></span><button type="button" class="boton" data-ir="-1">Anterior</button><button type="button" class="boton boton--principal" data-ir="1"></button></footer>
      <button type="button" class="boton boton--icono recorrido__cerrar" aria-label="Cerrar la ayuda">×</button>
    </section>`;
  const $ = (s) => d.querySelector(s);
  const [foco, globo, atras, sigue] = [$(".recorrido__foco"), $(".recorrido__globo"), $('[data-ir="-1"]'), $('[data-ir="1"]')];
  let i = 0;
  const ubicar = () => {
    const r = aLaVista(lista[i].en)?.getBoundingClientRect(), alto = globo.offsetHeight, ancho = globo.offsetWidth;
    if (!r) return;
    const x1 = Math.max(4, r.left - m), y1 = Math.max(4, r.top - m), x2 = Math.min(innerWidth - 4, r.right + m), y2 = Math.min(innerHeight - 4, r.bottom + m);
    Object.assign(foco.style, { left: `${x1}px`, top: `${y1}px`, width: `${x2 - x1}px`, height: `${y2 - y1}px` });
    const x = Math.max(m, Math.min(x1, innerWidth - ancho - m)), y = Math.max(m, Math.min(y1, innerHeight - alto - m));
    const cabe = ([a, b]) => a >= m && b >= m && a + ancho <= innerWidth - m && b + alto <= innerHeight - m;
    const lugares = [[x, y2 + m], [x, y1 - m - alto], [x2 + m, y], [x1 - m - ancho, y]]; // debajo, encima, derecha, izquierda
    const [gx, gy] = lugares.find(cabe) ?? [x, innerHeight - alto - m];
    Object.assign(globo.style, { left: `${gx}px`, top: `${gy}px` });
  };
  const mostrar = (n) => {
    if (n >= lista.length) return d.close();
    i = Math.max(0, n);
    const el = aLaVista(lista[i].en);
    el?.scrollIntoView({ block: el.offsetHeight > innerHeight * 0.6 ? "start" : "center" });
    $("h2").textContent = lista[i].titulo;
    $("p").textContent = lista[i].texto;
    $("footer span").textContent = `Paso ${i + 1} de ${lista.length}`;
    atras.style.visibility = i ? "visible" : "hidden";
    sigue.textContent = i === lista.length - 1 ? "Terminar" : "Siguiente";
    ubicar();
    if (!i) sigue.focus();
  };
  d.addEventListener("click", (e) => {
    if (e.target.closest(".recorrido__cerrar")) d.close();
    const ir = e.target.closest("[data-ir]");
    if (ir) mostrar(i + Number(ir.dataset.ir));
  });
  d.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") mostrar(i + 1); if (e.key === "ArrowLeft") mostrar(i - 1); });
  addEventListener("resize", ubicar);
  d.addEventListener("close", () => { removeEventListener("resize", ubicar); d.remove(); }); // el foco vuelve solo al botón "?"
  document.body.append(d);
  d.showModal();
  mostrar(0);
}
