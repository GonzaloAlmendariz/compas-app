import { sinConsentimiento } from "../../dominio/medicion/control.js";
import { porResolver, unionesDe } from "../../dominio/medicion/ordenar.js";
import { FileUp, Keyboard, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSesion } from "../../estado/sesion.js";
import { armarFuente, emparejar, faltaParaCargar, hojaPrincipal, medicionDelTexto, nombreDeArchivo, proponerFijos, yaCargados } from "../../datos/fuentes.js";
import { columnasDeTabla, columnasDeTablas, faltaEnTabla, juntarPorCodigo, proponerTablas, repartirTabla, tablaPropia } from "../../datos/integrantes.js";
import { enUso, nombreRepeticion } from "../../dominio/medicion/repeticiones.js";
import { conHojasUnidas, corteDeMedicion, filaDeEncabezado, hojaDelEstandar, hojasConDatos, nombresDe, tablaDesde } from "../../datos/hojas.js";
import { leerArchivo } from "../../datos/kobo.js";
import { esConsulta } from "../../datos/consulta.js";
import { leerPlantilla } from "../../datos/plantilla.js";
import { actualizarFuente } from "../../dominio/medicion/actualizar.js";
import { identificacion, MEDICIONES, nombreMedicion, nombreVariable, paraCargar, preguntasDe, preguntasDelIndicador, trae } from "../../dominio/medicion/estandar.js";
import { estadoPedidos, pedidoDelArchivo } from "../../dominio/medicion/pedidos.js";
import { CLASES, clasesEn } from "../../dominio/medicion/personales.js";
import { clave, limpio } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Encabezado, cx } from "../../ui/piezas.jsx";
import { Pedidos } from "./pedidos.jsx";
import { NuevaTranscripcion, Transcripcion } from "./transcripcion.jsx";

const PREGUNTA = [["sin_confirmar", "Sin confirmar"], ["igual", "Equivalente"], ["distinta", "No equivalente"]];

/** Vuelve a proponer las columnas cuando cambia la hoja o la fila de encabezado. */
function conTabla(e, previa, iHoja, fila, sinTotales = true, corte = null) {
  const hoja = tablaDesde(previa.hojas[iHoja], fila, { sinTotales, corte, nombres: nombresDe(e) }), pares = emparejar(e, hoja), antes = e.fuentes.find((f) => f.id === previa.reemplaza)?.columnas;
  const columnas = Object.fromEntries(Object.entries(pares).map(([v, x]) => [v, x.columna]));
  if (antes) for (const v of paraCargar(e)) { const j = hoja.filas[0].indexOf(antes[v.id]); if (antes[v.id] && j >= 0) columnas[v.id] = j; } // la fuente ya tenía sus columnas elegidas
  const codigo = columnas[identificacion(e).id], propias = previa.fijosDe ? {} : tablaPropia(e, hoja, codigo), unir = { ...(!previa.fijosDe && proponerTablas(e, previa.hojas, iHoja, hoja, codigo)), ...Object.fromEntries(Object.entries(propias).map(([k, t]) => [k, { iHoja, fila, ...t }])) };
  const deCadaUno = new Set(Object.values(propias).flatMap((t) => Object.values(t.columnas))); for (const v of Object.keys(columnas)) if (deCadaUno.has(columnas[v])) delete columnas[v];
  const texto = previa.hojas[iHoja], previos = e.fuentes.find((f) => f.id === previa.reemplaza)?.fijos, fijos = previa.fijosDe ?? previos ?? proponerFijos(e, [nombreDeArchivo(previa.archivo), texto.nombre, ...texto.filas.slice(0, fila).flat()], columnas);
  return { ...previa, iHoja, fila, sinTotales, corte, hoja, por: antes ? {} : pares, columnas, unir, fijos, porArchivo: previa.fijosDe || previos ? {} : fijos };
}

/** Lo que se va a cargar: la hoja con una fila por registro, las tablas repartidas y las variables que salen de ellas. */
function conIntegrantes(e, previa) {
  const codigo = previa.columnas[identificacion(e).id], elegidas = enUso(e).filter((r) => previa.unir[r.id]), falta = elegidas.map((r) => faltaEnTabla(r, previa.unir[r.id])).find(Boolean) ?? "", listas = elegidas.filter((r) => !faltaEnTabla(r, previa.unir[r.id]));
  const suya = (r) => previa.unir[r.id].iHoja === previa.iHoja, hoja = codigo !== undefined && listas.some(suya) ? juntarPorCodigo(e, previa.hoja, codigo) : previa.hoja;
  const tablas = listas.map((r) => { const t = previa.unir[r.id]; return repartirTabla(e, r, { ...t, ...(suya(r) && { une: codigo }), hija: suya(r) ? previa.hoja : tablaDesde(previa.hojas[t.iHoja], t.fila) }, hoja, codigo); });
  const extra = columnasDeTablas(e, tablas, previa.columnas);
  return { ...previa, hoja, tablas, extra, falta, puestas: { ...previa.columnas, ...Object.fromEntries(Object.keys(extra).map((v) => [v, `tabla ${v}`])) } };
}

const dePedido = (q) => ({ pedido: q.id, nombre: q.nombre, medicion: q.medicion });
/** Si el responsable tiene a su cargo una región y el archivo no la trae, el valor vale para todo el archivo. */
const conParteDe = (q, p) => (q?.parte && p.columnas[q.parte.variable] === undefined ? { ...p, fijos: { ...p.fijos, [q.parte.variable]: q.parte.valor } } : p);

async function leerPrevia(e, f, reemplaza) {
  const hojas = leerArchivo(f.name, new Uint8Array(await f.arrayBuffer())), plantilla = !esConsulta(hojas) && leerPlantilla(e, hojas), todas = e.fuentes.map((x) => x.medicion);
  const base = { archivo: f.name, nombre: nombreDeArchivo(f.name), medicion: !todas.length ? "base" : todas.every((m) => m === todas[0]) ? todas[0] : "", pregunta: "sin_confirmar", pedido: "", reemplaza };
  if (esConsulta(hojas)) throw new Error("Es una consulta con respuestas. Se carga en Revisión, en Consultas a las fuentes");
  if (plantilla) {
    if (plantilla.deOtro) throw new Error("La plantilla es de otro estudio");
    if (plantilla.vacia) throw new Error("La plantilla no tiene ninguna respuesta");
    const p = plantilla.pedido, recibida = p && e.fuentes.some((x) => x.id === p.fuente) ? p.fuente : undefined;
    return conTabla(e, { ...base, ...(p && { nombre: p.nombre, medicion: p.medicion, pedido: p.id }), pregunta: "igual", hojas: [plantilla.hoja], fijosDe: plantilla.fijos, reemplaza: reemplaza ?? recibida }, 0, 0);
  }
  const q = reemplaza ? null : pedidoDelArchivo(e, f.name); if (q) Object.assign(base, { ...dePedido(q), propuesto: q.id });
  hojaPrincipal(hojas); // rechaza un archivo vacío
  const utiles = conHojasUnidas(e, hojasConDatos(hojas)), i = hojaDelEstandar(e, utiles), fila = filaDeEncabezado(e, utiles[i].filas), p = conParteDe(q, conTabla(e, { ...base, hojas: utiles }, i, fila));
  const antes = e.fuentes.find((x) => x.id === reemplaza)?.corte, corte = reemplaza ? antes : corteDeMedicion(p.hoja.partes, MEDICIONES);
  if (corte) return conParte(e, p, corte);
  if (reemplaza || q) return p;
  // El nombre o el título suelen decir la medición. Si no, y sus casos ya están cargados con las mismas preguntas, la elige la persona
  const dicha = medicionDelTexto(f.name, ...utiles[i].filas.slice(0, fila).flat()), ya = dicha || !p.medicion ? { n: 0 } : yaCargados(e, p.hoja, p.columnas, p.medicion);
  return { ...p, medicion: dicha || (ya.n > ya.total / 2 ? "" : p.medicion), porMedicion: Boolean(dicha) };
}
const medicionDe = (valor) => MEDICIONES.find((m) => clave(m.nombre) === clave(valor) || m.id === clave(valor))?.id;
/** Carga solo una parte de las filas. El nombre y la medición siguen a esa parte. */
function conParte(e, previa, corte) {
  const raiz = previa.raiz ?? previa.nombre, p = conTabla(e, { ...previa, raiz }, previa.iHoja, previa.fila, previa.sinTotales, corte);
  return previa.reemplaza ? p : { ...p, nombre: corte ? `${raiz}, ${corte.valor.toLowerCase()}` : raiz, medicion: (corte && medicionDe(corte.valor)) || previa.medicion };
}

export function Fuentes(p) {
  const f = p.elemento && p.estudio.fuentes.find((x) => x.id === p.elemento && x.transcripcion);
  return f ? <Transcripcion key={f.id} e={p.estudio} f={f} ir={p.ir} /> : <Lista {...p} />;
}

function Lista({ estudio: e, orden, rev, ir }) {
  const entrada = useRef(null), actual = useRef(undefined), [previa, poner] = useSesion("fuentes.previa", null), [cola, encolar] = useState([]), [error, ponerError] = useState(""), [encima, ponerEncima] = useState(false), [nueva, transcribir] = useState(false);
  const abrir = async (archivos, reemplaza, estudio = e) => {
    const [f, ...resto] = archivos; if (!f) return;
    ponerError(""); poner(null); encolar(resto);
    try { poner(await leerPrevia(estudio, f, reemplaza)); }
    catch (x) { ponerError(`${f.name}: ${x.message}.`); }
  };
  const elegir = (id) => { actual.current = id; entrada.current.multiple = !id; entrada.current.click(); };
  const siguiente = (cambio) => { poner(null); if (cola.length) abrir(cola, undefined, { ...e, ...cambio }); };
  const cargar = () => {
    const f = armarFuente(e, { ...conIntegrantes(e, previa), cargada: hoyIso() }), cambio = { fuentes: [...e.fuentes, f], ...(previa.pedido && { pedidos: e.pedidos.map((p) => (p.id === previa.pedido ? { ...p, fuente: f.id } : p)) }) };
    cambiarEstudio(cambio, `${contar(f.filas.length, "registro cargado", "registros cargados")} de "${f.nombre}"`);
    // Si el archivo se carga por partes, sigue con la que falta
    const hechas = [...(previa.hechas ?? []), previa.corte?.valor], otra = previa.corte && previa.hoja.partes.find((p) => p.columna === previa.corte.columna)?.valores.find((v) => !hechas.includes(v));
    if (otra) return poner({ ...conParte({ ...e, ...cambio }, { ...previa, hechas, pedido: "" }, { ...previa.corte, valor: otra }), columnas: previa.columnas, fijos: previa.fijos });
    siguiente(cambio);
  };
  const reemplazo = useMemo(() => {
    const f = previa?.reemplaza && e.fuentes.find((x) => x.id === previa.reemplaza); if (!f) return null;
    return { f, ...actualizarFuente(e, f, armarFuente(e, { ...conIntegrantes(e, previa), nombre: f.nombre, cargada: hoyIso() })) };
  }, [e, previa]);
  const actualizar = () => { const { fuentes, valores, repetidos, f } = reemplazo, cambio = { fuentes, valores, repetidos }; cambiarEstudio(cambio, `"${f.nombre}" actualizada con ${previa.archivo}`); siguiente(cambio); };
  const decididas = (f) => Object.keys(e.valores).filter((k) => k.split("|")[1] === f.id).length + Object.values(e.repetidos).filter((d) => d.registro.startsWith(`${f.id}:`)).length;
  const quitar = (f) => cambiarEstudio((x) => ({
    fuentes: x.fuentes.filter((y) => y.id !== f.id), valores: Object.fromEntries(Object.entries(x.valores).filter(([k]) => k.split("|")[1] !== f.id)), repetidos: Object.fromEntries(Object.entries(x.repetidos).filter(([, d]) => !d.registro.startsWith(`${f.id}:`))),
  }), `Fuente retirada: ${f.nombre}${decididas(f) ? `, con ${contar(decididas(f), "decisión", "decisiones")}` : ""}`);
  const poneF = (id, c, texto) => cambiarEstudio((x) => ({ fuentes: x.fuentes.map((f) => (f.id === id ? { ...f, ...c } : f)) }), texto);
  const pend = (f) => porResolver(rev, f);
  const usadas = new Set(e.indicadores.flatMap((i) => preguntasDelIndicador(e, i).map((v) => v.id))), deIndicadores = (f) => e.variables.filter((v) => usadas.has(v.id) && trae(f, v.id));
  const cuantas = (f, x) => deIndicadores(f).filter((v) => (f.preguntas[v.id] ?? "sin_confirmar") === x).length, sinConfirmar = (f) => cuantas(f, "sin_confirmar") > 0;
  const estadoPreguntas = (f) => { const n = deIndicadores(f).length, d = cuantas(f, "distinta"), s = cuantas(f, "sin_confirmar"); return !n ? "No trae preguntas de los indicadores" : s ? `${contar(s, "pregunta", "preguntas")} por confirmar` : d ? `${contar(d, "pregunta no equivalente", "preguntas no equivalentes")}` : n === 1 ? "La pregunta es equivalente" : `Las ${n} preguntas son equivalentes`; };
  const pedidos = useMemo(() => estadoPedidos(e, orden, hoyIso()), [e, orden]);

  return (
    <div className="vista">
      <Encabezado titulo="Fuentes" detalle={`${contar(e.fuentes.length, "fuente", "fuentes")}${pedidos.length ? `, ${contar(pedidos.filter((x) => x.estado !== "recibida").length, "por recibir", "por recibir")}` : ""}`} />
      <section className="bloque">
        <div className={cx("soltar", encima && "es-encima")} onDragOver={(x) => { x.preventDefault(); ponerEncima(true); }} onDragLeave={() => ponerEncima(false)} onDrop={(x) => { x.preventDefault(); ponerEncima(false); abrir([...x.dataTransfer.files]); }}>
          <input ref={entrada} type="file" accept=".xlsx,.csv,.ods" multiple hidden aria-label="Archivo de una fuente" onChange={(x) => { const id = actual.current, l = [...x.target.files]; actual.current = undefined; abrir(l, id); x.target.value = ""; }} />
          <Boton tipo={previa ? "borde" : "principal"} icono={FileUp} onClick={() => elegir()}>Elegir archivos</Boton><Boton icono={Keyboard} onClick={() => transcribir(true)}>Transcribir documentos</Boton>
          <p>Plantillas devueltas, exportaciones de Kobo, Excel (.xlsx), LibreOffice (.ods) o CSV. Los archivos se leen en este equipo y no se envían a ningún servidor.</p>
        </div>
        {nueva && <NuevaTranscripcion e={e} libres={pedidos.filter((x) => x.estado !== "recibida")} ir={ir} cerrar={() => transcribir(false)} />}
        {error && <div className="aviso aviso--critico-suave" role="alert"><div><p>{error}</p>{cola.length > 0 && <Boton tipo="enlace" onClick={() => abrir(cola)}>Seguir con el siguiente archivo</Boton>}</div></div>}
        {previa && <Previa e={e} previa={previa} poner={poner} cargar={cargar} reemplazo={reemplazo} actualizar={actualizar} pedidos={pedidos} cola={cola.length} cancelar={() => siguiente({})} />}
      </section>
      <Pedidos e={e} orden={orden} pedidos={pedidos} />
      {MEDICIONES.map((m) => [m, e.fuentes.filter((f) => f.medicion === m.id)]).filter(([, l]) => l.length).map(([m, l]) => (
        <section key={m.id} className="grupo">
          <h2>{m.nombre}</h2>
          {l.map((f) => { const n = pend(f), de = pedidos.find((x) => x.fuente === f.id); return (
            <article key={f.id} className="bloque bloque--fuente" aria-label={f.nombre}>
              <div className="bloque__titulo bloque__titulo--accion"><div><h3>{f.nombre}</h3><p>{de?.responsable && `${de.responsable}, `}{f.archivo}, {contar(f.filas.length, "registro", "registros")}, {fecha(f.cargada)}</p></div>
                <div className="botones">{n > 0 ? <Boton tipo="enlace" onClick={() => ir("decisiones")}>{contar(n, "dato por revisar", "datos por revisar")}</Boton> : <span className="apagado">Sin datos por revisar</span>}{f.transcripcion ? <Boton icono={Keyboard} className="boton--compacto" aria-label={`Transcribir en ${f.nombre}`} onClick={() => ir("fuentes", f.id)}>Transcribir</Boton> : <Boton icono={RefreshCw} className="boton--compacto" aria-label={`Actualizar ${f.nombre}`} onClick={() => elegir(f.id)}>Actualizar</Boton>}<Boton tipo="icono" aria-label={`Retirar ${f.nombre}`} title="Retirar la fuente" onClick={() => quitar(f)}><Trash2 size={16} aria-hidden /></Boton></div></div>
              {unionesDe(orden, f).map((x) => <p key={x.nombre} className="apagado">{contar(x.n, "registro se completa", "registros se completan")} con "{x.nombre}" por su código.</p>)}
              <details className="fuente__detalle" open={sinConfirmar(f) || undefined}><summary>Columnas y preguntas <span>{estadoPreguntas(f)}</span></summary>
              <dl className="pares">{preguntasDe(e).map((v) => <div key={v.id}><dt>{nombreVariable(v)}</dt><dd>{f.columnas[v.id] ? <code>{f.columnas[v.id]}</code> : trae(f, v.id) ? `${v.opciones?.find((o) => o.valor === f.fijos[v.id])?.rotulo}, igual en todo el archivo` : <span className="apagado">Sin columna</span>}</dd></div>)}</dl>
              <div className="rejilla rejilla--justa">
                <Campo rotulo="Medición"><select value={f.medicion} onChange={(x) => poneF(f.id, { medicion: x.target.value }, `"${f.nombre}" pasa a ${nombreMedicion(x.target.value).toLowerCase()}`)}>{MEDICIONES.map((y) => <option key={y.id} value={y.id}>{y.nombre}</option>)}</select></Campo>
              </div>
              <Equivalencia f={f} preguntas={deIndicadores(f)} poner={(c, texto) => poneF(f.id, c, texto)} /></details>
            </article>); })}
        </section>))}
    </div>
  );
}

/** Si cada pregunta de un indicador se hizo igual que en el estándar, y qué opciones faltaban. De eso depende comparar dos mediciones. */
function Equivalencia({ f, preguntas, poner }) {
  return (
    <div className="equivalencia" role="group" aria-label={`Preguntas de los indicadores en ${f.nombre}`}>
      <h4>Preguntas de los indicadores</h4>
      {preguntas.map((v) => { const sin = f.sinOpciones[v.id] ?? [], n = nombreVariable(v); return (
        <div key={v.id} className="equivalencia__fila">
          <Campo rotulo={n}><select value={f.preguntas[v.id] ?? "sin_confirmar"} onChange={(x) => poner({ preguntas: { ...f.preguntas, [v.id]: x.target.value } }, `"${n}" en "${f.nombre}": ${PREGUNTA.find(([y]) => y === x.target.value)[1].toLowerCase()}`)}>{PREGUNTA.map(([y, t]) => <option key={y} value={y}>{t}</option>)}</select></Campo>
          {v.opciones && <fieldset className="casillas"><legend>Opciones que esta fuente no ofrecía</legend>{v.opciones.map((o) => <label key={o.valor} className="casilla"><input type="checkbox" checked={sin.includes(o.valor)} onChange={(x) => poner({ sinOpciones: { ...f.sinOpciones, [v.id]: x.target.checked ? [...sin, o.valor] : sin.filter((y) => y !== o.valor) } }, `Opciones de "${f.nombre}" actualizadas`)} />{o.rotulo}</label>)}</fieldset>}
        </div>); })}
    </div>
  );
}

function Previa({ e, previa, poner, cargar, reemplazo, actualizar, pedidos, cola, cancelar }) {
  const lista = useMemo(() => conIntegrantes(e, previa), [e, previa]), cab = previa.hoja.filas[0].map(limpio), ejemplos = (c) => [...new Set(lista.hoja.filas.slice(1, 60).map((f) => limpio(f[c])).filter(Boolean))].slice(0, 4).join(", ");
  const personales = (v, c) => (c === undefined ? "" : clasesEn(v, lista.hoja.filas.slice(1, 201).map((f) => f[c])).map((x) => CLASES[x].toLowerCase().replace("posible ", "")).join(", "));
  const caja = useRef(null);
  useEffect(() => { caja.current.focus({ preventScroll: true }); caja.current.scrollIntoView?.({ block: "start" }); }, [previa.archivo, previa.reemplaza]);
  const sinAceptar = sinConsentimiento(e, lista.hoja.filas).size, hoja = previa.hojas[previa.iHoja], libres = pedidos.filter((x) => x.estado !== "recibida"), deOtra = !hoja.filas[previa.fila]?.some((x) => limpio(x));
  const ajustar = (h, f, t) => poner(conTabla(e, previa, h, f, t, h === previa.iHoja && f === previa.fila ? previa.corte : null)), falta = reemplazo ? lista.falta || faltaParaCargar({ ...e, fuentes: [] }, lista.puestas, reemplazo.f.nombre, reemplazo.f.medicion, previa.fijos) : lista.falta || faltaParaCargar(e, lista.puestas, previa.nombre, previa.medicion, previa.fijos);
  const emparejadas = new Set(Object.values(previa.columnas)), partes = previa.hoja.partes.filter((p) => p.columna === previa.corte?.columna || !emparejadas.has(lista.hoja.filas[0].indexOf(p.columna)));
  const enFormulario = new Set(preguntasDe(e).map((v) => v.id)), quedan = previa.corte ? (previa.hoja.partes.find((p) => p.columna === previa.corte.columna)?.valores ?? []).filter((v) => v !== previa.corte.valor && !previa.hechas?.includes(v)) : [];
  const donde = reemplazo ? "" : previa.medicion || MEDICIONES.find((m) => e.fuentes.some((f) => f.medicion === m.id))?.id, ya = useMemo(() => (donde ? yaCargados(e, lista.hoja, lista.puestas, donde) : { n: 0 }), [e, lista, donde]);
  const deMedicion = ya.n ? `${ya.n} de ${contar(ya.total, e.uno || "registro", e.varios || "registros")} ya ${ya.n === 1 ? "está" : "están"} en ${nombreMedicion(donde).toLowerCase()}` : previa.porMedicion && medicionDelTexto(previa.archivo, ...hoja.filas.slice(0, previa.fila).flat()) === previa.medicion ? "Propuesta por el nombre o el título" : undefined;
  const nombreFila = (f, i) => `Fila ${i + 1}: ${f.map(limpio).filter(Boolean).slice(0, 4).join(", ").slice(0, 60) || "vacía"}`;
  return (
    <div className="previa" ref={caja} tabIndex={-1} role="region" aria-label="Vista previa de la fuente">
      <h3>{reemplazo ? `Actualizar "${reemplazo.f.nombre}"` : previa.archivo}</h3><p>{reemplazo && `${previa.archivo}, `}{contar(lista.hoja.filas.length - 1, "registro", "registros")}.{sinAceptar > 0 && ` ${contar(sinAceptar, "persona no aceptó participar y su registro", "personas no aceptaron participar y sus registros")} no ${sinAceptar === 1 ? "entra" : "entran"}.`} Solo se guardan las columnas emparejadas.{cola > 0 && ` ${cola === 1 ? "Queda 1 archivo" : `Quedan ${cola} archivos`} después de este.`}{!reemplazo && quedan.length > 0 && ` Después sigue ${quedan.map((v) => `"${v}"`).join(", ")}, del mismo archivo.`}</p>
      {!reemplazo && <div className="rejilla rejilla--justa">
        {libres.length > 0 && <Campo rotulo="Fuente prevista" nota={previa.propuesto && previa.propuesto === previa.pedido ? "Propuesta por el nombre del archivo" : undefined}><select value={previa.pedido} onChange={(x) => { const q = libres.find((y) => y.id === x.target.value); poner(conParteDe(q, { ...previa, propuesto: "", pedido: "", ...(q && dePedido(q)) })); }}><option value="">Ninguna</option>{libres.map((q) => <option key={q.id} value={q.id}>{q.nombre}{q.responsable && `, ${q.responsable}`}</option>)}</select></Campo>}
        <Campo rotulo="Nombre de la fuente"><input type="text" value={previa.nombre} onChange={(x) => poner({ ...previa, nombre: x.target.value })} /></Campo>
        <Campo rotulo="Medición de la fuente" nota={deMedicion}><select value={previa.medicion} onChange={(x) => poner({ ...previa, medicion: x.target.value })}>{!previa.medicion && <option value="">Elegir</option>}{MEDICIONES.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></Campo>
        <Campo rotulo="Preguntas de los indicadores"><select value={previa.pregunta} onChange={(x) => poner({ ...previa, pregunta: x.target.value })}>{PREGUNTA.map(([y, t]) => <option key={y} value={y}>{t}</option>)}</select></Campo>
      </div>}
      <div className="rejilla rejilla--justa rejilla--ancha">
        {previa.hojas.length > 1 && <Campo rotulo="Hoja"><select value={previa.iHoja} onChange={(x) => { const i = Number(x.target.value); ajustar(i, filaDeEncabezado(e, previa.hojas[i].filas), previa.sinTotales); }}>{previa.hojas.map((h, i) => <option key={h.nombre} value={i}>{h.nombre}, {contar(h.filas.length, "fila", "filas")}</option>)}</select></Campo>}
        <Campo rotulo="Fila con los encabezados" error={deOtra ? "Esa fila está vacía" : ""}><select value={previa.fila} onChange={(x) => ajustar(previa.iHoja, Number(x.target.value), previa.sinTotales)}>{hoja.filas.slice(0, Math.max(20, previa.fila + 1)).map((f, i) => <option key={i} value={i}>{nombreFila(f, i)}</option>)}</select></Campo>
        {partes.length > 0 && <Campo rotulo="Filas que se cargan"><select value={previa.corte ? JSON.stringify([previa.corte.columna, previa.corte.valor]) : ""} onChange={(x) => { const [columna, valor] = x.target.value ? JSON.parse(x.target.value) : []; poner(conParte(e, previa, columna ? { columna, valor } : null)); }}><option value="">Todas</option>{partes.map((p) => <optgroup key={p.columna} label={p.columna}>{p.valores.map((v) => <option key={v} value={JSON.stringify([p.columna, v])}>{p.columna}: {v}</option>)}</optgroup>)}</select></Campo>}
      </div>
      {previa.hoja.totales > 0 && <label className="casilla"><input type="checkbox" checked={previa.sinTotales} onChange={(x) => ajustar(previa.iHoja, previa.fila, x.target.checked)} />Omitir {contar(previa.hoja.totales, "fila de totales o notas", "filas de totales o notas")}</label>}
      <table className="tabla tabla--apila"><thead><tr><th scope="col">Variable</th><th scope="col">Columna del archivo</th><th scope="col">Valores</th></tr></thead><tbody>
        {paraCargar(e).map((v) => { const c = previa.columnas[v.id], por = previa.por[v.id], fijo = c === undefined ? previa.fijos[v.id] : undefined; return <tr key={v.id}><td><b>{nombreVariable(v)}</b>{!enFormulario.has(v.id) && <small>Sin uso todavía</small>}</td>
          <td data-r="Columna"><select aria-label={`Columna de ${nombreVariable(v)}`} value={c ?? (fijo === undefined ? "" : `=${fijo}`)} onChange={(x) => { const y = x.target.value, igual = y.startsWith("="); poner({ ...previa, columnas: { ...previa.columnas, [v.id]: y === "" || igual ? undefined : Number(y) }, fijos: { ...previa.fijos, [v.id]: igual ? y.slice(1) : undefined } }); }}><option value="">Sin columna</option>{cab.map((n, j) => n && <option key={j} value={j}>{n}</option>)}{v.clase === "opciones" && <optgroup label="Igual en todo el archivo">{v.opciones.map((o) => <option key={o.valor} value={`=${o.valor}`}>{o.rotulo}</option>)}</optgroup>}</select>{fijo !== undefined && previa.porArchivo[v.id] === fijo && <small>Propuesta por el nombre o el título del archivo</small>}{por && por.columna === c && <small>Propuesta por {{ nombre: "el nombre", parecido: "un nombre parecido", contenido: "el contenido" }[por.por]}</small>}</td>
          <td data-r="Valores">{fijo !== undefined ? "Igual en todo el archivo" : c === undefined ? lista.extra[v.id] ? <span>{v.id in lista.extra && !v.resume ? "Se cuentan las filas de cada registro" : "Se calcula con las filas de cada registro"}</span> : <span className="apagado">Ninguno</span> : ejemplos(c)}{personales(v, c) && <small className="tono--medio">Posible dato personal: {personales(v, c)}</small>}</td></tr>; })}
      </tbody></table>
      {enUso(e).map((r) => <Integrantes key={r.id} e={e} r={r} previa={previa} t={previa.unir[r.id]} union={lista.tablas.find((x) => x.r.id === r.id)} registros={lista.hoja.filas.length - 1} poner={(t) => poner({ ...previa, unir: { ...previa.unir, [r.id]: t } })} />)}
      {reemplazo && !falta && <Cambios r={reemplazo.resumen} />}
      <div className="botones">{reemplazo ? <Boton tipo="principal" motivo={falta} onClick={actualizar}>Actualizar fuente</Boton> : <Boton tipo="principal" motivo={falta} onClick={cargar}>{previa.medicion ? `Cargar en ${nombreMedicion(previa.medicion).toLowerCase()}` : "Cargar"}</Boton>}
        {previa.pedido && reemplazo && <Boton onClick={() => poner({ ...previa, reemplaza: undefined, pedido: "", nombre: `${previa.nombre} 2` })}>Cargar como otra fuente</Boton>}<Boton onClick={cancelar}>{cola ? "Omitir este archivo" : "Cancelar"}</Boton></div>
    </div>
  );
}

/** De qué hoja sale lo que contestó cada integrante, y qué se pudo unir. */
function Integrantes({ e, r, previa, t, union, registros, poner }) {
  const uno = nombreRepeticion(r), desde = (iHoja, fila) => { const propia = iHoja === previa.iHoja, hoja = propia ? previa.hoja : tablaDesde(previa.hojas[iHoja], fila); return { iHoja, fila, ...columnasDeTabla(e, r, hoja, previa.hoja, previa.columnas[identificacion(e).id]) }; };
  const cab = !t ? [] : (t.iHoja === previa.iHoja ? previa.hoja : tablaDesde(previa.hojas[t.iHoja], t.fila)).filas[0].map(limpio), lista = (rotulo, valor, elegir) => <Campo key={rotulo} rotulo={rotulo}><select value={valor ?? ""} onChange={(x) => elegir(x.target.value === "" ? undefined : Number(x.target.value))}><option value="">Sin columna</option>{cab.map((n, j) => n && <option key={j} value={j}>{n}</option>)}</select></Campo>;
  return (
    <section className="previa__integrantes" aria-label={`Respuestas por cada ${uno}`}><h4>Respuestas por cada {uno}</h4>
      <div className="rejilla rejilla--justa">
        <Campo rotulo={`Hoja con una fila por ${uno}`}><select value={t?.iHoja ?? ""} onChange={(x) => { const i = Number(x.target.value); poner(x.target.value === "" ? undefined : desde(i, i === previa.iHoja ? previa.fila : filaDeEncabezado({ variables: [identificacion(e), ...r.preguntas] }, previa.hojas[i].filas))); }}><option value="">Ninguna</option>{previa.hojas.map((h, i) => <option key={h.nombre} value={i}>{i === previa.iHoja ? "La misma hoja" : h.nombre}</option>)}</select></Campo>
        {t && t.iHoja !== previa.iHoja && lista(`Código de cada ${e.uno || "registro"}`, t.une, (une) => poner({ ...t, une }))}
        {t && r.preguntas.map((p) => lista(nombreVariable(p), t.columnas[p.id], (c) => poner({ ...t, columnas: { ...t.columnas, [p.id]: c } })))}
      </div>
      {union && <p>{contar(union.unidas, "fila unida", "filas unidas")} a {union.porFila.filter(Boolean).length} de {contar(registros, "registro", "registros")}.{union.sueltas > 0 && ` ${contar(union.sueltas, "fila no tiene", "filas no tienen")} registro y no ${union.sueltas === 1 ? "entra" : "entran"}.`}</p>}
      {union?.dudas.length > 0 && <p className="aviso aviso--medio">Fuera del estándar: {union.dudas.slice(0, 5).map((d) => `"${d.texto}" en ${nombreVariable(d.pregunta)}${d.n > 1 ? `, ${d.n} veces` : ""}`).join(". ")}{union.dudas.length > 5 && `. Y ${union.dudas.length - 5} más`}. Se resuelve en Revisión.</p>}
    </section>
  );
}

function Cambios({ r }) {
  const filas = [["Registros nuevos", r.nuevas], ["Con cambios", r.cambiadas], ["Iguales", r.iguales], ["Ya no están", r.retiradas], ["Decisiones que se conservan", r.conservadas], ["Decisiones que se retiran", r.perdidas]];
  return <div className="cambios" role="group" aria-label="Cambios respecto de lo cargado"><dl className="pares">{filas.map(([t, n]) => <div key={t}><dt>{t}</dt><dd><b>{n}</b></dd></div>)}</dl>
    {r.retiradas > 0 && <p className="aviso aviso--medio">Dejan de contarse: {r.codigosRetirados.slice(0, 8).join(", ")}{r.codigosRetirados.length > 8 && ` y ${r.codigosRetirados.length - 8} más`}.</p>}</div>;
}
