// Junta en un estudio lo que otra persona avanzó en una copia de él: fuentes, decisiones, casos previstos. Funciones puras.
//
// 1. Las dos copias salen del mismo estudio (misma semilla). El estándar que vale es el del estudio abierto.
// 2. Lo que solo está en la copia se agrega. Lo que es igual en las dos no cambia.
// 3. Lo que difiere no se decide solo: se conserva lo del estudio abierto salvo que la persona elija lo de la copia.
// 4. Una decisión vale para los registros con los que se tomó. Si la copia trae otra versión de una fuente, sus decisiones sobre ella solo entran si se elige esa versión.
import { traer, unirRetiros } from "./cambios.js";
import { sinSobrantes } from "./escritas.js";
import { unirFijados } from "./fijados.js";
import { aparteDe, basesDe, llaveDe } from "./bases.js";
import { unirInformadas } from "./informadas.js";
import { unirNotas } from "./notas.js";
import { clave, idDesde, limpio } from "../util.js";

const huellaFuente = (f) => JSON.stringify([f.medicion, f.fijos ?? {}, Object.keys(f.columnas).sort(), f.filas, ...(f.ajustes ? [f.ajustes] : [])]);
const misma = (a, b) => limpio(a.valor) === limpio(b.valor) && (a.valor === null) === (b.valor === null);
const deFuente = (k) => k.split("|")[1];

/**
 * @param elegidas { [id de diferencia]: "otra" }. Lo demás se conserva.
 * @returns { cambio, resumen: { fuentes, decisiones, iguales, casos }, diferencias: [{ id, tipo, ... }] } o { error }
 */
export function unirCopia(e, otra, elegidas = {}) {
  if (!e.semilla || e.semilla !== otra.semilla) return { error: "El archivo es de otro estudio" };
  otra = { ...otra, ...sinSobrantes({ ...e, fuentes: otra.fuentes }) }; // las respuestas abiertas que este estudio ya no guarda no vuelven con la copia
  const diferencias = [], resumen = { fuentes: [], decisiones: 0, iguales: 0, casos: 0 }, elige = (id) => elegidas[id] === "otra";
  // Fuentes. renombra: id en la copia → id aquí, o null si no entra
  const todas = (x) => [...x.fuentes, ...basesDe(x).filter((b) => basesDe(e).some((y) => y.id === b.id)).flatMap((b) => b.fuentes)], mias = todas(e), fuentes = [...mias], renombra = new Map(), reemplazadas = new Set();
  for (const f of todas(otra)) {
    const aqui = mias.find((x) => x.id === f.id), k = huellaFuente(f), igual = mias.find((x) => huellaFuente(x) === k);
    if (igual) { renombra.set(f.id, igual.id); continue; }
    if (!aqui) { fuentes.push(f); renombra.set(f.id, f.id); resumen.fuentes.push(f.nombre); continue; }
    if (clave(aqui.archivo) !== clave(f.archivo) && aqui.medicion !== f.medicion) { // el mismo nombre para dos archivos distintos
      const id = idDesde(f.nombre, fuentes.map((x) => x.id)); fuentes.push({ ...f, id }); renombra.set(f.id, id); resumen.fuentes.push(f.nombre); continue;
    }
    const d = { id: `fuente|${f.id}`, tipo: "fuente", nombre: aqui.nombre, aqui, alla: f }; diferencias.push(d);
    if (elige(d.id)) { fuentes[fuentes.findIndex((x) => x.id === aqui.id)] = { ...f, id: aqui.id }; reemplazadas.add(aqui.id); renombra.set(f.id, aqui.id); } else renombra.set(f.id, null);
  }
  const traducir = (k) => { const p = k.split("|"), id = renombra.get(p[1]); return id ? [p[0], id, ...p.slice(2)].join("|") : null; };
  const registro = (r) => { const i = r.lastIndexOf(":"), id = renombra.get(r.slice(0, i)); return id ? `${id}${r.slice(i)}` : null; };
  const variables = new Set([...e.variables.map((v) => v.id), ...basesDe(e).map(llaveDe)]);
  // Decisiones sobre un valor
  const valores = Object.fromEntries(Object.entries(e.valores).filter(([k]) => !reemplazadas.has(deFuente(k))));
  for (const [k0, d] of Object.entries(otra.valores)) {
    const k = traducir(k0); if (!k || !variables.has(k.split("|")[0])) continue;
    const a = valores[k];
    if (!a) { valores[k] = d; resumen.decisiones++; } else if (misma(a, d)) resumen.iguales++;
    else { const x = { id: `valor|${k}`, tipo: "valor", clave: k, aqui: a, alla: d }; diferencias.push(x); if (elige(x.id)) valores[k] = d; }
  }
  // Registros repetidos
  const repetidos = Object.fromEntries(Object.entries(e.repetidos).filter(([, d]) => !reemplazadas.has(d.registro.slice(0, d.registro.lastIndexOf(":")))));
  for (const [k, d0] of Object.entries(otra.repetidos)) {
    const r = registro(d0.registro); if (!r) continue;
    const d = { ...d0, registro: r }, a = repetidos[k];
    if (!a) { repetidos[k] = d; resumen.decisiones++; } else if (a.registro === r) resumen.iguales++;
    else { const x = { id: `repetido|${k}`, tipo: "repetido", clave: k, aqui: a, alla: d }; diferencias.push(x); if (elige(x.id)) repetidos[k] = d; }
  }
  // Contradicciones que se dejaron como estaban. Quien las mantuvo aquí o allá ya las revisó: no hay dos respuestas posibles
  const mantenidos = { ...(e.mantenidos ?? {}) }, reglas = new Set((e.reglas ?? []).map((r) => r.id));
  for (const [k, d] of Object.entries(otra.mantenidos ?? {})) { const [regla, reg, ...x] = k.split("|"), r = registro(reg); if (!r || !reglas.has(regla)) continue; const n = [regla, r, ...x].join("|"); if (mantenidos[n]) resumen.iguales++; else { mantenidos[n] = d; resumen.decisiones++; } }
  // Casos y fuentes previstas
  const hay = new Set(e.padron.map((x) => x.codigo)), nuevos = otra.padron.filter((x) => !hay.has(x.codigo)); resumen.casos = nuevos.length;
  const pedidos = (e.pedidos ?? []).map((p) => { const q = !p.fuente && (otra.pedidos ?? []).find((x) => x.id === p.id), f = q?.fuente && renombra.get(q.fuente); return f ? { ...p, fuente: f } : p; }), otros = (otra.pedidos ?? []).filter((p) => !pedidos.some((x) => x.id === p.id)).map((p) => ({ ...p, fuente: (p.fuente && renombra.get(p.fuente)) || null }));
  const notas = unirNotas(e, otra), informadas = unirInformadas(e, otra); resumen.notas = notas.n; const suyas = informadas.length - (e.informadas?.length ?? 0); if (suyas) resumen.informadas = suyas;
  const { solicitudes, resumen: s } = traer(e, otra), cambios = unirRetiros(e, otra); if (s.solicitudes + s.cambios) resumen.solicitudes = s.solicitudes + s.cambios; if (s.decisiones) resumen.respuestas = s.decisiones;
  return {
    cambio: { ...(solicitudes.length && { solicitudes }), ...(cambios.length && { cambios }), ...(otra.retirados?.length && { retirados: [...new Set([...(e.retirados ?? []), ...otra.retirados])], ...(e.conservados && { conservados: e.conservados.filter((x) => !otra.retirados.some((y) => clave(y) === x)) }) }), ...(otra.distintos?.length && { distintos: [...new Set([...(e.distintos ?? []), ...otra.distintos])] }), ...(otra.periodos && { periodos: { ...otra.periodos, ...Object.fromEntries(Object.entries(e.periodos ?? {}).filter(([, t]) => t)) } }), ...(otra.llaves?.length && { llaves: [...(e.llaves ?? []), ...otra.llaves].filter((x, i, l) => l.findIndex((y) => y.id === x.id) === i) }), ...(resumen.informadas && { informadas }), ...(basesDe(e).length && { bases: basesDe(e).map((b) => ({ ...b, fuentes: fuentes.filter((f) => f.medicion === aparteDe(b)) })) }), ...((e.sueltos || otra.sueltos) && { sueltos: { ...otra.sueltos, ...e.sueltos } }), ...((e.fijados || otra.fijados) && { fijados: unirFijados(e, otra) }), ...(notas.n && { notas: notas.notas }), fuentes: fuentes.filter((f) => !String(f.medicion).startsWith("#")), valores, repetidos, padron: [...e.padron, ...nuevos], pedidos: [...pedidos, ...otros], ...(Object.keys(mantenidos).length && { mantenidos }) }, resumen, diferencias,
    estandar: JSON.stringify([e.variables, e.indicadores, e.reglas ?? []]) !== JSON.stringify([otra.variables, otra.indicadores, otra.reglas ?? []]),
  };
}
