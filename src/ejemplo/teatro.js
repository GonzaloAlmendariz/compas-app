// Estudio inventado: la encuesta que el público de una obra de teatro llena al salir, con un código QR, durante ocho semanas de funciones.
// Muestra preguntas que dependen de la respuesta, la fecha que pone el formulario y cómo cambia la satisfacción de una semana a otra.
import { codigoAuto } from "../datos/fuentes.js";
import { aSerie, deSerie } from "../dominio/medicion/fechas.js";
import { celdaEscrita } from "../dominio/medicion/escritas.js";

const valor = (r) => r.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_"), opciones = (...r) => r.map((rotulo) => ({ valor: valor(rotulo), rotulo })), escala = (...r) => opciones(...r).map((o, k) => ({ ...o, puntos: k + 1 }));
const GRADO = ["Muy insatisfecho", "Insatisfecho", "Ni satisfecho ni insatisfecho", "Satisfecho", "Muy satisfecho"], CALIDAD = ["Muy malo", "Malo", "Regular", "Bueno", "Muy bueno"], GUSTO = ["Las actuaciones", "La historia", "La música", "La escenografía y el vestuario", "La iluminación"], MEDIO = ["Redes sociales", "Recomendación de alguien", "Afiche en la calle", "Radio o prensa"], EDAD = ["Menos de 18", "18 a 29", "30 a 44", "45 a 59", "60 o más"], FUNCION = ["Tarde", "Noche"];
const pregunta = (id, nombre, texto, mas) => ({ id, clase: "opciones", conserva: true, obligatoria: true, nombre, pregunta: texto, ayuda: "", ...mas });
const VARIABLES = [
  { id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "", ayuda: "", prefijo: "", cifras: 0, auto: true },
  { id: "fecha", clase: "entero", fecha: true, auto: true, hastaHoy: true, conserva: true, nombre: "Fecha", pregunta: "Fecha", ayuda: "", minimo: aSerie("2026-10-01"), maximo: aSerie("2027-12-31") },
  pregunta("funcion", "Función", "¿A qué función asistió?", { cruce: true, opciones: opciones(...FUNCION) }),
  pregunta("satisfaccion", "Satisfacción con la obra", "En general, ¿qué tan satisfecho quedó con la obra?", { opciones: escala(...GRADO) }),
  pregunta("gusto", "Lo que más gustó", "¿Qué fue lo que más le gustó?", { clase: "multiple", ayuda: "Marque todo lo que corresponda.", opciones: opciones(...GUSTO), si: { v: "satisfaccion", vals: [valor(GRADO[3]), valor(GRADO[4])] } }),
  pregunta("actuaciones", "Actuaciones", "¿Cómo califica las actuaciones?", { opciones: escala(...CALIDAD) }),
  pregunta("escucho", "Escuchó bien", "¿Escuchó bien desde su asiento?", { opciones: opciones("Sí", "No") }),
  pregunta("medio", "Cómo se enteró", "¿Cómo se enteró de la obra?", { opciones: opciones(...MEDIO) }),
  pregunta("edad", "Edad", "¿Qué edad tiene?", { opciones: opciones(...EDAD) }),
  { id: "recomienda", clase: "entero", conserva: true, obligatoria: true, nombre: "Recomendaría la obra", pregunta: "Del 0 al 10, ¿qué tan probable es que recomiende la obra?", ayuda: "0 es nada probable y 10 es muy probable.", minimo: 0, maximo: 10, unidad: "", tramos: [0], forma: "barra" },
];
const PREGUNTAS = VARIABLES.slice(1).map((v) => v.id);

// Semana por semana: respuestas que llegaron, satisfacción media que se busca y cuántos de cada diez escucharon bien. Al comienzo el sonido fallaba
const SEMANAS = [[11, 3.2, 5], [14, 3.3, 5], [18, 3.5, 6], [21, 3.9, 8], [20, 4.1, 9], [24, 4.2, 9], [22, 4.3, 9], [27, 4.5, 10]], INICIO = aSerie("2026-10-26"), DIAS = [4, 5, 5, 6]; // funciones de viernes a domingo
const QUEJAS = ["No se escuchaba desde el balcón", "El sonido fallaba y se perdían los diálogos", "Muy larga, sin intermedio", "Empezó con media hora de retraso", "No se entendía lo que decían", "La segunda parte se me hizo lenta", "El micrófono hacía ruido", "Hacía mucho calor en la sala"];
const MEJORAS = ["Un intermedio de diez minutos", "Más funciones los domingos por la tarde", "Ventilar la sala", "Revisar el sonido del balcón", "Un programa de mano con los nombres del elenco", "Empezar a la hora", "Asientos más cómodos", "Vender las entradas también en línea", "Nada, todo estuvo muy bien", "Subtítulos para quienes no escuchan bien", "Más señales para llegar a los baños", "Que vuelva el próximo año"];
/** Números al azar que siempre salen iguales. */
const azar = ((s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; })(26);
const de = (l) => l[Math.floor(azar() * l.length)], entre = (x, a, b) => Math.max(a, Math.min(b, Math.round(x)));
let quejas = 0, mejoras = 0;
const FILAS = SEMANAS.flatMap(([n, media, oye], s) => Array.from({ length: n }, () => {
  const bien = azar() * 10 < oye, g = entre(media + (bien ? 0.35 : -0.9) + (azar() + azar() - 1) * 1.7, 1, 5), edad = de([0, 1, 1, 1, 2, 2, 2, 3, 3, 4]);
  return { fecha: deSerie(INICIO + 7 * s + de(DIAS)), funcion: FUNCION[azar() < 0.4 ? 0 : 1], satisfaccion: GRADO[g - 1], gusto: g > 3 ? GUSTO.filter((_, k) => azar() < [0.72, 0.5, 0.38, 0.3, 0.16][k]).join("; ") || GUSTO[0] : "", actuaciones: CALIDAD[entre(g + 0.4 + (azar() - 0.5) * 1.4, 2, 5) - 1], escucho: bien ? "Sí" : "No", medio: MEDIO[azar() < 0.42 ? 0 : azar() < 0.6 ? 1 : azar() < 0.6 ? 2 : 3], edad: EDAD[edad], recomienda: entre(g * 2 + (azar() - 0.4) * 2, 0, 10),
    ...(g < 3 && { [celdaEscrita("porque")]: QUEJAS[quejas++ % QUEJAS.length] }), ...(azar() < 0.17 && { [celdaEscrita("mejoraria")]: MEJORAS[mejoras++ % MEJORAS.length] }) };
}).sort((a, b) => a.fecha.localeCompare(b.fecha)));

export const ESTUDIO_TEATRO = {
  nombre: "Encuesta al público de la obra", revisor: "", semilla: "teatro", ejemplo: true, continuo: true, fecha: "fecha", uno: "asistente", varios: "asistentes", indicadores: [], secciones: [], variables: VARIABLES, reglas: [],
  control: [{ id: "porque", clase: "texto", pregunta: "¿Por qué no le gustó?", ayuda: "", al: "tras", de: "satisfaccion", si: { v: "satisfaccion", vals: [valor(GRADO[0]), valor(GRADO[1])] }, obligatorio: false, guarda: true }, { id: "mejoraria", clase: "texto", pregunta: "¿Qué mejoraría?", ayuda: "", al: "final", obligatorio: false, guarda: true }],
  publicacion: { enlace: "https://example.com/encuesta-obra", titulo: "¿Qué le pareció la obra?" },
  fijada: null, padron: [], valores: {}, repetidos: {}, pedidos: [],
  fuentes: [{ id: "encuesta", nombre: "Encuesta con código QR", archivo: "encuesta-obra.xlsx", cargada: "2026-12-21", medicion: "registro", preguntas: Object.fromEntries(PREGUNTAS.map((v) => [v, "igual"])), sinOpciones: {}, columnas: Object.fromEntries(PREGUNTAS.map((v) => [v, v])), escritas: { porque: "porque", mejoraria: "mejoraria" }, filas: FILAS.map((f, k) => ({ codigo: codigoAuto("encuesta", k + 1), ...f })) }],
};
