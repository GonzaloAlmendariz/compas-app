// De los registros del archivo a una lista de productores: correcciones, registros repetidos y datos por revisar.
//
// registro   = { uuid, valores: { [columna]: valor }, enviado }
// correccion = { uuid, columna, antes, valor, motivo, fecha }
// periodos   = [{ id, nombre, desde }]: con ellos, cada persona tiene una evaluación por periodo. Ver periodos.js
// decisiones = { repetidos: { [codigo|tipo]: uuid elegido }, homonimos: { [clave del par]: "distintas" }, escrituras: ver escrituras.js }
import { evaluar, leerRespuesta, resultadoDe } from "./evaluar.js";
import { criteriosDe, nombresDe, enFrase } from "./ficha.js";
import { lectorDeEscrituras } from "./escrituras.js";
import { ligar, periodoDe } from "./periodos.js";
import { clave, fechaIso, limpio } from "./util.js";

export const normalizarCodigo = (v) => limpio(v).toUpperCase().replace(/\s/g, "");

const rotuloDe = (lista, valor) => lista?.find((x) => clave(x.valor) === clave(valor) || clave(x.rotulo) === clave(valor))?.rotulo ?? limpio(valor);

/** Aplica las correcciones sin tocar el registro original. */
function corregido(registro, correcciones, leer) {
  const { valores: leidos, escritos } = leer(registro.valores), suyas = correcciones.filter((c) => c.uuid === registro.uuid);
  if (!suyas.length) return { valores: leidos, escritos, correcciones: [] };
  const valores = { ...leidos };
  for (const c of suyas) { valores[c.columna] = c.valor; delete escritos[c.columna]; } // la corrección de una persona manda
  return { valores, escritos, correcciones: suyas };
}

/** Datos con los que se identifica y ordena un registro. */
function identificar(ficha, registro, correcciones, leer) {
  const { valores, escritos, correcciones: suyas } = corregido(registro, correcciones, leer);
  const v = (campo) => valores[ficha.campos[campo]];
  return {
    uuid: registro.uuid, enviado: registro.enviado ?? "", valores, escritos, correcciones: suyas, ...(registro.manual && { manual: true }),
    codigo: normalizarCodigo(v("codigo")), nombre: limpio(v("nombre")),
    region: rotuloDe(ficha.catalogos.region, v("region")), tipo: rotuloDe(ficha.catalogos.tipo, v("tipo")),
    fecha: fechaIso(v("fecha")), fechaCruda: limpio(v("fecha")), evaluador: limpio(v("evaluador")),
  };
}

const masReciente = (a, b) => b.fecha.localeCompare(a.fecha) || String(b.enviado).localeCompare(String(a.enviado)) || String(a.uuid).localeCompare(String(b.uuid)); // el orden de los archivos no decide

/**
 * Lista final de evaluaciones, una por código, tipo de producción y periodo, y problemas encontrados.
 * @param hoy fecha AAAA-MM-DD, para reconocer fechas futuras
 */
export function procesar(ficha, { registros, correcciones = [], decisiones = {}, periodos = [] }, hoy) {
  const problemas = [];
  const leer = lectorDeEscrituras(ficha, decisiones.escrituras), unicos = [], porUuid = new Set();
  let copias = 0;
  const nombres = nombresDe(ficha);
  for (const r of registros) {
    if (porUuid.has(r.uuid)) { copias++; continue; } // el mismo envío dos veces: no hay nada que elegir
    porUuid.add(r.uuid);
    unicos.push(identificar(ficha, r, correcciones, leer));
  }

  const grupos = new Map(), sinPeriodo = new Map(); // la clave de antes de definir los periodos, para no perder lo ya decidido
  for (const r of unicos) {
    r.periodo = periodoDe(periodos, r.fecha)?.id ?? null;
    // Una evaluación por productor y tipo: quien cría animales y además cultiva tiene dos, y no son repetidas
    const persona = `${r.codigo}|${clave(r.tipo)}`, k = !r.codigo ? `sin-codigo:${r.uuid}` : periodos.length ? `${persona}|${r.periodo ?? "sin"}` : persona;
    sinPeriodo.set(k, persona);
    grupos.set(k, [...(grupos.get(k) ?? []), r]);
  }

  const productores = [];
  for (const [grupoId, grupo] of grupos) {
    grupo.sort(masReciente);
    const elegido = [grupoId, sinPeriodo.get(grupoId)].map((k) => [k, grupo.find((r) => r.uuid === decisiones.repetidos?.[k])]).find(([, r]) => r);
    const usado = elegido?.[1] ?? grupo[0];
    const tipo = ficha.catalogos.tipo.find((t) => t.rotulo === usado.tipo)?.valor ?? "";
    const evaluacion = evaluar(ficha, { tipo, respuestas: usado.valores });
    const productor = { ...usado, id: usado.uuid, registros: grupo, repetido: grupo.length > 1, evaluacion, resultado: resultadoDe(evaluacion), problemas: [] };
    const problema = (p) => { const x = { id: `${p.tipo}:${grupoId}:${p.columna ?? ""}`, productor: usado.uuid, ...p }; problemas.push(x); if (!x.resuelto) productor.problemas.push(x); };

    if (grupo.length > 1) problema({ tipo: "repetido", grupo: grupoId, opciones: grupo, propuesto: grupo[0].uuid, usado: usado.uuid, decidido: elegido?.[0], resuelto: Boolean(elegido) });
    for (const [campo, nombre] of [["codigo", "código"], ["nombre", "nombre"], ["region", nombres.region]])
      if (!usado[campo]) problema({ tipo: "identificacion", campo, columna: ficha.campos[campo], texto: campo === "region" ? `Sin dato: ${nombre}` : `Falta el ${nombre}`, estado: "vacio" });
    if (evaluacion.sinBase === "tipo")
      problema({ tipo: "identificacion", campo: "tipo", columna: ficha.campos.tipo, crudo: usado.tipo, texto: usado.tipo ? `${nombres.tipo} no reconocido: ${usado.tipo}` : `Falta el ${enFrase(nombres.tipo)}`, estado: usado.tipo ? "noReconocido" : "vacio", impide: true });
    else if (evaluacion.sinBase) problema({ tipo: "sinBase", texto: `Ningún criterio de "${evaluacion.sinBase}" aplica`, impide: true });
    if (!usado.fecha) problema({ tipo: "identificacion", campo: "fecha", columna: ficha.campos.fecha, texto: usado.fechaCruda ? `Fecha no reconocida: ${usado.fechaCruda}` : "Falta la fecha", estado: usado.fechaCruda ? "noReconocido" : "vacio" });
    else if (usado.fecha > hoy) problema({ tipo: "identificacion", campo: "fecha", columna: ficha.campos.fecha, texto: "La fecha es posterior a hoy", estado: "fueraDeRango" });
    for (const p of evaluacion.pendientes)
      problema({ tipo: "respuesta", columna: p.criterio.columna, criterio: p.criterio, seccion: p.seccion, estado: p.estado, crudo: p.crudo, impide: true });
    productores.push(productor);
  }

  ligar(productores, periodos);

  // Mismo nombre y región con códigos distintos: se avisa, no se une
  const porNombre = new Map();
  for (const p of productores) if (p.nombre) {
    const k = `${clave(p.nombre).split(" ").sort().join(" ")}|${clave(p.region)}`;
    porNombre.set(k, [...(porNombre.get(k) ?? []), p]);
  }
  for (const grupo of porNombre.values()) if (new Set(grupo.map((p) => p.codigo || p.uuid)).size > 1) {
    const par = grupo.map((p) => p.codigo || p.uuid).sort().join("+");
    const x = { id: `homonimo:${par}`, tipo: "homonimo", par, productor: grupo[0].id, opciones: grupo.map(({ uuid, codigo, nombre, region, fecha, tipo }) => ({ uuid, codigo, nombre, region, fecha, tipo })), resuelto: decisiones.homonimos?.[par] === "distintas" };
    problemas.push(x);
    if (!x.resuelto) for (const p of grupo) p.problemas.push(x);
  }
  productores.sort((a, b) => a.nombre.localeCompare(b.nombre, "es") || String(a.codigo).localeCompare(String(b.codigo), "es", { numeric: true }) || a.fecha.localeCompare(b.fecha) || String(a.uuid).localeCompare(String(b.uuid)));
  return { productores, problemas, abiertos: problemas.filter((p) => !p.resuelto), copias };
}

/** Comprueba si un valor nuevo sirve antes de guardar una corrección. Devuelve el motivo del rechazo o "". */
export function rechazo(ficha, problema, valor, hoy) {
  if (!limpio(valor)) return "Falta el valor";
  if (problema.criterio) {
    const r = leerRespuesta(problema.criterio, valor);
    if (r.estado === "fueraDeRango") return `Debe estar entre ${problema.criterio.minimo} y ${problema.criterio.maximo}`;
    if (r.estado === "noReconocido") return problema.criterio.clase === "numero" ? "Debe ser un número" : problema.criterio.clase === "varias" ? "Las respuestas marcadas no están en la ficha o no se combinan" : "No es una de las opciones";
  }
  if (problema.campo === "fecha") {
    const f = fechaIso(valor);
    if (!f) return "La fecha no es válida";
    if (f > hoy) return "La fecha es posterior a hoy";
  }
  return "";
}

/** Criterios que se preguntan para un tipo, por sección. Sin tipo, solo los de todos. */
export const seccionesPara = (ficha, tipo) => ficha.partes.flatMap((p) => ficha.secciones.filter((s) => s.parte === p.id && s.criterios.length && (!s.tipos.length || s.tipos.includes(tipo))));

/**
 * Lo que falta o no sirve en una evaluación que se registra a mano. Una respuesta vacía no impide guardar: queda por revisar.
 * @param datos { [columna]: valor } @returns { falta: motivo que impide guardar o "", avisos: { [columna]: texto }, sin: criterios sin respuesta, repetida }
 */
export function revisarAMano(ficha, datos, registros, hoy, periodos = []) {
  const cuando = (x) => periodoDe(periodos, x)?.id ?? null;
  const v = (c) => limpio(datos[ficha.campos[c]]), codigo = normalizarCodigo(v("codigo")), f = fechaIso(v("fecha")), tipo = rotuloDe(ficha.catalogos.tipo, v("tipo")), criterios = seccionesPara(ficha, ficha.catalogos.tipo.find((t) => t.rotulo === tipo)?.valor).flatMap((s) => s.criterios), avisos = {};
  if (v("fecha") && (!f || f > hoy)) avisos[ficha.campos.fecha] = f ? "La fecha es posterior a hoy" : "La fecha no es válida";
  for (const c of criterios) if (limpio(datos[c.columna])) { const x = rechazo(ficha, { criterio: c }, datos[c.columna], hoy); if (x) avisos[c.columna] = x; }
  return { falta: !codigo ? "Falta el código" : !tipo ? `Falta el ${enFrase(nombresDe(ficha).tipo)}` : "", avisos, sin: criterios.filter((c) => !limpio(datos[c.columna])),
    repetida: Boolean(codigo) && registros.some((x) => normalizarCodigo(x.valores[ficha.campos.codigo]) === codigo && rotuloDe(ficha.catalogos.tipo, x.valores[ficha.campos.tipo]) === tipo && cuando(fechaIso(x.valores[ficha.campos.fecha])) === cuando(f)) };
}
/** El registro, con todas las columnas de la ficha. Las respuestas de otro tipo no se guardan. manual: no viene de un archivo, y cargar otro no lo quita. */
export function registroAMano(ficha, datos, uuid, enviado) {
  const tipo = ficha.catalogos.tipo.find((t) => t.rotulo === rotuloDe(ficha.catalogos.tipo, datos[ficha.campos.tipo]))?.valor, van = new Set([...Object.values(ficha.campos), ...seccionesPara(ficha, tipo).flatMap((s) => s.criterios.map((c) => c.columna))]);
  return { uuid, enviado, manual: true, valores: Object.fromEntries([...Object.values(ficha.campos).filter(Boolean), ...criteriosDe(ficha).map((c) => c.columna)].map((c) => [c, van.has(c) ? limpio(datos[c]) : ""])) };
}

/** Diferencias entre lo cargado y un archivo nuevo, por identificador de envío. */
export function comparar(todos, nuevos) {
  const actuales = todos.filter((r) => !r.manual);
  const antes = new Map(actuales.map((r) => [r.uuid, r]));
  const igual = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => limpio(a[k]) === limpio(b[k]));
  const c = { nuevos: 0, cambian: 0, iguales: 0, salen: 0 };
  const vistos = new Set();
  for (const r of nuevos) {
    if (vistos.has(r.uuid)) continue;
    vistos.add(r.uuid);
    const a = antes.get(r.uuid);
    if (!a) c.nuevos++; else if (igual(a.valores, r.valores)) c.iguales++; else c.cambian++;
  }
  c.salen = actuales.filter((r) => !vistos.has(r.uuid)).length;
  return c;
}

/** Une lo cargado con un archivo nuevo. Lo nuevo reemplaza al envío que tenga el mismo identificador. */
export const unir = (actuales, nuevos) => {
  const m = new Map(actuales.map((r) => [r.uuid, r]));
  for (const r of nuevos) m.set(r.uuid, r);
  return [...m.values()];
};

/** Columnas que la ficha necesita y no están en el archivo. */
export const columnasQueFaltan = (ficha, columnas) => {
  const hay = new Set(columnas);
  return [...Object.values(ficha.campos).filter(Boolean), ...criteriosDe(ficha).map((c) => c.columna)].filter((c) => !hay.has(c));
};
