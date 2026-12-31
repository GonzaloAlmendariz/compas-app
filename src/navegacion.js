// Destinos de la app. Alimenta el menú, los títulos y las pruebas.
// Cada caso tiene sus propios destinos. El primero es donde abre.
export const CASOS = [{ id: "medicion", nombre: "Línea base y cierre", inicio: "inicio" }, { id: "ficha", nombre: "Evaluación con ficha", inicio: "resultados" }];
const MEDICION = [
  { id: "inicio", nombre: "Inicio", tarea: "El equipo ve qué falta atender, la cifra de cada indicador y el estudio abierto." },
  { id: "estandar", nombre: "Estándar", tarea: "El equipo define el indicador y sus variables, y obtiene el formulario de Kobo." },
  { id: "fuentes", nombre: "Fuentes", tarea: "El equipo carga cada archivo y empareja sus columnas con las variables." },
  { id: "decisiones", nombre: "Revisión", tarea: "Una persona decide cada dato que no cumple el estándar." },
  { id: "base", nombre: "Base", tarea: "El equipo consulta cada registro con su origen." },
  { id: "indicador", nombre: "Resultados", tarea: "El equipo lee la cifra, su rango y lo que depende de cada decisión." },
  { id: "entregas", nombre: "Entregas", tarea: "El equipo descarga lo que sale del estudio." },
];
const FICHA = [
  { id: "resultados", nombre: "Resultados", tarea: "El equipo revisa el puntaje de cada persona y de dónde sale.", recorrido: "resultados" },
  { id: "revision", nombre: "Por revisar", tarea: "El equipo corrige o confirma los datos que afectan el cálculo." },
  { id: "regiones", nombre: "Regiones", tarea: "El equipo compara regiones y ve los criterios con menor puntaje." },
  { id: "informes", nombre: "Informes", tarea: "El equipo escribe los textos y descarga el informe consolidado o la presentación." },
  { id: "ficha", nombre: "Ficha", tarea: "El equipo define criterios, pesos y mínimos.", recorrido: "ficha" },
  { id: "archivo", nombre: "Archivo", tarea: "El equipo carga registros de Kobo y guarda copias." },
];
export const DESTINOS = [...MEDICION.map((d) => ({ ...d, caso: "medicion" })), ...FICHA.map((d) => ({ ...d, caso: "ficha" }))];

/** "#resultados-abc" pasa a { vista: "resultados", elemento: "abc" } */
export function leerDireccion(hash) {
  const [, vista = "", elemento = ""] = /^#?([a-z]+)(?:-(.+))?$/.exec(hash ?? "") ?? [];
  if (vista === "reporte" && elemento) return { vista, elemento };
  return DESTINOS.some((d) => d.id === vista) ? { vista, elemento } : { vista: CASOS[0].inicio, elemento: "" };
}
export const direccion = (vista, elemento) => `#${vista}${elemento ? `-${elemento}` : ""}`;
