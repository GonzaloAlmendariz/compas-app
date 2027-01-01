// Presentación en PowerPoint: láminas de 16:9 con la cifra en un panel de color y un gráfico grande.
import { tablaDeRecomendaciones } from "../dominio/medicion/recomendaciones.js";
import { filasDeReferencias, NOTA_REFERENCIA } from "../dominio/medicion/referencias.js";
import { soloEnTabla } from "../dominio/medicion/informe.js";
import { notaDePanorama, tablasDePanorama, tituloDePanorama } from "./panorama.js";
import { enOracion } from "../dominio/medicion/estandar.js";
import { fecha } from "../textos/formatos.js";
import { redondear } from "../dominio/util.js";
import { NOTA_RANGOS, TITULO_CAMBIO, cuantasPreguntas, TITULO_RANGOS, cambioPorGrupo, rangosPorCompletar, barrasDe, cifrasDePregunta, criterioDe, enPartes, tituloDePregunta, filasDeGrupos, filasDeMismos, filasDeSeguimiento, notaDeOmitidas, textoGrupos, tituloDeMismos } from "./docx.js";
import { evolucionDelInforme, TITULO_ABIERTAS, baseDePregunta, conCitas, entreComillas, filasDePreguntas, graficoSeparado, graficosDePregunta, notaSeparada, tablasSeparadas, tituloDePreguntas, tituloSeparado } from "./preguntas-informe.js";
import { notaDeRedondeo } from "../dominio/medicion/notas-de-informe.js";
import { fuenteDeImagen, tituloDeImagen } from "../dominio/medicion/imagenes.js";
import { bytesDeImagen, esColor, logoEn, nombreEnPortada, temaCompleto, textoDelLogo } from "./aspecto.js";
import { CAB, COLOR as C, LETRA, NS, REL, bases, enBarras, esc, graficoBarras, graficoDeLamina, graficoEvolucion, graficoPregunta, imagen, marcoGrafico, paquete, ponerGraficos, propiedades, relaciones, basesDePeriodos, clavesDePeriodos, graficoPeriodos, periodosLeidos, tituloDePeriodos } from "./ooxml.js";

export const AN = 1280, AL = 720;
const P = `${NS}/presentationml/2006/main`, U = 9525; // medidas en px de una lámina de 1280 × 720
const pc = (x) => (x === null ? "Sin dato" : `${redondear(x, 1).toFixed(1)}\u00a0%`), signo = (x) => `${x > 0.049 ? "+" : x < -0.049 ? "\u2212" : ""}${redondear(Math.abs(x), 1).toFixed(1)}`;
const EN_TABLA = 16; // periodos que caben en dos láminas. Con más, el gráfico de cada indicador ya los muestra
const FILAS = 6; // indicadores por lámina
const MUCHOS = 8; // con más indicadores, solo los comentados tienen lámina propia
const MAX = 6; // categorías por lámina: con más, la siguiente continúa la lista
const limpia = (c) => `<a:solidFill><a:srgbClr val="${c}"/></a:solidFill>`;
const run = (t, s, c, b) => `<a:r><a:rPr lang="es-PE" sz="${Math.round(s * 75)}" b="${b ? 1 : 0}">${limpia(c)}<a:latin typeface="${LETRA}"/><a:cs typeface="${LETRA}"/></a:rPr><a:t>${esc(t)}</a:t></a:r>`;

/** Reúne las piezas de una lámina. El archivo y la vista previa dibujan esta misma lista. */
function lamina() {
  const piezas = [];
  return { piezas,
    /** Notas para quien presenta. No se ven en la lámina */
    notas: (...t) => { piezas.notas = [...(piezas.notas ?? []), ...t.filter(Boolean)]; },
    caja: (x, y, w, h, color) => piezas.push({ clase: "caja", x, y, w, h, color }),
    /** parrafos: lista de listas de tramos [texto, tamaño, color, negrita] */
    texto: (x, y, w, h, parrafos, { titulo, ancla = "t", lado = "l", tras = 0, vinetas } = {}) => piezas.push({ clase: "texto", x, y, w, h, parrafos, titulo, ancla, lado, tras, vinetas }),
    grafico: (x, y, w, h, g, texto) => piezas.push({ clase: "grafico", x, y, w, h, g, texto }),
    /** filas: textos, la primera es la cabecera. anchos en px. fondo(fila, columna): color de la celda o vacío. hasta: con pocas filas, la letra crece mientras la tabla no pase de esa altura. Una fila con nombres largos es más alta y, si la tabla no cabe, la letra se reduce. */
    tabla: (x, y, anchos, filas, alto, { altoCabeza = alto, fondo, fuerte, hasta = 0, llana = false } = {}) => {
      const n = filas.length - 1, tope = (hasta || FONDO) - y, suma = (l) => l.reduce((q, b) => q + b, 0);
      const altos = (c) => filas.map((q, i) => Math.ceil(Math.max(i ? Math.floor(alto * c) : altoCabeza * Math.min(1, c), altoDeFila(q, i, anchos, c))));
      let crece = Math.max(1, Math.min(1.25, (tope - altoCabeza) / (alto * n))); while (crece > 0.6 && suma(altos(crece)) > tope) crece = Math.max(0.6, crece - 0.05);
      const l = altos(crece); piezas.push({ clase: "tabla", x, y, w: suma(anchos), h: suma(l), anchos, filas, altos: l, fondo, fuerte, crece, ...(llana && { llana }) });
    },
    logo: (x, y, w, h, descripcion) => piezas.push({ clase: "logo", x, y, w, h, descripcion }),
    /** n: número de la imagen en el informe */
    foto: (x, y, w, h, imagen, n) => piezas.push({ clase: "foto", x, y, w, h, imagen, n }),
    trazo: (x, y, w, color, disc) => piezas.push({ clase: "trazo", x, y, w, h: 0, color, disc }),
  };
}
/** Tamaño de letra de una celda: cabecera, dato o su apoyo. */
export const letraDeTabla = (f, i, k) => (i ? (k ? 15 : 20) * f.crece : 16 * Math.min(1, f.crece));
const FONDO = 664; // hasta aquí llega una tabla sin tocar el pie
/** Alto que pide el texto de una fila. Cada línea se corta donde no cabe la palabra, así que se cuenta con un ancho de letra algo mayor que el promedio. */
function altoDeFila(celdas, i, anchos, crece) {
  return 12 + Math.max(...celdas.map((t, j) => String(t).split("\n").reduce((a, linea, k) => { const s = letraDeTabla({ crece }, i, k); return a + Math.max(1, Math.ceil((linea.length * s * 0.54) / (anchos[j] - 22))) * s * 1.2; }, 0)));
}
/** Con fondo, la tabla resalta las categorías y el total. Sin él, todo menos la última columna. */
export const negrita = (f, i, j) => !f.llana && (f.fuerte ? f.fuerte(i, j) : f.fondo ? !j || i === f.filas.length - 1 : j < f.anchos.length - 1);
const marco = ({ x, y, w, h }) => `<a:off x="${Math.round(x * U)}" y="${Math.round(y * U)}"/><a:ext cx="${Math.round(w * U)}" cy="${Math.round(h * U)}"/>`;
const cuadro = (f, id, nombre, texto, rid) => `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${nombre}" descr="${esc(texto)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>${imagen(rid, Math.round(f.w * U), Math.round(f.h * U), "p").replace('<a:off x="0" y="0"/>', `<a:off x="${Math.round(f.x * U)}" y="${Math.round(f.y * U)}"/>`)}</p:pic>`;
const xml = {
  caja: (f, id) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Fondo ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm>${marco(f)}</a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${limpia(f.color)}<a:ln><a:noFill/></a:ln></p:spPr></p:sp>`,
  texto: (f, id) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${f.titulo ? "Título" : "Texto"} ${id}"/><p:cNvSpPr${f.titulo ? "" : ' txBox="1"'}/><p:nvPr>${f.titulo ? '<p:ph type="title"/>' : ""}</p:nvPr></p:nvSpPr><p:spPr><a:xfrm>${marco(f)}</a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${f.ancla}"><a:normAutofit/></a:bodyPr><a:lstStyle/>${f.parrafos.map((q) => `<a:p><a:pPr algn="${f.lado}"${f.vinetas ? ' marL="228600" indent="-228600"' : ""}><a:lnSpc><a:spcPct val="100000"/></a:lnSpc><a:spcBef><a:spcPts val="0"/></a:spcBef><a:spcAft><a:spcPts val="${f.tras * 75}"/></a:spcAft>${f.vinetas ? '<a:buFont typeface="Arial"/><a:buChar char="&#8226;"/>' : "<a:buNone/>"}</a:pPr>${q.map((t) => run(...t)).join("")}</a:p>`).join("")}</p:txBody></p:sp>`,
  grafico: (f, id, n) => `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="Gráfico ${id}" descr="${esc(f.texto)}"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm>${marco(f)}</p:xfrm>${marcoGrafico(`rIdG${n}`)}</p:graphicFrame>`,
  tabla: (f, id) => `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="Tabla ${id}" descr="${esc(`Tabla de ${f.filas.length - 1} ${f.filas.length === 2 ? "fila" : "filas"}. Columnas: ${f.filas[0].map((x) => String(x).replace(/\s+/g, " ").trim()).filter(Boolean).join(", ")}.`)}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm>${marco(f)}</p:xfrm><a:graphic><a:graphicData uri="${NS}/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1"/><a:tblGrid>${f.anchos.map((a) => `<a:gridCol w="${Math.round(a * U)}"/>`).join("")}</a:tblGrid>${f.filas.map((q, i) => `<a:tr h="${Math.round(f.altos[i] * U)}">${q.map((t, j) => `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>${String(t).split("\n").map((l, k) => `<a:p>${run(l, letraDeTabla(f, i, k), i && !k ? C.tinta : f.fondo?.(i, j) ? C.tinta2 : C.tinta3, i > 0 && !k && negrita(f, i, j))}</a:p>`).join("")}</a:txBody><a:tcPr marL="${f.fondo && j ? 114300 : 0}" marR="95250" marT="57150" marB="57150" anchor="ctr">${["L", "R", "T"].map((b) => `<a:ln${b} w="0"><a:noFill/></a:ln${b}>`).join("")}<a:lnB w="9525">${limpia(C.linea)}</a:lnB>${f.fondo?.(i, j) ? limpia(f.fondo(i, j)) : "<a:noFill/>"}</a:tcPr></a:tc>`).join("")}</a:tr>`).join("")}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`,
  logo: (f, id) => cuadro(f, id, "Logo", f.descripcion ?? "Logo de la organización", "rIdLogo"),
  foto: (f, id) => cuadro(f, id, `Imagen ${f.n}`, f.imagen.titulo || `Imagen ${f.n}`, `rIdF${f.n}`),
  trazo: (f, id) => `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${id}" name="Línea ${id}"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr><a:xfrm>${marco(f)}</a:xfrm><a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="19050">${limpia(f.color)}${f.disc ? '<a:prstDash val="dash"/>' : ""}</a:ln></p:spPr></p:cxnSp>`,
};

/** Parte un texto del equipo en láminas, sin perder ninguna línea. Mide el alto con el ancho de la letra. */
export function repartir(texto, porLinea = 100, lineas = 19) {
  const out = [[]]; let van = 0;
  for (const p of texto.split(/\n+/).map((x) => x.trim()).filter(Boolean)) {
    const trozos = []; let resto = p;
    while (resto.length > porLinea * lineas) { const k = resto.lastIndexOf(" ", porLinea * lineas); const c = k > 0 ? k : porLinea * lineas; trozos.push(resto.slice(0, c)); resto = resto.slice(c).trim(); }
    for (const t of [...trozos, resto]) { const n = Math.ceil(t.length / porLinea) + 0.47; if (van + n > lineas + 0.47 && out.at(-1).length) { out.push([]); van = 0; } out.at(-1).push(t); van += n; }
  }
  return out;
}

/** Láminas de una presentación, en orden, y las piezas que se repiten. M: { estudio, tipo, autor, ejemplo, aspecto } */
export function mazo(M, hoy) {
  const laminas = [], nueva = () => { const l = lamina(); laminas.push(l); return l; }, inventados = `${M.preliminar ? ". Versión preliminar" : ""}${M.ejemplo ? ". Datos inventados" : ""}`;
  const pie = (l, x, t) => { l.texto(x, 676, AN - 56 - 60 - x, 20, [[[t, 14, C.tinta3]]]); l.texto(AN - 116, 676, 60, 20, [[[String(laminas.length), 14, C.tinta3]]], { lado: "r" }); };
  const conAcento = esColor(M.aspecto?.color3), chico = logoEn(M.aspecto, 150, 44), ancho = AN - 128 - (chico ? chico.ancho + 32 : 0);
  /** Título de una lámina blanca, con la franja y el logo de la institución si los hay */
  const titulo = (l, t) => { if (conAcento) l.caja(64, 34, 48, 6, C.acento); l.texto(64, 48, ancho, 56, [[[t, t.length > ancho / 19.2 ? 26 : 34, C.tinta, 1]]], { titulo: 1, ancla: "ctr" }); if (chico) l.logo(AN - 64 - chico.ancho, 76 - chico.alto / 2, chico.ancho, chico.alto, textoDelLogo(M.aspecto)); };

  /** lineas: textos bajo el tipo de informe */
  const portada = (lineas) => { const t = nueva(); t.caja(0, 0, AN, AL, C.marca);
  const l = logoEn(M.aspecto, 250, 84); if (l) { t.caja(96, 64, l.ancho + 40, l.alto + 32, "FFFFFF"); t.logo(116, 80, l.ancho, l.alto, textoDelLogo(M.aspecto)); } // sobre blanco: el logo puede tener cualquier color
  if (nombreEnPortada(M.aspecto)) t.texto(96, 72, 1088, 40, [[[nombreEnPortada(M.aspecto), 26, "FFFFFF", 1]]]); if (conAcento) t.caja(0, AL - 16, AN, 16, C.acento);
  t.texto(96, 200, 1088, 170, [[[M.estudio, M.estudio.length > 60 ? 42 : 60, "FFFFFF", 1]]], { titulo: 1, ancla: "b" });
  t.texto(96, 396, 1088, 200, [[[M.tipo, 26, "FFFFFF"]], ...lineas.map((x) => [[x, 22, C.sobreMarca]])], { tras: 8 }); const dia = [fecha(hoy), M.ejemplo ? "Datos inventados" : ""].filter(Boolean).join(". "), van = M.creditos?.length > 1 ? [M.autor, dia] : [[M.autor, dia].filter(Boolean).join(". ")]; t.texto(96, van.length > 1 ? 612 : 620, 1088, van.length > 1 ? 80 : 28, van.map((x) => [[x, 18, C.sobreMarca]])); };
  const listas = (nombre, grupos, vinetas) => grupos.forEach((g, i) => { const l = nueva(), pocas = grupos.length === 1 && repartir(g.join("\n"), 76, 11).length === 1; titulo(l, grupos.length > 1 ? `${nombre}, ${i + 1} de ${grupos.length}` : nombre); l.texto(64, 136, AN - 128, 520, g.map((x) => [[x, pocas ? 28 : 22, C.tinta]]), { tras: pocas ? 20 : 12, vinetas }); pie(l, 64, M.estudio); });
  return { laminas, nueva, pie, titulo, inventados, portada, listas };
}

/** @param M objeto de informe() @param hoy fecha AAAA-MM-DD @returns láminas con sus piezas */
export function laminasDe(M, hoy) {
  const { laminas, nueva, pie, titulo, inventados, portada, listas } = mazo(M, hoy), L = M.indicadores;
  portada([...(!L.length ? [cuantasPreguntas(M)] : L.length > 4 ? [`${L.length} indicadores`] : L.map((m) => m.indicador)), ...(M.fechas ? [M.fechas] : [])]);
  (M.imagenes ?? []).forEach((x, i) => { if (!x.lamina) return;
    const s = nueva(), k = Math.min((AN - 128) / x.ancho, 500 / x.alto), w = x.ancho * k, h = x.alto * k; titulo(s, tituloDeImagen(x)); s.foto((AN - w) / 2, 124 + (500 - h) / 2, w, h, x, i + 1);
    if (x.fuente) s.texto(64, 636, AN - 128, 22, [[[fuenteDeImagen(x), 14, C.tinta2]]]); pie(s, 64, M.estudio + inventados); });
  if (M.varias) {
    const [cab, ...filas] = filasDeSeguimiento(M), dos = cab.length > 3, n = cab.length - (dos ? 3 : 2), k = n > 2 ? 128 : 160;
    const por = L.some((m) => m.indicador.length > 75) ? FILAS - 1 : FILAS; // un nombre de tres líneas ocupa más alto
    for (let i = 0; i < L.length; i += por) {
      const s = nueva(); titulo(s, L.length > por ? `Indicadores, ${i / por + 1} de ${Math.ceil(L.length / por)}` : "Indicadores");
      s.tabla(64, 136, [AN - 128 - k * n - (dos ? 130 : 0) - 250, ...Array(n).fill(k), ...(dos ? [130] : []), 250], [cab, ...filas.slice(i, i + por)], 76, { hasta: 640 }); s.notas(...L.slice(i, i + por).map((m) => `${m.indicador}: ${m.cuenta}`), notaDeOmitidas(M));
      pie(s, 64, `Bajo cada cifra, su base${notaDeOmitidas(M) && `. ${notaDeOmitidas(M).replace(/\.$/, "")}`}${notaDeRedondeo(M) && ". El cambio se calcula con las cifras completas"}${inventados}`);
    }
    const b = barrasDe(M); if (b) for (let i = 0; i < b.filas.length; i += FILAS) { const s = nueva(), f = b.filas.slice(i, i + FILAS); titulo(s, "Indicadores en porcentaje"); s.grafico(56, 130, AN - 112, Math.min(520, 80 + f.length * (b.series.length > 1 ? 110 : 80)), graficoBarras(f, "Indicador", b.series, 14), f.map((x) => `${x[0]}: ${x.slice(1).map(pc).join(" y ")}`).join("; ")); pie(s, 64, `Las bases están en la lámina "Indicadores"${inventados}`); }
  }
  for (const P of [...M.periodos.filter((x) => x.filas.length <= EN_TABLA), ...M.panorama]) for (const t of tablasDePanorama(P, P.periodos ? EN_TABLA / 2 : MAX)) {
    const s = nueva(), n = t.filas[0].length - 1, k = Math.min(200, Math.floor((t.filas[0][0] === "Indicador" ? 800 : 916) / n)), lineas = Math.max(...t.filas[0].map((x) => x.split("\n").reduce((a, y) => a + Math.ceil((y.length * 9) / (k - 22)), 0)));
    titulo(s, `${tituloDePanorama(P)}${t.parte}`);
    s.tabla(64, 124, [AN - 128 - k * n, ...Array(n).fill(k)], t.filas, 58, { altoCabeza: Math.max(40, lineas * 20 + 12), fondo: t.fondo, fuerte: t.fuerte, hasta: k >= 150 || t.filas[0][0] === "Indicador" ? 612 : 0 }); s.texto(64, 632, AN - 128, 36, [[[notaDePanorama(P), 14, C.tinta2]]]); pie(s, 64, `Bajo cada cifra, su base${inventados}`);
  }
  const G = cambioPorGrupo(M);
  if (G) for (let i = 1; i < G.filas.length; i += FILAS) { const s = nueva(), n = G.filas[0].length - 1, k = Math.min(230, Math.floor(860 / n)); titulo(s, `${TITULO_CAMBIO}${G.filas.length > FILAS + 1 ? `, ${(i - 1) / FILAS + 1} de ${Math.ceil((G.filas.length - 1) / FILAS)}` : ""}`); s.tabla(64, 124, [AN - 128 - k * n, ...Array(n).fill(k)], [G.filas[0], ...G.filas.slice(i, i + FILAS)], 72, { altoCabeza: 44, hasta: 606 }); s.texto(64, 616, AN - 128, 52, [[[G.nota, 14, C.tinta2]]]); pie(s, 64, M.estudio + inventados); }
  // Con muchos indicadores, una lámina propia solo para los que el equipo comentó: las cifras de los demás ya están en las tablas
  // Si además la tabla por periodo no cabe, los demás llevan solo su gráfico: sin él, la evolución no estaría en ninguna lámina
  const sinTabla = M.periodos.some((x) => x.filas.length > EN_TABLA);
  for (const m of L) if (L.length <= MUCHOS || m.comentario) delIndicador(M, m, { nueva, pie, titulo, inventados }); else if (sinTabla && m.periodos) delIndicador(M, m, { nueva, pie, titulo, inventados }, true);

  dePreguntas(M, { nueva, pie, titulo, inventados });
  deAbiertas(M, { nueva, pie, inventados });

  const nombres = M.dos ? [M.primera.nombre, M.ultima.nombre] : [];
  const [cabRef, ...refs] = filasDeReferencias(M.referencias ?? []);
  for (let i = 0; i < refs.length; i += 6) { const s = nueva(); titulo(s, `Valores de referencia${refs.length > 6 ? `, ${i / 6 + 1} de ${Math.ceil(refs.length / 6)}` : ""}`); s.tabla(64, 124, [372, 210, 150, 160, 260], [cabRef, ...refs.slice(i, i + 6)], 72, { altoCabeza: 44, hasta: 600 }); s.texto(64, 616, AN - 128, 48, [[[NOTA_REFERENCIA, 14, C.tinta2]]]); pie(s, 64, M.estudio + inventados); }
  // Con varios indicadores, los rangos van en una tabla y no en una oración por cifra
  const R = rangosPorCompletar(M), [cabRango, ...pendientes] = R ?? [[]], medidas = cabRango.slice(1);
  for (let i = 0; i < pendientes.length; i += FILAS) { const s = nueva(), k = Math.min(260, Math.floor(760 / medidas.length)); titulo(s, `${TITULO_RANGOS}${pendientes.length > FILAS ? `, ${i / FILAS + 1} de ${Math.ceil(pendientes.length / FILAS)}` : ""}`); s.tabla(64, 136, [AN - 128 - k * medidas.length, ...Array(medidas.length).fill(k)], [cabRango, ...pendientes.slice(i, i + FILAS)], 76, { hasta: 610 }); s.texto(64, 626, AN - 128, 36, [[[NOTA_RANGOS, 14, C.tinta2]]]); pie(s, 64, M.estudio + inventados); }
  if (!R || M.sinRangos.length) listas("Alcance de los datos", repartir([...(M.varias || !L.length ? [] : [M.cuenta, ...(M.cambio === null ? [] : [`Cambio entre ${nombres[0].toLowerCase()} y ${nombres[1].toLowerCase()}: ${signo(M.cambio)}${M.notaCambio && ` ${M.notaCambio}`}.`])]), ...(R ? M.sinRangos : M.limitaciones)].join("\n")), 1);
  // Una pregunta de evaluación con respuesta: cifras y respuesta en una lámina si caben. Si no, primero las cifras y después el texto
  for (const q of (M.evaluacion ?? []).filter((x) => x.respuesta)) {
    const nombre = tituloDePregunta(q), t = repartir(q.respuesta, 100, 8), van = cifrasDePregunta(M, q), [cab, ...filas] = van ? filasDeSeguimiento(van) : [[]], juntas = filas.length <= 4 && t.length === 1, h = filas.length > 3 ? 60 : 68, partes = van ? Array.from({ length: Math.ceil(filas.length / FILAS) }, (_, i) => filas.slice(i * FILAS, (i + 1) * FILAS)) : [];
    partes.forEach((f, i) => {
      const s = nueva(), n = cab.length - 1, k = Math.min(200, Math.floor(700 / n)); titulo(s, `${nombre}${partes.length > 1 ? `, ${i + 1} de ${partes.length}` : ""}`); if (q.criterio) s.texto(64, 108, AN - 128, 24, [[[criterioDe(q), 16, C.tinta2]]]);
      s.tabla(64, 144, [AN - 128 - k * n, ...Array(n).fill(k)], [cab, ...f], juntas ? h : 68, { altoCabeza: 44, hasta: juntas ? 144 + 44 + f.length * h : 640 });
      if (juntas) s.texto(64, 212 + f.length * h, AN - 128, 444 - f.length * h, t[0].map((x) => [[x, 20, C.tinta]]), { tras: 8 });
      pie(s, 64, `Bajo cada cifra, su base${q.nota && `. ${q.nota.replace(/\.$/, "")}`}${inventados}`);
    });
    if (!van || !juntas) listas(nombre, repartir(q.respuesta), 0);
  }
  for (const [id, nombre] of [["conclusiones", "Conclusiones"], ["recomendaciones", "Recomendaciones"]]) if (M.textos[id]) listas(nombre, repartir(M.textos[id]), 0);
  const rec = tablaDeRecomendaciones(M.recomendaciones), [cabRec, ...recs] = rec?.filas ?? [[]];
  const partesRec = Math.ceil(recs.length / 4), porRec = Math.ceil(recs.length / partesRec);
  for (let i = 0; i < partesRec; i++) { const s = nueva(); titulo(s, `Recomendaciones${partesRec > 1 ? `, ${i + 1} de ${partesRec}` : ""}`); s.tabla(64, 124, rec.anchos.map((x) => Math.floor(((AN - 128) * x) / 100)), [cabRec, ...recs.slice(i * porRec, (i + 1) * porRec).map((f) => f.map((x) => x.replaceAll("\n", ". ")))], 116, { altoCabeza: 44, hasta: 640, llana: true }); pie(s, 64, M.estudio + inventados); }

  return laminas.map((l) => l.piezas);
}

/** Con más láminas por cruce que estas, la presentación lleva solo el total de cada pregunta. */
const CRUCES = 24;
const COLUMNAS = 4, RENGLONES = 9; // categorías y respuestas por lámina
const laminasDeCruce = (g) => (g.dist ? 1 : tablasSeparadas(g, COLUMNAS).length * Math.ceil((g.filas.length - 2) / RENGLONES)); // sin la cabecera ni la fila de la base
export const crucesDePreguntas = (M) => { const n = M.solas.flatMap((q) => q.grupos).reduce((a, g) => a + laminasDeCruce(g), 0); return n <= CRUCES ? n : 0; };
/** Las preguntas sin indicador: una tabla con el resultado principal y, por pregunta, una lámina con sus respuestas y otra por cruce. La cifra va en el panel. */
function dePreguntas(M, { nueva, pie, titulo, inventados }) {
  const Q = M.solas; if (!Q.length) return;
  const [cab, ...filas] = filasDePreguntas(M), n = cab.length - 1, unaMedicion = cab.at(-1) === "Con dato", anchos = unaMedicion ? [612, 420, 120] : [AN - 128 - Math.min(300, Math.floor(780 / n)) * n, ...Array(n).fill(Math.min(300, Math.floor(780 / n)))];
  if (Q.length > 1) for (let i = 0; i < filas.length; i += FILAS) { const s = nueva(), k = Math.ceil(filas.length / FILAS); titulo(s, `${tituloDePreguntas(M)}${k > 1 ? `, ${i / FILAS + 1} de ${k}` : ""}`); s.tabla(64, 124, anchos, [cab, ...filas.slice(i, i + FILAS)], unaMedicion ? 72 : 84, { altoCabeza: 44, hasta: 640 }); pie(s, 64, M.estudio + inventados); }
  const conCruces = crucesDePreguntas(M) > 0;
  for (const q of Q) {
    const u = q.mediciones.at(-1), a = q.mediciones[0], dos = q.mediciones.length > 1, notas = [...q.oraciones, ...q.notas, q.comentario], largo = q.pregunta.length;
    const lamina = (rotulo, nota) => {
      const l = nueva(); l.caja(0, 0, 384, AL, C.marca); if (esColor(M.aspecto.color3)) l.caja(0, AL - 16, 384, 16, C.acento); l.notas(...notas);
      l.texto(48, 48, 292, 236, [[[q.pregunta, largo > 130 ? 20 : largo > 80 ? 24 : largo > 45 ? 28 : 34, "FFFFFF", 1]]], { titulo: 1 });
      const c = u.cifra, base = [[`Base: ${u.base}`, 19, C.sobreMarca]], deSuMedicion = dos ? [[[u.nombre, 19, C.sobreMarca]]] : [];
      l.texto(48, 306, 292, 250, c ? [...deSuMedicion, [[c.valor, c.valor.length > 5 ? 58 : 84, "FFFFFF", 1], ...(c.de ? [[c.de === "%" ? " %" : ` de ${c.de}`, 32, "FFFFFF", 1]] : [])], [[c.rotulo, 21, "FFFFFF"]], base] : [...deSuMedicion, ...u.lineas.map((x) => [[x, 26, "FFFFFF", 1]]), base], { tras: 4 });
      if (dos) l.texto(48, 580, 292, 90, [[[a.nombre, 18, C.sobreMarca]], ...a.lineas.slice(0, 1).map((x) => [[x, 21, "FFFFFF", 1]]), [[`Base: ${a.base}`, 17, C.sobreMarca]]]);
      l.texto(440, 46, 784, 28, [[[rotulo, 23, C.tinta, 1]]], { ancla: "ctr" }); if (nota) l.texto(440, 612, 784, 56, [[[nota, 14, C.tinta2]]]); pie(l, 440, M.estudio + inventados); return l;
    };
    const G = graficosDePregunta(q, 8, 14), nota = [baseDePregunta(q, M.varios), ...q.notas].join(" ");
    G.forEach((x, i) => lamina(`${dos && x.g.filas[0].length === 2 ? `Respuestas en ${enOracion(u.id)}` : "Respuestas"}${G.length > 1 ? `, ${i + 1} de ${G.length}` : ""}`, nota).grafico(436, 96, 792, Math.min(504, 60 + x.n * (x.g.filas[0].length > 2 ? 110 : 84)), x.g, x.texto));
    if (!G.length) lamina("Resultado", nota).texto(440, 110, 784, 420, q.oraciones.map((x) => [[x, 26, C.tinta]]), { tras: 16 });
    const ev = evolucionDelInforme(q, 14); if (ev) lamina(ev.titulo, ev.nota).grafico(436, 96, 792, 504, ev.g, ev.texto);
    if (conCruces) for (const g of q.grupos) {
      if (g.dist) { const x = graficoSeparado(g, 13); lamina(tituloSeparado(g), notaSeparada(g)).grafico(436, 96, 792, Math.min(504, 110 + g.dist.length * 90), x.g, x.texto); continue; }
      const T = tablasSeparadas(g, COLUMNAS), por = RENGLONES; T.forEach((f, i) => { const [h, ...r] = f, ult = r.pop(); for (let j = 0; j < r.length; j += por) { const k = Math.min(140, Math.floor(520 / (h.length - 1))); lamina(`${tituloSeparado(g)}${T.length > 1 || r.length > por ? `, ${i * Math.ceil(r.length / por) + j / por + 1} de ${T.length * Math.ceil(r.length / por)}` : ""}`, [q.clase !== "numero" && `Porcentaje de ${M.varios} con dato.`, g.nota].filter(Boolean).join(" ")).tabla(440, 96, [784 - k * (h.length - 1), ...Array(h.length - 1).fill(k)], [h, ...r.slice(j, j + por), ult], 46, { altoCabeza: 48, hasta: 600, fuerte: (_, c) => !c || c === 1 }); } });
    }
  }
}

/** Respuestas abiertas elegidas: la pregunta y cuántas personas respondieron en el panel, y las respuestas a la derecha. Si no caben, siguen en otra lámina. */
function deAbiertas(M, { nueva, pie, inventados }) {
  for (const q of conCitas(M)) {
    const grupos = [[]]; let alto = 0;
    for (const c of q.citas) { const s = c.texto.length > 420 ? 18 : 22, h = Math.ceil((c.texto.length + 2) / (s === 18 ? 88 : 72)) * s * 1.25 + (c.medicion ? 22 : 0) + 24; if (alto + h > 492 && grupos.at(-1).length) { grupos.push([]); alto = 0; } grupos.at(-1).push([c, s]); alto += h; }
    grupos.forEach((g, i) => {
      const l = nueva(), largo = q.pregunta.length; l.caja(0, 0, 384, AL, C.marca); if (esColor(M.aspecto.color3)) l.caja(0, AL - 16, 384, 16, C.acento); l.notas(...q.respondieron, q.nota);
      l.texto(48, 48, 292, 280, [[[q.pregunta, largo > 130 ? 20 : largo > 80 ? 24 : largo > 45 ? 28 : 34, "FFFFFF", 1]]], { titulo: 1 }); l.texto(48, 360, 292, 280, q.respondieron.map((x) => [[x, 20, C.sobreMarca]]), { tras: 8 });
      l.texto(440, 46, 784, 28, [[[`${TITULO_ABIERTAS}${grupos.length > 1 ? `, ${i + 1} de ${grupos.length}` : ""}`, 23, C.tinta, 1]]], { ancla: "ctr" });
      l.texto(440, 104, 784, 492, g.flatMap(([c, s]) => [[[entreComillas(c.texto), s, C.tinta]], ...(c.medicion ? [[[c.medicion, 16, C.tinta2]]] : [])]), { tras: 18 }); l.texto(440, 612, 784, 56, [[[q.nota, 14, C.tinta2]]]); pie(l, 440, M.estudio + inventados);
    });
  }
}

/** Cómo se calculó la cifra de la lámina y qué la limita, para responder una pregunta sin salir de la presentación. */
const notasDe = (m) => [`${m.indicador}: ${m.cuenta}`, ...m.oraciones, ...m.limites];
/** Láminas de un indicador: una por cruce, con la cifra en el panel. Si es el único, también la comparación entre grupos y sus preguntas. */
function delIndicador(M, m, { nueva, pie, titulo, inventados }, soloPeriodos) {
  const u = m.ultima, a = m.primera, nombres = m.dos ? [a.nombre, u.nombre] : [a.nombre], base = (v) => m.base(v, v.conDato === 1 ? m.uno : m.varios), meta = `Meta ${m.metaTexto}`;
  const baseTexto = `Base: ${m.dos ? `${a.conDato} ${a.conDato === 1 ? m.uno : m.varios} en ${enOracion(a.id)} y ${u.conDato} en ${enOracion(u.id)}` : `${a.conDato} ${a.conDato === 1 ? m.uno : m.varios}`}${inventados}`;
  const panel = (l) => {
    l.caja(0, 0, 384, AL, C.marca); if (esColor(M.aspecto.color3)) l.caja(0, AL - 16, 384, 16, C.acento); const largo = m.indicador.length;
    l.texto(48, 48, 292, 220, [[[m.indicador, largo > 90 ? 22 : largo > 50 ? 27 : 34, "FFFFFF", 1]]], { titulo: 1 });
    l.notas(...notasDe(m)); const n = m.acumula ? m.pc(u.cifra) : redondear(u.cifra, 1).toFixed(1);
    l.texto(48, 300, 292, 180, [[[u.nombre, 19, C.sobreMarca]], [[n, n.length > 5 ? 58 : 84, "FFFFFF", 1], ...(m.pct ? [[" %", 42, "FFFFFF", 1]] : [])], ...(m.unidadAparte ? [[[m.unidadAparte, 19, C.sobreMarca]]] : []), [[base(u), 19, C.sobreMarca]]]);
    const dato = (x, t, v, n) => l.texto(x, 566, m.dos ? 144 : 292, 96, [[[t, 18, C.sobreMarca]], [[v, m.dos ? (v.length > 8 ? 20 : 31) : v.length > 17 ? 24 : 31, "FFFFFF", 1]], [[n, 17, C.sobreMarca]]]);
    if (m.dos) dato(48, a.nombre, m.pc(a.cifra), m.base(a));
    if (m.meta !== null) dato(m.dos ? 204 : 48, "Meta", m.metaTexto, m.estadoMeta);
  };
  const leyenda = (l, y, largo, claves = m.dos ? [[a.nombre, C.base], [u.nombre, C.marca]] : [], conMeta = !m.acumula) => { // alineada al borde derecho, de atrás hacia delante
    let x = AN - 56;
    const pon = (t, dibujo, w) => { x -= w; l.texto(x, y, w, 20, [[[t, 16, C.tinta2]]], { ancla: "ctr" }); dibujo(x - 20); x -= 44; };
    if (m.meta !== null && conMeta) pon(meta, (z) => !largo && l.trazo(z - 6, y + 10, 20, C.tinta2, 1), meta.length * 8.4 + 6);
    if (!largo) [...claves].reverse().forEach(([n, c]) => pon(n, (z) => l.caja(z + 2, y + 4, 12, 12, c), n.length * 8.4 + 6));
  };
  const conPanel = (nombre, alto, g, texto, nota, largo) => { const l = nueva(); panel(l); l.texto(440, 46, 380, 28, [[[nombre, 23, C.tinta, 1]]], { ancla: "ctr" }); leyenda(l, 50, largo); l.grafico(436, 96, 792, alto, g, texto); if (nota) l.texto(440, 96 + alto + 8, 784, 672 - 104 - alto, [[[nota, 14, C.tinta2]]]); pie(l, 440, baseTexto); };
  if (m.periodos) { const l = nueva(); panel(l); l.texto(440, 46, 380, 28, [[[tituloDePeriodos(m.periodos), 23, C.tinta, 1]]], { ancla: "ctr" }); leyenda(l, 50, false, clavesDePeriodos(m), true); l.grafico(436, 96, 792, 508, graficoPeriodos(m.periodos, m.meta, m.periodos.serie.length > 8 ? 12 : 14, m.escalaDePeriodos), periodosLeidos(m)); l.texto(440, 612, 784, 54, [[[m.acumula ? M.fechas : `${M.fechas} ${basesDePeriodos(m)}`, 14, C.tinta2]]]); pie(l, 440, baseTexto); }
  if (soloPeriodos) return;
  if (m.mediciones.length > 2) { const l = nueva(); panel(l); l.texto(440, 46, 780, 28, [[["Evolución", 23, C.tinta, 1]]], { ancla: "ctr" }); l.grafico(436, 96, 792, 508, graficoEvolucion(m.mediciones, m.meta, m.cambio !== null, 14, m.escala), m.mediciones.map((x) => `${x.nombre}: ${m.pc(x.cifra)}`).join("; ")); l.texto(440, 612, 784, 50, [[[`Base: ${m.mediciones.map((x) => `${x.nombre.toLowerCase()}, ${x.conDato}`).join("; ")}.${m.meta === null ? "" : ` Línea discontinua: meta de ${m.metaTexto}.`}`, 14, C.tinta2]]]); pie(l, 440, baseTexto); }
  const cruces = m.cruces.filter((c) => !soloEnTabla(M, c)), leida = (x) => `${x.nombre}. ${x.filas.map((f) => `${f.nombre}: ${f.valores.map((v) => m.pc(v.cifra)).join(" y ")}`).join("; ")}`, basesDe = (x, en) => bases(x.filas.map((f) => [f.nombre, f.valores.map((v) => v.conDato).join(" y ")]), `Base${en}`);
  // Dos cruces con pocas categorías de nombre corto comparten lámina
  const breves = M.varias ? cruces.filter((c) => c.filas.length <= 3 && c.filas.every((f) => f.nombre.length <= 16)) : [], par = breves.length > 1 ? breves.slice(0, 2) : [];
  for (const c of cruces) if (c === par[0]) {
    const l = nueva(); panel(l); leyenda(l, 50); const en = m.dos ? ` en ${nombres[0].toLowerCase()} y ${nombres[1].toLowerCase()}` : "";
    par.forEach((x, k) => { const n = par.map((y) => y.filas.length), w = Math.round((768 * n[k]) / (n[0] + n[1])), z = k ? 1228 - w : 436; l.texto(z + 4, 92, w - 8, 28, [[[x.nombre, 21, C.tinta, 1]]], { ancla: "ctr" }); l.grafico(z, 128, w, 470, graficoDeLamina(x, nombres, m, false, 12), leida(x)); l.texto(z + 4, 606, w - 8, 60, [[[`${basesDe(x, en)}.`, 14, C.tinta2]]]); }); pie(l, 440, baseTexto);
  } else if (c !== par[1]) for (const x of enPartes(c, enBarras(c) ? 8 : MAX)) {
    const largo = enBarras(c);
    conPanel(x.nombre, 508, graficoDeLamina(x, nombres, m, largo), leida(x), `${basesDe(x, m.dos ? ` en ${nombres[0].toLowerCase()} y ${nombres[1].toLowerCase()}` : "")}.`, largo);
  }
  if (!m.periodos && !cruces.length && m.mediciones.length < 3 && (M.varias || !m.preguntas.length)) { const l = nueva(); panel(l); l.texto(440, 96, 784, 420, [...m.oraciones, m.cuenta].map((x) => [[x, 26, C.tinta]]), { tras: 16 }); pie(l, 440, baseTexto); }
  if (M.varias) return;
  if (m.mismos) {
    const { casos, cifras, notas } = filasDeMismos(m, nombres), t = tituloDeMismos(m), conNotas = (l) => { const t1 = l.piezas.at(-1); if (notas.length) l.texto(64, t1.y + t1.h + 28, AN - 128, 90, notas.map((x) => [[x, 18, C.tinta2]]), { tras: 6 }); };
    if (cifras) { const l = nueva(); titulo(l, t); l.tabla(64, 150, [AN - 128 - 690, 230, 230, 230], cifras, 76); conNotas(l); pie(l, 64, baseTexto); }
    const [cab, ...filas] = casos ?? [[]], k = cab.length > 6 ? 124 : 150;
    for (let i = 0; i < filas.length; i += FILAS) { const s = nueva(); titulo(s, `${t}${filas.length > 1 ? ", por grupo" : cifras ? ", cambio" : ""}${filas.length > FILAS ? `, ${i / FILAS + 1} de ${Math.ceil(filas.length / FILAS)}` : ""}`); s.tabla(64, 150, [AN - 128 - k * (cab.length - 1), ...Array(cab.length - 1).fill(k)], [cab, ...filas.slice(i, i + FILAS)], 68); if (!cifras && i + FILAS >= filas.length && filas.length - i < FILAS - 1) conNotas(s); pie(s, 64, `Cada fila cuenta ${m.varios} con registro en las dos mediciones${inventados}`); }
  }
  if (m.grupos) { const l = nueva(); titulo(l, "Comparación entre grupos"); l.notas(...notasDe(m)); l.tabla(64, 150, [380, 210, 210, 172, 180], [["Grupo", ...nombres, m.pct ? "Cambio, en puntos" : "Cambio", "Rango del cambio"], ...filasDeGrupos(m)], 68); const t1 = l.piezas.at(-1); if (textoGrupos(m)) l.texto(64, t1.y + t1.h + 28, AN - 128, 120, [[[textoGrupos(m), 18, C.tinta2]]]); pie(l, 64, baseTexto); }
  for (const q of m.preguntas) { const { g, lamina } = graficoPregunta(q, 16), alto = Math.min(440, lamina), d = nueva(); titulo(d, q.pregunta); d.notas(...notasDe(m)); d.grafico(56, 140, AN - 112, alto, g, q.distribucion.map((x) => `${x.nombre}: ${x.partes.map((y) => `${y.rotulo}, ${pc(y.pct)}`).join("; ")}`).join(". ")); d.texto(64, 170 + alto, AN - 128, 60, [[[`Suman al indicador: ${q.distribucion[0].partes.filter((x) => x.suma).map((x) => x.rotulo).join(", ")}.`, 18, C.tinta2]]]); pie(d, 64, baseTexto); }
}

export const escribirPresentacion = (m, hoy) => archivoDe(laminasDe(m, hoy), m);
/** @param laminas lista de piezas por lámina @returns Uint8Array */
export function archivoDe(laminas, m) {
  const ns = `xmlns:a="${NS}/drawingml/2006/main" xmlns:r="${REL}" xmlns:p="${P}"`, grupo = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
  const ph = `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Título"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="${64 * U}" y="${48 * U}"/><a:ext cx="${1152 * U}" cy="${56 * U}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="es-PE"/><a:t>Título</a:t></a:r></a:p></p:txBody></p:sp>`;
  const conNotas = laminas.some((l) => l.notas?.length), hueco = (tipo, id, nombre, pos, texto) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${nombre}"/><p:cNvSpPr><a:spLocks noGrp="1"${tipo === "sldImg" ? ' noRot="1" noChangeAspect="1"' : ""}/></p:cNvSpPr><p:nvPr><p:ph type="${tipo}"${tipo === "body" ? ' idx="1"' : ""}/></p:nvPr></p:nvSpPr><p:spPr>${pos}</p:spPr>${texto === undefined ? "" : `<p:txBody><a:bodyPr/><a:lstStyle/>${texto.map((t) => `<a:p><a:r><a:rPr lang="es-PE"/><a:t>${esc(t)}</a:t></a:r></a:p>`).join("")}</p:txBody>`}</p:sp>`;
  const nivel = Array.from({ length: 9 }, (_, i) => `<a:lvl${i + 1}pPr><a:defRPr sz="1800">${limpia(C.tinta)}<a:latin typeface="${LETRA}"/></a:defRPr></a:lvl${i + 1}pPr>`).join("");
  const color = (n, v) => `<a:${n}><a:srgbClr val="${v}"/></a:${n}>`, sel = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const partes = {
    "_rels/.rels": relaciones([["rId1", "officeDocument", "ppt/presentation.xml"], ["rId2", `${NS}/package/2006/relationships/metadata/core-properties`, "docProps/core.xml"]]), "docProps/core.xml": propiedades(`${m.estudio}. ${m.tipo}`),
    "ppt/presentation.xml": `${CAB}<p:presentation ${ns}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>${conNotas ? `<p:notesMasterIdLst><p:notesMasterId r:id="rIdN"/></p:notesMasterIdLst>` : ""}<p:sldIdLst>${laminas.map((_, i) => `<p:sldId id="${256 + i}" r:id="rIdL${i + 1}"/>`).join("")}</p:sldIdLst><p:sldSz cx="${AN * U}" cy="${AL * U}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
    "ppt/_rels/presentation.xml.rels": relaciones([["rId1", "slideMaster", "slideMasters/slideMaster1.xml"], ["rId2", "theme", "theme/theme1.xml"], ...(conNotas ? [["rIdN", "notesMaster", "notesMasters/notesMaster1.xml"]] : []), ...laminas.map((_, i) => [`rIdL${i + 1}`, "slide", `slides/slide${i + 1}.xml`])]),
    "ppt/slideMasters/slideMaster1.xml": `${CAB}<p:sldMaster ${ns}><p:cSld><p:bg><p:bgPr>${limpia("FFFFFF")}<a:effectLst/></p:bgPr></p:bg><p:spTree>${grupo}${ph}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr algn="l"><a:defRPr sz="2600" b="1">${limpia(C.tinta)}<a:latin typeface="${LETRA}"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle>${nivel}</p:bodyStyle><p:otherStyle>${nivel}</p:otherStyle></p:txStyles></p:sldMaster>`,
    "ppt/slideMasters/_rels/slideMaster1.xml.rels": relaciones([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"], ["rId2", "theme", "../theme/theme1.xml"]]),
    "ppt/slideLayouts/slideLayout1.xml": `${CAB}<p:sldLayout ${ns} type="titleOnly" preserve="1"><p:cSld name="Solo título"><p:spTree>${grupo}${ph}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`,
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels": relaciones([["rId1", "slideMaster", "../slideMasters/slideMaster1.xml"]]),
    "ppt/theme/theme1.xml": `${CAB}<a:theme xmlns:a="${NS}/drawingml/2006/main" name="Informe"><a:themeElements><a:clrScheme name="Informe">${color("dk1", C.tinta)}${color("lt1", "FFFFFF")}${color("dk2", C.tinta2)}${color("lt2", C.suave)}${color("accent1", C.marca)}${color("accent2", C.base)}${color("accent3", C.marca2)}${color("accent4", C.marca3)}${color("accent5", C.fuerte)}${color("accent6", C.no)}${color("hlink", C.marca)}${color("folHlink", C.fuerte)}</a:clrScheme><a:fontScheme name="Informe"><a:majorFont><a:latin typeface="${LETRA}"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="${LETRA}"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Informe"><a:fillStyleLst>${sel.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${`<a:ln w="9525">${sel}</a:ln>`.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${"<a:effectStyle><a:effectLst/></a:effectStyle>".repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${sel.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`,
  };
  const tipos = { "/ppt/presentation.xml": "officedocument.presentationml.presentation.main", "/ppt/slideMasters/slideMaster1.xml": "officedocument.presentationml.slideMaster", "/ppt/slideLayouts/slideLayout1.xml": "officedocument.presentationml.slideLayout", "/ppt/theme/theme1.xml": "officedocument.theme", "/docProps/core.xml": "package.core-properties" };
  if (conNotas) {
    const lugar = (x, y, w, h) => `<a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>`;
    partes["ppt/notesMasters/notesMaster1.xml"] = `${CAB}<p:notesMaster ${ns}><p:cSld><p:bg><p:bgPr>${limpia("FFFFFF")}<a:effectLst/></p:bgPr></p:bg><p:spTree>${grupo}${hueco("sldImg", 2, "Lámina", lugar(685800, 1143000, 5486400, 3086100))}${hueco("body", 3, "Notas", lugar(685800, 4400550, 5486400, 3600450), ["Notas"])}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:notesStyle>${nivel.replaceAll('sz="1800"', 'sz="1200"')}</p:notesStyle></p:notesMaster>`;
    partes["ppt/notesMasters/_rels/notesMaster1.xml.rels"] = relaciones([["rId1", "theme", "../theme/theme2.xml"]]); partes["ppt/theme/theme2.xml"] = partes["ppt/theme/theme1.xml"]; tipos["/ppt/notesMasters/notesMaster1.xml"] = "officedocument.presentationml.notesMaster"; tipos["/ppt/theme/theme2.xml"] = "officedocument.theme";
  }
  const graficos = [];
  laminas.forEach((piezas, i) => {
    const propios = [], formas = piezas.map((f, k) => { if (f.g) propios.push(f.g); return xml[f.clase](f, k + 2, propios.length); });
    partes[`ppt/slides/slide${i + 1}.xml`] = `${CAB}<p:sld ${ns}><p:cSld><p:spTree>${grupo}${formas.join("")}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
    partes[`ppt/slides/_rels/slide${i + 1}.xml.rels`] = relaciones([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"], ...(piezas.some((f) => f.clase === "logo") ? [["rIdLogo", "image", "../media/logo.png"]] : []), ...piezas.filter((f) => f.clase === "foto").map((f) => [`rIdF${f.n}`, "image", `../media/imagen${f.n}.jpeg`]), ...(piezas.notas?.length ? [["rIdN", "notesSlide", `../notesSlides/notesSlide${i + 1}.xml`]] : []), ...propios.map((g, k) => { graficos.push(g); return [`rIdG${k + 1}`, "chart", `../charts/chart${graficos.length}.xml`]; })]);
    tipos[`/ppt/slides/slide${i + 1}.xml`] = "officedocument.presentationml.slide";
    if (!piezas.notas?.length) return;
    partes[`ppt/notesSlides/notesSlide${i + 1}.xml`] = `${CAB}<p:notes ${ns}><p:cSld><p:spTree>${grupo}${hueco("sldImg", 2, "Lámina", "")}${hueco("body", 3, "Notas", "", piezas.notas)}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`;
    partes[`ppt/notesSlides/_rels/notesSlide${i + 1}.xml.rels`] = relaciones([["rId1", "notesMaster", "../notesMasters/notesMaster1.xml"], ["rId2", "slide", `../slides/slide${i + 1}.xml`]]);
    tipos[`/ppt/notesSlides/notesSlide${i + 1}.xml`] = "officedocument.presentationml.notesSlide";
  });
  for (const f of laminas.flat()) if (f.clase === "foto") partes[`ppt/media/imagen${f.n}.jpeg`] = bytesDeImagen(f.imagen);
  if (m.aspecto.logo) partes["ppt/media/logo.png"] = logoEn(m.aspecto, 1, 1).bytes;
  ponerGraficos("ppt", graficos, partes, tipos);
  return paquete(partes, tipos, temaCompleto(m.aspecto));
}
