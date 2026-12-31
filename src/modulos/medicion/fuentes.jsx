import { FileUp, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useSesion } from "../../estado/sesion.js";
import { armarFuente, emparejar, faltaParaCargar, hojaPrincipal } from "../../datos/fuentes.js";
import { leerArchivo } from "../../datos/kobo.js";
import { MEDICIONES, nombreMedicion, nombreVariable, principal } from "../../dominio/medicion/estandar.js";
import { CLASES, clasesEn } from "../../dominio/medicion/personales.js";
import { limpio } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Encabezado, cx } from "../../ui/piezas.jsx";

const PREGUNTA = [["sin_confirmar", "Sin confirmar"], ["igual", "Equivalente"], ["distinta", "No equivalente"]];

export function Fuentes({ estudio: e, rev, ir }) {
  const entrada = useRef(null), [previa, poner] = useSesion("fuentes.previa", null), [error, ponerError] = useState(""), [encima, ponerEncima] = useState(false);
  const abrir = async (f) => {
    ponerError(""); poner(null);
    try {
      const hoja = hojaPrincipal(leerArchivo(f.name, new Uint8Array(await f.arrayBuffer()))), pares = emparejar(e, hoja);
      poner({ archivo: f.name, hoja, por: pares, columnas: Object.fromEntries(Object.entries(pares).map(([v, x]) => [v, x.columna])), nombre: f.name.replace(/\.[^.]+$/, ""), medicion: !e.fuentes.length ? "base" : e.fuentes.every((f2) => f2.medicion === e.fuentes[0].medicion) ? e.fuentes[0].medicion : "", pregunta: "sin_confirmar" });
    } catch (x) { ponerError(`${f.name}: ${x.message}.`); }
  };
  const cargar = () => {
    const f = armarFuente(e, { ...previa, cargada: hoyIso() });
    cambiarEstudio((x) => ({ fuentes: [...x.fuentes, f] }), `${contar(f.filas.length, "registro cargado", "registros cargados")} de "${f.nombre}"`);
    poner(null);
  };
  const decididas = (f) => Object.keys(e.valores).filter((k) => k.split("|")[1] === f.id).length + Object.values(e.repetidos).filter((d) => d.registro.startsWith(`${f.id}:`)).length;
  const quitar = (f) => cambiarEstudio((x) => ({
    fuentes: x.fuentes.filter((y) => y.id !== f.id), valores: Object.fromEntries(Object.entries(x.valores).filter(([k]) => k.split("|")[1] !== f.id)), repetidos: Object.fromEntries(Object.entries(x.repetidos).filter(([, d]) => !d.registro.startsWith(`${f.id}:`))),
  }), `Fuente retirada: ${f.nombre}${decididas(f) ? `, con ${contar(decididas(f), "decisión", "decisiones")}` : ""}`);
  const poneF = (id, c, texto) => cambiarEstudio((x) => ({ fuentes: x.fuentes.map((f) => (f.id === id ? { ...f, ...c } : f)) }), texto);
  const pend = (f) => rev.pendientes.filter((l) => l.fuente.id === f.id).length + rev.repetidos.filter((r) => r.registros.some((x) => x.fuente.id === f.id)).length;
  const p = principal(e);

  return (
    <div className="vista">
      <Encabezado titulo="Fuentes" detalle={contar(e.fuentes.length, "fuente", "fuentes")} />
      <section className="bloque">
        <div className={cx("soltar", encima && "es-encima")} onDragOver={(x) => { x.preventDefault(); ponerEncima(true); }} onDragLeave={() => ponerEncima(false)} onDrop={(x) => { x.preventDefault(); ponerEncima(false); if (x.dataTransfer.files[0]) abrir(x.dataTransfer.files[0]); }}>
          <input ref={entrada} type="file" accept=".xlsx,.csv" hidden aria-label="Archivo de una fuente" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0]); x.target.value = ""; }} />
          <Boton tipo={previa ? "borde" : "principal"} icono={FileUp} onClick={() => entrada.current.click()}>Elegir archivo</Boton>
          <p>Exportación de Kobo, Excel (.xlsx) o CSV. El archivo se lee en este equipo y no se envía a ningún servidor.</p>
        </div>
        {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
        {previa && <Previa e={e} previa={previa} poner={poner} cargar={cargar} />}
      </section>
      {MEDICIONES.map((m) => [m, e.fuentes.filter((f) => f.medicion === m.id)]).filter(([, l]) => l.length).map(([m, l]) => (
        <section key={m.id} className="grupo">
          <h2>{m.nombre}</h2>
          {l.map((f) => { const n = pend(f); return (
            <article key={f.id} className="bloque bloque--fuente" aria-label={f.nombre}>
              <div className="bloque__titulo bloque__titulo--accion"><div><h3>{f.nombre}</h3><p>{f.archivo}, {contar(f.filas.length, "registro", "registros")}, {fecha(f.cargada)}</p></div>
                <div className="botones">{n > 0 ? <Boton tipo="enlace" onClick={() => ir("decisiones")}>{contar(n, "dato por revisar", "datos por revisar")}</Boton> : <span className="apagado">Sin datos por revisar</span>}<Boton tipo="icono" aria-label={`Retirar ${f.nombre}`} title="Retirar la fuente" onClick={() => quitar(f)}><Trash2 size={16} aria-hidden /></Boton></div></div>
              <dl className="pares">{e.variables.map((v) => <div key={v.id}><dt>{nombreVariable(v)}</dt><dd>{f.columnas[v.id] ? <code>{f.columnas[v.id]}</code> : <span className="apagado">Sin columna</span>}</dd></div>)}</dl>
              <div className="rejilla rejilla--justa">
                <Campo rotulo="Medición"><select value={f.medicion} onChange={(x) => poneF(f.id, { medicion: x.target.value }, `"${f.nombre}" pasa a ${nombreMedicion(x.target.value).toLowerCase()}`)}>{MEDICIONES.map((y) => <option key={y.id} value={y.id}>{y.nombre}</option>)}</select></Campo>
                <Campo rotulo="Pregunta del indicador"><select value={f.pregunta} onChange={(x) => poneF(f.id, { pregunta: x.target.value }, `Pregunta de "${f.nombre}": ${PREGUNTA.find(([y]) => y === x.target.value)[1].toLowerCase()}`)}>{PREGUNTA.map(([y, t]) => <option key={y} value={y}>{t}</option>)}</select></Campo>
              </div>
              <fieldset className="casillas"><legend>Opciones que esta fuente no ofrecía</legend>{p.opciones.map((o) => <label key={o.valor} className="casilla"><input type="checkbox" checked={f.sinOpciones.includes(o.valor)} onChange={(x) => poneF(f.id, { sinOpciones: x.target.checked ? [...f.sinOpciones, o.valor] : f.sinOpciones.filter((y) => y !== o.valor) }, `Opciones de "${f.nombre}" actualizadas`)} />{o.rotulo}</label>)}</fieldset>
            </article>); })}
        </section>))}
    </div>
  );
}

function Previa({ e, previa, poner, cargar }) {
  const cab = previa.hoja.filas[0].map(limpio), ejemplos = (c) => [...new Set(previa.hoja.filas.slice(1, 60).map((f) => limpio(f[c])).filter(Boolean))].slice(0, 4).join(", ");
  const personales = (v, c) => (c === undefined ? "" : clasesEn(v, previa.hoja.filas.slice(1, 201).map((f) => f[c])).map((x) => CLASES[x].toLowerCase()).join(", "));
  return (
    <div className="previa" role="region" aria-label="Vista previa de la fuente">
      <h3>{previa.archivo}</h3><p>{contar(previa.hoja.filas.length - 1, "registro", "registros")} en la hoja "{previa.hoja.nombre}". Solo se guardan las columnas emparejadas.</p>
      <div className="rejilla rejilla--justa">
        <Campo rotulo="Nombre de la fuente"><input type="text" value={previa.nombre} onChange={(x) => poner({ ...previa, nombre: x.target.value })} /></Campo>
        <Campo rotulo="Medición de la fuente"><select value={previa.medicion} onChange={(x) => poner({ ...previa, medicion: x.target.value })}>{!previa.medicion && <option value="">Elegir</option>}{MEDICIONES.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></Campo>
        <Campo rotulo="Pregunta del indicador"><select value={previa.pregunta} onChange={(x) => poner({ ...previa, pregunta: x.target.value })}>{PREGUNTA.map(([y, t]) => <option key={y} value={y}>{t}</option>)}</select></Campo>
      </div>
      <table className="tabla tabla--apila"><thead><tr><th scope="col">Variable</th><th scope="col">Columna del archivo</th><th scope="col">Valores</th></tr></thead><tbody>
        {e.variables.map((v) => { const c = previa.columnas[v.id], por = previa.por[v.id]; return <tr key={v.id}><td><b>{nombreVariable(v)}</b></td>
          <td data-r="Columna"><select aria-label={`Columna de ${nombreVariable(v)}`} value={c ?? ""} onChange={(x) => poner({ ...previa, columnas: { ...previa.columnas, [v.id]: x.target.value === "" ? undefined : Number(x.target.value) } })}><option value="">Sin columna</option>{cab.map((n, j) => n && <option key={j} value={j}>{n}</option>)}</select>{por && por.columna === c && <small>Propuesta por {por.por === "nombre" ? "el nombre" : "el contenido"}</small>}</td>
          <td data-r="Valores">{c === undefined ? <span className="apagado">Ninguno</span> : ejemplos(c)}{personales(v, c) && <small className="tono--medio">Posible dato personal: {personales(v, c)}</small>}</td></tr>; })}
      </tbody></table>
      <div className="botones"><Boton tipo="principal" motivo={faltaParaCargar(e, previa.columnas, previa.nombre, previa.medicion)} onClick={cargar}>{previa.medicion ? `Cargar en ${nombreMedicion(previa.medicion).toLowerCase()}` : "Cargar"}</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div>
    </div>
  );
}
