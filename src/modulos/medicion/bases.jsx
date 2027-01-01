import { FORMATOS } from "./tablas.js";
import { FileUp, Link2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { armarFuente, nombreDeArchivo } from "../../datos/fuentes.js";
import { filaDeEncabezado } from "../../datos/hojas.js";
import { actualizarFuente } from "../../dominio/medicion/actualizar.js";
import { basesDe, comoEstudio, ligasPosibles, llaveDe, leerDeBase, ponerFuente, preguntaDeCodigo, proponerLiga, relacionarArchivo, sinBase, uniones, usosDeBase, variablesDeBase } from "../../dominio/medicion/bases.js";
import { CLASE_COLUMNA, variablesDesde } from "../../dominio/medicion/desde-hoja.js";
import { esAuto, esEnlace, nombreVariable, preguntasDe, trae, variableDe } from "../../dominio/medicion/estandar.js";
import { ordenar, porResolver } from "../../dominio/medicion/ordenar.js";
import { clave, limpio } from "../../dominio/util.js";
import { useSesion } from "../../estado/sesion.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Encabezado, cx } from "../../ui/piezas.jsx";
import { useSoltados } from "../../ui/soltados.jsx";
import { TablaColumnas, conHoja, leerPrevia } from "./desde-archivo.jsx";

const ARCHIVOS = FORMATOS, NUEVA = "+codigo", mayuscula = (t) => t.replace(/^./, (x) => x.toUpperCase());
const sinNada = { variables: [] };

/** Los registros y las otras bases que dicen algo de ellos, unidas por la columna que comparten. */
export function Bases({ estudio: e, orden, rev, ir }) {
  const [p, poner] = useSesion("bases.previa", null, false), [error, ponerError] = useState(""), entrada = useRef(null), para = useRef(null), l = useMemo(() => uniones(e, orden), [e, orden]);
  const elegir = (x) => { para.current = x; entrada.current.click(); };
  const abrir = async (f) => {
    if (!f) return; ponerError(""); const que = para.current;
    try {
      const previa = await leerPrevia({ ...sinNada, fuentes: [] }, f);
      if (!que) return poner(conPropuesta(e, previa));
      poner(null); cargarEn(e, que, previa);
    } catch (x) { ponerError(`${f.name}: ${x.message}.`); }
  };
  useSoltados(([f]) => { para.current = null; abrir(f); });
  return (
    <div className="vista">
      <Encabezado titulo="Bases" detalle={l.length ? contar(l.length, "base relacionada", "bases relacionadas") : ""} recorrido={p ? undefined : "bases"} />
      <input ref={entrada} type="file" accept={ARCHIVOS} hidden aria-label="Archivo de la otra base" onChange={(x) => { abrir(x.target.files[0]); x.target.value = ""; }} />
      <Mapa e={e} orden={orden} l={l} ir={ir} />
      {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
      {!p && l.map((u) => <Relacionada key={u.base.id} e={e} u={u} rev={rev} ir={ir} elegir={elegir} />)}
      {p ? <section className="bloque" aria-label="Relacionar una base"><Previa e={e} p={p} poner={poner} /></section>
        : <section className={cx("bloque bases__nueva", l.length && "secundaria")} data-ayuda="nueva"><div className="bloque__titulo"><h2>Relacionar otra base</h2><p>Un archivo con preguntas distintas, como una lista de personas o de distritos. Se une por un código o un nombre que también está en los registros.</p></div><div className="botones"><Boton tipo={l.length ? "borde" : "principal"} icono={FileUp} onClick={() => elegir(null)}>Elegir archivo</Boton></div></section>}
    </div>
  );
}

/** Actualiza una fuente de la base o le añade otro archivo. Las columnas se buscan por su nombre. */
function cargarEn(e, { base, fuente }, previa) {
  const b = basesDe(e).find((x) => x.id === base), sub = comoEstudio(e, b), cab = previa.hoja.filas[0].map((x) => clave(x)), modelo = fuente ? b.fuentes.find((f) => f.id === fuente) : b.fuentes[0] ?? { columnas: b.columnas ?? {} };
  const columnas = Object.fromEntries(Object.entries(modelo.columnas).map(([v, c]) => [v, cab.indexOf(clave(c))]).filter(([, j]) => j >= 0)), llave = llaveDe(b);
  if (columnas[llave] === undefined) throw new Error(modelo.columnas[llave] ? `No tiene la columna "${modelo.columnas[llave]}", que lleva el código` : "No se sabe qué columna lleva el código. Quita la base y vuelve a relacionarla");
  const faltan = Object.entries(modelo.columnas).filter(([v]) => columnas[v] === undefined).map(([, c]) => `"${c}"`); if ((fuente || !b.fuentes.length) && faltan.length) throw new Error(`${fuente ? "Ya no" : "No"} tiene ${faltan.join(", ")}`); // la primera carga debe traer todo: de sus columnas salen las siguientes
  const f = leerDeBase(e, b, armarFuente, { hoja: previa.hoja, columnas, nombre: fuente ? modelo.nombre : nombreDeArchivo(previa.archivo), archivo: previa.archivo, cargada: hoyIso() });
  if (!fuente) return cambiarEstudio({ bases: ponerFuente(e, b, f).bases }, `${contar(f.filas.length, b.uno, b.varios)} de ${previa.archivo}`);
  const { fuentes, valores, repetidos, resumen: r } = actualizarFuente(sub, modelo, f);
  cambiarEstudio({ bases: basesDe(e).map((x) => (x.id === b.id ? { ...x, fuentes } : x)), valores, repetidos }, `"${modelo.nombre}" actualizada: ${contar(r.nuevas, "nueva", "nuevas")}, ${contar(r.cambiadas, "con cambios", "con cambios")}, ${contar(r.retiradas, "que ya no está", "que ya no están")}`);
}

/** El dibujo de la relación: a la izquierda lo que se registra, a la derecha cada base y, entre ambas, la columna que las une. */
function Mapa({ e, orden, l, ir }) {
  const n = orden.registros.filter((r) => !r.apartado).length, varios = limpio(e.varios) || "registros", ligas = new Set(l.map((u) => u.base.liga)), suyas = preguntasDe(e).filter((v) => !esAuto(v) && !ligas.has(v.id));
  return (
    <section className={cx("mapa-bases", !l.length && "es-sola")} aria-label="Relación entre las bases" data-ayuda="mapa">
      <article className="base-caja base-caja--centro" style={{ gridRow: `1 / span ${Math.max(1, l.length)}` }}>
        <h2>{mayuscula(varios)}</h2><p className="base-caja__n"><b>{n.toLocaleString("en-US")}</b> {n === 1 ? limpio(e.uno) || "registro" : varios}</p>
        <Preguntas l={suyas} />
        <div className="base-caja__pie"><p>{e.fuentes.length > 1 ? `Se suman ${contar(e.fuentes.length, "fuente", "fuentes")}` : contar(e.fuentes.length, "fuente", "fuentes")}</p><Boton tipo="enlace" onClick={() => ir("fuentes")}>Ver fuentes</Boton></div>
      </article>
      {l.map((u) => { const llegan = u.registros - u.sinCodigo; return [
        <div key={`${u.base.id}-u`} className="base-union"><span className="base-union__dato"><Link2 size={16} aria-hidden /><b>{nombreVariable(variableDe(e, u.base.liga))}</b><small>{u.unidos.toLocaleString("en-US")} de {u.registros.toLocaleString("en-US")} {varios}</small></span><i className="base-union__barra" aria-hidden><i style={{ width: `${u.registros ? (100 * u.unidos) / u.registros : 0}%` }} /></i>{llegan === 0 && u.registros > 0 && <small className="tono--medio">Todavía no llega en los registros</small>}</div>,
        <article key={u.base.id} className="base-caja"><h2>{u.base.nombre}</h2><p className="base-caja__n"><b>{u.casos.toLocaleString("en-US")}</b> {u.casos === 1 ? u.base.uno : u.base.varios}</p><Preguntas l={variablesDeBase(e, u.base)} /></article>]; })}
    </section>
  );
}
const Preguntas = ({ l }) => l.length > 0 && <ul className="base-caja__preguntas">{l.slice(0, 6).map((v) => <li key={v.id}>{nombreVariable(v)}</li>)}{l.length > 6 && <li>y {l.length - 6} más</li>}</ul>;

/** Una base ya relacionada: qué falta encontrar, qué trae y de qué archivo sale. */
function Relacionada({ e, u, rev, ir, elegir }) {
  const b = u.base, sueltos = u.sueltos.filter((x) => !x.decision), n = (l) => l.reduce((k, x) => k + x.registros.length, 0), liga = nombreVariable(variableDe(e, b.liga)), usos = usosDeBase(e, b), dudas = b.fuentes.reduce((k, f) => k + (rev ? porResolver(rev, f) : 0), 0), fijas = u.sueltos.filter((x) => x.decision);
  const hechos = !b.fuentes.length ? [["Falta su archivo. Hasta cargarlo, sus preguntas quedan como dato que falta.", ""]] : [
    [`${contar(u.unidos, e.uno, e.varios)} con su ${b.uno}`, ""],
    sueltos.length && [`${contar(n(sueltos), e.uno, e.varios)} con ${contar(sueltos.length, `${b.uno} que no está`, `${b.varios} que no están`)} en la base`, "decisiones"],
    fijas.length && [`${contar(n(fijas), e.uno, e.varios)} sin ${b.uno} en la base, ya revisado`, ""],
    u.sinCodigo && [`${contar(u.sinCodigo, e.uno, e.varios)} sin código`, ""],
    u.sinUso.length && [`${contar(u.sinUso.length, b.uno, b.varios)} sin ${e.varios}`, ""],
    dudas && [`${contar(dudas, "dato por revisar", "datos por revisar")} en ${b.nombre}`, "decisiones"],
  ].filter(Boolean);
  const nombra = (c) => cambiarEstudio((x) => ({ bases: x.bases.map((y) => (y.id === b.id ? { ...y, ...c } : y)) }), "", `base.${b.id}`);
  return (
    <section className="bloque" aria-label={b.nombre} data-ayuda="relacionada">
      <div className="bloque__titulo bloque__titulo--accion"><div><h2>{b.nombre}</h2><p>Se relaciona por {liga}</p></div>
        <div className="botones"><Boton icono={Plus} className="boton--compacto" aria-label={b.fuentes.length ? `Añadir un archivo a ${b.nombre}` : `Cargar el archivo de ${b.nombre}`} onClick={() => elegir({ base: b.id })}>{b.fuentes.length ? "Añadir archivo" : "Cargar archivo"}</Boton><Boton className="boton--compacto" aria-label={`Quitar ${b.nombre}`} motivo={usos.length ? `La ${usos.length === 1 ? "usa" : "usan"} ${usos.slice(0, 2).join(" y ")}${usos.length > 2 ? ` y ${usos.length - 2} más` : ""}` : ""} onClick={() => cambiarEstudio((x) => sinBase(x, b), `${b.nombre} ya no está relacionada`)}>Quitar</Boton></div></div>
      <ul className="bases__hechos">{hechos.map(([t, a]) => { const [, n, resto] = /^([\d,]+) (.*)$/.exec(t) ?? [null, "", t]; return <li key={t}><b>{n}</b>{n && " "}<span>{resto}{a && <Boton tipo="enlace" onClick={() => ir(a)}>Revisar</Boton>}</span></li>; })}</ul>
      <div className="tabla-caja tabla-caja--libre" tabIndex={0} role="region" aria-label={`Preguntas de ${b.nombre}`}><table className="tabla tabla--apila"><thead><tr><th scope="col">Pregunta</th><th scope="col">Columna</th><th scope="col">Clase</th><th scope="col">Comparar por grupo</th></tr></thead><tbody>
        {variablesDeBase(e, b).map((v) => <tr key={v.id}><td><b>{nombreVariable(v)}</b></td><td data-r="Columna"><code>{b.fuentes.find((f) => trae(f, v.id))?.columnas[v.id] ?? b.columnas?.[v.id] ?? ""}</code></td><td data-r="Clase">{CLASE_COLUMNA[v.fecha ? "fecha" : v.clase]}</td>
          <td data-r="Comparar">{v.clase === "opciones" ? <label className="casilla"><input type="checkbox" aria-label={`Comparar por ${nombreVariable(v)}`} checked={Boolean(v.cruce)} onChange={(x) => { const cruce = x.target.checked; cambiarEstudio((y) => ({ variables: y.variables.map((z) => (z.id === v.id ? { ...z, cruce: cruce || undefined } : z)) }), cruce ? `Los resultados se comparan por ${nombreVariable(v)}` : `Los resultados ya no se comparan por ${nombreVariable(v)}`); }} />Sí</label> : <span className="apagado">No corresponde</span>}</td></tr>)}
      </tbody></table></div>
      <ul className="bases__archivos">{b.fuentes.map((f) => <li key={f.id}><div><b>{f.nombre}</b><small>{f.archivo}, {contar(f.filas.length, b.uno, b.varios)}, {fecha(f.cargada)}</small></div><div className="botones botones--fila"><Boton icono={RefreshCw} className="boton--compacto" aria-label={`Actualizar ${f.nombre}`} onClick={() => elegir({ base: b.id, fuente: f.id })}>Actualizar</Boton>{b.fuentes.length > 1 && <Boton tipo="icono" aria-label={`Retirar ${f.nombre}`} title="Retirar el archivo" onClick={() => cambiarEstudio((x) => ({ bases: x.bases.map((y) => (y.id === b.id ? { ...y, fuentes: y.fuentes.filter((z) => z.id !== f.id) } : y)), valores: Object.fromEntries(Object.entries(x.valores).filter(([k]) => k.split("|")[1] !== f.id)), repetidos: Object.fromEntries(Object.entries(x.repetidos).filter(([, d]) => !d.registro.startsWith(`${f.id}:`))) }), `Archivo retirado: ${f.nombre}`)}><Trash2 size={16} aria-hidden /></Boton>}</div></li>)}</ul>
      <details><summary>Nombre de la base</summary><div className="rejilla rejilla--justa"><Campo rotulo="Base"><input type="text" value={b.nombre} onChange={(x) => nombra({ nombre: x.target.value })} /></Campo><Campo rotulo="Cada fila, en singular"><input type="text" value={b.uno} onChange={(x) => nombra({ uno: x.target.value })} /></Campo><Campo rotulo="En plural"><input type="text" value={b.varios} onChange={(x) => nombra({ varios: x.target.value })} /></Campo></div></details>
    </section>
  );
}

/** Al abrir un archivo: por qué columna se une, según cuántos valores comparte con los registros. */
function conPropuesta(e, previa) {
  const [x] = proponerLiga(e, previa.hoja), libres = ligasPosibles(e), enlace = libres.find(esEnlace), suya = previa.cols.find((c) => c.clase === "codigo")?.j;
  return conLiga({ ...previa, uno: "", varios: "", propuesta: x ?? null, liga: x?.variable ?? enlace?.id ?? NUEVA }, x?.j ?? suya ?? previa.cols[0]?.j);
}
/** La columna del código no se trae además como pregunta, y las demás con una clase posible vienen marcadas. */
const conLiga = (p, codigo) => ({ ...p, codigo, cols: p.cols.map((c) => (c.j === codigo ? { ...c, usar: false } : c.clase === "codigo" ? { ...c, clase: c.posibles.find((y) => y !== "codigo") ?? null, usar: false } : c)) });

function Previa({ e, p, poner }) {
  const titulo = useRef(null), uno = limpio(p.uno), varios = limpio(p.varios), traidas = p.cols.filter((c) => c.usar && c.j !== p.codigo), { variables, columnas } = useMemo(() => { const x = variablesDesde(traidas); return { variables: x.variables.filter((v) => v.clase !== "codigo"), columnas: x.columnas }; }, [p.cols, p.codigo]);
  const forma = p.cols.find((c) => c.j === p.codigo)?.forma, armada = useMemo(() => {
    if (p.codigo === undefined) return null;
    try { return relacionarArchivo(e, armarFuente, { nombre: mayuscula(varios || nombreDeArchivo(p.archivo)), uno: uno || "caso", varios: varios || "casos", liga: p.liga, nueva: p.liga === NUEVA ? preguntaDeCodigo(e, uno || "caso", forma) : null, codigo: p.codigo, variables, columnas, hoja: p.hoja, archivo: p.archivo, archivoNombre: nombreDeArchivo(p.archivo), cargada: hoyIso() }); } catch { return null; }
  }, [e, p, variables]);
  const u = useMemo(() => { if (!armada) return null; const y = { ...e, ...armada.cambio }; return uniones(y, ordenar(y)).find((x) => x.base.id === armada.base.id); }, [armada]);
  const falta = !uno || !varios ? "Falta decir qué es cada fila" : !variables.length ? "Falta marcar una columna" : !armada ? "Falta la columna del código" : "", cab = p.hoja.filas[0].map(limpio), hoja = p.hojas[p.iHoja], repetidos = u ? [...u.orden.grupos.values()].filter((g) => g.length > 1).length : 0;
  const poneC = (j, c) => poner({ ...p, cols: p.cols.map((x) => (x.j === j ? { ...x, ...c } : x)) });
  const crear = () => { cambiarEstudio(armada.cambio, `${contar(armada.fuente.filas.length, uno, varios)} de ${p.archivo}, por ${nombreVariable(armada.cambio.variables.find((v) => v.id === armada.base.liga))}`); poner(null); };
  return (
    <div className="relacion" ref={titulo}>
      <div className="bloque__titulo"><h2>{p.archivo}</h2><p>{contar(p.hoja.filas.length - 1, "fila", "filas")}. Solo se guardan las columnas marcadas.</p></div>
      <div className="rejilla rejilla--justa">
        <Campo rotulo="Cada fila es, en singular"><input type="text" placeholder="persona" value={p.uno} onChange={(x) => poner({ ...p, uno: x.target.value })} /></Campo>
        <Campo rotulo="En plural"><input type="text" placeholder="personas" value={p.varios} onChange={(x) => poner({ ...p, varios: x.target.value })} /></Campo>
        {p.hojas.length > 1 && <Campo rotulo="Hoja"><select value={p.iHoja} onChange={(x) => { const i = Number(x.target.value); poner(otraTabla(e, p, i, filaDeEncabezado(sinNada, p.hojas[i].filas))); }}>{p.hojas.map((h, i) => <option key={h.nombre} value={i}>{h.nombre}</option>)}</select></Campo>}
        <Campo rotulo="Fila con los encabezados"><select value={p.fila} onChange={(x) => poner(otraTabla(e, p, p.iHoja, Number(x.target.value)))}>{hoja.filas.slice(0, Math.max(20, p.fila + 1)).map((f, i) => <option key={i} value={i}>{`Fila ${i + 1}: ${f.map(limpio).filter(Boolean).slice(0, 4).join(", ").slice(0, 60) || "vacía"}`}</option>)}</select></Campo>
      </div>
      <fieldset className="relacion__liga"><legend>Columna que las une</legend>
        <Campo rotulo={`En ${e.varios || "los registros"}`}><select value={p.liga} onChange={(x) => poner({ ...p, liga: x.target.value })}>{ligasPosibles(e).map((v) => <option key={v.id} value={v.id}>{nombreVariable(v)}</option>)}<option value={NUEVA}>Una pregunta nueva: Código de {uno || "cada caso"}</option></select></Campo>
        <Link2 size={18} aria-hidden />
        <Campo rotulo={`En ${p.archivo}`}><select value={p.codigo} onChange={(x) => poner(conLiga(p, Number(x.target.value)))}>{cab.map((c, j) => c && <option key={j} value={j}>{c}</option>)}</select></Campo>
      </fieldset>
      {u && p.liga !== NUEVA && <div className="relacion__prueba" role="status"><p><b>{u.unidos.toLocaleString("en-US")} de {u.registros.toLocaleString("en-US")}</b> {e.varios} {u.unidos === 1 ? "encuentra" : "encuentran"} su {uno || "fila"} en este archivo.{u.sueltos.length > 0 && ` ${contar(u.sueltos.length, `${uno || "código"} no está`, `${varios || "códigos"} no están`)}: ${u.sueltos.slice(0, 3).map((x) => `"${x.codigo}"`).join(", ")}${u.sueltos.length > 3 ? " y otros" : ""}.`}</p><i className="base-union__barra" aria-hidden><i style={{ width: `${u.registros ? (100 * u.unidos) / u.registros : 0}%` }} /></i></div>}
      {p.liga === NUEVA && <p className="aviso aviso--medio">Los registros todavía no dicen a qué {uno || "fila"} corresponden. Compás añade la pregunta al estudio. Para que se unan, los registros tienen que traer ese código: actualiza sus fuentes en Fuentes.</p>}
      {repetidos > 0 && <p className="aviso aviso--medio">{contar(repetidos, "código está repetido", "códigos están repetidos")} en este archivo. Si las filas difieren, pasan a Revisión.</p>}
      <TablaColumnas cols={p.cols.filter((c) => c.j !== p.codigo)} poneC={poneC} />
      <div className="botones"><Boton tipo="principal" motivo={falta} onClick={crear}>Relacionar {contar(p.hoja.filas.length - 1, uno || "fila", varios || "filas")}</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div>
    </div>
  );
}
const otraTabla = (e, p, i, fila) => ({ ...conPropuesta(e, conHoja(p, i, fila)), uno: p.uno, varios: p.varios });
