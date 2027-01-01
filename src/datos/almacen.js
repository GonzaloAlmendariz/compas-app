import { circular, conFijo, saltosDe } from "../dominio/medicion/estandar.js";
import { CONTROLES } from "../dominio/medicion/control.js";
import { enRegla } from "../dominio/medicion/reglas.js";
import { tablerosValidos } from "../dominio/medicion/tableros-guardados.js";
import { desempacar, desempacarRegistros, empacar, empacarRegistros } from "./paquete.js";
// Guardado en este navegador. Una sola clave con todo el trabajo y su número de formato.
let CLAVE = "compas.trabajo"; const ANTERIOR = "cotejo.trabajo", ILEGIBLE = "compas.sin-abrir"; // el trabajo guardado con el nombre anterior también se abre
export const FORMATO = 1;
/** Una página de entrega guarda aparte: abierta en el mismo equipo no debe tocar el trabajo de la app. */
export const guardarComo = (clave) => { CLAVE = clave; };

export function abrirGuardado(almacen) {
  let t = null;
  try {
    almacen ??= globalThis.localStorage; // en algunos marcos, solo leerlo ya da error
    t = almacen.getItem(CLAVE) ?? (CLAVE === "compas.trabajo" ? almacen.getItem(ANTERIOR) : null);
    return t ? revisarCopia(JSON.parse(t)) : null;
  } catch {
    if (t) try { almacen.setItem(ILEGIBLE, t); } catch { /* no cabe */ } // el próximo guardado lo reemplazaría
    return null;
  }
}
/** El texto de un trabajo que no se pudo abrir, para descargarlo, o null. */
export const sinAbrir = (almacen) => { try { return (almacen ?? globalThis.localStorage).getItem(ILEGIBLE); } catch { return null; } };
export const olvidarSinAbrir = (almacen) => { try { (almacen ?? globalThis.localStorage).removeItem(ILEGIBLE); } catch { /* sin acceso */ } };

/** Avisa cuando otra pestaña guarda el mismo trabajo. */
export function alCambiarEnOtraPestana(f) {
  globalThis.addEventListener?.("storage", (e) => { if (e.key !== CLAVE || !e.newValue) return; try { f(revisarCopia(JSON.parse(e.newValue))); } catch { /* no es un trabajo de esta versión */ } });
}

/** Devuelve true solo si la escritura terminó. */
export function guardar(trabajo, almacen) {
  try { (almacen ?? globalThis.localStorage).setItem(CLAVE, JSON.stringify({ formato: FORMATO, ...empacarRegistros(trabajo), ...(trabajo.estudio && { estudio: empacar(trabajo.estudio) }) })); return true; } catch { return false; }
}

/** Comprueba un trabajo guardado o una copia descargada. Aquí irían las conversiones entre formatos. */
export function revisarCopia(guardado) {
  const x = desempacarRegistros(guardado);
  if (!x || typeof x !== "object" || x.formato !== FORMATO) throw new Error("El archivo no es una copia de esta app o es de otra versión");
  if (!x.ficha || !Array.isArray(x.registros) || !Array.isArray(x.correcciones) || !x.decisiones) throw new Error("La copia está incompleta");
  if (x.mejoras !== undefined && (!Array.isArray(x.mejoras) || x.mejoras.some((m) => !m?.id || !m.persona || !m.criterio))) throw new Error("La copia tiene un plan de mejora incompleto");
  if (x.prueba && (!Array.isArray(x.prueba.registros) || x.prueba.registros.some((r) => !r?.uuid || !r.valores))) throw new Error("La copia tiene una prueba de la ficha incompleta");
  if (x.columnas !== undefined && (!x.columnas || typeof x.columnas !== "object" || Object.values(x.columnas).some((l) => !Array.isArray(l)))) throw new Error("La copia tiene columnas guardadas incompletas");
  const { formato, ...trabajo } = x;
  if (trabajo.estudio) trabajo.estudio = revisarEstudio(trabajo.estudio); // una copia anterior no lo trae
  return trabajo;
}

/** Un estudio de la primera versión tenía un solo indicador, con las opciones que suman. Pasa a la lista de indicadores sin perder nada. */
function convertir(e) {
  if (e.indicadores || !e.indicador) return e;
  const { indicador: i, ...resto } = e, id = "i_1", texto = (x) => x ?? "";
  if (!Array.isArray(e.variables) || !Array.isArray(i.cuentan) || !e.variables.some((v) => v.id === i.variable && v.uso === "indicador" && Array.isArray(v.opciones))) throw new Error("El estudio no tiene su indicador completo");
  const nuevo = (cuentan) => ({ id, nombre: texto(i.nombre), origen: i.origen, meta: i.meta ?? null, tipo: "porcentaje", une: "todas", cond: [{ id: "c1", v: i.variable, vals: [...cuentan] }], base: [], num: null, den: null });
  const variables = e.variables.map(({ uso, ...v }) => ({ ...v, ...(uso === "identificacion" && { uso }), ...(uso === "cruce" && { cruce: true }), ...(v.clase === "entero" && { unidad: texto(v.unidad) }) }));
  const f = e.fijada, porVariable = (x, valor) => (Array.isArray(x) ? (x.length ? { [i.variable]: x } : {}) : typeof x === "string" ? { [i.variable]: x } : valor);
  return { ...resto, uno: texto(i.uno), varios: texto(i.varios), indicadores: [nuevo(i.cuentan)], variables,
    fijada: f ? { fecha: f.fecha, autor: f.autor, conDatos: f.conDatos, indicadores: [nuevo(f.cuentan)], variables: variables.map((v) => (v.id === i.variable ? { ...v, pregunta: f.pregunta, opciones: f.opciones } : v)) } : null,
    fuentes: (e.fuentes ?? []).map(({ pregunta, ...x }) => ({ ...x, preguntas: porVariable(pregunta, {}), sinOpciones: porVariable(x.sinOpciones, {}) })) };
}

/** Comprueba el expediente de un estudio y lo devuelve en el formato actual. */
export function revisarEstudio(x) {
  const listas = ["variables", "padron", "fuentes"], objetos = ["valores", "repetidos"], objeto = (y) => y && typeof y === "object" && !Array.isArray(y);
  if (!objeto(x) || listas.some((k) => !Array.isArray(x[k])) || objetos.some((k) => !objeto(x[k])) || (!Array.isArray(x.indicadores) && !objeto(x.indicador))) throw new Error("El archivo no es un estudio de Compás o está incompleto");
  const e = convertir(desempacar(x)), ids = new Set(e.variables.map((v) => v.id)), secciones = e.secciones ?? [], grupos = new Set((Array.isArray(secciones) ? secciones : []).map((s) => s?.id));
  if (e.variables.filter((v) => v.clase === "codigo" && !v.enlaza && !v.base).length !== 1 || e.variables.some((v) => ((v.clase === "opciones" || v.clase === "multiple") && !Array.isArray(v.opciones)) || (v.seccion && !grupos.has(v.seccion)) || saltosDe(v).some((c) => !ids.has(c.v)) || (v.clase === "calculada" && (v.op === "cuenta" ? !Array.isArray(v.cuentan) || v.cuentan.some((c) => !ids.has(c.v)) : v.op === "total" ? !Array.isArray(v.suman) || v.suman.some((y) => !ids.has(y)) : !(ids.has(v.a) && (conFijo(v) || ids.has(v.b))))))) throw new Error("El estudio tiene variables incompletas");
  if (circular(e)) throw new Error(`En el estudio, "${circular(e).id}" se calcula a partir de sí misma`);
  if (!Array.isArray(secciones) || secciones.some((s) => !s?.id || saltosDe(s).some((c) => !ids.has(c.v)))) throw new Error("El estudio tiene una sección incompleta");
  if (e.indicadores.some((i) => !Array.isArray(i.cond) || !Array.isArray(i.base) || [...i.cond, ...i.base].some((c) => !ids.has(c.v)) || [i.num, i.den].some((v) => v && !ids.has(v)))) throw new Error("El estudio tiene un indicador incompleto");
  if (e.reglas !== undefined && (!Array.isArray(e.reglas) || e.reglas.some((r) => !r?.id || !(r.tipo in { comparar: 1, implica: 1 }) || enRegla(r).some((v) => v && !ids.has(v))))) throw new Error("El estudio tiene una regla incompleta");
  if (e.control !== undefined && (!Array.isArray(e.control) || e.control.some((c) => !c?.id || !(c.clase in CONTROLES)))) throw new Error("El estudio tiene un dato de control incompleto");
  const repeticiones = e.repeticiones ?? [], deGrupo = (v) => repeticiones.find((r) => r.id === v.resume.grupo)?.preguntas.map((p) => p.id);
  if (!Array.isArray(repeticiones) || repeticiones.some((r) => !r?.id || !ids.has(r.veces) || !Array.isArray(r.preguntas) || r.preguntas.some((p) => !p?.id || (p.clase !== "entero" && !Array.isArray(p.opciones))))
    || e.variables.some((v) => v.resume && (!deGrupo(v) || (v.resume.que === "suma" ? v.resume.de && !deGrupo(v).includes(v.resume.de) : !Array.isArray(v.resume.si) || v.resume.si.some((c) => !deGrupo(v).includes(c.v)))))) throw new Error("El estudio tiene un grupo repetido incompleto");
  if (e.idiomas !== undefined && (!Array.isArray(e.idiomas) || e.idiomas.some((l) => !l?.codigo || !l.nombre))) throw new Error("El estudio tiene un idioma incompleto");
  if (e.informadas !== undefined && (!Array.isArray(e.informadas) || e.informadas.some((x) => !x?.id || !Array.isArray(x.cifras) || !objeto(x.estado) || !objeto(x.estado.fuentes) || !Array.isArray(x.estado.definicion?.variables)))) throw new Error("El estudio tiene un registro de cifras incompleto");
  if (e.fijados !== undefined && (!objeto(e.fijados) || Object.values(e.fijados).some((l) => !Array.isArray(l) || l.some((x) => !x || !["fijar", "abrir"].includes(x.accion))))) throw new Error("El estudio tiene un registro de datos fijados incompleto");
  if ([e.cambios, e.solicitudes].some((l) => l !== undefined && (!Array.isArray(l) || l.some((x) => !x?.id || !Array.isArray(x.partes) || x.partes.some((p) => !p?.clase) || (x.pasos !== undefined && !Array.isArray(x.pasos)))))) throw new Error("El estudio tiene un cambio o una solicitud incompletos");
  if (e.descargas !== undefined && (!Array.isArray(e.descargas) || e.descargas.some((x) => typeof x?.fecha !== "string" || !Array.isArray(x.hojas) || x.hojas.some((h) => !Array.isArray(h?.filas) || h.filas.some((f) => !Array.isArray(f)))))) throw new Error("El estudio tiene una versión del formulario incompleta");
  if (e.tableros !== undefined && !tablerosValidos(e.tableros)) throw new Error("El estudio tiene un tablero incompleto");
  const bases = e.bases ?? [], suyas = new Set((Array.isArray(bases) ? bases : []).map((b) => b?.id));
  if (!Array.isArray(bases) || bases.some((b) => !b?.id || !ids.has(b.liga) || !Array.isArray(b.fuentes)) || e.variables.some((v) => v.base && !suyas.has(v.base)) || (e.sueltos !== undefined && !objeto(e.sueltos))) throw new Error("El estudio tiene una base relacionada incompleta");
  if ([...e.fuentes, ...bases.flatMap((b) => b.fuentes)].some((f) => !Array.isArray(f.filas) || !f.columnas || !objeto(f.preguntas) || !objeto(f.sinOpciones))) throw new Error("El estudio tiene una fuente incompleta");
  return e;
}
