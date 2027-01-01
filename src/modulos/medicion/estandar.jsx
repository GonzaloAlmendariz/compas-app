import { Download, FileUp, ImageDown, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { olvidarSesion, useSesion } from "../../estado/sesion.js";
import { fichaDesdeHojas, hojasDeFicha } from "../../datos/ficha-xlsx.js";
import { leerArchivo } from "../../datos/kobo.js";
import { leerPadron } from "../../datos/fuentes.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { CONTINUO, cambiosDesdeFijada, comoSeFijo, cuenta, enLista, esAuto, esFecha, fechaDelRegistro, fijar, identificacion, nombreIndicador, nombreVariable, variableDe } from "../../dominio/medicion/estandar.js";
import { pasarMedicion } from "../../dominio/medicion/editar.js";
import { leerCodigo } from "../../dominio/medicion/ordenar.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Encabezado, cx } from "../../ui/piezas.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";
import { bajar } from "../descargas.jsx";
import { useAcciones } from "./constructor/acciones.js";
import { NoSabeDelEstudio } from "./constructor/sin-dato.jsx";
import { CambiosDelEstudio, PorDecidir } from "./cambios.jsx";
import { Simulados } from "./constructor/simulacro.jsx";
import { MasAjustes } from "./constructor/editor-comun.jsx";
import { EditorVariable } from "./constructor/editores.jsx";
import { EditorIndicador } from "./constructor/indicador-editor.jsx";
import { Formulario } from "./constructor/formulario.jsx";
import { Mapa } from "./constructor/mapa.jsx";
import { useAngosto } from "../../ui/menu.jsx";
import { imagenDelMapa } from "./constructor/imagen-mapa.js";

const PESTANAS = [{ id: "formulario", nombre: "Preguntas" }, { id: "mapa", nombre: "Indicadores" }, { id: "padron", nombre: "Padrón" }];

export function Estandar({ estudio: e, orden, errores, elemento, ir }) {
  const angosto = useAngosto(), pestana = PESTANAS.some((p) => p.id === elemento) ? elemento : "mapa", [sel, elegir] = useSesion("estandar.elegido", null), a = useAcciones(e, elegir);
  const vigente = sel && (sel.tipo === "i" ? e.indicadores.some((i) => i.id === sel.id) : sel.tipo === "s" ? pestana === "formulario" && e.secciones?.some((x) => x.id === sel.id) : sel.tipo === "c" ? pestana === "formulario" && e.control?.some((x) => x.id === sel.id) : variableDe(e, sel.id)) ? sel : null; // al deshacer puede dejar de existir
  const partes = angosto && <Segmentado rotulo="Parte del estándar" opciones={PESTANAS.filter((p) => p.id !== "padron" || pestana === "padron" || !esAuto(identificacion(e)))} valor={pestana} alElegir={(p) => ir("estandar", p === "mapa" ? "" : p)} />;
  return (
    <div className={cx("vista", pestana === "formulario" && "vista--armar", pestana !== "padron" && "vista--ancha")}>
      {pestana !== "formulario" && <Encabezado titulo={PESTANAS.find((p) => p.id === pestana).nombre} detalle={angosto ? "" : e.nombre} recorrido={pestana === "mapa" ? "estandar" : undefined}>{partes}</Encabezado>}
      {pestana === "mapa" ? <PestanaIndicadores ir={ir} e={e} orden={orden} errores={errores} sel={vigente} acciones={a} /> : pestana === "formulario" ? <Formulario e={e} orden={orden} errores={errores} sel={vigente} acciones={a} partes={partes} ir={ir} /> : <PestanaPadron e={e} errores={errores.filter((x) => x.calculo)} />}
    </div>
  );
}

function PestanaIndicadores({ e, ir, orden, errores, sel, acciones: a }) {
  const i = sel?.tipo === "i" && e.indicadores.find((x) => x.id === sel.id), v = sel?.tipo === "v" && variableDe(e, sel.id), panel = useRef(null);
  useEffect(() => {
    if (!sel) return;
    const f = (k) => { if (k.key === "Escape" && !k.defaultPrevented && !document.querySelector(".globo, dialog[open]")) a.elegir(null); };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  });
  useEffect(() => { panel.current?.scrollTo?.(0, 0); }, [sel?.id]);
  return <div className="constructor">
    <Mapa e={e} orden={orden} sel={sel} acciones={a} />
    <aside ref={panel} className={cx("detalle", sel && "detalle--abierto")} aria-label={i ? `Indicador: ${nombreIndicador(i)}` : v ? "Variable" : "Estudio"} data-ayuda="detalle">
      {sel && <button type="button" className="boton boton--icono detalle__cerrar" aria-label="Cerrar el detalle" title="Cerrar el detalle" onClick={() => a.elegir(null)}><X size={18} aria-hidden /></button>}
      {i ? <EditorIndicador key={i.id} e={e} i={i} orden={orden} acciones={a} /> : v ? <EditorVariable key={v.id} e={e} v={v} orden={orden} acciones={a} /> : <DelEstudio e={e} orden={orden} errores={errores} elegir={a.elegir} ir={ir} />}
    </aside>
  </div>;
}

/** Sin nada elegido, el panel muestra el estudio: cómo se llama cada registro, lo que falta y la constancia. */
function DelEstudio({ e, orden, errores, elegir, ir }) {
  const entrada = useRef(null), [error, ponerError] = useState("");
  const abrir = async (f) => {
    ponerError("");
    try { const x = fichaDesdeHojas(leerArchivo(f.name, new Uint8Array(await f.arrayBuffer()))); olvidarSesion(); cambiarEstudio((a) => ({ ...x, nombre: x.nombre || a.nombre, ejemplo: false, fijada: null }), "Ficha cargada"); }
    catch (x) { ponerError(`${f.name}: ${x.message}.`); }
  };
  const poner = (c) => cambiarEstudio(c, "", `estudio:${Object.keys(c)[0]}`), lugar = (x) => (x.indicador ? { tipo: "i", id: x.indicador } : x.variable && { tipo: "v", id: x.variable });
  return <div className="editor">
    <h2>Estudio</h2>
    <PorDecidir e={e} orden={orden} elegir={elegir} />
    <Campo rotulo="Nombre"><input type="text" value={e.nombre} onChange={(x) => poner({ nombre: x.target.value })} /></Campo>
    <div className="linea linea--campos"><Campo rotulo="Registro, en singular"><input type="text" value={e.uno} onChange={(x) => poner({ uno: x.target.value })} /></Campo><Campo rotulo="En plural"><input type="text" value={e.varios} onChange={(x) => poner({ varios: x.target.value })} /></Campo></div>
    <section><h3>{errores.length ? "Por completar" : "Definición"}</h3>
      {errores.length > 0 ? <ul className="errores">{errores.map((x) => <li key={x.texto}>{lugar(x) ? <button type="button" className="boton boton--enlace" onClick={() => elegir(lugar(x))}>{x.texto}</button> : x.seccion || x.control || x.regla ? <button type="button" className="boton boton--enlace" onClick={() => ir("estandar", "formulario")}>{x.texto}</button> : `${x.texto}.`}</li>)}</ul> : <Constancia e={e} />}</section>
    <CambiosDelEstudio e={e} />
    <Simulados e={e} elegir={elegir} ir={ir} />
    <MasAjustes titulo="Cómo se cuentan los registros"><Llegada e={e} />
    <Campo rotulo="Peso de cada registro" nota={e.ponderar ? "Cada fuente indica su columna al cargarla. En una medición sin pesos, todos valen lo mismo." : undefined}><select value={e.ponderar ? "si" : ""} onChange={(x) => cambiarEstudio({ ponderar: x.target.value === "si" }, x.target.value ? "Las cifras usan los pesos de muestreo" : "Las cifras no usan los pesos de muestreo")}><option value="">Todos valen lo mismo</option><option value="si">Según los pesos de muestreo</option></select></Campo>
    <NoSabeDelEstudio e={e} /></MasAjustes>
    <MasAjustes titulo="Ficha en Excel y mapa">
    <section><h3>Ficha en Excel</h3><p className="apagado">Plantilla para cargar indicadores que ya definió el financiador.</p>
      <div className="botones">
        <input ref={entrada} type="file" accept=".xlsx" hidden aria-label="Ficha en Excel" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0]); x.target.value = ""; }} />
        <Boton icono={Download} onClick={() => bajar(`ficha-${idDesde(e.nombre)}.xlsx`, escribirXlsx(hojasDeFicha(e)))}>Descargar ficha</Boton>
        <Boton icono={FileUp} motivo={e.fuentes.length ? "Hay fuentes cargadas con el estándar actual" : ""} onClick={() => entrada.current.click()}>Cargar ficha</Boton>
      </div>{error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}</section>
    <section><h3>Líneas del mapa</h3><dl className="lineas-mapa">{[["", "Suma al indicador o se calcula en él"], ["base", "Limita la base del indicador"], ["interna", "Una variable depende de otra"]].map(([c, t]) => <div key={t}><dt><svg viewBox="0 0 40 12" aria-hidden><path className={c} d="M2 6H38" /></svg></dt><dd>{t}</dd></div>)}</dl>
      {e.variables.length > 1 && <div className="botones"><Boton icono={ImageDown} onClick={async () => bajar(`mapa-${idDesde(e.nombre)}.png`, await imagenDelMapa(e), "image/png")}>Descargar imagen</Boton></div>}</section></MasAjustes>
  </div>;
}

/** Si los registros van todos juntos o en mediciones que se comparan, y qué fecha los ubica en el tiempo. */
function Llegada({ e }) {
  const fechas = e.variables.filter(esFecha), f = fechaDelRegistro(e), ms = [...new Set([...e.fuentes, ...(e.pedidos ?? [])].map((x) => x.medicion))];
  const cambiar = (si) => cambiarEstudio({ continuo: si || undefined, ...(si ? ms.length === 1 && pasarMedicion(e, ms[0], CONTINUO) : pasarMedicion(e, CONTINUO, "base")) }, si ? "Los registros van todos juntos" : "Los registros van por medición");
  return <>
    <Campo rotulo="Registros" nota={e.continuo ? undefined : "Línea base, seguimiento y cierre. Para comparar un antes y un después."}><select value={e.continuo ? "si" : ""} onChange={(x) => cambiar(x.target.value === "si")}><option value="si">Siguen llegando, todos juntos</option><option value="">Por medición</option></select></Campo>
    {fechas.length > 0 && <Campo rotulo="Fecha del registro" nota="Ubica cada registro en su semana, mes o año"><select value={f?.id ?? ""} onChange={(x) => cambiarEstudio({ fecha: x.target.value || null }, "Fecha del registro cambiada")}><option value="">Ninguna</option>{fechas.map((v) => <option key={v.id} value={v.id}>{nombreVariable(v)}</option>)}</select></Campo>}
  </>;
}

function Constancia({ e }) {
  const f = e.fijada, sinNombre = !e.revisor.trim(), cambios = f ? e.indicadores.map((i) => ({ i, que: cambiosDesdeFijada(e, i), antes: comoSeFijo(e, i) })).filter((x) => x.que.length) : [], retirados = f ? f.indicadores.filter((x) => !e.indicadores.some((i) => i.id === x.id)) : [];
  const accion = <>
    <Campo rotulo="Persona responsable"><input type="text" value={e.revisor} onChange={(x) => cambiarEstudio({ revisor: x.target.value }, "", "estudio:revisor")} /></Campo>
    <div className="botones"><Boton tipo={f ? "borde" : "principal"} motivo={sinNombre ? "Falta la persona responsable" : ""} onClick={() => cambiarEstudio((x) => fijar(x, x.revisor.trim(), hoyIso()), "Definición fijada")}>{f ? "Fijar la definición actual" : "Fijar definición"}</Boton></div>
  </>;
  if (!f) return <><p>La definición no está fijada.{e.fuentes.length > 0 && " La constancia indicará que los datos se cargaron antes."}</p>{accion}</>;
  return <>
    <dl className="datos"><div><dt>Fijada</dt><dd>{fecha(f.fecha)}</dd></div><div><dt>Responsable</dt><dd>{f.autor}</dd></div><div><dt>Momento</dt><dd>{f.conDatos ? "Con datos cargados" : "Antes de cargar datos"}</dd></div></dl>
    {cambios.length + retirados.length > 0 && <><div className="aviso aviso--medio aviso--lista"><p>Después de fijarla cambió:</p><ul>{cambios.map(({ i, que, antes }) => <li key={i.id}>{nombreIndicador(i)}: {antes ? enLista(que) : "se añadió"}.{que.includes("cuenta") && ` Antes: ${cuenta({ ...e, variables: f.variables }, antes)}.`}</li>)}{retirados.map((i) => <li key={i.id}>{nombreIndicador(i)}: se retiró.</li>)}</ul></div>{accion}</>}
  </>;
}

function PestanaPadron({ e, errores }) {
  const [texto, poner] = useSesion("padron.texto", ""), id = identificacion(e), listo = !errores.length;
  const leido = texto.trim() && listo ? leerPadron(texto, (c) => leerCodigo(id, c)) : null;
  const grupos = [...new Set(e.padron.map((x) => x.grupo).filter(Boolean))];
  return (
    <section className="bloque">
      <div className="bloque__titulo"><h2>Padrón</h2><p>Lista de {e.varios || "registros"} previstos. Con ella se sabe quién falta y a qué grupo pertenece cada caso.</p></div>
      {e.padron.length > 0 && <dl className="datos"><div><dt>Previstos</dt><dd>{e.padron.length}</dd></div>{grupos.map((g) => <div key={g}><dt>{g}</dt><dd>{e.padron.filter((x) => x.grupo === g).length}</dd></div>)}</dl>}
      <Campo rotulo="Código y grupo, pegados desde una hoja" nota="Una fila por caso. El grupo es opcional."><textarea rows={6} className="codigo" value={texto} onChange={(x) => poner(x.target.value)} placeholder={"H-001\tCon intervención\nH-002\tDe comparación"} /></Campo>
      {leido?.malos.length > 0 && <div className="aviso aviso--medio"><div><p>{contar(leido.malos.length, "código no tiene", "códigos no tienen")} el formato del estándar y no entrará: {leido.malos.slice(0, 8).join(", ")}{leido.malos.length > 8 && " y otros"}.</p></div></div>}
      <div className="botones">
        <Boton tipo="principal" motivo={!listo ? "El estándar tiene errores" : !leido?.filas.length ? "Falta pegar la lista" : ""} onClick={() => { cambiarEstudio({ padron: leido.filas }, `Padrón con ${contar(leido.filas.length, "caso", "casos")}`); poner(""); }}>{leido?.filas.length ? `Guardar ${contar(leido.filas.length, "caso", "casos")}` : "Guardar padrón"}</Boton>
        {e.padron.length > 0 && <Boton onClick={() => cambiarEstudio({ padron: [] }, "Padrón retirado")}>Retirar padrón</Boton>}
      </div>
    </section>
  );
}
