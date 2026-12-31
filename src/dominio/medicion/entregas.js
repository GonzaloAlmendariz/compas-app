// Hojas del expediente que se entrega. La base puede ir sin el código de cada caso.
import { redondear } from "../util.js";
import { cambiosDesdeFijada, cuenta, identificacion, nombreMedicion, nombreVariable, principal, reglaDe, usoDe } from "./estandar.js";
import { avance, calcular, contraFijada, efectos, equivalencia, medicionesConDatos } from "./indicador.js";
import { retirador } from "./personales.js";
import { ESTADO_REGISTRO, estadoRegistro, mostrar, revision } from "./ordenar.js";

const pc = (x) => (x === null ? "Sin dato" : `${redondear(x, 1).toFixed(1)} %`);
const letra = (i) => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
/** Criterio exacto para COUNTIFS: sin comodines ni operadores. */
const criterio = (t) => `"=${String(t).replace(/[~*?]/g, "~$&").replace(/"/g, '""')}"`;

/** Orden que no depende del código ni de la fila, a partir de una semilla propia del estudio. */
const mezcla = (texto) => { let a = 0x811c9dc5; for (let i = 0; i < texto.length; i++) a = Math.imul(a ^ texto.charCodeAt(i), 0x01000193); a ^= a >>> 15; a = Math.imul(a, 0x2c1b3c6d); a ^= a >>> 12; return a >>> 0; };

/** Número de caso para cada código. El mismo caso conserva su número en todas las mediciones. */
export function claveDeCasos(e, orden, semilla) {
  const casos = [...new Set([...e.padron.map((x) => x.codigo), ...orden.registros.map((r) => r.codigo ?? `?${r.id}`)])].sort((a, b) => mezcla(semilla + a) - mezcla(semilla + b) || (a < b ? -1 : 1));
  const cifras = Math.max(3, String(casos.length).length);
  return new Map(casos.map((c, i) => [c, `C-${String(i + 1).padStart(cifras, "0")}`]));
}

/** @param opciones { sinCodigos, semilla } */
export function expediente(e, orden, { sinCodigos = true, semilla = "" } = {}) {
  const id = identificacion(e), p = principal(e), ms = medicionesConDatos(e), { varios } = e.indicador, casos = claveDeCasos(e, orden, semilla), rev = revision(e, orden);
  const codigo = (r) => (sinCodigos ? casos.get(r.codigo ?? `?${r.id}`) : r.codigo ?? "");
  const T = retirador(e, orden, sinCodigos ? casos : null); // todo texto que llegó de afuera o escribió una persona pasa por aquí
  const f = e.fijada, cambios = cambiosDesdeFijada(e), usan = e.variables.filter((v) => v !== id), hayGrupo = e.padron.some((x) => x.grupo);

  const ficha = [["Campo", "Contenido"], ["Estudio", e.nombre], ["Indicador", e.indicador.nombre], ["Origen de la definición", e.indicador.origen], ["Cuenta", cuenta(e)], ["Pregunta", p.pregunta], ["Unidad", `Porcentaje de ${varios}`], ["Registro", e.indicador.uno],
    ["Meta", e.indicador.meta === null || e.indicador.meta === undefined ? "Sin meta" : `${e.indicador.meta} %`], ["Cruces", usan.filter((v) => v !== p).map(nombreVariable).concat(hayGrupo ? ["Grupo"] : []).join(", ") || "Ninguno"],
    ["Constancia de la definición", f ? `${f.fecha}, ${f.autor}, ${f.conDatos ? "con datos ya cargados" : "antes de cargar datos"}` : "No se fijó"],
    ...(cambios.length ? [["Cambios desde entonces", cambios.join(", ")], ["Cuenta fijada", `Respuestas ${f.rotulos.join(", ")}`]] : []),
    ...ms.flatMap((m) => { const r = calcular(e, orden, m.id), c = contraFijada(e, m.id); return [[m.nombre, `${pc(r.cifra)}, ${r.si} de ${r.conDato} ${varios} con dato${r.pendientes ? `. Con ${r.pendientes} por revisar, entre ${pc(r.minimo)} y ${pc(r.maximo)}` : ""}`], ...(c ? [[`${m.nombre}, con la definición fijada`, pc(c.cifra)]] : [])]; }),
    ...e.fuentes.map((x) => [`Fuente, ${nombreMedicion(x.medicion).toLowerCase()}`, `${T(x.nombre)}: ${x.filas.length} registros, cargada el ${x.cargada}`])];

  const cab = ["caso", "medicion", ...(hayGrupo ? ["grupo"] : []), ...usan.map((v) => v.id), "fuente", "estado", ...usan.map((v) => `original_${v.id}`)];
  const base = [cab, ...orden.registros.map((r) => [codigo(r), nombreMedicion(r.medicion), ...(hayGrupo ? [r.grupo ?? ""] : []),
    ...usan.map((v) => { const x = v === p ? r.principal ?? (r.apartado ? r.valores[v.id] : null) : r.distinto.includes(v.id) ? null : r.valores[v.id]; return v.clase === "entero" ? x ?? "" : mostrar(v, x); }),
    T(r.fuente.nombre), ESTADO_REGISTRO[estadoRegistro(r)], ...usan.map((v) => T(r.crudo[v.id]))])];

  const libro = [["Variable", "Pregunta", "Valores", "Uso"], ["caso", sinCodigos ? "Número asignado para la entrega" : id.pregunta, sinCodigos ? "C, guion y número" : reglaDe(id), "Identificación"], ["medicion", "", "Línea base, Seguimiento, Cierre", "Comparación"], ...(hayGrupo ? [["grupo", "Asignado en el padrón", [...new Set(e.padron.map((x) => x.grupo).filter(Boolean))].join(", "), "Comparación"]] : []),
    ...usan.map((v) => [v.id, v.pregunta, v.opciones ? v.opciones.map((o) => o.rotulo).join(", ") : reglaDe(v), usoDe(v)]), ["fuente", "", "", "Origen del registro"], ["estado", "", Object.values(ESTADO_REGISTRO).join(", "), "Solo suma lo que está en el estándar"], ["original_", "", "Valor como llegó. Los datos personales retirados se señalan entre corchetes", "Verificación"]];

  const decisiones = [["Tipo", "Fuente", "Variable", "Como llegó", "En el estándar", "Registros", "Autor", "Fecha", "Motivo"],
    ...[...rev.resueltas, ...rev.pendientes].map((l) => { const oculto = sinCodigos && l.variable === id; return ["Valor", T(l.fuente.nombre), l.variable.id, oculto ? "Código retirado" : T(l.crudo) || "En blanco", l.decision ? (l.decision.valor === null ? "Sin dato" : oculto ? "Código corregido" : mostrar(l.variable, l.decision.valor)) : "Por revisar", l.registros.length, l.decision?.autor ?? "", l.decision?.fecha ?? "", oculto ? "" : T(l.decision?.motivo)]; }),
    ...[...rev.elegidos, ...rev.repetidos].map((x) => ["Repetido", x.registros.map((r) => T(r.fuente.nombre)).join(", "), "caso", codigo(x.registros[0]), x.decision ? `Se usa el de ${T(x.registros.find((r) => r.id === x.decision.registro).fuente.nombre)}` : "Por revisar", x.registros.length, x.decision?.autor ?? "", x.decision?.fecha ?? "", T(x.decision?.motivo)])];

  // Las fórmulas leen la hoja base: si allí cambia un valor, Excel vuelve a calcular la cifra
  const n = base.length, col = (c) => { const l = letra(typeof c === "number" ? c : cab.indexOf(c)); return `base!$${l}$2:$${l}$${n}`; };
  const rs = ms.map((m) => calcular(e, orden, m.id)), L = (i) => letra(i + 1);
  const por = (f2) => ms.map((m, i) => f2(m, i, rs[i])), F = (formula, v) => ({ f: formula, v });
  const colEstado = (hayGrupo ? 3 : 2) + usan.length + 1; // por posición: una variable de un estudio anterior puede llamarse "estado"
  const enEstado = (m, estado) => `${col("medicion")},${criterio(m.nombre)},${col(colEstado)},${criterio(ESTADO_REGISTRO[estado])}`;
  const calculo = [["Paso", ...ms.map((m) => m.nombre)],
    [`${varios} que suman`, ...por((m, _, r) => F(p.opciones.filter((o) => e.indicador.cuentan.includes(o.valor)).map((o) => `COUNTIFS(${col((hayGrupo ? 3 : 2) + usan.indexOf(p))},${criterio(o.rotulo)},${enEstado(m, "estandar")})`).join("+"), r.si))],
    [`${varios} con dato`, ...por((m, _, r) => F(`COUNTIFS(${enEstado(m, "estandar")})`, r.conDato))],
    [`${varios} por revisar`, ...por((m, _, r) => F(`COUNTIFS(${enEstado(m, "revisar")})`, r.pendientes))],
    ["Cifra, en porcentaje", ...por((_, i, r) => F(`IF(${L(i)}3=0,"",${L(i)}2/${L(i)}3*100)`, r.cifra))],
    ["Cifra mínima", ...por((_, i, r) => F(`IF(${L(i)}3+${L(i)}4=0,"",${L(i)}2/(${L(i)}3+${L(i)}4)*100)`, r.minimo))],
    ["Cifra máxima", ...por((_, i, r) => F(`IF(${L(i)}3+${L(i)}4=0,"",(${L(i)}2+${L(i)}4)/(${L(i)}3+${L(i)}4)*100)`, r.maximo))]];

  const efecto = [["Medición", "Decisión", "Fuente", "Valor elegido", "Registros", "Cifra", "Cifra con otra respuesta, mínima", "Cifra con otra respuesta, máxima"],
    ...ms.flatMap((m, i) => efectos(e, orden, m.id).map((x) => [m.nombre, x.tipo === "repetido" && sinCodigos ? `${codigo(orden.grupos.get(x.clave)[0])}, repetido` : T(x.nombre), T(x.fuente), T(x.elegido), x.registros, redondear(rs[i].cifra, 4), x.minimo === null ? "" : redondear(x.minimo, 4), x.maximo === null ? "" : redondear(x.maximo, 4)]))];

  const hojas = [{ nombre: "ficha", filas: ficha, anchos: [34, 90] }, { nombre: "calculo", filas: calculo, anchos: [34, 18, 18, 18] }, { nombre: "base", filas: base }, { nombre: "libro", filas: libro, anchos: [24, 48, 60, 34] }, { nombre: "decisiones", filas: decisiones, anchos: [12, 30, 20, 24, 24, 12, 22, 14, 44] }, { nombre: "efecto", filas: efecto, anchos: [16, 24, 30, 30, 12, 12, 32, 32] }];
  if (e.padron.length) hojas.push({ nombre: "avance", anchos: [18, 14, 14, 14, 20], filas: [["Medición", "Previstos", "Recibidos", "Faltan", "Fuera del padrón"], ...ms.map((m) => { const a = avance(e, orden, m.id); return [m.nombre, a.previstos, a.recibidos, a.faltan.length, a.fuera.length]; })] });
  if (ms.length > 1) { const q = equivalencia(e, ms[0].id, ms.at(-1).id); hojas.push({ nombre: "comparacion", anchos: [40, 100], filas: [["Comparación", "Observación"], [`${ms[0].nombre} y ${ms.at(-1).nombre}`, { comparable: "Comparable", reservas: "Comparable con reservas", no: "No comparable" }[q.nivel]], ...q.razones.map((r) => ["", T(r.texto)])] }); }
  return hojas;
}

/** Partes del estudio de las que depende el expediente, cada una con una huella corta. */
const partes = (e) => {
  const { nombre, indicador, variables, padron, fijada, fuentes, valores, repetidos, conservados } = e;
  return Object.fromEntries(Object.entries({ "el estándar": [nombre, indicador, variables, fijada], "el padrón": padron, "las fuentes": fuentes, "las decisiones": conservados?.length ? [valores, repetidos, conservados] : [valores, repetidos] }).map(([k, x]) => [k, mezcla(JSON.stringify(x))]));
};
/** Constancia de un expediente descargado, para saber después si sigue vigente. */
export const registrarEntrega = (e, fecha) => ({ fecha, partes: partes(e) });
const distintas = (ahora, constancia) => (constancia ? Object.keys(ahora).filter((k) => ahora[k] !== constancia.partes?.[k]) : []);
/** Qué cambió desde el último expediente. Lista vacía si nada. */
export const cambiosDesdeEntrega = (e) => distintas(partes(e), e.entrega);

// La copia del estudio en un archivo lleva además lo que no entra al expediente
const partesDeCopia = (e) => ({ ...partes(e), "las fuentes previstas": mezcla(JSON.stringify(e.pedidos ?? [])), "los textos del informe": mezcla(JSON.stringify(e.informe?.textos ?? {})) });
export const registrarCopia = (e, fecha) => ({ fecha, partes: partesDeCopia(e) });
export const cambiosDesdeCopia = (e) => distintas(partesDeCopia(e), e.copia);
