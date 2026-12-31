// Contenido del informe de avance de una medición: qué se recibió, qué falta y quién responde por ello. No da cifras de los indicadores. Funciones puras.
import { creditos } from "./portada.js";
import { fijosEnTexto, MEDICIONES, nombreMedicion, nombreVariable } from "./estandar.js";
import { avance, deMedicion, gruposDe } from "./indicador.js";
import { aporteDe } from "./informe.js";
import { tablaDeFaltantes } from "./completitud.js";
import { revision } from "./ordenar.js";
import { ESTADO_PEDIDO, estadoPedidos, parteEnTexto } from "./pedidos.js";
import { retirador } from "./personales.js";

/** Mediciones con alguna fuente, recibida o prevista. */
export const medicionesEnCurso = (e) => MEDICIONES.filter((m) => [...e.fuentes, ...(e.pedidos ?? [])].some((x) => x.medicion === m.id));
/** La que eligió el equipo. Si no eligió, la última que ya tiene registros. */
export function medicionDelAvance(e) {
  const l = medicionesEnCurso(e), con = l.filter((m) => e.fuentes.some((f) => f.medicion === m.id));
  return (l.find((m) => m.id === e.informe?.avance?.medicion) ?? con.at(-1) ?? l.at(-1))?.id ?? null;
}
const n1 = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** @param hoy fecha AAAA-MM-DD @returns null si la medición no tiene fuentes recibidas ni previstas */
export function informeDeAvance(e, orden, medicion, hoy) {
  if (!medicionesEnCurso(e).some((m) => m.id === medicion)) return null;
  const quitar = retirador(e, orden, new Map()), pedidos = estadoPedidos(e, orden, hoy).filter((p) => p.medicion === medicion), rev = revision(e, orden), v = e.padron.length ? avance(e, orden, medicion) : null;
  /** La región o el grupo que cubre, si el nombre no lo dice ya. */
  const cubre = (f, p) => { const t = (p && parteEnTexto(e, p)) || (f && [fijosEnTexto(e, f)].flat().join(". ")) || ""; return (p?.nombre ?? f.nombre).includes(t.slice(t.indexOf(": ") + 2)) ? "" : quitar(t); };
  const fila = (f, p) => ({ nombre: quitar(p?.nombre ?? f.nombre), parte: cubre(f, p), responsable: p ? p.responsable || "Sin responsable" : "", limite: p?.limite ?? "", estado: p ? ESTADO_PEDIDO[p.estado] : ESTADO_PEDIDO.recibida, vencida: p?.estado === "vencida", ...(f ? { cargada: f.cargada, ...aporteDe(orden, f) } : { cargada: "", registros: 0, conDato: 0, porRevisar: 0, sinDato: 0, repetidos: 0 }) });
  const fuentes = [...e.fuentes.filter((f) => f.medicion === medicion).map((f) => fila(f, pedidos.find((p) => p.fuente === f.id))), ...pedidos.filter((p) => !p.fuente).map((p) => fila(null, p))], recibidas = fuentes.filter((f) => f.cargada).length, suma = (k) => fuentes.reduce((n, f) => n + f[k], 0);
  // Un dato por revisar es una respuesta sin interpretar. La misma respuesta puede estar en varios registros
  const porVariable = new Map(); for (const l of rev.pendientes.filter((x) => x.fuente.medicion === medicion)) { const k = nombreVariable(l.variable), a = porVariable.get(k) ?? { variable: k, respuestas: 0, registros: new Set() }; a.respuestas++; for (const r of l.registros) a.registros.add(r.id); porVariable.set(k, a); }
  const faltan = new Set(v?.faltan), grupos = v ? gruposDe(e) : [], delGrupo = (g) => e.padron.filter((x) => (g === null ? true : x.grupo === g));
  const parte = (nombre, l) => { const f = l.filter((x) => faltan.has(x.codigo)).map((x) => x.codigo); return { nombre, previstos: l.length, recibidos: l.length - f.length, faltan: f }; };
  const partes = !v ? [] : grupos.length ? [...grupos.map((g) => parte(g, delGrupo(g))), ...(e.padron.some((x) => !x.grupo) ? [parte("Sin grupo", e.padron.filter((x) => !x.grupo))] : [])] : [parte("Total", delGrupo(null))];
  const vencidas = fuentes.filter((f) => f.vencida).length, repetidos = rev.repetidos.filter((r) => r.medicion === medicion).length;
  return {
    faltantes: tablaDeFaltantes(e, orden, medicion),
    estudio: e.nombre, autor: creditos(e).join(". "), tipo: "Informe de avance", medicion: nombreMedicion(medicion), ejemplo: Boolean(e.ejemplo), aspecto: e.informe?.aspecto ?? {}, uno: e.uno, varios: e.varios,
    casos: v && { previstos: v.previstos, recibidos: v.recibidos, pct: v.previstos ? (100 * v.recibidos) / v.previstos : null }, registros: deMedicion(orden, medicion).length, fuentes, recibidas, porRevisar: suma("porRevisar"), partes,
    revisar: [...porVariable.values()].map((x) => ({ ...x, registros: x.registros.size })).sort((a, b) => b.registros - a.registros), texto: String(e.informe?.textos?.avance ?? "").trim(), conCodigos: !e.informe?.avance?.sinCodigos,
    notas: [...(vencidas ? [`${n1(vencidas, "fuente pasó", "fuentes pasaron")} su fecha límite.`] : []), ...(!v ? [`El estudio no tiene un padrón, así que no se calcula qué parte de los ${e.varios} se recibió.`] : v.fuera.length ? [`${n1(v.fuera.length, "código recibido no está", "códigos recibidos no están")} en el padrón y no ${v.fuera.length === 1 ? "cuenta" : "cuentan"} como avance.`] : []),
      ...(repetidos ? [`${n1(repetidos, "código está", "códigos están")} repetido${repetidos === 1 ? "" : "s"} con respuestas distintas. Falta elegir cuál se usa.`] : []), "Un registro recibido puede tener datos por revisar. Este informe no da cifras de los indicadores."],
  };
}
