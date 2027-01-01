import { ChartNoAxesColumn, Copy, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { sinRepetir, CONTINUO, cifraEnTexto, cuenta, escalaDe, fechaDelRegistro, hayMeta, metaEnTexto, nombreIndicador, nombreMedicion, seAcumula, unidadDe, esPct } from "../../dominio/medicion/estandar.js";
import { fechaEnTexto } from "../../dominio/medicion/fechas.js";
import { casosEnTexto, loQueFalta, rangoEnTexto } from "../../dominio/medicion/indicador.js";
import { porResolver } from "../../dominio/medicion/ordenar.js";
import { PASOS, estadoDeMeta, filtrosDe, parteDeMeta, tablero } from "../../dominio/medicion/tablero.js";
import { porPregunta, preguntasSolas } from "../../dominio/medicion/por-pregunta.js";
import { useSesion } from "../../estado/sesion.js";
import { contar, decimal, fecha } from "../../textos/formatos.js";
import { Boton, Encabezado, Resultado, Vacio, cx } from "../../ui/piezas.jsx";
import { Rango, conUnidad } from "../../ui/rango.jsx";
import { conMenu, copiar } from "../../ui/contextual.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";
import { Llegada } from "./evolucion.jsx";
import { EN_LINEA, TraerRespuestas } from "./cuenta-kobo.jsx";
import { Presentar } from "./presentar.jsx";
import { RespuestasAbiertas } from "./escritas.jsx";
import { Filtro, ListaDeRespuestas, PREGUNTAS } from "./preguntas.jsx";

const META = { alcanzada: { tono: "bien", nombre: "Alcanzada" }, falta: { tono: "bajo", nombre: "No alcanzada" }, depende: { tono: "medio", nombre: "Por confirmar" } };
/** Mientras siguen llegando registros, una meta que falta todavía se puede alcanzar. */
export const POR_ALCANZAR = { tono: "incompleto", nombre: "Por alcanzar" };
/** Un cuestionario largo no cabe en el tablero: las demás se ven en Resultados. */
const TOPE = 12;
const DEL_PASO = { semana: "En la semana", mes: "En el mes", trimestre: "En el trimestre", anio: "En el año" };

/** Todos los indicadores hasta la última actualización: su cifra, su meta si tiene y cómo cambió. */
export function Tablero({ estudio: e, orden, rev, ir, elegirIndicador }) {
  const [ver, separar] = useSesion("tablero.ver", ""), [filtro, filtrar] = useSesion("tablero.filtro", null), [medicion, medir] = useSesion("tablero.medicion", ""), [forma, mostrar] = useSesion("tablero.forma", "graficos");
  const filtros = useMemo(() => filtrosDe(e), [e]), vigente = filtro && filtros.find((c) => c.id === filtro.id)?.categorias.includes(filtro.nombre) ? filtro : null, paso = PASOS.some((p) => p.id === ver) ? ver : "", cruce = filtros.some((c) => c.id === ver) ? ver : "";
  const t = useMemo(() => tablero(e, orden, { paso, ver: cruce, filtro: vigente, medicion }), [e, orden, paso, cruce, vigente?.id, vigente?.nombre, medicion]);
  const solas = useMemo(() => new Set(preguntasSolas(e).map((v) => v.id)), [e]), p = useMemo(() => (solas.size ? porPregunta(e, orden, t.medicion, { filtro: vigente, por: cruce, paso }) : null), [e, orden, solas, t.medicion, vigente?.id, vigente?.nombre, cruce, paso]), suyas = p?.preguntas.filter((q) => solas.has(q.v.id) && q.v !== fechaDelRegistro(e)) ?? [], sinCifras = !t.tarjetas.length, conLlegada = sinCifras && Boolean(p?.llegada) && suyas.length > 0;
  const abrir = (i) => { elegirIndicador(i.id); ir("indicador", t.medicion); }, dudas = rev ? porResolver(rev) : 0;
  if (!orden.registros.length) return <div className="vista"><Encabezado titulo="Tablero" /><Vacio titulo="Todavía no hay registros. Los resultados aparecen al cargar la primera fuente."><Boton tipo="principal" onClick={() => ir("fuentes")}>Cargar una fuente</Boton></Vacio></div>;
  return (
    <div className="vista">
      <Encabezado titulo="Tablero" recorrido="tablero"><Presentar estudio={e} orden={orden} />{EN_LINEA && e.publicacion?.kobo?.enlace ? <TraerRespuestas e={e} /> : <Boton icono={RefreshCw} onClick={() => ir("fuentes")}>Actualizar datos</Boton>}</Encabezado>
      <div className="tablero__barra" data-ayuda="filtros">
        {t.mediciones.length > 1 && <label className="filtro"><span>Medición</span><select value={t.medicion} onChange={(x) => medir(x.target.value)}>{t.mediciones.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>}
        {(!sinCifras || t.fechas || filtros.length > 0) && <label className="filtro"><span>Ver por</span><select value={paso || cruce} onChange={(x) => separar(x.target.value)}><option value="">{t.fechas || !sinCifras ? "Automático" : "Solo el total"}</option>{t.fechas && <optgroup label="Tiempo">{PASOS.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</optgroup>}{filtros.length > 0 && <optgroup label="Grupo">{filtros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</optgroup>}</select></label>}
        {filtros.length > 0 && <Filtro filtros={filtros} valor={vigente} alElegir={filtrar} />}
        {!sinCifras && <Segmentado rotulo="Forma de ver las cifras" opciones={[{ id: "graficos", nombre: "Gráficos" }, { id: "tabla", nombre: "Tabla" }]} valor={forma} alElegir={mostrar} />}
      </div>
      <p className="tablero__corte" data-ayuda="corte">{conLlegada ? t.fechas && `Del ${fechaEnTexto(t.fechas.desde)} al ${fechaEnTexto(t.fechas.hasta)}` : contar(t.registros, e.uno || "registro", e.varios || "registros")}{!conLlegada && t.fechas && `, del ${fechaEnTexto(t.fechas.desde)} al ${fechaEnTexto(t.fechas.hasta)}`}. Última actualización: {fecha(t.corte)}.{dudas > 0 && <> <Boton tipo="enlace" onClick={() => ir("decisiones")}>{contar(dudas, "dato por revisar", "datos por revisar")}</Boton></>}</p>
      {!t.registros ? <Vacio titulo={`Ningún registro tiene "${vigente?.nombre}".`}><Boton onClick={() => filtrar(null)}>Quitar el filtro</Boton></Vacio>
        : sinCifras ? null : forma === "tabla" ? <Tabla e={e} t={t} abrir={abrir} />
        : <ul className="tablero" data-ayuda="tarjetas">{t.tarjetas.map((x) => <Tarjeta key={x.indicador.id} e={e} x={x} filtrada={Boolean(vigente)} abrir={abrir} />)}</ul>}
      {t.registros > 0 && suyas.length > 0 && <section className="tablero__preguntas" aria-label="Respuestas por pregunta" data-ayuda={sinCifras ? "tarjetas" : undefined}>{conLlegada && <Llegada e={e} x={p.llegada} total={t.registros} />}{!sinCifras && <h2>Preguntas sin indicador</h2>}<ListaDeRespuestas e={e} orden={orden} r={p} preguntas={suyas.slice(0, TOPE)} />
        {suyas.length > TOPE && <p><Boton tipo="enlace" onClick={() => ir("indicador", PREGUNTAS)}>Ver las {suyas.length} preguntas</Boton></p>}</section>}
      {t.registros > 0 && sinCifras && <RespuestasAbiertas e={e} orden={orden} m={t.medicion} filtro={vigente} ir={ir} />}
      {t.falta.length > 0 && <p className="apagado">{contar(t.falta.length, "indicador", "indicadores")} por completar. <Boton tipo="enlace" onClick={() => ir("estandar")}>Ver Indicadores</Boton></p>}
    </div>
  );
}

function Tarjeta({ e, x, filtrada, abrir }) {
  const { indicador: i, total: c } = x, w = { ...e, indicador: i }, meta = hayMeta(i) && !filtrada, parte = meta && parteDeMeta(i, c.cifra), rango = rangoEnTexto(i, c), cual = meta && estadoDeMeta(i, c), estado = cual === "falta" && e.continuo ? POR_ALCANZAR : META[cual], unidad = i.tipo === "razon" || esPct(i) || c.cifra === null ? "" : conUnidad(w, i, c.cifra).slice(cifraEnTexto(i, c.cifra).length);
  const base = seAcumula(i) && !i.cond.length && i.tipo === "conteo" ? "" : casosEnTexto(e, i, c);
  return (
    <li className="tarjeta" id={`cifra-${i.id}`} onContextMenu={conMenu(() => [{ texto: "Ver de dónde sale", icono: ChartNoAxesColumn, hacer: () => abrir(i) }, c.cifra !== null && { texto: "Copiar la cifra", icono: Copy, hacer: () => copiar(`${nombreIndicador(i)}: ${conUnidad(w, i, c.cifra)}${base ? ` (${base})` : ""}`) }])}>
      <h2><button type="button" onClick={() => abrir(i)} title={cuenta(w, i)}>{nombreIndicador(i)}</button></h2>
      <p className="tarjeta__cifra"><b>{c.cifra === null ? "Sin dato" : cifraEnTexto(i, c.cifra)}{unidad && <small>{unidad}</small>}</b>{estado && <Resultado r={estado} />}</p>
      <p className="tarjeta__base">{[base && `${base} ${base.includes(" de ") ? e.varios : "con dato"}`, !rango && c.pendientes > 0 && loQueFalta(c)].filter(Boolean).join(", ")}{rango && <>{base && ". "}{rango}.</>}</p>
      <div className="tarjeta__meta">{meta ? <><Rango e={w} c={c} i={i} escala={seAcumula(i) ? { minimo: 0, maximo: Math.max(i.meta, c.maximo ?? 0, c.cifra ?? 0) } : escalaDe(w, i, [c.maximo, c.cifra, i.meta])} /><p>{typeof parte === "number" ? `${decimal(parte)} % de la meta: ${metaEnTexto(w, i)}` : `Meta: ${metaEnTexto(w, i)}`}</p></> : <p>{filtrada && hayMeta(i) ? "La meta es del total, no de una parte" : "Sin meta"}</p>}</div>
      {x.forma === "periodos" ? <Columnas x={x} w={w} meta={meta ? i.meta : null} /> : x.serie.length > 0 && <Barras x={x} w={w} />}
    </li>
  );
}

/** Cuánto se ve en cada columna: con muchas, solo algunas llevan su nombre y su cifra. */
const cada = (n) => Math.ceil(n / 7);
function Columnas({ x, w, meta }) {
  const { indicador: i, serie, paso, sinFecha } = x, acumula = seAcumula(i), alto = (y) => (acumula ? y.acumulada : y.propia).cifra ?? 0, [elegida, elegir] = useState(null), k = elegida !== null && elegida < serie.length ? elegida : serie.length - 1;
  const escala = acumula ? { minimo: Math.min(0, ...serie.map(alto)), maximo: Math.max(meta ?? 0, ...serie.map(alto)) || (serie.some((y) => alto(y) < 0) ? 0 : 1) } : escalaDe(w, i, [meta, ...serie.map(alto)]), largo = escala.maximo - escala.minimo || 1, en = (v) => `${Math.max(0, Math.min(100, (100 * (v - escala.minimo)) / largo))}%`, tamano = (v) => `${Math.min(100, (100 * Math.abs(v)) / largo)}%`, salto = cada(serie.length), va = (n) => (serie.length - 1 - n) % salto === 0, cifra = (v) => (v === null ? "sin registros" : conUnidad(w, i, v)), y = serie[k];
  return (
    <figure className="columnas">
      <div className={cx("columnas__plano", escala.minimo < 0 && "con-negativos")} role="img" aria-label={serie.map((z) => `${z.nombre}: ${acumula ? `${cifra(z.propia.cifra)}, acumulado ${cifra(z.acumulada.cifra)}` : cifra(z.propia.cifra)}`).join(". ")} onPointerLeave={() => elegir(null)}>
        {meta !== null && <i className="columnas__meta" style={{ bottom: en(meta) }}><span>Meta</span></i>}{escala.minimo < 0 && <i className="columnas__cero" style={{ bottom: en(0) }} />}
        {serie.map((z, n) => { const v = alto(z), nuevo = v < 0 ? v : acumula ? Math.max(0, Math.min(v, sinRepetir(i) ? v - (n ? alto(serie[n - 1]) : 0) : z.propia.cifra ?? 0)) : v; return <div key={z.desde} className={cx("tramo", n === k && "es-actual")} onPointerEnter={() => elegir(n)} onPointerDown={() => elegir(n)}><div className={cx("tramo__alto", v < 0 && "es-negativo")} style={{ height: tamano(v), bottom: en(Math.min(0, v)) }}>{nuevo !== 0 && <i className="tramo__nuevo" style={{ height: `${v ? (100 * nuevo) / v : 0}%` }} />}{v - nuevo > 0 && <i className="tramo__antes" />}</div></div>; })}
      </div>
      <div className="columnas__eje" aria-hidden>{serie.map((z, n) => <span key={z.desde}>{va(n) ? z.corto : ""}</span>)}</div>
      <figcaption><p><b>{y.nombre}</b>: {cifra(y.propia.cifra)}{sinRepetir(i) && k > 0 && `, ${cifraEnTexto(i, Math.max(0, alto(y) - alto(serie[k - 1])))} por primera vez`}{acumula && y.acumulada.cifra !== null && `, ${cifraEnTexto(i, y.acumulada.cifra)} en total`}</p>
        {acumula && <ul className="leyenda"><li><i className="muestra tramo__nuevo" />{sinRepetir(i) ? "Por primera vez" : DEL_PASO[paso]}</li><li><i className="muestra tramo__antes" />Antes</li></ul>}{sinFecha > 0 && <p>{contar(sinFecha, w.uno || "registro", w.varios || "registros")} sin fecha, solo en el total</p>}</figcaption>
    </figure>
  );
}
function Barras({ x, w }) {
  const { indicador: i, serie } = x, escala = escalaDe(w, i, serie.map((y) => y.propia.cifra)), tope = esPct(i) ? 100 : Math.max(...serie.map((y) => y.propia.cifra ?? 0)) || escala.maximo;
  return <ul className="barras">{serie.map((y) => <li key={y.nombre}><span>{y.nombre}</span><b>{conUnidad(w, i, y.propia.cifra)}</b><i><i style={{ width: `${Math.max(0, Math.min(100, (100 * (y.propia.cifra ?? 0)) / tope))}%` }} /></i></li>)}</ul>;
}

/** Las mismas cifras en una tabla: una fila por indicador y una columna por periodo, grupo o medición. */
function Tabla({ e, t, abrir }) {
  const forma = t.tarjetas.find((x) => x.serie.length)?.forma, columnas = [...new Map(t.tarjetas.filter((x) => x.forma === forma).flatMap((x) => x.serie.map((y) => [y.nombre, y]))).keys()];
  return <section className="bloque" aria-label="Cifras del tablero" data-ayuda="tarjetas"><div className="tabla-caja tabla-caja--libre" tabIndex={0} role="region" aria-label="Tabla de cifras"><table className="tabla tabla--tablero"><thead><tr><th scope="col">Indicador</th>{columnas.map((n) => <th key={n} scope="col" className="num">{n}</th>)}<th scope="col" className="num">{t.medicion === CONTINUO ? "Total" : nombreMedicion(t.medicion)}</th><th scope="col" className="num">Meta</th></tr></thead>
    <tbody>{t.tarjetas.map((x) => { const i = x.indicador, w = { ...e, indicador: i }; return <tr key={i.id}><th scope="row"><button type="button" className="fila__nombre" onClick={() => abrir(i)}>{nombreIndicador(i)}</button>{!esPct(i) && <small>{unidadDe(w, i)}</small>}</th>{columnas.map((n) => { const y = x.serie.find((z) => z.nombre === n); return <td key={n} className="num">{!y || y.propia.cifra === null ? <span className="apagado">Sin dato</span> : cifraEnTexto(i, y.propia.cifra)}</td>; })}<td className="num"><b>{cifraEnTexto(i, x.total.cifra)}</b></td><td className="num">{hayMeta(i) ? cifraEnTexto(i, i.meta) : <span className="apagado">Sin meta</span>}</td></tr>; })}</tbody></table></div></section>;
}
