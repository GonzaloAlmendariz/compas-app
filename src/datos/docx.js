// Informe de resultados en Word: una página por indicador, con la cifra, los gráficos, la cuenta y la base juntos.
import { tablaDeRecomendaciones } from "../dominio/medicion/recomendaciones.js";
import { filasDeReferencias, NOTA_REFERENCIA } from "../dominio/medicion/referencias.js";
import { notaDePanorama, tablasDePanorama, tituloDePanorama } from "./panorama.js";
import { fecha } from "../textos/formatos.js";
import { mayuscula, redondear } from "../dominio/util.js";
import { loQueFalta } from "../dominio/medicion/indicador.js";
import { enLista, MEDICIONES } from "../dominio/medicion/estandar.js";
import { TEXTOS, intervaloDelCambioEnTexto, intervaloEnTexto } from "../dominio/medicion/informe.js";
import { detalleEnAnexo, limitesAparte, notaDeRedondeo, preguntasSinRepetir, tituloDeAnexo } from "../dominio/medicion/notas-de-informe.js";
import { enLugar, fuenteDeImagen, tituloDeImagen } from "../dominio/medicion/imagenes.js";
import { evolucionDelInforme, ANEXO_ABIERTAS, EN_ANEXO, NOTA_ANEXO_ABIERTAS, TITULO_ABIERTAS, baseDePregunta, entreComillas, filasDePreguntas, graficoSeparado, graficosDePregunta, notaSeparada, tablasSeparadas, tituloDePreguntas, tituloSeparado } from "./preguntas-informe.js";
import { bytesDeImagen, esColor, logoEn, nombreEnPortada, temaCompleto, textoDelLogo } from "./aspecto.js";
import { CAB, COLOR as C, LETRA, NS, REL, bases, enBarras, esc, imagen, graficoBarras, graficoEvolucion, graficoCruce, graficoPregunta, marcoGrafico, notaPregunta, paquete, ponerGraficos, propiedades, relaciones, basesDePeriodos, clavesDePeriodos, graficoPeriodos, periodosLeidos, tituloDePeriodos } from "./ooxml.js";

const W = `${NS}/wordprocessingml/2006/main`;
export const ANCHO = 9638; // 17 cm en veinteavos de punto
const CORTO = 4, LARGO = 10; // categorías que caben en media página y en una línea
const pc = (x) => (x === null ? "Sin dato" : `${redondear(x, 1).toFixed(1)}\u00a0%`), signo = (x) => `${x > 0.049 ? "+" : x < -0.049 ? "\u2212" : ""}${redondear(Math.abs(x), 1).toFixed(1)}`;
export const r = (t, { b, c, s, i } = {}) => `<w:r><w:rPr>${b ? "<w:b/>" : ""}${i ? "<w:i/>" : ""}${c ? `<w:color w:val="${c}"/>` : ""}${s ? `<w:sz w:val="${s * 2}"/><w:szCs w:val="${s * 2}"/>` : ""}</w:rPr>${String(t).split("\n").map((x, k) => `${k ? "<w:br/>" : ""}<w:t xml:space="preserve">${esc(x)}</w:t>`).join("")}</w:r>`;
export const p = (dentro, { estilo, antes, despues, junto, lista, lado, sangria } = {}) => `<w:p><w:pPr>${estilo ? `<w:pStyle w:val="${estilo}"/>` : ""}${junto ? "<w:keepNext/>" : ""}${lista ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : ""}${antes !== undefined || despues !== undefined ? `<w:spacing${antes !== undefined ? ` w:before="${antes}"` : ""}${despues !== undefined ? ` w:after="${despues}"` : ""}/>` : ""}${sangria ? `<w:ind w:left="${sangria}"/>` : ""}${lado ? `<w:jc w:val="${lado}"/>` : ""}</w:pPr>${typeof dentro === "string" && dentro.startsWith("<w:") ? dentro : r(dentro)}</w:p>`;
export const h1 = (t) => p(r(t), { estilo: "Ttulo1" }), h2 = (t) => p(r(t), { estilo: "Ttulo2" });
const franja = (m) => (esColor(m.aspecto.color3) ? `<w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="36" w:space="1" w:color="${C.acento}"/></w:pBdr><w:spacing w:before="0" w:after="120" w:line="240" w:lineRule="auto"/><w:ind w:right="${ANCHO - 1400}"/></w:pPr></w:p>` : "");
/** Franja de acento y logo de la institución, su nombre si no hay logo, o nada. Medidas en centímetros */
export const logo = (m, ancho, alto, despues) => {
  const l = logoEn(m.aspecto, ancho, alto); const nombre = nombreEnPortada(m.aspecto); return franja(m) + (l ? foto("rIdLogo", 900, "Logo", textoDelLogo(m.aspecto), l.ancho, l.alto, `<w:spacing w:after="${despues}"/>`) : nombre ? p(r(nombre, { b: 1, s: 13 }), { despues }) : "");
};
/** Una imagen en su propio párrafo. Medidas en centímetros */
function foto(rid, id, nombre, texto, ancho, alto, formato) {
  const cx = Math.round(ancho * 360000), cy = Math.round(alto * 360000);
  return `<w:p><w:pPr>${formato}</w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${nombre}" descr="${esc(texto)}"/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="${NS}/drawingml/2006/picture"><pic:pic xmlns:pic="${NS}/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${nombre}"/><pic:cNvPicPr/></pic:nvPicPr>${imagen(rid, cx, cy, "pic")}</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}
/** Mapas y fotos de una parte del informe: título, imagen y fuente, siempre juntos. */
const imagenesEn = (M, lugar) => enLugar(M, lugar).map((x) => {
  const k = Math.min(17 / x.ancho, 12 / x.alto), n = M.imagenes.indexOf(x) + 1, f = fuenteDeImagen(x);
  return `<!--imagen:${esc(tituloDeImagen(x))}-->${p(r(tituloDeImagen(x), { b: 1, s: 10 }), { antes: 220, despues: 80, junto: 1 })}${foto(`rIdF${n}`, 900 + n, `Imagen ${n}`, x.titulo || `Imagen ${n}`, x.ancho * k, x.alto * k, `${f ? "<w:keepNext/>" : ""}<w:spacing w:after="${f ? 60 : 200}"/>`)}${f && p(r(f, { c: C.tinta2, s: 9 }), { despues: 200 })}`;
}).join("");
export const salto = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';

const JUNTAS = 8; // una tabla de hasta 8 filas no se parte entre dos páginas
/** celdas: contenido ya armado o texto. lineas: raya entre filas. fondo: color de toda la tabla */
export function tabla(anchos, filas, { lineas = 1, cabeza = 0, fondo, margen = 0, alto = 90, juntas = JUNTAS } = {}) {
  const unida = (x, k) => (filas.length <= juntas && k < filas.length - 1 ? x.replaceAll(/<w:pPr>(?!<w:pStyle|<w:keepNext)/g, "<w:pPr><w:keepNext/>") : x);
  const relleno = (k, i) => { const c = typeof fondo === "function" ? fondo(k, i) : fondo; return c ? `<w:shd w:val="clear" w:color="auto" w:fill="${c}"/>` : ""; };
  const raya = `<w:${"insideH"} w:val="single" w:sz="4" w:space="0" w:color="${C.linea}"/>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${anchos.reduce((a, b) => a + b, 0)}" w:type="dxa"/>${lineas ? `<w:tblBorders>${raya}<w:insideV w:val="nil"/></w:tblBorders>`.replace("<w:insideH", `<w:bottom w:val="single" w:sz="4" w:space="0" w:color="${C.linea}"/><w:insideH`) : ""}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="${alto}" w:type="dxa"/><w:left w:w="${margen}" w:type="dxa"/><w:bottom w:w="${alto}" w:type="dxa"/><w:right w:w="${margen || 140}" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${anchos.map((a) => `<w:gridCol w:w="${a}"/>`).join("")}</w:tblGrid>${filas.map((f, k) => `<w:tr><w:trPr><w:cantSplit/>${cabeza && !k ? "<w:tblHeader/>" : ""}</w:trPr>${f.map((x, i) => `<w:tc><w:tcPr><w:tcW w:w="${anchos[i]}" w:type="dxa"/>${relleno(k, i)}</w:tcPr>${unida(String(x).startsWith("<w:p>") ? String(x) : p(r(x, cabeza && !k ? { c: C.tinta3, s: 9 } : { s: 9.5 }), { despues: 0 }), k)}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`;
}
const cifra = (rotulo, valor, nota, grande) => p(r(rotulo, { c: C.tinta2, s: 9.5 }), { antes: grande ? 0 : 330, despues: 0 }) + p(r(valor, { b: 1, c: grande ? C.marca : C.tinta, s: grande ? 36 : 19 }), { despues: 0 }) + p(r(nota, { c: C.tinta2, s: 9 }), { despues: 0 });
const bloque = (t, x) => p(r(t, { b: 1, s: 8.5 }), { despues: 30 }) + p(r(x, { c: C.tinta2, s: 8.5 }), { despues: 0 });

/** Los cruces de pocas categorías van de dos en dos. Uno muy largo se parte, sin perder ninguna. */
export function repartirCruces(cruces) {
  const corto = (c) => c.filas.length <= CORTO && !enBarras(c), cortos = cruces.filter(corto), filas = [];
  for (let i = 0; i < cortos.length; i += 2) filas.push(cortos.slice(i, i + 2));
  for (const c of cruces.filter((x) => !corto(x))) for (const x of enPartes(c, enBarras(c) ? 12 : LARGO)) filas.push([x]);
  return filas;
}
/** Un cruce en partes parecidas de n categorías como máximo. */
export function enPartes(c, n) {
  const k = Math.ceil(c.filas.length / n), de = Math.ceil(c.filas.length / k);
  return Array.from({ length: k }, (_, i) => ({ ...c, nombre: k > 1 ? `${c.nombre}, ${i + 1} de ${k}` : c.nombre, filas: c.filas.slice(i * de, (i + 1) * de) }));
}
export const porBase = (m, c) => `${bases(c.filas.map((f) => [f.nombre, f.valores.map((v) => v.conDato).join(" y ")]), `Base por ${c.nombre.toLowerCase()}${m.dos ? `, ${m.primera.nombre.toLowerCase()} y ${m.ultima.nombre.toLowerCase()}` : ""}`)}.${enBarras(c) && m.meta !== null && !m.acumula ? ` Meta: ${m.metaTexto}.` : ""}`;
const NIVEL = { comparable: "Comparable: misma pregunta y mismas opciones en ambas mediciones.", reservas: "Comparable con reservas. Se explican en Limitaciones.", no: "No comparable. Se explica en Limitaciones." };
/** Cifras de la cabecera, la principal primero, y datos del pie de la página del indicador. */
export function resumenDe(m) {
  const u = m.ultima, a = m.primera, base = (x) => m.base(x, x.conDato === 1 ? m.uno : m.varios), nota = (x) => (m.unidadAparte ? `${m.unidadAparte}, ${base(x)}` : base(x));
  const pend = m.mediciones.filter((x) => x.pendientes).map((x) => `${x.nombre}: ${loQueFalta(x)}, ${m.rangoTexto(x)}.`).join(" ") || "Ninguno.";
  return { cifras: [[u.nombre, m.pc(u.cifra), nota(u)], ...(m.dos ? [[a.nombre, m.pc(a.cifra), base(a)]] : []), ...(m.cambio === null ? [] : [["Cambio", signo(m.cambio), m.notaCambio]]), ...(m.meta === null ? [] : [[m.baja ? "Meta, como máximo" : "Meta, al menos", m.acumula ? m.pc(m.meta) : m.metaTexto.replace(/ o (más|menos)$/, ""), m.estadoMeta]])],
    pie: [["Cuenta", m.cuenta], ["Registros sin resolver", pend], ...(m.comparacion ? [["Comparación", NIVEL[m.comparacion.nivel]]] : [])] };
}

/** Lista de gráficos de un documento y la función que los dibuja y los apunta en ella. */
export function lienzo() {
  const graficos = [];
  const grafico = (g, alto, texto, ancho = 17) => { graficos.push(g); const n = graficos.length; return `<w:p><w:pPr><w:keepNext/><w:spacing w:after="60"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${Math.round(ancho * 360000)}" cy="${Math.round(alto * 360000)}"/><wp:docPr id="${n}" name="Gráfico ${n}" descr="${esc(texto)}"/><wp:cNvGraphicFramePr/>${marcoGrafico(`rIdG${n}`)}</wp:inline></w:drawing></w:r></w:p>`; };
  return { graficos, grafico };
}
/** Lugar de un texto que escribe el equipo. */
export const pendiente = (nombre) => `<w:p><w:r><w:rPr><w:color w:val="${C.tinta2}"/><w:shd w:val="clear" w:color="auto" w:fill="F7ECCB"/></w:rPr><w:t>[Pendiente: ${esc(nombre)}]</w:t></w:r></w:p>`;
/** El texto del equipo en párrafos, o la señal de que falta. */
export const textoDelEquipo = (t, nombre) => (t ? t.split(/\n+/).map((x) => p(r(x))).join("") : pendiente(nombre));
/** Cifra principal y las que la acompañan, en una fila. */
export const bloqueDeCifras = (cifras) => { const resto = cifras.length - 1; return tabla([ANCHO - resto * 2150, ...Array(resto).fill(2150)], [cifras.map((x, i) => cifra(...x, !i))], { lineas: 0, alto: 0 }); };

/** Piezas comunes de los documentos. Los gráficos de todos los indicadores se apuntan en la misma lista. */
function piezas(M) {
  const { graficos, grafico } = lienzo();
  const equipo = (id) => textoDelEquipo(M.textos[id], TEXTOS.find((x) => x.id === id).nombre.toLowerCase());
  const muestra = (c) => r("\u25CF ", { c, s: 9 }), chico = (t) => p(r(t, { c: C.tinta3, s: 8.5 }));
  /** Las piezas de un indicador. */
  const de = (m) => {
    const nombres = m.dos ? [m.primera.nombre, m.ultima.nombre] : [m.primera.nombre], { cifras, pie } = resumenDe(m), meta = `Meta ${m.metaTexto}`, pieDatos = pie.map((x) => bloque(...x));
    // Con una sola medición no hay series que distinguir
    const metaG = m.acumula ? null : m.meta, leyenda = !m.dos && metaG === null ? "" : p([...(m.dos ? [muestra(C.base), r(`${nombres[0]}    `, { c: C.tinta2, s: 9 }), muestra(C.marca), r(`${nombres.at(-1)}    `, { c: C.tinta2, s: 9 })] : []), ...(metaG === null ? [] : [r(`- - -  ${meta}`, { c: C.tinta2, s: 9 })])].join(""), { antes: 240, despues: 0, junto: 1 });
    // El gráfico por periodo lleva su propia leyenda: en lo que se acumula, lo nuevo y lo que ya había
    const porPeriodo = () => { const claves = clavesDePeriodos(m); return h2(tituloDePeriodos(m.periodos)) + (claves.length || m.meta !== null ? p([...claves.map(([n, c]) => muestra(c) + r(`${n}    `, { c: C.tinta2, s: 9 })), ...(m.meta === null ? [] : [r(`- - -  ${meta}`, { c: C.tinta2, s: 9 })])].join(""), { despues: 0, junto: 1 }) : "") + grafico(graficoPeriodos(m.periodos, m.meta, 9, m.escalaDePeriodos), 4.4, periodosLeidos(m)) + (m.acumula || M.periodos.length ? "" : chico(basesDePeriodos(m))); };
    const cruce = (c, ancho) => h2(c.nombre) + grafico(graficoCruce(c, nombres, m).g, graficoCruce(c, nombres, m).cm, `${c.nombre}. ${c.filas.map((f) => `${f.nombre}: ${f.valores.map((v) => m.pc(v.cifra)).join(" y ")}`).join("; ")}`, ancho) + chico(porBase(m, c));
    return { nombres, leyenda, filasDeCruces: repartirCruces(m.cruces), cruce, cabecera: () => bloqueDeCifras(cifras), comentario: () => textoDelEquipo(m.comentario, "comentario del resultado"),
      evolucion: () => (m.periodos ? porPeriodo() : m.mediciones.length < 3 ? "" : h2("Evolución") + grafico(graficoEvolucion(m.mediciones, m.meta, m.cambio !== null, 9, m.escala), 4, m.mediciones.map((x) => `${x.nombre}: ${m.pc(x.cifra)}`).join("; ")) + chico(`Base: ${m.mediciones.map((x) => `${x.nombre.toLowerCase()}, ${x.conDato}`).join("; ")}.${m.meta === null ? "" : ` Línea discontinua: meta de ${m.metaTexto}.`}`)),
      respuestas: () => preguntasSinRepetir(M, m).nuevas.map((q) => h2(q.pregunta) + grafico(graficoPregunta(q).g, graficoPregunta(q).cm, q.distribucion.map((d) => `${d.nombre}: ${d.partes.map((x) => `${x.rotulo}, ${pc(x.pct)}`).join("; ")}`).join(". ")) + chico(notaPregunta(q, m.varios))).join("") + (preguntasSinRepetir(M, m).nota && chico(preguntasSinRepetir(M, m).nota)),
      fuentes: () => (m.porFuente.length ? h2("Efecto de cada fuente en la cifra") + tabla([3638, 1400, 1700, 1500, 1400], filasPorFuente(m), { cabeza: 1 }) + (soloRepite(m) ? p(r(NOTA_FUENTES, { c: C.tinta2, s: 9.5 })) : "") : ""),
      pasos: () => (m.pasos ? h2("Registros en cada paso de la cuenta") + tabla([ANCHO - 1500 * m.pasos.mediciones.length, ...m.pasos.mediciones.map(() => 1500)], [["Paso", ...m.pasos.mediciones], ...m.pasos.filas], { cabeza: 1 }) : ""),
      pie: () => tabla(Array(pieDatos.length).fill(Math.floor(ANCHO / pieDatos.length)), [pieDatos], { lineas: 0, fondo: C.suave, margen: 160, alto: 140 }) };
  };
  return { graficos, grafico, equipo, chico, de };
}
/** Filas de la tabla de indicadores: cifra y base de cada medición, cambio y meta. La primera es la cabecera. Cada celda lleva su detalle en otra línea. */
const conDatoEn = (M) => MEDICIONES.flatMap((x) => M.indicadores.flatMap((m) => m.mediciones.filter((y) => y.id === x.id)).slice(0, 1));
/** Con más de cuatro mediciones los títulos no caben: van la primera y las dos últimas, y una nota dice dónde están las demás. */
export const notaDeOmitidas = (M) => { const l = conDatoEn(M); return l.length > 4 ? `La tabla lleva la primera medición y las dos últimas. ${enLista(l.slice(1, -2).map((x) => x.nombre))} ${l.length > 5 ? "están" : "está"} en la evolución de cada indicador.` : ""; };
export function filasDeSeguimiento(M) {
  const todas = conDatoEn(M), ids = todas.length > 4 ? [todas[0], ...todas.slice(-2)] : todas, dos = ids.length > 1;
  return [["Indicador", ...ids.map((x) => x.nombre), ...(dos ? [M.indicadores.every((m) => m.pct) ? "Cambio, en puntos" : "Cambio"] : []), "Meta"], ...M.indicadores.map((m) => [m.indicador + (m.unidadAparte ? `\n${m.unidadAparte}` : ""), ...ids.map((x) => { const v = m.mediciones.find((y) => y.id === x.id); return v ? `${m.pc(v.cifra)}\n${m.base(v)}` : "Sin dato"; }), ...(dos ? [m.cambio === null ? (m.dos ? "No comparable" : "") : signo(m.cambio)] : []), m.metaTexto + (m.estadoMeta ? `\n${m.estadoMeta}` : "")])];
}
export const NOTA_AVANCE = "Avance hacia la meta: cambio logrado entre la primera y la última medición, dividido entre el cambio que pedía la meta.", hayAvance = (M) => M.indicadores.some((m) => m.avance > 0 && m.avance < 100);
function seguimientoDe(M, conNotas = true) {
  const conAvance = conNotas && hayAvance(M);
  const [cab, ...filas] = filasDeSeguimiento(M), n = cab.length - 1, k = Math.max(1200, Math.floor(6000 / n)), celda = (t, i) => { const [a, ...b] = t.split("\n"); return p(r(a, { b: i < cab.length - 1 - (cab.length > 3 ? 1 : 0), s: 9.5 }), { despues: 0 }) + b.map((x) => p(r(x, { c: C.tinta3, s: 8.5 }), { despues: 0 })).join(""); };
  return tabla([ANCHO - k * n, ...Array(n).fill(k)], [cab, ...filas.map((f) => f.map(celda))], { cabeza: 1 }) + (notaDeOmitidas(M) ? p(r(notaDeOmitidas(M), { c: C.tinta2, s: 9.5 }), { antes: 120 }) : "") + (conAvance ? p(r(NOTA_AVANCE, { c: C.tinta2, s: 9.5 }), { antes: 120 }) : "") + (conNotas && notaDeRedondeo(M) ? p(r(notaDeRedondeo(M), { c: C.tinta2, s: 9.5 }), { antes: conAvance ? 0 : 120 }) : "");
}
/** Cifras de los indicadores que responden una pregunta de evaluación. null si no hay ninguno. */
export const cifrasDePregunta = (M, q) => (q.van.length ? { ...M, indicadores: M.indicadores.filter((m) => q.van.includes(m.id)) } : null);
export const tituloDePregunta = (q) => `${q.numero}. ${q.texto}`, criterioDe = (q) => (q.criterio ? `Criterio: ${q.criterio.toLowerCase()}` : "");
const referenciasDe = (M, titulo = h2) => (M.referencias?.length ? [titulo("Valores de referencia"), tabla([2938, 1900, 1200, 1400, 2200], filasDeReferencias(M.referencias), { cabeza: 1 }), p(r(NOTA_REFERENCIA, { c: C.tinta2, s: 9.5 }), { antes: 120 })] : []);
const recomendacionesDe = (M) => { const t = tablaDeRecomendaciones(M.recomendaciones); if (!t) return [textoDelEquipo(M.textos.recomendaciones, "recomendaciones")]; const k = t.anchos.map((x) => Math.floor((ANCHO * x) / 100)); return [...(M.textos.recomendaciones ? [textoDelEquipo(M.textos.recomendaciones)] : []), tabla(k, t.filas.map((f, i) => (i ? f.map((x) => x.split("\n").map((y) => p(r(y, { s: 9.5 }), { despues: 20 })).join("")) : f)), { cabeza: 1 })]; };
const evaluacionDe = (M) => (M.evaluacion?.length ? [nuevaPagina("Preguntas de evaluación"), ...M.evaluacion.flatMap((q) => [h2(tituloDePregunta(q)), ...(q.criterio ? [p(r(criterioDe(q), { c: C.tinta2, s: 9.5 }), { junto: 1 })] : []), ...(q.van.length ? [seguimientoDe(cifrasDePregunta(M, q), false), p(r("", { s: 4 }), { despues: 0 })] : []), ...(q.nota ? [p(r(q.nota, { c: C.tinta2, s: 9.5 }))] : []), textoDelEquipo(q.respuesta, "respuesta")])] : []);
/** Celda con el dato y, tras un salto de línea, su detalle en gris. */
export const conDetalle = (x, b) => { const [a, ...mas] = String(x).split("\n"); return p(r(a, { b, s: 9.5 }), { despues: 0 }) + mas.map((y) => p(r(y, { c: C.tinta2, s: 8.5 }), { despues: 0 })).join(""); }, detalladas = ([cab, ...l]) => [cab, ...l.map((f) => f.map((x, c) => conDetalle(x, c === 0)))];
const panoramaDe = (M) => [...M.periodos, ...M.panorama].flatMap((P) => [h1(tituloDePanorama(P)), ...tablasDePanorama(P).flatMap((t, j) => {
  const n = t.filas[0].length - 1, k = Math.min(t.filas[0][0] === "Indicador" ? 1700 : ANCHO, Math.floor((ANCHO - (n > 5 ? 2600 : 2200)) / n));
  return [...(j ? [p("", { despues: 60 })] : []), tabla([ANCHO - k * n, ...Array(n).fill(k)], [t.filas[0], ...t.filas.slice(1).map((f, q) => f.map((x, c) => conDetalle(x, t.fuerte(q + 1, c))))], { cabeza: 1, margen: 90, fondo: (q, c) => t.fondo(q, c) })];
}), p(r(notaDePanorama(P), { c: C.tinta2, s: 9 }), { antes: 120 })]);
const filaDe = (d, i) => { const f = d.filasDeCruces[i]; return f.length > 1 ? tabla([ANCHO / 2, ANCHO / 2], [f.map((c) => d.cruce(c, 8.1))], { lineas: 0, alto: 0 }) + p(r("", { s: 2 }), { despues: 0 }) : d.cruce(f[0], 17); };
export const nuevaPagina = (t) => `<w:p><w:pPr><w:pStyle w:val="Ttulo1"/><w:pageBreakBefore/><w:spacing w:before="0"/></w:pPr>${r(t)}</w:p>`;

const DECISIONES = 10; // las que más mueven la cifra
export const textoDecisiones = ({ varias, decisiones: { conEfecto, total } }) => `${total === 1 ? "La única decisión sobre la respuesta mueve la cifra" : varias ? `${conEfecto.length} de ${total} efectos de las decisiones mueven una cifra. Una decisión puede afectar a varios indicadores` : `${conEfecto.length} de ${total} decisiones sobre la respuesta ${conEfecto.length === 1 ? "mueve" : "mueven"} la cifra`}${conEfecto.length > DECISIONES ? `. Se muestran las ${DECISIONES} de mayor efecto` : ""}. La última columna es la cifra que habría si la decisión hubiera sido otra, de una en una.`;
/** Cambio de cada grupo y diferencia entre ambos cambios. */
export function filasDeGrupos(m) {
  const par = (x) => (x.cifra === null ? "Sin dato" : `${m.pc(x.cifra)}\n${m.base(x)}`), rango = (c) => (c.minimo === null ? "Sin poder acotarlo" : Math.abs(c.maximo - c.minimo) < 0.05 ? "No falta ningún dato" : `De ${signo(c.minimo)} a ${signo(c.maximo)}`);
  return m.grupos.filas.map((g) => [g.nombre, par(g.antes), par(g.despues), g.cambio ? signo(g.cambio.valor) : "Sin dato", g.cambio ? rango(g.cambio) : ""]);
}
export function textoGrupos(m) {
  const { filas: [x, y], entre } = m.grupos;
  return entre ? `El cambio de "${x.nombre}" menos el de "${y.nombre}" es de ${signo(entre.valor)}${m.notaCambio && ` ${m.notaCambio}`}. ${entre.minimo === null ? "Con los datos que faltan, no se puede acotar. " : Math.abs(entre.maximo - entre.minimo) < 0.05 ? "" : `Con los datos que faltan, estaría entre ${signo(entre.minimo)} y ${signo(entre.maximo)}. `}${entre.intervalo ? `Su intervalo de confianza de 95\u00a0% va de ${signo(entre.intervalo[0])} a ${signo(entre.intervalo[1])}${entre.intervalo[0] <= 0 && entre.intervalo[1] >= 0 ? ". Como incluye el cero, la diferencia puede deberse a la muestra" : ""}. ` : ""}Esta diferencia describe los datos y no demuestra qué la causó.` : "";
}
const gruposDe = (m, nombres) => (m.grupos ? [h2("Comparación entre grupos"), tabla([2838, 1700, 1700, 1500, 1900], [["Grupo", ...nombres, m.pct ? "Cambio, en puntos" : "Cambio", "Rango del cambio"], ...filasDeGrupos(m)], { cabeza: 1 }), ...(textoGrupos(m) ? [p(r(textoGrupos(m), { s: 9.5, c: C.tinta2 }), { antes: 120 })] : [])] : []);

/** Con varios indicadores, el cambio de cada grupo en una sola tabla y, con dos grupos, su diferencia. null si no hay grupos o son más de cuatro. La primera fila es la cabecera. */
export function cambioPorGrupo(M) {
  const con = M.varias ? M.indicadores.filter((m) => m.grupos) : [], nombres = [...new Set(con.flatMap((m) => m.grupos.filas.map((g) => g.nombre)))]; if (!con.length || nombres.length > 4) return null;
  const dos = nombres.length === 2, celda = (m, n) => { const g = m.grupos.filas.find((x) => x.nombre === n); return g?.cambio ? `${signo(g.cambio.valor)}\n${m.pc(g.antes.cifra)} a ${m.pc(g.despues.cifra)}` : "Sin dato"; };
  const diferencia = ({ grupos: { entre: x } }) => (!x ? "Sin dato" : `${signo(x.valor)}\n${x.minimo === null ? "Sin poder acotar" : x.maximo - x.minimo < 0.05 ? "No falta ningún dato" : `De ${signo(x.minimo)} a ${signo(x.maximo)}`}${x.intervalo ? `\nIntervalo: ${signo(x.intervalo[0])} a ${signo(x.intervalo[1])}` : ""}`);
  return { filas: [["Indicador", ...nombres, ...(dos ? ["Diferencia"] : [])], ...con.map((m) => [m.indicador + (m.unidad ? `\n${m.unidad}` : ""), ...nombres.map((n) => celda(m, n)), ...(dos ? [diferencia(m)] : [])])],
    nota: `Cambio entre ${con[0].primera.nombre.toLowerCase()} y ${con[0].ultima.nombre.toLowerCase()}${con.some((m) => m.pct) ? ", en puntos si el indicador es un porcentaje" : ""}.${dos ? ` La diferencia es el cambio de "${nombres[0]}" menos el de "${nombres[1]}", y debajo ${con.some((m) => m.grupos.entre?.intervalo) ? "van su rango con los datos que faltan y su intervalo de confianza de 95\u00a0%. Si el intervalo incluye el cero, la diferencia puede deberse a la muestra" : "va su rango con los datos que faltan"}. Describe los datos y no demuestra qué la causó.` : ""}` };
}
export const TITULO_CAMBIO = "Cambio por grupo";
/** Con varios indicadores, entre qué valores quedaría cada cifra al completar sus datos. null si no falta ninguno o hay más de cuatro mediciones. La primera fila es la cabecera. */
export function rangosPorCompletar(M) {
  const L = M.indicadores.filter((m) => m.porCompletar.some(Boolean)), medidas = [...new Set(M.indicadores.flatMap((m) => m.mediciones.map((x) => x.nombre)))]; if (!M.varias || !L.length || medidas.length > 4) return null;
  return [["Indicador", ...medidas], ...L.map((m) => [m.indicador, ...medidas.map((n) => { const k = m.mediciones.findIndex((x) => x.nombre === n), x = m.porCompletar[k]; return k < 0 ? "Sin dato" : x ? `${x.rango}\n${x.falta}` : `${m.pc(m.mediciones[k].cifra)}\nCompleta`; })])];
}
export const TITULO_RANGOS = "Rango de cada cifra con los datos por completar", NOTA_RANGOS = "Una cifra quedaría dentro de su rango al completar esos datos. No es un margen de error de la muestra.";
const rangosDe = (M) => { const f = rangosPorCompletar(M), n = f && f[0].length - 1, k = f && Math.min(2100, Math.floor(6800 / n)); return f ? [h2(TITULO_RANGOS), tabla([ANCHO - k * n, ...Array(n).fill(k)], detalladas(f), { cabeza: 1 }), p(r(NOTA_RANGOS, { c: C.tinta2, s: 9.5 }), { antes: 120 })] : []; };
const cambioDe = (M, h = h1) => { const x = cambioPorGrupo(M), n = x && x.filas[0].length - 1, k = x && Math.min(2100, Math.floor(6800 / n)); return x ? [h(TITULO_CAMBIO), tabla([ANCHO - k * n, ...Array(n).fill(k)], detalladas(x.filas), { cabeza: 1 }), p(r(x.nota, { c: C.tinta2, s: 9.5 }), { antes: 120 })] : []; };

/**
 * Tablas de los casos que están en ambas mediciones: cuántos cambiaron y la cifra solo con ellos. La primera fila es la cabecera.
 * Si la cifra es la misma con todos los registros, la segunda tabla repetiría dos filas iguales: va null y se dice en las notas.
 */
export function filasDeMismos(m, nombres) {
  const { casos, solos, cifras: [a, b] } = m.mismos, cifras = [a, b], iguales = casos && ["antes", "despues"].every((k) => a[k].cifra === b[k].cifra && m.base(a[k]) === m.base(b[k])), par = (x) => (x.cifra === null ? "Sin dato" : `${m.pc(x.cifra)}\n${m.base(x)}`);
  return { casos: casos && [["Grupo", ...casos.casillas, "Total"], ...casos.filas.map((f) => [f.nombre, ...f.valores, f.total])], notas: iguales ? [...solos, "La cifra es la misma con todos los registros."] : solos, cifras: iguales ? null : [["Registros", ...nombres, m.pct ? "Cambio, en puntos" : "Cambio"], ...cifras.map((f) => [f.nombre, par(f.antes), par(f.despues), f.cambio === null ? "Sin dato" : signo(f.cambio)])] };
}
const signo2 = (x) => `${x > 0.004 ? "+" : x < -0.004 ? "\u2212" : ""}${Math.abs(x).toFixed(2)}`, GRUPOS = 5; // más grupos no caben en una hoja
export const NOTA_INICIO = "La diferencia estandarizada divide la diferencia entre la desviación estándar de los grupos. Permite comparar características con unidades distintas y no es una prueba de significancia.";
/** Tablas de los grupos en la primera medición y de los casos perdidos. La primera fila es la cabecera. */
export function filasDeInicio(x, uno, varios) {
  const dos = x.grupos.length === 2, cifra = (f, c, g) => (c.cifra === null ? "Sin dato" : `${redondear(c.cifra, 1).toFixed(1)}${f.pct ? "\u00a0%" : ""}${c.n === g.n ? "" : `\n${c.n} con dato`}`);
  return {
    grupos: x.grupos.length && x.grupos.length <= GRUPOS ? [["Característica", ...x.grupos.map((g) => `${g.nombre}\n${g.n} ${g.n === 1 ? uno : varios}`), ...(dos ? ["Diferencia", "Diferencia estandarizada"] : [])],
      ...x.filas.map((f) => [`${f.nombre}${f.categoria ? `: ${f.categoria}` : ""}${!f.pct ? `\nPromedio${f.unidad ? `, en ${f.unidad}` : ""}` : ""}`, ...f.celdas.map((c, i) => cifra(f, c, x.grupos[i])), ...(dos ? [f.diferencia === null ? "Sin dato" : signo(f.diferencia), f.estandarizada === null ? "No se calcula" : signo2(f.estandarizada)] : [])])] : null,
    perdidos: x.perdidos && [["Grupo", x.medicion, `Siguen en ${x.despues.toLowerCase()}`, "Perdidos", "Porcentaje perdido"], ...x.perdidos.map((f) => [f.nombre, f.antes, f.siguen, f.perdidos, `${redondear(f.tasa, 1).toFixed(1)}\u00a0%`])],
  };
}
export const tituloDeInicio = (x) => `Grupos en ${x.medicion.toLowerCase()}`;
export const tituloDePerdidos = (x, varios) => `${mayuscula(varios)} de ${x.medicion.toLowerCase()} sin ${x.despues.toLowerCase()}`;
function inicioDe(M) {
  if (!M.inicio) return [];
  const { grupos, perdidos } = filasDeInicio(M.inicio, M.uno, M.varios), k = grupos && Math.floor(6200 / (grupos[0].length - 1));
  // La tabla corta va primero: al final quedaba sola en una página
  const abre = M.panorama.length || M.periodos.length || !grupos ? h1 : nuevaPagina;
  return [...(perdidos ? [abre(tituloDePerdidos(M.inicio, M.varios)), tabla([3638, 1500, 1500, 1500, 1500], perdidos, { cabeza: 1 })] : []),
    ...(grupos ? [(perdidos ? h1 : abre)(tituloDeInicio(M.inicio)), tabla([ANCHO - k * (grupos[0].length - 1), ...Array(grupos[0].length - 1).fill(k)], grupos, { cabeza: 1, alto: 45, juntas: 18 }), ...(M.inicio.grupos.length === 2 ? [p(r(NOTA_INICIO, { c: C.tinta2, s: 9.5 }), { antes: 120 })] : [])] : [])];
}
export const NOTAS_CUALITATIVAS = "Notas cualitativas";
export const tituloDeMismos = (m) => `${mayuscula(m.varios)} en ambas mediciones: ${m.mismos.n}`;
function mismosDe(m, nombres) {
  if (!m.mismos) return [];
  const { casos, cifras, notas } = filasDeMismos(m, nombres), k = casos && Math.floor(7400 / (casos[0].length - 1));
  return [h2(tituloDeMismos(m)), ...(casos ? [tabla([ANCHO - k * (casos[0].length - 1), ...Array(casos[0].length - 1).fill(k)], casos, { cabeza: 1 })] : []), ...(casos && cifras ? [p("", { despues: 60 }), "<!--tabla:Cifras-->"] : []), ...(cifras ? [tabla([3938, 1900, 1900, 1900], cifras, { cabeza: 1 })] : []), ...notas.map((t, i) => p(r(t, { s: 9.5, c: C.tinta2 }), { antes: i ? 0 : 120 }))];
}

/** Qué aportó cada fuente. En el estándar, por revisar, sin dato y repetidos suman los registros recibidos. La primera fila es la cabecera y, con varias fuentes, la última es el total. */
export function filasDeFuentes(M) {
  const K = ["registros", "conDato", "porRevisar", "sinDato", "repetidos"];
  return [["Fuente", "Medición", "Registros", "En el estándar", "Por revisar", "Sin dato", "Repetidos"], ...M.fuentes.map((f) => [`${f.nombre}\n${f.fijos.length ? `${f.fijos.join(". ")}\n` : ""}${f.responsable ? `${f.responsable}. ` : ""}Carga: ${fecha(f.cargada)}`, f.medicion, ...K.map((k) => f[k])]), ...(M.fuentes.length > 1 ? [["Total", "", ...K.map((k) => M.fuentes.reduce((n, f) => n + f[k], 0))]] : [])];
}
/** Si los datos de cada medición quedaron fijados y, si se abrieron después, cuándo y por qué. Una oración por paso. */
export const fijadosEnTexto = (M) => M.fijados.map(({ medicion, pasos }) => `${medicion}: ${pasos.map((x, i) => (x.accion === "fijar"
  ? `${i ? "Se volvieron a fijar" : "los datos se fijaron"} el ${fecha(x.fecha)}, con ${x.registros} ${x.registros === 1 ? "registro" : "registros"} y ${x.pendientes ? `${x.pendientes} ${x.pendientes === 1 ? "dato" : "datos"} por revisar` : "ningún dato por revisar"}.`
  : `Se abrieron el ${fecha(x.fecha)}. Motivo: ${x.motivo.replace(/\.(?=\uE001?$)/, "")}.`)).join(" ")}`);
const fuentesDe = (m) => {
  const filas = filasDeFuentes(m), fuerte = (t) => p(r(String(t), { b: 1, s: 9.5 }), { despues: 0 });
  return tabla([3138, 1300, 1040, 1040, 1040, 1040, 1040], filas.map((f, i) => (m.fuentes.length > 1 && i === filas.length - 1 ? f.map(fuerte) : f)), { cabeza: 1 }) + (m.uniones ? p(r(m.uniones, { c: C.tinta2, s: 9.5 }), { antes: 120 }) : "")
    + (m.fijados.length ? h2("Datos fijados") + fijadosEnTexto(m).map((t) => p(t, { lista: 1 })).join("") : "")
    + (m.porRecibir.length ? h2("Fuentes por recibir") + tabla([3738, 1900, 2000, 2000], [["Fuente", "Medición", "Responsable", "Fecha límite"], ...m.porRecibir.map((q) => [q.nombre, q.medicion, q.responsable, q.limite ? `${fecha(q.limite)}${q.vencida ? "\nVencida" : ""}` : "Sin fecha"])], { cabeza: 1 }) : "");
};

/** Cada cifra con su intervalo de confianza, en las mediciones de la tabla de resumen. La primera fila es la cabecera. */
export function filasDeMuestreo(M) {
  const todas = conDatoEn(M), ids = todas.length > 4 ? [todas[0], ...todas.slice(-2)] : todas;
  const hay = M.indicadores.some((m) => m.intervaloCambio);
  return [["Indicador", ...ids.map((x) => x.nombre), ...(hay ? ["Cambio"] : [])], ...M.indicadores.filter((m) => m.mediciones.some((x) => x.intervalo)).map((m) => [m.indicador, ...ids.map((x) => { const v = m.mediciones.find((y) => y.id === x.id); return !v ? "Sin dato" : v.intervalo ? `${intervaloEnTexto(m, v)}\nCifra: ${m.pc(v.cifra)}` : "Un solo caso"; }), ...(hay ? [m.intervaloCambio ? `${intervaloDelCambioEnTexto(m)}\nCambio: ${signo(m.cambio)}` : "No se calcula"] : [])])];
}
const muestreoDe = (M) => { const f = filasDeMuestreo(M), n = f[0].length - 1, k = Math.floor(Math.min(2400 * n, 6400) / n); return tabla([ANCHO - k * n, ...Array(n).fill(k)], f, { cabeza: 1 }) + p(r(M.muestreo.nota, { c: C.tinta2, s: 9.5 }), { antes: 120 }); };

/** Gráfico con todos los indicadores en porcentaje, en el informe y en el resumen. */
const EN_BARRAS = 8; // con más, los nombres dejan de caber junto a sus barras
export const piezasDeBarras = (b) => { const n = Math.ceil(b.filas.length / EN_BARRAS), por = Math.ceil(b.filas.length / n); return Array.from({ length: n }, (_, i) => piezaDeBarras({ ...b, filas: b.filas.slice(i * por, (i + 1) * por) })); };
const piezaDeBarras = (b) => ({ g: graficoBarras(b.filas, "Indicador", b.series), cm: 1.2 + b.filas.length * (b.series.length > 1 ? 1.5 : 0.9), px: 45 + b.filas.length * (b.series.length > 1 ? 57 : 34), texto: b.filas.map((f) => `${f[0]}: ${f.slice(1).map(pc).join(" y ")}`).join("; ") });
const barrasEn = (d, b) => { if (!b) return []; return [h2("Indicadores en porcentaje"), ...piezasDeBarras(b).map((x) => d.grafico(x.g, x.cm, x.texto)), d.chico(b.nota)]; };

/** Tabla con el resultado principal de cada pregunta. */
const principalesDe = (M) => { const f = filasDePreguntas(M), n = f[0].length - 1, k = n > 2 ? 2000 : 0, anchos = f[0].at(-1) === "Con dato" ? [4938, 3500, 1200] : [ANCHO - (k || 2800) * n, ...Array(n).fill(k || 2800)]; return tabla(anchos, detalladas(f), { cabeza: 1 }); };
/** Una pregunta: qué se respondió, su gráfico, las respuestas por cada cruce y el comentario del equipo, si lo hay. */
const deSuEvolucion = (d, q) => { const x = evolucionDelInforme(q); return x ? [p(r(x.titulo, { b: 1, s: 9.5 }), { antes: 160, despues: 60, junto: 1 }), d.grafico(x.g, x.cm, x.texto), d.chico(x.nota)] : []; };
const dePregunta = (d, M, q) => [h2(q.pregunta), ...(q.oraciones.length ? [p(r(q.oraciones.join(" ")), { junto: 1 })] : []), ...graficosDePregunta(q).map((x) => d.grafico(x.g, x.cm, x.texto)), d.chico([baseDePregunta(q, M.varios), ...q.notas].join(" ")), ...deSuEvolucion(d, q),
  ...q.grupos.flatMap((g) => { const t = p(r(tituloSeparado(g), { b: 1, s: 9.5 }), { antes: 160, despues: 60, junto: 1 }); if (g.dist) { const x = graficoSeparado(g); return [t, d.grafico(x.g, x.cm, x.texto), d.chico(notaSeparada(g))]; }
    return [...tablasSeparadas(g).flatMap((f, i) => { const n = f[0].length - 1, k = Math.min(1500, Math.floor(6400 / n)); return [i ? p("", { despues: 60 }) : t, `<!--tabla:${esc(tituloSeparado(g))}-->${tabla([ANCHO - k * n, ...Array(n).fill(k)], f, { cabeza: 1, alto: 60, juntas: 16 })}`]; }), p(r(g.nota, { c: C.tinta3, s: 8.5 }), { antes: 80 })]; }),
  ...(q.comentario ? [textoDelEquipo(q.comentario)] : [])].join("");
const preguntasDe = (d, M) => (M.solas.length ? [nuevaPagina(tituloDePreguntas(M)), ...M.solas.map((q) => dePregunta(d, M, q))] : []);

/** @param M objeto de informe() @param hoy fecha AAAA-MM-DD @returns Uint8Array */
/** Indicadores de la portada. Si no caben, su cantidad. */
/** Respuestas abiertas que eligió el equipo, con cuántas personas respondieron. */
const abiertasDe = (M) => (M.abiertas.length ? [h1(TITULO_ABIERTAS), ...M.abiertas.flatMap((q) => [h2(q.pregunta), p(r(q.respondieron.join(" ")), { junto: q.citas.length ? 1 : 0 }),
  ...q.citas.map((c) => p(r(entreComillas(c.texto)) + (c.medicion ? r(`  ${c.medicion}`, { c: C.tinta2, s: 9.5 }) : ""), { sangria: 284 })), p(r([q.nota, q.anexo.length ? EN_ANEXO : ""].filter(Boolean).join(" "), { c: C.tinta2, s: 9.5 }), { antes: 80 })])] : []);
const anexoDeAbiertas = (M) => { const l = M.abiertas.filter((q) => q.anexo.length); return l.length ? [nuevaPagina(ANEXO_ABIERTAS), p(r(NOTA_ANEXO_ABIERTAS, { c: C.tinta2, s: 9.5 })), ...l.flatMap((q) => [h2(q.pregunta), ...q.anexo.flatMap((x) => [...(x.medicion ? [p(r(x.medicion, { b: 1 }), { junto: 1 })] : []), ...x.textos.map((t) => p(t, { lista: 1 }))])])] : []; };
export const cuantasPreguntas = (M) => `${M.solas.length} ${M.solas.length === 1 ? "pregunta" : "preguntas"}`;
export const enPortada = (M) => (!M.indicadores.length ? [cuantasPreguntas(M)] : M.indicadores.length > 8 ? [`${M.indicadores.length} indicadores`] : M.indicadores.map((m) => m.indicador));
export function escribirInforme(M, hoy) {
  const d = piezas(M), { equipo } = d, L = M.indicadores;
  const definicion = (m) => tabla([2200, ANCHO - 2200], m.definicion.map(([k, v]) => [p(r(k, { b: 1, s: 9.5 }), { despues: 0 }), k === "Definición" && m.fijadaEl ? `${v}, el ${fecha(m.fijadaEl)}` : v]));
  // Con varios indicadores, las tablas de detalle van en un anexo: la parte de cada uno queda con sus cifras, su comentario y sus límites
  const detalle = (m, x) => [...gruposDe(m, x.nombres), x.fuentes(), x.pasos(), ...mismosDe(m, x.nombres)];
  const paginas = L.map((m) => { const x = d.de(m); return [nuevaPagina(m.indicador), x.cabecera(), x.evolucion(), x.respuestas(), ...(m.cruces.length ? [x.leyenda] : []), ...x.filasDeCruces.map((_, i) => filaDe(x, i)), x.pie(), h2("Comentario"), x.comentario(), ...(M.varias && limitesAparte(m).length ? [h2("Límites de esta cifra"), ...limitesAparte(m).map((t) => p(t, { lista: 1 }))] : []), ...(M.varias ? [] : detalle(m, x)), ...(m.notas.length ? [h2(NOTAS_CUALITATIVAS), ...m.notas.flatMap((n) => [p(r(n.texto), { despues: 20, junto: 1 }), p(r(`${n.origen}. ${n.relacion}.`, { c: C.tinta2, s: 9.5 }))])] : []), ...(detalleEnAnexo(M, m) ? [p(r(detalleEnAnexo(M, m), { c: C.tinta2, s: 9.5 }), { antes: 160 })] : [])].join(""); });
  const anexos = L.filter((m) => detalleEnAnexo(M, m)).flatMap((m, i) => [(i ? h1 : nuevaPagina)(tituloDeAnexo(m)), ...detalle(m, d.de(m))]);
  const cuerpo = [
    logo(M, 7, 2.4, 0), p(r(M.tipo, { c: C.marca, b: 1, s: 12 }), { antes: M.aspecto.logo ? 2600 : 3600, despues: 120 }), p(r(M.estudio), { estilo: "Ttulo" }), ...enPortada(M).map((x, i, l) => p(r(x, { c: C.tinta2, s: M.varias ? 12 : 14 }), { despues: i === l.length - 1 ? 900 : 60 })),
    ...M.creditos.map((x) => p(r(x, { s: 11 }), { despues: 40 })), p(r(fecha(hoy), { c: C.tinta2, s: 11 })), ...(M.ejemplo ? [p(r("Datos inventados", { c: C.tinta2, s: 11 }))] : []), salto,
    INDICE, nuevaPagina("Resumen ejecutivo"), ...(M.varias ? [] : [p(M.oraciones.join(" "))]), L.length ? "<!--tabla:=Indicadores del estudio-->" + seguimientoDe(M) : `<!--tabla:=Resultado principal de cada pregunta-->${principalesDe(M)}`, ...barrasEn(d, barrasDe(M)), p(r("", { s: 4 }), { despues: 0 }), equipo("resumen"), ...referenciasDe(M),
    h1("Objetivos y alcance"), equipo("objetivos"), imagenesEn(M, "objetivos"),
    h1("Metodología"), h2("Ficha técnica"), definicion({ ...M, definicion: M.tecnica }), ...(filasDeDefinicion(M) ? [h2("Indicadores"), tabla([2500, 3738, 2400, 1000], detalladas(filasDeDefinicion(M)), { cabeza: 1 })] : []), ...(filasDeDefinicion(M) ? [] : L).flatMap((m) => [h2(M.varias ? m.indicador : "Indicador"), definicion(M.varias ? { ...m, definicion: m.definicion.slice(1) } : m)]),
    h2("Fuentes"), fuentesDe(M), h2("Muestra y trabajo de campo"), ...(M.seleccion ? [p(M.seleccion)] : []), equipo("campo"), imagenesEn(M, "campo"), ...(M.muestreo ? [h2("Error de muestreo"), muestreoDe(M)] : []),
    ...panoramaDe(M),
    ...inicioDe(M), ...cambioDe(M),
    ...paginas,
    ...preguntasDe(d, M),
    ...abiertasDe(M),
    ...evaluacionDe(M),
    ...(M.varias ? [nuevaPagina("Limitaciones"), p(r("Las que afectan a una sola cifra están en la página de su indicador.", { c: C.tinta2, s: 9.5 }))] : [h1("Limitaciones")]), ...(M.varias ? M.generales : M.limitaciones).map((x) => p(x, { lista: 1 })), equipo("limitaciones"),
    h1("Conclusiones"), equipo("conclusiones"), h1("Recomendaciones"), ...recomendacionesDe(M),
    ...(enLugar(M, "anexo").length ? [nuevaPagina("Anexo. Imágenes"), imagenesEn(M, "anexo")] : []),
    FIN_CUERPO, ...(M.variables.length ? [nuevaPagina("Anexo. Preguntas y valores"), tabla([1700, 2800, 2400, 2738], [["Variable", "Pregunta", "Valores", "Uso"], ...M.variables.map((v) => [v.nombre, v.pregunta, v.valores, v.uso])], { cabeza: 1 }),
    p(r("La base, el libro de códigos y el registro de decisiones están en el expediente en Excel.", { c: C.tinta2, s: 9.5 }), { antes: 160 })] : []),
    ...(M.completitud ? [h1("Anexo. Datos por pregunta"), p(r(M.completitud.nota), { junto: 1 }), tabla([ANCHO - 1900 * (M.completitud.filas[0].length - 1), ...M.completitud.filas[0].slice(1).map(() => 1900)], M.completitud.filas, { cabeza: 1 })] : []),
    ...anexoDeAbiertas(M),
    ...anexos,
    ...(M.informadas.length ? [h1("Anexo. Cifras informadas antes"), p(r(NOTA_INFORMADAS), { junto: 1 }), tabla([2700, 2300, 1100, 1100, 2438], tablaInformadas(M), { cabeza: 1 })] : []),
    ...(M.decisiones.conEfecto.length ? [h1("Anexo. Decisiones con efecto en la cifra"), p(r(textoDecisiones(M)), { junto: 1 }), tabla(M.varias ? [2938, 2200, 1700, 1100, 1700] : [1500, 2500, 2338, 1200, 2100], [[M.varias ? "Indicador" : "Medición", "Como llegó", "Se registró como", "Registros", "Cifra con otra respuesta"], ...masEfecto(M).map((x) => [M.varias ? `${x.indicador}\n${x.medicion}` : x.medicion, x.nombre + (x.fuente ? `\n${x.fuente}` : ""), x.elegido, x.registros, x.otra])], { cabeza: 1 })] : []),
  ].join("");
  return documento(M, cuerpo, d.graficos, true);
}
export const NOTA_INFORMADAS = "Cifras de este informe que difieren de la última vez que se informaron. Las causas se miden en el orden en que aparecen y suman la diferencia.";
export const tablaInformadas = (M) => [["Indicador", "Documento", "Informada", "Actual", "Causas del cambio"], ...M.informadas.map((x) => [`${x.indicador}\n${x.medicion}`, `${x.documento}\n${fecha(x.fecha)}`, x.antes, `${x.hoy}\n${x.cambio}`, x.causas.join("\n")])];
/** La cifra que daría cada fuente sola, la que quedaría sin ella y la diferencia. */
export const NOTA_FUENTES = "Una fuente sin cifra propia mueve el resultado cuando repite casos de otra fuente con una respuesta distinta.", soloRepite = (m) => m.porFuente.some((x) => x.propia === "Sin dato" && !/^(|0|0\.0)$/.test(x.mueve));
export const filasPorFuente = (m) => [["Fuente", "Medición", "Con ella sola", "Sin ella", "Diferencia"], ...m.porFuente.map((x) => [x.fuente, x.medicion, `${x.propia}\n${x.base}`, x.sin, x.mueve])];
/** Las decisiones que más mueven. Entre indicadores de unidad distinta, se compara cuánto mueven respecto de su cifra. */
export const masEfecto = (M) => [...M.decisiones.conEfecto].sort((a, b) => (M.varias ? b.mueve / Math.abs(b.cifra || 1) - a.mueve / Math.abs(a.cifra || 1) : b.mueve - a.mueve)).slice(0, DECISIONES);

/** Aviso de los cruces que no entran en el resumen. */
export function crucesAparte(m) {
  const van = (repartirCruces(m.cruces)[0] ?? []).map((c) => c.nombre.replace(/, 1 de \d+$/, "")), faltan = m.cruces.filter((c) => !van.includes(c.nombre) || c.filas.length > LARGO).map((c) => c.nombre.toLowerCase());
  return faltan.length ? `Los resultados completos por ${faltan.length > 1 ? `${faltan.slice(0, -1).join(", ")} y ${faltan.at(-1)}` : faltan[0]} están en el informe.` : "";
}
/** Definición de todos los indicadores en una tabla. Con pocos, cada uno tiene la suya y devuelve null. */
export function filasDeDefinicion(M) {
  if (M.indicadores.length <= 5) return null;
  return [["Indicador", "Cuenta", "Preguntas", "Meta"], ...M.indicadores.map((m) => { const de = Object.fromEntries(m.definicion), x = de["Definición"]; return [`${m.indicador}\n${m.fijadaEl ? `${x}, el ${fecha(m.fijadaEl)}` : x}`, de.Cuenta, de.Preguntas ?? de.Pregunta, de.Meta]; })];
}
/** Barras de los indicadores en porcentaje, en su primera y su última medición. */
export const barrasDe = (M) => { const l = M.indicadores.filter((m) => m.pct && m.mediciones.every((x) => x.cifra <= 100)), x = l.filter((m) => m.dos), n = x.length === l.length && l.every((m) => m.primera.id === l[0].primera.id && m.ultima.id === l[0].ultima.id) ? [l[0]?.primera.nombre, l[0]?.ultima.nombre] : ["Última medición"]; return l.length > 1 ? { filas: l.map((m) => [m.indicador, ...(n.length > 1 ? [m.primera.cifra] : []), m.ultima.cifra]), series: n, nota: `Porcentaje de ${M.varios} con dato. Base, en el mismo orden: ${n.map((x, k) => `${n.length > 1 ? `${x.toLowerCase()}, ` : ""}${l.map((m) => (n.length > 1 && !k ? m.primera : m.ultima).conDato).join(", ")}`).join("; ")}.` } : null; };
export const CON_GRAFICO = 6; // preguntas que el resumen muestra con su gráfico. Con más, van solo en la tabla
/** Resumen breve: las cifras en una página y, en la siguiente, método, límites y textos del equipo. */
export function escribirResumen(M, hoy) {
  const d = piezas(M), registros = M.fuentes.reduce((n, f) => n + f.registros, 0), n1 = (n, x, y) => `${n} ${n === 1 ? x : y}`, uno = M.indicadores[0], x = uno && d.de(uno), otros = M.varias || !uno ? "" : crucesAparte(uno), barras = barrasDe(M);
  const fuentes = `${M.fuentes.length === 1 ? "Se usó" : "Se usaron"} ${n1(M.fuentes.length, "fuente", "fuentes")} con ${n1(registros, "registro", "registros")}: ${M.fuentes.map((f) => `${f.nombre} (${f.medicion.toLowerCase()}, ${f.registros})`).join(", ")}.${M.fechas ? ` ${M.fechas}` : ""}`, preguntas = uno?.definicion[2];
  const cifras = !uno ? [p(r(M.oraciones.join(" "))), principalesDe(M), ...(M.solas.length <= CON_GRAFICO ? M.solas.map((q) => dePregunta(d, M, { ...q, grupos: [], comentario: "" })) : [])] : M.varias ? [seguimientoDe(M), ...barrasEn(d, barras)]
    : [p(r(M.oraciones.join(" "))), h2(M.indicador), x.cabecera(), uno.periodos ? x.evolucion() : "", x.respuestas(), ...(uno.cruces.length ? [x.leyenda, filaDe(x, 0)] : []), ...(otros ? [d.chico(otros)] : []), x.pie()];
  cifras.push(...referenciasDe(M));
  const cuerpo = [logo(M, 4.5, 1.3, 160), p(r(`${M.tipo.replace("Informe", "Resumen")}. ${fecha(hoy)}${M.ejemplo ? ". Datos inventados" : ""}`, { c: C.marca, b: 1, s: 10 }), { despues: 60 }), p(r(M.estudio), { estilo: "Ttulo" }), ...cifras,
    (M.varias || !uno ? h1 : nuevaPagina)("Hallazgos"), d.equipo("resumen"), ...cambioDe(M, h2), h1("Conclusiones"), d.equipo("conclusiones"), h1("Recomendaciones"), ...recomendacionesDe(M), h1("Método"), ...(M.varias ? M.indicadores.map((m) => p([r(`${m.indicador}. `, { b: 1 }), r(m.cuenta)].join(""), { lista: 1 })) : []), p(r(M.varias || !uno ? fuentes : `Indicador: ${uno.cuenta} ${preguntas[0]}: ${preguntas[1].split("\n").map((t) => (/[.?!]$/.test(t) ? t : `${t}.`)).join(" ")} ${fuentes}`)), h1("Limitaciones"), ...(rangosPorCompletar(M) ? M.sinRangos : M.limitaciones).map((t) => p(r(t), { lista: 1 })), ...rangosDe(M)].join("");
  return documento(M, cuerpo, d.graficos);
}

/** Lugar del índice en el cuerpo. documento() lo llena con los títulos principales. */
export const INDICE = "<!--indice-->", FIN_CUERPO = "<!--anexos-->", LISTA_LARGA = 40, MARCA_CUERPO = "CuerpoDelInforme";
/**
 * Índice de Word con enlaces a cada título. No lleva números de página: solo Word los conoce, y los añade al actualizar el campo.
 * Un número calculado aquí podría estar equivocado.
 */
/**
 * Pone "Tabla 3. Título" y "Gráfico 5. Título" sobre cada uno, con el campo que Word usa para volver a contarlos.
 * El título sale de los encabezados que ya tiene encima. En la página de un indicador lleva también su nombre. @returns { cuerpo, listas: { Tabla: [[id, texto]], Gráfico } }
 */
export function numerar(cuerpo, indicadores) {
  const listas = { Tabla: [], "Gráfico": [], Imagen: [] }, nombres = new Set(indicadores.map(esc)), vistos = new Map(), plano = (x) => x.replace(/<[^>]+>/g, ""); let uno = "", dos = "", n = 0;
  const listo = cuerpo.replace(/<!--imagen:(.*?)--><w:p>.*?<\/w:p>|<w:p><w:pPr><w:pStyle w:val="Ttulo([12])"\/>.*?<\/w:p>|<w:p><w:pPr><w:keepNext\/><w:spacing w:after="60"\/><\/w:pPr><w:r><w:drawing>|(?:<!--tabla:([^>]*)-->)?<w:tbl><w:tblPr>(?:(?!<w:tr>).)*<w:tr><w:trPr><w:cantSplit\/><w:tblHeader\/>/g, (x, foto, nivel, propio) => {
    if (nivel) { if (nivel === "1") { uno = plano(x).replace(/^Anexo\. /, ""); dos = ""; } else dos = plano(x).replace(/^\d+\. /, ""); return x; }
    const clase = foto ? "Imagen" : x.startsWith("<w:p>") ? "Gráfico" : "Tabla", base = foto || (propio?.startsWith("=") ? propio.slice(1) : (!dos ? uno : nombres.has(uno) ? `${uno}. ${dos}` : dos) + (propio ? `. ${propio}` : "")), k = (vistos.get(clase + base) ?? 0) + 1; vistos.set(clase + base, k);
    const titulo = k > 1 ? `${base} (${k})` : base, id = `_TocN${String(++n).padStart(5, "0")}`; listas[clase].push([id, titulo]);
    const t = (y) => `<w:r><w:t xml:space="preserve">${y}</w:t></w:r>`;
    return `<w:p><w:pPr><w:pStyle w:val="Descripcin"/></w:pPr><w:bookmarkStart w:id="${9000 + n}" w:name="${id}"/>${t(`${clase} `)}<w:fldSimple w:instr=" SEQ ${clase} \\* ARABIC ">${t(listas[clase].length)}</w:fldSimple>${t(`. ${titulo}`)}<w:bookmarkEnd w:id="${9000 + n}"/></w:p>${foto ? "" : x}`;
  });
  return { cuerpo: listo, listas };
}
/** Índice de tablas o de gráficos, con enlaces. */
const indiceDe = (clase, l, solo) => { const campo = (t) => `<w:r><w:fldChar w:fldCharType="${t}"/></w:r>`; return l.length ? p(r({ Tabla: "Tablas", Imagen: "Imágenes" }[clase] ?? "Gráficos", { b: 1, s: 12 }), { antes: 360, despues: 120, junto: 1 }) + l.map(([id, t], i) => `<w:p><w:pPr><w:pStyle w:val="Tabladeilustraciones"/></w:pPr>${i ? "" : `${campo("begin")}<w:r><w:instrText xml:space="preserve"> TOC \\h \\z \\c "${clase}"${solo ? ` \\b ${MARCA_CUERPO}` : ""} </w:instrText></w:r>${campo("separate")}`}<w:hyperlink w:anchor="${id}" w:history="1"><w:r><w:t>${clase} ${i + 1}. ${t}</w:t></w:r></w:hyperlink>${i === l.length - 1 ? campo("end") : ""}</w:p>`).join("") : ""; };
function conIndice(cuerpo, listas) {
  if (!cuerpo.includes(INDICE)) return cuerpo.replace(FIN_CUERPO, "");
  // Una lista larga deja fuera las tablas de los anexos. El marcador hace que Word la conserve así al actualizarla
  const fin = cuerpo.indexOf(FIN_CUERPO), propias = listas?.Tabla.filter(([id]) => cuerpo.indexOf(`w:name="${id}"`) < fin) ?? [], corta = (listas?.Tabla.length ?? 0) > LISTA_LARGA && propias.length < listas.Tabla.length;
  const tablas = listas ? indiceDe("Tabla", corta ? propias : listas.Tabla, corta) + (corta ? p(r("Las tablas de los anexos no están en esta lista.", { c: C.tinta2, s: 9 }), { antes: 80 }) : "") : "";
  const titulos = [], marcado = cuerpo.replace(/<w:p><w:pPr><w:pStyle w:val="Ttulo1"\/>.*?<\/w:p>/g, (x) => {
    const n = titulos.length + 1, id = `_Toc${String(n).padStart(6, "0")}`; titulos.push([id, x.match(/<w:r>.*<\/w:r>/)[0]]);
    return x.replace("</w:pPr>", `</w:pPr><w:bookmarkStart w:id="${n}" w:name="${id}"/>`).replace(/<\/w:p>$/, `<w:bookmarkEnd w:id="${n}"/></w:p>`);
  });
  const campo = (t) => `<w:r><w:fldChar w:fldCharType="${t}"/></w:r>`, abre = `${campo("begin")}<w:r><w:instrText xml:space="preserve"> TOC \\o "1-1" \\h \\z \\u </w:instrText></w:r>${campo("separate")}`;
  return marcado.replace(INDICE, () => p(r("Índice", { b: 1, s: 19 }), { despues: 240 }) + titulos.map(([id, t], i) => `<w:p><w:pPr><w:pStyle w:val="TDC1"/></w:pPr>${i ? "" : abre}<w:hyperlink w:anchor="${id}" w:history="1">${t}</w:hyperlink>${i === titulos.length - 1 ? campo("end") : ""}</w:p>`).join("") + (listas ? tablas + indiceDe("Gráfico", listas["Gráfico"]) + indiceDe("Imagen", listas.Imagen) : "") + (corta ? `<w:bookmarkStart w:id="8999" w:name="${MARCA_CUERPO}"/>` : "")).replace(FIN_CUERPO, corta ? '<w:bookmarkEnd w:id="8999"/>' : "");
}
export function documento(m, cuerpo, graficos, portada) {
  const fotos = (m.imagenes ?? []).map((x, i) => [`rIdF${i + 1}`, i + 1, x]).filter(([rid]) => cuerpo.includes(`"${rid}"`)), N = m.numerar && portada ? numerar(cuerpo, m.indicadores.map((x) => x.indicador)) : null, limpio = (t) => t.replace(/<!--(?:tabla|imagen):.*?-->/g, "");
  const estilo = (id, nombre, { s, b, c, antes, despues, nivel, base = "Normal" }) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nombre}"/><w:basedOn w:val="${base}"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="${antes}" w:after="${despues}" w:line="252" w:lineRule="auto"/>${nivel === undefined ? "" : `<w:outlineLvl w:val="${nivel}"/>`}</w:pPr><w:rPr>${b ? "<w:b/>" : ""}<w:color w:val="${c}"/><w:sz w:val="${s * 2}"/><w:szCs w:val="${s * 2}"/></w:rPr></w:style>`;
  // Desde la segunda página, el logo pequeño o el nombre van arriba a la derecha
  const chico = portada && logoEn(m.aspecto, 3.2, 0.8), cabecera = portada && (chico ? foto("rIdLogo", 901, "Logo", textoDelLogo(m.aspecto), chico.ancho, chico.alto, '<w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="right"/>') : nombreEnPortada(m.aspecto) && p(r(nombreEnPortada(m.aspecto), { c: C.tinta3, s: 8.5 }), { despues: 0, lado: "right" }));
  const ns = `xmlns:w="${W}" xmlns:r="${REL}" xmlns:wp="${NS}/drawingml/2006/wordprocessingDrawing" xmlns:a="${NS}/drawingml/2006/main"`;
  const partes = {
    "_rels/.rels": relaciones([["rId1", "officeDocument", "word/document.xml"], ["rId2", `${NS}/package/2006/relationships/metadata/core-properties`, "docProps/core.xml"]]), "docProps/core.xml": propiedades(`${m.estudio}. ${m.tipo}`),
    "word/document.xml": `${CAB}<w:document ${ns}><w:body>${conIndice(limpio(N ? N.cuerpo : cuerpo), N?.listas)}<w:sectPr>${cabecera ? '<w:headerReference w:type="default" r:id="rIdC"/>' : ""}<w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/>${portada ? "<w:titlePg/>" : ""}</w:sectPr></w:body></w:document>`,
    "word/footer1.xml": `${CAB}<w:ftr ${ns}><w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="${ANCHO}"/></w:tabs><w:spacing w:after="0"/></w:pPr>${r(`${m.estudio}${m.preliminar ? ". Versión preliminar" : ""}${m.ejemplo ? ". Datos inventados" : ""}`, { c: C.tinta3, s: 8.5 })}<w:r><w:tab/></w:r><w:r><w:rPr><w:color w:val="${C.tinta3}"/><w:sz w:val="17"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:color w:val="${C.tinta3}"/><w:sz w:val="17"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:color w:val="${C.tinta3}"/><w:sz w:val="17"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:color w:val="${C.tinta3}"/><w:sz w:val="17"/></w:rPr><w:t>2</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`,
    "word/styles.xml": `${CAB}<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${LETRA}" w:hAnsi="${LETRA}" w:eastAsia="${LETRA}" w:cs="${LETRA}"/><w:color w:val="${C.tinta}"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="es-PE"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="288" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="table" w:default="1" w:styleId="Tablanormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/></w:tblPr></w:style>${estilo("Ttulo", "Title", { s: 30, b: 1, c: C.tinta, antes: 0, despues: 160 })}${estilo("Ttulo1", "heading 1", { s: 19, b: 1, c: C.tinta, antes: 440, despues: 160, nivel: 0 })}<w:style w:type="paragraph" w:styleId="Tabladeilustraciones"><w:name w:val="table of figures"/><w:basedOn w:val="Normal"/><w:uiPriority w:val="99"/><w:pPr><w:spacing w:before="0" w:after="20" w:line="240" w:lineRule="auto"/></w:pPr><w:rPr><w:sz w:val="18"/></w:rPr></w:style>${estilo("Descripcin", "caption", { s: 9.5, b: 1, c: C.tinta2, antes: 60, despues: 80 })}${estilo("Ttulo2", "heading 2", { s: 11.5, b: 1, c: C.tinta, antes: 260, despues: 100, nivel: 1 })}<w:style w:type="paragraph" w:styleId="TDC1"><w:name w:val="toc 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="39"/><w:pPr><w:tabs><w:tab w:val="right" w:pos="${ANCHO}"/></w:tabs><w:spacing w:after="110"/><w:ind w:right="700"/></w:pPr></w:style></w:styles>`,
    "word/numbering.xml": `${CAB}<w:numbering xmlns:w="${W}"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\u2022"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="340" w:hanging="260"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
  };
  const tipos = { "/word/document.xml": "officedocument.wordprocessingml.document.main", "/word/styles.xml": "officedocument.wordprocessingml.styles", "/word/numbering.xml": "officedocument.wordprocessingml.numbering", "/word/footer1.xml": "officedocument.wordprocessingml.footer", "/docProps/core.xml": "package.core-properties" };
  partes["word/_rels/document.xml.rels"] = relaciones([["rId1", "styles", "styles.xml"], ["rId2", "numbering", "numbering.xml"], ["rId3", "footer", "footer1.xml"], ...(cabecera ? [["rIdC", "header", "header1.xml"]] : []), ...(m.aspecto.logo ? [["rIdLogo", "image", "media/logo.png"]] : []), ...fotos.map(([rid, n]) => [rid, "image", `media/imagen${n}.jpeg`]), ...graficos.map((_, i) => [`rIdG${i + 1}`, "chart", `charts/chart${i + 1}.xml`])]);
  if (cabecera) { partes["word/header1.xml"] = `${CAB}<w:hdr ${ns}>${cabecera}</w:hdr>`; tipos["/word/header1.xml"] = "officedocument.wordprocessingml.header"; if (chico) partes["word/_rels/header1.xml.rels"] = relaciones([["rIdLogo", "image", "media/logo.png"]]); }
  for (const [, n, x] of fotos) partes[`word/media/imagen${n}.jpeg`] = bytesDeImagen(x);
  if (m.aspecto.logo) partes["word/media/logo.png"] = logoEn(m.aspecto, 1, 1).bytes;
  ponerGraficos("word", graficos, partes, tipos);
  return paquete(partes, tipos, temaCompleto(m.aspecto));
}
