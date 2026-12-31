// Ficha de ejemplo. Los criterios, pesos y mínimos son inventados: ninguno viene de una norma ni de una ficha real.
const siNo = (bueno, falla) => [
  { valor: "si", rotulo: "Sí", puntos: bueno === "si" ? 100 : 0, ...(falla === "si" && { falla: true }) },
  { valor: "no", rotulo: "No", puntos: bueno === "no" ? 100 : 0, ...(falla === "no" && { falla: true }) },
];
const NA = { valor: "no_aplica", rotulo: "No aplica", noAplica: true };
const grado = (na) => [
  { valor: "si", rotulo: "Sí", puntos: 100 },
  { valor: "parcial", rotulo: "En parte", puntos: 50 },
  { valor: "no", rotulo: "No", puntos: 0 },
  ...(na ? [NA] : []),
];
const op = (columna, texto, peso, opciones, critico = false) => ({ id: columna, columna, texto, ...(AYUDAS[columna] && { ayuda: AYUDAS[columna] }), peso, critico, clase: "opciones", opciones });
const num = (columna, texto, peso, minimo, maximo, unidad, tramos) => ({ id: columna, columna, texto, ...(AYUDAS[columna] && { ayuda: AYUDAS[columna] }), peso, critico: false, clase: "numero", minimo, maximo, unidad, tramos: tramos.map(([desde, puntos]) => ({ desde, puntos })) });

/** Cómo se comprueba cada criterio. Los demás quedan sin ayuda, y el manual lo dice. */
const AYUDAS = {
  g_cuaderno: "Pide ver el cuaderno y revisa las fechas del último mes.",
  g_croquis: "El croquis debe mostrar las áreas que se ven en la visita.",
  g_reuniones: "Compara con la lista de asistencia.",
  g_acuerdo: "Pide ver el documento firmado.",
  g_acceso: 'Registra "No" si quedó algún área sin visitar.',
  a_abono: "Pregunta qué usó en la última siembra y pide ver el lugar donde lo guarda.",
  a_franja: "Mide desde el borde del cultivo hasta el lindero más cercano.",
};

export const FICHA_EJEMPLO = {
  nombre: "Ficha de ejemplo",
  version: 1,
  ejemplo: true,
  nombres: { region: "Región", tipo: "Tipo de producción" },
  campos: { codigo: "codigo_productor", nombre: "nombre_productor", region: "region", tipo: "tipo_produccion", fecha: "fecha_evaluacion", evaluador: "evaluador" },
  catalogos: {
    region: ["Cumbre", "Laguna", "Ladera", "Meseta", "Quebrada", "Ribera"].map((r) => ({ valor: r.toLowerCase(), rotulo: r })),
    tipo: [{ valor: "agricola", rotulo: "Agrícola" }, { valor: "pecuaria", rotulo: "Pecuaria" }, { valor: "transformacion", rotulo: "Transformación" }],
  },
  partes: [{ id: "general", nombre: "Evaluación general", peso: 20 }, { id: "especifica", nombre: "Evaluación específica", peso: 80 }],
  secciones: [
    { id: "registros", parte: "general", nombre: "Registros y participación", peso: 60, tipos: [], criterios: [
      op("g_cuaderno", "¿Lleva al día el cuaderno de registro?", 2, grado()),
      op("g_croquis", "¿Tiene un croquis actualizado de sus áreas?", 1, grado()),
      num("g_reuniones", "¿A cuántas de las 6 reuniones del año asistió?", 1, 0, 6, "reuniones", [[0, 0], [2, 50], [4, 100]]),
    ] },
    { id: "compromiso", parte: "general", nombre: "Compromiso y visita", peso: 40, tipos: [], criterios: [
      op("g_acuerdo", "¿Firmó el acuerdo de compromiso?", 1, siNo("si")),
      op("g_acceso", "¿Permitió visitar todas las áreas?", 1, siNo("si", "no"), true),
    ] },
    { id: "suelo", parte: "especifica", nombre: "Suelo y agua", peso: 40, tipos: ["agricola"], criterios: [
      op("a_abono", "¿Usa abonos de origen natural?", 2, grado()),
      op("a_erosion", "¿Protege las laderas de la erosión?", 1, grado(true)),
      num("a_franja", "¿Cuántos metros separan su parcela de la del vecino?", 2, 0, 50, "m", [[0, 0], [2, 50], [5, 100]]),
    ] },
    { id: "plagas", parte: "especifica", nombre: "Semillas y plagas", peso: 40, tipos: ["agricola"], criterios: [
      op("a_semilla", "¿Usa semilla propia o de origen conocido?", 1, grado()),
      op("a_plaguicida", "¿Usó plaguicidas sintéticos en los últimos 12 meses?", 2, siNo("no", "si"), true),
      op("a_rotacion", "¿Rota sus cultivos?", 1, grado(true)),
    ] },
    { id: "cosecha", parte: "especifica", nombre: "Cosecha y almacén", peso: 20, tipos: ["agricola"], criterios: [
      op("a_envases", "¿Usa envases limpios y rotulados?", 1, grado()),
      op("a_almacen", "¿Separa la cosecha de otros productos?", 1, grado(true)),
    ] },
    { id: "alimento", parte: "especifica", nombre: "Alimento y agua", peso: 40, tipos: ["pecuaria"], criterios: [
      op("p_forraje", "¿Conoce el origen del forraje?", 2, grado()),
      op("p_agua", "¿Los animales tienen agua limpia todo el día?", 1, grado()),
    ] },
    { id: "sanidad", parte: "especifica", nombre: "Sanidad animal", peso: 40, tipos: ["pecuaria"], criterios: [
      op("p_hormonas", "¿Usó hormonas para acelerar el crecimiento?", 2, siNo("no", "si"), true),
      op("p_registro", "¿Anota los tratamientos de cada animal?", 1, grado()),
      num("p_espacio", "¿Cuántos metros cuadrados tiene cada animal en el corral?", 1, 0, 100, "m²", [[0, 0], [2, 50], [4, 100]]),
    ] },
    { id: "corral", parte: "especifica", nombre: "Corrales", peso: 20, tipos: ["pecuaria"], criterios: [
      op("p_limpieza", "¿Limpia los corrales cada semana?", 1, grado()),
      op("p_sombra", "¿El corral tiene techo o sombra?", 1, grado(true)),
    ] },
    { id: "insumos", parte: "especifica", nombre: "Insumos", peso: 50, tipos: ["transformacion"], criterios: [
      op("t_origen", "¿Conoce el origen de cada insumo?", 2, grado()),
      op("t_mezcla", "¿Mezcló insumos de origen desconocido?", 2, siNo("no", "si"), true),
      op("t_lotes", "¿Identifica cada lote con un código?", 1, grado()),
    ] },
    { id: "higiene", parte: "especifica", nombre: "Higiene del proceso", peso: 30, tipos: ["transformacion"], criterios: [
      op("t_limpieza", "¿Limpia los equipos antes de cada uso?", 1, grado()),
      op("t_area", "¿El área de trabajo está separada de la vivienda?", 1, grado()),
    ] },
    { id: "envasado", parte: "especifica", nombre: "Envasado", peso: 20, tipos: ["transformacion"], criterios: [
      op("t_rotulo", "¿El envase indica producto, fecha y lote?", 1, grado()),
      op("t_frio", "¿Conserva en frío lo que lo necesita?", 1, grado(true)),
    ] },
  ],
  niveles: [
    { id: "alcanza", nombre: "Alcanza el mínimo", desde: 75 },
    { id: "observado", nombre: "Requiere mejoras", desde: 60 },
    { id: "no_alcanza", nombre: "No alcanza el mínimo", desde: 0 },
  ],
};
