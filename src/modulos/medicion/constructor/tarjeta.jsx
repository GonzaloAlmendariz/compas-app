// Una pregunta en el formulario: se ve como se responderá y se escribe ahí mismo.
import { ArrowDown, ArrowUp, Asterisk, Copy, GitBranch, PencilLine, Plus, Star, Trash2, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ESCALAS, gruposDeRespuesta, tipoSugerido, tipoDePregunta, TIPOS_DE_PREGUNTA } from "../../../dominio/medicion/armar.js";
import { enCitas, nombreCitado } from "../../../dominio/medicion/citas.js";
import { guardar, pideDatoPersonal, seGuarda, sinEscritas } from "../../../dominio/medicion/escritas.js";
import { CONTROLES, moverControl, saltosDeControl, erroresDeControl, controlesDe, conLugar } from "../../../dominio/medicion/control.js";
import { conOpciones, diceNoSabe, esDelDia, sinPreguntar, esFecha, nombreVariable, saltosDe, variableDe } from "../../../dominio/medicion/estandar.js";
import { motivoMover } from "../../../dominio/medicion/editar.js";
import { formaDe } from "../../../dominio/medicion/formas.js";
import { preguntaPropuesta } from "../../../dominio/medicion/proponer-texto.js";
import { repeticionesDe, resumenEnTexto } from "../../../dominio/medicion/repeticiones.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { Boton, Campo, CampoFecha, CampoNumero, cx } from "../../../ui/piezas.jsx";
import { conMenu } from "../../../ui/contextual.jsx";
import { Asa, claseArrastre, useArrastre } from "./arrastre.jsx";
import { soloSi } from "./control.jsx";
import { ListaDeOpciones } from "./opciones.jsx";
import { ICONO_DE_TIPO, iconoDePregunta } from "./paleta.jsx";
import { Condiciones, Menu, Ranura, formula } from "./ranura.jsx";
import { PropuestasDe } from "./propuestas.jsx";
import { Repeticion } from "./repetir.jsx";

const VISIBLES = 8;
/** Cómo se verá la respuesta, sin poder contestarla. */
export function Vista({ v }) {
  const f = formaDe(v), l = v.opciones ?? [];
  if (conOpciones(v) && (f === "menu" || (!f && l.length > 10))) return <div className="vista-r vista-r--menu"><span>Elegir</span><small>{l.length} opciones</small></div>;
  if (conOpciones(v)) return <ul className={cx("vista-r vista-r--opciones", f && `vista-r--${f}`)}>{l.slice(0, f === "fila" ? 7 : VISIBLES).map((o) => <li key={o.valor}><i className={v.clase === "multiple" ? "es-casilla" : undefined} aria-hidden /><span className={o.rotulo ? undefined : "falta"}>{o.rotulo || "Sin texto"}{o.especifica && <em>, ¿cuál?</em>}</span></li>)}{l.length > VISIBLES && f !== "fila" && <li className="apagado">y {l.length - VISIBLES} más</li>}</ul>;
  if (esFecha(v)) return <div className="vista-r vista-r--caja vista-r--corta">día / mes / año</div>;
  if (f === "estrellas") return <div className="vista-r vista-r--estrellas" aria-label={`De ${v.minimo} a ${v.maximo} estrellas`} role="img">{Array.from({ length: v.maximo }, (_, k) => <Star key={k} size={24} aria-hidden />)}</div>;
  if (f === "barra") return <div className="vista-r vista-r--barra"><span>{v.minimo}</span><i aria-hidden /><span>{v.maximo}</span></div>;
  if (v.clase === "entero") return <div className="vista-r vista-r--numero"><span className="vista-r--caja" />{v.unidad && <span>{v.unidad}</span>}<small>De {v.minimo ?? "?"} a {v.maximo ?? "?"}</small></div>;
  return null;
}

/** Al terminar una lista, el foco pasa al botón que añade la pregunta siguiente. */
const terminar = (campo) => { const li = campo.closest("[data-fila]"), b = li?.nextElementSibling?.querySelector(".entre__mas") ?? campo.closest(".seccion")?.querySelector(":scope > .boton--plano") ?? document.querySelector(".planilla__fin button"); b?.focus(); };
/** Las opciones se escriben una debajo de otra. Enter añade la siguiente, en la última vacía termina la lista, y un texto de varias líneas se reparte. */
export function Opciones({ e, v, acciones: a, fila = false }) {
  const caja = useRef(null), foco = useRef(null), l = v.opciones, escala = tipoDePregunta(v) === "escala", { donde, iniciar } = useArrastre(() => ({}), (id, d, lado) => a.moverOpcion(v.id, id, d, lado), "opcion");
  useEffect(() => { if (foco.current === null) return; caja.current?.querySelectorAll("input[type=text]")[foco.current]?.focus(); foco.current = null; });
  const seguir = (k) => { foco.current = k; }, nombre = nombreVariable(v);
  const teclas = (x, o, k) => {
    if (x.key === "Enter" && !x.ctrlKey && !x.metaKey) { x.preventDefault(); if (!o.rotulo && k === l.length - 1 && l.length > 2) { a.quitarOpcion(v.id, o.valor, true); return terminar(x.currentTarget); } seguir(k + 1); if (l[k + 1] && !l[k + 1].rotulo) caja.current.querySelectorAll("input[type=text]")[k + 1].focus(); else a.anadirOpciones(v.id, [""], o.valor); }
    else if (x.key === "Backspace" && !o.rotulo && l.length > 2) { x.preventDefault(); seguir(Math.max(0, k - 1)); a.quitarOpcion(v.id, o.valor, true); }
    else if ((x.key === "ArrowDown" || x.key === "ArrowUp") && x.altKey) { x.preventDefault(); x.stopPropagation(); const d = l[k + (x.key === "ArrowDown" ? 1 : -1)]; if (d) { seguir(l.indexOf(d)); a.moverOpcion(v.id, o.valor, d.valor, x.key === "ArrowDown" ? "despues" : "antes"); } }
    else if (x.key === "ArrowDown" || x.key === "ArrowUp") { const d = caja.current.querySelectorAll("input[type=text]")[k + (x.key === "ArrowDown" ? 1 : -1)]; if (d) { x.preventDefault(); d.focus(); } }
  };
  const pegar = (x, o) => { const t = x.clipboardData.getData("text").split(/\r?\n/).map((y) => y.replace(/^\s*(?:[-•*]|\d{1,2}[.)]|[a-z][.)])\s+/i, "").trim()).filter(Boolean); if (t.length < 2) return; x.preventDefault(); a.pegarOpciones(v.id, t, o.valor); };
  const igual = escala && ESCALAS.find((s) => s.respuestas.every((r, k) => l[k]?.rotulo === r));
  return <div className={cx("opciones-e", fila && "opciones-e--fila")} ref={caja}>
    <ul className={cx(donde && "lista--arrastre")} aria-label={`Opciones de ${nombre}`}>{l.map((o, k) => <li key={k} data-opcion={o.valor} className={claseArrastre(donde, o.valor)}><Asa alIniciar={iniciar(o.valor)} /><i className={cx("opciones-e__marca", v.clase === "multiple" && "es-casilla")} aria-hidden />
      <input type="text" aria-label={`Opción ${k + 1} de ${nombre}`} placeholder={`Opción ${k + 1}`} value={o.rotulo} onChange={(x) => a.opcion(v.id, o.valor, x.target.value)} onKeyDown={(x) => teclas(x, o, k)} onPaste={(x) => pegar(x, o)} />
      {o.especifica ? <small>pide escribir cuál</small> : o.sinDato || diceNoSabe(o.rotulo) ? <small>{o.sinDato ? "cuenta como sin dato" : "cuenta como respuesta"}</small> : escala && typeof o.puntos === "number" ? <small>{o.puntos === 1 ? "1 punto" : `${o.puntos} puntos`}</small> : null}
      <Boton tipo="icono" aria-label={`Quitar la opción ${o.rotulo || k + 1}`} disabled={l.length < 3} title={l.length < 3 ? "Hacen falta dos opciones" : "Quitar la opción"} onClick={() => a.quitarOpcion(v.id, o.valor)}><X size={16} aria-hidden /></Boton></li>)}</ul>
    <div className="opciones-e__pie"><Boton tipo="enlace" icono={Plus} onClick={() => { const fin = l.findIndex((o) => o.especifica || o.sola || o.sinDato || diceNoSabe(o.rotulo)); seguir(fin < 0 ? l.length : fin); a.anadirOpciones(v.id, [""]); }}>Añadir opción</Boton>
      {!escala && !fila && !l.some((o) => o.especifica) && <Boton tipo="enlace" onClick={() => a.opcionEspecial(v.id, "otro")}>Añadir "Otro"</Boton>}
      {!l.some((o) => diceNoSabe(o.rotulo)) && <Boton tipo="enlace" onClick={() => a.opcionEspecial(v.id, "no sabe")}>Añadir "No sabe"</Boton>}
      {escala ? <Ranura rotulo="Escala" vacio="Cambiar escala" clase="boton boton--enlace">{(cerrar) => <Menu rotulo="Escala" valor={igual?.id} opciones={ESCALAS.map((s) => ({ id: s.id, nombre: s.nombre, detalle: `De "${s.respuestas[0]}" a "${s.respuestas.at(-1)}"` }))} alElegir={(id) => { cerrar(); a.escala(v.id, id); }} />}</Ranura> : !fila && <ListaDeOpciones e={e} v={v} alGuardar={(t) => a.listaDeOpciones(v.id, t)} />}</div>
  </div>;
}

function Limites({ v, poner }) {
  if (esFecha(v)) return <div className="limites"><Campo rotulo="Primera fecha"><CampoFecha valor={v.minimo} alCambiar={(minimo) => poner({ minimo })} /></Campo><Campo rotulo="Última fecha"><CampoFecha valor={v.maximo} alCambiar={(maximo) => poner({ maximo })} /></Campo>
    <label className="casilla"><input type="checkbox" checked={Boolean(v.hastaHoy)} onChange={(x) => poner({ hastaHoy: x.target.checked || undefined })} /><span>No posterior al día del registro</span></label></div>;
  return <div className="limites"><Campo rotulo="Mínimo"><CampoNumero valor={v.minimo} alCambiar={(minimo) => poner({ minimo, tramos: [minimo, ...(v.tramos ?? []).slice(1)] })} /></Campo><Campo rotulo="Máximo"><CampoNumero valor={v.maximo} alCambiar={(maximo) => poner({ maximo })} /></Campo>
    {!["barra", "estrellas"].includes(formaDe(v)) && <Campo rotulo="Unidad"><input type="text" value={v.unidad ?? ""} placeholder="años, litros" onChange={(x) => poner({ unidad: x.target.value })} /></Campo>}</div>;
}

const DE_RESPUESTA = [{ id: "texto", nombre: "Respuesta abierta" }, { id: "multiple", nombre: "Varias opciones" }, { id: "opciones", nombre: "Una opción" }];
/** Otra pregunta que se hace solo con ciertas respuestas de esta: "Si no le gustó, ¿por qué?". */
function SegunRespuesta({ v, acciones: a }) {
  const [tipo, conTipo] = useState("texto"), grupos = gruposDeRespuesta(v); if (!grupos.length) return null;
  return <p className="preg__segun"><Ranura rotulo="Pregunta según la respuesta" vacio="Añadir pregunta según la respuesta" clase="boton boton--enlace">{(cerrar) => <div className="segun"><Campo rotulo="Tipo de respuesta"><select value={tipo} onChange={(x) => conTipo(x.target.value)}>{DE_RESPUESTA.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></Campo>
    <p className="segun__si">Se hace solo si responde</p><Menu rotulo="Respuesta que abre la pregunta" opciones={grupos.map((g) => ({ id: g.id, nombre: g.nombre, detalle: g.pregunta }))} alElegir={(id) => { cerrar(); a.preguntaSegun(v.id, grupos.find((g) => g.id === id), tipo); }} /></div>}</Ranura></p>;
}

/** Botones del pie de una tarjeta abierta. */
const Mover = ({ nombre, subir, bajar }) => [[-1, subir], [1, bajar]].map(([p, [motivo, ir]]) => { const t = `${p < 0 ? "Subir" : "Bajar"} ${nombre}`; return <Boton key={p} tipo="icono" disabled={Boolean(motivo)} title={motivo || t} aria-label={t} onClick={ir}>{p < 0 ? <ArrowUp size={16} aria-hidden /> : <ArrowDown size={16} aria-hidden />}</Boton>; });
/** El texto de una pregunta. Enter pasa a la respuesta. */
export function Titulo({ valor, alCambiar, rotulo = "Pregunta", nuevo, alEnfocar, vacio = "Escribe la pregunta" }) {
  const caja = useRef(null);
  useEffect(() => { const t = caja.current; if (!t) return; if (nuevo) { t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length); t.closest("[data-fila], .preg")?.scrollIntoView({ block: "nearest" }); alEnfocar?.(); } }, [nuevo]);
  return <textarea ref={caja} rows={1} className="preg__escribir" aria-label={rotulo} placeholder={vacio} value={valor} onChange={(x) => alCambiar(x.target.value.replace(/\n/g, " "))} onKeyDown={(x) => { if (x.key !== "Enter" || x.ctrlKey || x.metaKey) return; x.preventDefault(); x.currentTarget.closest(".preg, .cuadro__fila")?.querySelector(".opciones-e input[type=text], .limites input")?.focus(); }} />;
}

export function Tarjeta({ e, v, n, abierta, compacta, fallas, uso, acciones: a, arrastre, elegir, otraIgual, orden }) {
  const cuenta = v.clase === "calculada" || v.resume, auto = sinPreguntar(v), I = iconoDePregunta(v), nombre = nombreVariable(v), poner = (c) => a.variable(v.id, c, `${Object.keys(c)[0]}:${v.id}`), sePide = !cuenta && !auto, caja = useRef(null);
  const [tocada, tocar] = useState(false), sugerido = sePide && conOpciones(v) && v.opciones.every((o) => !o.rotulo) ? tipoSugerido(v.pregunta) : null, tipo = TIPOS_DE_PREGUNTA.find((t) => t.id === sugerido);
  useEffect(() => { if (!abierta) tocar(false); }, [abierta]);
  const abrir = () => { if (abierta) return; elegir({ tipo: "v", id: v.id }); if (sePide) a.abrirEn(`titulo:${v.id}`); };
  const teclas = (x) => { if (!abierta) return; if (x.key === "Enter" && (x.ctrlKey || x.metaKey)) { x.preventDefault(); otraIgual?.(v); } else if (x.altKey && (x.key === "ArrowUp" || x.key === "ArrowDown") && !x.target.closest(".opciones-e")) { x.preventDefault(); a.mover(v.id, x.key === "ArrowUp" ? -1 : 1); } };
  const acciones = () => v.clase === "codigo" ? [] : [!abierta && { texto: "Editar", icono: PencilLine, hacer: abrir }, { texto: "Duplicar", icono: Copy, hacer: () => a.duplicarVariable(v.id) }, otraIgual && sePide && { texto: "Otra igual, debajo", icono: Plus, hacer: () => otraIgual(v) }, "-", { texto: "Subir", icono: ArrowUp, motivo: motivoMover(e, v.id, -1), hacer: () => a.mover(v.id, -1) }, { texto: "Bajar", icono: ArrowDown, motivo: motivoMover(e, v.id, 1), hacer: () => a.mover(v.id, 1) }, sePide && { texto: v.obligatoria ? "Dejar de exigir respuesta" : "Hacer obligatoria", icono: Asterisk, hacer: () => poner({ obligatoria: v.obligatoria ? undefined : true }) }, "-", { texto: "Quitar", icono: Trash2, hacer: () => a.retirarVariable(v) }];
  const titulo = cuenta ? v.nombre || "Cálculo sin nombre" : auto ? nombre : enCitas(v.pregunta, (id) => nombreCitado(e, id)) || "Sin pregunta";
  const apoyo = [cuenta && (v.resume ? resumenEnTexto(e, v) : `Calculada: ${formula(e, v)}`), auto && (esDelDia(v) ? "Automática: el día en que se llena" : "Automático: no se pregunta"), !uso.length && v.clase !== "codigo" && "Sin uso: no entra al formulario"].filter(Boolean);
  return <li className={cx("preg", abierta && "preg--abierta", !uso.length && "preg--suelta", (cuenta || auto) && "preg--breve", claseArrastre(arrastre?.donde, v.id))} data-fila={arrastre && v.id} ref={caja} onKeyDown={teclas} onContextMenu={conMenu(acciones)}>
    {arrastre?.donde?.destino === v.id && arrastre.donde.motivo && <p className="fila__motivo">{arrastre.donde.motivo}</p>}
    <div className="preg__caja" onClick={(x) => { if (!x.target.closest("button, input, textarea, select, a, label, .asa")) abrir(); }}>
      {arrastre && <Asa alIniciar={arrastre.iniciar(v.id)} clase="preg__asa" />}
      <span className="preg__n">{n ?? <I size={16} aria-hidden />}</span>
      <div className="preg__cuerpo">
        {abierta && sePide ? <><Titulo valor={v.pregunta} nuevo={a.abrir === `titulo:${v.id}`} alEnfocar={a.yaAbierta} alCambiar={(pregunta) => { tocar(true); poner({ pregunta }); }} />
          {!v.pregunta.trim() && preguntaPropuesta(v) && !tocada && <Boton tipo="enlace" onClick={() => poner({ pregunta: preguntaPropuesta(v) })}>Usar "{preguntaPropuesta(v)}"</Boton>}
          <input type="text" className="preg__ayuda" aria-label="Texto de ayuda" placeholder="Texto de ayuda, opcional" value={v.ayuda} onChange={(x) => poner({ ayuda: x.target.value })} />
          {tipo && tipo.id !== "opciones" && <p className="preg__sugerencia">Por su texto, parece de tipo {tipo.nombre.toLowerCase()}. <Boton tipo="enlace" onClick={() => a.cambiarTipo(v.id, tipo.id)}>Cambiar a {tipo.nombre}</Boton></p>}</>
          : <button type="button" className="preg__titulo" aria-expanded={abierta} onClick={abrir}><span className={!v.pregunta && sePide ? "falta" : undefined}>{titulo}{v.obligatoria && sePide && <em title="Obligatoria" aria-label=", obligatoria">*</em>}</span>{apoyo.map((t) => <small key={t}>{t}</small>)}{v.ayuda && !compacta && sePide && <small>{v.ayuda}</small>}</button>}
        {sePide && v.clase !== "codigo" && (abierta ? conOpciones(v) ? <Opciones e={e} v={v} acciones={a} /> : <>{["barra", "estrellas"].includes(formaDe(v)) && <Vista v={v} />}<Limites v={v} poner={poner} /></> : !compacta && <Vista v={v} />)}
        {abierta && sePide && v.clase !== "codigo" && <SegunRespuesta v={v} acciones={a} />}
        {abierta && sePide && <PropuestasDe e={e} v={v} orden={orden} />}
        {(saltosDe(v).length > 0) && <p className="preg__condicion"><GitBranch size={14} aria-hidden />{soloSi(e, v)}</p>}
        {fallas.map((t) => <p key={t} className="preg__falla"><TriangleAlert size={14} aria-hidden />{t}</p>)}
      </div></div>
    {repeticionesDe(e).filter((r) => r.veces === v.id).map((r) => <Repeticion key={r.id} e={e} r={r} acciones={a} />)}
    {abierta && v.clase !== "codigo" && <div className="preg__pie">{sePide ? <label className="casilla"><input type="checkbox" role="switch" checked={Boolean(v.obligatoria)} onChange={(x) => poner({ obligatoria: x.target.checked || undefined })} /><span>Obligatoria</span></label> : <span />}
      <div><Mover nombre={nombre} subir={[motivoMover(e, v.id, -1), () => a.mover(v.id, -1)]} bajar={[motivoMover(e, v.id, 1), () => a.mover(v.id, 1)]} />
        <Boton tipo="icono" title="Duplicar" aria-label={`Duplicar ${nombre}`} onClick={() => a.duplicarVariable(v.id)}><Copy size={16} aria-hidden /></Boton><Boton tipo="icono" title="Quitar" aria-label={`Quitar ${nombre}`} onClick={() => a.retirarVariable(v)}><Trash2 size={16} aria-hidden /></Boton></div></div>}
  </li>;
}

const MUESTRA = { texto: "Respuesta escrita", fecha: "día / mes / año", hora: "00:00", ubicacion: "La registra el teléfono", recorrido: "Se registra caminando", area: "Se registra caminando el contorno", foto: "Se toma con el teléfono", audio: "Se graba con el teléfono", video: "Se graba con el teléfono", archivo: "Se elige en el equipo", barras: "Se lee con la cámara", confirmacion: "Casilla de confirmación" };
const deControl = (id, x) => cambiarEstudio((y) => ({ control: y.control.map((z) => (z.id === id ? { ...z, ...x } : z)) }), "", `control:${id}:${Object.keys(x)[0]}`);
const retirarControl = (c) => cambiarEstudio((x) => ({ control: x.control.filter((y) => y.id !== c.id), ...sinEscritas(x, c.id) }), `${CONTROLES[c.clase].nombre}: retirado del formulario`);
/** Lo que se pide y no entra en las cuentas: texto abierto, nota, foto, ubicación. */
export function TarjetaControl({ e, c, n: num, abierta, compacta, elegir, acciones: a }) {
  const I = ICONO_DE_TIPO[c.clase], n = CONTROLES[c.clase].nombre, problema = erroresDeControl({ ...e, control: [c] })[0], poner = (x) => deControl(c.id, x), con = (p) => { const r = moverControl(e, c.id, p); return [r ? "" : c.clase === "consentimiento" ? "Va antes de las preguntas" : saltosDe(c).length && p < 0 ? "Va después de la pregunta que decide si se pide" : p < 0 ? "Es el primero" : "Es el último", () => cambiarEstudio({ control: r })]; };
  const abrir = () => { if (!abierta) { elegir({ tipo: "c", id: c.id }); a.abrirEn(`titulo:${c.id}`); } };
  return <li className={cx("preg preg--control", abierta && "preg--abierta")} data-control={c.id}><div className="preg__caja" onClick={(x) => { if (!x.target.closest("button, input, textarea, label")) abrir(); }}>
    <span className="preg__n">{num ?? <I size={16} aria-hidden />}</span><div className="preg__cuerpo">
      {abierta ? <><Titulo valor={c.pregunta} rotulo={c.clase === "nota" ? "Texto" : "Pregunta"} vacio={c.clase === "nota" ? "Escribe el texto" : "Escribe la pregunta"} nuevo={a.abrir === `titulo:${c.id}`} alEnfocar={a.yaAbierta} alCambiar={(pregunta) => poner({ pregunta })} />{c.clase !== "nota" && <input type="text" className="preg__ayuda" aria-label="Texto de ayuda" placeholder="Texto de ayuda, opcional" value={c.ayuda} onChange={(x) => poner({ ayuda: x.target.value })} />}</>
        : <button type="button" className="preg__titulo" aria-expanded={false} onClick={abrir}><span className={c.pregunta ? undefined : "falta"}>{enCitas(c.pregunta, (id) => nombreCitado(e, id)) || `${n} sin texto`}{c.obligatorio && c.clase !== "nota" && <em title="Obligatoria" aria-label=", obligatoria">*</em>}</span>{c.ayuda && !compacta && <small>{c.ayuda}</small>}</button>}
      {!compacta && (c.opciones ? <Vista v={{ clase: "opciones", opciones: c.opciones }} /> : MUESTRA[c.clase] && <div className={cx("vista-r vista-r--caja", c.clase === "texto" ? "vista-r--texto" : "vista-r--corta")}>{MUESTRA[c.clase]}</div>)}
      {saltosDe(c).length > 0 && <p className="preg__condicion"><GitBranch size={14} aria-hidden />{soloSi(e, c)}</p>}
      {problema && (c.pregunta.trim() || !abierta) && <p className="preg__falla"><TriangleAlert size={14} aria-hidden />{problema}</p>}
    </div></div>
    {abierta && <div className="preg__pie">{c.clase !== "nota" && c.clase !== "consentimiento" ? <label className="casilla"><input type="checkbox" role="switch" checked={Boolean(c.obligatorio)} onChange={(x) => poner({ obligatorio: x.target.checked })} /><span>Obligatoria</span></label> : <span />}
      <div><Mover nombre={c.pregunta || n} subir={con(-1)} bajar={con(1)} /><Boton tipo="icono" title="Quitar" aria-label={`Quitar ${c.pregunta || n}`} onClick={() => { elegir(null); retirarControl(c); }}><Trash2 size={16} aria-hidden /></Boton></div></div>}</li>;
}
const faltanEn = (e, c) => e.fuentes.filter((f) => !f.transcripcion && !f.escritas?.[c.id]).length;
/** Dónde va y cuándo se pide. */
export function AjustesControl({ e, c }) {
  const saltos = saltosDeControl(e, c), lugares = [{ id: "inicio", nombre: "Al inicio" }, ...conLugar(e).map((v) => ({ id: `tras ${v.id}`, nombre: `Después de ${nombreVariable(v)}` })), { id: "final", nombre: "Al final" }], texto = c.al === "antes" || c.al === "tras" ? variableDe(e, c.de) && `${c.al === "antes" ? "antes" : "después"} de ${nombreVariable(variableDe(e, c.de))}` : c.al === "final" ? "al final" : "al inicio";
  return <div className="editor"><h2>{CONTROLES[c.clase].nombre}</h2><p className="apagado">{c.clase === "nota" ? "Un texto que se lee. No pide respuesta." : c.clase === "texto" ? "Se lee con las palabras de cada persona. No entra en las cuentas." : "Su respuesta queda en Kobo: no se carga en la base ni entra en las cuentas."}</p>
    {c.clase === "texto" && <><label className="casilla"><input type="checkbox" checked={seGuarda(c)} onChange={(x) => { const si = x.target.checked; cambiarEstudio((y) => ({ control: y.control.map((z) => (z.id === c.id ? { ...z, ...guardar(z, si) } : z)), ...(!si && sinEscritas(y, c.id)) }), si ? "Las respuestas se leerán en Resultados" : "Las respuestas ya no se guardan"); }} /><span>Leer las respuestas en Resultados</span></label>
      {pideDatoPersonal(c) ? <p className="aviso aviso--medio">{seGuarda(c) ? "Parece pedir un dato personal, y se guardará en el estudio." : "Parece pedir un dato personal. Sin marcar, la respuesta queda solo en Kobo."}</p> : seGuarda(c) && faltanEn(e, c) > 0 && <p className="apagado">{faltanEn(e, c) === 1 ? "Una fuente cargada no trae" : `${faltanEn(e, c)} fuentes cargadas no traen`} estas respuestas. Para leerlas, actualiza cada una en Fuentes con su archivo.</p>}</>}
    {c.clase !== "consentimiento" ? <p className="frase">Va <Ranura rotulo="Lugar" texto={texto} vacio="elegir lugar">{(cerrar) => <Menu e={e} rotulo="Lugar" valor={c.al === "tras" ? `tras ${c.de}` : c.al} opciones={lugares} alElegir={(id) => { cerrar(); const [al, de] = id.split(" "); cambiarEstudio((y) => ({ control: controlesDe(y).map((z) => { if (z.id !== c.id) return z; const { de: _, ...w } = z; return { ...w, al, ...(de && { de }), ...(al === "inicio" && { si: undefined, ademas: undefined, abren: undefined }) }; }) }), "Lugar cambiado"); }} />}</Ranura>{saltos.length > 0 && <> y se pide <Condiciones e={e} de={c} saltos={saltos} rotulo={`Condición de ${c.pregunta || CONTROLES[c.clase].nombre}`} alCambiar={({ si, ademas, abren }) => deControl(c.id, { si, ademas, abren })} /></>}<span className="oculto">.</span></p> : <p className="apagado">Con "No", el formulario termina.</p>}</div>;
}
