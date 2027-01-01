import { useSoltados } from "../../ui/soltados.jsx";
import { FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { useSesion } from "../../estado/sesion.js";
import { armarFuente, medicionDelTexto, nombreDeArchivo, nombreDeEstudio } from "../../datos/fuentes.js";
import { corteDeMedicion, filaDeEncabezado, tablaDesde } from "../../datos/hojas.js";
import { medicionDicha } from "../../datos/momentos.js";
import { juntarSinEstandar } from "../../datos/separadas.js";
import { CLASE_COLUMNA, conListas, faltaEnColumnas, indicadoresDesde, listasDesde, tiemposDesde, proponerColumnas, variablesDesde } from "../../dominio/medicion/desde-hoja.js";
import { CONTINUO, MEDICIONES, esFecha, medicionesPara, primeraMedicion } from "../../dominio/medicion/estandar.js";
import { limpio } from "../../dominio/util.js";
import { estudioVacio } from "../../ejemplo/estudio.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Encabezado, cx } from "../../ui/piezas.jsx";
import { ajusteDeMes } from "../../dominio/medicion/integrar.js";
import { Integrar, crearIntegrado } from "./integrar.jsx";
import { FORMATOS, alIntegrar, conEsaHoja, deOtraHoja, hojaInicial, hojasDelArchivo, hojasLibres, leerTablas } from "./tablas.js";

export function conHoja(p, iHoja, fila, corte = null) {
  const hoja = { ...juntarSinEstandar(tablaDesde(p.hojas[iHoja], fila, { corte })), ...(p.hojas[iHoja].porMes && { porMes: true }) }, cols = proponerColumnas(hoja), fechas = cols.filter((c) => c.clase === "fecha");
  // Una sola fecha no da ninguna cuenta, pero ubica cada registro en su semana o en su mes
  return { ...p, iHoja, fila, corte, hoja, cols: p.continuo && fechas.length === 1 && !fechas[0].aviso && !/nacim|nacio/i.test(fechas[0].columna) ? cols.map((c) => (c === fechas[0] ? { ...c, usar: true } : c)) : cols };
}
/** Lo que se propone a partir de un archivo, antes de crear nada. */
export async function leerPrevia(e, f) {
  const hojas = await hojasDelArchivo(e, f), i = hojaInicial(e, hojas), fila = filaDeEncabezado(e, hojas[i].filas), p = conHoja({ archivo: f.name, hojas, medicion: medicionDelTexto(f.name, ...hojas[i].filas.slice(0, fila).flat()) || primeraMedicion(e), continuo: Boolean(e.continuo), uno: "", varios: "" }, i, fila), corte = corteDeMedicion(p.hoja.partes, MEDICIONES);
  if (corte) p.medicion = medicionDicha(corte.valor) ?? p.medicion;
  return corte ? conHoja(p, i, p.fila, corte) : p;
}

/** Un indicador propuesto se reconoce por lo que cuenta, que no cambia al editar los nombres. El primero viene marcado. */
export const huella = (i) => i.num ?? i.cond[0].v, elegido = (p, i, k) => p.indicadores?.[huella(i)] ?? k === 0;
/** Si no se elige ninguno de los propuestos, el estudio empieza con uno por completar. */
export function primerIndicador(variables) {
  const nuevo = structuredClone(estudioVacio("").indicadores[0]), con = variables.filter((v) => v.opciones).sort((a, b) => a.opciones.length - b.opciones.length)[0], num = variables.find((v) => v.clase === "entero" && !esFecha(v));
  return con ? { ...nuevo, cond: [{ id: "c1", v: con.id, vals: [] }] } : num ? { ...nuevo, tipo: "promedio", cond: [], num: num.id } : { ...nuevo, cond: [] };
}

/** Las listas que dependen de otra vienen marcadas solo si todos los registros coinciden. */
const conLista = (p, l) => p.listas?.[`${l.id} ${l.segun}`] ?? !l.fuera;
/** El tiempo entre dos fechas viene marcado si ningún registro las trae al revés. */
const conTiempo = (p, t) => p.tiempos?.[`${t.variable.a} ${t.variable.b}`] ?? !t.fuera;
function armado(p) {
  const { variables, columnas } = variablesDesde(p.cols), listas = listasDesde(variables, columnas, p.hoja.filas.slice(1)), tiempos = tiemposDesde(variables, columnas, p.hoja.filas.slice(1));
  return { variables: [...conListas(variables, listas.filter((l) => conLista(p, l))), ...tiempos.filter((t) => conTiempo(p, t)).map((t) => t.variable)], columnas, listas, tiempos };
}

/** Un estudio nuevo puede partir de una hoja que ya existe: propone las variables y carga sus registros. */
export function DesdeArchivo({ e, ir }) {
  const [p, poner] = useSesion("desde.previa", null, false), [error, ponerError] = useState(""), [encima, ponerEncima] = useState(false), entrada = useRef(null);
  const abrir = async (l, mas) => {
    const [f] = l; if (!f) return; ponerError("");
    if (l.length > 1 || mas) { const { tablas, fallas } = await leerTablas(e, l), todas = [...(mas ?? []), ...tablas]; ponerError(fallas.join(" ")); if (todas.length) poner(alIntegrar(e, todas, p?.integra ? p : p && { uno: p.uno, varios: p.varios })); return; }
    try { poner(await leerPrevia(e, f)); } catch (x) { poner(null); ponerError(`${f.name}: ${x.message}.`); }
  };
  const suTabla = () => conEsaHoja({ archivo: p.archivo, nombre: nombreDeArchivo(p.archivo), hojas: p.hojas, medicion: p.medicion }, p.iHoja, p.fila, p.corte), yaEstan = () => (p?.integra ? p.tablas : p ? [suTabla()] : undefined);
  const conSusHojas = () => { let l = [suTabla()]; for (let libres = hojasLibres(l, l[0]); libres.length; libres = hojasLibres(l, l[0])) l = [...l, deOtraHoja(l[0], libres[0])]; poner(alIntegrar(e, l, { uno: p.uno, varios: p.varios })); };
  useSoltados((l) => { abrir(l, yaEstan()); });
  const crear = () => {
    const { variables: todas, columnas } = armado(p), codigo = todas.find((v) => v.clase === "codigo" && columnas[v.id] !== undefined), deMes = codigo && ajusteDeMes(p.hoja, columnas[codigo.id]), variables = (deMes ? todas.map((v) => (v === codigo ? { ...v, prefijo: "", cifras: 0 } : v)) : todas).map((v) => (v.clase === "codigo" ? v : { ...v, conserva: true })), base = { ...e, variables, fuentes: [], uno: limpio(p.uno), varios: limpio(p.varios) };
    const f = armarFuente(base, { hoja: p.hoja, columnas, nombre: nombreDeArchivo(p.archivo), archivo: p.archivo, medicion: p.medicion, pregunta: "igual", cargada: hoyIso(), corte: p.corte, ajustes: deMes ? { [codigo.id]: deMes } : {} });
    const elegidos = indicadoresDesde(variables, p.varios).filter((i, k) => elegido(p, i, k));
    cambiarEstudio({ ...(e.continuo && { continuo: p.medicion === CONTINUO || undefined }), ...(e.nombre === "Estudio nuevo" && { nombre: nombreDeEstudio(p.archivo) }), uno: base.uno, varios: base.varios, variables, secciones: [], indicadores: elegidos.length ? elegidos : [primerIndicador(variables)], fuentes: [f] }, `${contar(variables.length, "variable", "variables")} y ${contar(f.filas.length, "registro", "registros")} de ${p.archivo}`);
    poner(null); ir("estandar");
  };
  return (
    <div className="vista">
      <Encabezado titulo="Fuentes" />
      <section className="bloque" aria-label="Crear el estándar desde archivos">
        {p?.integra ? <div className="bloque__titulo"><h2>Integrar archivos</h2><p>Compás propone qué columnas responden la misma pregunta y tú lo confirmas. Los archivos no se modifican.</p></div> : <><div className="bloque__titulo"><h2>Estándar desde tus archivos</h2><p>Propone las variables, sus respuestas y sus rangos a partir de los archivos que ya tienes, y carga sus registros. Si son varios con columnas distintas, elígelos juntos. Si prefieres empezar por los indicadores, ve a <Boton tipo="enlace" onClick={() => ir("estandar")}>Indicadores</Boton>.</p></div>
        <div className={cx("soltar", encima && "es-encima")} onDragOver={(x) => { x.preventDefault(); ponerEncima(true); }} onDragLeave={() => ponerEncima(false)} onDrop={(x) => { x.preventDefault(); ponerEncima(false); abrir([...x.dataTransfer.files], yaEstan()); }}>
          <input ref={entrada} type="file" accept={FORMATOS} multiple hidden aria-label="Hoja para el estándar" onChange={(x) => { abrir([...x.target.files]); x.target.value = ""; }} />
          <Boton tipo={p ? "borde" : "principal"} icono={FileUp} onClick={() => entrada.current.click()}>{p ? "Elegir otros archivos" : "Elegir archivos"}</Boton>
          <p>Excel (.xlsx o .xls), LibreOffice (.ods), CSV, SPSS (.sav) o Stata (.dta). Se leen en este equipo y no se envían a ningún servidor.</p>
        </div></>}
        {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
        {p?.integra ? <Integrar e={e} p={p} poner={poner} anadir={(l) => abrir(l, p.tablas)} crear={(s) => { crearIntegrado(e, p, s); poner(null); ir("fuentes"); requestAnimationFrame(() => document.querySelector("main")?.scrollTo?.(0, 0)); /* es la misma pantalla: sin esto queda al pie */ }} /> : p && <Columnas p={p} poner={poner} crear={crear} integrar={hojasLibres([{ ...p }], p).length ? conSusHojas : null} />}
      </section>
    </div>
  );
}

/** Las columnas de un archivo: cuáles se usan, con qué nombre y de qué clase. */
export function TablaColumnas({ cols, poneC }) {
  const muestra = (c) => (c.clase === "opciones" || c.clase === "multiple" ? `${c.opciones.slice(0, 6).join(", ")}${c.opciones.length > 6 ? ` y ${c.opciones.length - 6} más` : ""}` : `${c.ejemplos.join(", ")}`);
  return (
      <table className="tabla tabla--apila tabla--columnas"><thead><tr><th scope="col">Columna</th><th scope="col">Nombre de la variable</th><th scope="col">Clase</th><th scope="col">Respuestas o valores</th></tr></thead><tbody>
        {cols.map((c) => <tr key={c.j}><td><label className="casilla"><input type="checkbox" checked={c.usar} disabled={!c.posibles.length} title={c.posibles.length ? undefined : "Texto libre: ningún indicador lo puede contar"} onChange={(x) => poneC(c.j, { usar: x.target.checked, clase: c.clase ?? c.posibles[0] })} />{c.columna}</label>{c.aviso && <small className={c.aviso === "Posible dato personal" ? "tono--medio" : ""}>{c.aviso}</small>}</td>
          <td data-r="Nombre">{c.usar ? <input type="text" aria-label={`Nombre de ${c.columna}`} value={c.nombre} onChange={(x) => poneC(c.j, { nombre: x.target.value })} /> : null}</td>
          <td data-r="Clase">{c.usar && <select aria-label={`Clase de ${c.columna}`} value={c.clase ?? ""} onChange={(x) => poneC(c.j, { clase: x.target.value })}>{c.posibles.map((k) => <option key={k} value={k}>{CLASE_COLUMNA[k]}</option>)}</select>}</td>
          <td data-r={c.usar ? "Valores" : undefined} className={c.usar ? "" : "apagado"}>{muestra(c)}</td></tr>)}
      </tbody></table>
  );
}

function Columnas({ p, poner, crear, integrar }) {
  const falta = !limpio(p.uno) || !limpio(p.varios) ? "Falta decir qué es un registro" : faltaEnColumnas(p.cols, p.continuo), hoja = p.hojas[p.iHoja], { variables, listas, tiempos } = armado(p), n = variables.length, propuestos = indicadoresDesde(variables, p.varios), nombre = (id) => variables.find((v) => v.id === id).nombre;
  const poneC = (j, c) => poner({ ...p, cols: p.cols.map((x) => (x.j === j ? { ...x, ...c } : c.clase === "codigo" && x.clase === "codigo" ? { ...x, clase: x.posibles.find((y) => y !== "codigo") ?? null, usar: false } : x)) });
  return (
    <div className="previa" role="region" aria-label="Variables propuestas">
      <h3>{p.archivo}</h3><p>{contar(p.hoja.filas.length - 1, "registro", "registros")}. Solo se guardan las columnas marcadas.{integrar && <> El archivo trae otras hojas con columnas distintas. <Boton tipo="enlace" onClick={integrar}>Integrar sus hojas</Boton></>}</p>
      <div className="rejilla rejilla--justa rejilla--ancha">
        <Campo rotulo="Registro, en singular"><input type="text" placeholder="hogar" value={p.uno} onChange={(x) => poner({ ...p, uno: x.target.value })} /></Campo>
        <Campo rotulo="En plural"><input type="text" placeholder="hogares" value={p.varios} onChange={(x) => poner({ ...p, varios: x.target.value })} /></Campo>
        <Campo rotulo="Medición"><select value={p.medicion} onChange={(x) => poner({ ...p, medicion: x.target.value })}>{[...(p.continuo ? medicionesPara({ continuo: true }) : []), ...medicionesPara({}, p.medicion === CONTINUO ? undefined : p.medicion)].map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></Campo>
      </div>
      <div className="rejilla rejilla--justa rejilla--ancha">
        {p.hojas.length > 1 && <Campo rotulo="Hoja"><select value={p.iHoja} onChange={(x) => { const i = Number(x.target.value); poner(conHoja(p, i, filaDeEncabezado({ variables: [] }, p.hojas[i].filas))); }}>{p.hojas.map((h, i) => <option key={h.nombre} value={i}>{h.nombre}</option>)}</select></Campo>}
        <Campo rotulo="Fila con los encabezados"><select value={p.fila} onChange={(x) => poner(conHoja(p, p.iHoja, Number(x.target.value)))}>{hoja.filas.slice(0, Math.max(20, p.fila + 1)).map((f, i) => <option key={i} value={i}>{`Fila ${i + 1}: ${f.map(limpio).filter(Boolean).slice(0, 4).join(", ").slice(0, 60) || "vacía"}`}</option>)}</select></Campo>
        {p.corte && <Campo rotulo="Filas que se cargan"><select value={p.corte.valor} onChange={(x) => poner({ ...p, ...conHoja(p, p.iHoja, p.fila, { ...p.corte, valor: x.target.value }), cols: p.cols })}>{p.hoja.partes.find((x) => x.columna === p.corte.columna).valores.map((v) => <option key={v} value={v}>{p.corte.columna}: {v}</option>)}</select></Campo>}
      </div>
      <TablaColumnas cols={p.cols} poneC={poneC} />
      {listas.length > 0 && <fieldset className="casillas"><legend>Listas que dependen de otra respuesta</legend>{listas.map((l) => <label key={l.id} className="casilla"><input type="checkbox" checked={conLista(p, l)} onChange={(x) => poner({ ...p, listas: { ...p.listas, [`${l.id} ${l.segun}`]: x.target.checked } })} /><span>{nombre(l.id)} según {nombre(l.segun)}{l.fuera > 0 && <small>{contar(l.fuera, "registro no coincide y quedaría", "registros no coinciden y quedarían")} por revisar</small>}</span></label>)}</fieldset>}
      {tiempos.length > 0 && <fieldset className="casillas"><legend>Tiempo entre dos fechas</legend>{tiempos.map((t) => <label key={t.variable.id} className="casilla"><input type="checkbox" checked={conTiempo(p, t)} onChange={(x) => poner({ ...p, tiempos: { ...p.tiempos, [`${t.variable.a} ${t.variable.b}`]: x.target.checked } })} /><span>{t.variable.nombre}{t.fuera > 0 && <small>{contar(t.fuera, "registro trae las fechas al revés y quedaría", "registros traen las fechas al revés y quedarían")} por revisar</small>}</span></label>)}</fieldset>}
      {propuestos.length > 0 && <fieldset className="casillas"><legend>Indicadores propuestos</legend>{propuestos.map((i, k) => <label key={i.id} className="casilla"><input type="checkbox" checked={elegido(p, i, k)} onChange={(x) => poner({ ...p, indicadores: { ...p.indicadores, [huella(i)]: x.target.checked } })} /><span>{i.nombre}</span></label>)}</fieldset>}
      <div className="botones"><Boton tipo="principal" motivo={falta} onClick={crear}>Crear {contar(n, "variable", "variables")} y cargar {contar(p.hoja.filas.length - 1, "registro", "registros")}</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div>
    </div>
  );
}
