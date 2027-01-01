import { Copy, Filter, PanelRight, PencilLine, Search } from "lucide-react";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { useSesion } from "../../estado/sesion.js";
import { enRegistro, esFecha, esNumero, condicionesDe, faltaEn, nombreIndicador, nombreVariable, preguntasDe, trae, medicionAparte } from "../../dominio/medicion/estandar.js";
import { aportaRegistro, origenDe, papelEnTexto, valorDe, traeRegistro } from "../../dominio/medicion/evaluar.js";
import { mensajeDe } from "../../dominio/medicion/reglas.js";
import { nombreRepeticion, resumenEnTexto } from "../../dominio/medicion/repeticiones.js";
import { ajusteEnTexto } from "../../dominio/medicion/ajustes.js";
import { lugarEnArchivo } from "../../datos/origen.js";
import { ESTADO_REGISTRO, claveCorreccion, estadoRegistro, enPantalla, mostrar, ordenarRegistros, valorDecidido, respuestasDeAdentro } from "../../dominio/medicion/ordenar.js";
import { variablesDeBase, basesDe } from "../../dominio/medicion/bases.js";
import { documentoDe } from "../../dominio/medicion/transcripcion.js";
import { medicionesConDatos } from "../../dominio/medicion/indicador.js";
import { clave, limpio } from "../../dominio/util.js";
import { useRevisor } from "../../estado/persona.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { hayEncima, escribiendo } from "../../ui/atajos.jsx";
import { conMenu, copiar } from "../../ui/contextual.jsx";
import { Varias } from "../../ui/varias.jsx";
import { Boton, Campo, DePersona, Encabezado, Orden, Panel, Resultado, Vacio, cx } from "../../ui/piezas.jsx";

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/; // así la escriben Kobo y Excel: no es un cambio que contar
const TONO = { unido: "bien", estandar: "bien", revisar: "medio", sinDato: "incompleto", apartado: "incompleto" }, TANDA = 70;

export function Base({ estudio: e, orden, elemento, ir }) {
  const abierto = orden.registros.find((r) => r.id === elemento);
  const [filtro, poner] = useSesion("base.filtros", { texto: "", medicion: "", fuente: "", estado: "" }), [porColumna, ordenarPor] = useSesion("base.orden", null), [cuantas, ver] = useState(TANDA);
  const texto = clave(useDeferredValue(filtro.texto)), vars = enRegistro(e).filter((v) => v.clase !== "calculada" && (v.clase !== "codigo" || v.enlaza)), columnas = vars.filter((v) => !v.base).concat(vars.filter((v) => v.base));
  const elegidas = orden.registros.filter((r) => (!filtro.medicion || r.medicion === filtro.medicion) && (!filtro.fuente || r.fuente.id === filtro.fuente) && (!filtro.estado || estadoRegistro(r) === filtro.estado)
    && (!texto || clave([r.codigo, ...Object.values(r.crudo), ...vars.map((v) => mostrar(v, r.valores[v.id]))].join(" ")).includes(texto)));
  const noSuman = elegidas.filter((r) => r.apartado).length;
  const filas = porColumna ? ordenarRegistros(elegidas, enRegistro(e), porColumna) : elegidas;
  const cabeza = (campo, texto, num) => <Orden key={campo} scope="col" className={num ? "num" : undefined} campo={campo} orden={porColumna ?? {}} alOrdenar={() => ordenarPor(porColumna?.campo !== campo ? { campo, sentido: 1 } : porColumna.sentido > 0 ? { campo, sentido: -1 } : null)}>{texto}</Orden>;
  const cambiar = (c) => { poner({ ...filtro, ...c }); ver(TANDA); };
  // Un filtro con una sola posibilidad no separa nada. Se muestra si está puesto, para poder quitarlo
  const lista = (campo, rotulo, todos, ops) => (ops.length > 1 || filtro[campo]) && <select aria-label={rotulo} value={filtro[campo]} onChange={(x) => cambiar({ [campo]: x.target.value })}><option value="">{todos}</option>{ops.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>;
  // Con un registro abierto, las flechas pasan al anterior o al siguiente sin volver a la tabla
  const tabla = useRef(null), k = abierto ? filas.indexOf(abierto) : -1, pasar = (n) => { const r = filas[k + n]; if (!r) return; if (k + n >= cuantas) ver(cuantas + TANDA); ir("base", r.id); };
  useEffect(() => {
    if (k < 0) return; tabla.current?.querySelector(".es-actual")?.scrollIntoView?.({ block: "nearest" });
    const f = (x) => { const n = { ArrowDown: 1, ArrowUp: -1 }[x.key]; if (!n || x.defaultPrevented || x.altKey || x.ctrlKey || x.metaKey || x.shiftKey || escribiendo(x) || x.target.matches?.("input") || hayEncima()) return; x.preventDefault(); pasar(n); };
    addEventListener("keydown", f, true); return () => removeEventListener("keydown", f, true);
  });
  const enFila = (r) => [r.codigo ?? "", ...columnas.map((v) => enPantalla(v, r.valores[v.id]) ?? "")].join("\t");
  const acciones = (r) => [{ texto: "Abrir el registro", icono: PanelRight, hacer: () => ir("base", r.id) }, r.codigo && { texto: "Copiar el código", icono: Copy, hacer: () => copiar(String(r.codigo)) }, { texto: "Copiar la fila", icono: Copy, hacer: () => copiar(enFila(r)) }, "-", { texto: `Ver solo "${r.fuente.nombre}"`, icono: Filter, hacer: () => cambiar({ fuente: r.fuente.id }) }, { texto: `Ver solo "${ESTADO_REGISTRO[estadoRegistro(r)]}"`, icono: Filter, hacer: () => cambiar({ estado: estadoRegistro(r) }) }, Object.values(filtro).some(Boolean) && { texto: "Quitar filtros", hacer: () => cambiar({ texto: "", medicion: "", fuente: "", estado: "" }) }];
  return (
    <div className={cx("vista vista--lista", abierto && "con-panel")}><div className="vista__principal">
      <Encabezado titulo="Registros" detalle={`${contar(filas.length - noSuman, "registro", "registros")}${noSuman ? `, y ${contar(noSuman, "repetido que no suma", "repetidos que no suman")}` : ""}`} />
      <div className="barra">
        <label className="buscar"><Search size={16} aria-hidden /><input type="search" aria-label="Buscar en la base" placeholder="Buscar" value={filtro.texto} onChange={(x) => cambiar({ texto: x.target.value })} /></label>
        {lista("medicion", "Medición", "Medición", medicionesConDatos(e).map((m) => [m.id, m.nombre]))}
        {lista("fuente", "Fuente", "Fuente", e.fuentes.map((f) => [f.id, f.nombre]))}
        {lista("estado", "Estado", "Estado", Object.entries(ESTADO_REGISTRO).filter(([x]) => x === filtro.estado || orden.registros.some((r) => estadoRegistro(r) === x)))}
      </div>
      {!orden.registros.length ? <Vacio titulo="Todavía no hay registros."><Boton onClick={() => ir("fuentes")}>Cargar una fuente</Boton></Vacio>
        : !filas.length ? <Vacio titulo="Ningún registro cumple los filtros."><Boton onClick={() => cambiar({ texto: "", medicion: "", fuente: "", estado: "" })}>Quitar filtros</Boton></Vacio>
          : <div className="tabla-caja" ref={tabla} data-flechas=".fila__nombre" tabIndex={0} role="region" aria-label="Registros"><table className="tabla tabla--apila tabla--base"><thead><tr>{cabeza("codigo", "Código")}{columnas.map((v) => cabeza(v.id, nombreVariable(v), esNumero(v)))}{cabeza("fuente", "Fuente")}{cabeza("estado", "Estado")}</tr></thead><tbody>
            {filas.slice(0, cuantas).map((r) => <tr key={r.id} className={cx("fila", r === abierto && "es-actual")} onClick={() => ir("base", r.id)} onContextMenu={conMenu(() => acciones(r))}><td><button type="button" className="fila__nombre" aria-current={r === abierto || undefined}>{r.codigo ?? "Sin código"}</button>{r.grupo && <small>{r.grupo}</small>}</td>
              {columnas.map((v) => { if (v.base) return <td key={v.id} data-r={nombreVariable(v)} className={cx("es-secundario", esNumero(v) && "num")}><DeBase v={v} r={r} /></td>; const noVa = condicionesDe(e, v).length > 0 && valorDe(e, r, v.id).estado === "no", decision = e.valores[origenDe(r, v.id).claves[v.id]], pide = r.valores[v.id] == null && traeRegistro(r, v.id) && !decision && !noVa && !r.apartado; return <td key={v.id} data-r={nombreVariable(v)} className={cx(!pide && "es-secundario", esNumero(v) && "num") || undefined}><Valor v={v} r={r} noVa={noVa} decision={decision} /></td>; })}
              <td className="base__fuente">{fuentesDe(r).join(" y ")}<small>{medicionAparte(r.medicion)}</small></td><td className="base__estado"><Resultado r={{ tono: TONO[estadoRegistro(r)], nombre: ESTADO_REGISTRO[estadoRegistro(r)] }} /></td></tr>)}
          </tbody></table>{filas.length > cuantas && <div className="botones mas"><Boton onClick={() => ver(cuantas + TANDA)}>Mostrar {Math.min(TANDA, filas.length - cuantas)} más</Boton></div>}</div>}
    </div>{abierto && <Registro key={abierto.id} r={abierto} e={e} orden={orden} ir={ir} />}</div>
  );
}

/** Las fuentes de donde salen los datos de un registro. */
const fuentesDe = (r) => [...new Set([r, ...Object.values(r.aportes ?? {})].map((x) => x.fuente.nombre))];

/** Lo que otra base dice del registro. Se corrige en esa base, no aquí. */
const DeBase = ({ v, r }) => { const p = r.relacion?.[v.base], t = enPantalla(v, r.valores[v.id]), crudo = p && limpio(p.crudo?.[v.id]); return t ? <>{t}</> : <><span className="apagado">{!p ? "Sin encontrar" : p.abiertas?.has(v.id) ? "Por revisar" : "Sin dato"}</span>{crudo && <small>Llegó como "{crudo}"</small>}</>; };

/** Varias respuestas separadas con otro signo son las mismas respuestas. */
const mismas = (v, a, b) => clave(a) === clave(b) || (v.clase === "multiple" && clave(a.replace(/[;|]/g, ",")).replace(/\s*,\s*/g, ",") === clave(b).replace(/\s*,\s*/g, ","));
/** Lo que llegó y lo que quedó dicen lo mismo: no hace falta mostrarlo dos veces. */
const sinCambio = (v, crudo, final, valor) => (esFecha(v) && FECHA_ISO.test(crudo)) || mismas(v, crudo, final) || clave(crudo) === clave(valor);

function Valor({ v, r, decision, noVa }) {
  const crudo = limpio(origenDe(r, v.id).crudo[v.id]), final = enPantalla(v, r.valores[v.id]);
  if (noVa) return <><span className="apagado">No corresponde</span>{crudo && <small>Llegó como "{crudo}"</small>}</>;
  if (!final) return <><span className="apagado">{decision ? "Sin dato" : traeRegistro(r, v.id) ? "Por revisar" : "No lo trae la fuente"}</span>{crudo && <small>Llegó como "{crudo}"</small>}</>;
  return <>{decision ? <DePersona title={`${decision.autor}: ${decision.motivo}`}>{final}</DePersona> : final}{!sinCambio(v, crudo, final, r.valores[v.id]) && <small>Llegó como "{crudo}"</small>}</>;
}

/** Dónde está un registro en el archivo que llegó. */
const enArchivo = (r) => { const l = lugarEnArchivo(r.fuente, r.fila); return l ? `Hoja "${l.hoja}", fila ${l.fila}` : `Registro ${r.fila + 1}`; };

/** Un registro completo: lo que llegó, lo que quedó en el estándar, quién lo decidió y el mismo caso en otras fuentes. */
function Registro({ r, e, orden, ir }) {
  const otros = r.codigo ? orden.registros.filter((x) => x !== r && x.codigo === r.codigo) : [], preguntas = preguntasDe(e), p = preguntas.filter((v) => v.clase !== "codigo"), indicadores = r.apartado ? [] : e.indicadores.filter((i) => !faltaEn(e, i) && aportaRegistro(e, r, i));
  return (
    <Panel id={r.id} titulo={r.codigo ?? "Sin código"} detalle={[medicionAparte(r.medicion), r.grupo, fuentesDe(r).join(" y "), documentoDe(r)].filter(Boolean).join(", ")} alCerrar={() => ir("base")}>
      <Resultado r={{ tono: TONO[estadoRegistro(r)], nombre: ESTADO_REGISTRO[estadoRegistro(r)] }} />
      <dl className="pares">{[r, ...new Set(Object.values(r.aportes ?? {}))].filter((x) => x.fuente.archivo).map((x) => <div key={x.id}><dt>{x.fuente.archivo}</dt><dd>{enArchivo(x)}</dd></div>)}</dl>
      {r.contradice?.map((x) => <p key={x.clave} className={x.decision ? "apagado" : "falta"}>{mensajeDe(e, x.regla)}{x.decision && ` ${x.decision.autor} mantuvo las dos respuestas: ${x.decision.motivo}`}</p>)}
      <ul className="lista registro">{preguntas.map((v) => <Celda key={v.id} v={v} r={r} e={e} />)}</ul>
      {[r, ...new Set(Object.values(r.aportes ?? {}))].flatMap((x) => respuestasDeAdentro(e, x)).map((t, k) => <DeCadaUno key={k} t={t} />)}
      {basesDe(e).map((b) => { const p = r.relacion?.[b.id]; return <section key={b.id}><h3>{b.nombre}{p && `: ${p.codigo}`}</h3>{p ? <><dl className="pares">{variablesDeBase(e, b).map((v) => <div key={v.id}><dt>{nombreVariable(v)}</dt><dd><DeBase v={v} r={r} /></dd></div>)}</dl><p className="apagado">De "{p.fuente.nombre}"</p></> : <p className="apagado">{r.valores[b.liga] == null ? "El registro no trae el código." : `"${r.valores[b.liga]}" no está en ${b.nombre}.`}</p>}</section>; })}
      {indicadores.length > 0 && <section className="papeles papeles--registro"><h3>Efecto en los indicadores</h3><ul>{indicadores.map((i) => { const x = papelEnTexto(e, r, i); return <li key={i.id}><span>{nombreIndicador(i)}</span><b className={`papel papel--${x.clase}`}>{x.texto}</b></li>; })}</ul></section>}
      {otros.length > 0 && <section><h3>Otros registros de {r.codigo}</h3><ul className="lista">{otros.map((x) => <li key={x.id} className="registro__otro"><button type="button" className="fila__nombre" onClick={() => ir("base", x.id)}>{[medicionAparte(x.medicion), x.fuente.nombre].filter(Boolean).join(", ")}</button><small>{p.filter((v) => traeRegistro(x, v.id)).map((v) => `${nombreVariable(v)}: ${enPantalla(v, x.valores[v.id]) || "sin dato"}`).join(". ")}</small></li>)}</ul></section>}
    </Panel>
  );
}

/** Lo que contestó cada integrante, con lo que se decidió. */
function DeCadaUno({ t: { grupo, preguntas, filas } }) {
  const uno = nombreRepeticion(grupo), M = uno.replace(/^./, (x) => x.toUpperCase());
  return <section><h3>Respuestas por {uno}</h3><div className="tabla-caja tabla-caja--libre" tabIndex={0} role="region" aria-label={`Respuestas por ${uno}`}><table className="tabla"><thead><tr><th scope="col">{M}</th>{preguntas.map((p) => <th key={p.id} scope="col">{nombreVariable(p)}</th>)}</tr></thead><tbody>
    {filas.map((f, k) => <tr key={k}><th scope="row">{k + 1}</th>{f.map((x, j) => <td key={j}>{x.estado === "decidido" ? <DePersona title={`Llegó como "${x.crudo}"`}>{x.texto || "Sin dato"}</DePersona> : x.texto || <span className="apagado">{{ vacio: "En blanco", noCorresponde: "No corresponde", estandar: "Sin dato" }[x.estado] ?? "Por revisar"}</span>}{x.estado === "revisar" && <small>Llegó como "{x.crudo}"</small>}</td>)}</tr>)}</tbody></table></div></section>;
}

function Celda({ v, r, e }) {
  const [abierta, abrir] = useState(false), [valor, poner] = useState(""), [motivo, escribir] = useState(""), [error, ponerError] = useState(""), boton = useRef(null);
  const [revisor, nombrar] = useRevisor(e, cambiarEstudio), o = origenDe(r, v.id), crudo = limpio(o.crudo[v.id]), final = enPantalla(v, r.valores[v.id]), clave2 = claveCorreccion(v, r.fuente.id, r.fila), d = e.valores[o.claves[v.id]], corregida = Boolean(e.valores[clave2]), noVa = condicionesDe(e, v).length > 0 && valorDe(e, r, v.id).estado === "no";
  const cerrar = () => { abrir(false); ponerError(""); setTimeout(() => boton.current?.focus(), 0); };
  const falta = !valor ? "Falta el valor" : !motivo.trim() ? "Falta el motivo" : !revisor.trim() ? "Falta la persona que corrige" : "";
  const guardar = () => {
    const x = valor === "sin-dato" ? { valor: null } : valorDecidido(v, valor); if (x.error) return ponerError(x.error);
    cambiarEstudio((s) => ({ valores: { ...s.valores, [clave2]: { valor: x.valor, autor: revisor.trim(), fecha: hoyIso(), motivo: motivo.trim() } } }), `${nombreVariable(v)} de ${r.codigo ?? "un registro sin código"} corregido`);
    cerrar();
  };
  const retirar = () => cambiarEstudio((s) => { const c = { ...s.valores }; delete c[clave2]; return { valores: c }; }, "Corrección retirada");
  return (
    <li className="registro__celda">
      <div className="registro__dato"><div><small>{nombreVariable(v)}</small><b>{noVa ? <span className="apagado">No corresponde</span> : final ? (d ? <DePersona>{final}</DePersona> : final) : <span className="apagado">{d ? "Sin dato" : traeRegistro(r, v.id) ? "Por revisar" : "No lo trae la fuente"}</span>}</b>
        <small>{o.calculadas?.has(v.id) ? `${resumenEnTexto(e, v)}${o !== r ? "," : ""}` : crudo ? (final && !d && sinCambio(v, crudo, final, r.valores[v.id]) ? "" : `Llegó como "${crudo}"`) : o.fuente.columnas[v.id] ? "Llegó en blanco" : trae(o.fuente, v.id) ? "Igual en toda la fuente" : ""}{o !== r && <> en "{o.fuente.nombre}", {enArchivo(o).toLowerCase().replace(/^hoja "[^"]*", /, "")}</>}</small>{crudo && o.fuente.ajustes?.[v.id] && <small>Columna "{o.fuente.columnas[v.id]}", {ajusteEnTexto(o.fuente.ajustes[v.id], o.fuente.columnas[v.id])}</small>}{d && <small>{d.autor}, {fecha(d.fecha)}: {d.motivo}</small>}</div>
        {!abierta && <div className="botones">{corregida && <Boton tipo="enlace" onClick={retirar} aria-label={`Retirar la corrección de ${nombreVariable(v)}`}>Retirar</Boton>}<button type="button" ref={boton} className="boton boton--icono" title="Corregir" aria-label={`Corregir ${nombreVariable(v)}`} onClick={() => { poner(""); escribir(""); abrir(true); }}><PencilLine size={16} aria-hidden /></button></div>}</div>
      {abierta && <form className="registro__correccion" onSubmit={(x) => { x.preventDefault(); if (!falta) guardar(); }}>
        {v.clase === "multiple" ? <Varias v={v} rotulo="Valor correcto" valor={valor} sinDato="sin-dato" error={error} alCambiar={(x) => { poner(x); ponerError(""); }} /> : <Campo rotulo="Valor correcto" error={error}>{(a) => v.opciones ? <select {...a} autoFocus value={valor} onChange={(x) => { poner(x.target.value); ponerError(""); }}><option value="">Elegir</option>{v.opciones.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}<option value="sin-dato">Sin dato</option></select> : <input type={esFecha(v) ? "date" : "text"} {...a} autoFocus value={valor} onChange={(x) => { poner(x.target.value); ponerError(""); }} />}</Campo>}
        <Campo rotulo="Motivo"><input type="text" value={motivo} onChange={(x) => escribir(x.target.value)} /></Campo>
        <Campo rotulo="Persona que corrige"><input type="text" value={revisor} onChange={(x) => nombrar(x.target.value)} /></Campo>
        <div className="botones"><Boton type="submit" tipo="principal" motivo={falta}>Guardar corrección</Boton><Boton onClick={cerrar}>Cancelar</Boton></div>
      </form>}
    </li>
  );
}
