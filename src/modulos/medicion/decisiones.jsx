import { useEffect, useMemo, useRef, useState } from "react";
import { useSesion } from "../../estado/sesion.js";
import { Consultas } from "./consultas.jsx";
import { Contradicciones, Mantenidas } from "./coherencia.jsx";
import { esFecha, esPct, identificacion, nombreIndicador, nombreVariable, preguntasDe, unidadDe, trae, medicionAparte, medicionEnFrase } from "../../dominio/medicion/estandar.js";
import { fijadas, motivoFijada } from "../../dominio/medicion/fijados.js";
import { alcance } from "../../dominio/medicion/indicador.js";
import { preguntasYAdentro } from "../../dominio/medicion/repeticiones.js";
import { respuestaNueva, textoNuevo } from "../../dominio/medicion/editar.js";
import { comoTexto, incluyeOtro, juntarIguales, enPantalla, porResolver, valorDecidido } from "../../dominio/medicion/ordenar.js";
import { useRevisor } from "../../estado/persona.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, decimal, fecha, hoyIso } from "../../textos/formatos.js";
import { Segmentado } from "../../ui/segmentado.jsx";
import { codigosParecidos } from "../../dominio/medicion/parecidos.js";
import { PESO } from "../../dominio/medicion/pesos.js";
import { Parecidos } from "./parecidos.jsx";
import { duenoDe, preguntasDeBases } from "../../dominio/medicion/bases.js";
import { Sueltos } from "./sueltos.jsx";
import { Propuestas } from "./propuestas.jsx";
import { CambioDeCifras, useCifrasDeAntes } from "./cambio-de-cifras.jsx";
import { porFuente, soloDe } from "../../dominio/medicion/calidad.js";
import { Varias } from "../../ui/varias.jsx";
import { Boton, Campo, DePersona, Encabezado, Vacio } from "../../ui/piezas.jsx";

const FALTA = { vacio: "Sin respuesta", noReconocido: "No está en el estándar", fueraDeRango: "Fuera de rango" }, TANDA = 60;
const NUEVA = "+nueva", ES_NUEVA = "Respuesta que faltaba en la lista", SIN_DATO = "sin-dato", FALTA_PERSONA = "Escribe quién revisa para guardar decisiones", ORDENES = [{ id: "variable", nombre: "Pregunta" }, { id: "efecto", nombre: "Efecto" }], EN_BLANCO = "La fuente no trae respuesta";
const textoAlcance = (e, x) => (x ? `Efecto en ${e.indicadores.length > 1 ? `"${nombreIndicador(x.indicador)}"` : "la cifra"}: hasta ${`${decimal(x.mueve)} ${esPct(x.indicador) ? "puntos" : x.indicador.tipo !== "razon" ? unidadDe(e, x.indicador) : ""}`.trim()}` : "");

/** externo: la usa el responsable de una fuente en su página de entrega. No ve cuánto mueve cada dato el resultado. */
export function Decisiones({ estudio: e, orden, rev: entera, ir, externo }) {
  const [filtro, filtrar] = useSesion("decisiones.fuente", ""), deFuentes = useMemo(() => (externo ? [] : porFuente(e, entera)), [e, entera]), una = !externo && e.fuentes.find((f) => f.id === filtro), rev = useMemo(() => (una ? soloDe(entera, una.id) : entera), [entera, una]);
  const antes = useCifrasDeAntes(e, orden);
  const [cuantas, ver] = useState(TANDA), [separadas, separar] = useSesion("decisiones.separadas", []);
  const [revisor, nombrar] = useRevisor(e, cambiarEstudio), persona = revisor.trim(), firma = (motivo) => ({ autor: persona, fecha: hoyIso(), motivo });
  const [abiertas, abrir] = useSesion("decisiones.abiertas", false), parecidos = useMemo(() => (externo || una ? [] : codigosParecidos(e, orden)), [orden, e.distintos, una]), total = porResolver(rev) + parecidos.length, hechas = rev.resueltas.length + rev.elegidos.length + rev.mantenidas.length + rev.revisados.length;
  // Sin nombre no hay constancia: el botón lleva al campo que falta
  const nombre = useRef(null), [falta, marcar] = useState(false);
  const conPersona = (f) => (...a) => { if (persona) return f(...a); marcar(true); nombre.current?.focus(); };
  // Al resolver un dato, el foco pasa al siguiente
  const lista = useRef(null), puesto = useRef(null);
  const seguir = () => { puesto.current = [...lista.current.querySelectorAll("[data-pendiente]")].findIndex((x) => x.contains(document.activeElement)); };
  useEffect(() => {
    const i = puesto.current; puesto.current = null; if (i === null || i < 0) return;
    const l = [...lista.current.querySelectorAll("[data-pendiente]")], x = l[Math.min(i, l.length - 1)] ?? lista.current.querySelector(".vacio");
    (x?.querySelector("[data-accion]:not(:disabled)") ?? x)?.focus();
  }, [total]);
  const decidir = (l, valor, motivo) => { seguir(); cambiarEstudio((x) => ({ valores: { ...x.valores, ...Object.fromEntries(l.claves.map((k) => [k, { valor, ...firma(motivo) }])) } }), `${l.crudo ? `"${l.crudo}"` : "En blanco"} queda como ${valor === null ? "sin dato" : `"${enPantalla(l.variable, valor)}"`}${l.claves.length > 1 ? ` en ${contar(l.registros.length, duenoDe(e, l.fuente).uno, duenoDe(e, l.fuente).varios)}` : ""}`); };
  /** La respuesta entra a la lista del estándar y la decisión apunta a ella. Las dos cosas se deshacen juntas. */
  const añadir = (l, texto, motivo) => { seguir(); cambiarEstudio((x) => { const r = respuestaNueva(x, l.variable.id, texto, l.registros); return { variables: r.variables, valores: { ...x.valores, ...Object.fromEntries(l.claves.map((k) => [k, { valor: r.valor, ...firma(motivo) }])) } }; }, `"${texto}" añadida a las respuestas de "${nombreVariable(l.variable)}"`); };
  const aceptar = (l) => { puesto.current = 0; if (l.length === conPropuesta.length) abrir(false); cambiarEstudio((x) => ({ valores: { ...x.valores, ...Object.fromEntries(l.flatMap((y) => y.claves.map((k) => [k, { valor: y.propuesta.valor, ...firma(y.propuesta.motivo) }]))) } }), `${contar(l.length, "propuesta aceptada", "propuestas aceptadas")}`); };
  const elegir = (r, registro, motivo) => { seguir(); cambiarEstudio((x) => ({ repetidos: { ...x.repetidos, [r.clave]: { registro, ...firma(motivo) } } }), `Registro elegido para ${r.codigo}`); };
  const retirar = (campo, clave) => cambiarEstudio((x) => { const c = { ...x[campo] }; delete c[clave]; return { [campo]: c }; }, "Decisión retirada");
  const juntas = useMemo(() => juntarIguales(rev.pendientes, new Set(separadas)), [rev, separadas]), conPropuesta = juntas.filter((l) => l.propuesta), porVariable = [...preguntasYAdentro(e), ...preguntasDeBases(e)].map((v) => [v, juntas.filter((l) => l.variable.id === v.id)]).filter(([, l]) => l.length);
  const [orden2, ordenarPor] = useSesion("decisiones.orden", "variable"), porEfecto = !externo && orden2 === "efecto" && juntas.length > 1, conPesos = porEfecto || juntas.length * e.indicadores.length < 5000; // con más, cada decisión tardaría: se calcula solo si se pide ese orden
  const pesos = useMemo(() => (conPesos && !externo ? alcance(e, orden, juntas, rev.repetidos) : new Map()), [orden, separadas, conPesos]), peso = (x) => pesos.get(x.clave)?.parte ?? 0;
  const blancos = rev.pendientes.filter((l) => !l.crudo && l.falta === "vacio" && l.variable.id !== identificacion(e).id && !l.variable.uso);
  const sinResponder = () => { puesto.current = 0; cambiarEstudio((x) => ({ valores: { ...x.valores, ...Object.fromEntries(blancos.map((l) => [l.clave, { valor: null, ...firma(EN_BLANCO) }])) } }), `${contar(blancos.length, "respuesta en blanco queda", "respuestas en blanco quedan")} como sin dato`); };
  const grupos = porEfecto ? [[null, [...juntas].sort((a, b) => peso(b) - peso(a))]] : porVariable, repetidos = porEfecto ? [...rev.repetidos].sort((a, b) => peso(b) - peso(a)) : rev.repetidos;
  let quedan = cuantas;

  return (
    <div className="vista" ref={lista}>
      <Encabezado titulo="Revisión" recorrido={total ? "decisiones" : undefined} detalle={total && hechas ? contar(hechas, "resuelto", "resueltos") : ""} />
      {total > 0 && <section className="revision" data-ayuda="persona">
        <p className="gran-cifra"><b>{total.toLocaleString("en-US")}</b>{" "}<span>{total === 1 ? "dato por revisar" : "datos por revisar"}{una && ` de "${una.nombre}"`}</span></p>
        <Campo rotulo="Persona que revisa" error={falta && !persona ? FALTA_PERSONA : ""}>{(a) => <input type="text" {...a} ref={nombre} value={revisor} onChange={(x) => nombrar(x.target.value)} />}</Campo>
        <div className="botones">{blancos.length > 1 && <Boton onClick={conPersona(sinResponder)}>Marcar {blancos.length} en blanco como sin dato</Boton>}
          {conPropuesta.length > 0 && !abiertas && <Boton tipo="principal" onClick={() => abrir(true)}>Revisar {contar(conPropuesta.length, "propuesta", "propuestas")}</Boton>}</div>
      </section>}
      {abiertas && conPropuesta.length > 0 && <Propuestas l={conPropuesta} e={e} aceptar={conPersona(aceptar)} cerrar={() => abrir(false)} />}
      {!total && una && <Vacio titulo={`No queda ningún dato por revisar de "${una.nombre}".`}><Boton onClick={() => filtrar("")}>Ver todas las fuentes</Boton></Vacio>}
      {!externo && <CambioDeCifras e={e} orden={orden} antes={antes} />}
      {!total && !una && <Vacio titulo={orden.registros.length ? "No queda ningún dato por revisar." : "Todavía no hay fuentes cargadas."}><Boton onClick={() => ir(orden.registros.length ? "indicador" : "fuentes")}>{externo ? "Volver a la entrega" : orden.registros.length ? "Ver resultados" : "Cargar una fuente"}</Boton></Vacio>}
      {fijadas(e).length > 0 && <p className="apagado">{motivoFijada(fijadas(e))}.</p>}
      {!externo && (deFuentes.length > 0) && <Consultas e={e} orden={orden} rev={entera} l={deFuentes} ver={filtrar} una={una} />}
      {!externo && (juntas.length > 1 || una) && <div className="barra"><span className="apagado">Orden</span><Segmentado rotulo="Orden" opciones={ORDENES} valor={orden2} alElegir={ordenarPor} />
        {(deFuentes.length > 1 || una) && <label className="filtro"><span>Fuente</span><select value={una?.id ?? ""} onChange={(x) => filtrar(x.target.value)}><option value="">Todas</option>{e.fuentes.filter((f) => f === una || deFuentes.some((x) => x.fuente === f)).map((f) => <option key={f.id} value={f.id}>{f.nombre} ({deFuentes.find((x) => x.fuente === f)?.datos ?? 0})</option>)}</select></label>}</div>}
      <Parecidos l={parecidos} e={e} firma={firma} conPersona={conPersona} seguir={seguir} />
      <Sueltos l={rev.sueltos} e={e} orden={orden} firma={firma} conPersona={conPersona} seguir={seguir} />
      {rev.repetidos.length > 0 && <section className="grupo"><h2>Registros repetidos <span className="apagado">{rev.repetidos.length}</span></h2>
        {repetidos.map((r) => <Repetido key={r.clave} r={r} e={e} alcance={textoAlcance(e, pesos.get(r.clave))} elegir={conPersona(elegir)} />)}</section>}
      {grupos.map(([v, l]) => { const parte = l.slice(0, Math.max(0, quedan)); quedan -= parte.length; return parte.length > 0 && <section key={v?.id ?? "todas"} className="grupo"><h2>{v ? nombreVariable(v) : "Valores por revisar"} <span className="apagado">{l.length}</span></h2>
        <ul className="lista">{parte.map((x) => <Lectura key={`${x.clave}/${x.claves.length > 1}`} l={x} alcance={textoAlcance(e, pesos.get(x.clave))} conVariable={!v} separar={x.claves.length > 1 ? () => separar([...separadas, x.grupo]) : null} decidir={conPersona(decidir)} añadir={conPersona(añadir)} uno={e} />)}</ul></section>; })}
      {juntas.length > cuantas && <div className="botones"><Boton onClick={() => ver(cuantas + TANDA)}>Mostrar {Math.min(TANDA, juntas.length - cuantas)} más</Boton></div>}
      <Contradicciones e={e} rev={rev} seguir={seguir} firma={firma} conPersona={conPersona} />
      {hechas > 0 && <details className="grupo historial" data-ayuda="resueltos"><summary>Resueltos <span className="apagado">{hechas}</span></summary><ul className="lista">
        {rev.elegidos.map((r) => <li key={r.clave} className="lista__fila lista__fila--fija"><b>{r.codigo}, repetido<span>{medicionAparte(r.medicion)}</span></b><Firma d={r.decision}>Se usa el registro de "{r.registros.find((x) => x.id === r.decision.registro).fuente.nombre}"</Firma><Boton tipo="enlace" onClick={() => retirar("repetidos", r.clave)} aria-label={`Retirar la decisión sobre ${r.codigo}`}>Retirar</Boton></li>)}
        <Mantenidas e={e} rev={rev} retirar={retirar} />
        {rev.revisados.map((x) => <li key={x.clave} className="lista__fila lista__fila--fija"><b>{x.codigo}<span>No está en {x.base.nombre}</span></b><Firma d={x.decision}>{x.decision.motivo}</Firma><Boton tipo="enlace" onClick={() => retirar("sueltos", x.clave)} aria-label={`Retirar la decisión sobre ${x.codigo}`}>Retirar</Boton></li>)}
        {rev.resueltas.map((l) => <li key={l.clave} className="lista__fila lista__fila--fija"><b><s>{l.crudo || "En blanco"}</s> <DePersona>{l.decision.valor === null ? "Sin dato" : enPantalla(l.variable, l.decision.valor)}</DePersona><span>{nombreVariable(l.variable)}, {l.fuente.nombre}</span></b><Firma d={l.decision}>{l.falta === "corregido" && `Corrección en ${l.registros[0].codigo ?? `el registro ${l.registros[0].fila + 1}`}. `}{l.decision.motivo}</Firma><Boton tipo="enlace" onClick={() => retirar("valores", l.clave)} aria-label={`Retirar la decisión sobre ${l.crudo || "un espacio en blanco"} en ${nombreVariable(l.variable)}`}>Retirar</Boton></li>)}
      </ul></details>}
    </div>
  );
}
export const Firma = ({ d, children }) => <span>{children}<small className="firma">{d.autor}, {fecha(d.fecha)}</small></span>;

/** "Hoja de Ana (10), Hoja de Beto (9) y 3 más": de dónde viene un valor que se repite. */
export const deCuales = (l, tope = l.fuentes.length) => { const t = l.fuentes.slice(0, tope).map((x) => `${x.fuente.nombre} (${x.registros})`), mas = l.fuentes.length - t.length; return `${t.join(", ")}${mas > 0 ? ` y ${mas} más` : ""}`; };

function Lectura({ l, decidir, añadir, uno, separar, alcance, conVariable }) {
  const v = l.variable, p = l.propuesta, opciones = v.clase === "opciones";
  const [valor, poner] = useSesion(`lectura.${l.clave}`, p ? p.valor === null ? SIN_DATO : comoTexto(v, p.valor) : ""), [motivo, escribir] = useSesion(`motivo.${l.clave}`, ""), [error, ponerError] = useState("");
  const igual = p && valor === (p.valor === null ? SIN_DATO : comoTexto(v, p.valor)), nombre = l.crudo ? `"${l.crudo}"` : "espacio en blanco";
  const falta = !valor ? "Falta el valor" : !igual && !motivo.trim() ? "Falta el motivo" : "";
  const nueva = opciones && l.falta === "noReconocido" && uno.variables.some((x) => x.id === v.id) ? textoNuevo(v, l.crudo, incluyeOtro) : "", suma = uno.indicadores.some((i) => [...i.cond, ...i.base].some((c) => c.v === v.id));
  const guardar = () => { if (valor === NUEVA) return añadir(l, nueva, motivo.trim()); if (valor === SIN_DATO) return decidir(l, null, igual ? p.motivo : motivo.trim()); const r = valorDecidido(v, valor); if (r.error) return ponerError(r.error); decidir(l, r.valor, igual ? p.motivo : motivo.trim()); };
  const donde = l.registros.length === 1 ? `${l.registros[0].codigo ?? `Registro ${l.registros[0].fila + 1}`}, ${l.fuente.nombre}` : `${contar(l.registros.length, duenoDe(uno, l.fuente).uno, duenoDe(uno, l.fuente).varios)}${l.fuentes?.length > 1 ? ` de ${l.fuentes.length} fuentes` : `, ${l.fuente.nombre}`}`;
  return (
    <li className="lectura" data-pendiente data-ayuda="lectura" tabIndex={-1}>
      <div className="lectura__dato">{conVariable && <span>{nombreVariable(v)}</span>}<b>{l.crudo || "En blanco"}</b><span>{FALTA[l.falta]}</span><span title={l.fuentes?.length > 1 ? deCuales(l) : undefined}>{donde}</span>{l.fuentes?.length > 1 && <span>{deCuales(l, 2)}</span>}{alcance && <span>{alcance}</span>}{separar && <Boton tipo="enlace" onClick={separar} aria-label={`Decidir ${nombre} por separado`}>Decidir por separado</Boton>}</div>
      {v.clase === "multiple" ? <Varias v={v} rotulo={igual ? "En el estándar, propuesto" : "En el estándar"} valor={valor} sinDato={SIN_DATO} error={error} alCambiar={(x) => { poner(x); ponerError(""); }} /> : <Campo rotulo="En el estándar" error={error} nota={igual ? `Propuesta: ${p.motivo.charAt(0).toLowerCase()}${p.motivo.slice(1)}` : valor === NUEVA ? `${duenoDe(uno, l.fuente) === uno ? "Entra también al formulario" : "Entra a las respuestas de la pregunta"}${suma ? ". No cumple ninguna condición hasta marcarla en Estándar" : ""}` : ""}>{(a) => opciones || v.clase === "entero" && valor === SIN_DATO ? <select {...a} value={valor} onChange={(x) => { const n = x.target.value; poner(n); ponerError(""); if (n === NUEVA ? !motivo.trim() : motivo === ES_NUEVA) escribir(n === NUEVA ? ES_NUEVA : ""); }}><option value="">Elegir</option>{v.opciones?.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}<option value={SIN_DATO}>Sin dato</option>{nueva && <option value={NUEVA}>Añadir "{nueva}" a la lista</option>}</select> : v.clase === "entero" ? <span className="con-salida"><input type={esFecha(v) ? "date" : "text"} inputMode="decimal" {...a} value={valor} onChange={(x) => { poner(x.target.value); ponerError(""); }} /><Boton tipo="enlace" onClick={() => poner(SIN_DATO)}>Sin dato</Boton></span> : <input type="text" {...a} value={valor} onChange={(x) => { poner(x.target.value); ponerError(""); }} />}</Campo>}
      {!igual ? <Campo rotulo="Motivo"><input type="text" value={motivo} onChange={(x) => escribir(x.target.value)} onKeyDown={(x) => { if (x.key === "Enter" && !falta) guardar(); }} /></Campo> : <span className="lectura__espacio" />}
      <div className="lectura__accion con-motivo"><Boton data-accion motivo={falta} onClick={guardar} aria-label={`${igual ? "Aceptar" : "Guardar"} ${nombre}`}>{igual ? "Aceptar" : "Guardar"}</Boton></div>
    </li>
  );
}

function Repetido({ r, e, elegir, alcance }) {
  const [cual, poner] = useSesion(`repetido.${r.clave}`, ""), [motivo, escribir] = useSesion(`motivo.${r.clave}`, ""), dePesos = r.registros.some((x) => x.pesoDistinto);
  return (
    <fieldset className="bloque repetido" data-pendiente data-ayuda="repetido" tabIndex={-1}><legend className="oculto">{r.codigo}, repetido</legend>
      <div className="bloque__titulo"><h3>{r.codigo}</h3><p>{contar(r.registros.length, "registro", "registros")} en {duenoDe(e, r.registros[0].fuente).nombre && r.medicion.startsWith("#") ? duenoDe(e, r.registros[0].fuente).nombre : medicionEnFrase(r.medicion)} con {r.registros[0].distinto?.length || !dePesos ? "respuestas distintas" : "pesos de muestreo distintos"}{alcance && `. ${alcance}`}</p></div>
      <div className="opciones opciones--fila">{r.registros.map((x) => <label key={x.id} className="opcion"><input type="radio" name={r.clave} checked={cual === x.id} onChange={() => poner(x.id)} /><span><b>{x.fuente.nombre}{r.registros.some((y) => y !== x && y.fuente === x.fuente) && `, registro ${x.fila + 1} del archivo`}</b>{[...preguntasDe(e), ...preguntasDeBases(e)].filter((v) => v.clase !== "codigo" && trae(x.fuente, v.id)).map((v) => <span key={v.id}>{nombreVariable(v)}: {enPantalla(v, x.valores[v.id]) || (x.crudo[v.id] ? `"${x.crudo[v.id]}", por revisar` : "sin dato")}</span>)}{dePesos && <span>Peso de muestreo: {typeof x.crudo[PESO] === "number" ? decimal(x.crudo[PESO]) : "sin peso"}</span>}</span></label>)}</div>
      <div className="repetido__pie"><Campo rotulo={`Motivo de la elección en ${r.codigo}`}><input type="text" value={motivo} onChange={(x) => escribir(x.target.value)} /></Campo>
        <div className="con-motivo"><Boton data-accion motivo={!cual ? "Falta elegir un registro" : !motivo.trim() ? "Falta el motivo" : ""} onClick={() => elegir(r, cual, motivo.trim())}>Usar este registro</Boton></div></div>
    </fieldset>
  );
}
