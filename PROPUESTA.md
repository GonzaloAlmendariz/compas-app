# Compás: propuesta de desarrollo

30 dic 2026. Elaborada con el criterio para apps web, a partir de una revisión del prototipo en Chrome y de una comparación con otras apps.

## Resumen

Compás es el nombre definitivo del prototipo que hasta hoy se llamaba "Cotejo". El nombre alude al paso del desorden al orden: registros de Kobo que llegan con vacíos, repetidos y valores fuera de rango, y salen como evaluaciones revisadas con su cuenta a la vista.

El cálculo está resuelto y probado, y la interfaz es ordenada. Para estar al nivel de las demás apps le faltan cuatro cosas:

1. Una identidad propia. Con el nombre tapado, hoy no se reconoce.
2. La base del proyecto: repositorio, integración continua y comprobaciones que corren solas.
3. Las piezas de uso que comparten las demás apps: buscador, atajos, tema oscuro, límite de error y memoria del lugar.
4. El acabado en teléfono y tableta, donde la revisión encontró la mayor parte de las fallas.

La propuesta ordena ese trabajo en cinco etapas. Antes de empezar hay cinco decisiones que te corresponden.

## Punto de partida

El prototipo tiene cinco pantallas (Resultados, Por revisar, Regiones, Ficha y Archivo) y un reporte por persona. Corre en el navegador, sin servidor, y se entrega como un solo archivo HTML.

Hoy se comprobó lo siguiente, en una copia temporal y sin cambiar nada del proyecto:

- `npm ci`, `npm run construir` y `npm run probar` terminan bien. Pasan las 48 pruebas.
- Las cinco pantallas, el panel de detalle, el recorrido de ayuda y el reporte abren en Chrome sin errores de consola, en 1440 × 900, 1024 × 600 y 360 × 780.
- Recargar y volver atrás conservan la pantalla y el panel abierto.
- El reporte se imprime en dos hojas A4, sin cortes.
- `scripts/revisar-navegador.mjs` se ejecutó por primera vez, sobre 6 vistas y 5 tamaños. Encontró 173 fallas: 162 controles menores de 44 px con el dedo (65 en 360 px y 97 en 820 px), 10 avisos de contraste que son un falso positivo y 1 pantalla sin título.

## Comparación con las demás apps

La columna central resume lo que comparten al menos tres de las cuatro.

| Aspecto | Demás apps | Compás hoy |
| --- | --- | --- |
| Repositorio | Git con remoto en GitHub en las cuatro. Pruebas en integración continua en tres | Sin repositorio |
| Construcción | React 19 con Vite | React 19 con un guion de esbuild, sin servidor de desarrollo |
| Pruebas del dominio | Más de 100 archivos en las más grandes | 3 archivos y 48 pruebas, suficientes para su tamaño |
| Comprobación en navegador | Varios guiones | Un guion, que no se había ejecutado |
| Comprobación de estilo | En las cuatro | Ninguna. `reporte.css` tiene más de 30 colores escritos a mano |
| Identidad | `identity.json` compilado a tokens. Logo e icono propios en las cuatro | `tokens.css`, logo genérico y sin icono de página |
| Tema oscuro | En las cuatro | No tiene |
| Buscador con Ctrl K y atajos | En las cuatro | No tiene |
| Deshacer y estados vacíos | En las cuatro | Los tiene |
| Direcciones propias | En tres | Las tiene, sin filtros ni orden |
| Página de muestra de piezas | En tres | No tiene |
| Límite de error | En tres | No tiene |
| Instalación | Electron en las cuatro y app instalable en tres | Un archivo HTML |
| Reglas para Claude | `CLAUDE.md` en tres | `LEEME.md` y `PROMPT.md` |
| Recorrido guiado | Solo una tiene uno de primer uso | Lo tiene en Resultados y Ficha |

Ninguna de las cuatro usa linter, formateador ni ganchos de pre-commit, así que no se proponen.

## Hallazgos de la revisión

| Gravedad | Pantalla | Hallazgo | Principio |
| --- | --- | --- | --- |
| Alta | Todas | Con el nombre tapado, la app no se reconoce: color sobrio, letra neutra y un logo que no remite a nada | V1 |
| Alta | Todas, en teléfono y tableta | 162 controles miden menos de 44 px con el dedo: nombres de fila, encabezados de orden, la marca y los botones del recorrido | I12 |
| Alta | Recorrido de ayuda | "Siguiente" y el botón de cierre tienen el aspecto por defecto del navegador. El globo tapa el buscador y el encabezado de la tabla | I2, A4 |
| Alta | Barra inferior del teléfono | "Por revisar" ocupa dos líneas y su icono queda más arriba que los otros cuatro | O4, O5 |
| Media | Resultados, a 1024 px con panel y a 360 px | La fila de cifras se corta ("Req", "4 I") sin indicar que sigue | O8 |
| Media | Todas | Cada pantalla usa un ancho y una alineación distintos. Ficha deja vacía la mitad derecha a 1440 px | O1, O6 |
| Media | Resultados | Los filtros y el orden se pierden al recargar y no están en la dirección | I9 |
| Media | Todas | Un error en una pantalla deja la app en blanco, porque no hay límite de error | I7 |
| Media | Resultados, en teléfono con panel | La pantalla queda sin título de primer nivel | I12 |
| Baja | Archivo | "Elegir archivo de Kobo" ocupa dos líneas a 1440 px | O5 |
| Baja | Reporte | El resultado usa el color de marca y no lleva icono, a diferencia de la lista | V3 |
| Baja | Regla de puntaje | El rótulo de cada mínimo está dentro de su marca, por lo que la comprobación de contraste lo mide mal. En pantalla se lee bien | C1 |
| Baja | Todas | Sin icono de página | V1 |

## Decisiones previas

Las tres primeras cambian el producto. Las demás tienen un valor recomendado y se pueden ajustar después.

| Decisión | Recomendación | Motivo |
| --- | --- | --- |
| Personas y lugar de los datos | Una persona o un equipo que trabaja en un mismo equipo, con los datos en el navegador y sin servidor | Los datos personales no salen del equipo. Si varias personas deben corregir los mismos registros desde equipos distintos, hace falta un servidor y cambia la arquitectura |
| Rasgo de identidad | Marcas que se alinean, descrito en la sección siguiente | Informa el avance de la revisión y expresa el sentido del nombre |
| Repositorio | Git local desde la primera etapa y un repositorio privado en GitHub cuando lo autorices | Es la base de las demás apps. Crear el remoto es una acción que no haré sin tu respuesta |
| Lenguaje | TypeScript estricto en `dominio/` y `datos/` | La ficha es una estructura anidada que se edita en pantalla. Otras apps ya lo usan, y hoy el código es pequeño |
| Forma de entrega | Conservar el archivo único y añadir la versión instalable. Electron queda para después | El archivo único permite enviar la app sin instalar nada, y es su ventaja frente a las demás |

Siguen abiertas las dudas del `LEEME.md` sobre las reglas del cálculo: los términos de referencia, las respuestas vacías y las personas con dos tipos de producción. No impiden las cuatro primeras etapas.

## Propuesta

### Identidad

El nombre se escribirá "Compás" en la interfaz, el título y los documentos, y `compas` en los identificadores. El trabajo guardado con la clave `cotejo.trabajo` se convertirá al abrir la app.

Rasgo propuesto: cada evaluación se representa con una marca corta sobre una línea. La marca de una evaluación con datos por revisar queda fuera de la línea y vuelve a ella cuando el dato se corrige o se confirma. Se usará en tres lugares:

- El logo, con una marca fuera de la línea.
- El contador de "Por revisar", que mostrará el avance ("8 de 12 resueltos").
- La vista previa de una carga, que hoy anuncia en texto los registros nuevos, distintos e iguales.

El resto de la app seguirá sobrio. La regla de puntaje se mantendrá como forma principal del dato. Se descartó dibujar el puntaje como un arco de compás, porque una barra se compara mejor dentro de una tabla.

Antes de aplicarlo prepararé tres bocetos del logo y del rasgo, con dos opciones de letra, para que elijas. La identidad aprobada quedará en `identidad.json` y de ahí se generarán los tokens.

### Estructura

- La app seguirá siendo híbrida, con una composición para computadora y otra para teléfono. Configurar la ficha y cargar archivos se hará en computadora. Consultar un resultado, también en teléfono.
- La construcción pasará a Vite, con servidor de desarrollo. El archivo único seguirá generándose en cada construcción.
- El guardado pasará de `localStorage` a IndexedDB, que retira el límite actual de unos 7000 registros. La copia descargada conservará su formato.
- Todas las pantallas compartirán un mismo marco: ancho máximo, márgenes y altura del encabezado.

### Experiencia

- Buscador con Ctrl K o ⌘ K, que encontrará personas por nombre o código, pantallas y acciones.
- Atajos para las acciones diarias, con una hoja que los lista.
- Filtros, orden y panel en la dirección, para que se conserven al recargar y al compartir un enlace.
- Límite de error por pantalla, con la causa, lo que quedó guardado y "Reintentar".
- Tema oscuro, cuando las pantallas ya no cambien de forma.
- Recorrido de ayuda con las piezas de la app, y un tercer recorrido en "Por revisar".

### Comprobación

- `npm run revisar` ejecutará la revisión en Chrome y en WebKit sobre todas las pantallas y sus estados. Partirá de las 173 fallas actuales y el número solo podrá bajar.
- Una prueba de estilo fallará ante un color o una medida fuera de los tokens.
- La integración continua correrá pruebas, construcción y prueba de estilo en cada cambio.
- Una página de muestra reunirá las piezas con todos sus estados.

### Documentos

`CLAUDE.md` reunirá las reglas de trabajo, los límites del `LEEME.md` y el tipo de app. Se añadirán un glosario con los términos que no se usan y un registro de decisiones.

## Etapas

| Etapa | Contenido | Resultado |
| --- | --- | --- |
| 1. Base del proyecto | Git, cambio de nombre con conversión del trabajo guardado, Vite, `CLAUDE.md`, integración continua y revisión en navegador como comando | Las 48 pruebas y la revisión corren con un comando y en cada cambio |
| 2. Identidad | Bocetos, elección, `identidad.json`, tokens generados, logo, icono, rasgo, página de muestra y prueba de estilo | Con el nombre tapado, la app se reconoce. Ningún valor queda escrito a mano |
| 3. Hallazgos | Marco común, controles de 44 px, barra inferior, fila de cifras, recorrido y reporte | La revisión termina sin fallas en los cinco tamaños |
| 4. Piezas de uso | Buscador, atajos, dirección con filtros, límite de error, IndexedDB, TypeScript en dominio y datos, tema oscuro | Una tarea completa se hace sin ratón, y recargar conserva el lugar |
| 5. Validación | Exportación de una cuenta de Kobo de prueba, ficha real, Safari, Windows y un teléfono real | Las reglas del cálculo quedan contrastadas y el informe dice qué se probó en cada equipo |

La identidad va antes que los hallazgos porque cambia las piezas, y corregirlas dos veces sería trabajo perdido. La etapa 5 necesita tu autorización para usar una cuenta de Kobo y los términos de referencia.

## Fuera de la propuesta

Estos puntos del `LEEME.md` siguen pendientes y se propondrán al terminar: varias fichas con una por región, historial de una persona entre años, preguntas de opción múltiple y grupos repetibles, clave para la copia descargada, conexión con la API de Kobo y versión de escritorio con Electron.

## Sin comprobar

- Safari, Windows y un teléfono real. La revisión se hizo en Chrome, con tamaños simulados.
- El arrastre de archivos y las descargas en un navegador real.
- Una exportación verdadera de Kobo y una ficha en uso.
- La tarea completa con teclado. Se comprobó el orden del foco en Resultados, no el resto.

## Límites vigentes

Se mantienen los del `LEEME.md`: solo datos inventados, ningún nombre ni logo de instituciones, nada tomado de otros proyectos ni de propuestas de terceros, ningún envío ni contacto sin tu indicación, y ningún texto que afirme que alguien está certificado o aprobado.
