// Lo que se puede hacer con el estándar desde el mapa, la frase y el formulario. Todo cambio se puede deshacer.
import { ordenar as ordenarRegistrosDe } from "../../../dominio/medicion/ordenar.js";
import { proponerPuntos } from "../../../dominio/medicion/puntos.js";
import { conLista, proponerLugares } from "../../../dominio/medicion/listas.js";
import { clave } from "../../../dominio/util.js";
import { useCallback, useState } from "react";
import { colocar, colocarSeccion, columnaPara, condicionNueva, conectar, duplicarIndicador, duplicarVariable, indicadorNuevo, sinContenido, llevar, mover, moverSeccion, normalizarClase, opcionesDesdeLista, posiblesSaltos, renombrar, renombrarOpcion, retirarSeccion, retirarVariable, saltoNuevo, variableNueva } from "../../../dominio/medicion/editar.js";
import { cambiarInterior, nombrarPregunta, nombreRepeticion, preguntaNueva, repeticionDe, repeticionNueva, repeticionesDe, resumenesDe } from "../../../dominio/medicion/repeticiones.js";
import { esFecha, esTiempo, bloqueada, cambiarOpcion, conOpciones, conSaltos, conTipo, esConteo, nombreIndicador, nombreSeccion, nombreVariable, soloPesos, sumables, saltosDe, variableDe } from "../../../dominio/medicion/estandar.js";
import { cambiarPregunta } from "../../../dominio/medicion/propuestas.js";
import { reglaNueva, reglasDe } from "../../../dominio/medicion/reglas.js";
import { anadirOpciones, cambiarTipo, conColumnas, conEscala, cuadroNuevo, enFilas, filasDe, filasNuevas, insertar, moverOpcion, obligatorias, opcionEspecial, preguntaDeTipo, preguntaSegun, quitarOpcion, seccionEn, sinBlancos } from "../../../dominio/medicion/armar.js";
import { conModelo } from "../../../dominio/medicion/modelos.js";
import { idDesde } from "../../../dominio/util.js";
import { TIEMPOS, TIEMPO_EN_TEXTO } from "../../../dominio/medicion/fechas.js";
import { avisar, cambiarEstudio } from "../../../estado/tienda.js";

const enIndicador = (id, f, texto, junto) => cambiarEstudio((x) => ({ indicadores: x.indicadores.map((i) => (i.id === id ? f(i) : i)) }), texto, junto);
const enVariable = (id, f, texto, junto) => cambiarEstudio((x) => ({ variables: x.variables.map((v) => (v.id === id ? f(v) : v)) }), texto, junto);

/** Guarda un orden nuevo, o dice por qué no se puede. */
const ordenar = (r, junto) => (r.motivo ? avisar(`${r.motivo}.`) : cambiarEstudio({ variables: r.variables }, "", junto));

/** La fecha del registro hasta la que se cuenta una edad: la de la entrevista si hay, u otra que se pregunte antes del grupo. Si no hay, se añade una. */
function fechaFinal(e, id, p) {
  const k = e.variables.findIndex((v) => v.id === repeticionDe(e, id).veces), f = e.variables.slice(0, k).filter(esFecha), ya = f.find((v) => /entrevista|encuesta|visita/.test(clave(`${v.id} ${v.nombre} ${v.pregunta}`))) ?? f[0];
  if (ya) return { hasta: ya.id, conFecha: (x) => x.variables };
  const antes = { ...variableNueva(e, "fecha"), id: idDesde("fecha entrevista", [...e.variables, ...e.indicadores, ...(e.control ?? []), ...e.repeticiones.flatMap((r) => [r, ...r.preguntas]), p].map((x) => x.id)), pregunta: "Fecha de la entrevista", nombre: "Fecha de la entrevista", seccion: e.variables[k].seccion ?? null };
  return { hasta: antes.id, antes, conFecha: (x) => x.variables.toSpliced(k, 0, antes) };
}

export function useAcciones(e, elegir) {
  const [abrir, ponerAbrir] = useState(null), yaAbierta = useCallback(() => ponerAbrir(null), []);
  return {
    abrir, yaAbierta, elegir, cambiar: cambiarEstudio,
    indicador: (id, c, junto = `${Object.keys(c)[0]}:${id}`) => enIndicador(id, (i) => ({ ...i, ...c }), "", junto),
    tipoDeCuenta: (id, tipo) => enIndicador(id, (i) => conTipo(i, tipo), "", `tipo:${id}`),
    abrirEn: ponerAbrir,
    /** Preguntas por cada integrante, parcela o compra, según un número que ya se pregunta. */
    repetir: (veces) => { const r = repeticionNueva(e, veces); cambiarEstudio((x) => ({ repeticiones: [...repeticionesDe(x), r] }), "Grupo repetido añadido"); elegir(null); ponerAbrir(`repite:${r.id}`); if (location.hash !== "#estandar-formulario") location.hash = "#estandar-formulario"; },
    repeticion: (id, c, junto) => cambiarEstudio((x) => ({ repeticiones: x.repeticiones.map((r) => (r.id === id ? { ...r, ...c } : r)) }), "", junto),
    retirarRepeticion: (r) => { elegir(null); cambiarEstudio((x) => { const y = resumenesDe(x, r.id).reduce((z, v) => retirarVariable(z, v.id), x); return { ...y, repeticiones: y.repeticiones.filter((z) => z.id !== r.id) }; }, `Preguntas por cada ${nombreRepeticion(r)} retiradas`); },
    nuevaRepetida: (id, clase) => {
      const nueva = preguntaNueva(e, clase), { hasta, antes, conFecha } = clase === "edad" ? fechaFinal(e, id, nueva) : { conFecha: (x) => x.variables }, p = hasta ? { ...nueva, nace: { ...nueva.nace, hasta } } : nueva;
      cambiarEstudio((x) => ({ variables: conFecha(x), repeticiones: x.repeticiones.map((r) => (r.id === id ? { ...r, preguntas: [...r.preguntas, p] } : r)) }), antes ? `Pregunta añadida, con "${antes.pregunta}"` : "Pregunta añadida", undefined, true); ponerAbrir(`repetida:${p.id}`);
    },
    /** Una edad que se preguntaba pasa a contarse desde la fecha de nacimiento, o al revés. Las condiciones que la usan no cambian. */
    porNacimiento: (id, p, si) => {
      const { hasta, antes, conFecha } = si ? fechaFinal(e, id, p) : { conFecha: (x) => x.variables }, op = /mes/.test(clave(p.unidad)) ? "meses" : /semana/.test(clave(p.unidad)) ? "semanas" : /dia/.test(clave(p.unidad)) ? "dias" : "anos", { nace: _, noSabe, noResponde, decimales, ...y } = p;
      const nueva = si ? { ...y, pregunta: "¿Cuál es su fecha de nacimiento?", unidad: TIEMPOS[op], nace: { op, hasta } } : { ...y, pregunta: `¿Qué edad tiene, en ${TIEMPO_EN_TEXTO[p.nace.op]}?` };
      cambiarEstudio((x) => ({ variables: conFecha(x), repeticiones: x.repeticiones.map((r) => (r.id === id ? { ...r, preguntas: r.preguntas.map((z) => (z.id === p.id ? nueva : z)) } : r)) }), si ? `Se pregunta la fecha de nacimiento${antes ? ` y se añade "${antes.pregunta}"` : ""}` : "Se pregunta la edad");
    },
    repetida: (id, p, c) => cambiarEstudio((x) => ({ repeticiones: x.repeticiones.map((r) => (r.id === id ? { ...r, preguntas: r.preguntas.map((y) => (y.id === p ? { ...y, ...c } : y)) } : r)) }), "", `${Object.keys(c)[0]}:${id}:${p}`),
    nombrarRepetida: (r, p) => { if (/^dato(_\d+)?$/.test(p) && r.preguntas.find((y) => y.id === p)?.nombre.trim()) cambiarEstudio((x) => nombrarPregunta(x, repeticionDe(x, r.id), p), "", `nombre:${r.id}:${p}`); },
    retirarRepetida: (id, p) => cambiarEstudio((x) => cambiarInterior(x, id, (y) => retirarVariable(y, p.id)), `"${nombreVariable(p)}" retirada`),
    opcionesRepetidas: (id, p, textos) => cambiarEstudio((x) => cambiarInterior(x, id, (y) => opcionesDesdeLista(y, p, textos)), "Opciones cambiadas"),
    /** Una variable del registro que sale de lo repetido. Va después de la pregunta que dice cuántas veces, en su misma sección. */
    nuevoResumen: (id) => { const r = repeticionDe(e, id), v = { ...variableNueva({ ...e, repeticiones: [r] }, "resumen"), seccion: variableDe(e, r.veces).seccion ?? null }; cambiarEstudio((x) => { const k = x.variables.findLastIndex((y) => y.id === r.veces || y.resume?.grupo === id); return { variables: x.variables.toSpliced(k + 1, 0, v) }; }, "Resumen añadido"); elegir({ tipo: "v", id: v.id }); ponerAbrir(`variable:${v.id}`); },
    condicion: (id, en, c) => enIndicador(id, (i) => ({ ...i, [en]: i[en].map((x) => (x.id === c.id ? c : x)) }), "", `c:${c.id}`),
    quitar: (id, en, c) => enIndicador(id, (i) => { const x = i[en].filter((y) => y.id !== c); return { ...i, [en]: x, ...(en === "cond" && i.une === "minimo" && { cuantas: Math.max(1, Math.min(i.cuantas, x.length)) }) }; }, "Condición retirada"),
    variable: (id, c, junto) => cambiarEstudio((x) => cambiarPregunta(x, id, c), "", junto),
    /** Une una variable a un indicador y abre su respuesta, que es lo que falta decidir. */
    conectar: (v, id, lugar, donde) => {
      const i = e.indicadores.find((x) => x.id === id), r = conectar(e, i, v, lugar);
      if (r.motivo) return avisar(`${r.motivo}.`);
      if (r.indicador !== i) enIndicador(id, () => r.indicador, `"${nombreVariable(variableDe(e, v))}" unida a "${nombreIndicador(i)}"`);
      if (donde === "mapa") elegir(null);
      if (r.condicion) ponerAbrir(`${donde}:${r.condicion}`);
    },
    /** Crea una variable con su nombre y la une al indicador, sin salir de la frase. */
    crearYUnir: (clase, nombre, id, lugar, donde) => {
      const v = { ...variableNueva(e, clase), nombre, id: columnaPara(e, nombre) }, y = { ...e, variables: [...e.variables, v] }, r = conectar(y, e.indicadores.find((x) => x.id === id), v.id, lugar);
      cambiarEstudio((x) => ({ variables: [...x.variables, v], indicadores: x.indicadores.map((i) => (i.id === id ? r.indicador : i)) }), `"${nombre}" añadida. Falta su pregunta`);
      if (r.condicion) ponerAbrir(`${donde}:${r.condicion}`);
    },
    /** La columna toma el nombre de la variable la primera vez que se escribe. */
    nombrarColumna: (v) => { if (!v.nombre.trim() || !/^variable(_\d+)?$/.test(v.id) || bloqueada(e, v.id)) return; const id = columnaPara(e, v.nombre); cambiarEstudio((x) => renombrar(x, v.id, id), "", `nombre:${v.id}`); elegir({ tipo: "v", id }); },
    /** Añade a un conteo una condición sobre otra variable y abre su respuesta. */
    contar: (destino, origen) => {
      const o = variableDe(e, origen), c = condicionNueva(o), d = variableDe(e, destino), ya = d.cuentan.find((x) => x.v === origen);
      if (esConteo(o)) return avisar("Un conteo no puede contar otro conteo.");
      if (!posiblesSaltos(e, destino).includes(o)) return avisar(`"${nombreVariable(o)}" va después de "${nombreVariable(d)}" en el formulario.`);
      if (!ya) enVariable(destino, (v) => ({ ...v, cuentan: [...v.cuentan, c] }), `"${nombreVariable(o)}" añadida a "${nombreVariable(d)}"`);
      elegir({ tipo: "v", id: destino }); ponerAbrir(`conteo:${(ya ?? c).id}`);
    },
    /** El tiempo entre dos fechas, de la que va antes en el formulario a la que va después. */
    tiempoEntre: (una, otra) => {
      const [a, b] = e.variables.filter((x) => x.id === una || x.id === otra).map((x) => x.id), ya = e.variables.find((x) => esTiempo(x) && x.a === a && x.b === b); if (ya) return elegir({ tipo: "v", id: ya.id });
      const v = { ...variableNueva(e, "tiempo"), a, b }; cambiarEstudio((x) => ({ variables: [...x.variables, v] }), "Tiempo entre las dos fechas añadido"); elegir({ tipo: "v", id: v.id }); ponerAbrir(`variable:${v.id}`);
    },
    /** Añade un número a un total. */
    sumar: (destino, origen, enLugar) => {
      const o = variableDe(e, origen), d = variableDe(e, destino), comun = (l) => { const u = new Set(l.map((x) => variableDe(e, x).unidad ?? (conOpciones(variableDe(e, x)) ? "puntos" : ""))); return u.size === 1 ? [...u][0] : ""; }; // la unidad es la de los números, si todos tienen la misma
      if (!sumables(e, destino).includes(o)) return avisar(`"${nombreVariable(o)}" se calcula a partir de "${nombreVariable(d)}".`);
      const lista = (l) => (enLugar ? l.map((x) => (x === enLugar ? origen : x)) : [...l, origen]);
      if (!d.suman.includes(origen)) cambiarEstudio((x) => ({ variables: x.variables.map((v) => (v.id === origen ? proponerPuntos(v) : v.id !== destino ? v : { ...v, suman: lista(v.suman), pesos: soloPesos(v, lista(v.suman)), unidad: (v.unidad ?? "") === comun(v.suman) ? comun(lista(v.suman)) : v.unidad })) }), `"${nombreVariable(o)}" añadida a ${d.nombre ? `"${d.nombre}"` : d.media ? "el promedio" : "la suma"}`);
      elegir({ tipo: "v", id: destino });
    },
    /** Soltar una variable sobre otra: la segunda se pregunta según la primera. */
    saltar: (destino, origen) => {
      const o = variableDe(e, origen), d = variableDe(e, destino);
      if (!posiblesSaltos(e, destino).includes(o)) return avisar(esFecha(o) ? `"${nombreVariable(o)}" es una fecha. Se une a otra fecha para calcular el tiempo entre las dos.` : `"${nombreVariable(o)}" va después en el formulario y no puede abrir una pregunta anterior.`);
      enVariable(destino, (v) => (saltosDe(v).some((c) => c.v === origen) ? v : conSaltos(v, [...saltosDe(v), saltoNuevo(o)])), `"${nombreVariable(d)}" depende de "${nombreVariable(o)}". Falta elegir la respuesta`);
      elegir({ tipo: "v", id: destino });
    },
    /** Las condiciones de una pregunta, una sección o un dato de control. nodo: "v:edad", "s:datos" o "c:nota". */
    condiciones: (nodo, { si, ademas, abren }, texto = "", junto = `si:${nodo}`) => { const id = nodo.slice(2), en = { v: "variables", s: "secciones", c: "control" }[nodo[0]]; cambiarEstudio((x) => ({ [en]: x[en].map((y) => (y.id === id ? { ...y, si, ademas, abren } : y)) }), texto, junto); },
    nuevoIndicador: () => { const i = indicadorNuevo(e); cambiarEstudio((x) => ({ indicadores: [...x.indicadores, i] }), "Indicador añadido"); elegir({ tipo: "i", id: i.id }); },
    /** Añade un indicador modelo. Un indicador vacío, como el de un estudio nuevo, deja su lugar. */
    modelo: (id) => {
      const x = { ...e, indicadores: e.indicadores.filter((i) => !sinContenido(i)) }, r = conModelo(x, id);
      cambiarEstudio(r.cambio, `Indicador añadido${r.nuevas ? `, con ${r.nuevas === 1 ? "1 variable" : `${r.nuevas} variables`}` : ""}`); elegir({ tipo: "i", id: r.id });
    },
    retirarIndicador: (i) => { elegir(null); cambiarEstudio((x) => ({ indicadores: x.indicadores.filter((y) => y.id !== i.id) }), `"${nombreIndicador(i)}" retirado`); },
    renombrarIndicador: (antes, id) => { enIndicador(antes, (i) => ({ ...i, id })); elegir({ tipo: "i", id }); },
    nuevaVariable: (clase, seccion) => { const v = { ...variableNueva(e, clase), conserva: true }; // una pregunta vale por sí sola: el indicador puede venir después
      cambiarEstudio((x) => { const y = { ...x, variables: [...x.variables, v] }; return { variables: (seccion && llevar(y, v.id, seccion).variables) || y.variables }; }, "Variable añadida", undefined, true); elegir({ tipo: "v", id: v.id }); ponerAbrir(`variable:${v.id}`); },
    /** Una pregunta de un tipo, en su lugar, lista para escribirla. */
    nuevaPregunta: (tipo, lugar, { datos, respuestas } = {}) => {
      if (tipo === "cuadro") { const c = cuadroNuevo(e, lugar); cambiarEstudio(c.cambio, "Cuadro añadido", undefined, true); elegir({ tipo: "s", id: c.id }); ponerAbrir(`seccion:${c.id}`); return c; }
      const v = preguntaDeTipo(e, tipo, datos, respuestas); cambiarEstudio((x) => insertar(x, v, lugar), v.clase === "calculada" ? "Cálculo añadido" : "Pregunta añadida", undefined, true); elegir({ tipo: "v", id: v.id }); ponerAbrir(`${v.clase === "calculada" ? "variable" : "titulo"}:${v.id}`); return v;
    },
    /** Una pregunta que solo se hace con ciertas respuestas de otra, con su condición puesta. */
    preguntaSegun: (id, grupo, tipo) => { const r = preguntaSegun(e, id, grupo, tipo); cambiarEstudio(r.cambio, "Pregunta añadida, con su condición", undefined, true); elegir(r.lugar); ponerAbrir(`titulo:${r.lugar.id}`); },
    cambiarTipo: (id, tipo) => cambiarEstudio((x) => cambiarTipo(x, id, tipo), "Tipo de respuesta cambiado"),
    escala: (id, cual) => cambiarEstudio((x) => enFilas(x, id, (y, q) => conEscala(y, q, cual)), "Escala cambiada"),
    anadirOpciones: (id, textos, tras) => cambiarEstudio((x) => anadirOpciones(x, id, textos, tras), "", `opciones:${id}`),
    moverOpcion: (id, valor, destino, lado) => cambiarEstudio((x) => moverOpcion(x, id, valor, destino, lado), "", `orden:${id}:${valor}`),
    /** Pega varias opciones después de una, y ocupa las que estaban en blanco. */
    pegarOpciones: (id, textos, tras) => cambiarEstudio((x) => variableDe(x, id).opciones.filter((o) => !o.rotulo.trim()).reduce((y, o) => quitarOpcion(y, id, o.valor), anadirOpciones(x, id, textos, tras)), `${textos.length} opciones añadidas`),
    quitarOpcion: (id, valor, callado) => cambiarEstudio((x) => quitarOpcion(x, id, valor), callado ? "" : "Opción retirada", callado ? `opciones:${id}` : undefined),
    opcionEspecial: (id, cual) => cambiarEstudio((x) => opcionEspecial(x, id, cual), "", `opciones:${id}`),
    obligatorias: (si, seccion) => cambiarEstudio((x) => obligatorias(x, si, seccion), `${si ? "Todas las preguntas son obligatorias" : "Ninguna pregunta es obligatoria"}${seccion ? " en la sección" : ""}`),
    nuevaFila: (tras, textos = [""], suya) => { const r = filasNuevas(suya === undefined ? e : { ...e, variables: e.variables.map((v) => (v.id === tras ? { ...v, pregunta: suya } : v)) }, tras, textos); cambiarEstudio({ variables: r.variables }, "", `filas:${tras}`); elegir({ tipo: "v", id: r.ids.at(-1) }); ponerAbrir(`titulo:${r.ids.at(-1)}`); },
    /** Al dejar una pregunta, su columna toma el nombre de su texto y se retiran las opciones en blanco. Sin aviso: no cambia nada que la persona haya escrito. */
    alDejar: (menos) => cambiarEstudio((x) => { const solo = (id) => id !== menos, y = sinBlancos(x, solo), r = conColumnas(y, renombrar, solo); return r.cambios.size || y !== x ? r.e : {}; }),
    retirarVariable: (v) => { elegir(null); cambiarEstudio((x) => retirarVariable(x, v.id), `"${nombreVariable(v)}" retirada`); },
    renombrarVariable: (antes, id) => { cambiarEstudio((x) => renombrar(x, antes, id)); elegir({ tipo: "v", id }); },
    /** El nombre en Kobo sigue al texto mientras nada dependa de él. */
    opcion: (id, valor, rotulo) => cambiarEstudio((x) => filasDe(x, id).reduce((z, q) => { const r = cambiarOpcion(variableDe(z, q), valor, rotulo, !bloqueada(z, q)), y = { ...z, variables: z.variables.map((v) => (v.id === q ? r.variable : v)) }; return r.valor === valor ? y : renombrarOpcion(y, q, valor, r.valor); }, x), "", `opciones:${id}`),
    /** Una o varias opciones. Las condiciones que la usan siguen valiendo: bastaba una y sigue bastando. */
    clase: (id, clase) => cambiarEstudio((x) => normalizarClase(x, id, clase), "", `clase:${id}`),
    sola: (id, valor, sola) => enVariable(id, (v) => ({ ...v, opciones: v.opciones.map((o) => { if (o.valor !== valor) return o; const { sola: _, ...y } = o; return sola ? { ...y, sola } : y; }) }), "", `opciones:${id}`),
    puntos: (id, valor, n) => enVariable(id, (v) => ({ ...v, opciones: v.opciones.map((o) => { if (o.valor !== valor) return o; const { puntos: _, ...y } = o; return typeof n === "number" ? { ...y, puntos: n } : y; }) }), "", `puntos:${id}`),
    /** "No sabe": deja de ser una respuesta y pasa a ser un dato que falta. Con varias opciones, tampoco se combina. */
    sinDato: (id, valor, si) => enVariable(id, (v) => ({ ...v, opciones: v.opciones.map((o) => { if (o.valor !== valor) return o; const { sinDato: _, ...y } = o; return si ? { ...y, sinDato: true, ...(v.clase === "multiple" && { sola: true }) } : y; }) }), "", `opciones:${id}`),
    /** Una por pregunta: "Otro, ¿cuál?". */
    especifica: (id, valor) => enVariable(id, (v) => ({ ...v, opciones: v.opciones.map(({ especifica: _, campo: __, ...o }) => (o.valor === valor ? { ...o, especifica: true } : o)) }), "", `opciones:${id}`),
    nuevaOpcion: (id) => enVariable(id, (v) => ({ ...v, opciones: [...v.opciones, { valor: idDesde("opcion", v.opciones.map((o) => o.valor)), rotulo: "" }] }), "", `opciones:${id}`),
    listaDeOpciones: (id, lineas) => cambiarEstudio((x) => { const y = opcionesDesdeLista(x, id, lineas.map((l) => l.rotulo)); return !variableDe(y, id).segun ? y : { ...y, variables: y.variables.map((v) => (v.id !== id ? v : { ...v, opciones: v.opciones.map(({ de: _, ...o }) => { const l = lineas.find((z) => clave(z.rotulo) === clave(o.rotulo)); return l?.de ? { ...o, de: l.de } : o; }) })) }; }, "Opciones cambiadas"),
    /** La lista depende de otra respuesta, o de ninguna. */
    segun: (id, otra) => cambiarEstudio((x) => { const l = conLista(variableDe(x, id), otra), n = otra && x.fuentes.length ? proponerLugares(l, ordenarRegistrosDe(x).registros) : l; return { ...x, variables: x.variables.map((v) => (v.id === id ? n : v)) }; }, "", `segun:${id}`),
    aparece: (id, valor, de) => enVariable(id, (v) => ({ ...v, opciones: v.opciones.map((o) => { if (o.valor !== valor) return o; const { de: _, ...y } = o; return de ? { ...y, de } : y; }) }), "", `opciones:${id}`),
    duplicarVariable: (id) => { const r = duplicarVariable(e, id); cambiarEstudio({ variables: r.variables }, `"${r.copia.nombre}" añadida`); elegir({ tipo: "v", id: r.copia.id }); ponerAbrir(`${location.hash === "#estandar-formulario" ? "titulo" : "variable"}:${r.copia.id}`); },
    duplicarIndicador: (id) => { const r = duplicarIndicador(e, id); cambiarEstudio({ indicadores: r.indicadores }, `"${r.copia.nombre}" añadido`); elegir({ tipo: "i", id: r.copia.id }); },
    mover: (id, paso) => ordenar(mover(e, id, paso), `mover:${id}`),
    colocar: (id, destino, lado) => ordenar(id.startsWith("s:") ? colocarSeccion(e, id.slice(2), destino, lado) : colocar(e, id, destino, lado)),
    llevar: (id, seccion) => ordenar(llevar(e, id, seccion)),
    seccion: (id, c, junto = `${Object.keys(c)[0]}:${id}`) => cambiarEstudio((x) => ({ secciones: x.secciones.map((s) => (s.id === id ? { ...s, ...c } : s)) }), "", junto),
    nuevaSeccion: (tras) => { const r = seccionEn(e, tras); cambiarEstudio(r.cambio, r.n ? `Sección añadida, con ${r.n === 1 ? "la pregunta que seguía" : `las ${r.n} preguntas que seguían`}` : "Sección añadida", undefined, true); elegir({ tipo: "s", id: r.id }); ponerAbrir(`seccion:${r.id}`); },
    moverSeccion: (id, paso) => ordenar(moverSeccion(e, id, paso), `mover:${id}`),
    nuevaRegla: (tipo) => cambiarEstudio((x) => ({ reglas: [...reglasDe(x), reglaNueva(x, tipo)] }), "Regla añadida"),
    regla: (id, c) => cambiarEstudio((x) => ({ reglas: x.reglas.map((r) => (r.id === id ? { ...r, ...c } : r)) }), "", `${Object.keys(c)[0]}:${id}`),
    retirarRegla: (id) => cambiarEstudio((x) => ({ reglas: x.reglas.filter((r) => r.id !== id) }), "Regla retirada"),
    retirarSeccion: (s) => cambiarEstudio((x) => retirarSeccion(x, s.id), `"${nombreSeccion(s)}" retirada. Sus preguntas siguen en el formulario`),
  };
}
