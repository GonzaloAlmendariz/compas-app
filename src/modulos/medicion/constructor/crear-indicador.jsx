// Un indicador nuevo a partir de una pregunta: se elige la pregunta, la cuenta y lo que cuenta, con la cifra a la vista desde el principio.
import { Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { TODOS, calculables, conPuntaje, cuentasPara, indicadorCon, respuestasAltas } from "../../../dominio/medicion/crear-indicador.js";
import { enDatos } from "../../../dominio/medicion/en-datos.js";
import { SIGNOS, CONTINUO, conIndicador, conOpciones, esNumero, esPct, faltaEn, nombreVariable, unidadDe, variableDe } from "../../../dominio/medicion/estandar.js";
import { calcular, casosEnTexto, medicionesConDatos, rangoEnTexto } from "../../../dominio/medicion/indicador.js";
import { sinContenido } from "../../../dominio/medicion/editar.js";
import { clave } from "../../../dominio/util.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { decimal } from "../../../textos/formatos.js";
import { Boton, Campo, CampoNumero, Dialogo } from "../../../ui/piezas.jsx";
import { conUnidad } from "../../../ui/rango.jsx";
import { enOrden } from "../../../dominio/medicion/en-orden.js";
import { comoSeResponde, iconoDePregunta } from "./paleta.jsx";

const LARGA = 8;
/** @param pregunta la pregunta ya elegida, cuando se llega desde sus resultados */
export function CrearIndicador({ e, orden, pregunta, cerrar, alCrear }) {
  const todas = useMemo(() => calculables(e), [e]), [x, poner] = useState(() => alElegir(e, pregunta ?? null)), [texto, buscar] = useState(""), cambiar = (c) => poner((y) => ({ ...y, ...c }));
  const k = clave(texto), lista = k ? todas.filter((v) => clave(`${v.nombre} ${v.pregunta}`).includes(k)) : todas, v = x.v ? variableDe(e, x.v) : null, cuentas = x.v === null ? [] : cuentasPara(e, x.v), usa = x.cuenta === "porcentaje" || x.cuenta === "conteo";
  const { e: con, calculo } = conPuntaje(e, x), i = x.v === null ? null : indicadorCon(con, { ...x, calculo }), propuesto = i ? indicadorCon(con, { ...x, calculo, nombre: "" }).nombre : "", falta = !i ? "Falta elegir una pregunta" : v && conOpciones(v) && usa && !x.vals.length ? "Falta marcar qué respuestas cuentan" : v && usa && esNumero(v) && x.n === null ? "Falta el número del límite" : (x.cuenta === "parte" || x.cuenta === "razon") && !x.den ? "Falta la otra cantidad" : faltaEn(con, i) || (i.nombre ? "" : "Falta el nombre");
  const guardar = () => { cambiarEstudio((y) => ({ variables: conPuntaje(y, x).e.variables, indicadores: [...y.indicadores.filter((z) => !sinContenido(z)), i] }), calculo && con !== e ? "Indicador añadido, con el cálculo de sus puntos" : "Indicador añadido"); cerrar(); alCrear?.(i.id); };
  const m = orden ? medicionesConDatos(e).at(-1) : null, partes = useMemo(() => (v && m && conOpciones(v) ? enDatos(e, orden, m.id, v) : null), [e, orden, v?.id, m?.id]);
  const { n: numeros } = useMemo(() => enOrden(e, e.variables.filter((y) => !y.base)), [e]), elegir = (id, nombre, detalle, Icono) => <li key={id}><button type="button" aria-pressed={x.v === id} onClick={() => poner(alElegir(e, id))}><Icono size={16} aria-hidden /><span>{numeros.has(id) && `${numeros.get(id)}. `}{nombre}<small>{detalle}</small></span></button></li>;
  return <Dialogo titulo="Indicador nuevo" clase={pregunta ? "crear crear--una" : "crear"} alCerrar={cerrar} acciones={<><Boton onClick={cerrar}>Cancelar</Boton><Boton tipo="principal" motivo={falta} onClick={guardar}>Añadir indicador</Boton></>}>
    {!pregunta && <section className="crear__preguntas" aria-label="Pregunta que se resume"><h3>Pregunta que se resume</h3>
      {todas.length > LARGA && <label className="buscar"><Search size={16} aria-hidden /><input type="search" aria-label="Buscar pregunta" placeholder="Buscar pregunta" value={texto} onChange={(y) => buscar(y.target.value)} /></label>}
      <ul tabIndex={0} aria-label="Preguntas">{!k && elegir(TODOS, "Contar registros", `Número de ${e.varios || "registros"}`, Users)}{lista.map((y) => elegir(y.id, nombreVariable(y), y.nombre && y.pregunta ? y.pregunta : comoSeResponde(y), iconoDePregunta(y)))}{k && !lista.length && <li className="apagado">Nada coincide con "{texto}".</li>}</ul></section>}
    <section className="crear__cuenta" aria-label="Definición del indicador">
      {!i ? <p className="crear__vacio">Elige una pregunta de la lista. Aquí verás qué se puede calcular con ella y la cifra que resulta.</p> : <>
        {v && <h3>{v.pregunta || nombreVariable(v)}</h3>}
        {cuentas.length > 1 && <fieldset className="crear__cuentas"><legend>Qué se calcula</legend>{cuentas.map((c) => <label key={c.id}><input type="radio" name="crear-cuenta" checked={x.cuenta === c.id} onChange={() => cambiar({ cuenta: c.id })} /><span>{c.nombre}<small>{c.detalle}</small></span></label>)}</fieldset>}
        {v && conOpciones(v) && usa && <fieldset className="crear__respuestas"><legend>Respuestas que cuentan</legend>{v.opciones.filter((o) => !o.sinDato).map((o) => { const p = partes?.filas.find((f) => f.valor === o.valor)?.pct ?? null; return <label key={o.valor} className="casilla"><input type="checkbox" checked={x.vals.includes(o.valor)} onChange={(y) => cambiar({ vals: v.opciones.map((z) => z.valor).filter((z) => (z === o.valor ? y.target.checked : x.vals.includes(z))) })} /><span>{o.rotulo || "Sin texto"}</span>{p !== null && <small>{decimal(p)} %</small>}</label>; })}</fieldset>}
        {v && esNumero(v) && usa && <div className="crear__limite"><Campo rotulo="Límite"><CampoNumero valor={x.n} alCambiar={(n) => cambiar({ n: n ?? null })} unidad={v.unidad} /></Campo><Campo rotulo="Cuenta quien tiene"><select value={x.op} onChange={(y) => cambiar({ op: y.target.value })}>{Object.entries(SIGNOS).map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select></Campo></div>}
        {(x.cuenta === "parte" || x.cuenta === "razon") && <Campo rotulo="Entre el total de"><select value={x.den ?? ""} onChange={(y) => cambiar({ den: y.target.value || null })}><option value="">Elegir</option>{todas.filter((y) => esNumero(y) && y.id !== x.v).map((y) => <option key={y.id} value={y.id}>{nombreVariable(y)}</option>)}</select></Campo>}
        <Cifra e={con} orden={orden} m={m} i={i} falta={falta && !i.nombre ? falta : faltaEn(con, i)} />
        <Campo rotulo="Nombre del indicador" nota={x.nombre ? undefined : "Compás lo propone según lo elegido. Puedes escribir otro."}><textarea rows={2} value={x.nombre || propuesto} onChange={(y) => cambiar({ nombre: y.target.value.replace(/\n/g, " ") })} /></Campo>
        <div className="crear__limite"><Campo rotulo="Meta, opcional"><CampoNumero valor={x.meta} maximo={i.tipo === "porcentaje" ? 100 : undefined} alCambiar={(meta) => cambiar({ meta: meta ?? null })} unidad={esPct(i) ? "%" : i.tipo === "razon" ? "" : unidadDe(con, i)} /></Campo>{x.meta !== null && <Campo rotulo="Sentido de la meta"><select value={x.sentido ?? "sube"} onChange={(y) => cambiar({ sentido: y.target.value })}><option value="sube">o más</option><option value="baja">o menos</option></select></Campo>}</div>
      </>}
    </section>
  </Dialogo>;
}

/** Lo elegido al pulsar una pregunta: su cuenta más usada. Se proponen la respuesta "Sí" o las más altas de una escala. */
function alElegir(e, id) {
  const v = id && variableDe(e, id), si = v && conOpciones(v) ? v.opciones.filter((o) => clave(o.rotulo) === "si").map((o) => o.valor) : [];
  const altas = v && !si.length && conOpciones(v) ? respuestasAltas(v) : [];
  return { v: id, cuenta: id === null ? null : cuentasPara(e, id)[0]?.id, vals: si.length ? si : altas, op: ">=", n: null, den: null, nombre: "", meta: null };
}

/** La cifra con los registros ya cargados, mientras se define. */
function Cifra({ e, orden, m, i, falta }) {
  const c = useMemo(() => { if (falta || !m) return null; const w = conIndicador({ ...e, indicadores: [...e.indicadores, i] }, i.id); return { w, ...calcular(w, orden, m.id) }; }, [e, orden, m?.id, falta, JSON.stringify({ ...i, nombre: "", meta: null, cond: i.cond.map(({ id: _, ...y }) => y) })]);
  return <div className="crear__cifra" role="status">{falta ? <p className="apagado">{falta} para ver la cifra.</p> : !m ? <p className="apagado">La cifra aparecerá cuando haya registros.</p> : c.cifra === null ? <p className="apagado">Ningún registro tiene dato para esta cuenta.</p>
    : <><b>{conUnidad(c.w, i, c.cifra)}</b><p>{[m.id !== CONTINUO && m.nombre, /\d$/.test(casosEnTexto(e, i, c)) ? `${casosEnTexto(e, i, c)} ${e.varios}` : casosEnTexto(e, i, c)].filter(Boolean).join(", ")}{rangoEnTexto(i, c) && `. ${rangoEnTexto(i, c)}`}.</p></>}</div>;
}
