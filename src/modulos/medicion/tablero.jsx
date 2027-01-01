import { Copy, Plus, RefreshCw, Target } from "lucide-react";
import { useMemo, useState } from "react";
import { CONTINUO, cifraEnTexto, hayMeta, nombreIndicador, nombreMedicion, unidadDe, esPct, usos } from "../../dominio/medicion/estandar.js";
import { cifraDe, cuadro } from "../../dominio/medicion/cuadros.js";
import { fechaEnTexto } from "../../dominio/medicion/fechas.js";
import { porResolver } from "../../dominio/medicion/ordenar.js";
import { PASOS, filtrosDe } from "../../dominio/medicion/tablero.js";
import { TOPE, automatico, nombreDeTablero } from "../../dominio/medicion/tableros.js";
import { useSesion } from "../../estado/sesion.js";
import { contar, fecha } from "../../textos/formatos.js";
import { Boton, Encabezado, Vacio, cx } from "../../ui/piezas.jsx";
import { conMenu, copiar } from "../../ui/contextual.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";
import { CrearIndicador } from "./constructor/crear-indicador.jsx";
import { Cuadro, enUnaLinea, resultadoDeMeta, sobreMarca } from "./cuadro.jsx";
import { EN_LINEA, TraerRespuestas } from "./cuenta-kobo.jsx";
import { Presentar } from "./presentar.jsx";
import { RespuestasAbiertas } from "./escritas.jsx";
import { Filtro, PREGUNTAS } from "./preguntas.jsx";
import { CrearTablero, TableroPropio } from "./tablero-propio.jsx";
import { tonos } from "./vista-informe.jsx";

/** Con más tableros que estos, se eligen de una lista. */
const A_LA_VISTA = 4;

/** El tablero que se arma solo con todo lo que tiene el estudio, y los que cada persona arma. elemento: el id de uno propio. */
export function Tablero({ estudio: e, orden, rev, ir, elegirIndicador, elemento }) {
  const [ver, separar] = useSesion("tablero.ver", ""), [filtro, filtrar] = useSesion("tablero.filtro", null), [medicion, medir] = useSesion("tablero.medicion", ""), [forma, mostrar] = useSesion("tablero.forma", "graficos"), [crea, crear] = useState(false), [con, definir] = useState(null);
  const filtros = useMemo(() => filtrosDe(e), [e]), vigente = filtro && filtros.find((c) => c.id === filtro.id)?.categorias.includes(filtro.nombre) ? filtro : null, paso = PASOS.some((p) => p.id === ver) ? ver : "", cruce = filtros.some((c) => c.id === ver) ? ver : "";
  const op = { paso, ver: cruce, filtro: vigente, medicion }, { principal, respuestas, preguntas, t } = useMemo(() => automatico(e, orden, op), [e, orden, paso, cruce, vigente?.id, vigente?.nombre, medicion]), vista = { medicion: t.medicion, filtro: vigente }, usadas = useMemo(() => usos(e, false), [e]);
  const abrir = (i) => { elegirIndicador(i.id); ir("indicador", t.medicion); }, dudas = rev ? porResolver(rev) : 0, propios = e.tableros ?? [], T = propios.find((x) => x.id === elemento), sinCifras = !t.tarjetas.length, aspecto = e.informe?.aspecto;
  if (!orden.registros.length) return <div className="vista"><Encabezado titulo="Tablero" /><Vacio titulo="Todavía no hay registros. Los resultados aparecen al cargar la primera fuente."><Boton tipo="principal" onClick={() => ir("fuentes")}>Cargar una fuente</Boton></Vacio></div>;
  const opciones = [{ id: "", nombre: "Automático" }, ...propios.map((x) => ({ id: x.id, nombre: nombreDeTablero(x) }))], ventanas = <>{crea && <CrearTablero e={e} orden={orden} op={op} cerrar={() => crear(false)} alCrear={(id) => ir("tablero", id)} />}{con && <CrearIndicador e={e} orden={orden} pregunta={con} cerrar={() => definir(null)} alCrear={(id) => setTimeout(() => document.getElementById(`cifra-${id}`)?.scrollIntoView({ block: "center" }))} />}</>;
  const cuales = propios.length > 0 && <div className="tablero__cuales">{opciones.length > A_LA_VISTA + 1 ? <label className="filtro"><span>Tablero</span><select value={T?.id ?? ""} onChange={(x) => ir("tablero", x.target.value)}>{opciones.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></label> : <Segmentado rotulo="Tablero que se ve" opciones={opciones} valor={T?.id ?? ""} alElegir={(id) => ir("tablero", id)} />}</div>;
  const laMedicion = t.mediciones.length > 1 && <label className="filtro"><span>Medición</span><select value={t.medicion} onChange={(x) => medir(x.target.value)}>{t.mediciones.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>, elFiltro = filtros.length > 0 && <Filtro filtros={filtros} valor={vigente} alElegir={filtrar} />;
  const corte = <p className="tablero__corte" data-ayuda="corte">{contar(t.registros, e.uno || "registro", e.varios || "registros")}{t.fechas && `, del ${fechaEnTexto(t.fechas.desde)} al ${fechaEnTexto(t.fechas.hasta)}`}. Última actualización: {fecha(t.corte)}.{dudas > 0 && <> <Boton tipo="enlace" onClick={() => ir("decisiones")}>{contar(dudas, "dato por revisar", "datos por revisar")}</Boton></>}</p>;
  if (T) return <><TableroPropio key={T.id} e={e} orden={orden} T={T} op={vista} ir={ir} cuales={cuales} barra={<>{(laMedicion || elFiltro) && <div className="tablero__barra">{laMedicion}{elFiltro}</div>}{corte}</>} />{ventanas}</>;
  const conTabla = (b) => cuadro(e, orden, forma === "tabla" ? { ...b, forma: "tabla" } : b, vista), libre = (b) => !usadas.get(b.de)?.some((y) => y.tipo === "indicador");
  return (
    <div className="vista">
      <Encabezado titulo="Tablero" recorrido="tablero"><Presentar estudio={e} orden={orden} /><Boton icono={Plus} data-ayuda="propio" onClick={() => crear(true)}>Crear tablero</Boton>{EN_LINEA && e.publicacion?.kobo?.enlace ? <TraerRespuestas e={e} /> : <Boton icono={RefreshCw} onClick={() => ir("fuentes")}>Actualizar datos</Boton>}</Encabezado>
      {cuales}
      <div className="tablero__barra" data-ayuda="filtros">
        {laMedicion}
        {(!sinCifras || t.fechas || filtros.length > 0) && <label className="filtro"><span>Ver por</span><select value={paso || cruce} onChange={(x) => separar(x.target.value)}><option value="">{t.fechas || !sinCifras ? "Automático" : "Solo el total"}</option>{t.fechas && <optgroup label="Tiempo">{PASOS.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</optgroup>}{filtros.length > 0 && <optgroup label="Grupo">{filtros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</optgroup>}</select></label>}
        {elFiltro}
        <Segmentado rotulo="Forma de ver las cifras" opciones={[{ id: "graficos", nombre: "Gráficos" }, { id: "tabla", nombre: "Tabla" }]} valor={forma} alElegir={mostrar} />
      </div>
      {corte}
      {!t.registros ? <Vacio titulo={`Ningún registro tiene "${vigente?.nombre}".`}><Boton onClick={() => filtrar(null)}>Quitar el filtro</Boton></Vacio>
        : <div className="secciones" style={tonos(aspecto)}>
          {forma === "tabla" && !sinCifras ? <div data-ayuda="tarjetas"><Tabla e={e} t={t} abrir={abrir} /></div> : <Principal e={e} xs={principal.map((b) => ({ b, x: cuadro(e, orden, b, vista) }))} tabla={conTabla} aspecto={aspecto} ver={abrir} />}
          {respuestas.length > 0 && <section className="seccion-t" aria-label="Respuestas por pregunta"><h2>Respuestas por pregunta</h2><ul className="celdas-t" data-columnas={cruce ? 2 : 3}>{respuestas.map((b) => { const x = conTabla(b); return <li key={b.de} className="celda-t" onContextMenu={menuDe(x)}><Cuadro e={e} x={x} b={b} aspecto={aspecto}>{libre(b) && <Boton tipo="icono" className="celda-t__accion boton--compacto" icono={Target} aria-label={`Calcular un indicador con "${x.titulo}"`} title="Calcular un indicador" onClick={() => definir(b.de)} />}</Cuadro></li>; })}</ul>
            {preguntas > TOPE && <p><Boton tipo="enlace" onClick={() => ir("indicador", PREGUNTAS)}>Ver las {preguntas} preguntas</Boton></p>}</section>}</div>}
      {t.registros > 0 && sinCifras && <RespuestasAbiertas e={e} orden={orden} m={t.medicion} filtro={vigente} ir={ir} />}
      {t.falta.length > 0 && <p className="apagado">{contar(t.falta.length, "indicador", "indicadores")} por completar. <Boton tipo="enlace" onClick={() => ir("estandar")}>Ver Indicadores</Boton></p>}
      {ventanas}
    </div>
  );
}

/** Lo principal: una cifra grande con su gráfico y, al lado, las demás. Pulsar una la pone en grande. */
function Principal({ e, xs, aspecto, tabla, ver }) {
  const [clave, elegir] = useSesion("tablero.principal", ""), de = (b) => `${b.clase} ${b.de} ${b.cuenta}`, k = Math.max(0, xs.findIndex(({ b }) => de(b) === clave)), { b, x } = xs[k], t = tabla(b);
  return <section className={cx("principal", xs.length < 2 && "principal--sola")} data-ayuda="tarjetas" aria-label="Resultados principales">
    <div className={cx("principal__cifra celda-t", sobreMarca(t) && "en-marca")} aria-live="polite" onContextMenu={menuDe(x)}><Cuadro e={e} x={t} b={b} aspecto={aspecto} grande />{b.clase === "indicador" && <Boton tipo="enlace" onClick={() => ver(x.indicador)}>Ver de dónde sale</Boton>}</div>
    {xs.length > 1 && <ul className="principal__otras">{xs.map(({ b: y, x: z }, n) => { const c = z.falta ? null : cifraDe(z), r = !z.falta && z.meta !== null && resultadoDeMeta(e, z.indicador, z.total); return <li key={de(y)}><button type="button" id={y.clase === "indicador" ? `cifra-${y.de}` : undefined} aria-pressed={n === k} onClick={() => elegir(de(y))}><span>{z.titulo}{r && <small>{r.nombre}</small>}</span><b>{c ? c.cifra : "Sin dato"}{c?.unidad && <small>{c.unidad}</small>}</b></button></li>; })}</ul>}
  </section>;
}
const menuDe = (x) => conMenu(() => [!x.falta && { texto: "Copiar las cifras", icono: Copy, hacer: () => copiar(enUnaLinea(x)) }]);

/** Las mismas cifras en una tabla: una fila por indicador y una columna por periodo, grupo o medición. */
function Tabla({ e, t, abrir }) {
  const forma = t.tarjetas.find((x) => x.serie.length)?.forma, columnas = [...new Map(t.tarjetas.filter((x) => x.forma === forma).flatMap((x) => x.serie.map((y) => [y.nombre, y]))).keys()];
  return <section className="bloque" aria-label="Cifras del tablero"><div className="tabla-caja tabla-caja--libre" tabIndex={0} role="region" aria-label="Tabla de cifras"><table className="tabla tabla--tablero"><thead><tr><th scope="col">Indicador</th>{columnas.map((n) => <th key={n} scope="col" className="num">{n}</th>)}<th scope="col" className="num">{t.medicion === CONTINUO ? "Total" : nombreMedicion(t.medicion)}</th><th scope="col" className="num">Meta</th></tr></thead>
    <tbody>{t.tarjetas.map((x) => { const i = x.indicador, w = { ...e, indicador: i }; return <tr key={i.id}><th scope="row"><button type="button" className="fila__nombre" onClick={() => abrir(i)}>{nombreIndicador(i)}</button>{!esPct(i) && <small>{unidadDe(w, i)}</small>}</th>{columnas.map((n) => { const y = x.serie.find((z) => z.nombre === n); return <td key={n} className="num">{!y || y.propia.cifra === null ? <span className="apagado">Sin dato</span> : cifraEnTexto(i, y.propia.cifra)}</td>; })}<td className="num"><b>{cifraEnTexto(i, x.total.cifra)}</b></td><td className="num">{hayMeta(i) ? cifraEnTexto(i, i.meta) : <span className="apagado">Sin meta</span>}</td></tr>; })}</tbody></table></div></section>;
}
