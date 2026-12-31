// El estándar de un estudio: el indicador, las variables que necesita y el padrón. Es un objeto de datos.
//
// estudio = {
//   nombre, revisor,
//   indicador: { nombre, origen, uno: "hogar", varios: "hogares", variable, cuentan: [valor], meta }
//   variables: [{ id, uso: "identificacion", clase: "codigo", pregunta, ayuda, prefijo, cifras }]
//              { id, uso: "indicador" | "cruce", clase: "opciones", pregunta, ayuda, nombre, opciones: [{ valor, rotulo }] }
//              { id, uso: "cruce", clase: "entero", pregunta, ayuda, nombre, minimo, maximo, tramos: [desde] }
//   fijada:    null | { fecha, autor, conDatos, cuentan: [valor], rotulos: [rótulo], pregunta, opciones: [{ valor, rotulo }] }
//   padron:    [{ codigo, grupo }]                                 casos previstos
//   fuentes:   [{ id, nombre, archivo, cargada, medicion, pregunta: "igual" | "distinta" | "sin_confirmar", sinOpciones: [valor],
//                 columnas: { [variable]: encabezado }, filas: [{ [variable]: valor como llegó }] }]
//   valores:   { [clave de lectura]: { valor, autor, fecha, motivo } }   valor null: queda sin dato, por decisión
//   repetidos: { [medición|código]: { registro, autor, fecha, motivo } }
// }
import { clave, idDesde, limpio } from "../util.js";

export const MEDICIONES = [{ id: "base", nombre: "Línea base" }, { id: "seguimiento", nombre: "Seguimiento" }, { id: "cierre", nombre: "Cierre" }];
export const nombreMedicion = (id) => MEDICIONES.find((m) => m.id === id)?.nombre ?? "";
export const ORIGENES = ["Equipo técnico", "Financiador"];

export const variableDe = (e, id) => e.variables.find((v) => v.id === id);
export const identificacion = (e) => e.variables.find((v) => v.uso === "identificacion");
export const principal = (e) => e.variables.find((v) => v.uso === "indicador"); // por su uso: el nombre puede estar repetido mientras se edita
export const cruces = (e) => e.variables.filter((v) => v.uso === "cruce");
export const rotuloDe = (v, valor) => v.opciones?.find((o) => o.valor === valor)?.rotulo ?? "";
export const nombreVariable = (v) => limpio(v.nombre) || limpio(v.pregunta) || v.id;

export const enLista = (a, y = "y") => { if (a.length < 2) return a.join(""); const u = clave(a.at(-1)).replace(/^"/, ""); return `${a.slice(0, -1).join(", ")} ${y === "y" && /^h?i(?!e)/.test(u) ? "e" : y === "o" && /^h?o/.test(u) ? "u" : y} ${a.at(-1)}`; };
const entre = (a) => enLista(a.map((x) => `"${x}"`), "o");

/** La cuenta en palabras. */
export function cuenta(e, cuentan = e.indicador.cuentan) {
  const v = principal(e), r = v.opciones.filter((o) => cuentan.includes(o.valor)).map((o) => o.rotulo);
  if (!r.length) return "";
  const { varios } = e.indicador;
  return `Porcentaje de ${varios} con respuesta ${entre(r)}, entre los ${varios} con dato`;
}

/** Texto de un tramo de una variable numérica. */
export const tramosDe = (v) => {
  const t = v.tramos?.length ? v.tramos : [v.minimo];
  return t.map((desde, i) => { const hasta = i + 1 < t.length ? t[i + 1] - 1 : v.maximo; return { desde, hasta, rotulo: desde === hasta ? String(desde) : `De ${desde} a ${hasta}` }; });
};

const NOMBRE = /^[a-z_][a-z0-9_]*$/;
/** Motivo que impide llamar así a una variable, o "". */
export const errorDeNombre = (e, v, id) => (!NOMBRE.test(id) ? "Usa minúsculas, números y guion bajo, sin empezar en número" : RESERVADOS.test(id) ? "Ese nombre lo usa una columna de la base que se entrega" : e.variables.some((x) => x !== v && x.id === id) ? "Ya hay una variable con ese nombre" : "");
const RESERVADOS = /^(caso|medicion|grupo|fuente|estado|original_.*)$/; // columnas propias de la base que se entrega
const entero = (n) => Number.isInteger(n) && n >= 0;

/** Errores que impiden usar el estándar. { texto, variable? } */
export function validarEstandar(e) {
  const errores = [], er = (texto, variable) => errores.push({ texto, variable });
  const i = e.indicador, p = principal(e);
  if (!limpio(i.nombre)) er("Falta el nombre del indicador");
  if (!limpio(i.uno) || !limpio(i.varios)) er("Falta decir qué es un registro, en singular y en plural");
  const vistos = new Set();
  for (const v of e.variables) {
    const n = `"${nombreVariable(v)}"`;
    if (!limpio(v.pregunta)) er(`Falta la pregunta de ${n}`, v.id);
    if (!NOMBRE.test(v.id)) er(`${n} necesita un nombre de variable con minúsculas, números y guion bajo, sin empezar en número`, v.id);
    if (!e.fuentes.length && RESERVADOS.test(v.id)) er(`${n} no puede llamarse "${v.id}": lo usa una columna de la base que se entrega`, v.id);
    if (vistos.has(v.id)) er(`Hay dos variables con el nombre "${v.id}"`, v.id);
    vistos.add(v.id);
    if (v.clase === "opciones") {
      if (v.opciones.length < 2) er(`${n} necesita al menos dos opciones`, v.id);
      if (v.opciones.some((o) => !limpio(o.rotulo))) er(`${n} tiene una opción sin texto`, v.id);
      const r = v.opciones.map((o) => clave(o.rotulo)).filter(Boolean);
      if (new Set(r).size !== r.length) er(`${n} tiene dos opciones iguales`, v.id);
      if (new Set(v.opciones.map((o) => o.valor)).size !== v.opciones.length) er(`${n} tiene dos opciones con el mismo nombre en Kobo`, v.id);
    } else if (v.clase === "entero") {
      if (!entero(v.minimo) || !entero(v.maximo) || v.minimo >= v.maximo) er(`${n} necesita un mínimo menor que el máximo, en números enteros`, v.id);
      else if (!v.tramos.length || v.tramos[0] !== v.minimo || v.tramos.some((t, k) => !entero(t) || t > v.maximo || (k && t <= v.tramos[k - 1]))) er(`Los tramos de ${n} deben empezar en ${v.minimo}, ir de menor a mayor y no pasar de ${v.maximo}`, v.id);
    } else if (!entero(v.cifras) || v.cifras > 12) er(`${n} admite de 0 a 12 cifras`, v.id);
  }
  if (p && !i.cuentan.length) er("Falta elegir al menos una respuesta que suma al indicador", p.id);
  if (p && i.cuentan.length && i.cuentan.length === p.opciones.length) er("Con todas las respuestas marcadas la cifra siempre sería 100 %", p.id);
  return errores;
}

/** El nombre de una opción en Kobo sigue a su texto mientras no haya datos ni definición fijada que dependan de él. */
export const enUso = (e) => e.fuentes.length > 0 || Boolean(e.fijada);
export function cambiarOpcion(v, valor, rotulo, libre) {
  const nuevo = libre ? idDesde(rotulo, v.opciones.filter((o) => o.valor !== valor).map((o) => o.valor)) : valor;
  return { valor: nuevo, variable: { ...v, opciones: v.opciones.map((o) => (o.valor === valor ? { valor: nuevo, rotulo } : o)) } };
}

/** Deja constancia de la definición vigente. */
export function fijar(e, autor, fecha) {
  const p = principal(e);
  return { ...e, fijada: { fecha, autor, conDatos: e.fuentes.length > 0, cuentan: [...e.indicador.cuentan], rotulos: p.opciones.filter((o) => e.indicador.cuentan.includes(o.valor)).map((o) => o.rotulo), pregunta: p.pregunta, opciones: p.opciones.map((o) => ({ ...o })) } };
}
/** Qué cambió desde que se fijó. Lista vacía si nada. */
export function cambiosDesdeFijada(e) {
  const f = e.fijada, p = principal(e), out = [];
  if (!f) return out;
  if ([...f.cuentan].sort().join() !== [...e.indicador.cuentan].sort().join()) out.push("cuenta");
  if (limpio(f.pregunta) !== limpio(p.pregunta)) out.push("pregunta");
  if (JSON.stringify(f.opciones) !== JSON.stringify(p.opciones)) out.push("opciones");
  return out;
}

export const patronCodigo = (v) => `^${v.prefijo ? `${v.prefijo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-` : ""}[0-9]{${v.cifras}}$`;
export const reglaDe = (v) => (v.clase === "opciones" ? `Una opción de ${v.opciones.length}` : v.clase === "entero" ? `Entero de ${v.minimo} a ${v.maximo}`
  : v.cifras ? `${v.prefijo ? `${v.prefijo}, guion y ` : ""}${v.cifras} ${v.cifras === 1 ? "cifra" : "cifras"}` : "Texto sin formato fijo");
export const usoDe = (v) => (v.uso === "identificacion" ? "Identificación" : v.uso === "indicador" ? "Indicador" : `Cruce por ${nombreVariable(v).toLowerCase()}`);

/** Hojas del formulario de Kobo. Solo entran las variables que usa la ficha. */
export function xlsform(e, version) {
  const encuesta = [["type", "name", "label", "hint", "required", "constraint", "constraint_message"]], opciones = [["list_name", "name", "label"]];
  for (const v of e.variables) {
    const comun = [v.id, limpio(v.pregunta), limpio(v.ayuda)];
    if (v.clase === "opciones") {
      encuesta.push([`select_one ${v.id}_op`, ...comun, "", "", ""]);
      for (const o of v.opciones) opciones.push([`${v.id}_op`, o.valor, limpio(o.rotulo)]);
    } else if (v.clase === "entero") encuesta.push(["integer", ...comun, "", `. >= ${v.minimo} and . <= ${v.maximo}`, `Escribe un número entero de ${v.minimo} a ${v.maximo}.`]);
    else encuesta.push(["text", ...comun, "yes", v.cifras ? `regex(., '${patronCodigo(v)}')` : "", v.cifras ? `Formato: ${reglaDe(v)}.` : ""]);
  }
  return [
    { nombre: "survey", filas: encuesta, anchos: [28, 22, 48, 48, 10, 32, 40] },
    { nombre: "choices", filas: opciones, anchos: [24, 24, 32] },
    { nombre: "settings", filas: [["form_title", "form_id", "version"], [limpio(e.indicador.nombre), idDesde(e.indicador.nombre), version]], anchos: [48, 32, 16] },
  ];
}
