// Partes que comparten las tres vistas: la frase del indicador, su resultado y el editor de una variable.
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { OPERACIONES, TIPOS, calcular, esNumero, pasos, porCategoria, posiblesSaltos, retirarOpcion, retirarVariable, usos, variable } from "./modelo.js";
import { idDesde } from "../../src/dominio/util.js";
import { Boton, Campo, Menu, Numero, Ranura, RanuraRespuesta, formula } from "./piezas.jsx";

export const dec = (x) => (x === null || x === undefined ? "" : x.toFixed(1));
export const cifra = (i, r) => (r.motivo || r.cifra === null ? "" : i.tipo === "porcentaje" ? `${dec(r.cifra)} %` : dec(r.cifra));
export const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const elegibles = (e, filtro, usadas = []) => e.variables.filter((v) => v.clase !== "codigo" && filtro(v)).map((v) => ({ id: v.id, nombre: v.nombre, detalle: v.clase === "calculada" ? formula(e, v) : v.pregunta, motivo: usadas.includes(v.id) ? "Ya está en la frase" : "" }));

export function Frase({ i, e, acciones: a, grande }) {
  const lugar = (en) => i[en].map((c, k) => <span key={c.id} className="tramo">{k > 0 && (en === "cond" ? <> <Ranura rotulo="Unión de condiciones" texto={i.une === "todas" ? "y" : "o"} clase="ranura--union">{(cerrar) => <Menu valor={i.une} opciones={[{ id: "todas", nombre: "y", detalle: "Se cumplen todas" }, { id: "alguna", nombre: "o", detalle: "Se cumple al menos una" }]} alElegir={(x) => { a.indicador(i.id, { une: x }); cerrar(); }} />}</Ranura> </> : " y ")}
    <b>{variable(e, c.v).nombre}</b> es <RanuraRespuesta e={e} c={c} abierta={a.abrir === `frase:${c.id}`} alCerrar={a.yaAbierta} alCambiar={(x) => a.condicion(i.id, en, x)} alQuitar={() => a.quitar(i.id, en, c.id)} /></span>);
  const mas = (en, rotulo, texto, hueco) => <Ranura rotulo={rotulo} texto="" vacio={texto} clase={hueco ? "" : "ranura--mas"}>{(cerrar) => <Menu opciones={elegibles(e, () => true, i[en].map((c) => c.v))} alElegir={(id) => { cerrar(); a.conectar(id, i.id, en === "base" ? "base" : undefined, "frase"); }} />}</Ranura>;
  const num = (en, rotulo) => <Ranura rotulo={rotulo} texto={variable(e, i[en])?.nombre ?? ""} vacio="elegir variable">{(cerrar) => <Menu valor={i[en]} opciones={elegibles(e, esNumero)} alElegir={(id) => { a.indicador(i.id, { [en]: id }); cerrar(); }} />}</Ranura>;
  const tipo = <Ranura rotulo="Tipo de cuenta" texto={{ porcentaje: `Porcentaje de ${e.varios}`, promedio: "Promedio", razon: "Total" }[i.tipo]} clase="ranura--tipo">{(cerrar) => <Menu valor={i.tipo} opciones={TIPOS} alElegir={(x) => { a.indicador(i.id, { tipo: x }); cerrar(); }} />}</Ranura>;
  return <div className={grande ? "frase--grande" : ""}><p className="frase">
    {tipo}{" "}
    {i.tipo === "porcentaje" && <>donde {i.cond.length ? lugar("cond") : mas("cond", "Primera condición", "elegir variable", true)}</>}
    {i.tipo === "promedio" && <>de {num("num", "Variable que se promedia")}</>}
    {i.tipo === "razon" && <>de {num("num", "Total")} entre el total de {num("den", "Divisor")}</>}
    {", "}{i.base.length ? <>solo entre {e.varios} donde {lugar("base")}</> : <>entre todos los {e.varios} con dato</>}.
  </p><p className="frase__mas">{i.tipo === "porcentaje" && i.cond.length > 0 && mas("cond", "Añadir condición", "+ Condición")}{mas("base", "Limitar la base", "+ Límite de la base")}</p></div>;
}

/** Barra de 0 a 100: lo seguro, lo que depende de los datos que faltan y la cifra. */
export function Barra({ r }) {
  return <span className="barra" aria-hidden><i className="barra__si" style={{ width: `${r.minimo}%` }} /><i className="barra__duda" style={{ left: `${r.minimo}%`, width: `${r.maximo - r.minimo}%` }} /><i className="barra__cifra" style={{ left: `${r.cifra}%` }} /></span>;
}
export function Cifra({ e, i, corta }) {
  const r = calcular(e, i);
  if (r.motivo) return <p className="pendiente">{r.motivo}</p>;
  if (r.cifra === null) return <p className="pendiente">Sin datos todavía</p>;
  const v = variable(e, i.num), unidad = i.tipo === "porcentaje" ? "" : i.tipo === "promedio" ? v.unidad : `${v.nombre} ÷ ${variable(e, i.den).nombre}`;
  return <div className="cifra"><strong>{cifra(i, r)}</strong><span>{i.tipo === "porcentaje" ? `${r.si} de ${r.conDato} ${e.varios}` : `${corta ? "" : `${unidad}, `}${contar(r.conDato, e.uno, e.varios)}`}</span></div>;
}
export function Resultado({ e, i }) {
  const cruces = e.variables.filter((v) => v.cruce && v.clase === "opciones"), [elegido, elegir] = useState(null), cruce = cruces.find((v) => v.id === elegido) ?? cruces[0];
  const r = calcular(e, i), p = pasos(e, i);
  if (r.motivo || r.cifra === null) return <div className="resultado"><Cifra e={e} i={i} /></div>;
  const pc = i.tipo === "porcentaje", u = pc ? " %" : "", filas = cruce ? porCategoria(e, i, cruce.id) : [], tope = pc ? 100 : Math.max(...filas.map((f) => f.cifra ?? 0), 0.001);
  return <div className="resultado">
    <Cifra e={e} i={i} />{pc && <Barra r={r} />}
    {r.sinDato > 0 && <p className="nota">{contar(r.sinDato, `${e.uno} sin dato`, `${e.varios} sin dato`)}. {r.minimo === null || r.maximo === null ? "No se puede acotar la cifra." : `La cifra quedaría entre ${dec(r.minimo)}${u} y ${dec(r.maximo)}${u}.`}</p>}
    {p.length > 0 && <section><h3>Cuenta por pasos</h3><ol className="pasos">{p.map((x, k) => <li key={k} className={x.suma ? "pasos--suma" : ""}><span>{x.texto}</span><b>{x.n}</b><i style={{ width: `${(100 * x.n) / p[0].n}%` }} /></li>)}</ol></section>}
    {cruce && <section><div className="fila"><h3>Por {cruce.nombre.toLowerCase()}</h3>{cruces.length > 1 && <select aria-label="Cruce" value={cruce.id} onChange={(x) => elegir(x.target.value)}>{cruces.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}</select>}</div>
      <ol className="pasos pasos--cruce">{filas.map((f) => <li key={f.nombre}><span>{f.nombre}</span><b>{f.cifra === null ? "Sin dato" : `${dec(f.cifra)}${u}`}<small>{pc ? `${f.si} de ${f.conDato}` : contar(f.conDato, e.uno, e.varios)}</small></b><i style={{ width: `${(100 * (f.cifra ?? 0)) / tope}%` }} /></li>)}</ol></section>}
  </div>;
}

export function EditorIndicador({ e, i, acciones: a }) {
  return <div className="editor">
    <Campo rotulo="Indicador">{(id) => <textarea id={id} rows={2} value={i.nombre} placeholder="Nombre del indicador" onChange={(x) => a.indicador(i.id, { nombre: x.target.value.replace(/\n/g, " ") }, `nombre:${i.id}`)} />}</Campo>
    <Frase e={e} i={i} acciones={a} />
    <Resultado e={e} i={i} />
    <div className="editor__pie"><Boton tipo="enlace" icono={Trash2} onClick={() => a.retirarIndicador(i)}>Retirar indicador</Boton></div>
  </div>;
}

const CLASES = { codigo: "Texto", opciones: "Una opción", entero: "Número entero", calculada: "Calculada" };
export function EditorVariable({ e, v, acciones: a }) {
  const poner = (c, junto) => a.variable(v.id, c, junto && `${junto}:${v.id}`), u = usos(e).get(v.id), saltos = posiblesSaltos(e, v.id), fuente = v.si && variable(e, v.si.v), numericas = e.variables.filter((x) => x.clase === "entero");
  return <div className="editor">
    <Campo rotulo="Variable">{(id) => <input id={id} type="text" value={v.nombre} onChange={(x) => poner({ nombre: x.target.value }, "nombre")} />}</Campo>
    {v.clase === "calculada" ? <p className="frase">Se calcula como {["a", "op", "b"].map((k) => k === "op" ? <Ranura key={k} rotulo="Operación" texto={OPERACIONES[v.op]}>{(cerrar) => <Menu valor={v.op} opciones={Object.entries(OPERACIONES).map(([id, nombre]) => ({ id, nombre }))} alElegir={(op) => { poner({ op }); cerrar(); }} />}</Ranura>
      : <span key={k}> <Ranura rotulo="Variable numérica" texto={variable(e, v[k])?.nombre}>{(cerrar) => <Menu valor={v[k]} opciones={numericas.map((x) => ({ id: x.id, nombre: x.nombre }))} alElegir={(id) => { poner({ [k]: id }); cerrar(); }} />}</Ranura> </span>)}</p>
      : <><Campo rotulo="Pregunta">{(id) => <textarea id={id} rows={2} value={v.pregunta} onChange={(x) => poner({ pregunta: x.target.value.replace(/\n/g, " ") }, "pregunta")} />}</Campo>
        <Campo rotulo="Texto de ayuda">{(id) => <input id={id} type="text" value={v.ayuda} onChange={(x) => poner({ ayuda: x.target.value }, "ayuda")} />}</Campo></>}
    {v.clase === "opciones" && <fieldset><legend>Opciones</legend>{v.opciones.map((o, k) => <div key={o.valor} className="fila"><input type="text" aria-label={`Opción ${k + 1}`} value={o.rotulo} onChange={(x) => poner({ opciones: v.opciones.map((y) => (y === o ? { ...o, rotulo: x.target.value } : y)) }, `opcion${k}`)} /><Boton tipo="icono" aria-label={`Quitar la opción ${o.rotulo || k + 1}`} motivo={v.opciones.length < 3 ? "Hacen falta dos opciones" : ""} onClick={() => a.cambiar((x) => retirarOpcion(x, v.id, o.valor), "Opción retirada")}><Trash2 size={16} aria-hidden /></Boton></div>)}
      <Boton tipo="enlace" icono={Plus} onClick={() => poner({ opciones: [...v.opciones, { valor: idDesde("opcion", v.opciones.map((o) => o.valor)), rotulo: "" }] })}>Añadir opción</Boton></fieldset>}
    {v.clase === "entero" && <div className="fila fila--campos"><Campo rotulo="Mínimo">{(id) => <Numero id={id} valor={v.minimo} alCambiar={(minimo) => poner({ minimo }, "minimo")} />}</Campo><Campo rotulo="Máximo">{(id) => <Numero id={id} valor={v.maximo} alCambiar={(maximo) => poner({ maximo }, "maximo")} />}</Campo><Campo rotulo="Unidad">{(id) => <input id={id} type="text" value={v.unidad} onChange={(x) => poner({ unidad: x.target.value }, "unidad")} />}</Campo></div>}
    {v.clase !== "calculada" && v.clase !== "codigo" && <>
      <p className="frase">Se pregunta <Ranura rotulo="Condición de la pregunta" texto={v.si ? `si ${fuente.nombre}` : "siempre"}>{(cerrar) => <Menu valor={v.si?.v ?? ""} opciones={[{ id: "", nombre: "Siempre" }, ...saltos.map((x) => ({ id: x.id, nombre: `Según ${x.nombre}`, detalle: x.pregunta }))]} alElegir={(id) => { a.variable(v.id, { si: id ? { v: id, vals: v.si?.v === id ? v.si.vals : [] } : null }); cerrar(); }} />}</Ranura>
        {v.si && <> es <RanuraRespuesta e={e} c={v.si} rotulo={`Respuesta de ${fuente.nombre}`} alCambiar={(si) => poner({ si })} /></>}</p>
      {v.clase === "opciones" && <label className="casilla"><input type="checkbox" checked={Boolean(v.cruce)} onChange={(x) => poner({ cruce: x.target.checked })} /><span>Usar como cruce de resultados</span></label>}</>}
    <section><h3>Usos</h3>{u.length ? <ul className="usos">{u.map((x, k) => <li key={k}>{x.nombre}</li>)}</ul> : <p className="pendiente">Sin uso. No entra al formulario.</p>}</section>
    <p className="nota">{CLASES[v.clase]}, <code>{v.id}</code></p>
    {v.clase !== "codigo" && <div className="editor__pie"><Boton tipo="enlace" icono={Trash2} onClick={() => { a.elegir(null); a.cambiar((x) => retirarVariable(x, v.id), `"${v.nombre}" retirada`); }}>Retirar variable</Boton></div>}
  </div>;
}
