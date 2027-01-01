import { Search } from "lucide-react";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { buscar } from "../dominio/buscar.js";
import { faltaEn, nombreIndicador, nombreVariable, medicionAparte } from "../dominio/medicion/estandar.js";
import { ACCIONES, CASOS, DESTINOS, menuDe } from "../navegacion.js";
import { TECLA_IR } from "../ui/atajos.jsx";
import { cx } from "../ui/piezas.jsx";

const casoDe = (id) => CASOS.find((c) => c.id === id).nombre;
/** Pantallas y acciones de los dos casos, con las del caso abierto primero. Los elementos son solo del caso abierto. */
export function entradasDe({ caso, estudio: e, orden, calculo }) {
  const propias = (l) => [...l.filter((x) => x.caso === caso), ...l.filter((x) => x.caso !== caso)], ajena = (x) => (x.caso === caso ? "" : casoDe(x.caso));
  // Primero las del menú, en su orden y con su tecla. Preguntas y Padrón son partes de una pantalla
  const delMenu = menuDe(caso).flatMap((g) => g.destinos).map((d) => ({ id: `p:${d.id}`, tipo: "Pantalla", texto: d.nombre, detalle: "", alias: DESTINOS.find((x) => x.id === d.id)?.alias ?? [], ir: d.elemento ? [d.vista, d.elemento] : [d.vista], inicial: true, tecla: d.tecla })), ya = new Set(delMenu.map((d) => d.id));
  const pantallas = [...delMenu, ...propias(DESTINOS).filter((d) => d.caso !== caso || !ya.has(`p:${d.id}`)).map((d) => ({ id: `p:${d.id}`, tipo: "Pantalla", texto: d.nombre, detalle: ajena(d), alias: d.alias, ir: [d.id], inicial: d.caso === caso }))];
  const acciones = propias(ACCIONES).map((a, k) => ({ id: `a:${k}`, tipo: "Acción", texto: a.nombre, detalle: ajena(a), alias: a.alias, ir: a.ir, inicial: a.caso === caso }));
  if (caso === "ficha") return [...pantallas, ...acciones, ...(calculo?.productores ?? []).map((p) => ({ id: `r:${p.id}`, tipo: "Caso", texto: p.nombre || "Sin nombre", detalle: p.codigo || "", alias: p.codigo ? [p.codigo] : [], ir: ["resultados", p.id], exacta: true }))];
  return [...pantallas, ...acciones,
    ...e.indicadores.map((i) => ({ id: `i:${i.id}`, tipo: "Indicador", texto: nombreIndicador(i), detalle: "", indicador: i.id, ...(!orden || faltaEn(e, i) ? { ir: ["estandar"], elegido: { tipo: "i", id: i.id } } : { ir: ["indicador"] }) })),
    ...e.variables.map((v) => ({ id: `v:${v.id}`, tipo: "Variable", texto: nombreVariable(v), detalle: v.id, alias: [v.id, v.pregunta ?? ""], ir: ["estandar"], elegido: { tipo: "v", id: v.id } })),
    ...e.fuentes.map((f) => ({ id: `f:${f.id}`, tipo: "Fuente", texto: f.nombre, detalle: medicionAparte(f.medicion), alias: [f.responsable ?? ""], ir: ["fuentes"] })),
    ...(orden?.registros ?? []).map((r) => ({ id: `r:${r.id}`, tipo: "Registro", texto: r.codigo || "Sin código", detalle: [medicionAparte(r.medicion), r.fuente.nombre].filter(Boolean).join(", "), ir: ["base", r.id], exacta: true }))];
}

export function Buscador({ entradas, alElegir, alCerrar }) {
  const caja = useRef(null), lista = useRef(null), id = useId(), [texto, poner] = useState(""), [sel, mover] = useState(0), t = useDeferredValue(texto);
  const { filas, cercanas } = useMemo(() => buscar(entradas, t), [entradas, t]), k = Math.min(sel, filas.length - 1);
  useEffect(() => { const d = caja.current; d.showModal(); return () => d.close(); }, []);
  useEffect(() => { lista.current?.children[k]?.scrollIntoView?.({ block: "nearest" }); }, [k]);
  const tecla = (x) => {
    if (x.key === "ArrowDown" || x.key === "ArrowUp") { x.preventDefault(); if (filas.length) mover((k + (x.key === "ArrowDown" ? 1 : -1) + filas.length) % filas.length); }
    if (x.key === "Enter" && filas[k]) { x.preventDefault(); alElegir(filas[k]); }
  };
  return (
    <dialog ref={caja} className="dialogo buscador" aria-label="Buscador" onCancel={(x) => { x.preventDefault(); alCerrar(); }} onClick={(x) => { if (x.target === caja.current) alCerrar(); }}>
      <div className="buscador__campo"><Search size={18} aria-hidden /><input type="text" role="combobox" autoFocus aria-label="Buscar en Compás" aria-expanded={filas.length > 0} aria-controls={id} aria-autocomplete="list" aria-activedescendant={filas[k] ? `${id}-${k}` : undefined} autoComplete="off" spellCheck={false} placeholder="Pantalla, variable o código" value={texto} onChange={(x) => { poner(x.target.value); mover(0); }} onKeyDown={tecla} />
        <button type="button" className="buscador__cerrar" aria-label="Cerrar" title="Cerrar" onClick={alCerrar}><kbd>Esc</kbd></button></div>
      <p className={cx("buscador__nota", !cercanas && filas.length > 0 && "oculto")} role="status">{!filas.length ? `Nada coincide con "${texto}".` : cercanas ? "Nada coincide. Lo más parecido:" : `${filas.length} resultados`}</p>
      <ul id={id} ref={lista} role="listbox" aria-label="Resultados de la búsqueda">{filas.map((x, i) => <li key={x.id} id={`${id}-${i}`} role="option" aria-selected={i === k} onPointerMove={() => i !== k && mover(i)} onClick={() => alElegir(x)}><b>{x.texto}</b>{x.detalle && <span>{x.detalle}</span>}{x.tecla ? <kbd>{TECLA_IR} {x.tecla}</kbd> : <small>{x.tipo}</small>}</li>)}</ul>
    </dialog>
  );
}
