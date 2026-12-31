// Cada paso señala un elemento con data-ayuda.
export const RECORRIDOS = {
  resultados: [
    { en: "conteo", titulo: "Resultados", texto: "Cada cifra es también un filtro. Pulsa una para ver solo esas evaluaciones." },
    { en: "lista", titulo: "Evaluaciones", texto: "La barra muestra el puntaje de 0 a 100 y las marcas, los mínimos de la ficha. Al pulsar una fila se abre su cálculo." },
    { en: "calculo", titulo: "Cálculo del puntaje", texto: "Cada criterio muestra su respuesta, sus puntos y su peso. La suma de los aportes es el puntaje." },
    { en: "reporte", titulo: "Reporte", texto: "Abre el reporte de esta persona, listo para imprimir. Los reportes de toda la lista se descargan desde arriba." },
  ],
  ficha: [
    { en: "partes", titulo: "Partes", texto: "El puntaje se divide en partes. Sus pesos deben sumar 100 %." },
    { en: "secciones", titulo: "Secciones y criterios", texto: "Una sección puede valer para todos o solo para un tipo de producción. Al pulsar un criterio se editan sus puntos." },
    { en: "niveles", titulo: "Resultados", texto: "Aquí se define desde qué puntaje se obtiene cada resultado." },
    { en: "aplicar", titulo: "Cambios por aplicar", texto: "Los cambios no afectan los puntajes hasta que los aplicas. Antes se muestra cuántas evaluaciones cambian de resultado." },
  ],
};
