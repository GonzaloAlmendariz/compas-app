// Tabulados de una evaluación con ficha: cómo se reparten las respuestas de cada criterio, en el total, por región y por tipo. Funciones puras.
// "No aplica" y los criterios de otro tipo no están en la base. Lo que falta o no se pudo leer se cuenta aparte.
import { conSolas, criteriosDe, nombresDe } from "./ficha.js";
import { leerVarias } from "./medicion/ordenar.js";
import { RESUMEN_NUMERO } from "./medicion/tabulados.js";
import { numero } from "./util.js";

/** Mismo objeto que tabular(). null si no hay evaluaciones. nombre: el periodo, si hay */
export function tabularFicha(lista, ficha, nombre = "Evaluaciones") {
  if (!lista.length) return null;
  const n = nombresDe(ficha), por = (campo) => [...new Set(lista.map((p) => p[campo]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")).map((x) => ({ cruce: n[campo], nombre: x, de: lista.filter((p) => p[campo] === x) }));
  const columnas = [{ cruce: "", nombre: "Total", de: lista }, ...por("region"), ...por("tipo")], leidas = new Map(lista.map((p) => [p, new Map(p.evaluacion.partes.flatMap((x) => x.secciones.flatMap((s) => s.criterios.map((c) => [c.criterio.columna, c]))))]));
  const sinPreguntar = [], preguntas = [], poner = (id, texto, clase, unidad, opciones, leer) => {
    const leido = new Map(lista.map((p) => [p, leer(p)])), con = columnas.map((c) => c.de.map((p) => leido.get(p)).filter((d) => d.x !== undefined).map((d) => d.x)), base = con.map((l) => l.length), l = [...leido.values()];
    if (!base[0]) return sinPreguntar.push(texto);
    preguntas.push({ id, nombre: id, pregunta: texto, clase, unidad, base, sinDato: l.filter((d) => d.falta).length, noCorresponde: l.filter((d) => d.no).length,
      filas: opciones ? opciones.map((o) => { const casos = con.map((c) => c.filter((x) => x.includes(o.valor)).length); return { nombre: o.rotulo, casos, valores: casos.map((v, k) => (base[k] ? (v / base[k]) * 100 : null)) }; }) : RESUMEN_NUMERO.map(([r, f]) => ({ nombre: r, casos: base.map(() => null), valores: con.map((c) => (c.length ? f(c) : null)) })) });
  };
  poner("puntaje", "Puntaje, de 0 a 100", "numero", "puntos", null, (p) => (p.evaluacion.puntaje === null ? { falta: true } : { x: p.evaluacion.puntaje }));
  for (const c of criteriosDe(ficha)) poner(c.columna, c.texto, c.clase === "numero" ? "numero" : c.clase === "varias" ? "varias" : "una", c.unidad ?? "", c.clase === "numero" ? null : c.opciones.filter((o) => !o.noAplica), (p) => {
    const r = leidas.get(p).get(c.columna); if (!r) return p.evaluacion.sinBase === "tipo" ? { falta: true } : { no: true }; if (r.estado === "noAplica") return { no: true }; if (r.estado !== "ok") return { falta: true };
    return { x: c.clase === "numero" ? numero(r.crudo) : c.clase === "varias" ? leerVarias(conSolas(c), r.crudo).valor.split(" ") : [c.opciones.find((o) => o.rotulo === r.respuesta).valor] };
  });
  return { medicion: nombre, fecha: "", registros: lista.length, columnas: columnas.map((c) => ({ cruce: c.cruce, nombre: c.nombre, n: c.de.length })), preguntas, sinPreguntar };
}
