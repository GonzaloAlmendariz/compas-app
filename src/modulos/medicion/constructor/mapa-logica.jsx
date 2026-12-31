// Condiciones del formulario en un lienzo: cada flecha dice qué respuesta abre qué pregunta. Se une arrastrando el punto de una pregunta hasta otra.
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, CornerUpLeft, FileText, GitBranch, ListTree, Search, Trash2, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { tipoDePregunta, TIPOS_DE_PREGUNTA } from "../../../dominio/medicion/armar.js";
import { CONTROLES, saltosDeControl } from "../../../dominio/medicion/control.js";
import { posiblesSaltos, saltoNuevo, saltosDeSeccion } from "../../../dominio/medicion/editar.js";
import { bastaUna, conSaltos, nombreVariable, respuesta, saltosDe, seccionDe, variableDe } from "../../../dominio/medicion/estandar.js";
import { CLASES, enFrase, grafoDeLogica, listaDeLogica, motivoDeUnion, nombreDe, objetoDe, vecinos, vistaDelGrafo } from "../../../dominio/medicion/grafo-logica.js";
import { enCurva, marco, ubicar } from "../../../dominio/lienzo/trazado.js";
import { clave } from "../../../dominio/util.js";
import { useSesion } from "../../../estado/sesion.js";
import { avisar } from "../../../estado/tienda.js";
import { contar } from "../../../textos/formatos.js";
import { Boton, cx } from "../../../ui/piezas.jsx";
import { Lienzo, useMover, useUnir } from "../../../ui/lienzo.jsx";
import { Segmentado } from "../../../ui/segmentado.jsx";
import { ICONO_DE_TIPO, iconoDePregunta } from "./paleta.jsx";
import { Condiciones, PideRespuesta, Ranura, Menu, formula } from "./ranura.jsx";

const CORTAS = { condicion: "Condición", lista: "Lista", calculo: "Cálculo", regla: "Regla" }, PANEL = 336, HILOS = 6, GRANDE = 40;
const aNodo = (sel) => (sel ? `${sel.tipo}:${sel.id}` : null), aSel = (n) => ({ tipo: n[0], id: n.slice(2) });
const nombreDeTipo = (v) => (v.clase === "calculada" || v.resume ? "Cálculo" : TIPOS_DE_PREGUNTA.find((t) => t.id === tipoDePregunta(v))?.nombre ?? "Pregunta");
const saltosPara = (e, nodo) => { const x = objetoDe(e, nodo); return nodo.startsWith("v:") ? posiblesSaltos(e, x.id) : nodo.startsWith("s:") ? saltosDeSeccion(e, x.id) : saltosDeControl(e, x); };
const verbo = (nodo) => (nodo.startsWith("s:") ? "Se abre" : nodo.startsWith("c:") ? "Se pide" : "Se pregunta");

export function MapaLogica({ e, sel, acciones: a, abrirEnArmar }) {
  const g = useMemo(() => grafoDeLogica(e), [e]), [vista, ver] = useSesion("logica.vista", "mapa", true);
  const [cerradas, cerrar] = useSesion("logica.cerradas", [], true), [sin, apagar] = useSesion("logica.sin", [], true), [solo, verSolo] = useSesion("logica.solo", g.nodos.size > GRANDE && g.aristas.length > 0, true), [movidos, mover] = useSesion("logica.movidos", {}, true);
  const [flecha, elegirFlecha] = useState(null), [sobre, pasar] = useState(null), [nueva, conectar] = useState(null), [reciente, avivar] = useState(null), [texto, buscar] = useState(""), [turno, seguir] = useState(0), lienzo = useRef(null);
  const v = useMemo(() => vistaDelGrafo(g, { cerradas, sin, solo }), [g, cerradas, sin, solo]), t = useMemo(() => ubicar(v.grupos, v.aristas, movidos), [v, movidos]);
  const arista = flecha && v.aristas.find((x) => x.id === flecha), elegido = !arista && sel && (g.nodos.has(aNodo(sel)) || v.grupos.some((x) => x.id === aNodo(sel))) ? aNodo(sel) : null;
  const elegir = (n) => { elegirFlecha(null); a.elegir(n ? aSel(n) : null); }, tomar = (id) => { a.elegir(null); elegirFlecha(id); };
  const grupoDe = (n) => g.grupos.find((x) => x.id === n || x.nodos.includes(n)), cajaDe = (n) => t.nodos.get(n) ?? t.cajas.get(n);
  /** Va hasta un nodo. Si su sección está contraída o el filtro lo oculta, lo muestra. */
  /** Trae un nodo a la vista. Si está en una sección contraída o el filtro lo oculta, lo muestra. */
  const mostrar = (n) => { const s = grupoDe(n); if (s && cerradas.includes(s.id) && n !== s.id) cerrar(cerradas.filter((y) => y !== s.id)); if (solo && !v.grupos.some((x) => x.id === n || x.nodos.includes(n))) verSolo(false); setTimeout(() => destino.current?.(n), 30); }, irA = (n) => { elegir(n); mostrar(n); };
  const destino = useRef(null); destino.current = (n) => { const c = cajaDe(n); if (c) lienzo.current?.ver(n.startsWith("s:") ? { ...c, h: Math.min(c.h, 60) } : c); };
  useEffect(() => { if (elegido) destino.current(elegido); }, [elegido]);
  useEffect(() => { if (!arista) return; const p = cajaDe(arista.de), q = cajaDe(arista.a), b = marco([{ ...p, h: Math.min(p.h, 60) }, { ...q, h: Math.min(q.h, 60) }]).caja, { w, h } = lienzo.current.visible(); lienzo.current.ver(b.w < w - 60 && b.h < h - 60 ? b : { ...q, h: Math.min(q.h, 60) }); }, [arista?.id]);
  useEffect(() => { if (!reciente) return; const r = setTimeout(() => avivar(null), 1600); return () => clearTimeout(r); }, [reciente]);
  useEffect(() => { if (!sel && !flecha) return; const f = (x) => { if (x.key === "Escape" && !x.defaultPrevented && !document.querySelector(".globo, dialog[open]")) elegir(null); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); });

  const [union, empezar] = useUnir(lienzo, (de, d, donde) => { const m = motivoDeUnion(e, de, d); if (m) avisar(`${m}.`); else conectar({ de, a: d, ...donde }); });
  const origen = union?.id ?? nueva?.de, motivos = useMemo(() => (origen ? new Map([...g.nodos.keys(), ...g.grupos.filter((x) => x.seccion).map((x) => x.id)].map((n) => [n, motivoDeUnion(e, origen, n)])) : null), [origen, e, g]);
  const asir = useMover(lienzo, (id, dx, dy, fin) => { const c = inicioDe.current ??= t.cajas.get(id); mover({ ...movidos, [id]: { x: Math.round((c.x + dx) / 12) * 12, y: Math.round((c.y + dy) / 12) * 12 } }); if (fin) inicioDe.current = null; }), inicioDe = useRef(null);

  // Lo elegido y sus vecinos quedan encendidos. Lo demás se atenúa
  const foco = arista ? { nodos: new Set([arista.de, arista.a]), aristas: new Set([arista.id]) } : elegido ? vecinos(v.aristas, elegido) : null;
  const k = clave(texto), hallados = k ? [...g.nodos.values()].filter((n) => clave(`${n.nombre} ${n.texto} ${n.id.slice(2)}`).includes(k)).map((n) => n.id) : [], tenue = (n) => (k ? !hallados.includes(n) : motivos ? n !== origen && motivos.get(n) : foco && !foco.nodos.has(n));
  const colorDe = useMemo(() => { const m = new Map(); const salen = new Set(v.aristas.map((x) => x.de)); for (const n of v.grupos.flatMap((x) => [x.id, ...x.nodos])) if (salen.has(n)) m.set(n, (m.size % HILOS) + 1); return m; }, [v]);
  const con = (n) => g.aristas.filter((x) => x.de === n || x.a === n).length, secciones = g.grupos.filter((x) => x.seccion).map((x) => x.id), hay = Object.keys(CLASES).filter((c) => g.aristas.some((x) => x.clase === c));
  const quitar = (x) => { const o = objetoDe(e, x.a); a.condiciones(x.a, conSaltos(o, saltosDe(o).filter((c) => c.v !== x.de.slice(2))), `Condición retirada de "${nombreDe(e, x.a)}"`, null); elegirFlecha(null); };
  const crear = (salto, basta) => { const o = objetoDe(e, nueva.a); a.condiciones(nueva.a, conSaltos(o, [...saltosDe(o), salto], basta), `"${nombreDe(e, nueva.de)}" decide si ${verbo(nueva.a).toLowerCase()} "${nombreDe(e, nueva.a)}"`, null); const id = `${nueva.de.slice(2)}>${nueva.a}`; conectar(null); avivar(id); lienzo.current?.raiz()?.focus({ preventScroll: true }); };
  const teclas = (x) => {
    if ((x.key === "Delete" || x.key === "Backspace") && arista?.clase === "condicion" && arista.son.length === 1) { quitar(arista.son[0]); return true; }
    if (x.key === "c" || x.key === "C") { cerrar(secciones); return true; } if (x.key === "e" || x.key === "E") { cerrar([]); return true; }
  };

  const tarjeta = (id) => {
    const n = g.nodos.get(id), c = t.nodos.get(id), esV = id.startsWith("v:"), I = esV ? iconoDePregunta(n.objeto) : ICONO_DE_TIPO[n.objeto.clase] ?? FileText, propias = saltosDe(n.objeto).length, abre = g.aristas.filter((x) => x.de === id && x.clase === "condicion").length, puede = esV && !motivoDeUnionPropia(n.objeto), m = motivos?.get(id);
    return <div key={id} className={cx("ficha-l", elegido === id && "es-elegida", tenue(id) && "es-tenue", origen === id && "es-origen", union && union.sobre === id && id !== origen && (m ? "es-negada" : "es-destino"), k && hallados[turno % hallados.length] === id && "es-hallada")} style={{ left: c.x, top: c.y, width: c.w, height: c.h }} data-soltar={id}>
      <button type="button" className="ficha-l__cuerpo" aria-pressed={elegido === id} title={n.texto || undefined} onPointerDown={puede ? empezar(id) : undefined} onClick={() => elegir(elegido === id ? null : id)} onDoubleClick={() => abrirEnArmar(aSel(id))}>
        <I size={16} aria-hidden /><span><b title={n.nombre}>{n.n ? `${n.n}. ` : ""}{n.nombre}</b><small>{[esV ? nombreDeTipo(n.objeto) : CONTROLES[n.objeto.clase].nombre, propias ? contar(propias, "condición", "condiciones") : "", abre ? `abre ${abre}` : ""].filter(Boolean).join(", ")}</small></span></button>
      {puede && <span className="hilo" data-fijo aria-hidden title="Arrastra hasta lo que depende de esta respuesta" onPointerDown={empezar(id)} />}
    </div>;
  };
  const grupo = (x) => {
    const c = t.cajas.get(x.id), s = x.seccion; if (!s) return null; const m = motivos?.get(x.id), propias = saltosDe(s).length;
    return <section key={x.id} className={cx("grupo-l", x.cerrado && "grupo-l--cerrado", elegido === x.id && "es-elegida", (k ? false : motivos ? m && !x.nodos.includes(origen) && x.nodos.every((n) => motivos.get(n)) : foco && !foco.nodos.has(x.id) && !x.nodos.some((n) => foco.nodos.has(n))) && "es-tenue", union?.sobre === x.id && (m ? "es-negada" : "es-destino"))} style={{ left: c.x, top: c.y, width: c.w, height: c.h }} aria-label={x.nombre}>
      <header data-asa data-soltar={x.id} onPointerDown={(y) => { if (!y.target.closest(".grupo-l__plegar")) asir(x.id)(y); }}>
        <button type="button" className="grupo-l__plegar" aria-expanded={!x.cerrado} aria-label={`${x.cerrado ? "Expandir" : "Contraer"} ${x.nombre}`} onClick={() => cerrar(x.cerrado ? cerradas.filter((y) => y !== x.id) : [...cerradas, x.id])}>{x.cerrado ? <ChevronRight size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}</button>
        <button type="button" className="grupo-l__titulo" aria-pressed={elegido === x.id} onClick={() => elegir(elegido === x.id ? null : x.id)}><b>{x.nombre}</b><small>{[contar(x.nodos.length + x.ocultos, "pregunta", "preguntas"), propias ? contar(propias, "condición", "condiciones") : "", x.ocultos && !x.cerrado ? `${x.ocultos} sin relación` : ""].filter(Boolean).join(", ")}</small></button>
      </header></section>;
  };
  const viva = (x) => (sobre ? x.id === sobre || foco?.aristas.has(x.id) : foco ? foco.aristas.has(x.id) : true), orden = [...v.aristas].sort((x, y) => viva(x) - viva(y)), rotulada = [...new Set([sobre, arista?.id].filter(Boolean))].map((id) => v.aristas.find((x) => x.id === id)).filter(Boolean);
  const punta = (l) => { const [p, q] = l.slice(-2), gira = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI; return `translate(${q[0]} ${q[1]}) rotate(${gira})`; }, desde = union && cajaDe(union.id);
  const sale = desde && [desde.x + desde.w, desde.y + (t.nodos.has(union.id) ? 42 : desde.h / 2)], panel = arista || elegido;
  if (vista === "lista") return <Marco vista={vista} ver={ver}><ListaLogica e={e} g={g} irA={(n) => { ver("mapa"); setTimeout(() => irA(n), 30); }} abrirEnArmar={abrirEnArmar} /></Marco>;
  return <Marco vista={vista} ver={ver} barra={<>
    <label className="buscar"><Search size={16} aria-hidden /><input type="search" aria-label="Buscar en las condiciones" placeholder="Buscar pregunta" value={texto} onChange={(x) => { buscar(x.target.value); seguir(0); }} onKeyDown={(x) => { if (x.key !== "Enter" || !hallados.length) return; const n = x.shiftKey ? turno + hallados.length - 1 : turno + (vigia.current === texto ? 1 : 0); vigia.current = texto; seguir(n); mostrar(hallados[n % hallados.length]); }} /></label>
    {k && <span className="apagado" role="status">{hallados.length ? `${(turno % hallados.length) + 1} de ${hallados.length}` : "Ninguna coincide"}</span>}
    {hay.length > 0 && <div className="clases-l" role="group" aria-label="Relaciones a la vista">{hay.map((c) => <button key={c} type="button" aria-pressed={!sin.includes(c)} title={CLASES[c]} onClick={() => apagar(sin.includes(c) ? sin.filter((y) => y !== c) : [...sin, c])}><svg viewBox="0 0 26 8" aria-hidden><path className={`flecha flecha--${c}`} d="M0 4H20" />{c !== "regla" && <path className="flecha__punta" d="M19 .5L25 4L19 7.5Z" />}</svg>{CORTAS[c]}</button>)}</div>}
    {g.aristas.length > 0 && <label className="casilla" title="Muestra solo lo que tiene alguna relación"><input type="checkbox" checked={solo} onChange={(x) => verSolo(x.target.checked)} /><span>Con relación</span></label>}
    <span className="marco-l__fin">{Object.keys(movidos).length > 0 && <Boton tipo="plano" className="boton--compacto" icono={CornerUpLeft} title="Reordenar" onClick={() => mover({})}><span>Reordenar</span></Boton>}
      {secciones.length > 1 && <Boton tipo="plano" className="boton--compacto" icono={cerradas.length < secciones.length ? ChevronsDownUp : ChevronsUpDown} title={cerradas.length < secciones.length ? "Contraer secciones (C)" : "Expandir secciones (E)"} onClick={() => cerrar(cerradas.length < secciones.length ? secciones : [])}><span>{cerradas.length < secciones.length ? "Contraer secciones" : "Expandir secciones"}</span></Boton>}</span></>}>
    <Lienzo ref={lienzo} rotulo="Condiciones del formulario" caja={{ x: t.caja.x - 8, y: Math.min(t.caja.y, ...[...t.rutas.values()].flat().map((p) => p[1])) - 8, w: t.caja.w + 48, h: t.caja.h + 60 }} memoria="logica" tapado={panel ? PANEL + 12 : 0} alFondo={() => { elegir(null); conectar(null); }} alTeclear={teclas}
      cajas={v.grupos.flatMap((x) => (x.seccion ? [{ id: x.id, ...t.cajas.get(x.id), clase: "es-grupo" }] : []).concat(x.nodos.map((n) => ({ id: n, ...t.nodos.get(n), clase: foco?.nodos.has(n) ? "es-foco" : "" }))))}
      encima={<>
        {panel && <aside className="panel-l" data-fijo data-quieto style={{ width: PANEL }} aria-label={arista ? "Relación" : "Pregunta en el mapa"}><button type="button" className="boton boton--icono detalle__cerrar" aria-label="Cerrar el panel" title="Cerrar el panel" onClick={() => elegir(null)}><X size={18} aria-hidden /></button>
          {arista ? <PanelFlecha key={arista.id} e={e} x={arista} acciones={a} irA={irA} quitar={quitar} abrirEnArmar={abrirEnArmar} /> : <PanelNodo key={elegido} e={e} g={g} id={elegido} acciones={a} irA={irA} abrirEnArmar={abrirEnArmar} />}</aside>}
        {!g.aristas.length && !union && !nueva && <p className="nota-l" data-fijo>Todas las preguntas se hacen siempre. Arrastra una pregunta hasta otra para que dependa de su respuesta.</p>}
        {union && <span className="cursor-l" style={{ left: union.cx, top: union.cy }}>{union.sobre && union.sobre !== union.id ? motivos.get(union.sobre) || `Abrir "${nombreDe(e, union.sobre)}"` : "Suelta sobre otra pregunta o una sección"}</span>}
      </>}>
      {v.grupos.map(grupo)}
      <svg className="flechas-l" aria-hidden>{orden.map((x) => { const l = t.rutas.get(x.id), d = enCurva(l); return <g key={x.id} className={cx(`hilo-${colorDe.get(x.de)}`, !viva(x) && "es-apagada", (foco?.aristas.has(x.id) || sobre === x.id) && "es-encendida", reciente === x.id && "es-nueva", (union || nueva) && "es-apagada")}>
        <path className="flecha__zona" d={d} onPointerEnter={() => pasar(x.id)} onPointerLeave={() => pasar(null)} onClick={() => tomar(arista?.id === x.id ? null : x.id)} data-fijo /><path className={`flecha flecha--${x.clase}`} d={d} pathLength={reciente === x.id ? 1 : undefined} />{x.clase !== "regla" && <path className="flecha__punta" d="M-8 -4.5L0 0L-8 4.5Z" transform={punta(l)} />}</g>; })}</svg>
      {v.grupos.flatMap((x) => x.nodos).map(tarjeta)}
      {rotulada.map((x) => { const l = t.rutas.get(x.id), q = l.at(-1), izq = l.at(-2)[0] > q[0]; return <span key={x.id} className={cx("rotulo-l", izq && "rotulo-l--derecha")} style={{ left: q[0], top: q[1] }}>{x.son.length > 1 ? `${x.son.length} relaciones` : x.clase === "condicion" ? x.texto ? `si es ${x.texto}` : "Falta la respuesta" : x.texto || CLASES[x.clase]}</span>; })}
      {union && <svg className="flechas-l flechas-l--encima" aria-hidden><path className="flecha flecha--nueva" d={`M${sale.join(" ")}C${sale[0] + 60} ${sale[1]} ${union.x - 60} ${union.y} ${union.x} ${union.y}`} /></svg>}
      {nueva && <svg className="flechas-l flechas-l--encima" aria-hidden>{(() => { const p = cajaDe(nueva.de), q = cajaDe(nueva.a); return p && q && <path className="flecha flecha--nueva" d={`M${p.x + p.w} ${p.y + p.h / 2}C${p.x + p.w + 60} ${p.y + p.h / 2} ${q.x - 60} ${q.y + 26} ${q.x} ${q.y + 26}`} />; })()}</svg>}
    </Lienzo>
    {nueva && <CrearCondicion key={`${nueva.de}>${nueva.a}`} e={e} {...nueva} cancelar={() => { conectar(null); lienzo.current?.raiz()?.focus({ preventScroll: true }); }} crear={crear} />}
    {(g.aparte.calculos > 0 || g.aparte.automaticos > 0) && <p className="marco-l__pie apagado">{[g.aparte.calculos && `${contar(g.aparte.calculos, "cálculo que no decide", "cálculos que no deciden")} ninguna pregunta`, g.aparte.automaticos && `${g.aparte.calculos ? "el" : "El"} código automático`].filter(Boolean).join(" y ")} no {g.aparte.calculos + g.aparte.automaticos > 1 ? "aparecen" : "aparece"} en el mapa.</p>}
  </Marco>;
}
const motivoDeUnionPropia = (v) => v.clase === "codigo" || v.fecha;
const vigia = { current: "" };

const Marco = ({ vista, ver, barra, children }) => <section className="marco-l" aria-label="Lógica del formulario"><div className="marco-l__barra"><Segmentado rotulo="Forma de ver las condiciones" opciones={[{ id: "mapa", nombre: "Mapa" }, { id: "lista", nombre: "Lista" }]} valor={vista} alElegir={ver} />{barra}</div>{children}</section>;

/** Junto a donde se soltó: la respuesta que hace falta. Nada cambia hasta crear la condición. Se puede mover para ver lo que tapa. */
function CrearCondicion({ e, de, a, x, y, cancelar, crear }) {
  const o = objetoDe(e, de), d = objetoDe(e, a), ya = saltosDe(d), [c, poner] = useState(() => saltoNuevo(o)), [basta, unir] = useState(bastaUna(d)), caja = useRef(null), [p, ubica] = useState(null), falta = !respuesta(e, c);
  useLayoutEffect(() => { const b = caja.current; ubica({ x: Math.max(8, Math.min(x + 14, innerWidth - b.offsetWidth - 8)), y: Math.max(8, Math.min(y - 20, innerHeight - b.offsetHeight - 8)) }); }, []);
  useEffect(() => { if (p) caja.current.querySelector(".globo__cuerpo :is(input, button)")?.focus({ preventScroll: true }); }, [Boolean(p)]);
  const asir = (ev) => { if (ev.button || ev.target.closest("button")) return; const x0 = ev.clientX - p.x, y0 = ev.clientY - p.y, m = (z) => ubica({ x: Math.max(8 - 200, Math.min(z.clientX - x0, innerWidth - 80)), y: Math.max(8, Math.min(z.clientY - y0, innerHeight - 40)) }), f = () => { removeEventListener("pointermove", m); removeEventListener("pointerup", f); }; addEventListener("pointermove", m); addEventListener("pointerup", f); };
  return <div ref={caja} className="globo globo--condicion" role="dialog" aria-label="Condición nueva" style={{ left: p?.x ?? 0, top: p?.y ?? 0, visibility: p ? "visible" : "hidden" }} onKeyDown={(k) => { if (k.key === "Escape") { k.stopPropagation(); cancelar(); } if (k.key === "Enter" && !falta && !k.target.closest("button, select")) { k.preventDefault(); crear(c, basta); } }}>
    <div className="globo__titulo globo__titulo--asa" onPointerDown={asir}><b>Condición</b><button type="button" className="boton boton--icono" aria-label="Cancelar" onClick={cancelar}><X size={16} aria-hidden /></button></div>
    <p className="condicion-l">{verbo(a)} <b>{nombreDe(e, a)}</b>{ya.length > 0 && <> si {enFrase(e, d)} <select aria-label="Unión de condiciones" value={basta ? "alguna" : "todas"} onChange={(z) => unir(z.target.value === "alguna")}><option value="todas">y además</option><option value="alguna">o también</option></select></>} si <b>{nombreVariable(o)}</b> es {falta ? <i>elige la respuesta</i> : <strong>{respuesta(e, c)}</strong>}</p>
    <div className="globo__cuerpo"><PideRespuesta e={e} c={c} alCambiar={poner} alTerminar={() => !falta && crear(c, basta)} /></div>
    <div className="globo__pie"><Boton tipo="plano" className="boton--compacto" onClick={cancelar}>Cancelar</Boton><Boton tipo="principal" className="boton--compacto" disabled={falta} title={falta ? "Falta elegir la respuesta" : undefined} onClick={() => crear(c, basta)}>Crear condición</Boton></div>
  </div>;
}

const Ir = ({ e, n, irA, children }) => { const x = objetoDe(e, n), I = n.startsWith("v:") ? iconoDePregunta(x) : n.startsWith("s:") ? ListTree : ICONO_DE_TIPO[x.clase] ?? FileText; return <li><button type="button" className="ir-l" onClick={() => irA(n)}><I size={16} aria-hidden /><span>{nombreDe(e, n)}{children && <small>{children}</small>}</span></button></li>; };

function PanelNodo({ e, g, id, acciones: a, irA, abrirEnArmar }) {
  const x = objetoDe(e, id), esV = id.startsWith("v:"), esS = id.startsWith("s:"), s = !esS && (esV ? seccionDe(e, x) : seccionDe(e, variableDe(e, x.de) ?? {})), calculo = esV && (x.clase === "calculada" || x.resume), fija = calculo || x.clase === "codigo" || x.clase === "consentimiento", saltos = fija ? [] : saltosPara(e, id);
  const salen = g.aristas.filter((y) => y.de === id), entran = g.aristas.filter((y) => y.a === id && y.clase !== "condicion"), grupo = (t, l, dice) => l.length > 0 && <section><h3>{t}</h3><ul>{l.map((y) => <Ir key={y.id} e={e} n={y.de === id ? y.a : y.de} irA={irA}>{dice(y)}</Ir>)}</ul></section>;
  const puede = esV && !motivoDeUnionPropia(x), abre = (n) => !motivoDeUnion(e, id, n) && !saltosDe(objetoDe(e, n)).some((c) => c.v === x.id);
  return <div className="editor"><p className="panel-l__tipo">{esS ? "Sección" : esV ? nombreDeTipo(x) : CONTROLES[x.clase].nombre}</p><h2>{nombreDe(e, id)}</h2>{esV && x.pregunta && x.pregunta !== nombreVariable(x) && <p className="panel-l__texto">{x.pregunta}</p>}
    <section><h3>Condición</h3>{calculo ? <p>Se calcula: {formula(e, x)}.</p> : fija ? <p>{x.clase === "consentimiento" ? "Con \"No\", el formulario termina." : "Se pide siempre."}</p> : saltos.length || saltosDe(x).length ? <p className="frase">{verbo(id)} <Condiciones e={e} de={x} saltos={saltos} rotulo={`Condición de ${nombreDe(e, id)}`} alCambiar={(y) => a.condiciones(id, y)} /></p> : <p>{verbo(id)} siempre. No hay una pregunta anterior de la que dependa.</p>}
      {s && saltosDe(s).length > 0 && <p className="apagado">Además, su sección <Boton tipo="enlace" onClick={() => irA(`s:${s.id}`)}>{nombreDe(e, `s:${s.id}`)}</Boton> se abre si {enFrase(e, s)}.</p>}</section>
    {grupo("Abre", salen.filter((y) => y.clase === "condicion"), (y) => (y.texto ? `si es ${y.texto}` : "falta la respuesta"))}
    {puede && <p><Ranura rotulo="Abrir según esta respuesta" vacio={<><GitBranch size={16} aria-hidden />Abrir otra pregunta</>} clase="boton boton--borde boton--compacto">{(cerrar) => <Menu e={e} rotulo="Pregunta o sección" opciones={[...g.grupos.flatMap((y) => [...(y.seccion ? [y.id] : []), ...y.nodos])].filter(abre).map((n) => ({ id: n, nombre: nombreDe(e, n), detalle: n.startsWith("s:") ? "Sección" : "" }))} alElegir={(n) => { cerrar(); a.condiciones(n, conSaltos(objetoDe(e, n), [...saltosDe(objetoDe(e, n)), saltoNuevo(x)]), `"${nombreDe(e, n)}" depende de "${nombreDe(e, id)}". Falta elegir la respuesta`, null); irA(n); }} />}</Ranura></p>}
    {grupo("Da la lista de", salen.filter((y) => y.clase === "lista"), () => "")}{grupo("Entra en el cálculo de", salen.filter((y) => y.clase === "calculo"), () => "")}
    {grupo("Su lista sale de", entran.filter((y) => y.clase === "lista"), () => "")}{grupo("Se calcula con", entran.filter((y) => y.clase === "calculo"), () => "")}{grupo("Se compara con", [...salen, ...entran].filter((y) => y.clase === "regla"), (y) => y.texto)}
    <div className="botones"><Boton className="boton--compacto" onClick={() => abrirEnArmar(aSel(id))}>Editar en Armar</Boton></div>
  </div>;
}

function PanelFlecha({ e, x, acciones: a, irA, quitar, abrirEnArmar }) {
  if (x.son.length > 1) return <div className="editor"><h2>{x.son.length} relaciones</h2><ul>{x.son.map((y) => <Ir key={y.id} e={e} n={y.a} irA={irA}>{`Según ${nombreDe(e, y.de)}${y.texto && y.clase === "condicion" ? `: ${y.texto}` : ""}`}</Ir>)}</ul></div>;
  const [y] = x.son, o = objetoDe(e, y.a);
  return <div className="editor"><p className="panel-l__tipo">{CLASES[y.clase]}</p><h2>{nombreDe(e, y.a)}</h2>
    <section><h3>Según</h3><ul><Ir e={e} n={y.de} irA={irA} /></ul></section>
    {y.clase === "condicion" ? <section><h3>Condición</h3><p className="frase">{verbo(y.a)} <Condiciones e={e} de={o} saltos={saltosPara(e, y.a)} rotulo={`Condición de ${nombreDe(e, y.a)}`} alCambiar={(z) => a.condiciones(y.a, z)} /></p></section>
      : y.clase === "lista" ? <p>Las opciones de {nombreDe(e, y.a)} salen de la respuesta de {nombreDe(e, y.de)}.</p> : y.clase === "calculo" ? <p>{nombreDe(e, y.a)}: {formula(e, o)}.</p> : <p>{y.texto}.</p>}
    <div className="botones">{y.clase === "condicion" && <Boton className="boton--compacto" icono={Trash2} onClick={() => quitar(y)}>Quitar condición</Boton>}<Boton className="boton--compacto" onClick={() => abrirEnArmar(aSel(y.a))}>Editar en Armar</Boton></div>
  </div>;
}

/** La misma lógica en filas, para leerla o revisarla completa. */
function ListaLogica({ e, g, irA, abrirEnArmar }) {
  const l = useMemo(() => listaDeLogica(e, g), [e, g]), con = l.filter((x) => x.filas.length || x.propias.length), sinNada = l.filter((x) => !con.includes(x));
  const celda = (lista, que, vacio) => (lista.length ? <ul>{lista.map((y, k) => <li key={k}><button type="button" className="boton boton--enlace" onClick={() => irA(que === "de" ? y.de : y.a)}>{que === "de" ? y.nombre : y.destino}</button>{y.clase === "condicion" ? y.texto ? `: ${y.texto}` : ": falta la respuesta" : `, ${CLASES[y.clase].toLowerCase()}`}</li>)}</ul> : <span className="apagado">{vacio}</span>);
  return <div className="lista-l" tabIndex={0} role="region" aria-label="Lista de condiciones">
    {con.length ? <table className="tabla"><thead><tr><th scope="col">Pregunta</th><th scope="col">Depende de</th><th scope="col">Decide</th></tr></thead>{con.map((x) => <tbody key={x.id}>
      <tr className="lista-l__seccion"><th scope="rowgroup">{x.nombre}</th><td>{x.propias.length ? celda(x.propias, "de") : <span className="apagado">Se abre siempre</span>}</td><td /></tr>
      {x.filas.map((f) => <tr key={f.id}><th scope="row"><button type="button" className="boton boton--enlace" onClick={() => abrirEnArmar(aSel(f.id))}>{f.n ? `${f.n}. ` : ""}{f.nombre}</button></th><td>{celda(f.entran, "de", "Siempre")}</td><td>{celda(f.salen, "a", "")}</td></tr>)}</tbody>)}</table> : <p>Todas las preguntas se hacen siempre.</p>}
    {con.length > 0 && sinNada.some((x) => x.id.startsWith("s:")) && <p className="apagado">Sin condiciones: {sinNada.filter((x) => x.id.startsWith("s:")).map((x) => x.nombre).join(", ")}.</p>}
  </div>;
}
