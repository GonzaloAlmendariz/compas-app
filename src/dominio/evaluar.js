// Cálculo del puntaje. Función pura: con la misma ficha y las mismas respuestas da siempre el mismo resultado.
//
// Reglas
// 1. Cada respuesta vale de 0 a 100 puntos, según la ficha. Con varias respuestas se suman los puntos de las marcadas, hasta 100.
// 2. Una sección es el promedio ponderado de sus criterios. Una parte, el de sus secciones. El total, el de las partes.
// 3. "No aplica" sale del cálculo y su peso se reparte entre los demás criterios de la sección, en proporción.
//    Si toda una sección no aplica, su peso se reparte entre las otras secciones de la parte.
// 4. Una respuesta vacía, no reconocida o fuera de rango no vale cero ni se reparte: deja la evaluación incompleta
//    y se informa entre qué valores quedaría el puntaje.
// 5. Un criterio crítico incumplido manda sobre el puntaje.
// 6. El puntaje se redondea a un decimal y ese número redondeado es el que se compara con los mínimos.
import { aplicaA, conSolas } from "./ficha.js";
import { leerVarias } from "./medicion/ordenar.js";
import { clave, idDesde, limpio, numero, redondear, suma } from "./util.js";

export const ESTADOS = { CRITICO: "critico", INCOMPLETO: "incompleto", NIVEL: "nivel" };

/** Interpreta una respuesta. estado: ok, noAplica, vacio, noReconocido o fueraDeRango. */
export function leerRespuesta(criterio, valor) {
  const crudo = limpio(valor);
  if (!crudo) return { estado: "vacio", crudo, respuesta: "" };
  if (criterio.clase === "numero") {
    const n = numero(valor);
    if (n === null) return { estado: "noReconocido", crudo, respuesta: crudo };
    if (n < criterio.minimo || n > criterio.maximo) return { estado: "fueraDeRango", crudo, respuesta: crudo };
    const tramo = [...criterio.tramos].reverse().find((t) => n >= t.desde);
    return { estado: "ok", crudo, respuesta: criterio.unidad ? `${n} ${criterio.unidad}` : String(n), puntos: tramo.puntos, falla: Boolean(criterio.critico && tramo.falla) };
  }
  if (criterio.clase === "varias") {
    const { valor: v } = leerVarias(conSolas(criterio), crudo), l = v === undefined ? [] : criterio.opciones.filter((o) => v.split(" ").includes(o.valor));
    if (!l.length) return { estado: "noReconocido", crudo, respuesta: crudo };
    if (l[0].noAplica) return { estado: "noAplica", crudo, respuesta: l[0].rotulo };
    return { estado: "ok", crudo, respuesta: l.map((o) => o.rotulo).join(", "), puntos: Math.min(100, suma(l, (o) => o.puntos)), falla: Boolean(criterio.critico && l.some((o) => o.falla)) };
  }
  // El archivo puede traer el valor del formulario o su rótulo
  const k = clave(crudo);
  const o = criterio.opciones.find((x) => clave(x.valor) === k) ?? criterio.opciones.find((x) => clave(x.rotulo) === k) ?? criterio.opciones.find((x) => idDesde(x.valor) === k); // un valor con espacios sale así en el formulario
  if (!o) return { estado: "noReconocido", crudo, respuesta: crudo };
  if (o.noAplica) return { estado: "noAplica", crudo, respuesta: o.rotulo };
  return { estado: "ok", crudo, respuesta: o.rotulo, puntos: o.puntos, falla: Boolean(criterio.critico && o.falla) };
}

const PENDIENTE = new Set(["vacio", "noReconocido", "fueraDeRango"]);

/**
 * @param ficha    ficha válida (ver validarFicha)
 * @param datos    { tipo, respuestas: { [columna]: valor } }
 * @returns { estado, nivel, puntaje, minimo, maximo, partes, alertas, pendientes, sinBase }
 *   puntaje es null si está incompleta. minimo y maximo son los extremos posibles.
 */
export function evaluar(ficha, datos) {
  const tipo = ficha.catalogos.tipo.find((t) => clave(t.valor) === clave(datos.tipo) || clave(t.rotulo) === clave(datos.tipo));
  if (!tipo) return { estado: ESTADOS.INCOMPLETO, nivel: null, puntaje: null, minimo: null, maximo: null, partes: [], alertas: [], pendientes: [], sinBase: "tipo" };

  const alertas = [], pendientes = [];
  let sinBase = null;
  const partes = ficha.partes.map((p) => {
    const secciones = ficha.secciones
      .filter((s) => s.parte === p.id && aplicaA(s, tipo.valor))
      .map((s) => {
        const criterios = s.criterios.map((c) => ({ criterio: c, ...leerRespuesta(c, datos.respuestas[c.columna]) }));
        for (const x of criterios) {
          if (x.falla) alertas.push({ criterio: x.criterio, seccion: s, respuesta: x.respuesta });
          if (PENDIENTE.has(x.estado)) pendientes.push({ criterio: x.criterio, seccion: s, estado: x.estado, crudo: x.crudo });
        }
        return { seccion: s, criterios, base: suma(criterios, (x) => (x.estado === "noAplica" ? 0 : x.criterio.peso)) };
      });
    const baseParte = suma(secciones, (s) => (s.base > 0 ? s.seccion.peso : 0));
    if (p.peso > 0 && baseParte <= 0) sinBase = p.nombre;
    for (const s of secciones) {
      // Peso efectivo: porcentaje del total que le toca a la sección después de repartir lo que no aplica
      s.peso = s.base > 0 && baseParte > 0 ? (p.peso * s.seccion.peso) / baseParte : 0;
      for (const x of s.criterios) {
        x.peso = x.estado === "noAplica" || s.base <= 0 ? 0 : (s.peso * x.criterio.peso) / s.base;
        x.aporte = x.estado === "ok" ? (x.peso * x.puntos) / 100 : null;
      }
      s.aporte = suma(s.criterios, (x) => x.aporte ?? 0);
      s.pendiente = suma(s.criterios, (x) => (PENDIENTE.has(x.estado) ? x.peso : 0));
      s.puntaje = s.peso > 0 && !s.pendiente ? (s.aporte / s.peso) * 100 : null;
    }
    const aporte = suma(secciones, (s) => s.aporte), pendiente = suma(secciones, (s) => s.pendiente);
    return { parte: p, peso: p.peso, secciones, aporte, pendiente, puntaje: p.peso > 0 && baseParte > 0 && !pendiente ? (aporte / p.peso) * 100 : null };
  });

  const aporte = suma(partes, (p) => p.aporte), abierto = suma(partes, (p) => p.pendiente);
  const incompleta = pendientes.length > 0 || Boolean(sinBase);
  const minimo = sinBase ? null : redondear(aporte), maximo = sinBase ? null : redondear(aporte + abierto);
  const puntaje = incompleta ? null : minimo;
  const estado = alertas.length ? ESTADOS.CRITICO : incompleta ? ESTADOS.INCOMPLETO : ESTADOS.NIVEL;
  return { estado, nivel: puntaje === null ? null : nivelDe(ficha, puntaje), puntaje, minimo, maximo, partes, alertas, pendientes, sinBase };
}

export const nivelDe = (ficha, puntaje) => ficha.niveles.find((n) => puntaje >= n.desde) ?? ficha.niveles.at(-1);

/** Identificador del resultado final: "critico", "incompleto" o el id del nivel. */
export const resultadoDe = (evaluacion) => (evaluacion.estado === ESTADOS.NIVEL ? evaluacion.nivel.id : evaluacion.estado);
