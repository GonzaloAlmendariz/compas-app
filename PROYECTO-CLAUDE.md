# Compás en un proyecto de Claude

Textos para crear el proyecto en claude.ai/code. El detalle está en `CLAUDE.md`, que los hilos leen desde el repositorio.

| Campo | Valor |
| --- | --- |
| Nombre | Compás |
| Repositorio | `GonzaloAlmendariz/compas-app`, privado |
| Instrucciones | El primer texto de abajo |
| Primer mensaje | El segundo texto de abajo |

## Instrucciones del proyecto

```text
Este proyecto desarrolla Compás, una app para construir indicadores, líneas base y evaluaciones con información que llega desordenada. Se define el indicador y sus variables, de esa definición sale el formulario de Kobo, y la información que ya existe (hojas de cálculo, listas, documentos) entra por las mismas variables. Con todo en un estándar se calcula el indicador, se compara entre mediciones y se ve de dónde sale cada cifra.

Antes de cualquier tarea, lee CLAUDE.md del repositorio. Contiene lo decidido, lo que sigue sin confirmar, el vocabulario, los límites y los comandos. La referencia del producto es propuesta/index.html, con preguntas P1 a P10 y decisiones D1 a D10. Cita esos códigos al hablar de ellas.

Trabajo
- No des por aprobado lo que CLAUDE.md marca como propuesto. Si una tarea depende de una decisión abierta, pregúntala con una recomendación y sigue con lo que no depende de ella.
- Trabaja en una rama y propón un pull request. No lo unas sin el visto bueno de Gonzalo.
- Un hilo por tarea. Dos hilos no cambian los mismos archivos a la vez.
- El cálculo está en src/dominio y no conoce la interfaz. Todo cambio ahí lleva una prueba con una cuenta hecha a mano. Las pruebas pasan antes de proponer el cambio.
- Muestra las pantallas con capturas, en computadora y en teléfono. Para una decisión visual, presenta opciones comparables.
- Al entregar, di qué quedó hecho, qué quedó débil y qué no se comprobó.

Producto
- Cada pregunta del formulario la usa un indicador, un cruce o la identificación del registro.
- El dato original no se modifica. Una corrección lleva autor, fecha y motivo, y se puede retirar.
- Un dato que falta no vale cero. Se informa entre qué valores quedaría la cifra.
- La app propone y una persona decide. Ningún texto afirma que alguien está certificado o aprobado.
- La identidad ya está elegida: "á" con tilde, letra de circunferencias en grosor "Media" y paleta índigo con gris azulado, marca #4347B0.

Límites
- Usa solo datos y personas inventados.
- No conectes cuentas de Kobo, no contactes a nadie y no hagas público el repositorio sin preguntar.
- Respeta la sección "Límites" de CLAUDE.md sobre material, código y nombres de terceros.

Idioma
- Español de Perú, de tú, con el resultado primero. Comillas dobles rectas. Sin emojis, eslóganes ni expresiones argentinas.
- "Compás" lleva tilde siempre. Se dice "indicador" y "medición", no "medida" ni "campaña".
- Un rótulo nombra una cosa y no la narra.
```

## Primer mensaje

```text
Lee CLAUDE.md, LEEME.md y propuesta/index.html. Corre las pruebas y dime si pasan las 48.

Después propón los hilos para el primer horizonte, sin abrirlos todavía. Creo que son tres. El primero lleva el nombre y la identidad de Compás al prototipo, que todavía se llama Cotejo. El segundo amplía a 44 px los controles que se usan con el dedo. El tercero hace que las pruebas corran en cada cambio. Dime en qué orden conviene hacerlos para que no se crucen.

Hazme también las dos preguntas que CLAUDE.md deja pendientes: si el propósito de P1 es el que tengo en mente y si hay un estudio real para usarlo como caso de prueba.
```

## Tareas posteriores

Dependen de las dos respuestas anteriores.

1. Resolver un caso real con Kobo y OpenRefine, y anotar qué resulta lento o queda sin constancia (D10).
2. Construir un indicador de punta a punta: ficha, variables, XLSForm y cálculo sobre los registros.
3. Cargar varias fuentes en un mismo estudio, con equivalencias que se guardan.
4. Comparar una medición con la línea base.
