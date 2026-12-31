// Las tres vistas que se comparan. Muestran y cambian el mismo estudio.
import { Calculator, CircleDot, Hash, KeyRound, Plus } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { calcular, usos, variable, variablesDe } from "./modelo.js";
import { Boton, Menu, Ranura, RanuraRespuesta, formula } from "./piezas.jsx";
import { Barra, Cifra, Frase, Resultado } from "./partes.jsx";

export const ICONO = { codigo: KeyRound, opciones: CircleDot, entero: Hash, calculada: Calculator };
const NUEVAS = [{ id: "opciones", nombre: "Una opción" }, { id: "entero", nombre: "Número entero" }, { id: "calculada", nombre: "Calculada", detalle: "Sale de dos preguntas numéricas" }];
export const NuevaVariable = ({ a }) => <Ranura rotulo="Nueva variable" texto="" vacio={<><Plus size={16} aria-hidden /> Variable</>} clase="boton boton--borde">{(cerrar) => <Menu opciones={NUEVAS} alElegir={(c) => { cerrar(); a.nuevaVariable(c); }} />}</Ranura>;
export const NuevoIndicador = ({ a }) => <Boton icono={Plus} onClick={a.nuevoIndicador}>Indicador</Boton>;

/** Arrastre con ratón o dedo desde una variable. Un toque sin mover queda como clic. */
function useArrastre(alSoltar) {
  const [linea, poner] = useState(null);
  const empezar = (id) => (ev) => {
    if (ev.button) return;
    const x0 = ev.clientX, y0 = ev.clientY, puntero = ev.pointerId;
    let movio = false;
    const destino = (x, y) => document.elementFromPoint(x, y)?.closest("[data-soltar]")?.dataset.soltar;
    const mover = (x) => { if (x.pointerId !== puntero) return; if (!movio && Math.hypot(x.clientX - x0, x.clientY - y0) < 6) return; movio = true; x.preventDefault(); poner({ id, x: x.clientX, y: x.clientY, sobre: destino(x.clientX, x.clientY) }); };
    const fin = (x) => {
      if (x.pointerId !== puntero) return;
      removeEventListener("pointermove", mover); removeEventListener("pointerup", fin); removeEventListener("pointercancel", fin);
      poner(null);
      if (!movio) return;
const anular = (c) => { c.stopPropagation(); c.preventDefault(); }; // el clic que sigue al arrastre no elige nada
      addEventListener("click", anular, true); setTimeout(() => removeEventListener("click", anular, true), 50);
      if (x.type === "pointerup") { const d = destino(x.clientX, x.clientY); if (d) alSoltar(id, d); }
    };
    addEventListener("pointermove", mover, { passive: false }); addEventListener("pointerup", fin); addEventListener("pointercancel", fin);
  };
  return [linea, empezar];
}

// ---------- Mapa ----------
/** Camino con esquinas de cuarto de circunferencia. */
export function camino(x1, y1, x2, y2, xm) {
  const dy = y2 - y1, r = Math.min(14, Math.abs(dy) / 2, Math.abs(xm - x1), Math.abs(x2 - xm));
  if (Math.abs(dy) < 1 || r < 1) return `M${x1} ${y1}H${xm}V${y2}H${x2}`;
  const s = Math.sign(dy), h1 = Math.sign(xm - x1), h2 = Math.sign(x2 - xm);
  return `M${x1} ${y1}H${xm - h1 * r}A${r} ${r} 0 0 ${h1 * s > 0 ? 1 : 0} ${xm} ${y1 + s * r}V${y2 - s * r}A${r} ${r} 0 0 ${h2 * s > 0 ? 0 : 1} ${xm + h2 * r} ${y2}H${x2}`;
}

export function Mapa({ e, sel, acciones: a }) {
  const caja = useRef(null), [lineas, trazar] = useState([]), [conectando, conectar] = useState(null), u = usos(e);
  const soltar = (id, destino) => { conectar(null); const [t, d, lugar] = destino.split(":"); if (t === "i") a.conectar(id, d, lugar || undefined, "mapa"); else if (d !== id) a.saltar(d, id); };
  const [arrastre, empezar] = useArrastre(soltar), activo = conectando ?? arrastre?.id;

  useLayoutEffect(() => {
    const c = caja.current;
    const medir = () => {
      const o = c.getBoundingClientRect(), punto = (s) => { const n = c.querySelector(`[data-punto="${s}"]`); if (!n) return null; const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top }; };
      const ejes = e.indicadores.flatMap((i) => [...(i.tipo === "porcentaje" ? i.cond.map((k) => ({ de: k.v, a: k.id })) : [i.num && { de: i.num, a: `${i.id}:num` }, i.tipo === "razon" && i.den && { de: i.den, a: `${i.id}:den` }]), ...i.base.map((k) => ({ de: k.v, a: k.id, base: true }))].filter(Boolean).map((x) => ({ ...x, ind: i.id })));
      const salen = [...new Set(e.variables.map((v) => v.id).filter((id) => ejes.some((x) => x.de === id)))];
      const col = c.querySelector(".mapa__indicadores")?.getBoundingClientRect(), izq = c.querySelector(".mapa__variables")?.getBoundingClientRect();
      if (!col || !izq) return;
      const x0 = izq.right - o.left, ancho = col.left - izq.right, out = [];
      for (const x of ejes) { // cada variable tiene su propio carril vertical, así dos líneas no se confunden
        const p = punto(`v:${x.de}`), q = punto(`c:${x.a}`);
        if (p && q) out.push({ k: `${x.de}>${x.a}`, d: camino(p.x, p.y, q.x, q.y, x0 + (ancho * (salen.length - salen.indexOf(x.de))) / (salen.length + 1)), de: x.de, ind: x.ind, base: x.base });
      }
      const internos = e.variables.flatMap((v) => (v.clase === "calculada" ? [...new Set([v.a, v.b])].map((x) => ({ de: x, a: v.id, calculo: true })) : v.si ? [{ de: v.si.v, a: v.id }] : []));
      internos.forEach((x, n) => { const p = punto(`r:${x.de}`), q = punto(`r:${x.a}`); if (p && q) out.push({ k: `r${x.de}>${x.a}`, d: camino(p.x, p.y, q.x, q.y, p.x - 12 - (n % 3) * 6), de: x.de, hasta: x.a, interno: true, calculo: x.calculo }); });
      trazar((y) => (JSON.stringify(y) === JSON.stringify(out) ? y : out));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(c); c.querySelectorAll(".nodo").forEach((n) => ro.observe(n));
    return () => ro.disconnect();
  }, [e]);

  const foco = sel?.tipo === "i" ? new Set(variablesDe(e.indicadores.find((i) => i.id === sel.id) ?? { cond: [], base: [] })) : null;
  if (foco) for (const id of [...foco]) { const v = variable(e, id); if (v?.clase === "calculada") { foco.add(v.a); foco.add(v.b); } if (v?.si) foco.add(v.si.v); }
  const viva = (l) => !sel || (sel.tipo === "i" ? l.ind === sel.id || (l.interno && foco.has(l.hasta)) : l.de === sel.id || l.hasta === sel.id);
  const o = arrastre && caja.current?.getBoundingClientRect(), p = arrastre && caja.current?.querySelector(`[data-punto="v:${arrastre.id}"]`)?.getBoundingClientRect();
  const nodo = (v) => {
    const I = ICONO[v.clase], sinUso = !u.get(v.id).length, tenue = sel && !(sel.tipo === "v" ? sel.id === v.id || lineas.some((l) => l.interno && ((l.de === sel.id && l.hasta === v.id) || (l.hasta === sel.id && l.de === v.id))) : foco.has(v.id));
    return <div key={v.id} className={`nodo nodo--variable ${sinUso ? "nodo--suelto" : ""} ${tenue ? "nodo--tenue" : ""} ${sel?.id === v.id ? "nodo--elegido" : ""} ${arrastre?.sobre === `v:${v.id}` && arrastre.id !== v.id ? "nodo--destino" : ""}`} data-soltar={v.clase === "opciones" || v.clase === "entero" ? `v:${v.id}` : undefined}>
      <span className="punta punta--relacion" data-punto={`r:${v.id}`} />
      <button type="button" className="nodo__cuerpo" aria-pressed={sel?.id === v.id} onPointerDown={v.clase === "codigo" ? undefined : empezar(v.id)} onClick={() => a.elegir(sel?.id === v.id ? null : { tipo: "v", id: v.id })}><I size={16} aria-hidden /><span>{v.nombre || "Sin nombre"}<small>{v.clase === "calculada" ? formula(e, v) : v.clase === "codigo" ? "Identificación" : sinUso ? "Sin uso" : v.cruce ? "Cruce de todos" : v.si ? "Con condición" : v.clase === "opciones" ? `${v.opciones.length} opciones` : `${v.minimo} a ${v.maximo}`}</small></span></button>
      {v.clase !== "codigo" && <button type="button" className={`puerto ${activo === v.id ? "puerto--activo" : ""}`} data-punto={`v:${v.id}`} aria-label={`Unir ${v.nombre} a un indicador`} title="Arrastra hasta un indicador, o pulsa y elige" aria-pressed={conectando === v.id} onPointerDown={empezar(v.id)} onClick={() => conectar(conectando === v.id ? null : v.id)} />}
    </div>;
  };
  return <section className="lienzo" aria-label="Mapa de variables e indicadores">
    {conectando && <div className="guia" role="status"><span>Elige el indicador que usará "{variable(e, conectando)?.nombre}"</span><Boton tipo="enlace" onClick={() => conectar(null)}>Cancelar</Boton></div>}
    <div ref={caja} className="mapa">
      <svg className="mapa__lineas" aria-hidden>
        {[...lineas].sort((x, y) => viva(x) - viva(y)).map((l) => <path key={l.k} d={l.d} className={`${viva(l) ? "" : "apagada"} ${l.base ? "base" : ""} ${l.interno ? "interna" : ""} ${sel && viva(l) ? "encendida" : ""}`} />)}
      </svg>
      {arrastre && p && <svg className="mapa__lineas mapa__lineas--encima" aria-hidden><path className="encendida" d={`M${p.left + p.width / 2 - o.left} ${p.top + p.height / 2 - o.top}L${arrastre.x - o.left} ${arrastre.y - o.top}`} /></svg>}
      <div className="mapa__variables"><header><h2>Variables</h2><NuevaVariable a={a} /></header>{e.variables.map(nodo)}</div>
      <div className="mapa__indicadores"><header><h2>Indicadores</h2><NuevoIndicador a={a} /></header>
        {e.indicadores.map((i) => { const r = calcular(e, i), tenue = sel && (sel.tipo === "i" ? sel.id !== i.id : !variablesDe(i).includes(sel.id) && !lineas.some((l) => l.interno && l.de === sel.id && variablesDe(i).includes(l.hasta)));
          const fila = (c, en) => <div key={c.id} className="toma"><span className={`punta ${en === "base" ? "punta--base" : ""}`} data-punto={`c:${c.id}`} /><span>{en === "base" ? `Solo si ${variable(e, c.v).nombre}` : variable(e, c.v).nombre}</span><RanuraRespuesta e={e} c={c} abierta={a.abrir === `mapa:${c.id}`} alCerrar={a.yaAbierta} alCambiar={(x) => a.condicion(i.id, en, x)} alQuitar={() => a.quitar(i.id, en, c.id)} /></div>;
          const num = (en, t) => <div className="toma"><span className="punta" data-punto={`c:${i.id}:${en}`} /><span>{t}</span>{i[en] ? <b>{variable(e, i[en]).nombre}</b> : <em className="pendiente">Falta la variable</em>}</div>;
          return <article key={i.id} className={`nodo nodo--indicador ${tenue && !activo ? "nodo--tenue" : ""} ${sel?.id === i.id ? "nodo--elegido" : ""} ${activo ? "nodo--espera" : ""} ${arrastre?.sobre?.startsWith(`i:${i.id}`) ? "nodo--destino" : ""}`} data-soltar={`i:${i.id}`}>
            {conectando && <button type="button" className="nodo__recibir" aria-label={`Unir a ${i.nombre || "indicador sin nombre"}`} onClick={() => soltar(conectando, `i:${i.id}`)} />}
            <button type="button" className="nodo__titulo" aria-pressed={sel?.id === i.id} onClick={() => a.elegir(sel?.id === i.id ? null : { tipo: "i", id: i.id })}>{i.nombre || "Indicador sin nombre"}</button>
            {i.tipo === "porcentaje" ? i.cond.map((c, k) => <div key={c.id}>{k > 0 && <span className="union">{i.une === "todas" ? "y" : "o"}</span>}{fila(c, "cond")}</div>) : <>{num("num", i.tipo === "promedio" ? "Promedio de" : "Total de")}{i.tipo === "razon" && num("den", "entre total de")}</>}
            {i.base.map((c) => fila(c, "base"))}
            {activo && <span className="nodo__base" data-soltar={`i:${i.id}:base`}>{conectando ? <button type="button" onClick={() => soltar(conectando, `i:${i.id}:base`)}>Usar como límite de la base</button> : "Soltar aquí como límite de la base"}</span>}
            <Cifra e={e} i={i} corta />{i.tipo === "porcentaje" && !r.motivo && r.cifra !== null && <Barra r={r} />}
          </article>; })}
      </div>
    </div>
  </section>;
}

// ---------- Frase ----------
export function VistaFrase({ e, sel, acciones: a }) {
  const i = e.indicadores.find((x) => x.id === sel?.id) ?? e.indicadores[0], u = usos(e), [arrastre, empezar] = useArrastre((id, d) => { const [, ind, lugar] = d.split(":"); a.conectar(id, ind, lugar || undefined, "frase"); });
  return <section className="taller" aria-label="Indicadores en una frase">
    <nav className="taller__lista" aria-label="Indicadores"><header><h2>Indicadores</h2><NuevoIndicador a={a} /></header>
      {e.indicadores.map((x) => <button key={x.id} type="button" aria-current={x === i} onClick={() => a.elegir({ tipo: "i", id: x.id })}><span>{x.nombre || "Indicador sin nombre"}</span><Cifra e={e} i={x} corta /></button>)}</nav>
    {i ? <div className="taller__mesa">
      <div className={`hoja ${arrastre?.sobre ? "hoja--destino" : ""}`} data-soltar={`i:${i.id}`}>
        <input className="hoja__nombre" type="text" aria-label="Nombre del indicador" placeholder="Nombre del indicador" value={i.nombre} onChange={(x) => a.indicador(i.id, { nombre: x.target.value }, `nombre:${i.id}`)} />
        <Frase e={e} i={i} acciones={a} grande />
      </div>
      <div className="fichero"><header><h2>Variables</h2><NuevaVariable a={a} /></header><p className="nota">Pulsa una variable para sumarla a la frase, o arrástrala.</p>
        <div>{e.variables.filter((v) => v.clase !== "codigo").map((v) => { const I = ICONO[v.clase]; return <button key={v.id} type="button" className={`pieza ${variablesDe(i).includes(v.id) ? "pieza--usada" : ""} ${u.get(v.id).length ? "" : "pieza--suelta"}`} onPointerDown={empezar(v.id)} onClick={() => a.conectar(v.id, i.id, undefined, "frase")}><I size={16} aria-hidden />{v.nombre}</button>; })}</div></div>
      <Resultado e={e} i={i} />
    </div> : <p className="vacio">Todavía no hay indicadores.</p>}
    {arrastre && <span className="pieza pieza--vuela" style={{ left: arrastre.x, top: arrastre.y }}>{variable(e, arrastre.id).nombre}</span>}
  </section>;
}

// ---------- Matriz ----------
export function Matriz({ e, sel, acciones: a }) {
  const u = usos(e), i0 = e.indicadores.find((x) => x.id === sel?.id) ?? e.indicadores[0];
  const celda = (v, i) => {
    if (v.clase === "codigo") return null;
    const c = i.tipo === "porcentaje" && i.cond.find((x) => x.v === v.id), b = i.base.find((x) => x.v === v.id), n = i.tipo !== "porcentaje" && (i.num === v.id ? (i.tipo === "promedio" ? "Se promedia" : "Total") : i.tipo === "razon" && i.den === v.id ? "Divisor" : "");
    const r = (x, en) => <RanuraRespuesta key={en} e={e} c={x} rotulo={en === "base" ? `Límite: ${v.nombre}` : v.nombre} clase={`celda celda--${en}`} abierta={a.abrir === `matriz:${x.id}`} alCerrar={a.yaAbierta} alCambiar={(y) => a.condicion(i.id, en, y)} alQuitar={() => a.quitar(i.id, en, x.id)} />;
    if (c || b || n) return <>{n && <span className="celda celda--cond celda--fija">{n}</span>}{c && r(c, "cond")}{b && r(b, "base")}</>;
    const indirecta = variablesDe(i).some((x) => { const y = variable(e, x); return y?.a === v.id || y?.b === v.id || y?.si?.v === v.id; });
    return <Ranura rotulo={`${v.nombre} en "${i.nombre || "indicador sin nombre"}"`} texto="" vacio={indirecta ? "indirecta" : "+"} clase={`celda celda--vacia ${indirecta ? "celda--indirecta" : ""}`}>{(cerrar) => <Menu opciones={[{ id: "", nombre: i.tipo === "porcentaje" ? "Condición que suma" : "Variable que se calcula", motivo: i.tipo !== "porcentaje" && v.clase === "opciones" ? "Necesita una variable numérica" : "" }, { id: "base", nombre: "Límite de la base", detalle: `Solo cuentan los ${e.varios} que lo cumplen` }]} alElegir={(l) => { cerrar(); a.conectar(v.id, i.id, l || undefined, "matriz"); }} />}</Ranura>;
  };
  return <section className="tablero" aria-label="Matriz de variables e indicadores">
    <header className="tablero__barra"><NuevaVariable a={a} /><NuevoIndicador a={a} /><p className="clave"><span><i className="glifo" /> Suma o se calcula</span><span><i className="glifo glifo--base" /> Límite de la base</span></p>
      <label className="solo-telefono">Indicador<select value={i0?.id} onChange={(x) => a.elegir({ tipo: "i", id: x.target.value }, true)}>{e.indicadores.map((i) => <option key={i.id} value={i.id}>{i.nombre || "Indicador sin nombre"}</option>)}</select></label></header>
    <div className="matriz-caja" tabIndex={0} role="region" aria-label="Matriz"><table className="matriz"><thead><tr><th scope="col">Variable</th>{e.indicadores.map((i) => <th key={i.id} scope="col" className={`${i === i0 ? "col--elegida" : ""} ${sel?.id === i.id ? "col--marcada" : ""}`}><button type="button" aria-pressed={sel?.id === i.id} onClick={() => a.elegir({ tipo: "i", id: i.id })}>{i.nombre || "Indicador sin nombre"}</button><Cifra e={e} i={i} corta /></th>)}</tr></thead>
      <tbody>{e.variables.map((v) => { const I = ICONO[v.clase]; return <tr key={v.id} className={sel?.id === v.id ? "fila--marcada" : ""}><th scope="row"><button type="button" aria-pressed={sel?.id === v.id} onClick={() => a.elegir({ tipo: "v", id: v.id })}><I size={16} aria-hidden /><span>{v.nombre}<small>{v.clase === "codigo" ? "Identificación" : v.cruce ? "Cruce de todos" : v.clase === "calculada" ? formula(e, v) : !u.get(v.id).length ? "Sin uso" : v.si ? `Según ${variable(e, v.si.v).nombre}` : v.clase === "opciones" ? `${v.opciones.length} opciones` : `${v.minimo} a ${v.maximo}`}</small></span></button></th>{e.indicadores.map((i) => <td key={i.id} className={`${i === i0 ? "col--elegida" : ""} ${sel?.id === i.id ? "col--marcada" : ""}`}>{celda(v, i)}</td>)}</tr>; })}</tbody></table></div>
  </section>;
}
