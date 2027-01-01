// Lo que pide atención en un estudio, en el orden en que conviene atenderlo. Funciones puras.
//
// Cada asunto: { id, nivel: "alto" | "medio" | "bajo", texto, detalle, accion, ir: [vista, elemento] }
// alto: detiene una cifra o ya venció. medio: puede cambiar una cifra o su comparación. bajo: conviene hacerlo antes de entregar.
import { CONTINUO, cifraEnTexto, conIndicador, enLista, faltaEn, hayMeta, llega, quedaria, nombreIndicador, nombreMedicion, nombreVariable } from "./estandar.js";
import { cambiosDesdeCopia, cambiosDesdeEntrega } from "./entregas.js";
import { porDecidir } from "./cambios.js";
import { enBreve } from "./cambios-texto.js";
import { fijadaEn } from "./fijados.js";
import { limpio } from "../util.js";
import { cambio, contraste, informadasDe } from "./informadas.js";
import { calcular, equivalencia, medicionesConDatos } from "./indicador.js";
import { porResolver } from "./ordenar.js";
import { codigosParecidos } from "./parecidos.js";
import { estadoPedidos, sinFuente } from "./pedidos.js";

const PRONTO = 7, dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000), n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const algunos = (l) => (l.length > 3 ? `${l.slice(0, 3).join(", ")} y ${l.length - 3} más` : enLista(l));

/** @param errores lo que falta en el estándar. orden y rev son null si no se puede calcular. hoy: "AAAA-MM-DD" */
export function asuntos(e, { orden, rev, errores, hoy }) {
  const out = [], poner = (id, nivel, texto, detalle, accion, ...ir) => out.push({ id, nivel, texto, detalle, accion, ir }), listos = e.indicadores.filter((i) => !faltaEn(e, i));
  if (errores.length) poner("estandar", orden ? "medio" : "alto", "El estándar está incompleto", `${errores[0].texto}${errores.length > 1 ? `. Hay ${n(errores.length - 1, "asunto más", "asuntos más")}` : ""}.`, "Completar", "estandar");
  const pedidos = estadoPedidos(e, null, hoy), vencidas = pedidos.filter((p) => p.estado === "vencida"), pronto = pedidos.filter((p) => p.estado === "pendiente" && p.limite && dias(hoy, p.limite) <= PRONTO);
  const quien = (p) => `${p.nombre}${p.responsable ? ` (${p.responsable})` : ""}`;
  if (vencidas.length) poner("vencidas", "alto", vencidas.length === 1 ? "Una fuente prevista venció" : `${vencidas.length} fuentes previstas vencieron`, `${algunos(vencidas.map(quien))}.`, "Ver fuentes", "fuentes");
  if (orden && !e.fuentes.length) poner("sin-fuentes", "alto", "Todavía no hay fuentes cargadas", pedidos.length ? `Se ${pedidos.length === 1 ? "espera 1" : `esperan ${pedidos.length}`}.` : "Se carga un archivo, se transcriben documentos o se pide a cada responsable.", "Ir a Fuentes", "fuentes");
  if (rev) {
    const k = porResolver(rev); // rev llega sin lo que quedó así al fijar los datos
    if (k) {
      // El indicador cuya cifra depende más de lo que falta
      const abiertas = medicionesConDatos(e).flatMap((m) => listos.map((i) => { const w = conIndicador(e, i.id), c = calcular(w, orden, m.id); return { i, w, m, c, ancho: c.minimo === null || c.maximo === null || c.pendientes === c.sinDato ? -1 : (c.maximo - c.minimo) / (Math.abs(c.maximo) || 1) }; })).filter((x) => x.ancho > 0).sort((a, b) => b.ancho - a.ancho)[0];
      poner("revision", "medio", n(k, "dato por revisar", "datos por revisar"), abiertas ? `"${nombreIndicador(abiertas.i)}" ${abiertas.m.id === CONTINUO ? "" : `en ${abiertas.m.nombre.toLowerCase()} `}${quedaria((x) => cifraEnTexto(abiertas.i, x), abiertas.c)}.` : "", "Revisar", "decisiones");
    }
  }
  const piden = porDecidir(e);
  if (piden.length) poner("solicitudes", "medio", n(piden.length, "solicitud por decidir", "solicitudes por decidir"), `${limpio(piden[0].autor) || "Sin nombre"}: ${enBreve(e, piden[0].partes)}.`, "Revisar", "estandar");
  const parecidos = codigosParecidos(e, orden);
  if (parecidos.length) poner("parecidos", "medio", parecidos.length === 1 ? "Dos códigos parecen del mismo caso" : `${parecidos.length} casos parecen tener el código escrito de más de una forma`, `${algunos(parecidos.map((g) => `"${g.queda}" y "${g.otros[0]}"`))}.`, "Revisar", "decisiones");
  for (const x of sinFuente(e)) poner(`sin-fuente-${x.medicion.id}`, "medio", `Ninguna fuente de ${x.medicion.nombre.toLowerCase()} trae ${n(x.preguntas.length, "pregunta", "preguntas")}`, `${algunos(x.preguntas.map((v) => `"${nombreVariable(v)}"`))}.`, "Ver fuentes", "fuentes");
  const ms = medicionesConDatos(e);
  if (orden && ms.length > 1) {
    const [a, b] = [ms[0], ms.at(-1)], l = listos.map((i) => ({ i, x: equivalencia(conIndicador(e, i.id), a.id, b.id) })), no = l.filter((y) => y.x.nivel === "no"), duda = l.filter((y) => y.x.razones.some((r) => r.texto.startsWith("Falta confirmar"))), par = `${a.nombre.toLowerCase()} y ${b.nombre.toLowerCase()}`;
    if (duda.length) poner("equivalencia", "medio", `Falta confirmar si las preguntas de ${par} son equivalentes`, `Afecta ${algunos(duda.map((y) => `"${nombreIndicador(y.i)}"`))}.`, "Confirmar", "fuentes");
    if (no.length) poner("no-comparable", "bajo", `${no.length === 1 ? "Un indicador no se puede" : `${no.length} indicadores no se pueden`} comparar entre ${par}`, `${algunos(no.map((y) => `"${nombreIndicador(y.i)}"`))}.`, "Ver la razón", "indicador", "comparacion");
  }
  if (pronto.length) poner("pronto", "bajo", pronto.length === 1 ? "Una fuente prevista vence pronto" : `${pronto.length} fuentes previstas vencen pronto`, `${algunos(pronto.map((p) => { const d = dias(hoy, p.limite); return `${quien(p)}, ${d === 0 ? "hoy" : d === 1 ? "mañana" : `en ${d} días`}`; }))}.`, "Ver fuentes", "fuentes");
  if (listos.length && !errores.length && !e.fijada) poner("definicion", "bajo", "La definición no está fijada", e.fuentes.length ? "La constancia indicará que los datos se cargaron antes." : "Fijarla antes de cargar datos deja constancia de que no se cambió al ver los resultados.", "Fijar", "estandar");
  // La última que se comunicó, y las que se registraron al fijar los datos de una medición
  const vistas = orden ? informadasDe(e) : [], avisan = [vistas.findLast((x) => !x.fija), ...new Set(vistas.filter((x) => x.fija && fijadaEn(e, x.fija)).map((x) => vistas.findLast((y) => y.fija === x.fija)))].filter(Boolean);
  for (const ultima of avisan) {
    const l = contraste(e, orden, ultima).filas.filter(cambio), t = (c, x) => cifraEnTexto(e.indicadores.find((i) => i.id === c.indicador), x);
    if (l.length) poner(ultima.fija ? `fijados-${ultima.fija}` : "informadas", "medio", l.length === 1 ? `Una cifra de "${ultima.documento}" cambió` : `${l.length} cifras de "${ultima.documento}" cambiaron`, `"${l[0].nombre}"${l[0].medicion === CONTINUO ? "" : `, ${nombreMedicion(l[0].medicion).toLowerCase()}`}: ${l[0].hoy === null ? "ya no se calcula" : `de ${t(l[0], l[0].cifra)} a ${t(l[0], l[0].hoy)}`}.`, "Ver diferencias", "entregas");
  }
  if (e.entrega && cambiosDesdeEntrega(e).length) poner("entrega", "bajo", "El último expediente está desactualizado", `Después de descargarlo, ${cambiosDesdeEntrega(e).length > 1 || cambiosDesdeEntrega(e)[0].startsWith("las") ? "cambiaron" : "cambió"} ${enLista(cambiosDesdeEntrega(e))}.`, "Ver entregas", "entregas");
  if (!e.ejemplo && e.fuentes.length && (!e.copia || cambiosDesdeCopia(e).length)) poner("copia", "bajo", e.copia ? "La copia del estudio está desactualizada" : "El estudio no tiene copia en un archivo", "Si se borran los datos del navegador, el estudio se pierde.", "", "inicio");
  const peso = { alto: 0, medio: 1, bajo: 2 }; return out.sort((a, b) => peso[a.nivel] - peso[b.nivel]);
}

/** Todos los indicadores con su cifra en cada medición y su situación frente a la meta. */
export function cifrasPorMedicion(e, orden) {
  const ms = orden ? medicionesConDatos(e) : [];
  return { mediciones: ms, filas: e.indicadores.map((i) => {
    const falta = faltaEn(e, i), w = falta ? null : conIndicador(e, i.id), valores = ms.map((m) => { const c = w && calcular(w, orden, m.id); return c?.total ? c : null; }), u = valores.findLast((c) => c?.cifra !== null && c) ?? null;
    const llegan = (x) => llega(w.indicador, x), abierta = u && u.pendientes > 0 && (u.minimo === null || u.maximo === null || llegan(u.minimo) !== llegan(u.maximo));
    return { indicador: i, falta, vista: w, valores, meta: !w || !hayMeta(w.indicador) || !u ? "" : abierta ? "Por confirmar" : llegan(u.cifra) ? "Alcanzada" : "No alcanzada" };
  }) };
}
