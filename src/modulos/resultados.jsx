import { FileText, Search, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { filtrar, ordenar, useEstado } from "../estado/tienda.js";
import { clave } from "../dominio/util.js";
import { resultadosPosibles } from "../dominio/resumen.js";
import { contar, decimal, fecha } from "../textos/formatos.js";
import { Boton, Encabezado, Orden, Panel, Puntaje, Regla, Resultado, Vacio, IconoTono, cx } from "../ui/piezas.jsx";
import { Calculo } from "./calculo.jsx";
import { Mejoras } from "./mejoras.jsx";
import { FiltroPeriodo, Historial, usePeriodo } from "./periodo.jsx";
import { enPeriodo } from "../dominio/periodos.js";
import { MenuDescargas } from "./descargas.jsx";
import { nombresDe } from "../dominio/ficha.js";
import { columnaTipo } from "../datos/consolidado-docx.js";

/** Filas que se muestran de una vez. */
const TANDA = 100;
const POR = {
  nombre: (p) => p.nombre, region: (p) => p.region, tipo: (p) => p.tipo, fecha: (p) => p.fecha,
  puntaje: (p) => p.evaluacion.puntaje ?? p.evaluacion.minimo ?? -1,
};

/** filtros.periodo: el que se muestra, ya resuelto por usePeriodo */
export function filtrarLista(productores, filtros, sinResultado) {
  const t = clave(filtros.texto);
  return productores.filter((p) => enPeriodo(p, filtros.periodo) && (!t || clave(`${p.nombre} ${p.codigo}`).includes(t)) && (!filtros.region || (p.region || "Sin dato") === filtros.region) && (!filtros.tipo || p.tipo === filtros.tipo)
    && (sinResultado || !filtros.resultado || p.resultado === filtros.resultado));
}

export function Resultados({ calculo, elemento, ir }) {
  const { trabajo: { ficha }, orden } = useEstado(), { filtros, visto, nombre: periodo } = usePeriodo(calculo);
  const posibles = resultadosPosibles(ficha);
  const nombreDe = Object.fromEntries(posibles.map((r) => [r.id, r]));
  const base = useMemo(() => filtrarLista(calculo.productores, filtros, true), [calculo, filtros]);
  const lista = useMemo(() => {
    const f = POR[orden.campo];
    return base.filter((p) => !filtros.resultado || p.resultado === filtros.resultado)
      .sort((a, b) => { const [x, y] = [f(a), f(b)]; return orden.sentido * (typeof x === "number" ? x - y : String(x).localeCompare(String(y), "es")) || a.nombre.localeCompare(b.nombre, "es"); });
  }, [base, filtros.resultado, orden]);
  const vista = JSON.stringify([filtros, orden]), [mas, verMas] = useState({ vista, filas: TANDA });
  const pedidas = mas.vista === vista ? mas.filas : TANDA, cuantas = Math.max(pedidas, elemento ? lista.findIndex((p) => p.id === elemento) + 1 : 0);
  const abierto = calculo.productores.find((p) => p.id === elemento);
  const nombres = nombresDe(ficha), regiones = [...new Set(calculo.productores.map((p) => p.region || "Sin dato"))].sort((a, b) => a.localeCompare(b, "es"));
  const hayFiltros = Object.entries(filtros).some(([k, v]) => k !== "periodo" && v);
  const cabeza = (campo, texto, cls) => <Orden campo={campo} orden={orden} alOrdenar={ordenar} className={cls}>{texto}</Orden>;

  return (
    <div className={cx("vista vista--lista", abierto && "con-panel")}>
      <div className="vista__principal">
        <Encabezado titulo="Resultados" recorrido="resultados"><MenuDescargas lista={lista} hayFiltros={hayFiltros} periodo={visto && periodo} ir={ir} /></Encabezado>
        <div className="conteo" data-ayuda="conteo" role="group" aria-label="Filtrar por resultado">
          <button type="button" className="conteo__dato" aria-pressed={!filtros.resultado} onClick={() => filtrar({ resultado: "" })}><b>{base.length}</b><span>{base.length === 1 ? "Evaluación" : "Evaluaciones"}</span></button>
          {posibles.map((r) => (
            <button key={r.id} type="button" className="conteo__dato" aria-pressed={filtros.resultado === r.id} onClick={() => filtrar({ resultado: filtros.resultado === r.id ? "" : r.id })}>
              <b>{base.filter((p) => p.resultado === r.id).length}</b><span><IconoTono tono={r.tono} size={14} />{r.nombre}</span>
            </button>
          ))}
        </div>
        <div className="barra">
          <label className="buscar"><Search size={16} aria-hidden /><input id="buscar-productor" type="search" placeholder="Buscar por nombre o código" aria-label="Buscar por nombre o código" value={filtros.texto} onChange={(e) => filtrar({ texto: e.target.value })} /></label>
          <FiltroPeriodo calculo={calculo} id="filtro-periodo" />
          <select id="filtro-region" aria-label={nombres.region} value={filtros.region} onChange={(e) => filtrar({ region: e.target.value })}><option value="">{nombres.region}</option>{regiones.map((r) => <option key={r}>{r}</option>)}</select>
          <select id="filtro-tipo" aria-label={nombres.tipo} value={filtros.tipo} onChange={(e) => filtrar({ tipo: e.target.value })}><option value="">{columnaTipo({ nombres })}</option>{ficha.catalogos.tipo.map((r) => <option key={r.valor}>{r.rotulo}</option>)}</select>
        </div>
        <div className="tabla-caja" data-ayuda="lista">
          {lista.length ? (
            <table className="tabla tabla--resultados">
              <thead><tr>{cabeza("nombre", "Nombre")}{cabeza("region", nombres.region, "col-2")}{cabeza("tipo", columnaTipo({ nombres }), "col-2")}{cabeza("fecha", "Evaluación", "col-3")}{cabeza("puntaje", "Puntaje", "col-puntaje")}<th>Resultado</th></tr></thead>
              <tbody>{lista.slice(0, cuantas).map((p) => (
                <tr key={p.id} className={cx("fila", p.id === elemento && "es-actual")} onClick={() => ir("resultados", p.id)}>
                  <td><button type="button" className="fila__nombre" aria-current={p.id === elemento || undefined}>{p.nombre || "Sin nombre"}</button><span className="fila__apoyo">{p.codigo || "Sin código"}<span className="solo-telefono">, {p.region}, {p.tipo.toLowerCase()}</span></span></td>
                  <td className="col-2">{p.region}</td><td className="col-2">{p.tipo}</td><td className="col-3">{fecha(p.fecha)}</td>
                  <td className="col-puntaje"><Puntaje evaluacion={p.evaluacion} /><Regla evaluacion={p.evaluacion} niveles={ficha.niveles} /></td>
                  <td className="col-resultado"><Resultado r={nombreDe[p.resultado]} />{p.problemas.length > 0 && <span className="por-revisar"><TriangleAlert size={13} aria-hidden />{contar(p.problemas.length, "dato por revisar", "datos por revisar")}</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          ) : <Vacio titulo={calculo.productores.length ? "Ninguna evaluación cumple los filtros." : "Todavía no hay registros cargados."}>{hayFiltros ? <Boton onClick={() => filtrar({ texto: "", region: "", tipo: "", resultado: "", periodo: "" })}>Quitar filtros</Boton> : <Boton onClick={() => ir("archivo")}>Cargar un archivo de Kobo</Boton>}</Vacio>}
          {lista.length > cuantas && <div className="botones mas"><Boton onClick={() => verMas({ vista, filas: cuantas + TANDA })}>Mostrar {Math.min(TANDA, lista.length - cuantas)} más</Boton></div>}
        </div>
      </div>
      {abierto && (
        <Panel id={abierto.id} titulo={abierto.nombre || "Sin nombre"} detalle={[abierto.codigo || "Sin código", abierto.region, abierto.tipo, fecha(abierto.fecha)].filter(Boolean).join(", ")} alCerrar={() => ir("resultados")}
          pie={<div data-ayuda="reporte"><Boton tipo="principal" icono={FileText} onClick={() => ir("reporte", abierto.id)}>Ver reporte</Boton></div>}>
          <Ficha productor={abierto} calculo={calculo} ficha={ficha} resultado={nombreDe[abierto.resultado]} ir={ir} />
        </Panel>
      )}
    </div>
  );
}

function Ficha({ productor: p, calculo, ficha, resultado, ir }) {
  const e = p.evaluacion;
  return (
    <>
      <div className="puntaje">
        <p className="puntaje__cifra">{e.minimo === null ? "Sin puntaje" : e.puntaje === null ? <>{decimal(e.minimo)} a {decimal(e.maximo)}</> : decimal(e.puntaje)}{e.minimo !== null && <small> de 100</small>}</p>
        <Resultado r={resultado} />
      </div>
      {e.partes.length > 0 && <Regla evaluacion={e} niveles={ficha.niveles} grande />}
      {e.alertas.map((a) => (
        <div key={a.criterio.id} className="aviso aviso--critico"><IconoTono tono="critico" /><div><p><b>{a.criterio.texto}</b> {a.respuesta}</p><p>Es un criterio crítico, por lo que el resultado no depende del puntaje.</p></div></div>
      ))}
      {p.problemas.length > 0 && (
        <div className="aviso aviso--medio"><TriangleAlert size={16} aria-hidden /><div>
          <p>{e.pendientes.length > 0 ? `${contar(e.pendientes.length, "respuesta falta o no es válida", "respuestas faltan o no son válidas")}. El puntaje final depende de ${e.pendientes.length === 1 ? "ella" : "ellas"}.` : contar(p.problemas.length, "dato por revisar", "datos por revisar") + "."}</p>
          <Boton tipo="enlace" onClick={() => ir("revision", p.id)}>Revisar</Boton></div></div>
      )}
      <Historial productor={p} calculo={calculo} ficha={ficha} ir={ir} />
      <Mejoras key={p.id} productor={p} calculo={calculo} ficha={ficha} />
      <div data-ayuda="calculo"><Calculo productor={p} /></div>
    </>
  );
}
