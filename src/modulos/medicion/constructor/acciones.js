// Lo que se puede hacer con el estándar desde el mapa, la frase y el formulario. Todo cambio se puede deshacer.
import { useCallback, useState } from "react";
import { colocar, colocarSeccion, columnaPara, condicionNueva, conectar, duplicarIndicador, duplicarVariable, indicadorNuevo, llevar, mover, moverSeccion, normalizarClase, opcionesDesdeLista, posiblesSaltos, renombrar, renombrarOpcion, retirarSeccion, retirarVariable, saltoNuevo, seccionNueva, variableNueva } from "../../../dominio/medicion/editar.js";
import { bloqueada, cambiarOpcion, conSaltos, esConteo, nombreIndicador, nombreSeccion, nombreVariable, saltosDe, variableDe } from "../../../dominio/medicion/estandar.js";
import { reglaNueva, reglasDe } from "../../../dominio/medicion/reglas.js";
import { conModelo } from "../../../dominio/medicion/modelos.js";
import { idDesde } from "../../../dominio/util.js";
import { avisar, cambiarEstudio } from "../../../estado/tienda.js";

const enIndicador = (id, f, texto, junto) => cambiarEstudio((x) => ({ indicadores: x.indicadores.map((i) => (i.id === id ? f(i) : i)) }), texto, junto);
const enVariable = (id, f, texto, junto) => cambiarEstudio((x) => ({ variables: x.variables.map((v) => (v.id === id ? f(v) : v)) }), texto, junto);

/** Guarda un orden nuevo, o dice por qué no se puede. */
const ordenar = (r, junto) => (r.motivo ? avisar(`${r.motivo}.`) : cambiarEstudio({ variables: r.variables }, "", junto));

export function useAcciones(e, elegir) {
  const [abrir, ponerAbrir] = useState(null), yaAbierta = useCallback(() => ponerAbrir(null), []);
  return {
    abrir, yaAbierta, elegir, cambiar: cambiarEstudio,
    indicador: (id, c, junto = `${Object.keys(c)[0]}:${id}`) => enIndicador(id, (i) => ({ ...i, ...c }), "", junto),
    condicion: (id, en, c) => enIndicador(id, (i) => ({ ...i, [en]: i[en].map((x) => (x.id === c.id ? c : x)) }), "", `c:${c.id}`),
    quitar: (id, en, c) => enIndicador(id, (i) => { const x = i[en].filter((y) => y.id !== c); return { ...i, [en]: x, ...(en === "cond" && i.une === "minimo" && { cuantas: Math.max(1, Math.min(i.cuantas, x.length)) }) }; }, "Condición retirada"),
    variable: (id, c, junto) => enVariable(id, (v) => ({ ...v, ...c }), "", junto),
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
    /** Soltar una variable sobre otra: la segunda se pregunta según la primera. */
    saltar: (destino, origen) => {
      const o = variableDe(e, origen), d = variableDe(e, destino);
      if (!posiblesSaltos(e, destino).includes(o)) return avisar(`"${nombreVariable(o)}" va después en el formulario y no puede abrir una pregunta anterior.`);
      enVariable(destino, (v) => (saltosDe(v).some((c) => c.v === origen) ? v : conSaltos(v, [...saltosDe(v), saltoNuevo(o)])), `"${nombreVariable(d)}" depende de "${nombreVariable(o)}". Falta elegir la respuesta`);
      elegir({ tipo: "v", id: destino });
    },
    nuevoIndicador: () => { const i = indicadorNuevo(e); cambiarEstudio((x) => ({ indicadores: [...x.indicadores, i] }), "Indicador añadido"); elegir({ tipo: "i", id: i.id }); },
    /** Añade un indicador modelo. Un indicador vacío, como el de un estudio nuevo, deja su lugar. */
    modelo: (id) => {
      const vacio = (i) => !i.nombre.trim() && !i.cond.length && !i.base.length && !i.num && !i.den, x = { ...e, indicadores: e.indicadores.filter((i) => !vacio(i)) }, r = conModelo(x, id);
      cambiarEstudio(r.cambio, `Indicador añadido${r.nuevas ? `, con ${r.nuevas === 1 ? "1 variable" : `${r.nuevas} variables`}` : ""}`); elegir({ tipo: "i", id: r.id });
    },
    retirarIndicador: (i) => { elegir(null); cambiarEstudio((x) => ({ indicadores: x.indicadores.filter((y) => y.id !== i.id) }), `"${nombreIndicador(i)}" retirado`); },
    renombrarIndicador: (antes, id) => { enIndicador(antes, (i) => ({ ...i, id })); elegir({ tipo: "i", id }); },
    nuevaVariable: (clase, seccion) => { const v = variableNueva(e, clase); cambiarEstudio((x) => { const y = { ...x, variables: [...x.variables, v] }; return { variables: (seccion && llevar(y, v.id, seccion).variables) || y.variables }; }, "Variable añadida"); elegir({ tipo: "v", id: v.id }); ponerAbrir(`variable:${v.id}`); },
    retirarVariable: (v) => { elegir(null); cambiarEstudio((x) => retirarVariable(x, v.id), `"${nombreVariable(v)}" retirada`); },
    renombrarVariable: (antes, id) => { cambiarEstudio((x) => renombrar(x, antes, id)); elegir({ tipo: "v", id }); },
    /** El nombre en Kobo sigue al texto mientras nada dependa de él. */
    opcion: (id, valor, rotulo) => cambiarEstudio((x) => { const r = cambiarOpcion(variableDe(x, id), valor, rotulo, !bloqueada(x, id)), y = { ...x, variables: x.variables.map((v) => (v.id === id ? r.variable : v)) }; return r.valor === valor ? y : renombrarOpcion(y, id, valor, r.valor); }, "", `opciones:${id}`),
    /** Una o varias opciones. Las condiciones que la usan siguen valiendo: bastaba una y sigue bastando. */
    clase: (id, clase) => cambiarEstudio((x) => normalizarClase(x, id, clase), "", `clase:${id}`),
    sola: (id, valor, sola) => enVariable(id, (v) => ({ ...v, opciones: v.opciones.map((o) => { if (o.valor !== valor) return o; const { sola: _, ...y } = o; return sola ? { ...y, sola } : y; }) }), "", `opciones:${id}`),
    nuevaOpcion: (id) => enVariable(id, (v) => ({ ...v, opciones: [...v.opciones, { valor: idDesde("opcion", v.opciones.map((o) => o.valor)), rotulo: "" }] }), "", `opciones:${id}`),
    listaDeOpciones: (id, textos) => cambiarEstudio((x) => opcionesDesdeLista(x, id, textos), "Opciones cambiadas"),
    duplicarVariable: (id) => { const r = duplicarVariable(e, id); cambiarEstudio({ variables: r.variables }, `"${r.copia.nombre}" añadida`); elegir({ tipo: "v", id: r.copia.id }); ponerAbrir(`variable:${r.copia.id}`); },
    duplicarIndicador: (id) => { const r = duplicarIndicador(e, id); cambiarEstudio({ indicadores: r.indicadores }, `"${r.copia.nombre}" añadido`); elegir({ tipo: "i", id: r.copia.id }); },
    mover: (id, paso) => ordenar(mover(e, id, paso), `mover:${id}`),
    colocar: (id, destino, lado) => ordenar(id.startsWith("s:") ? colocarSeccion(e, id.slice(2), destino, lado) : colocar(e, id, destino, lado)),
    llevar: (id, seccion) => ordenar(llevar(e, id, seccion)),
    seccion: (id, c, junto = `${Object.keys(c)[0]}:${id}`) => cambiarEstudio((x) => ({ secciones: x.secciones.map((s) => (s.id === id ? { ...s, ...c } : s)) }), "", junto),
    nuevaSeccion: () => { const s = seccionNueva(e); cambiarEstudio((x) => ({ secciones: [...(x.secciones ?? []), s] }), "Sección añadida"); ponerAbrir(`seccion:${s.id}`); },
    moverSeccion: (id, paso) => ordenar(moverSeccion(e, id, paso), `mover:${id}`),
    nuevaRegla: (tipo) => cambiarEstudio((x) => ({ reglas: [...reglasDe(x), reglaNueva(x, tipo)] }), "Regla añadida"),
    regla: (id, c) => cambiarEstudio((x) => ({ reglas: x.reglas.map((r) => (r.id === id ? { ...r, ...c } : r)) }), "", `${Object.keys(c)[0]}:${id}`),
    retirarRegla: (id) => cambiarEstudio((x) => ({ reglas: x.reglas.filter((r) => r.id !== id) }), "Regla retirada"),
    retirarSeccion: (s) => cambiarEstudio((x) => retirarSeccion(x, s.id), `"${nombreSeccion(s)}" retirada. Sus preguntas siguen en el formulario`),
  };
}
