// Estudio inventado: una encuesta corta de satisfacción en dos bibliotecas de un distrito. Solo tiene preguntas y ningún indicador.
// Muestra que los resultados salen por pregunta y que el indicador de satisfacción se puede calcular al final.
import { codigoAuto } from "../datos/fuentes.js";
import { celdaEscrita } from "../dominio/medicion/escritas.js";

const opciones = (...r) => r.map((rotulo) => ({ valor: rotulo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ /g, "_"), rotulo })), escala = (...r) => opciones(...r).map((o, k) => ({ ...o, puntos: k + 1 }));
const SEDES = ["Sede Central", "Sede Norte"], GRADO = ["Muy insatisfecho", "Insatisfecho", "Regular", "Satisfecho", "Muy satisfecho"], USOS = ["Leer en sala", "Llevar un libro", "Usar una computadora", "Asistir a un taller"], VUELVE = ["Sí", "Tal vez", "No"];
const VARIABLES = [
  { id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "", ayuda: "", prefijo: "", cifras: 0, auto: true },
  { id: "fecha", clase: "entero", fecha: true, nombre: "Fecha de la visita", pregunta: "¿Qué día fue la visita?", ayuda: "", minimo: 46357, maximo: 46387 },
  { id: "sede", clase: "opciones", cruce: true, conserva: true, nombre: "Sede", pregunta: "¿Qué sede visitó?", ayuda: "", opciones: opciones(...SEDES) },
  { id: "uso", clase: "multiple", conserva: true, nombre: "Motivo de la visita", pregunta: "¿Qué hizo hoy en la biblioteca?", ayuda: "Marque todo lo que corresponda.", opciones: opciones(...USOS) },
  { id: "satisfaccion", clase: "opciones", conserva: true, nombre: "Satisfacción con la visita", pregunta: "¿Qué tan satisfecho quedó con su visita?", ayuda: "", opciones: escala(...GRADO) },
  { id: "espera", clase: "entero", conserva: true, nombre: "Minutos de espera", pregunta: "¿Cuántos minutos esperó para que lo atendieran?", ayuda: "", minimo: 0, maximo: 120, unidad: "minutos", tramos: [0] },
  { id: "volveria", clase: "opciones", conserva: true, nombre: "Volvería", pregunta: "¿Volvería a la biblioteca?", ayuda: "", opciones: opciones(...VUELVE) },
];
// Cada grupo es una respuesta: día, sede (c, n), usos (posición en la lista), satisfacción (1 a 5), minutos y si volvería (1 a 3). Un guion es una pregunta sin respuesta
const RESPUESTAS = `1c12 4 5 1|1c1 5 3 1|1n3 3 15 2|2c2 4 4 1|2c14 5 2 1|2n3 2 25 2|3c1 4 6 1|3n13 4 12 1|3n2 3 18 1|4c23 5 5 1|4c1 3 10 2|4n4 5 5 1|5c12 4 8 1|5n3 1 40 3
7c2 5 3 1|7c1 4 5 1|7n1 4 10 1|8c4 5 2 1|8c3 2 20 2|8n3 3 22 2|9c12 4 6 1|9n2 4 8 1|9n34 3 15 1|10c1 5 4 1|10c2 4 7 1|10n3 2 30 3|11c14 5 3 1|11n1 4 9 1|11n4 4 6 1|12c3 3 14 2|12c1 4 5 1
14c2 5 2 1|14n3 3 20 2|14n12 4 11 1|15c1 4 6 1|15c4 5 - 1|15n2 4 10 1|16c23 4 9 1|16n3 1 35 3|17c1 5 4 1|17c12 4 5 1|17n4 5 7 1|18c2 3 12 2|18n1 4 10 1|18n3 2 28 2|19c4 5 3 1|19c1 - 5 1`.split(/[|\n]/).map((l) => { const [, dia, sede, usos] = /^(\d+)([cn])(\d+)/.exec(l), [, s, min, v] = l.split(" "); return { fecha: `2026-12-${dia.padStart(2, "0")}`, sede: SEDES["cn".indexOf(sede)], uso: [...usos].map((u) => USOS[u - 1]).join("; "), satisfaccion: GRADO[s - 1] ?? "", espera: min === "-" ? "" : Number(min), volveria: VUELVE[v - 1] }; });
const PREGUNTAS = ["fecha", "sede", "uso", "satisfaccion", "espera", "volveria"];

// Lo que algunos escribieron, por el número de su registro. Uno trae un nombre y otro un teléfono, para ver que no se muestran
const MEJORA = { 2: "Más mesas para trabajar en grupo", 3: "La espera fue larga y había una sola persona atendiendo", 5: "Abrir también los domingos", 6: "Demoraron mucho en atenderme", 8: "Hace frío en la sala de lectura", 11: "Todo bien, gracias a la señora Rosa Quispe que me ayudó", 14: "Esperé demasiado y no encontraron el libro", 16: "Computadoras más rápidas", 18: "Más libros para niños", 19: "La espera. Pueden avisarme al 999 888 777 cuando haya cambios", 22: "Más talleres por la tarde", 25: "Que haya otra persona en el mostrador para no esperar tanto", 27: "Más enchufes", 30: "Abrir los domingos", 36: "Mejor señal de internet", 39: "La espera es larga por la mañana" };

export const ESTUDIO_SATISFACCION = {
  nombre: "Encuesta de satisfacción de la biblioteca", revisor: "", semilla: "satisfaccion", ejemplo: true, continuo: true, fecha: "fecha", uno: "visitante", varios: "visitantes", indicadores: [], secciones: [], variables: VARIABLES, reglas: [],
  control: [{ id: "mejora", clase: "texto", pregunta: "¿Qué se podría mejorar?", ayuda: "", al: "final", obligatorio: false, guarda: true }],
  fijada: null, padron: [], valores: {}, repetidos: {}, pedidos: [],
  fuentes: [{ id: "encuesta", nombre: "Encuesta a la salida", archivo: "encuesta-kobo.xlsx", cargada: "2026-12-21", medicion: "registro", preguntas: Object.fromEntries(PREGUNTAS.map((v) => [v, "igual"])), sinOpciones: {}, columnas: Object.fromEntries(PREGUNTAS.map((v) => [v, v])), escritas: { mejora: "mejora" },
    filas: RESPUESTAS.map((r, n) => ({ codigo: codigoAuto("encuesta", n + 1), ...r, ...(MEJORA[n + 1] && { [celdaEscrita("mejora")]: MEJORA[n + 1] }) })) }],
};
