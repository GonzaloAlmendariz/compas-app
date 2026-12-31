// Mapa de relaciones: las variables a la izquierda, los indicadores a la derecha y las líneas que los unen.
// Se une arrastrando el punto de una variable, o pulsándolo y eligiendo el indicador.
import { conMenu } from "../../../ui/contextual.jsx";
import { ElegirVariable } from "./elegir.jsx";
import { ChevronDown, ChevronRight, Copy, ListChecks, PencilLine, Plus, Search, Trash2 } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { sinRepetir, loQueCuenta, relacionaCon, porCondiciones, esFecha, esTiempo, esNumero, fechasDe, conOpciones, nombreIndicador, nombreSeccion, nombreVariable, esConteo, esTotal, usos, variableDe, variablesDe } from "../../../dominio/medicion/estandar.js";
import { bloques } from "../../../dominio/medicion/xlsform.js";
import { resumenEnTexto } from "../../../dominio/medicion/repeticiones.js";
import { TraerPreguntas, PreguntasLeidas } from "./importar.jsx";
import { TraerIndicadores } from "./matriz.jsx";
import { sinContenido } from "../../../dominio/medicion/editar.js";
import { calculables } from "../../../dominio/medicion/crear-indicador.js";
import { MODELOS } from "../../../dominio/medicion/modelos.js";
import { camino, internas, uniones } from "../../../dominio/medicion/dibujo-mapa.js";
import { seccionesContraidas, vistaDelMapa } from "../../../dominio/medicion/relaciones.js";
import { contar } from "../../../textos/formatos.js";
import { useSesion } from "../../../estado/sesion.js";
import { Boton, cx } from "../../../ui/piezas.jsx";
import { Cuanto } from "./indicador-editor.jsx";
import { iconoDe } from "./iconos.jsx";
import { CrearIndicador } from "./crear-indicador.jsx";
import { VariablesSinUso } from "./usar.jsx";
import { IndicadoresSinVariables } from "./unir.jsx";
import { Marca } from "../cambios.jsx";
import { Menu, Ranura, RanuraRespuesta, formula } from "./ranura.jsx";

export { iconoDe };
export function NuevaVariable({ e, a, seccion, texto = "Variable", clase = "boton boton--borde", existentes = [], abierta }) {
  const sinNumeros = e.variables.some(esNumero) ? "" : "Necesita una pregunta numérica";
  const clases = [{ id: "opciones", nombre: "Una opción" }, { id: "multiple", nombre: "Varias opciones" }, { id: "entero", nombre: "Número" }, { id: "fecha", nombre: "Fecha" }, { id: "calculada", nombre: "Calculada", detalle: "Operación entre dos números", motivo: sinNumeros }, { id: "total", nombre: "Total", detalle: "Suma o promedio de números o puntos", motivo: sinNumeros }, { id: "tiempo", nombre: "Tiempo", detalle: "Días, semanas, meses o años entre dos fechas", motivo: fechasDe(e).length > 1 ? "" : "Necesita dos preguntas de fecha" }, { id: "conteo", nombre: "Conteo", detalle: "Cuántas condiciones se cumplen", motivo: e.variables.length > 1 ? "" : "Necesita una pregunta" }, ...(abierta ? [{ id: "abierta", nombre: "Pregunta abierta", detalle: "Se responde con texto y no se calcula" }] : [])];
  return <Ranura rotulo="Nueva variable" vacio={<><Plus size={16} aria-hidden />{texto}</>} clase={clase}>{(cerrar) => <>
    <Menu rotulo="Tipo de variable" opciones={clases} alElegir={(c) => { cerrar(); if (c === "abierta") abierta(); else a.nuevaVariable(c, seccion); }} />
    {existentes.length > 0 && <><p className="globo__grupo">Traer una pregunta</p><Menu e={e} rotulo="Pregunta del formulario" opciones={existentes.map((v) => ({ id: v.id, nombre: nombreVariable(v) }))} alElegir={(id) => { cerrar(); a.llevar(id, seccion); }} /></>}</>}</Ranura>;
}

function NuevoIndicador({ e, orden, a }) {
  const [matriz, traer] = useState(false), [crea, crear] = useState(false);
  return <div className="botones">{crea && <CrearIndicador e={e} orden={orden} cerrar={() => crear(false)} alCrear={(id) => a.elegir({ tipo: "i", id })} />}{matriz && <TraerIndicadores e={e} alCerrar={() => traer(false)} />}<Ranura rotulo="Nuevo indicador" vacio="Otras formas" clase="boton boton--borde">{(cerrar) => <>
    <Menu rotulo="Nuevo indicador" opciones={[{ id: "", nombre: "En blanco" }, { id: "matriz", nombre: "De una matriz", detalle: "Excel, Word o tabla copiada" }]} alElegir={(id) => { cerrar(); if (id) traer(true); else a.nuevoIndicador(); }} />
    <p className="globo__grupo">Modelos, con sus preguntas</p>
    <Menu rotulo="Modelos" opciones={MODELOS} alElegir={(id) => { cerrar(); a.modelo(id); }} /></>}</Ranura>{calculables(e).length > 0 && <Boton tipo="principal" icono={Plus} onClick={() => crear(true)}>Indicador</Boton>}</div>;
}

/** Arrastre con ratón o dedo desde una variable. Un toque sin mover queda como clic. */
function useArrastre(alSoltar) {
  const [linea, poner] = useState(null);
  const empezar = (id) => (ev) => {
    if (ev.button) return;
    const x0 = ev.clientX, y0 = ev.clientY, puntero = ev.pointerId, destino = (x, y) => document.elementFromPoint(x, y)?.closest("[data-soltar]")?.dataset.soltar;
    let movio = false, xa = x0, ya = y0, cuadro = 0;
    const seguir = () => poner({ id, x: xa, y: ya, sobre: destino(xa, ya) });
    const correr = () => { const paso = ya < 72 ? -10 : ya > innerHeight - 72 ? 10 : 0; if (paso) { scrollBy(0, paso); seguir(); } cuadro = requestAnimationFrame(correr); }; // cerca del borde, la página avanza
    const mover = (x) => { if (x.pointerId !== puntero || (!movio && Math.hypot(x.clientX - x0, x.clientY - y0) < 6)) return; if (!movio) cuadro = requestAnimationFrame(correr); movio = true; x.preventDefault(); xa = x.clientX; ya = x.clientY; seguir(); };
    const fin = (x) => {
      if (x.pointerId !== puntero) return;
      removeEventListener("pointermove", mover); removeEventListener("pointerup", fin); removeEventListener("pointercancel", fin);
      cancelAnimationFrame(cuadro); poner(null);
      if (!movio) return;
      const anular = (c) => { c.stopPropagation(); c.preventDefault(); }; // el clic que sigue al arrastre no elige nada
      addEventListener("click", anular, true); setTimeout(() => removeEventListener("click", anular, true), 50);
      const d = x.type === "pointerup" && destino(x.clientX, x.clientY);
      if (d) alSoltar(id, d);
    };
    addEventListener("pointermove", mover, { passive: false }); addEventListener("pointerup", fin); addEventListener("pointercancel", fin);
  };
  return [linea, empezar];
}

function useLineas(caja, e, visibles) {
  const [lineas, trazar] = useState([]);
  useLayoutEffect(() => {
    const c = caja.current;
    const medir = () => {
      const o = c.getBoundingClientRect(), de = (id) => e.variables.find((v) => v.id === id)?.seccion, hay = (s) => c.querySelector(`[data-punto="${s}"]`), punto = (s) => { const r = (hay(s) ?? (/^[rv]:(?!s:)/.test(s) ? hay(`${s[0]}:s:${de(s.slice(2))}`) : null))?.getBoundingClientRect(); return r && { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top }; };
      const col = c.querySelector(".mapa__indicadores")?.getBoundingClientRect(), izq = c.querySelector(".mapa__variables")?.getBoundingClientRect();
      if (!col || !izq) return;
      const ejes = uniones(e), salen = e.variables.map((v) => v.id).filter((id) => ejes.some((x) => x.de === id)), x0 = izq.right - o.left, ancho = col.left - izq.right, out = [];
      for (const x of ejes) { // cada variable tiene su propio carril vertical, así dos líneas no se confunden
        const p = punto(`v:${x.de}`), q = punto(`c:${x.a}`);
        if (p && q) out.push({ ...x, k: `${x.de}>${x.a}`, d: camino(p.x, p.y, q.x, q.y, x0 + (ancho * (salen.length - salen.indexOf(x.de))) / (salen.length + 1)) });
      }
      internas(e).forEach((x, n) => { const p = punto(`r:${x.de}`), q = punto(`r:${x.a}`); if (p && q && Math.abs(p.y - q.y) > 1) out.push({ de: x.de, hasta: x.a, interna: true, k: `r${x.de}>${x.a}`, d: camino(p.x, p.y, q.x, q.y, p.x - 8 - (n % 4) * 6) }); });
      trazar((y) => (JSON.stringify(y) === JSON.stringify(out) ? y : out));
    };
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(medir);
    ro.observe(c); c.querySelectorAll(".nodo").forEach((n) => ro.observe(n));
    return () => ro.disconnect();
  }, [e, visibles]);
  return lineas;
}

const GRANDE = 16; // desde aquí hacen falta un buscador y ver solo una parte
export function Mapa({ e, orden, sel, acciones: a }) {
  const [texto, buscar] = useSesion("mapa.texto", ""), [solo, verSolo] = useSesion("mapa.solo", false, true), grande = e.variables.length + e.indicadores.length > GRANDE;
  const vista = grande ? vistaDelMapa(e, texto, sel, solo) : null, visibles = vista ? [...vista.variables, "/", ...vista.indicadores].join() : "", ve = (v) => !vista || vista.variables.has(v.id);
  const [plegadas, plegar] = useSesion("mapa.secciones", {}, true), cerradas = vista ? new Set() : seccionesContraidas(e, plegadas, grande, sel), todas = (e.secciones ?? []).filter((s) => e.variables.some((v) => v.seccion === s.id)).map((s) => s.id);
  const contraer = (ids, si) => { if (si && sel?.tipo === "v" && ids.includes(variableDe(e, sel.id)?.seccion)) a.elegir(null); plegar({ ...plegadas, ...Object.fromEntries(ids.map((id) => [id, si])) }); };
  const caja = useRef(null), lineas = useLineas(caja, e, `${visibles}|${[...cerradas]}`), [marcada, conectar] = useState(null), conectando = e.variables.some((v) => v.id === marcada) ? marcada : null, u = usos(e, false), entre = internas(e);
  // Lo que se acaba de añadir puede quedar fuera de la ventana
  const ids = [...e.variables, ...e.indicadores].map((x) => x.id), vistos = useRef(new Set(ids));
  useEffect(() => { if (sel && !vistos.current.has(sel.id)) caja.current?.querySelector(".nodo--elegido")?.scrollIntoView?.({ block: "nearest" }); vistos.current = new Set(ids); }, [sel?.id, ids.length]);
  const soltar = (id, destino) => { conectar(null); const [t, d, lugar] = destino.split(":"); if (t === "i") a.conectar(id, d, lugar || undefined, "mapa"); else if (d !== id) (esFecha(variableDe(e, d)) && esFecha(variableDe(e, id)) ? a.tiempoEntre : esTotal(variableDe(e, d)) ? a.sumar : esConteo(variableDe(e, d)) ? a.contar : a.saltar)(d, id); };
  const [arrastre, empezar] = useArrastre(soltar), activo = conectando ?? arrastre?.id, elegido = sel?.tipo === "i" ? e.indicadores.find((i) => i.id === sel.id) : null;

  // Con algo elegido, lo que no se relaciona se atenúa
  const foco = new Set(elegido ? variablesDe(elegido) : []);
  for (const id of foco) for (const x of entre) if (x.a === id) foco.add(x.de);
  const viva = (l) => !sel || (elegido ? l.ind === sel.id || (l.interna && foco.has(l.hasta)) : l.de === sel.id || l.hasta === sel.id);
  const vecina = (v) => v.id === sel.id || entre.some((l) => (l.de === sel.id && l.a === v.id) || (l.a === sel.id && l.de === v.id));
  const usa = (i) => { const vs = variablesDe(i); return vs.includes(sel.id) || entre.some((l) => l.de === sel.id && vs.includes(l.a)); };
  const o = arrastre && caja.current?.getBoundingClientRect(), p = arrastre && caja.current?.querySelector(`[data-punto="v:${arrastre.id}"]`)?.getBoundingClientRect();
  const detalle = (v, sinUso) => (v.clase === "calculada" ? formula(e, v) : v.clase === "codigo" ? (v.auto ? "Automático" : v.enlaza ? relacionaCon(e, v) : "Identificación") : v.resume ? resumenEnTexto(e, v) : sinUso && !v.conserva ? "Fuera del formulario" : [conOpciones(v) ? `${v.opciones.length} opciones` : esFecha(v) ? "Fecha" : `${v.minimo ?? "?"} a ${v.maximo ?? "?"}`, v.cruce && "cruce", v.si && "con condición"].filter(Boolean).join(", "));

  const deBase = (b) => <Fragment key={b.id}><li className="mapa__seccion"><span>{b.nombre}</span><small>base relacionada</small></li>{e.variables.filter((v) => v.base === b.id && ve(v)).map(nodo)}</Fragment>;
  const nodo = (v) => {
    const I = iconoDe(v), sinUso = !u.get(v.id).length, este = sel?.tipo === "v" && sel.id === v.id, admite = v.clase !== "codigo" && (v.clase !== "calculada" || esConteo(v) || esTotal(v));
    return <li key={v.id} className={cx("nodo nodo--variable", sinUso && !v.conserva && "nodo--suelto", sel && !(elegido ? foco.has(v.id) : vecina(v)) && "nodo--tenue", este && "nodo--elegido", arrastre?.sobre === `v:${v.id}` && arrastre.id !== v.id && "nodo--destino")} data-soltar={admite ? `v:${v.id}` : undefined} onContextMenu={conMenu(() => v.clase === "codigo" ? [] : [{ texto: "Editar", icono: PencilLine, hacer: () => a.elegir({ tipo: "v", id: v.id }) }, !v.base && { texto: "Duplicar", icono: Copy, hacer: () => a.duplicarVariable(v.id) }, "-", { texto: "Quitar", icono: Trash2, hacer: () => a.retirarVariable(v) }])}>
      <span className="punta punta--relacion" data-punto={`r:${v.id}`} />
      <button type="button" className="nodo__cuerpo" aria-pressed={este} onPointerDown={v.clase === "codigo" ? undefined : empezar(v.id)} onClick={() => a.elegir(este ? null : { tipo: "v", id: v.id })}><I size={16} aria-hidden /><span>{v.nombre || v.pregunta || "Variable sin nombre"}<small>{detalle(v, sinUso)}</small><Marca e={e} clase="variables" id={v.id} /></span></button>
      {v.enlaza && <span className="punta punta--seccion" data-punto={`v:${v.id}`} />}{v.clase !== "codigo" && <button type="button" className={cx("puerto", activo === v.id && "puerto--activo")} data-punto={`v:${v.id}`} aria-label={`Unir ${nombreVariable(v)} a un indicador`} title="Arrastra hasta un indicador, o pulsa y elige" aria-pressed={conectando === v.id} onPointerDown={empezar(v.id)} onClick={() => conectar(conectando === v.id ? null : v.id)} />}
    </li>;
  };
  const cabeza = ({ seccion: s, variables }) => {
    const n = nombreSeccion(s), con = variables.filter((v) => u.get(v.id).length).length, total = contar(variables.length, "variable", "variables"), cerrada = cerradas.has(s.id), I = cerrada ? ChevronRight : ChevronDown, relacion = <span className="punta punta--relacion" data-punto={`r:s:${s.id}`} />;
    if (vista) return <li className="mapa__seccion">{relacion}{n}{s.si && <small>con condición</small>}</li>;
    const boton = <button type="button" className={cerrada ? "nodo__cuerpo" : "mapa__plegar"} aria-expanded={!cerrada} title={cerrada ? "Expandir" : "Contraer"} onClick={() => contraer([s.id], !cerrada)}><I size={16} aria-hidden /><span>{n}{cerrada ? <small>{con === variables.length ? total : con ? `${total}, ${con} con uso` : `${total} sin uso`}</small> : s.si && <small>con condición</small>}</span></button>;
    return cerrada ? <li className={cx("nodo nodo--seccion", !con && "nodo--suelto", sel && !variables.some((v) => (elegido ? foco.has(v.id) : vecina(v))) && "nodo--tenue")}>{relacion}{boton}{con > 0 && <span className="punta punta--seccion" data-punto={`v:s:${s.id}`} />}</li> : <li className="mapa__seccion">{relacion}{boton}</li>;
  };
  const toma = (i, c, en, une) => <div key={c.id} className="toma"><span className={cx("punta", en === "base" && "punta--base")} data-punto={`c:${c.id}`} />{une && <span className="union">{une}</span>}<span>{en === "base" ? "Solo si " : ""}{nombreVariable(variableDe(e, c.v))}</span><RanuraRespuesta e={e} c={c} abierta={a.abrir === `mapa:${c.id}`} alCerrar={a.yaAbierta} alCambiar={(x) => a.condicion(i.id, en, x)} alQuitar={() => a.quitar(i.id, en, c.id)} /></div>;
  const numerica = (i, en, t) => <div className="toma"><span className="punta" data-punto={`c:${i.id}:${en}`} /><span>{t}</span>{i[en] ? <b>{nombreVariable(variableDe(e, i[en]))}</b> : <ElegirVariable e={e} i={i} lugar={en} rotulo="Variable numérica" vacio="elegir variable" donde="mapa" acciones={a} />}</div>;
  const tarjeta = (i) => {
    const este = elegido === i, texto = conectando && nombreVariable(variableDe(e, conectando));
    return <li key={i.id} className={cx("nodo nodo--indicador", sel && !(elegido ? este : usa(i)) && !activo && "nodo--tenue", este && "nodo--elegido", activo && "nodo--espera", arrastre?.sobre?.startsWith(`i:${i.id}`) && "nodo--destino")} data-soltar={`i:${i.id}`} onClick={(x) => !x.currentTarget.contains(x.target) || x.target.closest("button, input, select, label") || a.elegir(este ? null : { tipo: "i", id: i.id })} onContextMenu={conMenu(() => [{ texto: "Editar", icono: PencilLine, hacer: () => a.elegir({ tipo: "i", id: i.id }) }, { texto: "Duplicar", icono: Copy, hacer: () => a.duplicarIndicador(i.id) }, "-", { texto: "Quitar", icono: Trash2, hacer: () => a.retirarIndicador(i) }])}>
      {conectando && <button type="button" className="nodo__recibir" aria-label={`Unir ${texto} a ${nombreIndicador(i)}`} onClick={() => soltar(conectando, `i:${i.id}`)} />}
      <button type="button" className="nodo__titulo" aria-pressed={este} onClick={() => a.elegir(este ? null : { tipo: "i", id: i.id })}>{nombreIndicador(i)}<Marca e={e} clase="indicadores" id={i.id} /></button>
      {porCondiciones(i) && !i.cond.length && <div className="toma">{sinRepetir(i) && <span className="punta" data-punto={`c:${i.id}:distintos`} />}<span>{i.tipo === "conteo" ? `Número de ${loQueCuenta(e, i)}${sinRepetir(i) ? ", sin repetir" : ""}` : `${e.varios.charAt(0).toUpperCase() + e.varios.slice(1)} donde`}</span><ElegirVariable e={e} i={i} lugar="cond" rotulo="Primera condición" vacio={i.tipo === "conteo" ? "Solo algunos" : "elegir variable"} clase={i.tipo === "conteo" ? "ranura--mas" : ""} donde="mapa" acciones={a} /></div>}
      {porCondiciones(i) ? i.cond.map((c, k) => <div key={c.id}>{k === 0 && i.une === "minimo" && <p className="toma toma--minimo">Al menos {i.cuantas} de {i.cond.length}</p>}{toma(i, c, "cond", k > 0 && i.une !== "minimo" && (i.une === "todas" ? "y" : "o"))}</div>) : <>{numerica(i, "num", i.tipo === "promedio" ? `${i.mediana ? "Mediana" : "Promedio"} de` : i.pct ? "Porcentaje que representa" : i.tipo === "suma" ? "Suma de" : "Total de")}{i.tipo === "razon" && numerica(i, "den", `${i.pct ? "en" : "entre"} el total de`)}</>}
      {i.base.map((c) => toma(i, c, "base"))}
      {activo && <span className="nodo__base" data-soltar={`i:${i.id}:base`}>{conectando ? <button type="button" onClick={() => soltar(conectando, `i:${i.id}:base`)}>Usar como límite de la base</button> : "Soltar aquí como límite de la base"}</span>}
      <Cuanto e={e} i={i} orden={orden} conBarra />
    </li>;
  };
  return <section className="lienzo" aria-label="Mapa de variables e indicadores" onKeyDown={(x) => { if (x.key === "Escape" && conectando) { x.stopPropagation(); conectar(null); } }}>
    {conectando && <div className="guia" role="status"><span>Elige el indicador que usará "{nombreVariable(variableDe(e, conectando))}"</span><Boton tipo="emergente" onClick={() => conectar(null)}>Cancelar</Boton></div>}
    {grande && <div className="mapa__barra"><label className="buscar"><Search size={16} aria-hidden /><input type="search" aria-label="Buscar en el mapa" placeholder="Buscar variable o indicador" value={texto} onChange={(x) => buscar(x.target.value)} /></label>
      <label className="casilla"><input type="checkbox" checked={solo} onChange={(x) => verSolo(x.target.checked)} /><span>Solo lo relacionado con lo elegido</span></label>
      {!vista && todas.length > 1 && <Boton tipo="enlace" onClick={() => contraer(todas, cerradas.size < todas.length)}>{cerradas.size < todas.length ? "Contraer secciones" : "Expandir secciones"}</Boton>}</div>}
    {vista?.encontrados === 0 && <p className="mapa__nada">Nada coincide con "{texto}". <Boton tipo="enlace" onClick={() => buscar("")}>Quitar búsqueda</Boton></p>}
    <div ref={caja} className="mapa">
      <svg className="mapa__lineas" aria-hidden>{[...lineas].sort((x, y) => viva(x) - viva(y)).map((l) => <path key={l.k} d={l.d} className={cx(!viva(l) && "apagada", l.base && "base", l.interna && "interna", sel && viva(l) && "encendida")} />)}</svg>
      {arrastre && p && <svg className="mapa__lineas mapa__lineas--encima" aria-hidden><path className="encendida" d={`M${p.left + p.width / 2 - o.left} ${p.top + p.height / 2 - o.top}L${arrastre.x - o.left} ${arrastre.y - o.top}`} /></svg>}
      <div className="mapa__variables" data-ayuda="variables"><header><h2>Preguntas</h2><NuevaVariable e={e} a={a} texto="Pregunta" /></header><ul>{bloques(e, e.variables.filter((v) => !v.base && ve(v))).map((b) => <Fragment key={b.seccion?.id ?? b.variables[0].id}>
        {b.seccion && cabeza(b)}{!cerradas.has(b.seccion?.id) && b.variables.map(nodo)}</Fragment>)}{(e.bases ?? []).map(deBase)}</ul></div>
      <div className="mapa__indicadores" data-ayuda="indicadores"><header><h2>Indicadores</h2><NuevoIndicador e={e} orden={orden} a={a} /></header><ul>{e.indicadores.filter((i) => !vista || conectando || vista.indicadores.has(i.id)).map(tarjeta)}</ul>{!vista && <><IndicadoresSinVariables e={e} /><VariablesSinUso e={e} orden={orden} alCrear={(id) => a.elegir({ tipo: "i", id })} /></>}</div>
    </div>
    {sinPreguntas(e) && <Inicio e={e} a={a} />}
  </section>;
}

/** Un estudio nuevo: solo el código, la fecha que ya viene puesta y ningún indicador con contenido. */
const sinPreguntas = (e) => e.variables.every((v) => v.clase === "codigo" || v.id === e.fecha), sinEmpezar = (e) => sinPreguntas(e) && e.indicadores.every(sinContenido);
/** Formas de empezar cuando el mapa está vacío. Se retira con la primera variable. */
function Inicio({ e, a }) {
  const [archivo, abrir] = useState(null), [matriz, traer] = useState(false);
  if (archivo) return <PreguntasLeidas key={archivo.archivo} e={e} {...archivo} cerrar={() => abrir(null)} />;
  // Con los indicadores ya escritos faltan sus preguntas
  if (!sinEmpezar(e)) return <section className="inicio-mapa" aria-labelledby="inicio-mapa"><header><h2 id="inicio-mapa">Preguntas del formulario</h2><TraerPreguntas e={e} alLeer={abrir} /></header></section>;
  return <section className="inicio-mapa" aria-labelledby="inicio-mapa"><header><h2 id="inicio-mapa">Indicadores modelo</h2><div className="botones"><Boton icono={ListChecks} onClick={() => traer(true)}>Traer indicadores</Boton><TraerPreguntas e={e} alLeer={abrir} /></div></header>{matriz && <TraerIndicadores e={e} alCerrar={() => traer(false)} />}
    <ul>{MODELOS.map((m) => <li key={m.id}><button type="button" onClick={() => a.modelo(m.id)}><b>{m.nombre}</b><small>{m.detalle}</small></button></li>)}</ul></section>;
}
