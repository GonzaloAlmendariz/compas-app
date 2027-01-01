// Destinos de la app. Alimenta el menú, los títulos y las pruebas.
// Cada caso tiene sus propios destinos. El primero es donde abre.
export const CASOS = [{ id: "medicion", nombre: "Estudio", inicio: "inicio" }, { id: "ficha", nombre: "Evaluación con ficha", inicio: "resultados" }];
const MEDICION = [
  { id: "inicio", nombre: "Inicio", tarea: "El equipo ve qué falta atender, la cifra de cada indicador y el estudio abierto.", alias: ["pendientes", "estudio", "copia"] },
  { id: "estudios", nombre: "Estudios", tarea: "Una persona comienza un estudio, abre otro o mira un ejemplo.", alias: ["nuevo estudio", "comenzar", "ejemplos", "abrir"] },
  { id: "tablero", nombre: "Tablero", tarea: "El equipo ve los resultados hasta la última actualización, en el tablero automático o en los que arma.", alias: ["dashboard", "avance", "metas", "por mes", "evolución", "al día", "gráficos"] },
  { id: "estandar", nombre: "Indicadores", tarea: "El equipo define qué cifras calcula con las respuestas.", alias: ["estándar", "definición", "variables", "catálogo", "metas"] },
  { id: "publicacion", nombre: "Publicación", tarea: "Una persona publica la encuesta y prepara el código QR con que se responde.", alias: ["QR", "código QR", "enlace", "cartel", "afiche", "publicar", "compartir", "Kobo"] },
  { id: "fuentes", nombre: "Fuentes", tarea: "El equipo carga cada archivo y empareja sus columnas con las variables.", alias: ["archivos", "cargar", "Kobo", "Excel"] },
  { id: "bases", nombre: "Bases", tarea: "El equipo relaciona los registros con otra base por un código que las dos comparten.", alias: ["relacionar", "unir por código", "personas", "lista", "cruzar archivos"] },
  { id: "decisiones", nombre: "Revisión", tarea: "Una persona decide cada dato que no cumple el estándar.", alias: ["por revisar", "inconsistencias", "duplicados", "limpieza"] },
  { id: "base", nombre: "Registros", tarea: "El equipo consulta cada registro con su origen.", alias: ["base", "datos", "casos"] },
  { id: "indicador", nombre: "Resultados", tarea: "El equipo lee las respuestas de cada pregunta y la cifra de cada indicador.", alias: ["cifras", "comparación", "avance"] },
  { id: "entregas", nombre: "Entregas", tarea: "El equipo descarga lo que sale del estudio.", alias: ["descargas", "expediente", "informes"] },
];
const FICHA = [
  { id: "resultados", nombre: "Resultados", tarea: "El equipo revisa el puntaje de cada caso y de dónde sale.", recorrido: "resultados", alias: ["puntajes", "productores"] },
  { id: "revision", nombre: "Por revisar", tarea: "El equipo corrige o confirma los datos que afectan el cálculo.", alias: ["inconsistencias", "duplicados"] },
  { id: "regiones", nombre: "Regiones", tarea: "El equipo compara regiones y ve los criterios con menor puntaje.", alias: ["territorio"] },
  { id: "informes", nombre: "Informes", tarea: "El equipo escribe los textos y descarga el informe consolidado o la presentación.", alias: ["consolidado", "presentación"] },
  { id: "ficha", nombre: "Ficha", tarea: "El equipo define criterios, pesos y mínimos.", recorrido: "ficha", alias: ["criterios", "pesos"] },
  { id: "archivo", nombre: "Archivo", tarea: "El equipo carga registros de Kobo y guarda copias.", alias: ["cargar", "copia"] },
];
export const DESTINOS = [...MEDICION.map((d) => ({ ...d, caso: "medicion" })), ...FICHA.map((d) => ({ ...d, caso: "ficha" }))];
// El menú, en el orden en que avanza un estudio. tecla: el número que lleva ahí con Ctrl o ⌘. No cambia aunque un destino no se muestre. diario: va en la barra del teléfono. Un destino puede ser una parte de una pantalla
const en = (id, x = {}) => ({ id, vista: id, elemento: "", nombre: DESTINOS.find((d) => d.id === id).nombre, ...x });
const MENU = {
  medicion: [
    { nombre: "", destinos: [en("inicio", { tecla: 1, diario: true })] },
    { nombre: "Definir", destinos: [{ id: "formulario", vista: "estandar", elemento: "formulario", nombre: "Preguntas", tecla: 2 }, en("estandar", { tecla: 3 }), { id: "padron", vista: "estandar", elemento: "padron", nombre: "Padrón" }] },
    { nombre: "Recoger", destinos: [en("publicacion"), en("fuentes", { tecla: 4, diario: true }), en("bases"), en("decisiones", { tecla: 5, diario: true, pendientes: true }), en("base", { tecla: 6 })] },
    { nombre: "Mostrar", destinos: [en("tablero", { tecla: 7, diario: true }), en("indicador", { tecla: 8 }), en("entregas", { tecla: 9 })] },
  ],
  ficha: [
    { nombre: "", destinos: [en("resultados", { tecla: 1, diario: true }), en("revision", { tecla: 2, diario: true, pendientes: true }), en("regiones", { tecla: 3, diario: true }), en("informes", { tecla: 4, diario: true })] },
    { nombre: "Definir", destinos: [en("ficha", { tecla: 5 }), en("archivo", { tecla: 6 })] },
  ],
};
/** Los grupos del menú. sinPadron: con un código automático no hay una lista de casos previstos. */
export const menuDe = (caso, { sinPadron = false } = {}) => MENU[caso].map((g) => ({ ...g, destinos: g.destinos.filter((d) => !(sinPadron && d.id === "padron")) }));
/** El destino del menú que corresponde a una dirección. */
export const destinoDe = ({ vista, elemento }) => (vista === "reporte" ? "resultados" : vista === "estandar" && ["formulario", "padron"].includes(elemento) ? elemento : vista);

/** Lo que se hace dentro de una pantalla. El buscador lleva hasta ahí y la acción la confirma la persona. */
export const ACCIONES = [
  { caso: "medicion", nombre: "Cargar una fuente", ir: ["fuentes"], alias: ["subir archivo", "importar"] },
  { caso: "medicion", nombre: "Relacionar una base", ir: ["bases"], alias: ["lista de personas", "unir por código"] },
  { caso: "medicion", nombre: "Definir un indicador", ir: ["estandar"], alias: ["nuevo indicador", "agregar variable", "fijar definición"] },
  { caso: "medicion", nombre: "Escribir las preguntas", ir: ["estandar", "formulario"], alias: ["formulario", "encuesta", "nueva pregunta", "ordenar", "secciones", "traducir", "idiomas"] },
  { caso: "medicion", nombre: "Cargar el padrón", ir: ["estandar", "padron"], alias: ["lista de casos", "grupos", "tratamiento y comparación"] },
  { caso: "medicion", nombre: "Ver las respuestas de cada pregunta", ir: ["indicador", "preguntas"], alias: ["resultados por pregunta", "distribución", "frecuencias", "encuesta"] },
  { caso: "medicion", nombre: "Ver el avance por mes", ir: ["tablero"], alias: ["por semana", "por trimestre", "cuánto falta para la meta"] },
  { caso: "medicion", nombre: "Comparar mediciones", ir: ["indicador", "comparacion"], alias: ["línea base y cierre", "cambio", "casos perdidos"] },
  { caso: "medicion", nombre: "Comparar territorios o grupos", ir: ["indicador", "panorama"], alias: ["panorama", "por región", "por grupo", "mapa de calor"] },
  { caso: "medicion", nombre: "Descargar el expediente", ir: ["entregas"], alias: ["Excel", "libro de códigos"] },
  { caso: "medicion", nombre: "Fijar los datos de una medición", ir: ["entregas"], alias: ["cerrar medición", "bloquear datos", "congelar línea base"] },
  { caso: "medicion", nombre: "Registrar las cifras informadas", ir: ["entregas"], alias: ["cifras ya comunicadas", "por qué cambió una cifra"] },
  { caso: "medicion", nombre: "Pedir información a los responsables", ir: ["fuentes"], alias: ["plantilla de Excel", "página de entrega", "fuentes previstas", "fecha límite"] },
  { caso: "medicion", nombre: "Crear un código QR", ir: ["publicacion"], alias: ["cartel", "compartir la encuesta", "enlace"] },
  { caso: "medicion", nombre: "Crear un tablero propio", ir: ["tablero"], alias: ["dashboard", "mi tablero", "armar una presentación", "gráficos", "personalizar"] },
  { caso: "medicion", nombre: "Presentar los resultados", ir: ["tablero"], alias: ["pantalla completa", "láminas", "comité"] },
  { caso: "medicion", nombre: "Descargar el XLSForm", ir: ["entregas"], alias: ["formulario de Kobo"] },
  { caso: "medicion", nombre: "Preparar informes", ir: ["entregas", "informes"], alias: ["Word", "PowerPoint", "PDF", "presentación", "resumen", "seguimiento"] },
  { caso: "medicion", nombre: "Crear o abrir un estudio", ir: ["estudios"], alias: ["nuevo estudio", "comenzar", "abrir un archivo"] },
  { caso: "medicion", nombre: "Guardar una copia del estudio", ir: ["inicio"], alias: ["guardar en un archivo", "unir otra copia", "contraseña"] },
  { caso: "ficha", nombre: "Cargar registros de Kobo", ir: ["archivo"], alias: ["subir archivo", "importar"] },
  { caso: "ficha", nombre: "Preparar el informe consolidado", ir: ["informes"], alias: ["Word", "PowerPoint", "PDF"] },
  { caso: "ficha", nombre: "Comparar a quienes evalúan", ir: ["ficha"], alias: ["concordancia", "acuerdo entre evaluadores", "prueba piloto", "kappa", "alfa"] },
];

/** "#resultados-abc" pasa a { vista: "resultados", elemento: "abc" } */
export function leerDireccion(hash) {
  const [, vista = "", elemento = ""] = /^#?([a-z]+)(?:-(.+))?$/.exec(hash ?? "") ?? [];
  if (vista === "reporte" && elemento) return { vista, elemento };
  return DESTINOS.some((d) => d.id === vista) ? { vista, elemento } : { vista: CASOS[0].inicio, elemento: "" };
}
export const direccion = (vista, elemento) => `#${vista}${elemento ? `-${elemento}` : ""}`;
