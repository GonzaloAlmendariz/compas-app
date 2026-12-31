// Cambios y solicitudes junto a lo que cambian: en el detalle de una pregunta o de un indicador, y en el del estudio.
import { Check, ChevronDown, CircleDashed, GitPullRequestArrow, Undo2, X } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { aceptar, cambiosDe, decidir, efecto, estadoDe, faltaParaDecidir, historiaDe, impideVolver, pasarASolicitud, porDecidir, porReflejar, reflejar, solicitudesDe, volverAtras } from "../../dominio/medicion/cambios.js";
import { CLASES, describir, enBreve, choqueEnTexto } from "../../dominio/medicion/cambios-texto.js";
import { CONTINUO, cifraEnTexto, enLista, hayMeta, metaEnTexto, nombreMedicion, nombreVariable } from "../../dominio/medicion/estandar.js";
import { persona as nombrePuesto, ponerPersona, usePersona } from "../../estado/persona.js";
import { cambiarEstudio, idNuevo } from "../../estado/tienda.js";
import { contar, dia, fecha } from "../../textos/formatos.js";
import { Boton, Campo } from "../../ui/piezas.jsx";

const firma = (motivo = "") => ({ id: idNuevo(), fecha: new Date().toISOString(), autor: nombrePuesto(), motivo });
const quien = (x) => `${x.autor || "Sin nombre"}, ${dia(x.fecha)}`;
const ESTADOS = { pendiente: ["medio", "Por decidir"], desacuerdo: ["bajo", "En desacuerdo"], aceptada: ["bien", "Aceptada"], rechazada: ["incompleto", "Rechazada"], retirada: ["incompleto", "Retirada"] };
const FALTA_NOMBRE = "Falta tu nombre";

/** El nombre con el que se firma en este equipo. */
export function TuNombre({ nota = "Firma los cambios y las solicitudes. Compás no lo comprueba." }) {
  const nombre = usePersona();
  return <Campo rotulo="Tu nombre en este equipo" nota={nota}><input type="text" autoComplete="name" value={nombre} onChange={(x) => ponerPersona(x.target.value)} /></Campo>;
}

const Lineas = ({ lineas }) => <ul className="cambio__lineas">{lineas.map((x, k) => <li key={k}><span>{x.que}</span>{x.antes && <del>{x.antes}</del>}{x.despues && <ins>{x.despues}</ins>}</li>)}</ul>;

/** La cifra de hoy y la que quedaría, en una barra de 0 a 100 si es un porcentaje. */
function Cifra({ x, i }) {
  const t = (n) => (n === null ? "sin cifra" : cifraEnTexto(i, n)), a = x.antes ?? 0, b = x.despues ?? 0, donde = x.medicion === CONTINUO ? "" : nombreMedicion(x.medicion);
  return <li><div><span>{donde || "Cifra"}</span><b>{x.antes === null || x.despues === null || t(x.antes) !== t(x.despues) ? `De ${t(x.antes)} a ${t(x.despues)}` : `Sigue en ${t(x.antes)}`}</b></div>
    {x.porcentaje && x.antes !== null && x.despues !== null && <div className="cambio__pista" aria-hidden><i style={{ width: `${Math.min(a, b)}%` }} /><i className={b > a ? "sube" : "baja"} style={{ width: `${Math.abs(a - b)}%` }} />{hayMeta(i) && <u style={{ left: `${i.meta}%` }} />}</div>}</li>;
}

function Efecto({ e, r }) {
  const i = (id) => r.cambio.indicadores?.find((x) => x.id === id) ?? e.indicadores.find((x) => x.id === id) ?? { id, tipo: "porcentaje", meta: null }, grupos = [...new Set(r.cifras.map((x) => x.indicador))], f = r.formulario, n = (l) => enLista(l.map((v) => `"${nombreVariable(v)}"`));
  const deja = [...new Set(r.cifras.filter((x) => x.deja).map((x) => x.nombre))], alcanza = [...new Set(r.cifras.filter((x) => x.alcanza).map((x) => x.nombre))];
  const formulario = [f.nuevas.length && `Entra${f.nuevas.length > 1 ? "n" : ""} ${n(f.nuevas)}.`, f.quitadas.length && `Sale${f.quitadas.length > 1 ? "n" : ""} ${n(f.quitadas)}.`, f.cambian.length && `Cambia${f.cambian.length > 1 ? "n" : ""} ${n(f.cambian)}.`, f.otros && "Cambian secciones, orden o textos."].filter(Boolean);
  return <dl className="cambio__efecto">
    <div><dt>Cifras</dt><dd>{!grupos.length ? "No cambian." : <>{grupos.map((id) => <div key={id} className="cambio__cifras"><p>{r.cifras.find((x) => x.indicador === id).nombre}{hayMeta(i(id)) && `, meta ${metaEnTexto({ ...e, ...r.cambio }, i(id))}`}</p><ul>{r.cifras.filter((x) => x.indicador === id).map((x) => <Cifra key={x.medicion} x={x} i={i(id)} />)}</ul></div>)}
      {deja.length > 0 && <p className="aviso aviso--medio">{enLista(deja.map((x) => `"${x}"`))} deja{deja.length > 1 && "n"} de alcanzar su meta.</p>}{alcanza.length > 0 && <p className="aviso aviso--medio">{enLista(alcanza.map((x) => `"${x}"`))} pasa{alcanza.length > 1 && "n"} a alcanzar su meta.</p>}</>}</dd></div>
    <div><dt>Formulario</dt><dd>{formulario.join(" ") || "No cambia."}</dd></div>
    {r.definicion.length > 0 && <div><dt>Definición</dt><dd>Queda distinta de la que se fijó el {fecha(e.fijada.fecha)}. Los informes lo dirán.</dd></div>}
    {r.errores.length > 0 && <div><dt>Quedaría por completar</dt><dd>{r.errores.slice(0, 3).join(". ")}{r.errores.length > 3 && ` y ${r.errores.length - 3} más`}.</dd></div>}
    {r.choques.length > 0 && <div><dt>No se aplicaría</dt><dd><ul>{r.choques.map((x, k) => <li key={k}>{choqueEnTexto(e, x)}</li>)}</ul></dd></div>}
  </dl>;
}

/** Una solicitud con lo que cambia, su efecto y la decisión. */
export function Solicitud({ e, s, orden }) {
  const nombre = usePersona().trim(), [rechaza, abrir] = useState(false), [motivo, escribir] = useState(""), { indicador: _, ...limpia } = e, { estado, paso, pasos } = estadoDe(s), [tono, texto] = ESTADOS[estado], falta = porReflejar(e, s);
  const decide = estado === "pendiente" || estado === "desacuerdo", r = useMemo(() => (decide || falta === "aplicar" ? efecto(limpia, s.partes, orden) : null), [e, s, orden]), l = describir(e, s.partes);
  const nada = r && !Object.keys(r.cambio).length, titulo = s.texto || enBreve(e, s.partes), dicho = l.every((x) => x.lineas.length === 1 && x.lineas[0].antes && x.lineas[0].despues && titulo.includes(`de ${x.lineas[0].antes} a ${x.lineas[0].despues}`)), idFalta = useId(); // si el título ya lo dice, no se repite
  const sinAceptar = !nombre ? FALTA_NOMBRE : nada && r.choques.length ? "Nada de lo propuesto se puede aplicar" : "";
  const rechazar = () => { cambiarEstudio((x) => ({ solicitudes: decidir(x, s.id, { ...firma(motivo), accion: "rechazar" }) }), "Solicitud rechazada"); abrir(false); };
  return <article className="cambio cambio--solicitud" aria-label={`Solicitud: ${titulo}`}>
    <header><span>{quien(s)}</span><span className={`estado estado--${tono}`}>{estado === "aceptada" ? <Check size={14} aria-hidden /> : estado === "rechazada" ? <X size={14} aria-hidden /> : <CircleDashed size={14} aria-hidden />}{texto}</span></header>
    <h3>{titulo}</h3>{s.motivo && <p>{s.motivo}</p>}
    {l.map((x, k) => <div key={k}>{(l.length > 1 || !["indicadores", "variables"].includes(x.clase)) && <p className="cambio__que"><small>{CLASES[x.clase]}</small>{x.nombre}</p>}{!dicho && <Lineas lineas={x.lineas} />}</div>)}
    {estado === "desacuerdo" && <ul className="aviso aviso--medio aviso--lista">{pasos.map((p) => <li key={p.id}>{p.accion === "aceptar" ? "Aceptó" : p.accion === "rechazar" ? "Rechazó" : "Volvió a abrir"} {quien(p)}.{p.motivo && ` ${p.motivo}`}</li>)}</ul>}
    {r && <Efecto e={e} r={r} />}
    {falta && <p className="aviso aviso--medio">{falta === "aplicar" ? `La aceptó ${quien(paso)}, en otra copia. Aquí falta aplicarla.` : `La rechazó ${quien(paso)}.${paso.motivo ? ` ${paso.motivo}.`.replace("..", ".") : ""} Esta copia todavía tiene el cambio.`}</p>}
    {(decide || falta) && !nombre && <TuNombre nota="Queda en la decisión. Compás no lo comprueba." />}
    {rechaza && <Campo rotulo="Motivo del rechazo"><textarea rows={2} autoFocus value={motivo} onChange={(x) => escribir(x.target.value)} /></Campo>}
    {decide ? <div className="botones">{rechaza ? <><Boton tipo="principal" motivo={faltaParaDecidir("rechazar", { autor: nombre, motivo }).replace("Falta la persona que decide", FALTA_NOMBRE)} onClick={rechazar}>Rechazar solicitud</Boton><Boton onClick={() => abrir(false)}>Cancelar</Boton></>
      : <><Boton tipo="principal" disabled={Boolean(sinAceptar)} aria-describedby={sinAceptar ? idFalta : undefined} onClick={() => cambiarEstudio((x) => aceptar(x, s.id, firma()), "Solicitud aceptada")}>{nada ? "Aceptar" : "Aceptar cambio"}</Boton><Boton disabled={!nombre} aria-describedby={nombre ? undefined : idFalta} onClick={() => abrir(true)}>Rechazar</Boton>{sinAceptar && <span className="motivo" id={idFalta}>{sinAceptar}</span>}</>}</div>
      : falta && <div className="botones"><Boton tipo="principal" motivo={nombre ? "" : FALTA_NOMBRE} onClick={() => cambiarEstudio((x) => reflejar(x, s.id, firma()), falta === "aplicar" ? "Cambio aplicado" : "Cambio retirado")}>{falta === "aplicar" ? "Aplicar cambio" : "Retirar de esta copia"}</Boton></div>}
  </article>;
}

/** Las solicitudes por decidir sobre un elemento, encima de sus datos. */
export function SolicitudesDe({ e, clase, id, orden }) {
  if (!e.solicitudes?.length) return null;
  const abiertas = new Set(porDecidir(e)), l = historiaDe(e, clase, id).solicitudes.filter((s) => abiertas.has(s));
  return l.length ? <section className="control-cambios" aria-label="Solicitudes">{l.map((s) => <Solicitud key={s.id} e={e} s={s} orden={orden} />)}</section> : null;
}
/** Aviso en el mapa de que algo tiene solicitudes. */
export function Marca({ e, clase, id }) {
  if (!e.solicitudes?.length) return null;
  const abiertas = new Set(porDecidir(e)), n = historiaDe(e, clase, id).solicitudes.filter((s) => abiertas.has(s)).length;
  return n ? <>{" "}<span className="cambio__marca">{contar(n, "solicitud", "solicitudes")}</span></> : null;
}

const TANDA = 8;
/** Lo que ya cambió, del más reciente al primero, con la forma de volver atrás o de pedir que otra persona decida. */
function Lista({ e, cambios, solicitudes, conNombre }) {
  const [cuantos, ver] = useState(TANDA), [pide, pedir] = useState(null), [motivo, escribir] = useState(""), nombre = usePersona().trim();
  const l = [...cambios.map((c) => ({ c, fecha: c.fecha })), ...solicitudes.map((s) => ({ s, fecha: s.fecha }))].sort((a, b) => (a.fecha < b.fecha ? 1 : -1)), tema = (partes) => { const d = describir(e, partes); return conNombre && d.length === 1 && d[0].clase !== "estudio" ? d[0].nombre : ""; };
  return <><ol className="cambios__lista">{l.slice(0, cuantos).map(({ c, s }) => {
    if (s) { const { estado, paso } = estadoDe(s); return <li key={s.id}><small>{tema(s.partes)}</small><b>{ESTADOS[estado][1]}: {s.texto || enBreve(e, s.partes)}</b><small>{paso ? `${quien(paso)}${paso.motivo ? `. ${paso.motivo}` : ""}` : quien(s)}</small></li>; }
    const no = impideVolver(e, c), estandar = c.partes.some((p) => !["valores", "repetidos", "mantenidos"].includes(p.clase)), l2 = describir(e, c.partes);
    return <li key={c.id}>{tema(c.partes) && <small>{tema(c.partes)}</small>}<details><summary><b>{c.deshace ? "Vuelta atrás: " : ""}{enBreve(e, c.partes)}</b><small>{quien(c)}{c.motivo && `. ${c.motivo}`}</small></summary>
      {l2.map((x, k) => <div key={k}>{l2.length > 1 && <p className="cambio__que"><small>{CLASES[x.clase]}</small>{x.nombre}</p>}<Lineas lineas={x.lineas} /></div>)}
      {pide === c.id ? <><TuNombre nota="" /><Campo rotulo="Motivo de la solicitud" nota="El cambio se retira y queda por decidir"><textarea rows={2} autoFocus value={motivo} onChange={(x) => escribir(x.target.value)} /></Campo>
        <div className="botones"><Boton tipo="principal" className="boton--compacto" motivo={!nombre ? FALTA_NOMBRE : motivo.trim() ? "" : "Falta el motivo"} onClick={() => { cambiarEstudio((x) => pasarASolicitud(x, c.id, firma(motivo)), "El cambio quedó como solicitud"); pedir(null); escribir(""); }}>Crear solicitud</Boton><Boton className="boton--compacto" onClick={() => pedir(null)}>Cancelar</Boton></div></>
        : no ? <p className="apagado">{no}</p> : <div className="botones"><Boton className="boton--compacto" icono={Undo2} onClick={() => cambiarEstudio((x) => volverAtras(x, c.id, firma()), "Se volvió atrás")}>Volver atrás</Boton>{estandar && !c.deshace && !c.solicitud && <Boton className="boton--compacto" icono={GitPullRequestArrow} onClick={() => pedir(c.id)}>Pasar a solicitud</Boton>}</div>}</details></li>;
  })}</ol>{l.length > cuantos && <Boton tipo="enlace" onClick={() => ver(cuantos + 20)}>Mostrar {Math.min(20, l.length - cuantos)} más</Boton>}</>;
}
const Contraida = ({ titulo, n, children }) => <details className="escala-puntos cambios__historia"><summary><span>{titulo}</span><small>{contar(n, "cambio", "cambios")}</small><ChevronDown size={16} aria-hidden /></summary>{children}</details>;
const cerradas = (e, l) => { const abiertas = new Set(porDecidir(e)); return l.filter((s) => !abiertas.has(s) && estadoDe(s).estado !== "aceptada"); }; // una aceptada ya figura como cambio

export function Historia({ e, clase, id }) {
  const h = historiaDe(e, clase, id), otras = cerradas(e, h.solicitudes), n = h.cambios.length + otras.length;
  return n ? <Contraida titulo="Historia" n={n}><Lista e={e} cambios={h.cambios} solicitudes={otras} /></Contraida> : null;
}

/** Al inicio del detalle del estudio: lo que falta decidir. Lo que toca a un elemento lleva hasta él. */
export function PorDecidir({ e, orden, elegir }) {
  const l = porDecidir(e); if (!l.length) return null;
  const lugar = (s) => { const p = s.partes.find((x) => ["variables", "indicadores"].includes(x.clase) && !x.nuevo), x = p && describir(e, [p])[0]; return x && e[p.clase].some((y) => y.id === x.id) ? { tipo: p.clase === "variables" ? "v" : "i", id: x.id, nombre: x.nombre } : null; };
  return <section className="control-cambios"><h3>Solicitudes por decidir</h3><ul className="cambios__pendientes">{l.map((s) => { const x = lugar(s); return <li key={s.id}>{x ? <button type="button" onClick={() => elegir({ tipo: x.tipo, id: x.id })}><small>{x.nombre}{s.partes.length > 1 && ` y ${s.partes.length - 1} más`}</small><b>{s.texto || enBreve(e, s.partes)}</b><small>{quien(s)}</small></button> : <Solicitud e={e} s={s} orden={orden} />}</li>; })}</ul></section>;
}
/** Quién usa este equipo y todo lo que cambió en el estudio. */
export function CambiosDelEstudio({ e }) {
  const cambios = cambiosDe(e).toReversed(), otras = cerradas(e, solicitudesDe(e)), n = cambios.length + otras.length;
  return <section className="control-cambios"><h3>Control de cambios</h3><TuNombre />
    {n > 0 ? <Contraida titulo="Historia" n={n}><Lista e={e} cambios={cambios} solicitudes={otras} conNombre /></Contraida> : <p className="apagado">Todavía no hay cambios.</p>}</section>;
}
