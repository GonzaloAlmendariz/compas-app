// Preguntas de un XLSForm, de un cuestionario o de otro estudio: qué entra, con qué reparos, y qué no se puede calcular.
import { ESTE } from "../../../textos/lugar.js";
import { enCitas, nombreCitado } from "../../../dominio/medicion/citas.js";
import { FileUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { leerArchivo } from "../../../datos/kobo.js";
import { choques, deEstudio } from "../../../datos/de-estudio.js";
import { revisarEstudio } from "../../../datos/almacen.js";
import { TIPO_CIFRADO, TIPO_ESTUDIO } from "../../../datos/cifrado.js";
import { listarEstudios, traerEstudio } from "../../../datos/estudios.js";
import { leerCuestionario, lineasDeTexto } from "../../../datos/leer-cuestionario.js";
import { leerDocx } from "../../../datos/leer-docx.js";
import { leerXlsform, traerPreguntas } from "../../../datos/leer-xlsform.js";
import { registroEn } from "../../../dominio/medicion/registro.js";
import { bastaUna, bloqueada, conIndicador, cuenta, enLista, identificacion, nombreSeccion, nombreVariable, reglaConCodigos, respuesta, saltosDe, variableDe, variablesDe } from "../../../dominio/medicion/estandar.js";
import { clave } from "../../../dominio/util.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { contar, fecha } from "../../../textos/formatos.js";
import { Boton, Dialogo } from "../../../ui/piezas.jsx";

/** El estándar de un estudio guardado en un archivo. */
function deArchivo(texto) {
  let x; try { x = JSON.parse(texto); } catch { throw new Error("no es un estudio de Compás"); }
  if (x?.tipo === TIPO_CIFRADO) throw new Error("tiene contraseña. Ábrelo en Inicio y después vuelve a este estudio: quedará en la lista");
  if (x?.tipo !== TIPO_ESTUDIO) throw new Error("no es un estudio de Compás");
  return revisarEstudio(x.estudio);
}
/** Diálogo para traer preguntas de un XLSForm, de un Word, de otro estudio o de un texto pegado. alLeer recibe lo leído. */
export function TraerPreguntas({ e, alLeer }) {
  const entrada = useRef(null), [abierto, abrirlo] = useState(false), [texto, escribir] = useState("");
  const leido = (x) => { abrirlo(false); escribir(""); alLeer(x); };
  const otros = abierto ? listarEstudios().filter((x) => x.id !== e.semilla) : [], deOtro = (o) => leido({ archivo: o.nombre || "Sin nombre", leido: deEstudio(o), estudio: true });
  const abrir = async (f) => { try { if (/\.json$/i.test(f.name)) return deOtro(deArchivo(await f.text())); const b = new Uint8Array(await f.arrayBuffer()); if (/\.docx?$/i.test(f.name)) leido({ archivo: f.name, leido: conAlgo(leerCuestionario(leerDocx(b))) }); else leido({ archivo: f.name, leido: leerXlsform(leerArchivo(f.name, b)) }); } catch (x) { leido({ archivo: f.name, error: `${f.name}: ${x.message}.` }); } };
  const hay = texto.trim() ? leerCuestionario(lineasDeTexto(texto)) : null, n = hay ? hay.preguntas.length + hay.control.length + (hay.codigo ? 1 : 0) : 0;
  return <><input ref={entrada} type="file" accept=".xlsx,.docx,.json" hidden aria-label="XLSForm existente" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0]); x.target.value = ""; }} /><Boton icono={FileUp} onClick={() => abrirlo(true)}>Traer preguntas</Boton>
    {abierto && <Dialogo titulo="Traer preguntas" alCerrar={() => abrirlo(false)} acciones={<><Boton onClick={() => abrirlo(false)}>Cancelar</Boton><Boton tipo="principal" motivo={!hay ? "Falta pegar el cuestionario" : !n ? "No se reconoce ninguna pregunta" : ""} onClick={() => leido({ archivo: "pegado", leido: hay })}>{n ? `Revisar ${contar(n, "pregunta", "preguntas")}` : "Revisar preguntas"}</Boton></>}>
      <div className="traer"><Boton icono={FileUp} onClick={() => entrada.current.click()}>Abrir archivo</Boton><span className="apagado">XLSForm (.xlsx), cuestionario en Word (.docx) o estudio de Compás (.json)</span></div>
      {otros.length > 0 && <div className="traer__estudios"><h3>Otros estudios en {ESTE}</h3><ul>{otros.map((x) => <li key={x.id}><b>{x.nombre || "Sin nombre"}</b><span className="apagado">{fecha(x.fecha)}</span><Boton className="boton--compacto" aria-label={`Traer de ${x.nombre || "Sin nombre"}`} onClick={() => { try { deOtro(traerEstudio(x.id)); } catch { leido({ archivo: x.nombre, error: `"${x.nombre}" no se puede leer.` }); } }}>Usar su estándar</Boton></li>)}</ul></div>}
      <label className="campo"><span>Cuestionario en texto</span><textarea rows={11} value={texto} onChange={(x) => escribir(x.target.value)} placeholder={EJEMPLO} /></label></Dialogo>}</>;
}
const EJEMPLO = "1. ¿Tiene huerto?\n   a) Sí\n   b) No (pase a la 3)\n2. ¿Cuántos kilos cosechó? ____ kilos";
/** Un estudio recién creado toma el título del formulario. */
const SIN_NOMBRE = "Estudio nuevo";
const conAlgo = (l) => { if (!l.preguntas.length && !l.control.length && !l.codigo) throw new Error("no se reconoce ninguna pregunta. Copia su texto y pégalo"); return l; };

/** Las respuestas se leen aquí mismo, para comprobar lo que se reconoció. */
const conRespuestas = (v) => (v.opciones ? `${v.clase === "multiple" ? "Varias opciones" : "Una opción"}: ${v.opciones.slice(0, 8).map((o) => o.rotulo).join(", ")}${v.opciones.length > 8 ? ` y ${v.opciones.length - 8} más` : ""}` : v.op === "cuenta" ? `Conteo de ${contar(v.cuentan.length, "condición", "condiciones")}` : reglaConCodigos(v));
export function PreguntasLeidas({ e, archivo, leido, error, estudio, cerrar }) {
  const { iguales, no } = leido ? choques(e, leido) : { iguales: new Map(), no: new Set() };
  const quietas = leido?.preguntas.filter((p) => e.variables.some((v) => v.id === p.variable.id) && !iguales.has(p.variable.id)).length ?? 0;
  const ya = new Set(e.variables.map((v) => v.id)), nuevas = leido?.preguntas.filter((p) => !ya.has(p.variable.id) && !no.has(p.variable.id)) ?? [], [elegidas, elegir] = useState(() => nuevas.map((p) => p.variable.id)), id = identificacion(e);
  const libre = leido?.codigo && !bloqueada(e, id.id) && !e.variables.some((v) => v !== id && v.id === leido.codigo.id), [codigo, usarCodigo] = useState(Boolean(libre)), [conControl, traerControl] = useState(true), yaHay = new Set([...(e.control ?? []), ...e.variables, ...e.indicadores].map((x) => x.id)), deControl = leido?.control.filter((c) => !yaHay.has(c.id)) ?? [], conCondicion = conControl ? deControl.filter((c) => c.avisos.some((x) => x.startsWith("No se pudo leer su condición") || x.startsWith("No se pudo leer la condición"))).length : 0, [conserva, conservarlas] = useState(true), caja = useRef(null), hechos = new Set(e.indicadores.map((i) => clave(i.nombre))), porTraer = leido?.indicadores.filter((x) => !hechos.has(clave(x.indicador.nombre)) && !variablesDe(x.indicador).some((v) => no.has(v))) ?? [], [suyos, elegirSuyos] = useState(() => porTraer.map((x) => x.indicador.id));
  useEffect(() => { caja.current?.focus({ preventScroll: true }); }, [archivo]);
  if (error) return <div className="aviso aviso--critico-suave" role="alert"><div><p>{error}</p><Boton tipo="enlace" onClick={cerrar}>Cerrar</Boton></div></div>;
  const r = traerPreguntas(e, leido, elegidas, codigo && libre, conControl, suyos, conserva), deMas = r.nuevas - elegidas.length, deEq = (r.estudio.equivalencias?.length ?? 0) - (e.equivalencias?.length ?? 0), deRegla = (r.estudio.reglas?.length ?? 0) - (e.reglas?.length ?? 0), seccion = (v) => { const s = leido.secciones.find((x) => x.id === v.seccion); return s ? nombreSeccion(s) : ""; };
  const suyo = { ...e, variables: [...leido.preguntas.map((p) => p.variable), ...e.variables] }, ver = (t) => enCitas(t, (id) => nombreCitado({ ...suyo, repeticiones: leido.repeticiones, control: leido.control }, id));
  const PARTES = ["variables", "secciones", "indicadores", "control", "reglas", "idiomas", "repeticiones", "avisos", "equivalencias"], entran = [r.nuevas && contar(r.nuevas, "pregunta", "preguntas"), suyos.length && contar(suyos.length, "indicador", "indicadores")].filter(Boolean).join(" y ");
  const trata = e.nombre === SIN_NOMBRE && e.uno === "hogar" && !e.fuentes.length ? registroEn(leido.nombre, leido.codigo?.pregunta) : null, registro = trata?.uno !== e.uno ? trata : null; // un estudio nuevo dice "hogar" hasta saber de qué trata
  const guardar = () => { cambiarEstudio(() => ({ ...Object.fromEntries(PARTES.filter((k) => r.estudio[k]).map((k) => [k, r.estudio[k]])), ...(leido.nombre && e.nombre === SIN_NOMBRE && { nombre: leido.nombre }), ...registro }), entran ? `${r.nuevas + suyos.length === 1 ? "Se añadió" : "Se añadieron"} ${entran}` : "Formulario leído"); cerrar(); document.querySelector("main")?.scrollTo?.(0, 0); // lo añadido se ve desde el inicio
  };
  const cuentaDe = (i) => cuenta(conIndicador({ ...e, variables: [...leido.preguntas.map((p) => p.variable), ...e.variables], secciones: leido.secciones, indicadores: [i] }, i.id));
  return <section className="bloque leidas" ref={caja} tabIndex={-1} aria-label={`${estudio ? "Estudio" : "Formulario"} ${archivo}`}>
    <div className="bloque__titulo"><h2>{archivo === "pegado" ? "Cuestionario pegado" : estudio ? `Estándar de "${archivo}"` : `Formulario ${archivo}`}</h2>{conserva ? null : <p>Las que no usa un indicador quedan fuera del formulario hasta incluirlas, unirlas a uno o marcarlas como cruce.</p>}</div>
    {libre && <label className="casilla"><input type="checkbox" checked={codigo} onChange={(x) => usarCodigo(x.target.checked)} /><span>Usar "{leido.codigo.pregunta || leido.codigo.original}" como código del registro</span></label>}
    {porTraer.length > 0 && <><h3>{estudio ? "Indicadores" : "Indicadores que calcula"}</h3><ul className="leidas__lista leidas__indicadores">{porTraer.map(({ indicador: i, avisos }) => <li key={i.id}><label className="casilla"><input type="checkbox" checked={suyos.includes(i.id)} onChange={(x) => elegirSuyos(x.target.checked ? [...suyos, i.id] : suyos.filter((y) => y !== i.id))} /><span>{i.nombre}<small>{cuentaDe(i)}</small>{avisos.map((a) => <small key={a} className="tono--medio">{a}.</small>)}</span></label></li>)}</ul><h3>Preguntas</h3></>}
    {nuevas.length > 0 ? <ul className="leidas__lista">{nuevas.map(({ variable: v, avisos }) => <li key={v.id}><label className="casilla"><input type="checkbox" checked={elegidas.includes(v.id)} onChange={(x) => elegir(x.target.checked ? [...elegidas, v.id] : elegidas.filter((y) => y !== v.id))} /><span>{ver(v.pregunta) || nombreVariable(v)}<small>{[conRespuestas(v), seccion(v) && `Sección ${seccion(v)}`].filter(Boolean).join(". ")}</small>{saltosDe(v).length > 0 && <small>Solo si {saltosDe(v).map((c) => `"${nombreVariable(variableDe(suyo, c.v))}" es ${respuesta(suyo, c)}`).join(bastaUna(v) ? " o " : " y ")}</small>}{avisos.map((a) => <small key={a} className="tono--medio">{a}.</small>)}</span></label></li>)}</ul> : <p>Todas sus preguntas ya están en el estándar.</p>}
    {nuevas.length > 0 && <label className="casilla"><input type="checkbox" checked={conserva} onChange={(x) => conservarlas(x.target.checked)} /><span>Incluir en el formulario las que no tienen indicador<small>{conserva ? "Se preguntan en Kobo y sus resultados se muestran por pregunta. Después eliges cuáles quitar" : "Quedan en el estudio, fuera del formulario que se descarga"}</small></span></label>}
    {nuevas.length > 0 && quietas > 0 && <p className="apagado">{contar(quietas, "pregunta ya está", "preguntas ya están")} en el estándar y no cambia{quietas === 1 ? "" : "n"}.</p>}
    {iguales.size > 0 && <div className="leidas__choques"><p className="tono--medio">{contar(iguales.size, "variable ya está aquí con el mismo nombre de columna y dice otra cosa", "variables ya están aquí con el mismo nombre de columna y dicen otra cosa")}. No {iguales.size === 1 ? "cambia" : "cambian"}, y lo que depende de {iguales.size === 1 ? "ella" : "ellas"} no se trae.</p><ul className="leidas__fuera">{[...iguales].map(([v, que]) => <li key={v}><span>{nombreVariable(variableDe(e, v))}</span><span className="apagado">{que.charAt(0).toUpperCase() + que.slice(1)}</span></li>)}</ul></div>}
    {(r.estudio.repeticiones ?? []).filter((g) => !e.repeticiones?.some((y) => y.id === g.id)).map((g) => <p key={g.id} className="apagado">Por cada {g.uno} se pregunta {enLista(g.preguntas.map((p) => `"${ver(p.pregunta)}"`))}. {conserva ? "Van en el formulario. A la base llega lo que un indicador resume." : "Cada una entra al formulario cuando un indicador la usa."}</p>)}
    {deControl.length > 0 && <><label className="casilla"><input type="checkbox" checked={conControl} onChange={(x) => traerControl(x.target.checked)} /><span>Traer {contar(deControl.length, "dato de control", "datos de control")}<small>No se calculan: {enLista(deControl.map((c) => ver(c.pregunta)))}</small></span></label>{conControl && conCondicion > 0 && <p className="tono--medio">{contar(conCondicion, "tenía una condición que no se pudo leer y se pedirá siempre", "tenían una condición que no se pudo leer y se pedirán siempre")}.</p>}{r.sinControl.length > 0 && <p className="apagado">{contar(r.sinControl.length, "depende de una respuesta que no se trae y no entra", "dependen de una respuesta que no se trae y no entran")}: {enLista(r.sinControl.map((c) => `"${ver(c.pregunta)}"`))}.</p>}{conControl && deControl.flatMap((c) => c.avisos.filter((x) => x.startsWith("Citaba")).map((x) => <p key={`${c.id} ${x}`} className="tono--medio">"{ver(c.pregunta)}": {x.charAt(0).toLowerCase() + x.slice(1)}.</p>))}</>}
    {leido.omitidas.length > 0 && <details><summary>No entran <span className="apagado">{leido.omitidas.length}</span></summary><ul className="leidas__fuera">{leido.omitidas.map((o, k) => <li key={k}><span>{o.nombre}</span><span className="apagado">{o.motivo}</span></li>)}</ul></details>}
    {registro && <p className="apagado">Cada registro se llamará "{registro.uno}", por el {registroEn(leido.nombre) ? "título" : "texto de su código"}. Se cambia en el panel del estudio.</p>}
    {deMas > 0 && <p className="apagado">{deMas === 1 ? "Se añade 1 más, porque" : `Se añaden ${deMas} más, porque`} las elegidas dependen de {deMas === 1 ? "ella" : "ellas"}.</p>}
    {leido.original && <p className="tono--medio">No trae textos en español. Los que están en {leido.original.nombre.toLowerCase()} quedan guardados en ese idioma y ocupan también el lugar del español, hasta que lo escribas en cada pregunta.</p>}
    {leido.idiomas.some((l) => l !== leido.original) && <p className="apagado">Sus textos en {enLista(leido.idiomas.filter((l) => l !== leido.original).map((l) => l.nombre.toLowerCase()))} entran como traducción.</p>}
    {deEq > 0 && <p className="apagado">{deEq === 1 ? "Con ellas entra 1 equivalencia ya resuelta" : `Con ellas entran ${deEq} equivalencias ya resueltas`}. Se propone{deEq === 1 ? "" : "n"} en Revisión cuando la misma respuesta aparezca en una fuente.</p>}
    {deRegla > 0 && <p className="apagado">{deRegla === 1 ? "Con ellas entra 1 regla" : `Con ellas entran ${deRegla} reglas`} de coherencia.</p>}
    <div className="botones"><Boton tipo="principal" motivo={!entran && !(codigo && libre) && !(conControl && deControl.length) ? "Falta elegir una pregunta" : ""} onClick={guardar}>{entran ? `Añadir ${entran}` : codigo && libre ? "Usar el código" : "Añadir datos de control"}</Boton><Boton onClick={cerrar}>Cancelar</Boton></div>
  </section>;
}
