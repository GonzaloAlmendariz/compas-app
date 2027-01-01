// Vista previa de los informes. Usa las mismas cifras, piezas y gráficos que los archivos. Los colores son los del archivo, no los de la app.
import { createContext, useContext, useMemo } from "react";
import { notaDeRedondeo } from "../../dominio/medicion/notas-de-informe.js";
import { CON_GRAFICO, barrasDe, crucesAparte, filasDeSeguimiento, notaDeOmitidas, piezasDeBarras, porBase, repartirCruces, resumenDe } from "../../datos/docx.js";
import { baseDePregunta, evolucionDelInforme, filasDePreguntas, graficoSeparado, graficosDePregunta, notaSeparada, tablasSeparadas, tituloSeparado } from "../../datos/preguntas-informe.js";
import { esColor, familiaDe, letraDe, LETRAS, nombreEnPortada, temaDe, textoDelLogo, urlDeImagen, urlDeLogo } from "../../datos/aspecto.js";
import { COLOR as C, graficoEvolucion, clavesDePeriodos, enGrafico, basesDePeriodos, graficoCruce, graficoPeriodos, graficoPregunta, seRotula, tituloDePeriodos } from "../../datos/ooxml.js";
import { letraDeTabla, negrita, laminasDe } from "../../datos/pptx.js";
import { filasDeReferencias, NOTA_REFERENCIA } from "../../dominio/medicion/referencias.js";
import { hojasDeSeguimiento } from "../../datos/seguimiento-xlsx.js";
import { fecha } from "../../textos/formatos.js";
import { GraficoDeSeries } from "./grafico-series.jsx";

// Cada tono es una variable: así la vista previa toma el color de la organización igual que el archivo
export const tinte = (h) => `var(--t-${h}, #${h})`;
export const tonos = (aspecto) => { const t = temaDe(aspecto), v = Object.fromEntries(Object.entries(t).map(([k, c]) => [`--t-${k}`, `#${c}`])); if (letraDe(aspecto) !== LETRAS[0]) v["--i-letra"] = familiaDe(aspecto); return t[C.marca] ? { ...v, "--marca": `#${t[C.marca]}` } : v; };
const uno = (x) => Number(x).toFixed(1), LETRA = "var(--i-letra, Arial, Helvetica, sans-serif)", claro = (c) => ![C.fuerte, C.marca2, "7D8296"].includes(c);
/** Lo que va arriba de la portada: la franja de acento y el logo, o el nombre si no hay logo. */
export const Membrete = ({ aspecto: a = {} }) => <>{esColor(a.color3) && <div className="membrete__franja" style={{ background: tinte(C.acento) }} />}{a.logo ? <img src={urlDeLogo(a)} alt={textoDelLogo(a)} /> : nombreEnPortada(a) && <p className="membrete__nombre">{nombreEnPortada(a)}</p>}</>;
/** Pasa un rótulo al idioma del informe antes de medirlo y partirlo en líneas. */
export const EnIdioma = createContext((t) => t);
/** Parte un rótulo largo en líneas de n letras como máximo. */
const enLineas = (t, n) => t.split(" ").reduce((l, x) => { const u = l.at(-1); return u && `${u} ${x}`.length <= n ? [...l.slice(0, -1), `${u} ${x}`] : [...l, x]; }, []);
const Rotulo = ({ children, b, c = C.tinta, ...p }) => <text textAnchor="middle" fontWeight={b ? 700 : 400} fill={tinte(c)} {...p}>{children}</text>;

/** g: gráfico de ooxml.js. w y h en la unidad de la página. k convierte puntos de letra a esa unidad */
export function Grafico({ g, w, h, k = 4 / 3 }) {
  const T = useContext(EnIdioma), [[, ...nombres], ...filas] = g.filas.map((f) => f.map((x) => (typeof x === "string" ? T(x) : x))), t = g.t * k;
  const lienzo = (dentro) => <svg viewBox={`0 0 ${w} ${h}`} style={{ fontFamily: LETRA }} fontSize={t}>{dentro}</svg>;
  if (g.clase === "series") return <GraficoDeSeries g={g} w={w} h={h} k={k} />;
  if (g.clase === "periodos") {
    const { minimo, maximo } = g.escala, n = filas.length, x0 = t * 3.2, piso = h - t * (filas.some((f) => f[0].length * t * 0.55 > (w - x0) / n) && n <= 12 ? 2.8 : 1.8), y = (v) => piso - ((v - minimo) / (maximo - minimo)) * (piso - t * 1.6), paso = (w - x0) / n, a = paso * (n < 4 ? 0.4 : n > 12 ? 0.8 : 0.66), centro = (i) => x0 + paso * (i + 0.5), cero = y(Math.max(0, minimo)), salto = Math.ceil(n / 12), f9 = 9 * ((maximo - minimo) / 100);
    const barra = (i, de, hasta, c) => { const [p, q] = [y(de), y(hasta)]; return <rect x={centro(i) - a / 2} y={Math.min(p, q)} width={a} height={Math.abs(p - q)} fill={tinte(c)} />; };
    return lienzo(<>
      {[minimo, (minimo + maximo) / 2, maximo].map((v) => <g key={v}><path d={`M${x0} ${y(v)}H${w}`} stroke={tinte(C.linea)} /><Rotulo x={x0 - 8} y={y(v) + t * 0.33} textAnchor="end" c={C.tinta3}>{maximo >= 1000 ? enGrafico(v, { entero: 1 }) : v}</Rotulo></g>)}
      {filas.map((f, i) => { const v = g.apila ? f[3] : f[1]; return <g key={i}>{i % salto === 0 && enLineas(f[0], n <= 12 ? Math.floor(paso / (t * 0.55)) : 99).slice(0, 2).map((l, q) => <Rotulo key={q} x={centro(i)} y={piso + t * (1.3 + q * 1.1)}>{l}</Rotulo>)}{typeof v === "number" && (g.apila ? <>{barra(i, 0, f[1], C.base)}{barra(i, f[1], f[3], C.marca)}</> : barra(i, Math.max(0, minimo), v, C.marca))}</g>; })}
      {g.meta !== null && <path d={`M${x0} ${y(g.meta)}H${w}`} stroke={tinte(C.tinta2)} strokeWidth="1.6" strokeDasharray="7 5" />}
      {filas.map((f, i) => { const v = g.apila ? f[3] : f[1], dentro = !g.apila && n <= 12 && g.meta !== null && v <= g.meta && v > g.meta - f9 && v > minimo + f9; return typeof v === "number" && seRotula(i, n) && <Rotulo key={i} x={centro(i)} y={dentro ? y(v) + t * 1.2 : Math.min(cero, y(v)) - t * 0.4} b c={dentro ? "FFFFFF" : C.tinta} {...(!dentro && { stroke: "#fff", strokeWidth: 4, paintOrder: "stroke" })}>{enGrafico(v, g.escala)}</Rotulo>; })}
    </>);
  }
  if (g.clase === "respuestas") {
    const x0 = Math.max(...filas.map((f) => String(f[0]).length)) * t * 0.62 + 12, ancho = w - x0;
    let lx = x0, renglon = 0; // la leyenda pasa a otro renglón si no cabe
    const claves = nombres.map((n) => { const a = n.length * t * 0.56 + t; if (lx > x0 && lx + a > w) { lx = x0; renglon++; } const c = { n, x: lx, renglon }; lx += a + t; return c; }), alto = (h - t * (2.4 + renglon * 1.5)) / filas.length;
    return lienzo(<>{filas.map(([n, ...v], i) => { let x = x0; const y = i * alto + alto * 0.13; return <g key={n}><Rotulo x={x0 - 8} y={y + alto * 0.37 + t * 0.35} textAnchor="end">{n}</Rotulo>{v.map((p, j) => { const a = (p / 100) * ancho, xi = x; x += a; return <g key={j}><rect x={xi} y={y} width={Math.max(0, a - 2)} height={alto * 0.74} fill={tinte(g.tonos[j])} />{p >= 6 && <Rotulo x={xi + a / 2} y={y + alto * 0.37 + t * 0.35} c={claro(g.tonos[j]) ? C.tinta : "FFFFFF"}>{uno(p)}</Rotulo>}</g>; })}</g>; })}
      {claves.map(({ n, x, renglon: q }, j) => { const y = h - (renglon - q) * t * 1.5; return <g key={n}><rect x={x} y={y - t * 1.1} width={t * 0.7} height={t * 0.7} fill={tinte(g.tonos[j])} /><Rotulo x={x + t} y={y - t * 0.45} textAnchor="start" c={C.tinta2}>{n}</Rotulo></g>; })}</>);
  }
  if (g.clase === "barras") {
    const k = nombres.length, x0 = w * g.margen, alto = (h - (k > 1 ? t * 2 : 0)) / filas.length, a = (alto * 0.66) / k, largo = (v) => (v / g.tope) * (w - x0), caben = Math.floor((x0 - 12) / (t * 0.52)), claveX = (j) => nombres.slice(0, j).reduce((s, n) => s + n.length * t * 0.56 + t * 2, x0);
    return lienzo(<>{filas.map(([n, ...v], i) => <g key={i}>{enLineas(n, caben).map((x, q, l) => <Rotulo key={q} x={x0 - 8} y={(i + 0.5) * alto + t * (0.35 + (q - (l.length - 1) / 2) * 1.15)} textAnchor="end">{x}</Rotulo>)}{v.map((p, j) => { const y = i * alto + alto * 0.17 + j * a; return typeof p === "number" && <g key={j}><rect x={x0} y={y} width={largo(p)} height={a - 1} fill={tinte(j === k - 1 ? C.marca : C.base)} /><Rotulo x={x0 + largo(p) + 5} y={y + a / 2 + t * 0.35} textAnchor="start" b={j === k - 1}>{enGrafico(p, g.escala)}</Rotulo></g>; })}</g>)}
      {k > 1 && nombres.map((n, j) => <g key={n}><rect x={claveX(j)} y={h - t * 1.1} width={t * 0.7} height={t * 0.7} fill={tinte(j === k - 1 ? C.marca : C.base)} /><Rotulo x={claveX(j) + t} y={h - t * 0.45} textAnchor="start" c={C.tinta2}>{n}</Rotulo></g>)}</>);
  }
  const { minimo, maximo } = g.escala, f100 = (maximo - minimo) / 100;
  const series = g.meta === null ? nombres : nombres.slice(0, -1), n = series.length, x0 = t * 2.4, piso = h - t * 2, y = (v) => piso - ((v - minimo) / (maximo - minimo)) * (piso - t * 1.8), paso = (w - x0) / filas.length, centro = (i) => x0 + paso * (i + 0.5);
  const color = (j) => (j === n - 1 ? C.marca : C.base), hay = (v) => typeof v === "number";
  return lienzo(<>
    {[minimo, (minimo + maximo) / 2, maximo].map((v) => <g key={v}><path d={`M${x0} ${y(v)}H${w}`} stroke={tinte(C.linea)} /><Rotulo x={x0 - 8} y={y(v) + t * 0.33} textAnchor="end" c={C.tinta3}>{v}</Rotulo></g>)}
    {filas.map((f, i) => {
      const v = f.slice(1, n + 1), varios = g.clase === "evolucion" ? filas.length : 1, nombre = i % Math.ceil(varios / 12) === 0 && <Rotulo key="n" x={centro(i)} y={h - t * 0.4}>{f[0]}</Rotulo>;
      if (g.clase === "columnas") {
        const a = paso / (n * 1.08 + (filas.length < 4 ? 1.5 : 0.6)), izq = centro(i) - (a * (n * 1.08 - 0.08)) / 2;
        return <g key={i}>{nombre}{v.map((p, j) => { const x = izq + j * a * 1.08, dentro = g.meta !== null && p >= minimo + 10 * f100 && p <= g.meta && p > g.meta - 9 * f100; return hay(p) && <g key={j}><rect x={x} y={Math.min(y(p), y(Math.max(0, minimo)))} width={a} height={Math.abs(y(Math.max(0, minimo)) - y(p))} fill={tinte(color(j))} /><Rotulo x={x + a / 2} y={dentro ? y(p) + t * 1.2 : y(p) - t * 0.35} b={j === n - 1} c={dentro && j === n - 1 ? "FFFFFF" : C.tinta}>{enGrafico(p, g.escala)}</Rotulo></g>; })}</g>;
      }
      const sigue = g.clase === "evolucion" && g.unir && filas[i + 1];
      const dos = n > 1 && hay(v[0]) && hay(v[1]);
      return <g key={i}>{nombre}{sigue && hay(v[0]) && hay(sigue[1]) && <path d={`M${centro(i)} ${y(v[0])}L${centro(i + 1)} ${y(sigue[1])}`} stroke={tinte(C.marca)} strokeWidth="3" />}{dos && g.unir && <path d={`M${centro(i)} ${y(v[0])}V${y(v[1])}`} stroke={tinte("B4B6DF")} strokeWidth="3" />}
        {v.map((p, j) => { const o = v[1 - j], abajo = dos && (p === o ? !j : p < o), lado = abajo && p < minimo + 12 * f100; return hay(p) && <g key={j}><circle cx={centro(i)} cy={y(p)} r={j === n - 1 ? 6 : 5.3} fill={tinte(color(j))} stroke="#fff" />{seRotula(varios > 1 ? i : 0, varios) && <Rotulo x={lado ? centro(i) + 9 : centro(i)} y={lado ? y(p) + t * 0.35 : abajo ? y(p) + t * 1.45 : y(p) - t * 0.8} textAnchor={lado ? "start" : "middle"} b={j === n - 1} c={j === n - 1 ? C.tinta : C.tinta2} stroke="#fff" strokeWidth="4" paintOrder="stroke">{uno(p)}</Rotulo>}</g>; })}</g>;
    })}
    {g.meta !== null && <path d={`M${x0} ${y(g.meta)}H${w}`} stroke={tinte(C.tinta2)} strokeWidth="1.6" strokeDasharray="7 5" />}
  </>);
}

/** Primera página del resumen cuando hay varios indicadores. */
function Referencias({ M }) {
  const [cab, ...filas] = filasDeReferencias(M.referencias ?? []); if (!filas.length) return null;
  return <><h4>Valores de referencia</h4><table className="hoja-word__tabla"><thead><tr>{cab.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{filas.map((f, i) => <tr key={i}>{f.map((c, k) => { const [x, ...y] = c.split("\n"); return <td key={k}>{x}{y.map((z) => <span key={z}>{z}</span>)}</td>; })}</tr>)}</tbody></table><p className="hoja-word__texto">{NOTA_REFERENCIA}</p></>;
}
/** Una pregunta sin indicador, con las piezas de quien la muestra. tabla(filas, clave), figura: componente del gráfico, nota: clase de los textos de apoyo */
export function DePregunta({ M, q, tabla, figura: F = Grafico, nota = "nota", breve }) {
  const g = graficosDePregunta(q).map((x, i) => <F key={i} g={x.g} w={642} h={x.px} {...(F !== Grafico && { texto: x.texto })} />), ev = evolucionDelInforme(q);
  return <div className="de-pregunta"><div className="de-pregunta__inicio"><h4>{q.pregunta}</h4>{q.oraciones.length > 0 && <p className={breve ? "hoja-word__texto" : undefined}>{q.oraciones.join(" ")}</p>}{g[0]}</div>
    {g.slice(1)}<p className={nota}>{[baseDePregunta(q, M.varios), ...q.notas].join(" ")}</p>
    {!breve && ev && <div><p className="de-pregunta__cruce"><b>{ev.titulo}</b></p><F g={ev.g} w={642} h={ev.px} {...(F !== Grafico && { texto: ev.texto })} /><p className={nota}>{ev.nota}</p></div>}
    {!breve && q.grupos.map((g) => { const x = g.dist && graficoSeparado(g); return <div key={g.cruce}><p className="de-pregunta__cruce"><b>{tituloSeparado(g)}</b></p>{x ? <><F g={x.g} w={642} h={x.px} {...(F !== Grafico && { texto: x.texto })} /><p className={nota}>{notaSeparada(g)}</p></> : <>{tablasSeparadas(g).map((f, i) => tabla(f, i))}{g.nota && <p className={nota}>{g.nota}</p>}</>}</div>; })}
    {!breve && q.comentario && q.comentario.split(/\n+/).map((t, i) => <p key={i}>{t}</p>)}</div>;
}
export function PaginaDeResumen({ m: M, hoy }) {
  const sin = !M.indicadores.length, b = barrasDe(M), [cab, ...filas] = sin ? filasDePreguntas(M) : filasDeSeguimiento(M);
  return (
    <div className="previa__marco" style={tonos(M.aspecto)}><div className="hoja-word" role="img" aria-label={sin ? M.solas.map((q) => `${q.pregunta} ${q.oraciones.join(" ")}`).join(" ") : M.indicadores.map((m) => `${m.indicador}. ${m.oraciones.join(" ")}`).join(" ")}><div aria-hidden="true">
      <Membrete aspecto={M.aspecto} /><p className="hoja-word__tipo">{M.tipo.replace("Informe", "Resumen")}. {fecha(hoy)}{M.ejemplo && ". Datos inventados"}</p><h2>{M.estudio}</h2>{sin && M.oraciones.length > 0 && <p className="hoja-word__texto">{M.oraciones.join(" ")}</p>}
      <table className="hoja-word__tabla"><thead><tr>{cab.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{filas.map((f, i) => <tr key={i}>{f.map((c, k) => { const [x, ...y] = String(c).split("\n"); return <td key={k}>{(sin ? !k : k < cab.length - 1) ? <b>{x}</b> : x}{y.map((z) => <span key={z}>{z}</span>)}</td>; })}</tr>)}</tbody></table>{notaDeOmitidas(M) && <p className="hoja-word__texto">{notaDeOmitidas(M)}</p>}{notaDeRedondeo(M) && <p className="hoja-word__texto">{notaDeRedondeo(M)}</p>}
      {b && <><h4>Indicadores en porcentaje</h4>{piezasDeBarras(b).map((x, i) => <Grafico key={i} g={x.g} w={642} h={x.px} />)}<p className="hoja-word__texto">{b.nota}</p></>}<Referencias M={M} />{sin && M.solas.length <= CON_GRAFICO && M.solas.map((q) => <DePregunta key={q.id} M={M} q={q} nota="hoja-word__texto" breve />)}
    </div></div></div>
  );
}

/** Título, leyenda y gráfico de los periodos de un indicador. figura: el componente que lo dibuja. */
export function Evolucion({ M, m, figura: F = Grafico, clase, texto }) {
  const claves = clavesDePeriodos(m);
  return <><h4>{tituloDePeriodos(m.periodos)}</h4>{(claves.length > 0 || m.meta !== null) && <p className={clase}>{claves.map(([n, c]) => <span key={n}><i style={{ background: tinte(c) }} />{n}</span>)}{m.meta !== null && <span><i className="discontinua" />Meta {m.metaTexto}</span>}</p>}<F g={graficoPeriodos(m.periodos, m.meta, 9, m.escalaDePeriodos)} w={642} h={166} texto={texto} />{!m.acumula && !M.periodos.length && <small className="nota">{basesDePeriodos(m)}</small>}</>;
}

/** Página del indicador del informe en Word o, si es breve, la primera del resumen. M: informe. m: uno de sus indicadores. A escala. */
export function PaginaDelIndicador({ M, m, hoy, breve }) {
  const filas = repartirCruces(m.cruces).slice(0, breve ? 1 : undefined), aparte = breve && crucesAparte(m), { cifras, pie } = resumenDe(m), nombres = m.dos ? [m.primera.nombre, m.ultima.nombre] : [m.primera.nombre];
  return (
      <div className="previa__marco" style={tonos(M.aspecto)}><div className="hoja-word" role="img" aria-label={`${m.indicador}. ${m.oraciones.join(" ")}`}><div aria-hidden="true">
        {breve ? <><Membrete aspecto={M.aspecto} /><p className="hoja-word__tipo">{M.tipo.replace("Informe", "Resumen")}. {fecha(hoy)}{M.ejemplo && ". Datos inventados"}</p><h2>{M.estudio}</h2><p className="hoja-word__texto">{m.oraciones.join(" ")}</p><h4>{m.indicador}</h4></> : <h3>{m.indicador}</h3>}
        <div className="hoja-word__cifras">{cifras.map(([n, v, nota]) => <p key={n}><span>{n}</span><b>{v}</b><span>{nota}</span></p>)}</div>
        {m.periodos && <Evolucion M={M} m={m} clase="hoja-word__leyenda" />}
        {!breve && m.mediciones.length > 2 && <><h4>Evolución</h4><Grafico g={graficoEvolucion(m.mediciones, m.meta, m.cambio !== null, 9, m.escala)} w={642} h={151} /></>}
        {m.preguntas.map((q) => <div key={q.pregunta}><h4>{q.pregunta}</h4><Grafico g={graficoPregunta(q).g} w={642} h={graficoPregunta(q).px} /></div>)}
        {m.cruces.length > 0 && (m.dos || m.metaDeGrupos !== null) && <p className="hoja-word__leyenda">{nombres.map((n, i) => <span key={n}><i style={{ background: tinte(i === nombres.length - 1 ? C.marca : C.base) }} />{n}</span>)}{m.metaDeGrupos !== null && <span><i className="discontinua" />Meta {m.metaTexto}</span>}</p>}
        {filas.map((fila) => <div key={fila[0].nombre} className="hoja-word__cruces">{fila.map((c) => <div key={c.nombre}><h4>{c.nombre}</h4><Grafico g={graficoCruce(c, nombres, m).g} w={fila.length > 1 ? 306 : 642} h={graficoCruce(c, nombres, m).px} /><small>{porBase(m, c)}</small></div>)}</div>)}
        {aparte && <small>{aparte}</small>}
        <div className="hoja-word__pie">{pie.map(([n, v]) => <p key={n}><b>{n}</b>{v}</p>)}</div>{breve && <Referencias M={M} />}
      </div></div></div>
  );
}

const px = (v) => `calc(var(--u) * ${v})`, lugar = (f) => ({ left: px(f.x), top: px(f.y), width: px(f.w), height: px(f.h) });
function Pieza({ f, logo }) {
  if (f.clase === "logo") return <div style={lugar(f)}><img src={logo} alt="" /></div>;
  if (f.clase === "foto") return <div style={lugar(f)}><img src={urlDeImagen(f.imagen)} alt="" style={{ display: "block", width: "100%", height: "100%" }} /></div>;
  if (f.clase === "caja") return <div style={{ ...lugar(f), background: tinte(f.color) }} />;
  if (f.clase === "trazo") return <div style={{ ...lugar(f), borderTop: `${px(2)} ${f.disc ? "dashed" : "solid"} #${f.color}` }} />;
  if (f.clase === "tabla") return <div style={lugar(f)}>{f.filas.map((q, i) => <div key={i} className="lamina__fila" style={{ height: px(f.altos[i]) }}>{q.map((t, j) => <div key={j} style={{ width: px(f.anchos[j]), ...(f.fondo && { alignSelf: "stretch", display: "grid", alignContent: "center", paddingLeft: px(j ? 12 : 0), background: f.fondo(i, j) && tinte(f.fondo(i, j)) }) }}>{String(t).split("\n").map((l, k) => <p key={k} style={{ fontSize: px(letraDeTabla(f, i, k)), color: tinte(i && !k ? C.tinta : f.fondo?.(i, j) ? C.tinta2 : C.tinta3), fontWeight: i && !k && negrita(f, i, j) ? 700 : 400 }}>{l}</p>)}</div>)}</div>)}</div>;
  if (f.clase === "grafico") return <div style={lugar(f)}><Grafico g={f.g} w={f.w} h={f.h} /></div>;
  return <div style={{ ...lugar(f), display: "flex", flexDirection: "column", justifyContent: { t: "start", ctr: "center", b: "end" }[f.ancla], textAlign: f.lado === "r" ? "right" : "left" }}>{f.parrafos.map((q, i) => <p key={i} style={{ marginBottom: px(f.tras), ...(f.vinetas && { display: "list-item", listStyle: "disc", marginLeft: px(24), fontSize: px(q[0][1]), color: tinte(q[0][2]) }) }}>{q.map(([t, s, c, b], k) => <span key={k} style={{ fontSize: px(s), color: tinte(c), fontWeight: b ? 700 : 400 }}>{t}</span>)}</p>)}</div>;
}
/** Una lámina, a escala de su contenedor. */
export const Lamina = ({ m, piezas, n }) => <div className="previa__marco" style={tonos(m.aspecto)}><div className="lamina" role="img" aria-label={`Lámina ${n}: ${piezas.filter((f) => f.clase === "texto").slice(0, 2).map((f) => f.parrafos[0].map((t) => t[0]).join("")).join(". ")}`}><div aria-hidden="true">{piezas.map((f, k) => <Pieza key={k} f={f} logo={urlDeLogo(m.aspecto)} />)}</div></div></div>;
/** Todas las láminas de la presentación, a escala. */
export function Laminas({ m, hoy, de = laminasDe }) {
  const laminas = useMemo(() => de(m, hoy), [m, hoy, de]);
  return <ol className="laminas">{laminas.map((piezas, i) => <li key={i}><Lamina m={m} piezas={piezas} n={i + 1} /></li>)}</ol>;
}

const OCULTAS = new Set(["Unidad", "Cruce", "Comparación", "Motivo de la diferencia"]);
/** Hoja de seguimiento, sin las columnas que se repiten en cada fila. */
export function Seguimiento({ m }) {
  const [cab, ...filas] = hojasDeSeguimiento(m)[0].filas.map((f) => f.map((c) => c.v)), ver = cab.map((c, i) => [c, i]).filter(([c]) => c !== "Indicador" && !OCULTAS.has(c));
  const texto = (c, v) => (typeof v !== "number" ? v : /^Base|Por revisar|Sin dato/.test(c) ? v : v.toFixed(1));
  return <div className="tabla-marco seguimiento" tabIndex={0} role="region" aria-label="Tabla de seguimiento"><table className="tabla"><thead><tr>{ver.map(([c]) => <th key={c}>{c}</th>)}</tr></thead><tbody>{filas.map((f, i) => <tr key={i} className={f[2] === "Total" ? "seguimiento__total" : undefined}>{ver.map(([c, k]) => (k === 3 ? <th key={c} scope="row">{f[3] || f[0]}{f[3] ? <span>{f[2]}</span> : <span>{f[1]}</span>}</th> : <td key={c}>{texto(c, f[k])}</td>))}</tr>)}</tbody></table></div>;
}
