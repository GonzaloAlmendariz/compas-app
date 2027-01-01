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
    { en: "secciones", fijo: true, titulo: "Secciones y criterios", texto: "Una sección puede valer para todos o solo para un tipo. Al pulsar un criterio se editan sus puntos." },
    { en: "niveles", fijo: true, titulo: "Resultados", texto: "Aquí se define desde qué puntaje se obtiene cada resultado. Los cambios no afectan los puntajes hasta que los aplicas." },
    { en: "aplicar", titulo: "Cambios por aplicar", texto: "Antes de aplicar se muestra cuántas evaluaciones cambian de resultado." },
  ],
  tablero: [
    { en: "corte", fijo: true, titulo: "Última actualización", texto: "Las cifras llegan hasta los últimos archivos cargados. Actualizar datos lleva a Fuentes, donde se carga la versión nueva." },
    { en: "filtros", fijo: true, titulo: "Cómo se ven", texto: "Separa las cifras por mes, por semana o por grupo, y muestra solo una parte de los registros." },
    { en: "tarjetas", fijo: true, titulo: "Resultados", texto: "En los gráficos, la cifra principal va en grande y cambia al pulsar otra de la lista. Más abajo están las respuestas de cada pregunta." },
    { en: "propio", fijo: true, titulo: "Tablero propio", texto: "Comienza con una copia de este o en blanco. Ahí se elige qué mostrar, cómo y en qué orden, y también se presenta. Este no cambia." },
  ],
  indicador: [
    { en: "cifra", fijo: true, titulo: "Cifra y rango", texto: "El tramo lleno es el mínimo con lo ya revisado. El rayado depende de los datos por revisar, y se acorta al resolverlos." },
    { en: "efecto", fijo: true, titulo: "Efecto de cada decisión", texto: "Muestra cuánto cambiaría la cifra si una decisión hubiera sido otra. Las de mayor efecto van primero, y conviene comprobarlas antes de entregar. Más abajo está lo mismo por fuente." },
    { en: "cruce", titulo: "Resultados por cruce", texto: "La misma cuenta para cada grupo, con su base. Una base pequeña hace que la cifra cambie mucho con un solo caso." },
  ],
  informes: [
    { en: "etapas", fijo: true, titulo: "Informes por etapa", texto: "El plan y el manual se arman antes de recoger datos, y el avance, mientras llegan. Los demás usan los resultados." },
    { en: "previa", titulo: "Vista previa", texto: "Las cifras, los gráficos y sus límites salen del cálculo. Lo marcado como pendiente lo escribe el equipo." },
    { en: "textos", titulo: "Textos del equipo", texto: "La interpretación de los resultados. Una cifra insertada con \"Insertar cifra u oración\" se actualiza sola si cambian los datos." },
    { en: "contenido", titulo: "Contenido", texto: "Partes opcionales: recomendaciones, preguntas de evaluación, valores de referencia, mapas y fotos. La selección de los casos decide si el informe lleva intervalos de confianza." },
    { en: "formato", titulo: "Formato", texto: "Los indicadores y las partes que van, la portada, y el color y el logo de la organización. Los límites de cada cifra no se pueden quitar." },
    { en: "descarga", titulo: "Descarga", texto: "Compás recuerda con qué datos se hizo cada archivo y avisa cuando queda desactualizado." },
  ],
  formulario: [
    { en: "tipos", titulo: "Tipos de pregunta", texto: "Pulsa uno o arrástralo a su lugar. Índice muestra las preguntas en orden y lleva a cualquiera." },
    { en: "planilla", fijo: true, titulo: "Formulario", texto: "Se ve como lo leerá quien responde. Al pulsar una pregunta se cambian su texto y sus respuestas ahí mismo." },
    { en: "ajustes", fijo: true, titulo: "Ajustes", texto: "Con una pregunta elegida, dice si es obligatoria, cuándo se muestra y qué valores admite. Sin ninguna, resume el formulario." },
    { en: "modos", fijo: true, titulo: "Prueba y archivo", texto: "En Probar se llena el formulario sin guardar nada. Publicar lleva a los pasos para compartirlo con un código QR." },
  ],
  bases: [
    { en: "mapa", fijo: true, titulo: "Bases relacionadas", texto: "A la izquierda están los registros del estudio. Cada base se une a ellos por un código, y se ve cuántos encontraron su par." },
    { en: "relacionada", titulo: "Base", texto: "Qué falta encontrar, qué preguntas trae y de qué archivo sale. Sus preguntas también sirven para los indicadores y para comparar grupos." },
    { en: "nueva", fijo: true, titulo: "Relacionar otra base", texto: "Elige el archivo. Compás propone la columna que une las dos bases y nada cambia hasta que la aceptas." },
  ],
  informesFicha: [
    { en: "previa", fijo: true, titulo: "Vista previa", texto: "Las cifras y los gráficos salen del cálculo. Lo señalado como pendiente lo escribe el equipo." },
    { en: "descarga", fijo: true, titulo: "Alcance y descarga", texto: "El informe reúne las evaluaciones del periodo y de los filtros puestos en Resultados." },
    { en: "textos", fijo: true, titulo: "Textos del equipo", texto: "La interpretación de los resultados. Una cifra insertada se actualiza sola si cambian los datos." },
  ],
  comparacion: [
    { en: "comparacion", fijo: true, titulo: "Comparación entre mediciones", texto: "Antes del cambio se revisa si las dos mediciones preguntaron lo mismo. Si no son comparables, el cambio no se calcula." },
    { en: "mismos", titulo: "Mismos casos", texto: "Lo que cambió en cada caso que está en las dos mediciones, y cuánto cambia la cifra si solo se cuentan ellos." },
    { en: "perdidos", titulo: "Casos perdidos", texto: "Los que no llegaron a la segunda medición. Si un grupo pierde más que el otro, la comparación entre ambos es más débil." },
    { en: "parecido", titulo: "Grupos al inicio", texto: "Qué tan parecidos eran los grupos antes. Una diferencia grande al inicio también puede explicar la del final." },
  ],
  fuentes: [
    { en: "cargar", fijo: true, titulo: "Archivos con datos", texto: "Entran varios a la vez, de Kobo, Excel o LibreOffice. Compás propone qué columna responde cada pregunta y no carga nada hasta que lo aceptas." },
    { en: "previstas", fijo: true, titulo: "Fuentes previstas", texto: "La lista de quienes deben entregar datos. A cada uno se le envía una página o una plantilla con sus preguntas, y aquí se ve quién falta." },
    { en: "fuente", titulo: "Fuente cargada", texto: "Al actualizarla con una versión nueva del archivo se muestran las diferencias y se conservan las decisiones." },
    { en: "preguntas", titulo: "Columnas y preguntas", texto: "Indica si la pregunta de esta fuente equivale a la del estándar. De esa respuesta depende que dos mediciones se puedan comparar." },
  ],
  entrega: [
    { en: "pide", fijo: true, titulo: "Datos que se piden", texto: "Las preguntas y sus respuestas posibles. Si todavía no tienes una hoja, la plantilla trae estas columnas." },
    { en: "archivo", fijo: true, titulo: "Archivo", texto: "Elige tu hoja como la tienes. Las columnas se emparejan con las preguntas y puedes corregirlo antes de cargar." },
    { en: "devolver", fijo: true, titulo: "Devolución", texto: "Descarga el archivo de entrega y envíalo a quien te pidió la información. Los datos por revisar que no conozcas pueden quedar pendientes." },
  ],
  estandar: [
    { en: "variables", fijo: true, titulo: "Mapa", texto: "Cada flecha va de una pregunta al indicador que la usa. Para unirlos, arrastra el punto de la pregunta hasta el indicador. El fondo se arrastra para ver el resto." },
    { en: "indicadores", fijo: true, titulo: "Indicadores", texto: "Este botón abre una ventana donde eliges una pregunta y qué se calcula. En el mapa, cada tarjeta muestra las respuestas que cuentan y su cifra." },
    { en: "detalle", fijo: true, titulo: "Detalle", texto: "Aquí se edita lo que elijas. Sin nada elegido, muestra el estudio, lo que falta completar y la constancia de la definición." },
  ],
  decisiones: [
    { en: "persona", fijo: true, titulo: "Persona que revisa", texto: "Escribe el nombre una vez. Cada decisión lo guarda con su fecha y su motivo." },
    { en: "repetido", titulo: "Registros repetidos", texto: "El mismo código aparece dos veces con respuestas distintas. Elige cuál se usa y por qué." },
    { en: "lectura", titulo: "Dato fuera del estándar", texto: "A la izquierda está lo que llegó. Acepta la propuesta o elige otro valor. Se aplica a todos los registros que llegaron igual, y se puede decidir por separado." },
    { en: "resueltos", titulo: "Resueltos", texto: "El dato original se conserva. Una decisión se puede retirar aquí en cualquier momento." },
  ],
};
