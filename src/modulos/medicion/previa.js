// Lee un archivo y propone qué hoja, qué columnas y qué medición. No guarda nada.
import { esConsulta } from "../../datos/consulta.js";
import { armarFuente, columnasSinUso, pesosElegidos, emparejar, faltaParaCargar, hojaPrincipal, medicionDelTexto, nombreDeArchivo, proponerAjustes, proponerFijos, yaCargados } from "../../datos/fuentes.js";
import { conCabecera, conHojasGiradas, conHojasUnidas, corteDeMedicion, filaDeEncabezado, filasOcultas, hojaDelEstandar, hojasConDatos, nombresDe, sinOcultas, tablaDesde } from "../../datos/hojas.js";
import { columnasDeTablas, faltaEnTabla, juntarPorCodigo, proponerTablas, repartirTabla, tablaPropia } from "../../datos/integrantes.js";
import { leerArchivo } from "../../datos/kobo.js";
import { conTablasAlLado } from "../../datos/al-lado.js";
import { conColumnasPorMedicion } from "../../datos/por-medicion.js";
import { conColumnasPorMes } from "../../datos/por-mes.js";
import { ajusteEnTexto, faltaEnAjuste } from "../../dominio/medicion/ajustes.js";
import { conHojasLargas } from "../../datos/largas.js";
import { conHojasPorModulo, hojasAparte } from "../../datos/por-modulo.js";
import { corteQueRepite, medicionDeHoja, medicionDicha } from "../../datos/momentos.js";
import { conMarcas } from "../../datos/marcas.js";
import { leerPlantilla } from "../../datos/plantilla.js";
import { juntarSeparadas } from "../../datos/separadas.js";
import { porRellenar, rellenar } from "../../datos/rellenar.js";
import { actualizarFuente } from "../../dominio/medicion/actualizar.js";
import { fijadaEn } from "../../dominio/medicion/fijados.js";
import { ordenar, porResolver, revision } from "../../dominio/medicion/ordenar.js";
import { MEDICIONES, medicionEnFrase, primeraMedicion, identificacion, nombreVariable, paraCargar, preguntasDe } from "../../dominio/medicion/estandar.js";
import { pedidoDelArchivo } from "../../dominio/medicion/pedidos.js";
import { clasesEn } from "../../dominio/medicion/personales.js";
import { enBase } from "../../dominio/medicion/repeticiones.js";
import { clave, limpio } from "../../dominio/util.js";
import { contar } from "../../textos/formatos.js";

/** Vuelve a proponer las columnas cuando cambia la hoja o la fila de encabezado. */
export function conTabla(e, previa, iHoja, fila, sinTotales = true, corte = null) {
  const vacias = previa.fijosDe ? [] : porRellenar(e, previa.hojas[iHoja], fila), rellena = previa.sinRellenar ? previa.hojas[iHoja] : rellenar(previa.hojas[iHoja], fila, vacias), entera = previa.sinOcultas && iHoja === previa.iHoja ? sinOcultas(rellena) : rellena;
  const junta = juntarSeparadas(e, { ...tablaDesde(entera, fila, { sinTotales, corte, nombres: nombresDe(e) }), arriba: previa.hojas[iHoja].filas[fila - 1] ?? [] }), hoja = { ...conMarcas(e, junta, junta.arriba), ...(previa.hojas[iHoja].porMes && { porMes: true }) }, pares = { ...emparejar(e, hoja), ...Object.fromEntries(Object.entries(hoja.marcas ?? {}).map(([v, m]) => [v, { columna: m.columna, por: "marcas" }])) }, antes = e.fuentes.find((f) => f.id === previa.reemplaza)?.columnas;
  const columnas = Object.fromEntries(Object.entries(pares).map(([v, x]) => [v, x.columna]));
  if (antes) for (const v of paraCargar(e)) { const j = hoja.filas[0].indexOf(antes[v.id]); if (antes[v.id] && j >= 0) columnas[v.id] = j; } // la fuente ya tenía sus columnas elegidas
  const codigo = columnas[identificacion(e).id], propias = previa.fijosDe ? {} : tablaPropia(e, hoja, codigo), unir = { ...(!previa.fijosDe && proponerTablas(e, previa.hojas, iHoja, hoja, codigo)), ...Object.fromEntries(Object.entries(propias).map(([k, t]) => [k, { iHoja, fila, ...t }])) };
  const deCadaUno = new Set(Object.values(propias).flatMap((t) => Object.values(t.columnas))); for (const v of Object.keys(columnas)) if (deCadaUno.has(columnas[v])) delete columnas[v];
  const texto = previa.hojas[iHoja], previos = e.fuentes.find((f) => f.id === previa.reemplaza)?.fijos, fijos = previa.fijosDe ?? previos ?? proponerFijos(e, [nombreDeArchivo(previa.archivo), texto.nombre, ...texto.filas.slice(0, fila).flat()], columnas);
  const ajustes = previa.fijosDe ? {} : proponerAjustes(e, hoja, columnas, e.fuentes.find((f) => f.id === previa.reemplaza)?.ajustes);
  return { ...previa, iHoja, fila, sinTotales, corte, hoja, ajustes, sinOcultas: iHoja === previa.iHoja && previa.sinOcultas, ocultas: filasOcultas(previa.hojas[iHoja], fila, previa.hojas), rellenas: vacias.map((x) => x.columna), aparte: previa.fijosDe ? [] : hojasAparte(e, previa.hojas, iHoja, Object.values(unir).map((t) => t.iHoja)), por: antes ? {} : pares, columnas, unir, fijos, porArchivo: previa.fijosDe || previos ? {} : fijos };
}

/** Lo que se va a cargar: la hoja con una fila por registro, las tablas repartidas y las variables que salen de ellas. */
export function conIntegrantes(e, previa) {
  const codigo = previa.columnas[identificacion(e).id], elegidas = enBase(e).filter((r) => previa.unir[r.id]), falta = elegidas.map((r) => faltaEnTabla(r, previa.unir[r.id])).find(Boolean) ?? paraCargar(e).filter((v) => previa.columnas[v.id] !== undefined && previa.ajustes?.[v.id]).map((v) => { const x = faltaEnAjuste(previa.ajustes[v.id]); return x && `${x}: ${nombreVariable(v)}`; }).find(Boolean) ?? (previa.hoja.filas.length > 1 ? "" : previa.corte ? `Ninguna fila tiene "${previa.corte.valor}" en "${previa.corte.columna}"` : "La hoja no tiene registros"), listas = elegidas.filter((r) => !faltaEnTabla(r, previa.unir[r.id]));
  const suya = (r) => previa.unir[r.id].iHoja === previa.iHoja, hoja = codigo !== undefined && listas.some(suya) ? juntarPorCodigo(e, previa.hoja, codigo) : previa.hoja;
  const tablas = listas.map((r) => { const t = previa.unir[r.id]; return repartirTabla(e, r, { ...t, ...(suya(r) && { une: codigo }), hija: suya(r) ? previa.hoja : tablaDesde(previa.hojas[t.iHoja], t.fila) }, hoja, codigo); });
  const extra = columnasDeTablas(e, tablas, previa.columnas);
  return { ...previa, hoja, tablas, extra, falta, puestas: { ...previa.columnas, ...Object.fromEntries(Object.keys(extra).map((v) => [v, `tabla ${v}`])) } };
}

export const dePedido = (q) => ({ pedido: q.id, nombre: q.nombre, medicion: q.medicion });
/** Si el responsable tiene a su cargo una región y el archivo no la trae, el valor vale para todo el archivo. */
export const conParteDe = (q, p) => (q?.parte && p.columnas[q.parte.variable] === undefined ? { ...p, fijos: { ...p.fijos, [q.parte.variable]: q.parte.valor } } : p);

/** Hojas iguales van una debajo de otra. Si traen preguntas distintas de los mismos casos, se unen por el código. Las dos hojas de un archivo de SPSS o Stata son la misma tabla. */
const unir = (e, hojas, archivo) => { const l = conHojasUnidas(e, hojas); if (/\.(z?sav|dta)$/i.test(archivo)) return hojas.map((h, i) => (i ? { ...h, deHojas: [hojas[0].nombre] } : h)); return l.length > hojas.length ? l : conHojasPorModulo(e, hojas); };

/** Los meses en columnas se pasan a filas solo si el estudio sigue en el tiempo y tiene una fecha donde ponerlos. */
const porMes = (e, hojas, archivo) => (e.continuo && e.variables.some((v) => v.fecha && !v.base) ? conColumnasPorMes(hojas, archivo) : hojas);

/** Al actualizar, las filas de la misma medición, aunque la columna o su valor se llamen ahora de otra forma. Si no están, queda la de antes y no hay nada que cargar. */
function corteAlActualizar(e, p, f) {
  const l = p.hoja.partes, igual = f.corte && l.find((x) => x.columna === f.corte.columna), otra = corteDeMedicion(l, MEDICIONES) ?? corteQueRepite(p.hoja, p.columnas[identificacion(e).id]), parte = igual ?? l.find((x) => x.columna === otra?.columna);
  const valor = parte && ((f.corte && parte.valores.find((v) => clave(v) === clave(f.corte.valor))) ?? parte.valores.find((v) => medicionDicha(v) === f.medicion)); return valor ? { columna: parte.columna, valor } : f.corte;
}
export async function leerPrevia(e, f, reemplaza) {
  const hojas = leerArchivo(f.name, new Uint8Array(await f.arrayBuffer())), plantilla = !esConsulta(hojas) && leerPlantilla(e, hojas), todas = e.fuentes.map((x) => x.medicion);
  const base = { archivo: f.name, nombre: nombreDeArchivo(f.name), medicion: !todas.length ? primeraMedicion(e) : todas.every((m) => m === todas[0]) ? todas[0] : "", pregunta: "sin_confirmar", pedido: "", reemplaza, pesos: e.fuentes.find((x) => x.id === reemplaza)?.pesos }; // al actualizar vale la columna de pesos que ya se eligió
  if (esConsulta(hojas)) throw new Error("Es una consulta con respuestas. Se carga en Revisión, en Consultas a las fuentes");
  if (plantilla) {
    if (plantilla.deOtro) throw new Error("La plantilla es de otro estudio");
    if (plantilla.vacia) throw new Error("La plantilla no tiene ninguna respuesta");
    const p = plantilla.pedido, recibida = p && e.fuentes.some((x) => x.id === p.fuente) ? p.fuente : undefined;
    return conTabla(e, { ...base, ...(p && { nombre: p.nombre, medicion: p.medicion, pedido: p.id }), pregunta: "igual", hojas: [plantilla.hoja], fijosDe: plantilla.fijos, reemplaza: reemplaza ?? recibida }, 0, 0);
  }
  const q = reemplaza ? null : pedidoDelArchivo(e, f.name); if (q) Object.assign(base, { ...dePedido(q), propuesto: q.id });
  hojaPrincipal(hojas); // rechaza un archivo vacío
  const utiles = conHojasLargas(e, conColumnasPorMedicion(e, conTablasAlLado(e, porMes(e, unir(e, hojasConDatos(hojas), f.name), f.name))), (l) => conHojasGiradas(e, l)).map((h) => (h.deHojas ? h : conCabecera(e, h))), i = hojaDelEstandar(e, utiles), fila = filaDeEncabezado(e, utiles[i].filas), p = conParteDe(q, conTabla(e, { ...base, hojas: utiles }, i, fila));
  const corte = e.continuo && !reemplaza ? null : reemplaza ? corteAlActualizar(e, p, e.fuentes.find((x) => x.id === reemplaza)) : corteDeMedicion(p.hoja.partes, MEDICIONES) ?? corteQueRepite(p.hoja, p.columnas[identificacion(e).id]);
  if (corte && !reemplaza) { // si la primera parte ya está cargada, se propone la siguiente
    const partes = [corte.valor, ...(p.hoja.partes.find((x) => x.columna === corte.columna)?.valores ?? []).filter((v) => v !== corte.valor)].map((valor) => conParte(e, p, { ...corte, valor }));
    const pedida = q && partes.find((x) => x.medicion === q.medicion); if (pedida) return pedida;
    const estan = partes.filter((x) => { const ya = x.medicion ? yaCargados(e, x.hoja, x.columnas, x.medicion) : { n: 0, total: 0 }; return ya.n > ya.total / 2; });
    return estan.length < partes.length ? { ...partes.find((x) => !estan.includes(x)), hechas: estan.map((x) => x.corte.valor) } : partes[0];
  }
  if (corte) return conParte(e, p, corte);
  if (reemplaza || q) return p;
  // El nombre o el título suelen decir la medición. Si no, y sus casos ya están cargados con las mismas preguntas, la elige la persona
  if (e.continuo) return p;
  const dicha = medicionDeHoja(utiles[i]) || medicionDelTexto(f.name, ...utiles[i].filas.slice(0, fila).flat()), ya = dicha || !p.medicion ? { n: 0 } : yaCargados(e, p.hoja, p.columnas, p.medicion);
  return { ...p, medicion: dicha || (ya.n > ya.total / 2 ? "" : p.medicion), porMedicion: Boolean(dicha) };
}
/** Carga solo una parte de las filas. El nombre y la medición siguen a esa parte. */
export function conParte(e, previa, corte) {
  const raiz = previa.raiz ?? previa.nombre, p = conTabla(e, { ...previa, raiz }, previa.iHoja, previa.fila, previa.sinTotales, corte);
  const dicha = corte && medicionDicha(corte.valor), porElegir = Boolean(corte && !dicha && corteQueRepite(conTabla(e, previa, previa.iHoja, previa.fila, previa.sinTotales).hoja, previa.columnas[identificacion(e).id])?.columna === corte.columna);
  return previa.reemplaza ? p : { ...p, porElegir, nombre: corte ? `${raiz}, ${corte.valor.toLowerCase()}` : raiz, medicion: dicha || (porElegir && !previa.pedido ? "" : previa.medicion) };
}

/** Cómo queda el estudio al cargar lo que se leyó. Si actualiza una fuente, resumen dice qué cambió. */
export function alCargar(e, previa, cargada) {
  const antes = previa.reemplaza && e.fuentes.find((x) => x.id === previa.reemplaza);
  if (antes) { const { resumen, ...cambio } = actualizarFuente(e, antes, armarFuente(e, { ...conIntegrantes(e, previa), nombre: antes.nombre, cargada })); return { f: cambio.fuentes.find((x) => x.id === antes.id), cambio, resumen }; }
  const f = armarFuente(e, { ...conIntegrantes(e, previa), cargada });
  return { f, cambio: { fuentes: [...e.fuentes, f], ...(previa.pedido && { pedidos: e.pedidos.map((p) => (p.id === previa.pedido ? { ...p, fuente: f.id } : p)) }) } };
}

const encabezado = (previa, v) => limpio(previa.hoja.filas[0][previa.columnas[v]]);
/** Las columnas que la app dedujo con dudas y nadie confirmó. Si otra fuente ya cargada tiene las mismas columnas para las mismas preguntas, es la misma plantilla y no se vuelve a preguntar. */
export function columnasDudosas(e, previa) {
  const puestas = paraCargar(e).filter((v) => previa.columnas[v.id] !== undefined), l = previa.vistas ? [] : puestas.filter((v) => previa.por[v.id] && previa.por[v.id].por !== "nombre");
  return l.length && e.fuentes.some((f) => puestas.every((v) => f.columnas[v.id] === encabezado(previa, v.id))) ? [] : l;
}
/** Preguntas sin columna en un archivo que trae columnas sin usar: puede que la columna se llame de otra forma. { preguntas: [variable], columnas: [encabezado] } o null */
export function sinSuColumna(e, previa) {
  if (previa.vistas || previa.faltantesVistas || previa.reemplaza || previa.pedido) return null;
  const hay = (v) => previa.columnas[v.id] !== undefined && previa.columnas[v.id] !== null && previa.columnas[v.id] !== "", preguntas = preguntasDe(e).filter((v) => v.clase !== "codigo" && v.clase !== "calculada" && !v.resume && !hay(v) && previa.fijos?.[v.id] === undefined); if (!preguntas.length) return null;
  const puestas = paraCargar(e).filter(hay); if (e.fuentes.some((f) => preguntas.every((v) => !f.columnas[v.id]) && puestas.every((v) => f.columnas[v.id] === encabezado(previa, v.id)))) return null; // la misma plantilla ya se cargó así
  const columnas = columnasSinUso(e, previa.hoja, previa.columnas); return columnas.length ? { preguntas, columnas } : null;
}
const forma = (previa) => JSON.stringify(previa.hoja.filas[0].map(limpio));
/** Archivos del lote con las mismas columnas y la misma duda, para responderla una sola vez. [{ dudosas: [{ v, columna, valores }], faltan: sinSuColumna, cuales: [posición en el lote] }] */
export function mismasDudas(e, lote) {
  const grupos = new Map();
  lote.forEach(({ previa }, k) => { if (!previa || previa.reemplaza) return; const d = columnasDudosas(e, previa), faltan = sinSuColumna(e, previa); if (!d.length && !faltan) return; const c = `${forma(previa)}|${d.map((v) => `${v.id}=${previa.columnas[v.id]}`)}`; if (grupos.has(c)) grupos.get(c).cuales.push(k); else grupos.set(c, { dudosas: d.map((v) => ({ v, columna: encabezado(previa, v.id) })), faltan, cuales: [k] }); });
  return [...grupos.values()].filter((g) => g.cuales.length > 1).map((g) => ({ ...g, dudosas: g.dudosas.map((d) => ({ ...d, valores: [...new Set(g.cuales.flatMap((k) => lote[k].previa.hoja.filas.slice(1, 20).map((f) => limpio(f[lote[k].previa.columnas[d.v.id]]))).filter(Boolean))].slice(0, 5) })) }));
}
/** Lo que una persona corrigió en un archivo vale para los del lote que tienen las mismas columnas. */
export const conLoCorregido = (lote, hecha) => lote.map((x) => (x.previa && !x.previa.reemplaza && forma(x.previa) === forma(hecha) ? { ...x, previa: { ...x.previa, columnas: hecha.columnas, ajustes: hecha.ajustes, pregunta: hecha.pregunta, faltantesVistas: true } } : x));
/** Cuántos datos de cada archivo quedarían por revisar si se cargaran todos, o null si todavía no se puede saber. */
export function dudasDelLote(e, lote) {
  let y = e; const ids = lote.map(({ previa }) => { if (!previa?.medicion && !previa?.reemplaza) return null; const l = conIntegrantes(y, previa); if (l.falta || faltaParaCargar({ ...y, fuentes: [] }, l.puestas, previa.nombre, previa.medicion, previa.fijos)) return null; const { f, cambio } = alCargar(y, previa, ""); y = { ...y, ...cambio }; return f.id; });
  const rev = revision(y, ordenar(y)); return ids.map((id) => (id === null ? null : porResolver(rev, { id })));
}

/** Por qué un archivo no puede cargarse junto con otros sin que alguien lo mire, o "". Lo que la app dedujo con dudas lo decide una persona. */
export function porMirar(e, previa) {
  const antes = previa.reemplaza && e.fuentes.find((f) => f.id === previa.reemplaza);
  if (antes) { // se actualiza sin mirar solo si no se pierde nada de lo que ya estaba
    if (fijadaEn(e, antes.medicion)) return `Los datos de ${medicionEnFrase(antes.medicion)} están fijados`;
    const l = conIntegrantes(e, previa), falta = l.falta || faltaParaCargar({ ...e, fuentes: [] }, l.puestas, antes.nombre, antes.medicion, previa.fijos); if (falta) return falta;
    const { resumen: r } = alCargar(e, previa, ""), pierde = [r.retiradas && contar(r.retiradas, "registro ya no está", "registros ya no están"), r.perdidas && contar(r.perdidas, "decisión se retira", "decisiones se retiran")].filter(Boolean).join(" y ");
    return pierde && `Actualiza "${antes.nombre}": ${pierde}`;
  }
  const l = conIntegrantes(e, previa), falta = l.falta || faltaParaCargar(e, l.puestas, previa.nombre, previa.medicion, previa.fijos); if (falta) return falta;
  const pesos = pesosElegidos(l.hoja, previa.pesos); if (pesos) return `Trae pesos de muestreo en "${pesos}"`;
  if (previa.corte) return `Tiene varias mediciones en "${previa.corte.columna}"`;
  if (previa.hojas[previa.iHoja].sinCabecera) return "La hoja no trae encabezados";
  const dudosas = columnasDudosas(e, previa); if (dudosas.length) return dudosas.length === 1 ? `La columna de "${nombreVariable(dudosas[0])}" se propuso por parecido` : `${contar(dudosas.length, "columna se propuso", "columnas se propusieron")} por parecido`;
  const convierte = paraCargar(e).find((v) => previa.columnas[v.id] !== undefined && previa.ajustes?.[v.id] && !e.fuentes.some((f) => f.ajustes?.[v.id] && f.columnas[v.id] === encabezado(previa, v.id))); if (convierte) return `"${nombreVariable(convierte)}" se lee con un ajuste: ${ajusteEnTexto(previa.ajustes[convierte.id], encabezado(previa, convierte.id))}`;
  const sin = sinSuColumna(e, previa); if (sin) return `Sin columna para ${sin.preguntas.length === 1 ? `"${nombreVariable(sin.preguntas[0])}"` : contar(sin.preguntas.length, "pregunta", "preguntas")}, y ${contar(sin.columnas.length, "columna sin usar", "columnas sin usar")}`;
  if (Object.values(previa.porArchivo ?? {}).some((x) => x !== undefined)) return "Un valor igual para todo el archivo";
  if (previa.ocultas) return `${contar(previa.ocultas, "fila está oculta", "filas están ocultas")} en el archivo`;
  if (previa.aparte?.length) return `También hay datos en la hoja "${previa.aparte[0]}"`;
  if (previa.rellenas?.length) return `"${previa.rellenas[0]}" está solo en la primera fila de cada grupo`;
  if (Object.keys(previa.unir ?? {}).length) return "Trae una fila por integrante";
  const personal = paraCargar(e).find((v) => { const c = previa.columnas[v.id]; return c !== undefined && clasesEn(v, l.hoja.filas.slice(1, 201).map((f) => f[c])).length; });
  return personal ? `Posible dato personal en "${nombreVariable(personal)}"` : "";
}

/** El mismo archivo otra vez, con las mismas columnas, actualiza la fuente que ya se cargó de él. Dos archivos con ese nombre en el mismo lote no cuentan. */
export async function leerOtraVez(e, a, estaban = e.fuentes) {
  const p = await leerPrevia(e, a); if (p.reemplaza || p.pedido || p.fijosDe) return p;
  const cab = new Set(p.hoja.filas[0].map(limpio)), l = estaban.filter((f) => f.archivo === a.name && !f.transcripcion && f.medicion === p.medicion && Object.values(f.columnas).filter(Boolean).every((c) => cab.has(c)));
  return l.length === 1 ? { ...(await leerPrevia(e, a, l[0].id)), porNombre: true } : p;
}

/** Lee varios archivos en orden. Cada uno se lee como si los anteriores ya estuvieran cargados. */
export async function leerLote(e, archivos) {
  const out = []; let y = e;
  for (const a of archivos) {
    try { const previa = await leerOtraVez(y, a, e.fuentes); if (!porMirar(y, previa)) y = { ...y, ...alCargar(y, previa, "").cambio }; out.push({ archivo: a.name, previa }); }
    catch (x) { out.push({ archivo: a.name, error: x.message }); }
  }
  return out;
}
/** El motivo de cada archivo del lote, contando los anteriores que sí se pueden cargar. */
export function motivosDelLote(e, lote) {
  let y = e; return lote.map((x) => { if (x.error) return x.error; const m = porMirar(y, x.previa); if (!m) y = { ...y, ...alCargar(y, x.previa, "").cambio }; return m; });
}
