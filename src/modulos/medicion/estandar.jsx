import { Download, FileUp, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { olvidarSesion, useSesion } from "../../estado/sesion.js";
import { fichaDesdeHojas, hojasDeFicha } from "../../datos/ficha-xlsx.js";
import { leerArchivo } from "../../datos/kobo.js";
import { leerPadron } from "../../datos/fuentes.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { ORIGENES, cambiarOpcion, cambiosDesdeFijada, cuenta, enLista, enUso, errorDeNombre, fijar, identificacion, nombreVariable, principal, reglaDe, usoDe, xlsform } from "../../dominio/medicion/estandar.js";
import { leerCodigo } from "../../dominio/medicion/ordenar.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, CampoNumero, Encabezado } from "../../ui/piezas.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";
import { bajar } from "../descargas.jsx";

const PESTANAS = [{ id: "ficha", nombre: "Indicador" }, { id: "formulario", nombre: "Formulario" }, { id: "padron", nombre: "Padrón" }];
const ponerVariable = (id, cambio) => cambiarEstudio((e) => ({ variables: e.variables.map((v) => (v.id === id ? { ...v, ...cambio } : v)) }));

export function Estandar({ estudio: e, errores, elemento, ir }) {
  const pestana = PESTANAS.some((p) => p.id === elemento) ? elemento : "ficha";
  const Vista = { ficha: PestanaIndicador, formulario: PestanaFormulario, padron: PestanaPadron }[pestana];
  return (
    <div className="vista">
      <Encabezado titulo="Estándar" detalle={e.nombre} recorrido={pestana === "ficha" ? "estandar" : undefined}><Segmentado rotulo="Parte del estándar" opciones={PESTANAS} valor={pestana} alElegir={(p) => ir("estandar", p === "ficha" ? "" : p)} /></Encabezado>
      <Vista e={e} errores={errores} />
    </div>
  );
}

function PestanaIndicador({ e, errores }) {
  const entrada = useRef(null), [error, ponerError] = useState("");
  const i = e.indicador, p = principal(e), id = identificacion(e), usado = enUso(e);
  const indicador = (c) => cambiarEstudio((x) => ({ indicador: { ...x.indicador, ...c } }));
  const abrir = async (f) => {
    ponerError("");
    try { const x = fichaDesdeHojas(leerArchivo(f.name, new Uint8Array(await f.arrayBuffer()))); olvidarSesion(); cambiarEstudio((a) => ({ ...x, nombre: x.nombre || a.nombre, ejemplo: false, fijada: null }), "Ficha cargada"); }
    catch (x) { ponerError(`${f.name}: ${x.message}.`); }
  };
  const anadir = (clase) => {
    const nuevo = idDesde("cruce", e.variables.map((v) => v.id));
    const base = { id: nuevo, uso: "cruce", clase, nombre: "", pregunta: "", ayuda: "" };
    cambiarEstudio({ variables: [...e.variables, clase === "opciones" ? { ...base, opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] } : { ...base, minimo: 0, maximo: 100, tramos: [0] }] }, "Cruce añadido");
  };
  return (
    <div className="dos-columnas">
      <div className="columna">
        <section className="bloque" data-ayuda="ficha">
          <div className="bloque__titulo"><h2>Ficha del indicador</h2></div>
          <Campo rotulo="Estudio"><input type="text" value={e.nombre} onChange={(x) => cambiarEstudio({ nombre: x.target.value })} /></Campo>
          <Campo rotulo="Nombre del indicador"><input type="text" value={i.nombre} onChange={(x) => indicador({ nombre: x.target.value })} /></Campo>
          <div className="rejilla rejilla--justa rejilla--pares">
            <Campo rotulo="Registro, en singular"><input type="text" value={i.uno} onChange={(x) => indicador({ uno: x.target.value })} /></Campo>
            <Campo rotulo="Registro, en plural"><input type="text" value={i.varios} onChange={(x) => indicador({ varios: x.target.value })} /></Campo>
            <Campo rotulo="Origen de la definición"><select value={i.origen} onChange={(x) => indicador({ origen: x.target.value })}>{ORIGENES.map((o) => <option key={o}>{o}</option>)}</select></Campo>
            <Campo rotulo="Meta"><CampoNumero valor={i.meta} alCambiar={(n) => indicador({ meta: n !== null && n <= 100 ? n : null })} unidad="%" /></Campo>
          </div>
        </section>
        <Variable v={p} e={e} usado={usado} titulo="Respuesta del indicador" />
        <Variable v={id} e={e} usado={usado} titulo="Identificación" />
        {e.variables.filter((v) => v.uso === "cruce").map((v, k) => <Variable key={k} v={v} e={e} usado={usado} titulo={`Cruce: ${nombreVariable(v)}`} />)}
        <div className="botones"><Boton icono={Plus} onClick={() => anadir("opciones")}>Añadir cruce con opciones</Boton><Boton icono={Plus} onClick={() => anadir("entero")}>Añadir cruce numérico</Boton></div>
      </div>
      <aside className="columna columna--fija">
        <section className="bloque" data-ayuda="cuenta">
          <div className="bloque__titulo"><h2>Cuenta</h2></div>
          <p className="frase">{cuenta(e) ? `${cuenta(e)}.` : "Sin definir."}</p>
          {errores.length > 0 ? <ul className="errores">{errores.map((x) => <li key={x.texto}>{x.texto}.</li>)}</ul> : <Constancia e={e} />}
        </section>
        <section className="bloque">
          <div className="bloque__titulo"><h2>Ficha en Excel</h2><p>Plantilla para cargar un indicador que ya definió el financiador.</p></div>
          <div className="botones">
            <input ref={entrada} type="file" accept=".xlsx" hidden aria-label="Ficha en Excel" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0]); x.target.value = ""; }} />
            <Boton icono={Download} onClick={() => bajar("ficha-del-indicador.xlsx", escribirXlsx(hojasDeFicha(e)))}>Descargar ficha</Boton>
            <Boton icono={FileUp} motivo={e.fuentes.length ? "Hay fuentes cargadas con el estándar actual" : ""} onClick={() => entrada.current.click()}>Cargar ficha</Boton>
          </div>
          {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
        </section>
      </aside>
    </div>
  );
}

function Constancia({ e }) {
  const f = e.fijada, cambios = cambiosDesdeFijada(e), sinNombre = !e.revisor.trim();
  const accion = <>
    <Campo rotulo="Persona responsable"><input type="text" value={e.revisor} onChange={(x) => cambiarEstudio({ revisor: x.target.value })} /></Campo>
    <Boton tipo={f ? "borde" : "principal"} motivo={sinNombre ? "Falta la persona responsable" : ""} onClick={() => cambiarEstudio((x) => fijar(x, x.revisor.trim(), hoyIso()), "Definición fijada")}>{f ? "Fijar la definición actual" : "Fijar definición"}</Boton>
  </>;
  if (!f) return <><p>La definición no está fijada.{e.fuentes.length > 0 && " Ya hay datos cargados y la constancia lo dirá."}</p>{accion}</>;
  return <>
    <dl className="datos"><div><dt>Definición fijada</dt><dd>{fecha(f.fecha)}</dd></div><div><dt>Responsable</dt><dd>{f.autor}</dd></div><div><dt>Momento</dt><dd>{f.conDatos ? "Con datos cargados" : "Antes de cargar datos"}</dd></div></dl>
    {cambios.length > 0 && <><div className="aviso aviso--medio"><div><p>Después cambió: {enLista(cambios)}. La cuenta fijada era con respuesta {enLista(f.rotulos.map((r) => `"${r}"`), "o")}.</p></div></div>{accion}</>}
  </>;
}

function Variable({ v, e, usado, titulo }) {
  const esIndicador = v.uso === "indicador", cuentan = e.indicador.cuentan, puesto = "No cambia: hay datos o una definición fijada";
  const renombrar = (nuevo) => cambiarEstudio((x) => ({ variables: x.variables.map((y) => (y.id === v.id ? { ...y, id: nuevo } : y)), indicador: x.indicador.variable === v.id ? { ...x.indicador, variable: nuevo } : x.indicador }));
  const opcion = (valor, rotulo) => cambiarEstudio((x) => { const r = cambiarOpcion(x.variables.find((y) => y.id === v.id), valor, rotulo, !usado); return { variables: x.variables.map((y) => (y.id === v.id ? r.variable : y)), ...(esIndicador && { indicador: { ...x.indicador, cuentan: x.indicador.cuentan.map((c) => (c === valor ? r.valor : c)) } }) }; });
  const marcar = (valor, si) => cambiarEstudio((x) => ({ indicador: { ...x.indicador, cuentan: x.variables.find((y) => y.id === v.id).opciones.map((o) => o.valor).filter((o) => (o === valor ? si : x.indicador.cuentan.includes(o))) } }), si ? "La opción suma al indicador" : "La opción ya no suma al indicador");
  const quitar = (valor) => cambiarEstudio((x) => ({ variables: x.variables.map((y) => (y.id === v.id ? { ...y, opciones: y.opciones.filter((o) => o.valor !== valor) } : y)), ...(esIndicador && { indicador: { ...x.indicador, cuentan: x.indicador.cuentan.filter((c) => c !== valor) } }) }), "Opción retirada");
  return (
    <section className="bloque" aria-label={titulo} data-ayuda={v.uso}>
      <div className="bloque__titulo bloque__titulo--accion"><h2>{titulo}</h2>{v.uso === "cruce" && <Boton tipo="icono" aria-label={`Retirar el cruce ${nombreVariable(v)}`} title="Retirar el cruce" onClick={() => cambiarEstudio((x) => ({ variables: x.variables.filter((y) => y.id !== v.id) }), "Cruce retirado")}><Trash2 size={16} aria-hidden /></Boton>}</div>
      <Campo rotulo="Pregunta"><input type="text" value={v.pregunta} onChange={(x) => ponerVariable(v.id, { pregunta: x.target.value })} /></Campo>
      <Campo rotulo="Texto de ayuda"><input type="text" value={v.ayuda} onChange={(x) => ponerVariable(v.id, { ayuda: x.target.value })} /></Campo>
      <div className="rejilla rejilla--justa">
        <Campo rotulo="Nombre corto"><input type="text" value={v.nombre} onChange={(x) => ponerVariable(v.id, { nombre: x.target.value })} /></Campo>
        <NombreVariable key={v.id} v={v} e={e} usado={usado} nota={usado ? puesto : ""} renombrar={renombrar} />
        {v.clase === "codigo" && <><Campo rotulo="Prefijo"><input type="text" value={v.prefijo} onChange={(x) => ponerVariable(v.id, { prefijo: x.target.value.toUpperCase().replace(/[^A-Z]/g, "") })} /></Campo><Campo rotulo="Cifras" nota="0 si no hay formato fijo"><CampoNumero valor={v.cifras} alCambiar={(n) => ponerVariable(v.id, { cifras: n })} /></Campo></>}
        {v.clase === "entero" && <><Campo rotulo="Mínimo"><CampoNumero valor={v.minimo} alCambiar={(n) => ponerVariable(v.id, { minimo: n, tramos: [n, ...v.tramos.slice(1)] })} /></Campo><Campo rotulo="Máximo"><CampoNumero valor={v.maximo} alCambiar={(n) => ponerVariable(v.id, { maximo: n })} /></Campo></>}
      </div>
      {v.clase === "entero" && <Tramos v={v} />}
      {v.clase === "opciones" && <fieldset className="opciones-editor"><legend>{esIndicador ? "Opciones, con las que suman al indicador" : "Opciones"}</legend>
        {v.opciones.map((o, k) => <div key={k} className="opciones-editor__fila">
          {esIndicador && <label className="casilla casilla--sola"><input type="checkbox" checked={cuentan.includes(o.valor)} onChange={(x) => marcar(o.valor, x.target.checked)} /><span className="oculto">{o.rotulo} suma al indicador</span></label>}
          <input type="text" aria-label={`Opción ${k + 1} de ${nombreVariable(v)}`} value={o.rotulo} onChange={(x) => opcion(o.valor, x.target.value)} />
          <Boton tipo="icono" aria-label={`Quitar la opción ${o.rotulo || k + 1}`} title="Quitar la opción" onClick={() => quitar(o.valor)}><Trash2 size={16} aria-hidden /></Boton>
        </div>)}
        <Boton tipo="enlace" onClick={() => ponerVariable(v.id, { opciones: [...v.opciones, { valor: idDesde("opcion", v.opciones.map((o) => o.valor)), rotulo: "" }] })}>Añadir opción</Boton></fieldset>}
    </section>
  );
}

/** El nombre se guarda al salir del campo y solo si sirve: a medio escribir puede coincidir con el de otra variable. */
function NombreVariable({ v, e, usado, nota, renombrar }) {
  const [id, poner] = useState(v.id), error = id === v.id ? "" : errorDeNombre(e, v, id);
  return <Campo rotulo="Variable en la base" nota={nota} error={error}>{(a) => <input type="text" {...a} className="codigo" value={id} readOnly={usado} onChange={(x) => poner(x.target.value.toLowerCase().replace(/\s/g, "_"))} onBlur={() => { if (id !== v.id && !error) renombrar(id); }} onKeyDown={(x) => { if (x.key === "Enter") x.currentTarget.blur(); }} />}</Campo>;
}

function Tramos({ v }) {
  const [texto, poner] = useState(v.tramos.slice(1).join(", "));
  return <Campo rotulo="Inicio de cada tramo siguiente" nota={`El primero empieza en ${v.minimo ?? "el mínimo"}. Por ejemplo: 4, 6`}><input type="text" inputMode="numeric" value={texto} onChange={(x) => { poner(x.target.value); ponerVariable(v.id, { tramos: [v.minimo, ...x.target.value.split(/[,;\s]+/).filter(Boolean).map((t) => (/^\d+$/.test(t) ? Number(t) : null))] }); }} /></Campo>;
}

function PestanaFormulario({ e, errores }) {
  const hojas = errores.length ? null : xlsform(e, hoyIso().replaceAll("-", "")), [vista, ver] = useSesion("formulario.vista", "preguntas", true);
  return (
    <section className="bloque">
      <div className="bloque__titulo bloque__titulo--accion"><h2>Formulario de Kobo</h2><Segmentado rotulo="Vista del formulario" opciones={[{ id: "preguntas", nombre: "Preguntas" }, { id: "archivo", nombre: "XLSForm" }]} valor={vista} alElegir={ver} /></div>
      {vista === "preguntas" || !hojas ? <div className="tabla-caja tabla-caja--libre"><table className="tabla tabla--apila"><thead><tr><th scope="col">Pregunta</th><th scope="col">Regla</th><th scope="col">Uso</th></tr></thead><tbody>
        {e.variables.map((v) => <tr key={v.id}><td><b>{v.pregunta || "Sin pregunta"}</b>{v.ayuda && <small>{v.ayuda}</small>}{v.opciones && <small>{v.opciones.map((o) => o.rotulo).join(", ")}</small>}<small><code>{v.id}</code></small></td><td data-r="Regla">{reglaDe(v)}</td><td data-r="Uso">{usoDe(v)}</td></tr>)}
      </tbody></table></div>
        : hojas.slice(0, 2).map((h) => <div key={h.nombre} className="tabla-caja tabla-caja--libre" tabIndex={0} role="region" aria-label={`Hoja ${h.nombre}`}><h3><code>{h.nombre}</code></h3><table className="tabla tabla--codigo"><thead><tr>{h.filas[0].map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{h.filas.slice(1).map((f, k) => <tr key={k}>{f.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>)}
      <div className="botones"><Boton tipo="principal" icono={Download} motivo={errores[0]?.texto} onClick={() => bajar(`formulario-${idDesde(e.indicador.nombre)}.xlsx`, escribirXlsx(hojas))}>Descargar XLSForm</Boton></div>
    </section>
  );
}

function PestanaPadron({ e, errores }) {
  const [texto, poner] = useSesion("padron.texto", ""), id = identificacion(e), listo = !errores.length;
  const leido = texto.trim() && listo ? leerPadron(texto, (c) => leerCodigo(id, c)) : null;
  const grupos = [...new Set(e.padron.map((x) => x.grupo).filter(Boolean))];
  return (
    <section className="bloque">
      <div className="bloque__titulo"><h2>Padrón</h2><p>Lista de {e.indicador.varios || "registros"} previstos. Con ella se sabe quién falta y a qué grupo pertenece cada caso.</p></div>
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
