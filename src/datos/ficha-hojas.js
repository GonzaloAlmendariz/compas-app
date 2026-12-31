// La ficha en hojas de Excel: el formulario para Kobo (XLSForm) que resulta de ella, y la ficha como tabla, que se edita fuera y se vuelve a abrir.
import { CAMPOS, conDecimales, conSolas, nombresDe } from "../dominio/ficha.js";
import { clave, idDesde, limpio, numero, suma } from "../dominio/util.js";
import { hojasConDatos, tablaDesde } from "./hojas.js";
import { proponerPuntos, repartir, repartirPuntos } from "./xlsform.js";

const nombreXls = (t) => (/^[A-Za-z_][\w.-]*$/.test(t) ? t : idDesde(t)), valorXls = (t) => (/^\S+$/.test(limpio(t)) ? limpio(t) : idDesde(t));

/** Las opciones que no se combinan, como límite de la pregunta en Kobo. */
const solasDe = (c) => { const l = conSolas(c).opciones.filter((o) => o.sola); return l.length ? { limite: l.map((o) => `not(selected(., '${valorXls(o.valor)}') and count-selected(.) > 1)`).join(" and "), aviso: `${l.map((o) => `"${limpio(o.rotulo)}"`).join(" y ")} no se ${l.length > 1 ? "combinan" : "combina"} con otras` } : {}; };

/** Hojas survey, choices y settings. Cada pregunta sale de un dato de la ficha o de un criterio. */
export function formularioDeFicha(ficha, hoy) {
  const K = Object.fromEntries(CAMPOS.map((c) => [c.id, nombreXls(ficha.campos[c.id] || c.id)])), N = nombresDe(ficha), { tipo: tipos, region } = ficha.catalogos, tipo = `\${${K.tipo}}`, listas = new Map(), choices = [];
  const lista = (nombre, opciones) => { // las preguntas con las mismas opciones comparten la lista
    const k = JSON.stringify(opciones.map((o) => [o.valor, o.rotulo])); if (listas.has(k)) return listas.get(k);
    const id = idDesde(nombre, [...listas.values()]); listas.set(k, id); for (const o of opciones) choices.push([id, valorXls(o.valor), o.rotulo]); return id;
  };
  const fila = (type, name, label = "", x = {}) => [type, name, label, x.ayuda ?? "", x.opcional || /^(begin|end|start|calc)/.test(type) ? "" : "yes", x.si ?? "", x.limite ?? "", x.aviso ?? "", x.cuenta ?? ""];
  const survey = [["type", "name", "label", "hint", "required", "relevant", "constraint", "constraint_message", "calculation"], fila("start", "start"), fila("end", "end"), fila("begin_group", idDesde("identificacion", ficha.secciones.map((s) => s.id)), "Identificación"),
    fila("text", K.codigo, "Código"), fila("text", K.nombre, "Nombre"), region?.length ? fila(`select_one ${lista("region", region)}`, K.region, N.region) : fila("text", K.region, N.region),
    tipos.length > 1 ? fila(`select_one ${lista("tipo", tipos)}`, K.tipo, N.tipo) : fila("calculate", K.tipo, "", { cuenta: `'${valorXls(tipos[0].valor)}'` }),
    fila("date", K.fecha, "Fecha de la evaluación", { limite: ". <= today()", aviso: "La fecha no puede ser posterior a hoy" }), ...(ficha.campos.evaluador ? [fila("text", K.evaluador, "Persona que evaluó", { opcional: true })] : []), fila("end_group", "")];
  for (const p of ficha.partes) for (const s of ficha.secciones.filter((x) => x.parte === p.id)) {
    survey.push(fila("begin_group", nombreXls(s.id), s.nombre, { si: tipos.length > 1 && s.tipos.length ? s.tipos.map((t) => `${tipo} = '${valorXls(t)}'`).join(" or ") : "" }));
    for (const c of s.criterios) survey.push(c.clase === "numero"
      ? fila(conDecimales(c) ? "decimal" : "integer", nombreXls(c.columna), c.texto, { ayuda: [limpio(c.ayuda), c.unidad && `En ${c.unidad}`].filter(Boolean).join(" "), limite: `. >= ${c.minimo} and . <= ${c.maximo}`, aviso: `Debe estar entre ${c.minimo} y ${c.maximo}` })
      : fila(`${c.clase === "varias" ? "select_multiple" : "select_one"} ${lista(c.opciones.length < 4 ? c.opciones.map((o) => o.valor).join(" ") : c.columna, c.opciones)}`, nombreXls(c.columna), c.texto, { ayuda: limpio(c.ayuda), ...(c.clase === "varias" && solasDe(c)) }));
    survey.push(fila("end_group", ""));
  }
  return [{ nombre: "survey", filas: survey, anchos: [22, 22, 56, 16, 10, 40, 30, 40, 16] }, { nombre: "choices", filas: [["list_name", "name", "label"], ...choices], anchos: [22, 22, 40] },
    { nombre: "settings", filas: [["form_title", "form_id", "version"], [ficha.nombre, idDesde(ficha.nombre), `${ficha.version}-${hoy.replaceAll("-", "")}`]], anchos: [40, 30, 16] }];
}

/** La ficha como cuestionario para llenar a mano, con la forma que espera escribirCuestionario(). No muestra los puntos ni qué criterio es crítico. Con un tipo, solo lleva las secciones que le corresponden. */
export function cuestionarioDeFicha(ficha, uno = null) {
  const N = nombresDe(ficha), { region = [], tipo: tipos } = ficha.catalogos, opciones = (l) => l.map((o) => ({ rotulo: limpio(o.rotulo) })), comun = { ayuda: "", cuando: "" }, linea = (texto) => ({ clase: "texto", texto });
  const datos = [...(region.length ? [{ ...comun, clase: "unica", texto: N.region, opciones: opciones(region) }] : []), ...(tipos.length > 1 && !uno ? [{ ...comun, clase: "unica", texto: N.tipo, opciones: opciones(tipos), esTipo: true }] : [])];
  let n = 0; const numerar = (l) => l.map((q) => ({ ...q, n: ++n })), primero = numerar(datos), delTipo = primero.find((q) => q.esTipo)?.n, de = (t) => limpio(tipos.find((x) => x.valor === t)?.rotulo ?? t);
  const cifras = (c) => String(Math.trunc(Math.max(Math.abs(c.minimo), Math.abs(c.maximo)))).length;
  return { titulo: limpio(ficha.nombre), inicio: [linea("Código"), linea("Nombre"), ...(region.length ? [] : [linea(N.region)]), { clase: "fecha", texto: "Fecha de la evaluación" }], final: [], comprobaciones: [],
    bloques: [...(primero.length ? [{ seccion: "Identificación", cuando: "", preguntas: primero }] : []), ...ficha.partes.flatMap((p) => ficha.secciones.filter((s) => s.parte === p.id && s.criterios.length && (!uno || !s.tipos.length || s.tipos.includes(uno))).map((s) => ({ seccion: limpio(s.nombre), cuando: delTipo && s.tipos.length ? `Solo si la respuesta ${delTipo} es ${s.tipos.map((t) => `"${de(t)}"`).join(" o ")}` : "",
      preguntas: numerar(s.criterios.map((c) => (c.clase === "numero" ? { ...comun, ayuda: limpio(c.ayuda), clase: "entero", texto: limpio(c.texto), cifras: cifras(c), decimales: conDecimales(c), unidad: limpio(c.unidad), regla: `De ${c.minimo} a ${c.maximo}` } : { ...comun, ayuda: limpio(c.ayuda), clase: c.clase === "varias" ? "multiple" : "unica", texto: limpio(c.texto), opciones: c.clase === "varias" ? conSolas(c).opciones.map((o) => ({ rotulo: limpio(o.rotulo), sola: o.sola })) : opciones(c.opciones) }))) })))] };
}

/** Con varios tipos, una ficha para cada uno: en campo se lleva solo la que corresponde. @returns [[nombre del tipo o vacío, cuestionario]] */
export const fichasParaLlenar = (ficha) => (ficha.catalogos.tipo.length > 1 ? ficha.catalogos.tipo.map((t) => [limpio(t.rotulo), cuestionarioDeFicha(ficha, t.valor)]) : [["", cuestionarioDeFicha(ficha)]]);

const FALLA = ", incumple", NO_APLICA = "no aplica", VARIAS = "Varias respuestas", SOLA = ", no se combina";
const respuestas = (c) => (c.clase === "numero" ? [`De ${c.minimo} a ${c.maximo} ${c.unidad ?? ""}`.trim(), ...c.tramos.map((t) => `Desde ${t.desde} = ${t.puntos}${t.falla ? FALLA : ""}`)]
  : [...(c.clase === "varias" ? [VARIAS] : []), ...c.opciones.map((o) => `${o.rotulo}${o.valor === idDesde(o.rotulo) ? "" : ` [${o.valor}]`} = ${o.noAplica ? NO_APLICA : `${o.puntos}${o.falla ? FALLA : ""}${o.sola ? SOLA : ""}`}`)]).join("\n");
const CAB = ["Parte", "Peso de la parte", "Sección", "Peso de la sección", "Tipos", "Criterio", "Peso", "Crítico", "Respuestas y puntos", "Columna", "Ayuda"];

/** La ficha como libro de Excel: una fila por criterio, los resultados, las listas y las columnas de identificación. */
export function hojasDeLaFicha(ficha) {
  const de = (t) => ficha.catalogos.tipo.find((x) => x.valor === t)?.rotulo ?? t;
  return [
    { nombre: "Criterios", anchos: [22, 10, 28, 10, 22, 56, 8, 8, 34, 18, 48], filas: [CAB, ...ficha.partes.flatMap((p) => ficha.secciones.filter((s) => s.parte === p.id).flatMap((s) => s.criterios.map((c) => [p.nombre, p.peso, s.nombre, s.peso, s.tipos.map(de).join(", ") || "Todos", c.texto, c.peso, c.critico ? "Sí" : "", respuestas(c), c.columna, c.ayuda ?? ""])))] },
    { nombre: "Resultados", anchos: [30, 10], filas: [["Resultado", "Desde"], ...ficha.niveles.map((n) => [n.nombre, n.desde])] },
    { nombre: "Listas", anchos: [22, 28, 22], filas: [["Lista", "Nombre", "Valor"], ...ficha.catalogos.tipo.map((t) => ["Tipo", t.rotulo, t.valor]), ...ficha.catalogos.region.map((t) => ["Lugar", t.rotulo, t.valor])] },
    { nombre: "Datos", anchos: [30, 40], filas: [["Dato", "Valor"], ["Nombre de la ficha", ficha.nombre], ["Nombre del lugar", nombresDe(ficha).region], ["Nombre del tipo", nombresDe(ficha).tipo], ...CAMPOS.map((c) => [`Columna de ${c.nombre}`, ficha.campos[c.id] ?? ""])] },
  ];
}

const TITULOS = { parte: /^(parte|bloque|area|ambito)$/, pesoParte: /^(peso|%|ponderacion).*(parte|bloque|area|ambito)/, seccion: /^(seccion|dimension|componente|aspecto|tema|principio)$/, pesoSeccion: /^(peso|%|ponderacion).*(seccion|dimension|componente|aspecto|tema|principio)/, tipos: /^tipos?( de.*)?$/, criterio: /^(criterio|pregunta|requisito|item|indicador)s?$/, peso: /^(peso|ponderacion)( del criterio| de la pregunta)?$/, critico: /^(critico|obligatorio|eliminatorio)$/, respuestas: /^(respuestas?|opciones|escala|calificacion|puntaje|puntos)\b/, columna: /^columna/, ayuda: /^(ayuda|verificacion|medios? de verificacion|evidencias?|orientacion|como se (comprueba|verifica))\b/ };
const SI = /^(si|x|1|critico|obligatorio|verdadero|true)$/;

/** Lee "Sí = 100, No = 0" o "De 0 a 50 m; Desde 0 = 0; Desde 2 = 50". Sin puntos, los propone. */
export function leerRespuestas(texto) {
  const todo = String(texto ?? ""), crudas = todo.split(/\n/.test(todo.trim()) ? /\n/ : /[;|]|,(?=[^,=;|]*[=(])| \/ |\/(?=\D)/).map(limpio).filter(Boolean), varias = /^(varias|multiples?)( respuestas| opciones)?$/.test(clave(crudas[0]).replace(/:$/, "")), partes = varias ? crudas.slice(1) : crudas; // con una respuesta por línea, los demás signos son parte del texto
  const rango = partes.map((t) => /^de (-?[\d.,]+) a (-?[\d.,]+)\s*([^=]*)$/i.exec(t)).find(Boolean), PUNTOS = "(no aplica|-?\\d+(?:[.,]\\d+)?)(?![\\p{L}\\d])(.*)$";
  const leer = (t) => {
    const x = new RegExp(`^(.*)=\\s*${PUNTOS}`, "iu").exec(t) ?? new RegExp(`^(.*?)(?::|\\()\\s*${PUNTOS}`, "iu").exec(t), nombre = limpio(x ? x[1] : t), v = /^(.+?)\s*\[([^\]]+)\]$/.exec(nombre), no = Boolean(x && /no aplica/i.test(x[2]));
    return { rotulo: v ? v[1] : nombre, valor: v?.[2], puntos: x && !no ? numero(x[2]) : null, noAplica: no, falla: Boolean(x && /incumple/i.test(x[3])), sola: Boolean(x && /no se combina/i.test(x[3])) };
  };
  if (rango) {
    const tramos = partes.map((t) => [/^desde (-?[\d.,]+)/i.exec(t), leer(t)]).filter(([d]) => d).map(([d, x]) => ({ desde: numero(d[1]), puntos: x.puntos ?? 0, ...(x.falla && { falla: true }) })).sort((a, b) => a.desde - b.desde), minimo = numero(rango[1]), maximo = numero(rango[2]);
    return { clase: "numero", minimo, maximo, unidad: rango[3], tramos: tramos.length ? tramos : [{ desde: minimo, puntos: 0 }, { desde: (minimo + maximo) / 2, puntos: 100 }], propuesto: !tramos.length };
  }
  const l = (partes.length > 1 ? partes : ["Sí", "No"]).map(leer), usados = [], con = l.map((o) => { const valor = o.valor ?? idDesde(o.rotulo, usados); usados.push(valor); return { ...o, valor }; }), faltan = con.some((o) => o.puntos === null && !o.noAplica);
  return { clase: varias ? "varias" : "opciones", propuesto: faltan, opciones: faltan ? (varias ? repartirPuntos : proponerPuntos)(con.map(({ valor, rotulo }) => ({ valor, rotulo }))) : con.map((o) => (o.noAplica ? { valor: o.valor, rotulo: o.rotulo, noAplica: true } : { valor: o.valor, rotulo: o.rotulo, puntos: o.puntos, ...(o.falla && { falla: true }), ...(varias && o.sola && { sola: true }) })) };
}

/** Porcentajes escritos como 0.2, como los guarda Excel, pasan a 20. Sin ningún peso, se reparten por igual. */
function pesos(l) {
  const n = l.map((x) => (limpio(x) ? numero(String(x).replace("%", "")) : null)), hay = n.filter((x) => x !== null);
  if (!hay.length) return repartir(l.length);
  return n.map((x) => (x === null ? 0 : hay.every((y) => y <= 1) && Math.abs(suma(hay) - 1) < 0.01 ? Math.round(x * 10000) / 100 : x));
}

/**
 * Arma una ficha en borrador desde una tabla con un criterio por fila. La sección y la parte valen hasta la siguiente que se nombra.
 * @returns { ficha, avisos } o null si el libro no tiene una columna de criterios
 */
export function fichaDesdeTabla(hojas, base, nombreArchivo = "") {
  const titulos = (f) => { const o = {}; f.forEach((x, j) => { const k = clave(x), t = k && Object.keys(TITULOS).find((y) => o[y] === undefined && TITULOS[y].test(k)); if (t) o[t] = j; }); return o; };
  let en = null;
  for (const h of hojasConDatos(hojas)) { const i = h.filas.slice(0, 20).findIndex((f) => { const t = titulos(f); return t.criterio !== undefined && Object.keys(t).length > 1; }); if (i >= 0) { en = { h, i }; break; } }
  if (!en) return null;
  const filas = tablaDesde(en.h, en.i).filas, T = titulos(en.h.filas[en.i]), v = (f, k) => (T[k] === undefined ? "" : f[T[k]] ?? ""), avisos = [], hoja = (r) => hojas.find((h) => r.test(clave(h.nombre)))?.filas.slice(1).filter((f) => limpio(f[0]) || limpio(f[1])) ?? [];
  const listas = hoja(/^listas?$/), lista = (r) => listas.filter((f) => r.test(clave(f[0]))).map((f) => ({ valor: limpio(f[2]) || idDesde(f[1]), rotulo: limpio(f[1]) })), datos = hoja(/^datos$/), dato = (r) => limpio(datos.find((f) => r.test(clave(f[0])))?.[1]);
  const tipo = lista(/^tipo/), region = lista(/^(region|lugar)/), partes = [], secciones = [], usadas = [];
  // Lo que se llama igual que en la ficha en uso conserva su identificador, si nadie más lo tiene
  const dados = new Set(), mismo = (que, nombre) => { const l = base?.[que]?.filter((x) => clave(x.nombre) === clave(nombre) && !dados.has(`${que} ${x.id}`)) ?? []; if (l.length !== 1) return undefined; dados.add(`${que} ${l[0].id}`); return l[0].id; };
  let P = "", S = "";
  for (const f of filas.slice(1)) {
    const texto = limpio(v(f, "criterio")); if (limpio(v(f, "parte"))) { if (clave(v(f, "parte")) !== clave(P)) S = ""; P = limpio(v(f, "parte")); } if (limpio(v(f, "seccion"))) S = limpio(v(f, "seccion"));
    if (!texto) continue;
    let p = partes.find((x) => clave(x.nombre) === clave(P || "Evaluación")); if (!p) partes.push((p = { id: mismo("partes", P) ?? idDesde(P || "Evaluación", partes.map((x) => x.id)), nombre: P || "Evaluación", crudo: v(f, "pesoParte") }));
    const suyos = limpio(v(f, "tipos")).split(/[,;/]/).map(limpio).filter((x) => x && !/^todos?$/.test(clave(x))).map((r) => { let t = tipo.find((x) => clave(x.rotulo) === clave(r) || clave(x.valor) === clave(r)); if (!t) tipo.push((t = { valor: idDesde(r), rotulo: r })); return t.valor; });
    // Dos secciones pueden llamarse igual si son de otro tipo o tienen otro peso. Sin tipo escrito, la fila sigue en la última de ese nombre
    const todos = !suyos.length && limpio(v(f, "tipos")), pesa = limpio(v(f, "pesoSeccion"));
    let s = secciones.findLast((x) => x.parte === p.id && clave(x.nombre) === clave(S || p.nombre) && (suyos.length || todos ? x.tipos.join() === suyos.join() : true) && (!pesa || !limpio(x.crudo) || limpio(x.crudo) === pesa));
    if (!s) secciones.push((s = { id: mismo("secciones", S) ?? idDesde(S || p.nombre, secciones.map((x) => x.id)), parte: p.id, nombre: S || p.nombre, tipos: suyos, criterios: [], crudo: v(f, "pesoSeccion") }));
    const { propuesto, ...r } = leerRespuestas(v(f, "respuestas")), columna = limpio(v(f, "columna")) || idDesde(texto.split(/\s+/).slice(0, 6).join(" "), usadas), critico = SI.test(clave(v(f, "critico"))), l = r.opciones ?? r.tramos;
    usadas.push(columna); if (propuesto) avisos.push(texto);
    if (critico && !l.some((o) => o.falla)) { const peor = Math.min(...l.filter((o) => !o.noAplica).map((o) => o.puntos)); for (const o of l) if (!o.noAplica && o.puntos === peor) o.falla = true; }
    s.criterios.push({ id: idDesde(columna, secciones.flatMap((x) => x.criterios.map((c) => c.id))), columna, texto, ...(limpio(v(f, "ayuda")) && { ayuda: limpio(v(f, "ayuda")) }), peso: limpio(v(f, "peso")) ? numero(String(v(f, "peso")).replace("%", "")) ?? 1 : 1, critico, ...r });
  }
  if (!secciones.length) return null;
  pesos(partes.map((p) => p.crudo)).forEach((n, i) => { partes[i].peso = n; });
  // Cada tipo de producción usa sus secciones y las comunes: el peso sin escribir se reparte entre las del mismo tipo
  for (const p of partes) for (const k of new Set(secciones.filter((s) => s.parte === p.id).map((s) => s.tipos.join()))) { const g = secciones.filter((s) => s.parte === p.id && s.tipos.join() === k); pesos(g.map((s) => s.crudo)).forEach((n, i) => { g[i].peso = n; }); }
  const niveles = hoja(/^(resultados|niveles)$/).map((f) => ({ id: mismo("niveles", f[0]) ?? idDesde(f[0]), nombre: limpio(f[0]), desde: numero(f[1]) ?? 0 })).sort((a, b) => b.desde - a.desde);
  return { avisos, ficha: { nombre: dato(/^nombre de la ficha/) || nombreArchivo || "Ficha nueva", version: 1, nombres: { region: dato(/^nombre del lugar/) || "Región", tipo: dato(/^nombre del tipo/) || "Tipo" }, campos: Object.fromEntries(CAMPOS.map((c) => [c.id, dato(new RegExp(`^columna de ${clave(c.nombre)}$`)) || (datos.length && !c.obligatorio ? "" : c.id === "codigo" ? "codigo" : ({ region: "region", tipo: "tipo", fecha: "fecha", evaluador: "evaluador" })[c.id] ?? idDesde(c.nombre))])), catalogos: { region, tipo: tipo.length ? tipo : [{ valor: "unico", rotulo: "Único" }] },
    partes: partes.map(({ crudo, ...p }) => p), secciones: secciones.map(({ crudo, ...s }) => s), niveles: niveles.length > 1 ? niveles : [{ id: "alcanza", nombre: "Alcanza el mínimo", desde: 70 }, { id: "no_alcanza", nombre: "No alcanza el mínimo", desde: 0 }] } };
}
