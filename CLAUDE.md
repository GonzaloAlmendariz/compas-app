# Compás: indicaciones para continuar el proyecto

Escrito el 30 dic 2026. Reemplaza a `PROMPT.md` y a `PROPUESTA.md`, que quedan como antecedente. Si algo se contradice, vale este archivo, y sobre este, lo que diga Gonzalo en el chat.

## Qué es Compás

Compás ayuda a las instituciones a organizar cómo registran su información, para que lo que llega de muchas personas y en distintos formatos se relacione y dé resultados claros y al día. Es una app para definir una medición, estandarizarla mediante la construcción de formularios y calcular sus resultados. Sirve para seguir una meta, conocer el perfil de un grupo, hacer una encuesta de satisfacción, una línea base o una evaluación con ficha. Son ejemplos: cada persona define sus variables y sus cálculos, y la meta es opcional.

1. Se escriben las preguntas: qué se va a registrar y qué respuestas admite cada una.
2. Se definen los indicadores que hagan falta, con su regla y, si corresponde, su meta. Pueden definirse al final, o no haber ninguno.
3. De las preguntas sale el formulario de Kobo, con sus validaciones y cálculos, y las personas registran todas de la misma forma.
4. Se relacionan las otras bases que ya existen o siguen llegando en Excel. Los documentos se transcriben con el formulario.
5. Se muestran los resultados, por pregunta y por indicador, hasta la última actualización, y de dónde sale cada cifra.
6. Se entregan reportes, presentaciones y Excel.

Gonzalo lo precisó el 31 dic 2026: "los indicadores son después de las variables". Quien hace una encuesta de satisfacción sencilla puede poner solo sus preguntas y calcular al final. También puede no saber qué es Kobo, así que la app lo explica donde aparece.

Gonzalo precisó el 31 dic 2026 que el formulario va antes de mostrar el avance. Una institución que ya tiene archivos empieza por ellos, pasa a relacionar sus bases y ver el avance (pasos 4 y 5), y después arma su formulario. Es una segunda entrada, no el camino principal.

Kobo es el mecanismo que Compás propone para estandarizar el registro. El formulario nace de las preguntas y de los indicadores que las usan, y lleva dentro sus validaciones y sus cálculos. Lo pidió Gonzalo el 31 dic 2026. El propósito completo está en la sección Propósito de `propuesta/index.html`.

El punto de partida fue la evaluación de productores con una ficha. Gonzalo pidió ir más allá de ese caso. La idea central, en sus palabras, es que Kobo permita formularios que luego permitan estandarizar la información.

"Compás" lleva tilde siempre. Alude al paso del desorden al orden.

## Qué hay en el repositorio

| Ruta | Contenido |
| --- | --- |
| `propuesta/index.html` | Propuesta definitiva de app, con dos archivos aparte para la sección Núcleo. Es la referencia principal: preguntas P1 a P10, casos, recorrido, pantallas, fluidez, identidad, horizontes y decisiones D1 a D12 |
| `propuesta/nucleo.css`, `propuesta/nucleo.js` | Pieza de la sección Núcleo: un indicador desde la ficha hasta la entrega, con XLSForm y Excel descargables. Su cálculo no conoce la página y se prueba en `pruebas/nucleo-propuesta.test.mjs` |
| `propuesta/letra.py`, `propuesta/paletas.py` | Generadores de la letra del nombre y de las paletas |
| `src/`, `pruebas/`, `scripts/`, `publicado/`, `ejemplo/` | App que funciona: estudio con preguntas e indicadores, con registro continuo o con mediciones (`src/dominio/medicion`, `src/modulos/medicion`), y evaluación con ficha |
| `LEEME.md` | Reglas del cálculo, decisiones técnicas, lo que falta probar y los límites del prototipo |
| `PROYECTO-CLAUDE.md` | Instrucciones y primer mensaje para el proyecto de Claude |
| `escritorio/` | Programa de Mac y Windows que abre la misma app, con sus archivos `.compas` y su recorrido de prueba |
| `letra-pluma/` | Letra manuscrita reservada para otra app. No se usa en Compás |

La propuesta también es un artefacto privado de Gonzalo: https://claude.ai/artifact/3DvgEjKFMYWhULb3MLEb7J. Se actualiza desde `propuesta/index.html`, `nucleo.css` y `nucleo.js`, si el entorno tiene acceso a sus artefactos. Antes de hacerlo se lee la versión en línea, porque ahí puede haber comentarios suyos.

## Decidido por Gonzalo

- El nombre es "Compás".
- El propósito es ayudar a las instituciones a organizar cómo registran su información (D1, 31 dic 2026). La frase del inicio de este archivo es la vigente. El centro es sistematizar la entrada de información. Seguir indicadores hacia una meta, mes a mes, es un uso entre varios, junto con la demografía de un grupo o una encuesta de satisfacción (D8). La línea base queda como un uso más.
- Los usos que se nombran son ejemplos, no modos ni presets, "porque el usuario define sus cálculos y sus variables" (31 dic 2026). Ninguna pantalla debe limitar a esos usos ni exigir una meta.
- El problema de origen es sobre todo una misma plantilla mal llenada por muchas personas. Los formatos distintos son el segundo problema.
- "Al día" puede ser hasta la última actualización, con un botón, mientras todo sea local.
- Un estudio empieza por sus preguntas o variables, y los indicadores vienen después (31 dic 2026). Reemplaza a "Compás parte del indicador". Kobo es la forma común de registrar. Evaluar con ficha es un caso, no el propósito.
- Quien arma el sistema y quien coordina el registro son la misma persona (P3 y D12, 31 dic 2026). No hay dos modos ni dos menús.
- La organización sigue por dos caminos que valen a la vez (D12, 31 dic 2026). Con los archivos, como un Excel con fórmulas, hace sus propios reportes sin Compás. Con la app ajusta un indicador o los requisitos de una pregunta, ve qué cambia y obtiene reportes, tablero y presentaciones listos.
- Compás es una app para computadora, Mac y PC (31 dic 2026). No se diseña ni se revisa para el teléfono, y lo que ya funciona ahí se queda.
- La app debe ser intuitiva y todo lo que muestra, entendible para esa organización.
- Cada institución define su paleta y su identidad para los reportes y presentaciones. Puede ser cualquier institución.
- Para lo anterior faltan el Excel con fórmulas en la evaluación con ficha, varias fichas en un mismo estudio, la paleta completa (hoy se admite un color y el logo) y un tablero que reúna los resultados.
- La app sirve para estudios complejos y también para encuestas muy sencillas, de alguien que no sabe qué es un XLSForm ni hace presentaciones (1 ene 2027). Las respuestas de un código QR se reciben en Kobo, publicado desde Compás con la cuenta de la institución. Es la única salida a internet del programa.
- Por lo demás, por ahora todo es local, sin servidor ni cuentas propias (D2, 31 dic 2026). Compás debe permitir el trabajo en equipo, con control de cambios y solicitudes. Una solicitud es un cambio que una persona propone y otra acepta o rechaza. Esa lectura y la forma en que circulan entre copias locales faltan confirmarse con el diseño.
- La letra del nombre se construye con circunferencias exactas, en grosor "Media", con la "á" en el color de marca.
- El logo es la "á" con tilde.
- La paleta es "Índigo y gris azulado", con marca `#4347B0`.
- La identidad debe verse moderna. Descartó la letra manuscrita y las figuras que parecen un polígono encima de otro.
- La investigación de mercado se integra a la propuesta definitiva (30 dic 2026). De ahí salió la línea base como caso principal, que D8 reemplazó el 31 dic 2026. Informe: https://claude.ai/artifact/SDzEpHy6jGmgJTupJg7dZ3
- Compás no copia a Opti' ni a otra herramienta. Debe aportar algo innovador y útil para la investigación y la evaluación de impacto. Lo que existe sirve de referencia para no repetirlo.
- Aprobó la propuesta y pidió empezar a implementarla (30 dic 2026). Las decisiones todavía abiertas se trabajan con su recomendación.
- Los resultados se deben poder repetir, comparar y verificar. Una función entra si ayuda a definir, estandarizar, calcular o verificar una medición.
- Los tres casos: línea base y cierre, evaluación de impacto y evaluación con ficha. El indicador compuesto, el seguimiento de actividades, el padrón y la revisión de documentos pasan a ser partes.
- Las funciones por versión y lo que queda fuera, en la sección Horizontes. Fuera: recolección propia, tamaño de muestra, efecto causal, codificación de entrevistas, informe con inteligencia artificial y control diario de campo.
- Lo que depende de cada estudio se elige en el estudio, con una interfaz generalista (31 dic 2026). Por ejemplo, si "No sabe" cuenta como respuesta o como dato que falta.
- El formulario lleva datos de control aunque ningún indicador los use, y un formulario traído de Kobo conserva todas sus preguntas (31 dic 2026).
- Los informes pueden ir en inglés. Los textos salen de la versión en inglés del XLSForm o se escriben en el constructor (31 dic 2026).
- El aporte propio (D11) son tres funciones: el efecto de cada decisión en la cifra, la definición fijada antes de los datos y la comparación comprobada entre mediciones y grupos. Compás no estima el efecto causal. Que sean nuevas y útiles sigue siendo una hipótesis por contrastar.

## Propuesto y sin confirmar

No presentes nada de esta lista como aprobado.

- Dos aportes más, sugeridos por la investigación: la reconstrucción de la línea base y el expediente verificable.
- El precio (P9), sin evidencia todavía.
- El recorrido: Estándar, Fuentes, Revisión, Base, Resultados y Entregas, con Inicio y Panorama (D4).
- El efecto del propósito nuevo en una decisión aprobada, que sigue vigente hasta que Gonzalo la cambie:
  - D11: se recomienda que las tres funciones queden como apoyo. La diferencia se busca en el paso del registro desordenado al formulario de Kobo.
- La diferencia con otras herramientas es una hipótesis. No se probó ninguna, y Opti' ya parte del indicador y muestra un cálculo dentro del formulario.
- Las partes de la app que sirven, apoyan o podrían sobrar, en la sección Propósito. No se quita ninguna sin que él lo decida.
- Los contenedores y las piezas de la sección Identidad. Los pidió, pero no ha dicho si le convencen.
- El trazo más grueso del icono por debajo de 24 px (D3).

## Vocabulario

| Término | Significado |
| --- | --- |
| Estudio | Un trabajo completo, guardado en un expediente |
| Medición | Cada momento del estudio: línea base, seguimiento o cierre. No se usa "campaña" |
| Base relacionada | Otra base con preguntas distintas, como una lista de personas, que se une a los registros por un código |
| Registro continuo | Estudio cuyos registros siguen llegando, sin mediciones separadas |
| Tablero | Pantalla con todos los indicadores, y las preguntas que no tienen uno, hasta la última actualización |
| Indicador | Lo que se calcula, con su ficha: cuenta, unidad, cruces y meta. No se usa "medida" |
| Estándar | Indicadores, variables, catálogos y reglas, con variantes por territorio o tipo de caso |
| Registro | Una fila de la base: un hogar, una escuela, un taller |
| Levantamiento, transcripción, carga de archivos | Las tres entradas de información |
| Por revisar | Un dato que no se puede interpretar todavía |

## Reglas del producto

1. Una pregunta puede ir en el formulario por sí sola: sus resultados se muestran por pregunta. La app dice cuáles no tienen un indicador y ofrece calcularlo o quitarlas. Nunca exige uno.
2. El dato original no se modifica. Una corrección es una capa con autor, fecha y motivo, y se puede retirar.
3. Un dato que falta no vale cero. Se informa entre qué valores quedaría la cifra.
4. Cada cifra muestra su cuenta y su base.
5. La app propone y una persona decide. Ningún texto afirma que alguien está certificado o aprobado.
6. Una equivalencia resuelta una vez, como "hervida" y "hierve", se guarda y se propone en la fuente siguiente.

## Límites

- Usa solo datos y personas inventados.
- No reutilices texto, tablas ni diseño de propuestas de terceros.
- No uses código, diseño, nombre ni datos de otros proyectos.
- No pongas nombres ni logos de instituciones reales en la app ni en la propuesta, salvo las herramientas que se citan como referencia.
- No conectes cuentas de Kobo ni envíes nada a nadie sin preguntar. Antes de ofrecer la app a alguien, se consulta con Gonzalo.
- El repositorio es público. Ningún archivo, commit, pull request ni comentario nombra a terceros, salvo las herramientas citadas como referencia. Los detalles están en la memoria del proyecto de Claude.

## Herramientas parecidas

Se buscaron el 30 dic 2026 en sus páginas oficiales, sin usarlas. El detalle y los enlaces están en P10.

- Survey Designer, del Programa Mundial de Alimentos, arma formularios de Kobo desde los indicadores de su catálogo.
- ActivityInfo y TolaData guardan datos y siguen indicadores en línea.
- OpenRefine limpia hojas desordenadas en el equipo.

Después se añadieron seis:

- Opti' (myoptibot.com) también parte del indicador. Arma el cuestionario desde los indicadores, lo envía a Kobo y guarda correcciones reversibles.
- Kpi9 (kpi9.com) sigue indicadores, tiene contacto en Perú y un generador guiado de XLSForm.
- ImpactMEL liga campos a indicadores y se conecta con Kobo.
- iefieldkit (Stata, Banco Mundial) revisa formularios, resuelve duplicados y armoniza y une bases para evaluaciones de impacto.
- DataSure (IPA), gratuito y local, controla la calidad de una encuesta mientras se recoge.
- Rmonize (R) armoniza datos de estudios ya hechos.

Hay herramientas que parten del indicador y otras que unen bases. En lo revisado no consta una que haga las dos cosas y mida cuánto cambia un resultado con cada decisión de orden. No afirmes que es la primera ni que ninguna va del indicador a la cifra.

## Desarrollo

Requiere Node 22 o posterior.

```bash
npm ci
npm run construir   # genera publicado/app.html
npm run probar      # deben pasar todas
npm run revisar     # pantallas en Chromium, sin fallas
```

- El cálculo está en `src/dominio/` y no conoce la interfaz. Todo cambio ahí lleva una prueba con una cuenta hecha a mano.
- Los colores y las medidas salen de `src/estilos/tokens.css`.
- `npm run revisar` revisa todas las pantallas en Chromium, en tres tamaños de computadora. Una pantalla nueva se añade a su lista `TODAS`.
- Todo botón, tarjeta o fila sigue "Orden de botones y contenedores" de `LEEME.md`. Antes de crear una clase se usan `.botones`, `.par`, `.con-acciones` y `.frase`. `npm run revisar` mide la alineación y falla si algo queda en mosaico.
- Después de medir, mira la captura completa de cada pantalla que cambió, en la ventana de la app. Gonzalo señaló la falta de orden y simetría como el problema que más se repite (1 ene 2027).
- Falta probar en Safari, en Windows y con una exportación verdadera de Kobo.

## Por dónde empezar

1. Lee este archivo y `LEEME.md`, y abre `propuesta/index.html` y `publicado/app.html` en un navegador.
2. Corre las pruebas.
3. Pregunta a Gonzalo si hay un estudio real, aunque sea pequeño, para usarlo como caso de prueba.
4. Mientras responde, avanza con el primer horizonte, que no depende de esa respuesta: el nombre y la identidad en el prototipo y las comprobaciones automáticas en cada cambio.
5. Antes de construir el editor del estándar, resuelve el caso real con Kobo y OpenRefine, con las demás herramientas como referencia (D10). Lo que resulte lento o quede sin constancia es lo que Compás debe construir.

Para el editor, el orden es: preguntas, indicadores que las usan, formulario XLSForm que resulta y cálculo sobre los registros. La sección Núcleo de la propuesta todavía muestra el orden anterior, que empieza por la ficha del indicador. Una primera versión con un solo indicador, dos fuentes de formato distinto y entrega de ficha, base y libro de códigos vale más que el editor completo sin cálculo.

## Forma de trabajo con Gonzalo

- Escribe en español de Perú, de tú, con el resultado primero. Usa comillas dobles rectas. No uses emojis, eslóganes ni expresiones argentinas.
- Un rótulo nombra una cosa y no la narra. Los títulos y botones usan términos del oficio.
- Usa los skills `criterio-app-web` y `criterio-redaccion` si están disponibles.
- Gonzalo decide mirando. Muéstrale opciones comparables o una pantalla que funcione, no una descripción.
- Una corrección suya se aplica a todos los casos iguales, no solo al que señaló.
- Di qué quedó hecho, qué quedó débil y qué no se comprobó.
- En el proyecto de Claude, trabaja en una rama y propón un pull request. En una sesión local, guarda cambios en el repositorio cuando él lo pida.
