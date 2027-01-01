// Varios archivos que miden lo mismo con columnas distintas: qué columna de cada uno responde cada pregunta, antes de crear nada.
import { Check, FileUp, Plus, SlidersHorizontal, X } from "lucide-react";
import { Fragment, useMemo, useRef, useState } from "react";
import { armarFuente } from "../../datos/fuentes.js";
import { ajusteEnTexto, ajustesDe, faltaEnAjuste } from "../../dominio/medicion/ajustes.js";
import { CLASE_COLUMNA, faltaEnColumnas, indicadoresDesde } from "../../dominio/medicion/desde-hoja.js";
import { CONTINUO, medicionesPara } from "../../dominio/medicion/estandar.js";
import { aparte, codigosRepetidos, conColumna, conHojaCambiada, conHojaNueva, confirmar, estandarDe, sinHoja } from "../../dominio/medicion/integrar.js";
import { limpio } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, cx } from "../../ui/piezas.jsx";
import { VentanaAjuste } from "./ajuste.jsx";
import { elegido, huella, primerIndicador } from "./desde-archivo.jsx";
import { FORMATOS, conEsaHoja, deOtraHoja, hojasLibres } from "./tablas.js";

const registros = (t) => t.hoja.filas.length - 1, usadas = (t, k, grupos) => new Set(grupos.filter((g) => g.usar && g.partes[k]).map((g) => g.partes[k].j));
/** Una columna que no entra, con su motivo si la app lo sabe. */
const sinUsar = (t, k, grupos) => { const u = usadas(t, k, grupos); return t.cols.filter((c) => !u.has(c.j)); };

export function Integrar({ e, p, poner, anadir, crear }) {
  const { tablas, grupos } = p, s = useMemo(() => estandarDe(tablas, grupos), [tablas, grupos]), entrada = useRef(null), [abierto, abrir] = useState(null);
  const pone = (g) => poner({ ...p, grupos: g }), cambia = (id, c) => pone(grupos.map((g) => (g.id === id ? { ...g, ...c } : g)));
  const otraTabla = (k, t) => { const l = tablas.map((x, i) => (i === k ? t : x)); poner({ ...p, tablas: l, grupos: conHojaCambiada(l, grupos, k) }); }, conOtraHoja = (k, t) => { const l = [...tablas.slice(0, k + 1), t, ...tablas.slice(k + 1)]; poner({ ...p, tablas: l, grupos: conHojaNueva(l, grupos, k + 1) }); };
  const comunes = grupos.filter((g) => Object.keys(g.partes).length > 1 || g.nueva), solas = grupos.filter((g) => !comunes.includes(g)), dudas = grupos.flatMap((g) => (g.usar ? Object.keys(s.resumenes[g.id].dudas) : [])), repetidos = useMemo(() => codigosRepetidos(tablas, grupos), [tablas, grupos]);
  const ajenas = tablas.length > 1 ? tablas.filter((t, k) => !comunes.some((g) => g.partes[k])) : [], total = tablas.reduce((n, t) => n + registros(t), 0), propuestos = indicadoresDesde(s.variables, p.varios);
  const mezcla = new Set(tablas.map((t) => t.medicion === CONTINUO)).size > 1, sinFactor = grupos.flatMap((g) => (g.usar ? Object.values(s.resumenes[g.id].ajustes).map((a) => [faltaEnAjuste(a), s.resumenes[g.id].columna.nombre]) : [])).find(([x]) => x);
  const vacia = grupos.find((g) => g.usar && !Object.keys(g.partes).length), falta = !limpio(p.uno) || !limpio(p.varios) ? "Falta decir qué es un registro" : mezcla ? "Falta elegir la medición de cada archivo" : vacia ? "Una pregunta no tiene columnas" : faltaEnColumnas(grupos.map((g) => s.resumenes[g.id].columna), true) || (sinFactor ? `${sinFactor[0]}: ${sinFactor[1]}` : "");
  const numeran = () => { const g = grupos.find((x) => x.id === repetidos.grupo); cambia(g.id, { ajustes: { ...g.ajustes, ...Object.fromEntries(Object.keys(g.partes).map((k) => [k, { op: "prefijo", texto: limpio(tablas[k].nombre).toUpperCase() }])) } }); };
  const fila = (g) => <Pregunta key={g.id} g={g} r={s.resumenes[g.id]} v={s.variables.find((x) => x.nombre === limpio(s.resumenes[g.id].columna.nombre))} tablas={tablas} grupos={grupos} cambia={(c) => cambia(g.id, c)} pone={pone} ajustar={(k) => abrir({ id: g.id, k })} />;
  const suya = abierto && grupos.find((g) => g.id === abierto.id), deAbierto = suya && s.resumenes[suya.id];
  return (
    <div className="previa integrar" role="region" aria-label="Integración de los archivos">
      <section aria-labelledby="integrar-archivos"><div className="bloque__titulo bloque__titulo--accion"><div><h3 id="integrar-archivos">{contar(tablas.length, "tabla", "tablas")}, {contar(total, "registro", "registros")}</h3></div>
        <div className="botones"><input ref={entrada} type="file" accept={FORMATOS} multiple hidden aria-label="Añadir archivos" onChange={(x) => { anadir([...x.target.files]); x.target.value = ""; }} /><Boton icono={FileUp} onClick={() => entrada.current.click()}>Añadir archivos</Boton></div></div>
        <div className="tabla-caja tabla-caja--libre" tabIndex={0} role="region" aria-label="Archivos que se integran"><table className="tabla tabla--integrar-archivos"><thead><tr><th scope="col">Archivo</th><th scope="col">Hoja</th><th scope="col">Encabezados</th>{(mezcla || tablas.some((t) => t.medicion !== CONTINUO) || !e.continuo) && <th scope="col">Medición</th>}<th scope="col">Columnas que entran</th><th aria-label="Acciones" /></tr></thead><tbody>
          {tablas.map((t, k) => { const fuera = sinUsar(t, k, grupos), libres = hojasLibres(tablas, t); return <tr key={k}>
            <td><b>{t.archivo}</b><small>{contar(registros(t), "registro", "registros")}</small></td>
            <td>{t.hojas.length > 1 ? <select aria-label={`Hoja de ${t.archivo}`} value={t.iHoja} onChange={(x) => otraTabla(k, conEsaHoja(t, Number(x.target.value)))}>{t.hojas.map((h, i) => <option key={h.nombre} value={i}>{h.nombre}</option>)}</select> : t.hojas[0].nombre}{libres.length > 0 && <Boton tipo="enlace" onClick={() => conOtraHoja(k, deOtraHoja(t, libres[0]))}>Añadir "{t.hojas[libres[0]].nombre}"</Boton>}</td>
            <td><select aria-label={`Fila con los encabezados de ${t.archivo}`} value={t.fila} onChange={(x) => otraTabla(k, conEsaHoja(t, t.iHoja, Number(x.target.value)))}>{t.hojas[t.iHoja].filas.slice(0, Math.max(20, t.fila + 1)).map((f, i) => <option key={i} value={i}>{`Fila ${i + 1}: ${f.map(limpio).filter(Boolean).slice(0, 3).join(", ").slice(0, 44) || "vacía"}`}</option>)}</select></td>
            {(mezcla || tablas.some((y) => y.medicion !== CONTINUO) || !e.continuo) && <td><select aria-label={`Medición de ${t.archivo}`} value={t.medicion} onChange={(x) => poner({ ...p, tablas: tablas.map((y, i) => (i === k ? { ...y, medicion: x.target.value } : y)) })}>{[...(e.continuo ? medicionesPara({ continuo: true }) : []), ...medicionesPara({}, t.medicion === CONTINUO ? undefined : t.medicion)].map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></td>}
            <td>{usadas(t, k, grupos).size} de {t.cols.length}{fuera.length > 0 && <small title={fuera.map((c) => `${c.columna}${c.aviso ? `: ${c.aviso.toLowerCase()}` : ""}`).join("\n")}>Fuera: {fuera.slice(0, 3).map((c) => c.columna).join(", ")}{fuera.length > 3 && ` y ${fuera.length - 3} más`}</small>}</td>
            <td className="integrar__quitar"><Boton tipo="icono" aria-label={`Quitar ${t.archivo}`} title="Quitar" disabled={tablas.length < 2} onClick={() => poner({ ...p, tablas: tablas.filter((_, i) => i !== k), grupos: sinHoja(grupos, k) })}><X size={16} aria-hidden /></Boton></td></tr>; })}
        </tbody></table></div>
        {ajenas.map((t) => <p key={t.archivo} className="aviso aviso--medio">"{t.nombre}" no comparte ninguna columna con los demás. Si trata de otra cosa, como una lista de personas, quítalo y cárgalo después en Bases.</p>)}
      </section>
      <div className="rejilla rejilla--justa">
        <Campo rotulo="Registro, en singular"><input type="text" placeholder="hogar" value={p.uno} onChange={(x) => poner({ ...p, uno: x.target.value })} /></Campo>
        <Campo rotulo="En plural"><input type="text" placeholder="hogares" value={p.varios} onChange={(x) => poner({ ...p, varios: x.target.value })} /></Campo>
      </div>
      <section aria-labelledby="integrar-preguntas"><div className="bloque__titulo bloque__titulo--accion"><div><h3 id="integrar-preguntas">Preguntas</h3><p>Cada fila es una pregunta del estudio, con la columna que la responde en cada archivo.</p></div>
        {dudas.length > 1 && <div className="botones"><Boton icono={Check} onClick={() => pone(confirmar(grupos))}>Confirmar las {dudas.length}</Boton></div>}</div>
        {repetidos.n > 0 && <div className="aviso aviso--medio"><div><p>{contar(repetidos.n, "código está", "códigos están")} en más de un archivo, como {repetidos.ejemplos.join(", ")}. {repetidos.deNumeros ? "Si cada oficina numera desde 1, son casos distintos." : "Si son el mismo caso, se decide en Revisión cuál vale."}</p>{repetidos.deNumeros && <div className="botones"><Boton onClick={numeran}>Distinguirlos por archivo</Boton></div>}</div></div>}
        <div className="tabla-caja tabla-caja--libre integrar__caja" tabIndex={0} role="region" aria-label="Preguntas y columnas"><table className="tabla tabla--integrar"><thead><tr><th scope="col">Pregunta del estudio</th>{tablas.map((t, k) => <th key={k} scope="col">{t.nombre}</th>)}<th scope="col">Coincidencia</th></tr></thead><tbody>
          {comunes.map(fila)}
          {solas.length > 0 && <Fragment><tr className="integrar__corte"><th scope="rowgroup" colSpan={tablas.length + 2}><span>En un solo archivo, {solas.length}</span></th></tr>{solas.map(fila)}</Fragment>}
        </tbody></table></div>
        <div className="botones"><Boton icono={Plus} onClick={() => { const n = Math.max(0, ...grupos.map((g) => Number(g.id.slice(1)))) + 1; const i = comunes.length; pone([...comunes.slice(0, i), { id: `g${n}`, usar: true, nueva: true, nombre: "", clase: "opciones", partes: {} }, ...solas]); }}>Añadir pregunta</Boton></div>
      </section>
      {propuestos.length > 0 && <fieldset className="casillas casillas--columnas"><legend>Indicadores propuestos</legend>{propuestos.map((i, k) => <label key={i.id} className="casilla"><input type="checkbox" checked={elegido(p, i, k)} onChange={(x) => poner({ ...p, indicadores: { ...p.indicadores, [huella(i)]: x.target.checked } })} /><span>{i.nombre}</span></label>)}</fieldset>}
      {dudas.length > 0 && <p className="apagado">{contar(dudas.length, "columna queda", "columnas quedan")} por confirmar. También se puede después, en Fuentes.</p>}
      <div className="botones"><Boton tipo="principal" motivo={falta} onClick={() => crear(s)}>Crear {contar(s.variables.filter((v) => !v.auto).length, "variable", "variables")} y cargar {contar(total, "registro", "registros")}</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div>
      {suya && <VentanaAjuste v={{ clase: deAbierto.columna.clase, unidad: deAbierto.unidad, cifras: 0 }} nombre={`${deAbierto.columna.nombre} en ${tablas[abierto.k].nombre}`} cab={tablas[abierto.k].hoja.filas[0].map(limpio)} j={suya.partes[abierto.k].j} filas={tablas[abierto.k].hoja.filas.slice(1)} ajuste={deAbierto.ajustes[abierto.k]} cerrar={() => abrir(null)} guardar={(a) => { cambia(suya.id, { ajustes: { ...suya.ajustes, [abierto.k]: a }, vistas: { ...suya.vistas, [abierto.k]: true } }); abrir(null); }} />}
    </div>
  );
}

const COINCIDE = { "Nombre parecido": "nombre parecido", "Trae las mismas respuestas": "mismas respuestas", "En otra unidad": "otra unidad" };
function Pregunta({ g, r, tablas, grupos, cambia, pone, ajustar }) {
  const { columna: c, dudas, ajustes } = r, n = Object.keys(g.partes).length, clase = { clase: c.clase, cifras: 0 }, porVer = Object.keys(dudas).length;
  const elegir = (k, x) => pone(x === "aparte" ? aparte(grupos, g.id, k) : conColumna(grupos, g.id, k, x === "" ? null : Number(x)));
  return (
    <tr className={cx(!g.usar && "es-fuera")}>
      <th scope="row"><div className="integrar__pregunta"><label className="integrar__usar"><input type="checkbox" aria-label={`Usar ${c.nombre || "la pregunta"}`} checked={g.usar} onChange={(x) => cambia({ usar: x.target.checked })} /></label><input type="text" aria-label="Nombre de la pregunta" placeholder="Nombre" value={g.nombre ?? c.nombre} disabled={!g.usar} title={g.usar ? undefined : "La pregunta no entra"} onChange={(x) => cambia({ nombre: x.target.value })} />
        <span /><select aria-label={`Clase de ${c.nombre || "la pregunta"}`} value={c.clase} disabled={!g.usar} title={g.usar ? undefined : "La pregunta no entra"} onChange={(x) => cambia({ clase: x.target.value })}>{(r.posibles.length ? r.posibles : [c.clase]).map((k) => <option key={k} value={k}>{CLASE_COLUMNA[k]}{k === "entero" && r.unidad ? `, en ${r.unidad}` : ""}</option>)}</select></div></th>
      {tablas.map((t, k) => { const parte = g.partes[k], col = parte && t.cols.find((x) => x.j === parte.j), a = ajustes[k]; return <td key={k}><div className="integrar__celda">
        <select aria-label={`Columna de ${c.nombre || "la pregunta"} en ${t.nombre}`} className={cx(!parte && "apagado")} value={parte?.j ?? ""} disabled={!g.usar} title={g.usar ? undefined : "La pregunta no entra"} onChange={(x) => elegir(k, x.target.value)}><option value="">Sin columna</option>{t.cols.filter((x) => x.posibles.length).map((x) => <option key={x.j} value={x.j}>{x.columna}</option>)}{n > 1 && parte && <option value="aparte">Poner en otra pregunta</option>}</select>
        {parte && g.usar && ajustesDe(clase).length > 0 ? <Boton tipo="icono" aria-label={`Ajustar ${c.nombre} en ${t.nombre}`} title="Ajustar: unidad, suma o código" onClick={() => ajustar(k)}><SlidersHorizontal size={16} aria-hidden /></Boton> : <span />}
        {col && <small>{a ? <b className={cx(faltaEnAjuste(a) && "tono--medio")}>{faltaEnAjuste(a) ? `${faltaEnAjuste(a)}${a.de ? `, de ${a.de} a ${a.a}` : ""}` : ajusteEnTexto(a, col.columna)}</b> : col.ejemplos.slice(0, 3).join(", ")}</small>}</div></td>; })}
      <td className="integrar__estado">{!g.usar ? <span className="apagado">No entra</span> : porVer ? <><Boton aria-label={`Confirmar ${c.nombre}`} onClick={() => pone(confirmar(grupos, (x) => x.id === g.id))}>Confirmar</Boton><small>Por {[...new Set(Object.values(dudas).map((x) => COINCIDE[x]))].join(" y ")}</small></> : n > 1 ? <span>{n} de {tablas.length}</span> : n ? <span className="apagado">Un archivo</span> : <span className="apagado">Sin columnas</span>}</td>
    </tr>
  );
}

/** El estudio que sale de los archivos integrados. */
export function crearIntegrado(e, p, s) {
  // Lo que se eligió va en el estudio por sí solo, lo use o no un indicador
  const variables = s.variables.map((v) => (v.clase === "codigo" ? v : { ...v, conserva: true })), base = { ...e, variables, fuentes: [], uno: limpio(p.uno), varios: limpio(p.varios) };
  for (const [k, t] of p.tablas.entries()) {
    const { columnas, ajustes, dudosas } = s.fuentes[k]; if (!Object.keys(columnas).length) continue;
    const f = armarFuente(base, { hoja: t.hoja, columnas, ajustes, nombre: t.nombre, archivo: t.archivo, medicion: t.medicion, pregunta: "igual", cargada: hoyIso(), corte: t.corte });
    base.fuentes = [...base.fuentes, { ...f, preguntas: { ...f.preguntas, ...Object.fromEntries(dudosas.map((v) => [v, "sin_confirmar"])) }, ...(dudosas.length && { porConfirmar: dudosas }) }];
  }
  const propuestos = indicadoresDesde(s.variables, p.varios).filter((i, k) => elegido(p, i, k)), n = base.fuentes.reduce((x, f) => x + f.filas.length, 0);
  cambiarEstudio({ ...(e.continuo && { continuo: p.tablas[0].medicion === CONTINUO || undefined }), ...(e.nombre === "Estudio nuevo" && { nombre: base.varios.replace(/^./, (x) => x.toUpperCase()) }), uno: base.uno, varios: base.varios, variables, secciones: [], indicadores: propuestos.length ? propuestos : [primerIndicador(s.variables)], fuentes: base.fuentes, equivalencias: [...(e.equivalencias ?? []), ...s.equivalencias] }, `${contar(s.variables.filter((v) => !v.auto).length, "variable", "variables")} y ${contar(n, "registro", "registros")} de ${contar(base.fuentes.length, "archivo", "archivos")}`);
}
