// Contenido del informe consolidado de una evaluación con ficha. Función pura. Cada cifra dice sobre cuántas evaluaciones se calculó.
import { conPortada } from "./medicion/portada.js";
import { oracionesDeFicha } from "./medicion/oraciones.js";
import { citador } from "./citas.js";
import { ESTADOS, nivelDe } from "./evaluar.js";
import { criteriosBajos, puntajePorSeccion, resultadosPosibles, resumir } from "./resumen.js";
import { contactosEn } from "./medicion/personales.js";
import { resumenDePlanes } from "./mejoras.js";
import { cambioEntre } from "./periodos.js";
import { clave, porNombre, redondear } from "./util.js";
import { nombresDe } from "./ficha.js";

const pc = (n, base) => `${n} de ${base} (${redondear((100 * n) / base, 1).toFixed(1)}\u00a0%)`;
const n1 = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Resultados de un conjunto: cantidad y porcentaje de cada uno, en el orden en que se muestran. */
const parte = (nombre, lista, ficha) => {
  const r = resumir(lista, ficha);
  return { nombre, total: r.total, conPuntaje: r.conPuntaje, mediana: r.mediana, partes: resultadosPosibles(ficha).map((x) => ({ id: x.id, rotulo: x.nombre, suma: ![ESTADOS.CRITICO, ESTADOS.INCOMPLETO].includes(x.id), n: r.cuenta[x.id], pct: r.total ? (100 * r.cuenta[x.id]) / r.total : null })) };
};
const por = (lista, ficha, campo, sin) => {
  const m = new Map(); for (const p of lista) { const k = p[campo] || sin; m.set(k, [...(m.get(k) ?? []), p]); }
  return [...m].map(([k, l]) => parte(k, l, ficha)).sort((a, b) => porNombre(a.nombre, b.nombre));
};

/** Evaluaciones que estarían en el primer nivel según lo que resulte de los datos que faltan. Un criterio crítico incumplido no cambia. */
export function rangoDelPrimerNivel(lista, ficha) {
  const alto = ficha.niveles[0].id, de = (p, x) => x !== null && nivelDe(ficha, x).id === alto, abiertas = lista.filter((p) => p.resultado === ESTADOS.INCOMPLETO);
  const fijas = lista.filter((p) => p.resultado === alto).length;
  return { minimo: fijas + abiertas.filter((p) => de(p, p.evaluacion.minimo)).length, maximo: fijas + abiertas.filter((p) => p.evaluacion.maximo === null || de(p, p.evaluacion.maximo)).length };
}

/** Textos que escribe el equipo en el informe consolidado. */
export const TEXTOS_FICHA = [{ id: "resumen", nombre: "Resumen ejecutivo" }, { id: "conclusiones", nombre: "Conclusiones" }, { id: "recomendaciones", nombre: "Recomendaciones" }];
/** Los textos del equipo, sin espacios al borde y con todos sus campos. */
export const textosDeFicha = (textos = {}) => Object.fromEntries(TEXTOS_FICHA.map((t) => [t.id, (textos[t.id] ?? "").trim()]));
/** El mismo informe con los textos, el color y el logo de ahora, y las cifras citadas en ellos. */
export const conTextosDeFicha = (m, { textos, aspecto, portada } = {}) => { const citar = citador(citasDeFicha(m)); return { ...m, ...conPortada({ informe: { portada } }, "Informe consolidado de evaluación"), textos: Object.fromEntries(Object.entries(textosDeFicha(textos)).map(([id, t]) => [id, citar(t)])), aspecto: aspecto ?? {} }; };
/** Cifras que se pueden poner en un texto: el total, cada resultado y la mediana. */
export const citasDeFicha = ({ general: g, ...m }) => [{ grupo: "Evaluaciones", corto: "Total", nombre: "Total de evaluaciones", valor: String(g.total) }, ...(g.mediana === null ? [] : [{ grupo: "Evaluaciones", corto: "Mediana del puntaje", nombre: "Mediana del puntaje", valor: g.mediana.toFixed(1) }]),
  ...g.partes.flatMap((x) => [{ grupo: x.rotulo, corto: "Porcentaje", nombre: x.rotulo, valor: `${x.pct.toFixed(1)}\u00a0%` }, { grupo: x.rotulo, corto: "Evaluaciones", nombre: `${x.rotulo}: evaluaciones`, valor: `${x.n} de ${g.total}` }]), ...oracionesDeFicha({ general: g, ...m })];
/** Nombres y códigos de las personas evaluadas, y datos de contacto, escritos en esos textos: { id: [lo encontrado] }. Se avisan y no se cambian. */
export function personalesEnFicha(textos, lista) {
  const enTexto = (t) => { const c = ` ${clave(t).replace(/[^\p{L}\d-]+/gu, " ")} `; return [...lista.flatMap((p) => [p.nombre, p.codigo]).filter((x) => clave(x).length > 2 && c.includes(` ${clave(x).replace(/[^\p{L}\d-]+/gu, " ")} `)), ...contactosEn(t)]; };
  return Object.fromEntries(TEXTOS_FICHA.map(({ id }) => [id, textos[id]?.trim() ? [...new Set(enTexto(textos[id]))] : []]).filter(([, l]) => l.length));
}

/** Criterios críticos incumplidos, con cuántas evaluaciones y sobre cuántas que lo respondieron. */
export function criticosIncumplidos(lista) {
  const m = new Map();
  for (const p of lista) for (const x of p.evaluacion.partes.flatMap((a) => a.secciones.flatMap((s) => s.criterios))) {
    if (!x.criterio.critico || x.estado !== "ok") continue;
    const a = m.get(x.criterio.id) ?? { texto: x.criterio.texto, n: 0, base: 0 }; a.base++; if (x.falla) a.n++; m.set(x.criterio.id, a);
  }
  return [...m.values()].filter((a) => a.n).sort((a, b) => b.n - a.n || a.texto.localeCompare(b.texto, "es"));
}

/**
 * @param lista evaluaciones de procesar() @param datos { filtros: descripción de los filtros puestos o "", ejemplo, hoy: fecha AAAA-MM-DD, periodo: nombre del que se informa, antes: { nombre, lista } del periodo anterior con los mismos filtros, sinPeriodo: cuántas no tienen periodo }
 * @returns el contenido, o null si no hay evaluaciones
 */
export function consolidado(ficha, lista, { filtros = "", ejemplo = false, hoy = "9999", textos = {}, aspecto = {}, periodo = "", antes = null, sinPeriodo = 0, prueba = "" } = {}) {
  if (!lista.length) return null;
  const general = parte("Total", lista, ficha), n = lista.length, [alto] = general.partes, { minimo, maximo } = rangoDelPrimerNivel(lista, ficha), cuenta = Object.fromEntries(general.partes.map((x) => [x.id, x.n]));
  const criticos = criticosIncumplidos(lista), aMano = lista.filter((p) => p.manual).length, corregidos = lista.filter((p) => p.correcciones.length).length, escritas = lista.reduce((s, p) => s + Object.keys(p.escritos ?? {}).length, 0), porRevisar = lista.filter((p) => p.problemas.length).length, fechas = lista.map((p) => p.fecha).filter((x) => x && x <= hoy).sort(), futuras = lista.filter((p) => p.fecha > hoy).length;
  const cambio = antes ? cambioEntre(ficha, antes.lista, lista, [antes.nombre, periodo]) : null;
  const sinPuntaje = n - general.conPuntaje;
  return conTextosDeFicha({
    estudio: ficha.nombre, version: ficha.version, ejemplo: Boolean(ejemplo || ficha.ejemplo), filtros, periodo, cambio, planes: resumenDePlanes(lista), previas: cambio && resumenDePlanes(lista.map((p) => p.anterior).filter((p) => p && antes.lista.includes(p))), nombres: nombresDe(ficha), general, regiones: por(lista, ficha, "region", "Sin dato"), tipos: por(lista, ficha, "tipo", "Sin dato"),
    criticos, bajos: criteriosBajos(lista, 8), secciones: puntajePorSeccion(lista, ficha), rango: { minimo, maximo }, desde: fechas[0] ?? "", hasta: fechas.at(-1) ?? "", porRevisar, corregidos,
    oraciones: [`Hay ${n1(n, "evaluación", "evaluaciones")}. ${pc(alto.n, n)} ${alto.n === 1 ? "tiene" : "tienen"} el resultado "${alto.rotulo}".`,
      ...(general.mediana === null ? [] : [`La mediana del puntaje es ${general.mediana.toFixed(1)} de 100, entre ${n1(general.conPuntaje, "evaluación", "evaluaciones")} con puntaje completo.`]),
      ...(cuenta[ESTADOS.CRITICO] ? [`${pc(cuenta[ESTADOS.CRITICO], n)} ${cuenta[ESTADOS.CRITICO] === 1 ? "incumple" : "incumplen"} al menos un criterio crítico.`] : []),
      ...(cuenta[ESTADOS.INCOMPLETO] ? [`${pc(cuenta[ESTADOS.INCOMPLETO], n)} ${cuenta[ESTADOS.INCOMPLETO] === 1 ? "queda incompleta" : "quedan incompletas"}.`] : [])],
    limitaciones: [
      ...(minimo === maximo ? [] : [`Según lo que resulte de los datos que faltan, entre ${minimo} y ${maximo} evaluaciones tendrían el resultado "${alto.rotulo}".`]),
      ...(sinPuntaje ? [`${n1(sinPuntaje, "evaluación no tiene", "evaluaciones no tienen")} puntaje completo y no ${sinPuntaje === 1 ? "entra" : "entran"} en la mediana. Un dato que falta no vale cero.`] : []),
      ...(sinPeriodo ? [`${n1(sinPeriodo, "evaluación no tiene", "evaluaciones no tienen")} periodo, por falta de fecha o por ser anterior al primero, y no ${sinPeriodo === 1 ? "entra" : "entran"} en el informe.`] : []),
      ...(cambio ? [`El cambio desde ${antes.nombre} usa solo ${cambio.n === 1 ? "la evaluación que tiene" : `las ${cambio.n} evaluaciones que tienen`} otra del mismo código y tipo en ese periodo. Las dos se calculan con la ficha vigente. El cambio describe los datos y no demuestra qué lo causó.`] : []),
      ...(futuras ? [`${n1(futuras, "evaluación tiene", "evaluaciones tienen")} una fecha posterior a la del informe.`] : []),
      ...(porRevisar ? [`${n1(porRevisar, "evaluación tiene", "evaluaciones tienen")} datos por revisar.`] : []),
      ...(aMano ? [`${n1(aMano, "evaluación se registró", "evaluaciones se registraron")} a mano, no con el formulario.`] : []),
      ...(corregidos ? [`${n1(corregidos, "evaluación tiene", "evaluaciones tienen")} respuestas corregidas en la app. El registro original se conserva.`] : []),
      ...(escritas ? [`${n1(escritas, "respuesta estaba escrita", "respuestas estaban escritas")} de otra forma y se ${escritas === 1 ? "leyó" : "leyeron"} con la opción de la ficha que eligió el equipo.`] : []),
      ...(filtros ? [`El informe incluye solo una parte de las evaluaciones: ${filtros}.`] : []),
      "Los resultados describen a quienes fueron evaluados. No representan a otros casos si no se eligieron con una muestra.", "El puntaje ordena la información. No equivale a una certificación ni la reemplaza."],
    prueba, ficha: { partes: ficha.partes.map((p) => ({ nombre: p.nombre, peso: p.peso, secciones: ficha.secciones.filter((s) => s.parte === p.id).map((s) => ({ nombre: s.nombre, peso: s.peso, criterios: s.criterios.length, tipos: s.tipos?.length ? s.tipos.map((t) => ficha.catalogos.tipo.find((x) => x.valor === t)?.rotulo ?? t).join(", ") : "Todos" })) })), niveles: ficha.niveles.map((x, i) => [x.nombre, i ? `De ${x.desde} a menos de ${ficha.niveles[i - 1].desde}` : `Desde ${x.desde}`]) },
    // Sin código deciden el tipo, la fecha y el puntaje: el orden de los nombres o el de llegada ayudaría a reconocer a la persona
    casos: [...lista].sort((a, b) => porNombre(a.region || "", b.region || "") || String(a.codigo).localeCompare(String(b.codigo), "es", { numeric: true }) || a.tipo.localeCompare(b.tipo, "es") || a.fecha.localeCompare(b.fecha) || (a.evaluacion.puntaje ?? -1) - (b.evaluacion.puntaje ?? -1)).map((p) => ({ codigo: p.codigo || "Sin código", region: p.region || "Sin dato", tipo: p.tipo || "Sin dato", fecha: p.fecha, puntaje: p.evaluacion.puntaje, minimo: p.evaluacion.minimo, maximo: p.evaluacion.maximo, resultado: general.partes.find((x) => x.id === p.resultado).rotulo })),
  }, { textos, aspecto });
}
