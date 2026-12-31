// Prueba de llenado: el formulario como lo verá quien registra, y lo que haría ese registro en cada indicador. No guarda nada.
import { Fragment, useEffect, useRef, useState } from "react";
import { Check, CircleAlert, Dices, Plus, Star } from "lucide-react";
import { pideControl, sinContestar } from "../../../dominio/medicion/armar.js";
import { citasSinLugar, conCitas, nombreCitado } from "../../../dominio/medicion/citas.js";
import { CONTROLES, consentimientoDe, controlesDe, enSuLugar, TOMA_EL_TELEFONO } from "../../../dominio/medicion/control.js";
import { campoDe, laQuePide, preguntaDe } from "../../../dominio/medicion/especificar.js";
import { aDato, admite, baseQueUsa, condicionesDe, deOtraBase, enLista, esAuto, esFecha, nombreIndicador, nombreSeccion, nombreVariable, porCondiciones, reglaNumero, usos, variableDe } from "../../../dominio/medicion/estandar.js";
import { resultadosDePrueba } from "../../../dominio/medicion/comienzo.js";
import { deSerie } from "../../../dominio/medicion/fechas.js";
import { casosEnTexto } from "../../../dominio/medicion/indicador.js";
import { corresponde, papelEnTexto } from "../../../dominio/medicion/evaluar.js";
import { formaDe } from "../../../dominio/medicion/formas.js";
import { enIdioma } from "../../../dominio/medicion/idiomas.js";
import { opcionesPara } from "../../../dominio/medicion/listas.js";
import { coherente, enRegla, mensajeDe, vigentes } from "../../../dominio/medicion/reglas.js";
import { conResumenes } from "../../../dominio/medicion/repeticiones.js";
import { registroSimulado } from "../../../dominio/medicion/simulacro.js";
import { ayudaDe, bloques, enTabla, LISTA_LARGA } from "../../../dominio/medicion/xlsform.js";
import { useSesion } from "../../../estado/sesion.js";
import { contar, hoyIso } from "../../../textos/formatos.js";
import { Boton, CampoFecha, CampoNumero, cx } from "../../../ui/piezas.jsx";
import { conUnidad } from "../../../ui/rango.jsx";
import { Varias } from "../../../ui/varias.jsx";
import { EnTelefono } from "./control.jsx";
import { VerEnIdioma } from "./idiomas.jsx";
import { RepartoDe } from "../reparto.jsx";
import { RepetidasEnTelefono } from "./repetir.jsx";
import { useExamen } from "./simulacro.jsx";

/** Una respuesta como se lee en el formulario: de una opción, su texto. */
const decir = (e, id, x) => { const v = [...e.variables, ...(e.repeticiones ?? []).flatMap((r) => r.preguntas)].find((y) => y.id === id); return v?.clase === "opciones" ? v.opciones.find((o) => o.valor === x)?.rotulo ?? String(x) : String(x); };
/** @param sel lo elegido al armar: queda a la vista y resaltado */
export function Prueba({ e, sel }) {
  const u = usos(e), dentro = e.variables.filter((v) => !deOtraBase(e, v) && u.get(v.id).length), [crudas, guardar] = useSesion("formulario.prueba", {}), r = conResumenes(e, crudas), [idioma, enCual] = useSesion("formulario.verEn", ""), ei = enIdioma(e, idioma);
  // Una cita muestra lo que ya se respondió, como en Kobo
  const et = conCitas(ei, (id) => (r[id] === undefined || r[id] === "" ? nombreCitado(ei, id) : decir(ei, id, r[id]))), sinLugar = citasSinLugar(e), elegida = sel?.tipo === "v" || sel?.tipo === "c" ? sel.id : null, caja = useRef(null);
  const [revisada, revisar] = useState(false), registroDe = registro(e, r), toca = (v) => v.clase !== "calculada" && !v.resume && !esAuto(v) && (!condicionesDe(e, v).length || corresponde(e, registroDe, v) === true), a = aLaVista(e, dentro, r, toca), faltan = sinContestar(e, r, new Set(a.map((x) => x.id))), alTomar = a.filter((c) => TOMA_EL_TELEFONO.has(c.clase) && pideControl(c)).map((c) => c.pregunta || CONTROLES[c.clase].nombre);
  useEffect(() => { if (elegida) caja.current?.querySelector(`[data-llenado="${elegida}"]`)?.scrollIntoView?.({ block: "center" }); }, []);
  // Los registros de prueba solo sirven mientras el formulario no cambie. No se guardan en el estudio
  const forma = JSON.stringify(dentro.map((v) => [v.id, v.clase, v.opciones?.map((o) => o.valor)])), [probados, guardarProbados] = useSesion("formulario.probados", null), filas = probados?.forma === forma ? probados.filas : [], sumar = (l) => guardarProbados({ forma, filas: l }), prueba = e.continuo && !e.bases?.length && !e.repeticiones?.length;
  const registrar = () => { if (faltan.length || dentro.some((v) => typeof r[v.id] === "number" && !admite(v, r[v.id]))) return revisar(true); sumar([...filas, Object.fromEntries(Object.entries(r).map(([id, x]) => [id, esFecha(variableDe(e, id) ?? {}) && typeof x === "number" ? deSerie(x) : x]))]); poner({}); };
  const poner = (x) => { guardar(x); if (!Object.keys(x).length) revisar(false); }, irA = (id) => { const q = caja.current.querySelector(`[data-llenado="${id}"]`); q?.scrollIntoView?.({ block: "center" }); q?.querySelector("input, select")?.focus({ preventScroll: true }); };
  return <div className="llenado" ref={caja}><div>{ei !== e || e.idiomas?.length ? <p className="llenado__idioma"><VerEnIdioma e={e} valor={ei === e ? "" : idioma} alElegir={enCual} rotulo="Idioma de la prueba de llenado" /></p> : null}{sinLugar.length > 0 && <div className="llenado__citas">{sinLugar.map((c) => <p key={`${c.texto} ${c.cita}`}>"{c.texto}" cita una respuesta que no entra al formulario. En su lugar dirá {c.cita}.</p>)}</div>}
    <Telefono e={et} preguntas={dentro.map((v) => variableDe(et, v.id))} r={r} poner={poner} elegida={elegida} faltan={revisada ? faltan.map((x) => x.id) : []} />
    <div className="llenado__fin">{revisada && (faltan.length ? <div className="aviso aviso--medio aviso--lista" role="status"><p><CircleAlert size={16} aria-hidden />{faltan.length === 1 ? "Kobo no dejaría enviar: falta una respuesta obligatoria." : `Kobo no dejaría enviar: faltan ${faltan.length} respuestas obligatorias.`}</p><ul>{faltan.slice(0, 6).map((x) => <li key={x.id}><Boton tipo="enlace" onClick={() => irA(x.id)}>{x.nombre}</Boton></li>)}{faltan.length > 6 && <li>y {contar(faltan.length - 6, "más", "más")}</li>}</ul></div> : <p className="llenado__listo" role="status"><Check size={16} aria-hidden />{alTomar.length ? `Las demás obligatorias están contestadas. En el teléfono falta registrar: ${enLista(alTomar)}.` : [...dentro, ...controlesDe(e)].some((x) => x.obligatoria || pideControl(x)) ? "Las obligatorias están contestadas." : "Ninguna pregunta es obligatoria."}</p>)}<div className="botones">{prueba && <Boton icono={Plus} onClick={registrar}>Registrar {e.uno}</Boton>}<Boton onClick={() => revisar(true)}>Revisar obligatorias</Boton></div></div></div>
    <div className="llenado__lado"><Papeles e={e} r={r} poner={poner} />{prueba && filas.length > 0 && <Resultados e={e} filas={filas} vaciar={() => sumar([])} />}</div></div>;
}

/** Preguntas y datos de control que se muestran, en su orden. Sin aceptar el consentimiento, solo lo que va hasta él. */
function aLaVista(e, dentro, r, toca) {
  const lugar = enSuLugar(e), si = consentimientoDe(e), inicio = lugar("inicio"), de = (al, v) => lugar(al, v?.id).filter((c) => toca({ ...c, seccion: v?.seccion }));
  return si && r[si.id] !== "si" ? inicio.slice(0, inicio.indexOf(si) + 1) : [...inicio.filter(toca), ...dentro.flatMap((v) => [...de("antes", v), ...(toca(v) ? [v] : []), ...de("tras", v)]), ...de("final")];
}
/** Lo obligatorio de los datos de control, para un registro al azar. */
const DE_PRUEBA = { texto: "Respuesta de prueba", fecha: "2026-01-15", hora: "10:00", confirmacion: "OK" }, controlAlAzar = (e) => Object.fromEntries(controlesDe(e).filter((c) => pideControl(c) && (DE_PRUEBA[c.clase] || c.opciones)).map((c) => [c.id, DE_PRUEBA[c.clase] ?? c.opciones[0].valor]));

/** El registro de prueba, con la forma de uno ya llevado al estándar. */
const registro = (e, r) => ({ codigo: "prueba", valores: Object.fromEntries(Object.entries(r).map(([id, x]) => { const v = variableDe(e, id); return [id, v ? aDato(v, x) : x]; })) });
function Telefono({ e, preguntas, r, poner, elegida, faltan }) {
  const lugar = enSuLugar(e), toca = (x) => !condicionesDe(e, x).length || corresponde(e, registro(e, r), x) === true, datos = (al, v) => <EnTelefono lista={lugar(al, v?.id).filter((c) => toca({ ...c, seccion: v?.seccion }))} r={r} responder={responder} faltan={faltan} />;
  const hacen = preguntas.filter((v) => v.clase !== "calculada" && !v.resume && !esAuto(v)), visibles = hacen.filter((v) => (!condicionesDe(e, v).length || corresponde(e, registro(e, r), v) === true)), responder = (id, x) => { const y = { ...r, [id]: x }; for (const v of e.variables) if (v.segun === id && y[v.id] !== undefined) y[v.id] = String(y[v.id]).split(" ").filter((z) => opcionesPara(e, v, y).some((o) => o.valor === z)).join(" ") || undefined; poner(y); }, orden = preguntas.map((v) => v.id);
  const si = consentimientoDe(e), sigue = !si || r[si.id] === "si", inicio = lugar("inicio"), antes = inicio.slice(0, si ? inicio.indexOf(si) + 1 : 0);
  const choca = (v) => vigentes(e).filter((x) => { const [a, b] = enRegla(x); return v.id === (orden.indexOf(a) > orden.indexOf(b) ? a : b) && coherente(e, registro(e, r), x) === false; }); // en Kobo, la restricción va en la segunda de las dos
  return <div className="telefono" role="group" aria-label="Prueba de llenado"><h3>{e.nombre}</h3><EnTelefono lista={antes} r={r} responder={responder} faltan={faltan} />{!sigue && r[si.id] === "no" && <p className="apagado">El formulario termina aquí.</p>}{sigue && <><EnTelefono lista={inicio.filter((c) => !antes.includes(c))} r={r} responder={responder} faltan={faltan} />{bloques(e, hacen).map((b) => <Fragment key={b.seccion?.id ?? b.variables[0].id}>{b.seccion && b.variables.some((v) => visibles.includes(v)) && <h4>{nombreSeccion(b.seccion)}</h4>}{enTabla(e, b.seccion) ? <>{b.variables.some((v) => visibles.includes(v)) && <TablaEnTelefono e={e} l={b.variables.filter((v) => visibles.includes(v))} r={r} responder={responder} elegida={elegida} faltan={faltan} />}{b.variables.map((v) => <Fragment key={v.id}>{datos("antes", v)}{datos("tras", v)}</Fragment>)}</> : b.variables.map((v) => <Fragment key={v.id}>{datos("antes", v)}{visibles.includes(v) && <><fieldset data-llenado={v.id} className={cx(v.id === elegida && "telefono__elegida", faltan.includes(v.id) && "telefono__falta")}><legend>{v.pregunta || "Sin pregunta"}{v.obligatoria && <em title="Obligatoria" aria-label=", obligatoria">*</em>}</legend>{ayudaDe(e, v) && <p className="apagado">{ayudaDe(e, v)}</p>}
    {v.opciones && !opcionesPara(e, v, r).length ? <p className="apagado">Aparecen al responder "{nombreVariable(variableDe(e, v.segun))}".</p> : v.clase === "opciones" && (formaDe(v) === "menu" || (!formaDe(v) && v.opciones.length > LISTA_LARGA)) ? <select aria-label={v.pregunta || nombreVariable(v)} value={r[v.id] ?? ""} onChange={(x) => responder(v.id, x.target.value || undefined)}><option value="">Elegir</option>{opcionesPara(e, v, r).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo || "Sin texto"}</option>)}</select>
      : v.clase === "opciones" ? <div className={cx("telefono__opciones", formaDe(v) && `telefono__opciones--${formaDe(v)}`)}>{opcionesPara(e, v, r).map((o) => <label key={o.valor} className="casilla"><input type="radio" name={`prueba-${v.id}`} checked={r[v.id] === o.valor} onChange={() => responder(v.id, o.valor)} /><span>{o.rotulo || "Sin texto"}</span></label>)}</div>
      : ["barra", "estrellas"].includes(formaDe(v)) ? <Puntuar v={v} valor={r[v.id]} responder={(n) => responder(v.id, n)} />
      : v.clase === "multiple" ? <Varias v={v} ver={opcionesPara(e, v, r)} valor={r[v.id]} alCambiar={(x) => responder(v.id, x)} />
      : esFecha(v) ? <><CampoFecha aria-label={v.pregunta || nombreVariable(v)} valor={r[v.id]} alCambiar={(n) => responder(v.id, n ?? undefined)} />{typeof r[v.id] === "number" && !admite(v, r[v.id]) && <p className="falta">Elige {reglaNumero(v)}.</p>}</>
      : v.clase === "entero" ? <><CampoNumero aria-label={v.pregunta || nombreVariable(v)} valor={r[v.id]} alCambiar={(n) => responder(v.id, n)} unidad={v.unidad} />{typeof r[v.id] === "number" && !admite(v, r[v.id]) && <p className="falta">Escribe {reglaNumero(v)}.</p>}</>
        : <input type="text" aria-label={v.pregunta || nombreVariable(v)} value={r[v.id] ?? ""} onChange={(x) => responder(v.id, x.target.value)} />}{laQuePide(v) && String(r[v.id] ?? "").split(" ").includes(laQuePide(v).valor) && <label className="telefono__cual"><span>{preguntaDe(e, laQuePide(v))}</span><input type="text" value={r[campoDe(e, v)] ?? ""} onChange={(x) => responder(campoDe(e, v), x.target.value)} /></label>}{choca(v).map((x) => <p key={x.id} className="falta">{mensajeDe(e, x)}</p>)}</fieldset><RepetidasEnTelefono e={e} v={v} r={r} responder={responder} /></>}{datos("tras", v)}</Fragment>)}</Fragment>)}{datos("final")}</>}</div>;
}
/** Un número que se elige en una barra o con estrellas. */
function Puntuar({ v, valor, responder }) {
  const n = v.pregunta || nombreVariable(v), hay = typeof valor === "number";
  if (formaDe(v) === "estrellas") return <div className="telefono__estrellas" role="radiogroup" aria-label={n}>{Array.from({ length: v.maximo }, (_, k) => k + 1).map((x) => <label key={x} title={`${x} de ${v.maximo}`}><input type="radio" name={`prueba-${v.id}`} aria-label={`${x} de ${v.maximo}`} checked={valor === x} onChange={() => responder(x)} /><Star size={28} aria-hidden className={cx(hay && x <= valor && "esta")} /></label>)}</div>;
  return <div className="telefono__barra"><input type="range" aria-label={n} min={v.minimo} max={v.maximo} step={1} value={hay ? valor : v.minimo} className={cx(!hay && "sin-valor")} onChange={(x) => responder(Number(x.target.value))} onClick={(x) => responder(Number(x.target.value))} /><p><span>{v.minimo}</span><b>{hay ? valor : "Sin respuesta"}</b><span>{v.maximo}</span></p></div>;
}
/** Preguntas con las mismas respuestas: una columna por respuesta, como las muestra Kobo. */
function TablaEnTelefono({ e, l, r, responder, elegida, faltan }) {
  const ops = l[0].opciones, ayudas = [...new Set(l.map((v) => ayudaDe(e, v)).filter(Boolean))];
  return <div className="telefono__tabla" style={{ "--n": ops.length }}>{ayudas.map((t) => <p key={t} className="apagado">{t}</p>)}<div className="telefono__columnas" aria-hidden>{ops.map((o) => <span key={o.valor}>{o.rotulo || "Sin texto"}</span>)}</div>
    {l.map((v) => <fieldset key={v.id} data-llenado={v.id} className={cx(v.id === elegida && "telefono__elegida", faltan.includes(v.id) && "telefono__falta")}><legend>{v.pregunta || "Sin pregunta"}{v.obligatoria && <em title="Obligatoria" aria-label=", obligatoria">*</em>}</legend><div className="telefono__columnas">{ops.map((o) => <label key={o.valor} title={o.rotulo}><input type="radio" aria-label={o.rotulo} name={`prueba-${v.id}`} checked={r[v.id] === o.valor} onChange={() => responder(v.id, o.valor)} /></label>)}</div></fieldset>)}</div>;
}
/** Lo que se vería con los registros de prueba: el mismo cálculo que tendrán los verdaderos. */
function Resultados({ e, filas, vaciar }) {
  const x = resultadosDePrueba(e, filas, hoyIso());
  return <section className="probados" role="status" aria-label="Resultados de la prueba"><h3>Resultados con {contar(filas.length, `${e.uno} de prueba`, `${e.varios} de prueba`)}</h3>
    {x.indicadores.map(({ vista, cuenta }) => <div key={vista.indicador.id} className="probados__cifra"><h4>{nombreIndicador(vista.indicador)}</h4><b>{conUnidad(vista, vista.indicador, cuenta.cifra)}</b><small>{casosEnTexto(e, vista.indicador, cuenta)}</small></div>)}
    {x.preguntas.map((q) => <div key={q.id} className="probados__cifra"><h4>{q.pregunta}</h4><RepartoDe q={q} breve /></div>)}
    <Boton tipo="enlace" onClick={vaciar}>Vaciar la prueba</Boton></section>;
}
/** Lo que haría este registro en cada indicador. */
function Papeles({ e, r, poner }) {
  const fallas = useExamen(e), simular = (i, hace) => { const x = registroSimulado(e, Math.floor(Math.random() * 1e6), i, hace); if (x) poner({ ...x, ...controlAlAzar(e), ...(consentimientoDe(e) && { [consentimientoDe(e).id]: "si" }) }); };
  return <div className="papeles">{e.indicadores.length > 0 && <h3>Efecto de este registro</h3>}{e.indicadores.length > 0 && <ul>{e.indicadores.map((i) => { const b = baseQueUsa(e, i); if (b) return <li key={i.id}><span>{nombreIndicador(i)}</span><span className="apagado">Depende de {b.nombre}</span></li>; const p = papelEnTexto(e, registro(e, r), i); return <li key={i.id}><span>{nombreIndicador(i)}</span><div className="papeles__fila"><b className={`papel papel--${p.clase}`}>{p.texto}</b>{porCondiciones(i) && p.texto !== "Suma" && p.clase !== "pendiente" && !fallas.some((x) => x.indicador === i.id && /^Ning/.test(x.texto)) && <Boton tipo="enlace" aria-label={`Ver caso que suma en ${nombreIndicador(i)}`} onClick={() => simular(i, "suma")}>Ver caso que suma</Boton>}</div></li>; })}</ul>}{fallas.length > 0 && <div className="aviso aviso--medio aviso--lista"><p>En registros simulados:</p><ul>{fallas.map((x) => <li key={x.texto}>{x.texto}.</li>)}</ul></div>}<div className="botones"><Boton icono={Dices} onClick={() => simular(null)}>Llenar al azar</Boton><Boton tipo="enlace" onClick={() => poner({})}>Vaciar respuestas</Boton></div></div>;
}
