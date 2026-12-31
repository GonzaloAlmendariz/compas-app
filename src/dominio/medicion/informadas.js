// Cifras informadas: lo que ya se comunicó a otras personas, para saber después si cambió, cuánto y por qué. Funciones puras.
//
// estudio.informadas = [{ id, fecha, documento, autor, cifras: [{ indicador, nombre, medicion, cifra, minimo, maximo, si?, conDato, pendientes }], estado }]
// estado es lo mínimo para explicar un cambio: la definición de ese día completa, y una huella de cada fuente y de cada decisión. No guarda respuestas ni códigos de casos.
//
// El cambio se reparte por pasos, siempre en este orden: lo que se retiró o se actualizó, las fuentes nuevas con las decisiones sobre sus valores, las demás decisiones y la definición.
// La suma de los pasos es la diferencia. Con otro orden, cada parte podría ser distinta.
import { idDesde, limpio } from "../util.js";
import { conIndicador, enLista, faltaEn, nombreIndicador, nombreMedicion, cifraEnTexto } from "./estandar.js";
import { calcular, medicionesConDatos } from "./indicador.js";
import { ordenar } from "./ordenar.js";

const huella = (x) => { let a = 0x811c9dc5; const t = JSON.stringify(x) ?? ""; for (let i = 0; i < t.length; i++) a = Math.imul(a ^ t.charCodeAt(i), 0x01000193); return (a >>> 0).toString(36); };
const deFuente = new WeakMap(), huellaFuente = (f) => { if (!deFuente.has(f)) deFuente.set(f, huella([f.medicion, f.columnas, f.fijos ?? null, f.filas])); return deFuente.get(f); };
const definicion = (e) => ({ variables: e.variables, indicadores: e.indicadores, reglas: e.reglas ?? [], secciones: e.secciones ?? [], repeticiones: e.repeticiones ?? [], ...(e.ponderar && { ponderar: true }) });
const DECISIONES = ["valores", "repetidos", "mantenidos"], loDecidido = (campo, d) => (campo === "valores" ? d.valor : campo === "repetidos" ? d.registro : 1), n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const huellas = (campo, o) => Object.fromEntries(Object.entries(o ?? {}).map(([k, d]) => [huella(k), huella(loDecidido(campo, d))]));

export const informadasDe = (e) => e.informadas ?? [];
/** La última vez que se informó esa cifra, con su documento y su fecha, o null. Fijar los datos no es informar. */
export const ultimaInformada = (e, indicador, medicion) => { const x = informadasDe(e).findLast((y) => !y.fija && y.cifras.some((c) => c.indicador === indicador && c.medicion === medicion)); return x ? { documento: x.documento, fecha: x.fecha, ...x.cifras.find((c) => c.indicador === indicador && c.medicion === medicion) } : null; };
export const faltaEnInforme = (x) => (!limpio(x.documento) ? "Falta el documento o destinatario" : !limpio(x.autor) ? "Falta la persona que registra" : "");

/** Registra las cifras del estudio como están ahora: todas, o las de una medición cuando se fijan sus datos. */
export function registrarCifras(e, orden, { documento, autor, fecha, medicion }) {
  const cifras = medicionesConDatos(e).filter((m) => !medicion || m.id === medicion).flatMap((m) => e.indicadores.filter((i) => !faltaEn(e, i)).map((i) => {
    const c = calcular(conIndicador(e, i.id), orden, m.id);
    return { indicador: i.id, nombre: nombreIndicador(i), medicion: m.id, cifra: c.cifra, minimo: c.minimo, maximo: c.maximo, ...(i.tipo === "porcentaje" && { si: c.si }), conDato: c.conDato, pendientes: c.pendientes };
  })).filter((c) => c.cifra !== null);
  const estado = { definicion: structuredClone(definicion(e)), fuentes: Object.fromEntries(e.fuentes.map((f) => [f.id, huellaFuente(f)])), ...Object.fromEntries(DECISIONES.map((k) => [k, huellas(k, e[k])])) };
  return { informadas: [...informadasDe(e), { id: idDesde("informe", informadasDe(e).map((x) => x.id)), fecha, documento: limpio(documento), autor: limpio(autor), ...(medicion && { fija: medicion }), cifras, estado }] };
}
export const quitarInforme = (e, id) => ({ informadas: informadasDe(e).filter((x) => x.id !== id) });

/** Qué cambió en el estudio desde ese registro, todavía sin medir su efecto. */
function novedades(e, x) {
  const s = x.estado, hay = new Set(e.fuentes.map((f) => f.id)), nuevas = e.fuentes.filter((f) => !s.fuentes[f.id]), actualizadas = e.fuentes.filter((f) => s.fuentes[f.id] && s.fuentes[f.id] !== huellaFuente(f)), retiradas = Object.keys(s.fuentes).filter((id) => !hay.has(id)).length;
  const ids = new Set(nuevas.map((f) => f.id)), siguen = {}, propias = {}; const decididas = {}, donde = (campo, k) => (campo === "repetidos" ? k.split("|")[0] : e.fuentes.find((f) => f.id === (campo === "valores" ? k.split("|")[1] : k.split("|")[1].slice(0, k.split("|")[1].lastIndexOf(":"))))?.medicion); let quitadas = 0;
  for (const campo of DECISIONES) {
    const antes = s[campo] ?? {}, vistas = new Set(); siguen[campo] = {};
    for (const [k, d] of Object.entries(e[campo] ?? {})) { const h = huella(k); vistas.add(h); if (antes[h] === huella(loDecidido(campo, d))) siguen[campo][k] = d; else if (campo === "valores" && ids.has(k.split("|")[1])) propias[k] = d; else { const m = donde(campo, k); decididas[m] = (decididas[m] ?? 0) + 1; } }
    quitadas += Object.keys(antes).filter((h) => !vistas.has(h)).length;
  }
  return { nuevas, actualizadas, retiradas, siguen, propias, decididas: Object.keys(decididas).length ? decididas : null, quitadas, definicion: huella(s.definicion) !== huella(definicion(e)) };
}

/**
 * Cada cifra informada frente a la de hoy.
 * @returns { filas: [{ ...cifra, hoy, cambio, causas: [{ texto, mueve }] }], cambiaron } hoy es null si ya no se puede calcular
 */
export function contraste(e, orden, x) {
  const d = novedades(e, x), igual = !d.nuevas.length && !d.actualizadas.length && !d.retiradas && !d.decididas && !d.quitadas && !d.definicion;
  if (igual) return { filas: x.cifras.map((c) => ({ ...c, hoy: c.cifra, cambio: 0, causas: [] })), cambiaron: 0 };
  const etapas = [], ids = new Set(d.nuevas.map((f) => f.id)), poner = (texto, y) => { let o; etapas.push({ texto, e: y, get orden() { return (o ??= y === e ? orden : ordenar(y)); } }); };
  const vieja = d.definicion ? { ...e, ponderar: undefined, ...x.estado.definicion } : e, de = (l, m) => l.filter((f) => f.medicion === m), nombres = (l) => enLista(l.map((f) => `"${f.nombre}"`));
  const decisiones = Object.fromEntries(DECISIONES.map((c) => [c, d.decididas || Object.keys(d.propias).length ? d.siguen[c] : e[c] ?? {}]));
  if (d.actualizadas.length || d.retiradas || d.quitadas) poner((m) => [de(d.actualizadas, m).length && `${de(d.actualizadas, m).length === 1 ? "Fuente actualizada" : "Fuentes actualizadas"}: ${nombres(de(d.actualizadas, m))}`, d.retiradas && n(d.retiradas, "fuente retirada", "fuentes retiradas"), d.quitadas && n(d.quitadas, "decisión retirada", "decisiones retiradas")].filter(Boolean).join(". "), { ...vieja, fuentes: e.fuentes.filter((f) => !ids.has(f.id)), ...decisiones });
  if (d.nuevas.length) poner((m) => `${de(d.nuevas, m).length === 1 ? "Fuente nueva" : "Fuentes nuevas"}: ${nombres(de(d.nuevas, m))}`, { ...vieja, ...decisiones, valores: { ...decisiones.valores, ...d.propias } });
  if (d.decididas) poner((m) => n(d.decididas[m] ?? 0, "decisión nueva o cambiada", "decisiones nuevas o cambiadas"), vieja);
  if (d.definicion) poner(() => "Cambios en la definición", e);
  etapas.at(-1).e = e; Object.defineProperty(etapas.at(-1), "orden", { value: orden }); // la última etapa es el estudio de hoy
  const filas = x.cifras.map((c) => {
    if (!e.indicadores.some((i) => i.id === c.indicador && !faltaEn(e, i))) return { ...c, hoy: null, cambio: null, causas: [{ texto: "El indicador ya no está en el estudio", mueve: null }] };
    let antes = c.cifra; const causas = [], cifraEn = (t) => { const w = conIndicador(t.e, c.indicador); return faltaEn(w, w.indicador) ? null : calcular(w, t.orden, c.medicion).cifra; };
    const hoy = cifraEn(etapas.at(-1));
    for (const t of etapas) { const y = cifraEn(t); if (y === null) { if (hoy === null) causas.push({ texto: t.texto(c.medicion), mueve: null }); continue; } if (Math.abs(y - antes) > 1e-9) causas.push({ texto: t.texto(c.medicion), mueve: y - antes }); antes = y; }
    return { ...c, hoy, cambio: hoy === null ? null : hoy - c.cifra, causas };
  });
  return { filas, cambiaron: filas.filter(cambio).length };
}
/** Si la cifra ya no es la que se informó, con la precisión con que se muestra. */
export const cambio = (f) => f.hoy === null || f.hoy.toFixed(1) !== f.cifra.toFixed(1);

const huellaInforme = (x) => huella([x.fecha, x.documento, x.autor, x.cifras]);
/** Los registros de otra copia del estudio que aquí no están. */
export function unirInformadas(e, otra) {
  const hay = new Set(informadasDe(e).map(huellaInforme)), nuevas = informadasDe(otra).filter((x) => !hay.has(huellaInforme(x)));
  return nuevas.reduce((l, x) => [...l, { ...x, id: idDesde("informe", l.map((y) => y.id)) }], informadasDe(e));
}
/** Hoja del expediente. */
export function hojaDeInformadas(e, orden, T = (x) => x) {
  const l = informadasDe(e).flatMap((x) => contraste(e, orden, x).filas.map((c) => { const i = e.indicadores.find((y) => y.id === c.indicador), t = (y) => (i ? cifraEnTexto(i, y) : y); return [T(x.documento), x.fecha, x.autor, c.nombre, nombreMedicion(c.medicion), t(c.cifra), c.hoy === null ? "No se calcula" : t(c.hoy), cambio(c) ? c.causas.map((y) => `${T(y.texto)}${y.mueve === null ? "" : `: ${y.mueve > 0 ? "+" : ""}${y.mueve.toFixed(1)}`}`).join(". ") : ""]; }));
  return l.length ? { nombre: "informadas", ajustar: true, anchos: [36, 14, 22, 40, 14, 16, 16, 70], filas: [["Documento", "Fecha", "Registró", "Indicador", "Medición", "Cifra informada", "Cifra actual", "Causas del cambio"], ...l] } : null;
}
