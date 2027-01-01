// El estándar como libro de Excel: indicadores, condiciones, variables y opciones. Se descarga, se llena con lo que fijó el financiador y se vuelve a cargar.
import { repeticionDe, repeticionesDe, interior } from "../dominio/medicion/repeticiones.js";
import { esFecha, esTiempo, ORIGENES, TIPOS, bastaUna, circular, conOpciones, diceNoSabe, conSaltos, conTipo, tipoDe, esConteo, esTotal, pesoDe, saltosDe, variableDe } from "../dominio/medicion/estandar.js";
import { COMPARA, faltaEnRegla, reglasDe } from "../dominio/medicion/reglas.js";
import { CONTROLES, controlNuevo, controlesDe } from "../dominio/medicion/control.js";
import { guardar, seGuarda } from "../dominio/medicion/escritas.js";
import { hojaDeTextos, idiomasDe, traerTextos } from "../dominio/medicion/idiomas.js";
import { clave, idDesde, limpio, numero } from "../dominio/util.js";
import { TIEMPOS, deSerie, leerFecha } from "../dominio/medicion/fechas.js";

const FORMA = { fila: "Fila", columnas: "Columnas", menu: "Menú", barra: "Barra", estrellas: "Estrellas" };
const NO_SABE = { sinDato: "Sin dato", respuesta: "Respuesta" };
const CLASE = { codigo: "Código", opciones: "Opciones", multiple: "Varias opciones", entero: "Número", fecha: "Fecha", tiempo: "Tiempo", calculada: "Calculada", conteo: "Conteo", total: "Total", media: "Promedio", resumen: "Resumen" }, SIGNO = { div: "÷", por: "×", mas: "+", menos: "−" };
const LUGAR = { cond: "Suma", base: "Límite de la base" }, RESUMEN = "Resumen", CONTEO = "Conteo", UNION = { todas: "Todas", alguna: "Alguna" }, AL_MENOS = /^al menos (\d+)$/, SENTIDO = { sube: "O más", baja: "O menos" };
const pide = (e, c) => (c.vals ? c.vals.map((x) => variableDe(e, c.v).opciones.find((o) => o.valor === x)?.rotulo ?? x).join(c.todas ? " + " : "; ") : `${c.op} ${c.n ?? ""}`);

/** Varias condiciones van en el mismo orden en las dos columnas, separadas por una barra. */
const segunDe = (e, x) => [saltosDe(x).map((c) => c.v).join(" | "), saltosDe(x).map((c) => pide(e, c)).join(" | ")];

export function hojasDeFicha(e) {
  return [
    { nombre: "estudio", anchos: [30, 70], filas: [["Campo", "Contenido"], ["Estudio", e.nombre], ["Registro, en singular", e.uno], ["Registro, en plural", e.varios], ["Usa pesos de muestreo", e.ponderar ? "Sí" : "No"], ["\"No sabe\" cuenta como", e.noSabe ? NO_SABE[e.noSabe] : ""]] },
    { nombre: "indicadores", anchos: [18, 54, 20, 16, 24, 24, 22, 10, 20, 60], filas: [["Columna", "Indicador", "Tipo", "Condiciones", "Variable", "Divisor", "Origen", "Meta", "Sentido de la meta", "Datos de la matriz"],
      ...e.indicadores.map((i) => [i.id, i.nombre, TIPOS.find((t) => t.id === tipoDe(i)).nombre, i.une === "minimo" ? `Al menos ${i.cuantas}` : UNION[i.une], i.num ?? "", i.den ?? "", i.origen, i.meta ?? "", SENTIDO[i.sentido ?? "sube"], i.definicion ?? ""])] },
    { nombre: "condiciones", anchos: [18, 22, 24, 50], filas: [["Columna", "Uso", "Variable", "Respuestas"], ...e.indicadores.flatMap((i) => ["cond", "base"].flatMap((k) => i[k].map((c) => [i.id, LUGAR[k], c.v, pide(e, c)]))), ...e.variables.filter(esConteo).flatMap((v) => v.cuentan.map((c) => [v.id, CONTEO, c.v, pide(e, c)])), ...e.variables.filter((v) => v.resume?.que === "cumplen").flatMap((v) => v.resume.si.map((c) => [v.id, RESUMEN, c.v, pide(interior(repeticionDe(e, v.resume.grupo)), c)]))] },
    { nombre: "variables", anchos: [22, 14, 10, 26, 50, 50, 10, 10, 14, 18, 10, 10, 24, 30, 36, 18, 12, 20, 20], filas: [["Variable", "Tipo", "Cruce", "Nombre", "Pregunta", "Ayuda", "Mínimo", "Máximo", "Unidad", "Tramos desde", "Prefijo", "Cifras", "Se pregunta según", "Con respuesta", "Cálculo", "Sección", "Decimales", "Código si no sabe", "Basta una condición", "Código si no responde", "Se conserva sin uso", "Obligatoria", "Presentación", "No posterior a hoy", "Máximo de respuestas", "Mensaje de error"],
      ...e.variables.map((v) => [v.id, esConteo(v) ? CONTEO : esTotal(v) ? (v.media ? CLASE.media : CLASE.total) : v.resume ? RESUMEN : esFecha(v) ? CLASE.fecha : esTiempo(v) ? CLASE.tiempo : CLASE[v.clase], v.cruce ? "Sí" : "", v.nombre ?? "", v.pregunta, v.ayuda, esFecha(v) ? deSerie(v.minimo) : v.minimo ?? "", esFecha(v) ? deSerie(v.maximo) : v.maximo ?? "", v.unidad ?? "", v.tramos?.join(", ") ?? "", v.prefijo ?? "", v.cifras ?? "", ...segunDe(e, v), esTotal(v) ? v.suman.map((x) => (pesoDe(v, x) === 1 ? x : `${pesoDe(v, x)} × ${x}`)).join(" + ") : esTiempo(v) ? `${TIEMPOS[v.op]} de ${v.a} a ${v.b}` : v.clase === "calculada" && !esConteo(v) ? `${v.a} ${SIGNO[v.op]} ${v.b}` : v.resume ? (v.resume.que === "suma" ? `Suma de ${v.resume.de ?? ""}` : `Cuántos de ${v.resume.grupo}`) : "", v.seccion ?? "", v.decimales ? "Sí" : "", v.noSabe ?? "", bastaUna(v) ? "Sí" : "", v.noResponde ?? "", v.conserva ? "Sí" : "", v.obligatoria ? "Sí" : "", FORMA[v.forma] ?? "", v.hastaHoy ? "Sí" : "", v.tope ?? "", v.mensaje ?? ""])] },
    { nombre: "opciones", anchos: [22, 34, 24, 22, 18, 20, 20, 24, 10], filas: [["Variable", "Opción", "Nombre en Kobo", "No se combina", "Pide especificar", "Según", "Aparece con", "Cuenta como sin dato", "Puntos"], ...[...e.variables, ...repeticionesDe(e).flatMap((r) => r.preguntas)].flatMap((v) => (v.opciones ?? []).map((o) => [v.id, o.rotulo, o.valor, o.sola ? "Sí" : "", o.especifica ? "Sí" : "", v.segun ?? "", o.de ?? "", o.sinDato ? "Sí" : "", o.puntos ?? ""]))] },
    { nombre: "secciones", anchos: [18, 44, 24, 30, 20, 20], filas: [["Sección", "Nombre", "Se pregunta según", "Con respuesta", "En una pantalla", "Basta una condición"], ...(e.secciones ?? []).map((s) => [s.id, s.nombre, ...segunDe(e, s), s.pantalla ? (s.tabla ? "Tabla" : "Sí") : "", bastaUna(s) ? "Sí" : ""])] },
    ...(repeticionesDe(e).length ? [{ nombre: "repetidas", anchos: [22, 18, 18, 24, 22, 14, 26, 50, 50, 10, 10, 14, 12, 20, 24, 30, 20, 30], filas: [["Grupo", "En singular", "En plural", "Se repite según", "Variable", "Tipo", "Nombre", "Pregunta", "Ayuda", "Mínimo", "Máximo", "Unidad", "Decimales", "Código si no sabe", "Se pregunta según", "Con respuesta", "Basta una condición", "Edad por fecha de nacimiento", "Código si no responde", "Se conserva sin uso"],
      ...repeticionesDe(e).flatMap((r) => r.preguntas.map((p) => [r.id, r.uno, r.varios, r.veces, p.id, CLASE[p.clase], p.nombre, p.pregunta, p.ayuda, p.minimo ?? "", p.maximo ?? "", p.unidad ?? "", p.decimales ? "Sí" : "", p.noSabe ?? "", ...segunDe(interior(r), p), bastaUna(p) ? "Sí" : "", p.nace ? `${TIEMPOS[p.nace.op]} hasta ${p.nace.hasta ?? ""}` : "", p.noResponde ?? "", p.conserva ? "Sí" : ""]))] }] : []),
    { nombre: "coherencia", anchos: [24, 20, 24, 24, 24, 60], filas: [["Variable", "Respuesta", "Debe ser", "Otra variable", "Otra respuesta", "Mensaje"], ...reglasDe(e).filter((r) => !faltaEnRegla(e, r)).map((r) => (r.tipo === "comparar" ? [r.a, "", COMPARA[r.op], r.b, "", r.mensaje] : [r.si.v, pide(e, r.si), "", r.debe.v, pide(e, r.debe), r.mensaje]))] },
    { nombre: "control", anchos: [20, 18, 24, 60, 50, 12, 24, 30, 20, 12], filas: [["Dato", "Tipo", "Lugar", "Pregunta", "Ayuda", "Obligatorio", "Se pregunta según", "Con respuesta", "Basta una condición", "Se guarda"], ...controlesDe(e).map((c) => [c.id, CONTROLES[c.clase].nombre, { final: "Final", antes: `Antes de ${c.de}`, tras: `Después de ${c.de}` }[c.al] ?? "Inicio", c.pregunta, c.ayuda, c.obligatorio ? "Sí" : "", ...segunDe(e, c), bastaUna(c) ? "Sí" : "", seGuarda(c) ? "Sí" : ""])] },
    ...(idiomasDe(e).length ? [hojaDeTextos(e)] : []),
  ];
}

const afirma = (t) => /^(si|x|1)$/.test(clave(t));
const buscar = (lista, texto) => Object.entries(lista).find(([, t]) => clave(t) === clave(texto))?.[0];
/** "0.4 × piso + techo": { suman, pesos }. El peso puede ir antes o después. */
function partesDelTotal(t, existe) {
  const l = t.split(/\s*\+\s*/).filter(Boolean).map((x) => { const [, w, a, b, z] = /^(?:(\d+(?:[.,]\d+)?)\s*[×*x]\s*(\S+)|(\S+)\s*[×*]\s*(\d+(?:[.,]\d+)?))$/.exec(x) ?? []; return [existe(a ?? b ?? x), Number((w ?? z ?? "1").replace(",", "."))]; }), pesos = l.filter(([, w]) => w !== 1);
  return { suman: l.map(([x]) => x), ...(pesos.length && { pesos: Object.fromEntries(pesos) }) };
}
export function fichaDesdeHojas(hojas) {
  const de = (n) => hojas.find((h) => clave(h.nombre) === n)?.filas, nombres = ["estudio", "indicadores", "condiciones", "variables", "opciones"], [est, ind, con, vars, ops] = nombres.map(de);
  if (!est || !ind || !con || !vars || !ops) throw new Error(`El archivo no sigue la plantilla: necesita las hojas ${nombres.map((n) => `"${n}"`).join(", ")}`);
  const campo = Object.fromEntries(est.map((f) => [clave(f[0]), limpio(f[1])]));
  const filas = (t) => { const c = (t[0] ?? []).map(clave); return t.slice(1).filter((f) => f.some((x) => limpio(x))).map((f) => Object.fromEntries(c.map((n, j) => [n, f[j] ?? ""]))); };
  const noSabe = Object.keys(NO_SABE).find((k) => clave(NO_SABE[k]) === clave(campo['"no sabe" cuenta como'] ?? ""));
  const opciones = {}, listas = {};
  for (const o of filas(ops)) {
    const l = (opciones[limpio(o.variable)] ??= []), rotulo = limpio(o.opcion);
    if (!rotulo) continue;
    const valor = limpio(o["nombre en kobo"]) || idDesde(rotulo, l.map((x) => x.valor));
    if (l.some((x) => x.valor === valor)) throw new Error(`La hoja "opciones" repite el nombre en Kobo "${valor}" en la variable "${limpio(o.variable)}". Cada opción necesita uno propio`);
    l.push({ valor, rotulo, ...(afirma(o["no se combina"]) && { sola: true }), ...(afirma(o["pide especificar"]) && !l.some((x) => x.especifica) && { especifica: true }), ...(afirma(o["cuenta como sin dato"]) ? { sinDato: true } : noSabe === "sinDato" && diceNoSabe(rotulo) && { sinDato: false }), ...(numero(o.puntos) !== null && { puntos: numero(o.puntos) }), ...(limpio(o["aparece con"]) && { de: limpio(o["aparece con"]) }) });
    if (limpio(o.segun)) listas[limpio(o.variable)] = limpio(o.segun);
  }
  const filasV = filas(vars), ids = new Set(filasV.map((f) => limpio(f.variable)));
  const existe = (id, donde) => { if (!ids.has(id)) throw new Error(`${donde} nombra la variable "${id}", que no está en la hoja "variables"`); return id; };
  const respuestas = (id, texto) => limpio(texto).split(/\s*;\s*|\s+\+\s+/).filter(Boolean).map((t) => { const o = (opciones[id] ?? []).find((x) => clave(x.rotulo) === clave(t) || clave(x.valor) === clave(t)); if (!o) throw new Error(`"${t}" no es una opción de la variable "${id}"`); return o.valor; });
  const edad = (t, p) => { if (!limpio(t)) return {}; const m = /^(\S+) hasta (\S+)$/.exec(limpio(t)), op = m && Object.keys(TIEMPOS).find((k) => clave(TIEMPOS[k]) === clave(m[1])); if (!op) throw new Error(`La edad de "${p}" no se entiende. Va como "años hasta" y el nombre de una fecha`); return { nace: { op, hasta: existe(m[2], 'La hoja "repetidas"') } }; };
  const hojaP = de("repetidas"), repeticiones = [];
  for (const f of hojaP ? filas(hojaP) : []) {
    const id = limpio(f.grupo), p = limpio(f.variable), clase = buscar(CLASE, f.tipo);
    if (!["entero", "opciones", "multiple"].includes(clase)) throw new Error(`En la hoja "repetidas", "${p}" debe ser de tipo ${CLASE.opciones}, ${CLASE.multiple} o ${CLASE.entero}`);
    if (ids.has(p) || repeticiones.some((r) => r.preguntas.some((x) => x.id === p))) throw new Error(`La hoja "repetidas" usa el nombre "${p}", que ya tiene otra variable`);
    let r = repeticiones.find((x) => x.id === id);
    if (!r) repeticiones.push(r = { id, uno: limpio(f["en singular"]), varios: limpio(f["en plural"]), veces: existe(limpio(f["se repite segun"]), 'La hoja "repetidas"'), preguntas: [] });
    const comun = { id: p, clase, nombre: limpio(f.nombre), pregunta: limpio(f.pregunta), ayuda: limpio(f.ayuda), ...(afirma(f["se conserva sin uso"]) && { conserva: true }) };
    r.preguntas.push(clase !== "entero" ? { ...comun, opciones: opciones[p] ?? [] } : { ...comun, minimo: numero(f.minimo) ?? 0, maximo: numero(f.maximo), unidad: limpio(f.unidad), ...edad(f["edad por fecha de nacimiento"], p), ...(afirma(f.decimales) && { decimales: true }), ...(numero(f["codigo si no sabe"]) !== null && { noSabe: numero(f["codigo si no sabe"]) }), ...(numero(f["codigo si no responde"]) !== null && { noResponde: numero(f["codigo si no responde"]) }) });
  }
  const claseDe = Object.fromEntries([...filasV.map((f) => [limpio(f.variable), buscar(CLASE, f.tipo)]), ...repeticiones.flatMap((r) => r.preguntas.map((p) => [p.id, p.clase]))]);
  const condicion = (v, texto) => {
    if (conOpciones({ clase: claseDe[v] })) { const vals = respuestas(v, texto); return { v, vals, ...(claseDe[v] === "multiple" && vals.length > 1 && /\s\+\s/.test(texto) && { todas: true }) }; }
    const m = /^(>=|<=|=|>|<)?\s*(\d+(?:[.,]\d+)?)$/.exec(limpio(texto));
    if (!m) throw new Error(`La condición sobre "${v}" necesita un signo y un número, como ">= 3"`);
    return { v, op: m[1] ?? "=", n: numero(m[2]) };
  };
  const basta = (f) => Boolean(afirma(f["basta una condicion"]));
  const varias = (segun, texto, donde) => { const r = limpio(texto).split(/\s*\|\s*/); return segun.split(/\s*\|\s*/).filter(Boolean).map((v, k) => condicion(existe(v, donde), r[k] ?? "")); };
  for (const f of hojaP ? filas(hojaP) : []) { // su condición es sobre otra pregunta anterior del mismo grupo
    const segun = limpio(f["se pregunta segun"]); if (!segun) continue;
    const r = repeticiones.find((x) => x.id === limpio(f.grupo)), k = r.preguntas.findIndex((p) => p.id === limpio(f.variable)), l = segun.split(/\s*\|\s*/).filter(Boolean), t = limpio(f["con respuesta"]).split(/\s*\|\s*/);
    for (const v of l) if (!r.preguntas.slice(0, k).some((p) => p.id === v)) throw new Error(`En la hoja "repetidas", "${r.preguntas[k].id}" depende de "${v}", que no está antes en su grupo`);
    r.preguntas[k] = conSaltos(r.preguntas[k], l.map((v, j) => condicion(v, t[j] ?? "")), basta(f));
  }
  const hojaS = de("secciones"), secciones = (hojaS ? filas(hojaS) : []).map((s) => { const id = limpio(s.seccion), segun = limpio(s["se pregunta segun"]); return conSaltos({ id, nombre: limpio(s.nombre), ...((afirma(s["en una pantalla"]) || clave(s["en una pantalla"]) === "tabla") && { pantalla: true }), ...(clave(s["en una pantalla"]) === "tabla" && { tabla: true }) }, varias(segun, s["con respuesta"], `La condición de la sección "${id}"`), basta(s)); });
  const enSeccion = (s, id) => { if (!secciones.some((x) => x.id === s)) throw new Error(`La variable "${id}" nombra la sección "${s}", que no está en la hoja "secciones"`); return s; };
  const variables = filasV.map((f) => {
    const id = limpio(f.variable), clase = buscar(CLASE, f.tipo), segun = limpio(f["se pregunta segun"]);
    if (!clase) throw new Error(`La variable "${id}" tiene un tipo que no se reconoce. Puede ser ${Object.values(CLASE).join(", ")}`);
    const comun = { id, ...(clase === "codigo" && { uso: "identificacion" }), clase, nombre: limpio(f.nombre), pregunta: limpio(f.pregunta), ayuda: limpio(f.ayuda), ...(afirma(f.cruce) && { cruce: true }), ...(afirma(f["se conserva sin uso"]) && { conserva: true }), ...(afirma(f.obligatoria) && { obligatoria: true }), ...(limpio(f["mensaje de error"]) && { mensaje: limpio(f["mensaje de error"]) }), ...(numero(f["maximo de respuestas"]) && { tope: numero(f["maximo de respuestas"]) }), ...(buscar(FORMA, f.presentacion ?? "") && { forma: buscar(FORMA, f.presentacion) }), ...(segun && conSaltos({}, varias(segun, f["con respuesta"], `La condición de "${id}"`), basta(f))), ...(limpio(f.seccion) && { seccion: enSeccion(limpio(f.seccion), id) }) };
    if (clase === "codigo") return { ...comun, prefijo: limpio(f.prefijo).toUpperCase(), cifras: numero(f.cifras) ?? 0 };
    if (conOpciones({ clase })) return { ...comun, ...(listas[id] && { segun: existe(listas[id], 'La hoja "opciones"') }), opciones: opciones[id] ?? [] };
    const res = clase === "resumen" && /^(suma|cuantos) de (\S+)$/.exec(clave(f.calculo)), grupo = res && repeticiones.find((r) => (res[1] === "suma" ? r.preguntas.some((p) => p.id === res[2]) : r.id === res[2]));
    if (clase === "resumen" && !grupo) throw new Error(`El cálculo de "${id}" no se entiende. Va "Suma de" y una pregunta de la hoja "repetidas", o "Cuántos de" y un grupo`);
    if (clase === "resumen") return { ...comun, clase: "entero", minimo: numero(f.minimo) ?? 0, maximo: numero(f.maximo), unidad: limpio(f.unidad), tramos: limpio(f["tramos desde"]) ? limpio(f["tramos desde"]).split(/[,;]\s*/).map((x) => numero(x)) : [numero(f.minimo) ?? 0], ...(afirma(f.decimales) && { decimales: true }), resume: { grupo: grupo.id, ...(res[1] === "suma" ? { que: "suma", de: res[2] } : { que: "cumplen", si: [] }) } };
    if (clase === "fecha") { const [minimo, maximo] = [f.minimo, f.maximo].map((x) => leerFecha(x)?.n ?? null); return { ...comun, clase: "entero", fecha: true, minimo, maximo, ...(afirma(f["no posterior a hoy"]) && { hastaHoy: true }) }; }
    if (clase === "tiempo") { const m = /^(dias|semanas|meses|anos) de (\S+) a (\S+)$/.exec(clave(f.calculo)); if (!m) throw new Error(`El cálculo de "${id}" no se entiende. Va "días", "semanas", "meses" o "años", y de qué fecha a qué fecha: "años de nacimiento a visita"`); return { ...comun, clase: "calculada", op: m[1], a: existe(m[2], `El cálculo de "${id}"`), b: existe(m[3], `El cálculo de "${id}"`), unidad: limpio(f.unidad) || TIEMPOS[m[1]] }; }
    if (clase === "entero") { const minimo = numero(f.minimo) ?? 0, t = limpio(f["tramos desde"]); return { ...comun, ...(afirma(f.decimales) && { decimales: true }), ...(numero(f["codigo si no sabe"]) !== null && { noSabe: numero(f["codigo si no sabe"]) }), ...(numero(f["codigo si no responde"]) !== null && { noResponde: numero(f["codigo si no responde"]) }), minimo, maximo: numero(f.maximo), unidad: limpio(f.unidad), tramos: t ? t.split(/[,;]\s*/).map((x) => numero(x)) : [minimo] }; }
    if (clase === "conteo") return { ...comun, clase: "calculada", op: "cuenta", cuentan: id, unidad: limpio(f.unidad) }; // sus condiciones van en la hoja "condiciones"
    if (clase === "total" || clase === "media") return { ...comun, clase: "calculada", op: "total", ...(clase === "media" && { media: true }), ...partesDelTotal(limpio(f.calculo), (x) => existe(x, `El cálculo de "${id}"`)), unidad: limpio(f.unidad) };
    const m = /^(\S+)\s*([÷×+−/*x-])\s*(\S+)$/.exec(limpio(f.calculo));
    if (!m) throw new Error(`El cálculo de "${id}" no se entiende. Va una variable, un signo (÷, ×, + o −) y otra variable o un número`);
    return { ...comun, a: existe(m[1], `El cálculo de "${id}"`), op: { "÷": "div", "/": "div", "×": "por", "*": "por", x: "por", "+": "mas", "−": "menos", "-": "menos" }[m[2]], b: /^\d+(?:[.,]\d+)?$/.test(m[3]) ? Number(m[3].replace(",", ".")) : existe(m[3], `El cálculo de "${id}"`), unidad: limpio(f.unidad) };
  });
  if (variables.filter((v) => v.clase === "codigo").length !== 1) throw new Error("La ficha necesita una variable de tipo Código, y solo una");
  const condiciones = filas(con);
  let n = 0;
  const deHoja = (id, sirve, r) => condiciones.filter((c) => limpio(c.columna) === id && sirve(c.uso)).map((c) => { const v = limpio(c.variable); if (r && !r.preguntas.some((p) => p.id === v)) throw new Error(`"${id}" resume "${v}", que no está en su grupo de la hoja "repetidas"`); return { id: `c${++n}`, ...condicion(r ? v : existe(v, "La hoja \"condiciones\""), c.respuestas) }; });
  for (const v of variables) if (v.resume?.que === "cumplen") v.resume.si = deHoja(v.id, () => true, repeticiones.find((r) => r.id === v.resume.grupo));
  for (const v of variables) if (esConteo(v)) v.cuentan = deHoja(v.id, () => true);
  const vuelta = circular({ variables, secciones, repeticiones }); if (vuelta) throw new Error(`"${vuelta.id}" se calcula a partir de sí misma`);
  const indicadores = filas(ind).map((f, k) => {
    const id = limpio(f.columna) || `i_${k + 1}`, num = limpio(f.variable), den = limpio(f.divisor);
    const tipo = TIPOS.find((t) => clave(t.nombre) === clave(f.tipo || "Porcentaje"))?.id;
    if (!tipo) throw new Error(`El indicador "${limpio(f.indicador) || id}" tiene un tipo que no se reconoce. Puede ser ${TIPOS.map((t) => t.nombre).join(", ")}`);
    const de2 = (k2) => deHoja(id, (uso) => (buscar(LUGAR, uso) ?? "cond") === k2);
    const alMenos = AL_MENOS.exec(clave(f.condiciones)), cond = de2("cond"), base = de2("base");
    return { id, nombre: limpio(f.indicador), origen: ORIGENES.find((o) => clave(o) === clave(f.origen)) ?? ORIGENES[1], meta: numero(f.meta), ...(clave(f["sentido de la meta"]) === "o menos" && { sentido: "baja" }), ...(limpio(f["datos de la matriz"]) && { definicion: limpio(f["datos de la matriz"]) }), ...conTipo({}, tipo), ...(alMenos ? { une: "minimo", cuantas: Number(alMenos[1]) } : { une: buscar(UNION, f.condiciones) ?? "todas" }), cond, base, num: num ? existe(num, `El indicador "${id}"`) : null, den: den ? existe(den, `El indicador "${id}"`) : null };
  });
  if (!indicadores.length) throw new Error('La hoja "indicadores" está vacía');
  const hojaR = de("coherencia"), D = 'La hoja "coherencia"', reglas = (hojaR ? filas(hojaR) : []).map((f, k) => {
    const a = existe(limpio(f.variable), D), b = existe(limpio(f["otra variable"]), D), op = buscar(COMPARA, f["debe ser"]), comun = { id: `regla_${k + 1}`, mensaje: limpio(f.mensaje) };
    if (!op && !limpio(f.respuesta)) throw new Error(`${D} necesita una comparación (${Object.values(COMPARA).join(", ")}) o una respuesta en la fila de "${a}"`);
    return op ? { ...comun, tipo: "comparar", a, op, b } : { ...comun, tipo: "implica", si: condicion(a, f.respuesta), debe: condicion(b, f["otra respuesta"]) };
  });
  const lugarEn = (t) => { const m = /^(antes|despues) de (\S+)$/.exec(clave(t)); return m ? { al: m[1] === "antes" ? "antes" : "tras", de: existe(m[2], 'La hoja "control"') } : { al: clave(t) === "final" ? "final" : "inicio" }; };
  const hojaC = de("control"), control = (hojaC ? filas(hojaC) : []).reduce((l, f) => {
    const clase = Object.keys(CONTROLES).find((k) => clave(CONTROLES[k].nombre) === clave(f.tipo));
    if (!clase) throw new Error(`La hoja "control" tiene un tipo que no se reconoce, "${limpio(f.tipo)}". Puede ser ${Object.values(CONTROLES).map((c) => c.nombre).join(", ")}`);
    const c = controlNuevo({ control: l, variables, indicadores }, clase);
    return [...l, { ...c, id: limpio(f.dato) || c.id, pregunta: limpio(f.pregunta), ayuda: limpio(f.ayuda), ...lugarEn(f.lugar), obligatorio: afirma(f.obligatorio), ...(clase === "texto" && afirma(f["se guarda"]) && guardar({ pregunta: limpio(f.pregunta) }, true)), ...(limpio(f["se pregunta segun"]) && conSaltos({}, varias(limpio(f["se pregunta segun"]), f["con respuesta"], `La condición de "${limpio(f.pregunta)}"`), basta(f))) }];
  }, []);
  const hojaT = de("traducciones"), estudio = { nombre: campo.estudio ?? "", uno: campo["registro, en singular"] ?? "", varios: campo["registro, en plural"] ?? "", secciones, variables, indicadores, reglas, ...(afirma(campo["usa pesos de muestreo"]) && { ponderar: true }), ...(noSabe && { noSabe }), ...(control.length && { control }), ...(repeticiones.length && { repeticiones }) };
  return hojaT ? traerTextos(estudio, hojaT).estudio : estudio;
}
