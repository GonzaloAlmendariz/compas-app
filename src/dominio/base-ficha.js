// Resultados de una evaluación con ficha para un programa estadístico: una fila por evaluación, con la respuesta y los puntos de cada criterio.
// No lleva el nombre de quien fue evaluado ni de quien evaluó. Lo que falta o no se pudo leer queda vacío. "No aplica" conserva su valor, sin puntos.
import { conSolas, criteriosDe, nombresDe } from "./ficha.js";
import { leerVarias } from "./medicion/ordenar.js";
import { resultadosPosibles } from "./resumen.js";
import { numero } from "./util.js";
import { columnasDeBase, lugarEn, numerados, SI_NO } from "./variables.js";

export function baseDeFicha(lista, ficha, periodos = []) {
  const { poner, armar } = columnasDeBase(), n = nombresDe(ficha), regiones = [...new Set(lista.map((p) => p.region).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")), tipos = [...new Set(lista.map((p) => p.tipo).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")), res = resultadosPosibles(ficha);
  const leido = new Map(lista.map((p) => [p, new Map(p.evaluacion.partes.flatMap((x) => x.secciones.flatMap((s) => s.criterios.map((c) => [c.criterio.columna, c]))))])), escala = { medida: "escala", decimales: 2 };
  poner("codigo", "Código", (p) => p.codigo ?? "", { tipo: "texto" });
  poner("region", n.region, (p) => lugarEn(regiones, p.region), { valores: numerados(regiones) }); poner("tipo", n.tipo, (p) => lugarEn(tipos, p.tipo), { valores: numerados(tipos) });
  if (periodos.length) poner("periodo", "Periodo", (p) => lugarEn(periodos.map((x) => x.id), p.periodo), { valores: numerados(periodos.map((x) => x.nombre)) });
  poner("puntaje", "Puntaje, de 0 a 100", (p) => p.evaluacion.puntaje, escala); poner("resultado", "Resultado", (p) => lugarEn(res.map((r) => r.id), p.resultado), { valores: numerados(res.map((r) => r.nombre)) });
  for (const c of criteriosDe(ficha)) {
    const de = (p) => { const x = leido.get(p).get(c.columna); return x && ["ok", "noAplica"].includes(x.estado) ? x : null; };
    if (c.clase === "numero") poner(c.columna, `${c.texto}${c.unidad ? ` (${c.unidad})` : ""}`, (p) => { const x = de(p); return x && numero(x.crudo); }, escala);
    else if (c.clase === "varias") for (const o of c.opciones) poner(`${c.columna}_${o.valor}`, `${o.rotulo}. ${c.texto}`, (p) => { const x = de(p); return x && Number(leerVarias(conSolas(c), x.crudo).valor.split(" ").includes(o.valor)); }, { valores: SI_NO });
    else poner(c.columna, c.texto, (p) => { const x = de(p); return x && lugarEn(c.opciones.map((o) => o.rotulo), x.respuesta); }, { valores: numerados(c.opciones.map((o) => o.rotulo)) });
    poner(`${c.columna}_puntos`, `Puntos. ${c.texto}`, (p) => { const x = de(p); return x?.estado === "ok" ? x.puntos : null; }, escala);
  }
  return armar(lista);
}
