// Destinos de la app. Alimenta el menú, los títulos y las pruebas.
export const DESTINOS = [
  { id: "resultados", nombre: "Resultados", tarea: "El equipo revisa el puntaje de cada persona y de dónde sale.", recorrido: "resultados" },
  { id: "revision", nombre: "Por revisar", tarea: "El equipo corrige o confirma los datos que afectan el cálculo." },
  { id: "regiones", nombre: "Regiones", tarea: "El equipo compara regiones y ve los criterios con menor puntaje." },
  { id: "ficha", nombre: "Ficha", tarea: "El equipo define criterios, pesos y mínimos.", recorrido: "ficha" },
  { id: "archivo", nombre: "Archivo", tarea: "El equipo carga registros de Kobo y guarda copias." },
];

/** "#resultados-abc" pasa a { vista: "resultados", elemento: "abc" } */
export function leerDireccion(hash) {
  const [, vista = "", elemento = ""] = /^#?([a-z]+)(?:-(.+))?$/.exec(hash ?? "") ?? [];
  if (vista === "reporte" && elemento) return { vista, elemento };
  return DESTINOS.some((d) => d.id === vista) ? { vista, elemento } : { vista: "resultados", elemento: "" };
}
export const direccion = (vista, elemento) => `#${vista}${elemento ? `-${elemento}` : ""}`;
