// El estándar como libro de Excel: indicadores, condiciones, variables y opciones. Se descarga, se llena con lo que fijó el financiador y se vuelve a cargar.
import { ORIGENES, TIPOS, variableDe } from "../dominio/medicion/estandar.js";
import { clave, idDesde, limpio, numero } from "../dominio/util.js";

const CLASE = { codigo: "Código", opciones: "Opciones", entero: "Número", calculada: "Calculada" }, SIGNO = { div: "÷", por: "×", mas: "+", menos: "−" };
const LUGAR = { cond: "Suma", base: "Límite de la base" }, UNION = { todas: "Todas", alguna: "Alguna" };
const pide = (e, c) => (c.vals ? c.vals.map((x) => variableDe(e, c.v).opciones.find((o) => o.valor === x)?.rotulo ?? x).join("; ") : `${c.op} ${c.n ?? ""}`);

export function hojasDeFicha(e) {
  return [
    { nombre: "estudio", anchos: [30, 70], filas: [["Campo", "Contenido"], ["Estudio", e.nombre], ["Registro, en singular", e.uno], ["Registro, en plural", e.varios]] },
    { nombre: "indicadores", anchos: [18, 54, 20, 16, 24, 24, 22, 10], filas: [["Columna", "Indicador", "Tipo", "Condiciones", "Variable", "Divisor", "Origen", "Meta"],
      ...e.indicadores.map((i) => [i.id, i.nombre, TIPOS.find((t) => t.id === i.tipo).nombre, UNION[i.une], i.num ?? "", i.den ?? "", i.origen, i.meta ?? ""])] },
    { nombre: "condiciones", anchos: [18, 22, 24, 50], filas: [["Columna", "Uso", "Variable", "Respuestas"], ...e.indicadores.flatMap((i) => ["cond", "base"].flatMap((k) => i[k].map((c) => [i.id, LUGAR[k], c.v, pide(e, c)])))] },
    { nombre: "variables", anchos: [22, 14, 10, 26, 50, 50, 10, 10, 14, 18, 10, 10, 24, 30, 36], filas: [["Variable", "Tipo", "Cruce", "Nombre", "Pregunta", "Ayuda", "Mínimo", "Máximo", "Unidad", "Tramos desde", "Prefijo", "Cifras", "Se pregunta según", "Con respuesta", "Cálculo"],
      ...e.variables.map((v) => [v.id, CLASE[v.clase], v.cruce ? "Sí" : "", v.nombre ?? "", v.pregunta, v.ayuda, v.minimo ?? "", v.maximo ?? "", v.unidad ?? "", v.tramos?.join(", ") ?? "", v.prefijo ?? "", v.cifras ?? "", v.si?.v ?? "", v.si ? pide(e, v.si) : "", v.clase === "calculada" ? `${v.a} ${SIGNO[v.op]} ${v.b}` : ""])] },
    { nombre: "opciones", anchos: [22, 34, 24], filas: [["Variable", "Opción", "Nombre en Kobo"], ...e.variables.flatMap((v) => (v.opciones ?? []).map((o) => [v.id, o.rotulo, o.valor]))] },
  ];
}

const buscar = (lista, texto) => Object.entries(lista).find(([, t]) => clave(t) === clave(texto))?.[0];
export function fichaDesdeHojas(hojas) {
  const de = (n) => hojas.find((h) => clave(h.nombre) === n)?.filas, nombres = ["estudio", "indicadores", "condiciones", "variables", "opciones"], [est, ind, con, vars, ops] = nombres.map(de);
  if (!est || !ind || !con || !vars || !ops) throw new Error(`El archivo no sigue la plantilla: necesita las hojas ${nombres.map((n) => `"${n}"`).join(", ")}`);
  const campo = Object.fromEntries(est.map((f) => [clave(f[0]), limpio(f[1])]));
  const filas = (t) => { const c = (t[0] ?? []).map(clave); return t.slice(1).filter((f) => f.some((x) => limpio(x))).map((f) => Object.fromEntries(c.map((n, j) => [n, f[j] ?? ""]))); };
  const opciones = {};
  for (const o of filas(ops)) {
    const l = (opciones[limpio(o.variable)] ??= []), rotulo = limpio(o.opcion);
    if (!rotulo) continue;
    const valor = limpio(o["nombre en kobo"]) || idDesde(rotulo, l.map((x) => x.valor));
    if (l.some((x) => x.valor === valor)) throw new Error(`La hoja "opciones" repite el nombre en Kobo "${valor}" en la variable "${limpio(o.variable)}". Cada opción necesita uno propio`);
    l.push({ valor, rotulo });
  }
  const filasV = filas(vars), ids = new Set(filasV.map((f) => limpio(f.variable)));
  const existe = (id, donde) => { if (!ids.has(id)) throw new Error(`${donde} nombra la variable "${id}", que no está en la hoja "variables"`); return id; };
  const respuestas = (id, texto) => limpio(texto).split(/\s*;\s*/).filter(Boolean).map((t) => { const o = (opciones[id] ?? []).find((x) => clave(x.rotulo) === clave(t) || clave(x.valor) === clave(t)); if (!o) throw new Error(`"${t}" no es una opción de la variable "${id}"`); return o.valor; });
  const variables = filasV.map((f) => {
    const id = limpio(f.variable), clase = buscar(CLASE, f.tipo), segun = limpio(f["se pregunta segun"]);
    if (!clase) throw new Error(`La variable "${id}" tiene un tipo que no se reconoce. Puede ser ${Object.values(CLASE).join(", ")}`);
    const comun = { id, ...(clase === "codigo" && { uso: "identificacion" }), clase, nombre: limpio(f.nombre), pregunta: limpio(f.pregunta), ayuda: limpio(f.ayuda), ...(/^(si|x|1)$/.test(clave(f.cruce)) && { cruce: true }), ...(segun && { si: { v: existe(segun, `La condición de "${id}"`), vals: respuestas(segun, f["con respuesta"]) } }) };
    if (clase === "codigo") return { ...comun, prefijo: limpio(f.prefijo).toUpperCase(), cifras: numero(f.cifras) ?? 0 };
    if (clase === "opciones") return { ...comun, opciones: opciones[id] ?? [] };
    if (clase === "entero") { const minimo = numero(f.minimo) ?? 0, t = limpio(f["tramos desde"]); return { ...comun, minimo, maximo: numero(f.maximo), unidad: limpio(f.unidad), tramos: t ? t.split(/[,;]\s*/).map((x) => numero(x)) : [minimo] }; }
    const m = /^(\S+)\s*([÷×+−/*x-])\s*(\S+)$/.exec(limpio(f.calculo));
    if (!m) throw new Error(`El cálculo de "${id}" no se entiende. Va una variable, un signo (÷, ×, + o −) y otra variable`);
    return { ...comun, a: existe(m[1], `El cálculo de "${id}"`), op: { "÷": "div", "/": "div", "×": "por", "*": "por", x: "por", "+": "mas", "−": "menos", "-": "menos" }[m[2]], b: existe(m[3], `El cálculo de "${id}"`), unidad: limpio(f.unidad) };
  });
  if (variables.filter((v) => v.clase === "codigo").length !== 1) throw new Error("La ficha necesita una variable de tipo Código, y solo una");
  const condiciones = filas(con);
  let n = 0;
  const indicadores = filas(ind).map((f, k) => {
    const id = limpio(f.columna) || `i_${k + 1}`, num = limpio(f.variable), den = limpio(f.divisor);
    const tipo = TIPOS.find((t) => clave(t.nombre) === clave(f.tipo || "Porcentaje"))?.id;
    if (!tipo) throw new Error(`El indicador "${limpio(f.indicador) || id}" tiene un tipo que no se reconoce. Puede ser ${TIPOS.map((t) => t.nombre).join(", ")}`);
    const de2 = (k2) => condiciones.filter((c) => limpio(c.columna) === id && (buscar(LUGAR, c.uso) ?? "cond") === k2).map((c) => {
      const v = existe(limpio(c.variable), "La hoja \"condiciones\""), clase = variables.find((x) => x.id === v).clase, m = /^(>=|<=|=)?\s*(\d+)$/.exec(limpio(c.respuestas));
      if (clase === "opciones") return { id: `c${++n}`, v, vals: respuestas(v, c.respuestas) };
      if (!m) throw new Error(`La condición sobre "${v}" necesita un signo y un número, como ">= 3"`);
      return { id: `c${++n}`, v, op: m[1] ?? "=", n: Number(m[2]) };
    });
    const cond = de2("cond"), base = de2("base");
    return { id, nombre: limpio(f.indicador), origen: ORIGENES.find((o) => clave(o) === clave(f.origen)) ?? ORIGENES[1], meta: numero(f.meta), tipo, une: buscar(UNION, f.condiciones) ?? "todas", cond, base, num: num ? existe(num, `El indicador "${id}"`) : null, den: den ? existe(den, `El indicador "${id}"`) : null };
  });
  if (!indicadores.length) throw new Error('La hoja "indicadores" está vacía');
  return { nombre: campo.estudio ?? "", uno: campo["registro, en singular"] ?? "", varios: campo["registro, en plural"] ?? "", variables, indicadores };
}
