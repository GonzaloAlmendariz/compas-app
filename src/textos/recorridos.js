// Cada paso señala un elemento con data-ayuda. Los marcados como fijos deben estar siempre a la vista: la comprobación falla si falta uno.
export const RECORRIDOS = {
  resultados: [
    { en: "conteo", fijo: true, titulo: "Resultados", texto: "Cada cifra es también un filtro. Pulsa una para ver solo esas evaluaciones." },
    { en: "lista", fijo: true, titulo: "Evaluaciones", texto: "La barra muestra el puntaje de 0 a 100 y las marcas, los mínimos de la ficha. Al pulsar una fila se abre su cálculo." },
    { en: "calculo", titulo: "Cálculo del puntaje", texto: "Cada criterio muestra su respuesta, sus puntos y su peso. La suma de los aportes es el puntaje." },
    { en: "reporte", titulo: "Reporte", texto: "Abre el reporte de esta persona, listo para imprimir. Los reportes de toda la lista se descargan desde arriba." },
  ],
  ficha: [
    { en: "partes", fijo: true, titulo: "Partes", texto: "El puntaje se divide en partes. Sus pesos deben sumar 100 %." },
    { en: "secciones", fijo: true, titulo: "Secciones y criterios", texto: "Una sección puede valer para todos o solo para un tipo de producción. Al pulsar un criterio se editan sus puntos." },
    { en: "niveles", fijo: true, titulo: "Resultados", texto: "Aquí se define desde qué puntaje se obtiene cada resultado." },
    { en: "aplicar", fijo: true, titulo: "Cambios por aplicar", texto: "Los cambios no afectan los puntajes hasta que los aplicas. Antes se muestra cuántas evaluaciones cambian de resultado." },
  ],
  indicador: [
    { en: "cifra", fijo: true, titulo: "Cifra y rango", texto: "El tramo lleno es el mínimo con lo ya revisado. El rayado depende de los datos por revisar, y se acorta al resolverlos." },
    { en: "efecto", fijo: true, titulo: "Efecto de cada decisión", texto: "Muestra cuánto cambiaría la cifra si una decisión hubiera sido otra. Las de mayor efecto van primero, y conviene comprobarlas antes de entregar." },
    { en: "cruce", titulo: "Resultados por cruce", texto: "La misma cuenta para cada grupo, con su base. Una base pequeña hace que la cifra cambie mucho con un solo caso." },
    { en: "comparacion", titulo: "Comparación entre mediciones", texto: "Antes del cambio se revisa si las dos mediciones preguntaron lo mismo. Si no son comparables, el cambio no se calcula." },
  ],
  estandar: [
    { en: "ficha", fijo: true, titulo: "Ficha del indicador", texto: "Define qué se calcula y sobre qué registros. De aquí salen el formulario y la forma de leer cada archivo." },
    { en: "indicador", fijo: true, titulo: "Respuesta del indicador", texto: "Marca las opciones que suman. Las demás cuentan en la base, pero no suman." },
    { en: "cuenta", fijo: true, titulo: "Cuenta y constancia", texto: "Lee la cuenta completa y fija la definición antes de cargar datos. Si después cambia, Resultados muestra las dos cifras." },
  ],
  decisiones: [
    { en: "persona", fijo: true, titulo: "Persona que revisa", texto: "Escribe el nombre una vez. Cada decisión lo guarda con su fecha y su motivo." },
    { en: "repetido", titulo: "Registros repetidos", texto: "El mismo código aparece dos veces con respuestas distintas. Elige cuál se usa y por qué." },
    { en: "lectura", titulo: "Dato fuera del estándar", texto: "A la izquierda está lo que llegó. Acepta la propuesta o elige otro valor. Se aplica a todos los registros iguales de esa fuente." },
    { en: "resueltos", titulo: "Resueltos", texto: "El dato original se conserva. Una decisión se puede retirar aquí en cualquier momento." },
  ],
};
