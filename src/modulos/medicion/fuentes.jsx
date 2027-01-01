import { FORMATOS } from "./tablas.js";
import { VentanaAjuste } from "./ajuste.jsx";
import { Correspondencia } from "./correspondencia.jsx";
import { ajusteEnTexto, ajustesDe, faltaEnAjuste } from "../../dominio/medicion/ajustes.js";
import { sinConsentimiento } from "../../dominio/medicion/control.js";
import { lectorDePesos, ponderada, sumaDePesos, tienePesos } from "../../dominio/medicion/pesos.js";
import { columnasEscritas, escritasDe } from "../../dominio/medicion/escritas.js";
import { fijadaEn } from "../../dominio/medicion/fijados.js";
import { porResolver, unionesDe } from "../../dominio/medicion/ordenar.js";
import { Database, FileUp, Keyboard, RefreshCw, SlidersHorizontal, Trash2, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { dejarEnSesion, useSesion } from "../../estado/sesion.js";
import { armarFuente, pesosElegidos, faltaParaCargar, medicionDelTexto, yaCargados } from "../../datos/fuentes.js";
import { columnasDeTabla } from "../../datos/integrantes.js";
import { enBase, nombreRepeticion } from "../../dominio/medicion/repeticiones.js";
import { filaDeEncabezado, tablaDesde } from "../../datos/hojas.js";
import { medicionDeHoja } from "../../datos/momentos.js";
import { actualizarFuente } from "../../dominio/medicion/actualizar.js";
import { CONTINUO, OBTENCION, esAuto, identificacion, MEDICIONES, medicionesPara, nombreMedicion, nombreVariable, paraCargar, preguntasDe, preguntasDelIndicador, trae, medicionEnFrase } from "../../dominio/medicion/estandar.js";
import { estadoPedidos, fueraDeParte, parteEnTexto } from "../../dominio/medicion/pedidos.js";
import { CLASES, clasesEn } from "../../dominio/medicion/personales.js";
import { limpio } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, decimal, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Encabezado, cx } from "../../ui/piezas.jsx";
import { Lote, PREGUNTA } from "./lote.jsx";
import { conMenu } from "../../ui/contextual.jsx";
import { useSoltados } from "../../ui/soltados.jsx";
import { CambioDeCifras } from "./cambio-de-cifras.jsx";
import { cifrasDe } from "../../dominio/medicion/calidad.js";
import { Recibidas, leerEntregas } from "./recibidas.jsx";
import { Pedidos } from "./pedidos.jsx";
import { alCargar, conIntegrantes, conLoCorregido, conParte, conParteDe, conTabla, dePedido, leerLote, leerOtraVez, leerPrevia } from "./previa.js";
import { NuevaTranscripcion, Transcripcion } from "./transcripcion.jsx";

export function Fuentes(p) {
  const f = p.elemento && p.estudio.fuentes.find((x) => x.id === p.elemento && x.transcripcion);
  return f ? <Transcripcion key={f.id} e={p.estudio} f={f} ir={p.ir} /> : <Lista {...p} />;
}

function Lista({ estudio: e, orden, rev, ir }) {
  const entrada = useRef(null), actual = useRef(undefined), [previa, poner] = useSesion("fuentes.previa", null, false), [lote, ponerLote] = useSesion("fuentes.lote", [], false), [error, ponerError] = useState(""), [entregas, ponerEntregas] = useState([]), [encima, ponerEncima] = useState(false), [nueva, transcribir] = useState(false), [cifras, recordar] = useState(null);
  const abrir = async (todos, reemplaza) => {
    if (!todos.length) return;
    ponerError(""); poner(null); ponerLote([]); ponerEntregas(await leerEntregas(e, todos.filter((x) => /\.json$/i.test(x.name))));
    const archivos = todos.filter((x) => !/\.json$/i.test(x.name)), [f] = archivos; if (!f) return;
    if (archivos.length > 1) return ponerLote(await leerLote(e, archivos));
    try { poner(reemplaza ? await leerPrevia(e, f, reemplaza) : await leerOtraVez(e, f)); }
    catch (x) { ponerError(`${f.name}: ${x.message}.`); }
  };
  useSoltados((l) => { abrir(l); });
  const elegir = (id) => { actual.current = id; entrada.current.multiple = !id; entrada.current.click(); };
  // Al terminar con un archivo del lote, vuelve a la lista de los que quedan
  const terminar = () => { if (previa.delLote !== undefined) ponerLote(conLoCorregido(lote.filter((_, k) => k !== previa.delLote), previa)); poner(null); };
  const cargarLote = (motivos) => {
    let y = e; const van = lote.filter((_, k) => !motivos[k]), r = { nuevas: 0, cambiadas: 0, n: 0 };
    for (const x of van) { const { cambio, resumen } = alCargar(y, x.previa, hoyIso()); y = { ...y, ...cambio }; if (resumen) { r.n++; r.nuevas += resumen.nuevas; r.cambiadas += resumen.cambiadas; } }
    recordar(cifrasDe(e, orden)); const nuevos = van.length - r.n, filas = y.fuentes.slice(e.fuentes.length).reduce((n, f) => n + f.filas.length, 0);
    cambiarEstudio({ fuentes: y.fuentes, pedidos: y.pedidos, valores: y.valores, repetidos: y.repetidos, mantenidos: y.mantenidos }, [nuevos && `${contar(nuevos, "archivo cargado", "archivos cargados")}, ${contar(filas, "registro", "registros")}`, r.n && `${contar(r.n, "fuente actualizada", "fuentes actualizadas")}: ${contar(r.nuevas, "registro nuevo", "registros nuevos")} y ${r.cambiadas} con cambios`].filter(Boolean).join(". "));
    ponerLote(lote.filter((_, k) => motivos[k]));
  };
  const cargar = () => {
    const { f, cambio } = alCargar(e, previa, hoyIso());
    cambiarEstudio(cambio, `${contar(f.filas.length, "registro cargado", "registros cargados")} de "${f.nombre}"`);
    // Si el archivo se carga por partes, sigue con la que falta
    const hechas = [...(previa.hechas ?? []), previa.corte?.valor], otra = previa.corte && previa.hoja.partes.find((p) => p.columna === previa.corte.columna)?.valores.find((v) => !hechas.includes(v));
    if (otra) { if (previa.delLote !== undefined) ponerLote(lote.filter((_, k) => k !== previa.delLote)); return poner({ ...conParte({ ...e, ...cambio }, { ...previa, hechas, pedido: "", delLote: undefined }, { ...previa.corte, valor: otra }), columnas: previa.columnas, fijos: previa.fijos }); }
    terminar();
  };
  const { reemplazo, actualizar } = useReemplazo(e, previa, () => { recordar(cifrasDe(e, orden)); terminar(); });
  const decididas = (f) => Object.keys(e.valores).filter((k) => k.split("|")[1] === f.id).length + Object.values(e.repetidos).filter((d) => d.registro.startsWith(`${f.id}:`)).length;
  const quitar = (f) => cambiarEstudio((x) => ({
    fuentes: x.fuentes.filter((y) => y.id !== f.id), valores: Object.fromEntries(Object.entries(x.valores).filter(([k]) => k.split("|")[1] !== f.id)), repetidos: Object.fromEntries(Object.entries(x.repetidos).filter(([, d]) => !d.registro.startsWith(`${f.id}:`))), mantenidos: Object.fromEntries(Object.entries(x.mantenidos ?? {}).filter(([k]) => !k.split("|")[1].startsWith(`${f.id}:`))),
  }), `Fuente retirada: ${f.nombre}${decididas(f) ? `, con ${contar(decididas(f), "decisión", "decisiones")}` : ""}`);
  const poneF = (id, c, texto) => cambiarEstudio((x) => ({ fuentes: x.fuentes.map((f) => (f.id === id ? { ...f, ...c } : f)) }), texto);
  const pend = (f) => porResolver(rev, f);
  const usadas = new Set(e.indicadores.flatMap((i) => preguntasDelIndicador(e, i).map((v) => v.id))), deIndicadores = (f) => e.variables.filter((v) => (usadas.has(v.id) || f.porConfirmar?.includes(v.id)) && trae(f, v.id));
  const cuantas = (f, x) => deIndicadores(f).filter((v) => (f.preguntas[v.id] ?? "sin_confirmar") === x).length, sinConfirmar = (f) => cuantas(f, "sin_confirmar") > 0;
  const conColumna = (f) => { const l = preguntasDe(e).filter((v) => !esAuto(v)), n = l.filter((v) => trae(f, v.id)).length; return n === l.length ? "Trae todas las preguntas" : `Trae ${n} de ${contar(l.length, "pregunta", "preguntas")}`; };
  const estadoPreguntas = (f) => { const n = deIndicadores(f).length, d = cuantas(f, "distinta"), s = cuantas(f, "sin_confirmar"); return !e.indicadores.length ? conColumna(f) : !n ? `${conColumna(f)}, ninguna con indicador` : s ? `${contar(s, "pregunta", "preguntas")} por confirmar` : d ? `${contar(d, "pregunta no equivalente", "preguntas no equivalentes")}` : n === 1 ? "La pregunta es equivalente" : `Las ${n} preguntas son equivalentes`; };
  const revisar = (f) => { dejarEnSesion("decisiones.fuente", f.id); ir("decisiones"); }, equivalen = (l) => cambiarEstudio((x) => ({ fuentes: x.fuentes.map((f) => (l.some((y) => y.id === f.id) ? { ...f, preguntas: { ...f.preguntas, ...Object.fromEntries(deIndicadores(f).filter((v) => (f.preguntas[v.id] ?? "sin_confirmar") === "sin_confirmar").map((v) => [v.id, "igual"])) } } : f)) }), `Preguntas equivalentes en ${contar(l.length, "fuente", "fuentes")}`);
  const pedidos = useMemo(() => estadoPedidos(e, orden, hoyIso()), [e, orden]);

  const todos = e.fuentes.reduce((t, f) => t + f.filas.length, 0), esperan = pedidos.filter((x) => x.estado !== "recibida").length, ultima = e.fuentes.map((f) => f.cargada ?? "").sort().at(-1);
  return (
    <div className="vista">
      <Encabezado titulo="Fuentes" detalle={esperan ? `${esperan} por recibir` : ""} recorrido="fuentes" />
      <section className="bloque principal" data-ayuda="cargar">
        <div className={cx("soltar principal__cabeza", encima && "es-encima")} onDragOver={(x) => { x.preventDefault(); ponerEncima(true); }} onDragLeave={() => ponerEncima(false)} onDrop={(x) => { x.preventDefault(); ponerEncima(false); abrir([...x.dataTransfer.files]); }}>
          <input ref={entrada} type="file" accept={`${FORMATOS},.json`} multiple hidden aria-label="Archivo de una fuente" onChange={(x) => { const id = actual.current, l = [...x.target.files]; actual.current = undefined; abrir(l, id); x.target.value = ""; }} />
          <div>{todos > 0 ? <p className="gran-cifra"><b>{todos.toLocaleString("en-US")}</b>{" "}<span>{todos === 1 ? "registro" : "registros"} de {contar(e.fuentes.length, "fuente", "fuentes")}</span></p> : <h2>Registros del estudio</h2>}
            <p className="principal__nota">{todos > 0 && ultima ? `Última carga: ${fecha(ultima)}` : "Archivos de Kobo, Excel, CSV, LibreOffice, SPSS o Stata. Se leen en este equipo, sin enviarlos a ningún servidor."}</p></div>
          <div className="botones"><Boton icono={Keyboard} onClick={() => transcribir(true)}>Transcribir documentos</Boton><Boton tipo={previa ? "borde" : "principal"} icono={FileUp} title="Kobo, Excel, CSV, LibreOffice, SPSS o Stata" onClick={() => elegir()}>Elegir archivos</Boton></div>
        </div>
        {nueva && <NuevaTranscripcion e={e} libres={pedidos.filter((x) => x.estado !== "recibida")} ir={ir} cerrar={() => transcribir(false)} />}
        {error && <div className="aviso aviso--critico-suave" role="alert"><div><p>{error}</p></div></div>}
        {entregas.length > 0 && <Recibidas e={e} entregas={entregas} poner={ponerEntregas} />}
        {!previa && lote.length > 0 && <Lote e={e} lote={lote} poner={ponerLote} cargar={cargarLote} revisar={(k) => poner({ ...lote[k].previa, delLote: k })} cerrar={() => ponerLote([])} />}
        {previa && <Previa e={e} previa={previa} poner={poner} cargar={cargar} reemplazo={reemplazo} actualizar={actualizar} pedidos={pedidos} cancelar={() => poner(null)} />}
      </section>
      <CambioDeCifras e={e} orden={orden} antes={cifras} titulo="Cifras que cambiaron con esta carga" abierto />
      {(pedidos.length > 0 || !e.fuentes.length) && <Pedidos e={e} orden={orden} pedidos={pedidos} />}
      {MEDICIONES.map((m) => [m, e.fuentes.filter((f) => f.medicion === m.id)]).filter(([, l]) => l.length).map(([m, l]) => (
        <section key={m.id} className="grupo grupo--lista">
          <div className="grupo__cabeza"><h2>{m.id === CONTINUO ? "Fuentes cargadas" : m.nombre}</h2>{m.id !== CONTINUO && <label className="periodo"><span>Fecha de la medición</span><input type="text" value={e.periodos?.[m.id] ?? ""} placeholder="Marzo de 2026" onChange={(x) => cambiarEstudio((y) => ({ periodos: { ...y.periodos, [m.id]: x.target.value } }), "", `periodo.${m.id}`)} /></label>}{l.length > 3 && l.filter(sinConfirmar).length > 1 && <Boton tipo="enlace" onClick={() => equivalen(l.filter(sinConfirmar))}>Marcar equivalentes las preguntas de {l.filter(sinConfirmar).length} fuentes</Boton>}</div>
          {l.map((f) => { const n = pend(f), de = pedidos.find((x) => x.fuente === f.id); return (
            <article key={f.id} className="bloque bloque--fuente" data-ayuda="fuente" aria-label={f.nombre} onContextMenu={conMenu(() => [f.transcripcion ? { texto: "Transcribir", icono: Keyboard, hacer: () => ir("fuentes", f.id) } : { texto: "Actualizar con otro archivo", icono: RefreshCw, hacer: () => elegir(f.id) }, { texto: "Ver sus registros", icono: Database, hacer: () => { dejarEnSesion("base.filtros", { texto: "", medicion: "", fuente: f.id, estado: "" }); ir("base"); } }, n > 0 && { texto: "Revisar sus datos", icono: TriangleAlert, hacer: () => revisar(f) }, "-", { texto: "Retirar la fuente", icono: Trash2, hacer: () => quitar(f) }])}>
              <p className="fuente__n"><b>{f.filas.length.toLocaleString("en-US")}</b>{" "}{f.filas.length === 1 ? "registro" : "registros"}</p>
              <div className="fuente__cuerpo"><div className="bloque__titulo bloque__titulo--accion"><div><h3>{f.nombre}</h3><p>{de?.responsable && `${de.responsable}, `}{f.archivo}, {fecha(f.cargada)}{f.origen && OBTENCION.some(([o]) => o === f.origen) && `. Datos obtenidos ${OBTENCION.find(([o]) => o === f.origen)[1].toLowerCase().replace(",", "")}`}</p></div>
                <div className="botones">{n > 0 ? <Boton tipo="enlace" onClick={() => revisar(f)}>{contar(n, "dato por revisar", "datos por revisar")}</Boton> : <span className="apagado">Sin datos por revisar</span>}{f.transcripcion ? <Boton icono={Keyboard} className="boton--compacto" aria-label={`Transcribir en ${f.nombre}`} onClick={() => ir("fuentes", f.id)}>Transcribir</Boton> : <Boton icono={RefreshCw} className="boton--compacto" aria-label={`Actualizar ${f.nombre}`} onClick={() => elegir(f.id)}>Actualizar</Boton>}<Boton tipo="icono" aria-label={`Retirar ${f.nombre}`} title="Retirar la fuente" onClick={() => quitar(f)}><Trash2 size={16} aria-hidden /></Boton></div></div>
              {fueraDeParte(orden, de, f).length > 0 && <p className="aviso aviso--medio">{contar(fueraDeParte(orden, de, f).length, "registro no es", "registros no son")} de {parteEnTexto(e, de)}, que es lo que esta fuente tiene a su cargo.</p>}
              {f.pesos && (tienePesos(f) ? <p className="apagado">Pesos de muestreo en "{f.pesos}", suman {decimal(sumaDePesos(f).suma)}. {e.ponderar ? "Las cifras los usan." : "Las cifras no los usan."} <Boton tipo="enlace" onClick={() => ir("indicador", f.medicion)}>Ver Resultados</Boton></p> : <p className="apagado">Trae pesos de muestreo en "{f.pesos}", que no se guardaron. Actualiza la fuente con el mismo archivo para poder usarlos.</p>)}
              {!f.pesos && ponderada(e, f.medicion) && <p className="aviso aviso--medio">No trae pesos de muestreo y las cifras de esta medición los usan: sus registros no entran.</p>}
              {unionesDe(orden, f).map((x) => <p key={x.nombre} className="apagado">{contar(x.n, "registro se completa", "registros se completan")} con "{x.nombre}" por su código.</p>)}
              <details className="fuente__detalle" data-ayuda="preguntas" open={(sinConfirmar(f) && l.length <= 3) || undefined}><summary>Columnas y preguntas <span>{estadoPreguntas(f)}</span></summary>
              <dl className="pares">{preguntasDe(e).map((v) => <div key={v.id}><dt>{nombreVariable(v)}</dt><dd>{f.columnas[v.id] ? <><code>{f.columnas[v.id]}</code>{f.ajustes?.[v.id] && <small>{ajusteEnTexto(f.ajustes[v.id], f.columnas[v.id])}</small>}</> : trae(f, v.id) ? `${v.opciones?.find((o) => o.valor === f.fijos[v.id])?.rotulo}, igual en todo el archivo` : <span className="apagado">{esAuto(v) ? "Automático" : "Sin columna"}</span>}</dd></div>)}</dl>
              {(f.medicion !== CONTINUO || !e.continuo) && <div className="rejilla rejilla--justa">
                <Campo rotulo="Medición"><select value={f.medicion} onChange={(x) => poneF(f.id, { medicion: x.target.value }, `"${f.nombre}" pasa a ${nombreMedicion(x.target.value).toLowerCase()}`)}>{medicionesPara(e, f.medicion).map((y) => <option key={y.id} value={y.id}>{y.nombre}</option>)}</select></Campo>
                <Campo rotulo="Obtención de los datos"><select value={f.origen ?? ""} onChange={(x) => poneF(f.id, { origen: x.target.value || undefined }, `Obtención de "${f.nombre}": ${OBTENCION.find(([o]) => o === x.target.value)[1].toLowerCase()}`)}>{OBTENCION.map(([o, t]) => <option key={o} value={o}>{t}</option>)}</select></Campo>
              </div>}
              <Equivalencia f={f} preguntas={deIndicadores(f)} poner={(c, texto) => poneF(f.id, c, texto)} /></details></div>
            </article>); })}
        </section>))}
      {e.fuentes.length > 1 && <Correspondencia e={e} orden={orden} rev={rev} />}
      {!pedidos.length && e.fuentes.length > 0 && <Pedidos e={e} orden={orden} pedidos={pedidos} aparte />}
    </div>
  );
}

/** Lo que cambia si el archivo leído reemplaza a una fuente ya cargada. */
export function useReemplazo(e, previa, terminar) {
  const reemplazo = useMemo(() => {
    const f = previa?.reemplaza && e.fuentes.find((x) => x.id === previa.reemplaza); if (!f) return null;
    return { f, ...actualizarFuente(e, f, armarFuente(e, { ...conIntegrantes(e, previa), nombre: f.nombre, cargada: hoyIso() })) };
  }, [e, previa]);
  const actualizar = () => { const { fuentes, valores, repetidos, mantenidos, f } = reemplazo, cambio = { fuentes, valores, repetidos, mantenidos }; cambiarEstudio(cambio, `"${f.nombre}" actualizada con ${previa.archivo}`); terminar(); };
  return { reemplazo, actualizar };
}

/** Si cada pregunta de un indicador se hizo igual que en el estándar, y qué opciones faltaban. De eso depende comparar dos mediciones. */
function Equivalencia({ f, preguntas, poner }) {
  return (
    <div className="equivalencia" role="group" aria-label={`Preguntas del estudio en ${f.nombre}`}>
      <h4>Preguntas del estudio</h4>
      {preguntas.map((v) => { const sin = f.sinOpciones[v.id] ?? [], n = nombreVariable(v); return (
        <div key={v.id} className="equivalencia__fila">
          <Campo rotulo={n}><select value={f.preguntas[v.id] ?? "sin_confirmar"} onChange={(x) => poner({ preguntas: { ...f.preguntas, [v.id]: x.target.value } }, `"${n}" en "${f.nombre}": ${PREGUNTA.find(([y]) => y === x.target.value)[1].toLowerCase()}`)}>{PREGUNTA.map(([y, t]) => <option key={y} value={y}>{t}</option>)}</select></Campo>
          {v.opciones && <fieldset className="casillas"><legend>Opciones que esta fuente no ofrecía</legend>{v.opciones.map((o) => <label key={o.valor} className="casilla"><input type="checkbox" checked={sin.includes(o.valor)} onChange={(x) => poner({ sinOpciones: { ...f.sinOpciones, [v.id]: x.target.checked ? [...sin, o.valor] : sin.filter((y) => y !== o.valor) } }, `Opciones de "${f.nombre}" actualizadas`)} />{o.rotulo}</label>)}</fieldset>}
        </div>); })}
    </div>
  );
}

/** externo: en la página de entrega, la fuente y la medición ya vienen decididas. */
export function Previa({ e, previa, poner, cargar, reemplazo, actualizar, pedidos, cancelar, externo }) {
  const lista = useMemo(() => conIntegrantes(e, previa), [e, previa]), cab = previa.hoja.filas[0].map(limpio), ejemplos = (c) => [...new Set(lista.hoja.filas.slice(1, 60).map((f) => limpio(f[c])).filter(Boolean))].slice(0, 4).join(", ");
  const personales = (v, c) => (c === undefined ? "" : clasesEn(v, lista.hoja.filas.slice(1, 201).map((f) => f[c])).map((x) => CLASES[x].toLowerCase().replace("posible ", "")).join(", "));
  const caja = useRef(null), [deAjuste, abrirAjuste] = useState(null);
  useEffect(() => { caja.current.focus({ preventScroll: true }); caja.current.scrollIntoView?.({ block: "start" }); }, [previa.archivo, previa.reemplaza]);
  const sinAceptar = sinConsentimiento(e, lista.hoja.filas).size, hoja = previa.hojas[previa.iHoja], libres = pedidos.filter((x) => x.estado !== "recibida"), deOtra = !hoja.filas[previa.fila]?.some((x) => limpio(x));
  const fija = reemplazo?.f.medicion ?? previa.medicion, fijada = fija && fijadaEn(e, fija) ? `Los datos de ${nombreMedicion(fija).toLowerCase()} están fijados` : "";
  const ajustar = (h, f, t, m) => poner(conTabla(e, m ? { ...previa, medicion: m } : previa, h, f, t, h === previa.iHoja && f === previa.fila ? previa.corte : null)), falta = fijada || (reemplazo ? lista.falta || faltaParaCargar({ ...e, fuentes: [] }, lista.puestas, reemplazo.f.nombre, reemplazo.f.medicion, previa.fijos) : lista.falta || faltaParaCargar(e, lista.puestas, previa.nombre, previa.medicion, previa.fijos));
  const pesos = pesosElegidos(lista.hoja, previa.pesos), pesan = useMemo(() => { if (!pesos) return null; const j = lista.hoja.filas[0].findIndex((h) => limpio(h) === pesos), l = lista.hoja.filas.slice(1).map((f) => f[j]), leer = lectorDePesos(l), x = l.map(leer).filter((y) => y !== null); return { n: x.length, de: l.length, suma: x.reduce((a, b) => a + b, 0) }; }, [lista.hoja, pesos]);
  const emparejadas = new Set(Object.values(previa.columnas)), partes = previa.hoja.partes.filter((p) => p.columna === previa.corte?.columna || !emparejadas.has(lista.hoja.filas[0].indexOf(p.columna)));
  const enFormulario = new Set(preguntasDe(e).map((v) => v.id)), quedan = previa.corte ? (previa.hoja.partes.find((p) => p.columna === previa.corte.columna)?.valores ?? []).filter((v) => v !== previa.corte.valor && !previa.hechas?.includes(v)) : [];
  const enArchivo = columnasEscritas(e, lista.hoja.filas[0], new Set(Object.values(lista.puestas).map(Number))), escritas = escritasDe(e).filter((c) => enArchivo.has(c.id));
  const donde = reemplazo ? "" : previa.medicion || MEDICIONES.find((m) => e.fuentes.some((f) => f.medicion === m.id))?.id, ya = useMemo(() => (donde ? yaCargados(e, lista.hoja, lista.puestas, donde) : { n: 0 }), [e, lista, donde]);
  const deMedicion = ya.n ? `${ya.n} de ${contar(ya.total, e.uno || "registro", e.varios || "registros")} ya ${ya.n === 1 ? "está" : "están"} en ${medicionEnFrase(donde)}` : previa.porMedicion && medicionDelTexto(previa.archivo, ...hoja.filas.slice(0, previa.fila).flat()) === previa.medicion ? "Propuesta por el nombre o el título" : undefined;
  const nombreFila = (f, i) => `Fila ${i + 1}: ${f.map(limpio).filter(Boolean).slice(0, 4).join(", ").slice(0, 60) || "vacía"}`;
  return (
    <div className="previa" ref={caja} tabIndex={-1} role="region" aria-label="Vista previa de la fuente">
      <h3>{reemplazo ? `Actualizar "${reemplazo.f.nombre}"` : previa.archivo}</h3><p>{reemplazo && `${previa.archivo}, `}{contar(lista.hoja.filas.length - 1, "registro", "registros")}.{sinAceptar > 0 && ` ${contar(sinAceptar, "persona no aceptó participar y su registro", "personas no aceptaron participar y sus registros")} no ${sinAceptar === 1 ? "entra" : "entran"}.`} Solo se guardan las columnas emparejadas{escritas.length > 0 && ` y las respuestas abiertas de ${escritas.map((c) => `"${limpio(c.pregunta)}"`).join(", ")}`}.{!reemplazo && !externo && quedan.length > 0 && ` Después sigue ${quedan.map((v) => `"${v}"`).join(", ")}, del mismo archivo.`}</p>
      {!reemplazo && !externo && <div className="rejilla rejilla--justa rejilla--ancha">
        {libres.length > 0 && <Campo rotulo="Fuente prevista" nota={previa.propuesto && previa.propuesto === previa.pedido ? "Propuesta por el nombre del archivo" : undefined}><select value={previa.pedido} onChange={(x) => { const q = libres.find((y) => y.id === x.target.value); poner(conParteDe(q, { ...previa, propuesto: "", pedido: "", ...(q && dePedido(q)) })); }}><option value="">Ninguna</option>{libres.map((q) => <option key={q.id} value={q.id}>{q.nombre}{q.responsable && `, ${q.responsable}`}</option>)}</select></Campo>}
        <Campo rotulo="Nombre de la fuente" nota={previa.medicion === CONTINUO ? deMedicion : undefined}><input type="text" value={previa.nombre} onChange={(x) => poner({ ...previa, nombre: x.target.value })} /></Campo>
        {medicionesPara(e, previa.medicion).some((m) => m.id !== previa.medicion) && <Campo rotulo="Medición de la fuente" nota={deMedicion}><select value={previa.medicion} onChange={(x) => poner({ ...previa, medicion: x.target.value })}>{!previa.medicion && <option value="">Elegir</option>}{medicionesPara(e, previa.medicion).map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></Campo>}
        <Campo rotulo="Preguntas del estudio"><select value={previa.pregunta} onChange={(x) => poner({ ...previa, pregunta: x.target.value })}>{PREGUNTA.map(([y, t]) => <option key={y} value={y}>{t}</option>)}</select></Campo>
      </div>}
      <div className="rejilla rejilla--justa rejilla--ancha">
        {previa.hojas.length > 1 && <Campo rotulo="Hoja"><select value={previa.iHoja} onChange={(x) => { const i = Number(x.target.value); ajustar(i, filaDeEncabezado(e, previa.hojas[i].filas), previa.sinTotales, reemplazo || previa.pedido ? "" : medicionDeHoja(previa.hojas[i])); }}>{previa.hojas.map((h, i) => <option key={h.nombre} value={i}>{h.nombre}, {contar(h.filas.length, "fila", "filas")}</option>)}</select></Campo>}
        <Campo rotulo="Fila con los encabezados" error={deOtra ? "Esa fila está vacía" : ""}><select value={previa.fila} onChange={(x) => ajustar(previa.iHoja, Number(x.target.value), previa.sinTotales)}>{hoja.filas.slice(0, Math.max(20, previa.fila + 1)).map((f, i) => <option key={i} value={i}>{nombreFila(f, i)}</option>)}</select></Campo>
        {partes.length > 0 && <Campo rotulo="Filas que se cargan"><select value={previa.corte ? JSON.stringify([previa.corte.columna, previa.corte.valor]) : ""} onChange={(x) => { const [columna, valor] = x.target.value ? JSON.parse(x.target.value) : []; poner(conParte(e, previa, columna ? { columna, valor } : null)); }}><option value="">Todas</option>{partes.map((p) => <optgroup key={p.columna} label={p.columna}>{p.valores.map((v) => <option key={v} value={JSON.stringify([p.columna, v])}>{p.columna}: {v}</option>)}</optgroup>)}</select></Campo>}
        {(!externo || pesos) && <Campo rotulo="Pesos de muestreo" nota={pesan ? `${pesan.n < pesan.de ? `${pesan.n} de ${contar(pesan.de, "registro tiene", "registros tienen")} peso. ` : ""}Suman ${decimal(pesan.suma)}.${externo ? "" : e.ponderar ? " Las cifras del estudio los usan." : " En Resultados se decide si la cifra los usa."}` : undefined}><select value={pesos} onChange={(x) => poner({ ...previa, pesos: x.target.value })}><option value="">Sin columna de pesos</option>{[...new Set(lista.hoja.filas[0].map(limpio))].filter(Boolean).map((h) => <option key={h} value={h}>{h}</option>)}</select></Campo>}
      </div>
      {previa.porElegir && previa.corte && <p className="aviso aviso--medio">Un mismo código aparece una vez en cada "{previa.corte.columna}". {externo ? "Elige las filas que corresponden a esta entrega." : "Se carga una parte a la vez: elige su medición."}</p>}
      {hoja.sinCabecera && <p className="aviso aviso--medio">La hoja no trae encabezados. Las columnas se propusieron por sus valores: comprueba cada una.</p>}
      {previa.aparte?.length > 0 && <p className="aviso aviso--medio">{previa.aparte.length === 1 ? `La hoja "${previa.aparte[0]}" también trae` : `Las hojas ${previa.aparte.map((x) => `"${x}"`).join(", ")} también traen`} {externo ? "datos que se piden. Solo se entrega la hoja elegida." : "datos del estándar. Se cargan aparte: elige el archivo otra vez y cambia la hoja."}</p>}
      {previa.rellenas?.length > 0 && <label className="casilla"><input type="checkbox" checked={!previa.sinRellenar} onChange={(x) => poner(conTabla(e, { ...previa, sinRellenar: !x.target.checked }, previa.iHoja, previa.fila, previa.sinTotales, previa.corte))} />Repetir {previa.rellenas.map((x) => `"${x}"`).join(" y ")} en las filas en blanco de su grupo</label>}
      {previa.ocultas > 0 && (hoja.deHojas ? <p className="aviso aviso--medio">{contar(previa.ocultas, "fila está oculta en el archivo y también se carga", "filas están ocultas en el archivo y también se cargan")}.</p>
        : <label className="casilla"><input type="checkbox" checked={Boolean(previa.sinOcultas)} onChange={(x) => poner(conTabla(e, { ...previa, sinOcultas: x.target.checked }, previa.iHoja, previa.fila, previa.sinTotales, previa.corte))} />Omitir {contar(previa.ocultas, "fila oculta", "filas ocultas")} en el archivo, por un filtro o a mano</label>)}
      {previa.hoja.totales > 0 && <label className="casilla"><input type="checkbox" checked={previa.sinTotales} onChange={(x) => ajustar(previa.iHoja, previa.fila, x.target.checked)} />Omitir {contar(previa.hoja.totales, "fila de totales o notas", "filas de totales o notas")}</label>}
      <table className="tabla tabla--apila"><thead><tr><th scope="col">Variable</th><th scope="col">Columna del archivo</th><th scope="col">Valores</th></tr></thead><tbody>
        {paraCargar(e).map((v) => { const c = previa.columnas[v.id], por = previa.por[v.id], fijo = c === undefined ? previa.fijos[v.id] : undefined; return <tr key={v.id}><td><b>{nombreVariable(v)}</b>{!enFormulario.has(v.id) && <small>Sin uso todavía</small>}{esAuto(v) && <small>Sin columna, se asigna uno a cada registro</small>}</td>
          <td data-r="Columna"><div className={cx("ajuste__linea", externo && "ajuste__linea--sola")}><select aria-label={`Columna de ${nombreVariable(v)}`} value={c ?? (fijo === undefined ? "" : `=${fijo}`)} onChange={(x) => { const y = x.target.value, igual = y.startsWith("="); poner({ ...previa, columnas: { ...previa.columnas, [v.id]: y === "" || igual ? undefined : Number(y) }, fijos: { ...previa.fijos, [v.id]: igual ? y.slice(1) : undefined }, ajustes: { ...previa.ajustes, [v.id]: undefined } }); }}><option value="">Sin columna</option>{cab.map((n, j) => n && <option key={j} value={j}>{n}</option>)}{v.clase === "opciones" && <optgroup label="Igual en todo el archivo">{v.opciones.map((o) => <option key={o.valor} value={`=${o.valor}`}>{o.rotulo}</option>)}</optgroup>}</select>{c !== undefined && !externo && ajustesDe(v).length > 0 && <Boton tipo="icono" aria-label={`Ajustar ${nombreVariable(v)}`} title="Ajustar: unidad, suma o código" onClick={() => abrirAjuste(v)}><SlidersHorizontal size={16} aria-hidden /></Boton>}</div>{fijo !== undefined && previa.porArchivo[v.id] === fijo && <small>Propuesta por el nombre o el título del archivo</small>}{por?.por === "marcas" && por.columna === c && <small>Se junta de {contar(previa.hoja.marcas[v.id].de.length, "columna", "columnas")}: {previa.hoja.marcas[v.id].de.join(", ")}</small>}{por && por.por !== "marcas" && por.columna === c && <small>Propuesta por {{ nombre: "el nombre", parecido: "un nombre parecido", contenido: "el contenido", fuente: `la fuente "${por.de}"` }[por.por]}</small>}{c !== undefined && previa.ajustes?.[v.id] && <small className={cx(faltaEnAjuste(previa.ajustes[v.id]) && "tono--medio")}>{faltaEnAjuste(previa.ajustes[v.id]) || ajusteEnTexto(previa.ajustes[v.id], cab[c])}</small>}</td>
          <td data-r="Valores">{fijo !== undefined ? "Igual en todo el archivo" : c === undefined ? lista.extra[v.id] ? <span>{v.id in lista.extra && !v.resume ? "Se cuentan las filas de cada registro" : "Se calcula con las filas de cada registro"}</span> : <span className="apagado">Ninguno</span> : ejemplos(c)}{personales(v, c) && <small className="tono--medio">Posible dato personal: {personales(v, c)}</small>}</td></tr>; })}
      </tbody></table>
      {enBase(e).map((r) => <Integrantes key={r.id} e={e} r={r} previa={previa} t={previa.unir[r.id]} union={lista.tablas.find((x) => x.r.id === r.id)} registros={lista.hoja.filas.length - 1} poner={(t) => poner({ ...previa, unir: { ...previa.unir, [r.id]: t } })} />)}
      {deAjuste && <VentanaAjuste v={deAjuste} nombre={nombreVariable(deAjuste)} cab={cab} j={previa.columnas[deAjuste.id]} filas={previa.hoja.filas.slice(1)} ajuste={previa.ajustes?.[deAjuste.id]} cerrar={() => abrirAjuste(null)} guardar={(a) => { poner({ ...previa, ajustes: { ...previa.ajustes, [deAjuste.id]: a ?? undefined } }); abrirAjuste(null); }} />}
      {reemplazo && !falta && <Cambios r={reemplazo.resumen} />}
      <div className="botones">{reemplazo ? <Boton tipo="principal" motivo={falta} onClick={actualizar}>{externo ? "Reemplazar archivo" : "Actualizar fuente"}</Boton> : <Boton tipo="principal" motivo={falta} onClick={cargar}>{externo ? "Usar este archivo" : previa.medicion && previa.medicion !== CONTINUO ? `Cargar en ${nombreMedicion(previa.medicion).toLowerCase()}` : "Cargar"}</Boton>}
        {(previa.pedido || previa.porNombre) && reemplazo && !externo && <Boton onClick={() => poner({ ...previa, reemplaza: undefined, porNombre: false, pedido: "", nombre: `${previa.nombre} 2` })}>Cargar como otra fuente</Boton>}<Boton onClick={cancelar}>{previa.delLote !== undefined ? "Volver a los archivos" : "Cancelar"}</Boton></div>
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
