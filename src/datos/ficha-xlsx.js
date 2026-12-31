// La ficha del indicador como libro de Excel. Se descarga, se llena con lo que fijó el financiador y se vuelve a cargar.
import { ORIGENES, principal } from "../dominio/medicion/estandar.js";
import { clave, idDesde, limpio, numero } from "../dominio/util.js";

export function hojasDeFicha(e) {
  const i = e.indicador, p = principal(e);
  return [
    { nombre: "indicador", anchos: [30, 70], filas: [["Campo", "Contenido"], ["Estudio", e.nombre], ["Indicador", i.nombre], ["Origen de la definición", i.origen], ["Registro, en singular", i.uno], ["Registro, en plural", i.varios], ["Meta, en porcentaje", i.meta ?? ""]] },
    { nombre: "variables", anchos: [22, 18, 14, 26, 50, 50, 10, 10, 18, 10, 10], filas: [["Variable", "Uso", "Tipo", "Nombre", "Pregunta", "Ayuda", "Mínimo", "Máximo", "Tramos desde", "Prefijo", "Cifras"],
      ...e.variables.map((v) => [v.id, { identificacion: "Identificación", indicador: "Indicador", cruce: "Cruce" }[v.uso], { codigo: "Código", opciones: "Opciones", entero: "Número" }[v.clase], v.nombre ?? "", v.pregunta, v.ayuda, v.minimo ?? "", v.maximo ?? "", v.tramos?.join(", ") ?? "", v.prefijo ?? "", v.cifras ?? ""])] },
    { nombre: "opciones", anchos: [22, 34, 20, 24], filas: [["Variable", "Opción", "Suma al indicador", "Nombre en Kobo"], ...e.variables.flatMap((v) => (v.opciones ?? []).map((o) => [v.id, o.rotulo, v === p ? (i.cuentan.includes(o.valor) ? "Sí" : "No") : "", o.valor]))] },
  ];
}

export function fichaDesdeHojas(hojas) {
  const de = (n) => hojas.find((h) => clave(h.nombre) === n)?.filas;
  const [ind, vars, ops] = ["indicador", "variables", "opciones"].map(de);
  if (!ind || !vars || !ops) throw new Error('El archivo no sigue la plantilla: necesita las hojas "indicador", "variables" y "opciones"');
  const campo = Object.fromEntries(ind.map((f) => [clave(f[0]), limpio(f[1])]));
  const filas = (t) => { const c = t[0].map(clave); return t.slice(1).filter((f) => f.some((x) => limpio(x))).map((f) => Object.fromEntries(c.map((n, j) => [n, f[j] ?? ""]))); };
  const opciones = {}, cuentan = [];
  for (const o of filas(ops)) {
    const l = (opciones[limpio(o.variable)] ??= []), rotulo = limpio(o.opcion);
    if (!rotulo) continue;
    const valor = limpio(o["nombre en kobo"]) || idDesde(rotulo, l.map((x) => x.valor));
    if (l.some((x) => x.valor === valor)) throw new Error(`La hoja "opciones" repite el nombre en Kobo "${valor}" en la variable "${limpio(o.variable)}". Cada opción necesita uno propio`);
    l.push({ valor, rotulo });
    if (/^(si|x|1)$/.test(clave(o["suma al indicador"]))) cuentan.push([limpio(o.variable), valor]);
  }
  const variables = filas(vars).map((f) => {
    const id = limpio(f.variable), uso = { identificacion: "identificacion", indicador: "indicador", cruce: "cruce" }[clave(f.uso)], tipo = clave(f.tipo);
    if (!uso) throw new Error(`La variable "${id}" tiene un uso que no se reconoce. Puede ser Identificación, Indicador o Cruce`);
    const comun = { id, uso, pregunta: limpio(f.pregunta), ayuda: limpio(f.ayuda), nombre: limpio(f.nombre) };
    if (uso === "identificacion") return { ...comun, clase: "codigo", prefijo: limpio(f.prefijo).toUpperCase(), cifras: numero(f.cifras) ?? 0 };
    if (tipo === "opciones") return { ...comun, clase: "opciones", opciones: opciones[id] ?? [] };
    if (tipo === "numero" && uso === "cruce") { const minimo = numero(f.minimo) ?? 0; return { ...comun, clase: "entero", minimo, maximo: numero(f.maximo), tramos: limpio(f["tramos desde"]) ? limpio(f["tramos desde"]).split(/[,;]\s*/).map((x) => numero(x)) : [minimo] }; }
    throw new Error(`La variable "${id}" tiene un tipo que no se puede usar. El indicador lleva Opciones, y un cruce, Opciones o Número`);
  });
  const uno = (u) => variables.filter((v) => v.uso === u);
  if (uno("identificacion").length !== 1 || uno("indicador").length !== 1) throw new Error("La ficha necesita una variable de Identificación y una de Indicador");
  const p = uno("indicador")[0];
  return { nombre: campo.estudio ?? "", variables, indicador: { nombre: campo.indicador ?? "", origen: ORIGENES.find((o) => clave(o) === clave(campo["origen de la definicion"] ?? campo["definicion fijada por"])) ?? ORIGENES[1], uno: campo["registro, en singular"] ?? "", varios: campo["registro, en plural"] ?? "", variable: p.id, cuentan: cuentan.filter(([v]) => v === p.id).map(([, v]) => v), meta: numero(campo["meta, en porcentaje"]) } };
}
