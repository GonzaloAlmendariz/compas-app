# Compás

App para definir una medición, estandarizarla con un formulario de Kobo y calcular sus resultados. Cada persona define sus variables y sus cálculos, y la meta es opcional. No se elige un tipo de estudio al empezar.

- **Estudio con indicadores**. Va de la definición de los indicadores al tablero y al expediente que se entrega. Los registros siguen llegando y se ven por semana, mes, trimestre o año, o van en mediciones separadas, como línea base y cierre.
- **Evaluación con ficha**. Calcula un puntaje por persona con pesos, criterios críticos y datos por revisar. Se abre al pie del menú.

Hay cuatro ejemplos: talleres con registro continuo (`?ejemplo=talleres`), una encuesta de satisfacción sin indicadores (`?ejemplo=satisfaccion`), asistencias relacionadas con una lista de personas (`?ejemplo=asistencias`) y agua segura con línea base y cierre (`?ejemplo=agua`). Todos están también en Estudios, que es donde abre la app si el navegador no tiene nada guardado.

La app calcula y una persona decide: ningún texto afirma que alguien esté certificado. Todas las personas, regiones y criterios de ejemplo son inventados.

## Estudio

Un estudio puede tener solo preguntas. Los indicadores se definen antes o después, y sin ninguno el formulario, los registros, los resultados por pregunta, los informes, los tabulados y el expediente funcionan igual.

Informes por pregunta (`dominio/medicion/informe-preguntas.js`, `datos/preguntas-informe.js`): sin indicadores, el informe, el resumen, la presentación y la página muestran cada pregunta con su resultado principal, sus respuestas y los cruces. Con indicadores, las preguntas que ninguno usa van en la parte "Preguntas sin indicador", que se puede quitar. El equipo elige qué preguntas incluye y puede comentar cada una. Entre dos mediciones se muestran las dos cifras y no se calcula el cambio, porque la app no comprobó que se puedan comparar. La presentación lleva los cruces si caben en 24 láminas. La tabla de seguimiento y las fichas son solo de indicadores.

| Pantalla | Tarea |
| --- | --- |
| Estudios | Portada: comenzar un estudio desde preguntas o desde un archivo, seguir con otro de este navegador o abrir un ejemplo. "Crear estudio" (`modulos/medicion/guia.jsx`, `dominio/medicion/comienzo.js`) pide el nombre, qué ocupa cada registro y su plural, añade la fecha del registro y abre Preguntas. `modulos/medicion/kobo.jsx` explica qué es Kobo a quien no lo conoce |
| Inicio | Los seis pasos del estudio, con el que sigue señalado (`dominio/medicion/camino.js`). Lo que falta atender, en orden: estándar incompleto, fuentes vencidas, datos por revisar, preguntas sin confirmar y archivos desactualizados. Cifra de cada indicador por medición y frente a su meta. Sin registros todavía, el formulario de Kobo, la carga y los demás indicadores. Copia del estudio en un archivo |
| Preguntas | Preguntas y secciones, que se ordenan arrastrando o con botones, y las condiciones que las abren. El índice marca lo que lleva cada pregunta, se filtra por esa marca y también ordena, arrastrando o con Alt y las flechas. "Condiciones" muestra en un mapa qué respuesta abre cada pregunta o sección, con listas, cálculos y reglas: se arrastra de una pregunta a otra para crear la condición y se pulsa una flecha para cambiarla. Observaciones sobre las preguntas. "Elegir varias" cambia juntas la sección, una respuesta o el cruce, o las retira. Preguntas por cada integrante. Reglas de coherencia, datos de control e idiomas. Prueba de llenado con el efecto del registro en cada indicador. Lee un XLSForm que ya existe, un cuestionario en Word o su texto pegado. Descarga el XLSForm y el cuestionario en Word. En "Probar" se llena el formulario por secciones o todo seguido. Se ve cuánto falta en cada una y por qué no aparece una pregunta, y "Siguiente" no avanza con una obligatoria vacía o una regla sin cumplir. Cada pregunta lleva a su edición. También, si el registro es continuo, "Registrar" muestra los resultados con esos registros de prueba, que no se guardan |
| Indicadores | Mapa que une preguntas e indicadores. El botón "Indicador" abre una ventana: se elige una pregunta, qué se calcula y qué respuestas cuentan, con la cifra a la vista (`dominio/medicion/crear-indicador.js`). Después cada indicador se ajusta con una frase que se edita por partes. "Otras formas" empieza en blanco, con una matriz o con un modelo, que trae sus preguntas. Las secciones se contraen. Con más de 16 elementos se contraen solas las que nada usa, y el mapa se busca y se limita a lo relacionado. Deja constancia de la definición antes de cargar datos |
| Padrón | Lista de casos previstos y su grupo. No aparece si el código es automático |
| Fuentes | Fuentes previstas, con responsable, fecha límite, plantilla de Excel y estado. Carga varios archivos seguidos, propone la hoja, la fila de encabezado y la columna de cada variable, y solo guarda las columnas emparejadas. Una fuente se actualiza con un archivo más reciente |
| Bases | Relaciona los registros con otra base de preguntas distintas, como asistencias con personas, por un código o una respuesta que las dos comparten. Propone la columna, muestra cuántos se encuentran antes de aceptar y permite actualizar el archivo o añadir otro |
| Revisión | Valores fuera del estándar y registros repetidos, por variable o por cuánto pueden mover la cifra. No dice hacia dónde, para que se decida por la evidencia. Las respuestas en blanco se marcan juntas como "sin dato". Cada decisión lleva autor, fecha y motivo, y se puede retirar |
| Registros | Cada registro con su valor en el estándar, el valor que llegó y su fuente. Al abrir uno se ven sus decisiones, el mismo caso en otras fuentes y "Corregir", que cambia un valor aunque ya esté en el estándar y vale solo para ese registro |
| Tablero | El automático se arma solo con todos los indicadores y todas las preguntas hasta la última carga: una cifra en grande con su gráfico, las demás al lado y las respuestas de cada pregunta debajo, en gráficos o en tabla. "Crear tablero" abre uno propio, desde una copia del automático o en blanco. Ver "Tableros". "Actualizar datos" lleva a Fuentes |
| Resultados | En "Por pregunta", cómo se reparten las respuestas de cada una, en el total o por un cruce (`dominio/medicion/por-pregunta.js`). Lista de indicadores y, del elegido, cifra, rango por datos por revisar, efecto de cada decisión, cruces y avance de la muestra. En la vista Comparación: cambio de cada indicador, por grupo y en los mismos casos, casos perdidos y parecido de los grupos al inicio |
| Entregas | Aviso de expediente desactualizado. Expediente en Excel con tablero, fórmulas y sin códigos de los casos, XLSForm |
| Entregas, Informes | Informe de resultados en Word o para imprimir como PDF, resumen en Word, presentación en PowerPoint y tabla de seguimiento en Excel, con vista previa y gráficos editables. Los gráficos también se descargan como PNG, cada uno con su título, su leyenda y su base. Las recomendaciones pueden ir en una tabla con destinatario, prioridad, plazo y la cifra vigente de los indicadores que las sustentan. Desde Fichas se arma también una devolución para cada responsable o fuente: lo que entregó, lo que falta completar, las respuestas registradas con otro valor y sus cifras frente al total. Las notas de cada lámina dicen cómo se calculó su cifra y qué la limita. De forma opcional, el Word numera tablas y gráficos con título y añade sus índices. El índice lleva enlaces en el Word, el PDF y la vista previa. En el Word toma los números de página al actualizar el campo. Reúnen los indicadores y las partes que el equipo elige, cada indicador con su unidad. Admiten el color y el logo de la organización. Con él se descarga la matriz de indicadores en Excel: el equipo escribe el objetivo o resultado, la frecuencia y los supuestos, y lo demás sale del estudio. El manual de aplicación dice cómo se registra cada pregunta, con los números del cuestionario en papel, y no necesita registros. En la evaluación con ficha hay otro, por criterio, sin los puntos ni la marca de crítico. La ayuda de cada criterio se escribe en Ficha y va también en el formulario de Kobo, en la ficha para llenar a mano y en la ficha en Excel. El plan de medición reúne la ficha de cada indicador, las variables, las fuentes previstas, la muestra y lo que falta definir, y se puede entregar antes de tener datos. El informe de avance da, para una medición, los registros recibidos por grupo, las fuentes con su responsable y fecha límite, y los datos por revisar, sin cifras de los indicadores. El informe en Word dice qué aportó cada fuente, quién responde por ella y cuáles faltan. También compara los grupos en la primera medición y cuenta los casos perdidos de cada uno. Las cifras, los rangos y las limitaciones salen del cálculo. La interpretación la escribe el equipo y lo que falta queda señalado. La metodología empieza con una ficha técnica: unidad, registros y fecha de cada medición, padrón, selección, instrumento, fuentes y desagregación. El equipo puede poner valores de referencia de otra fuente junto a las cifras: el informe resta y advierte que la app no comprueba si se pueden comparar. "Tabulados" descarga un Excel con las respuestas de cada pregunta del estándar, en el total y por cada cruce, en porcentajes y en casos, por medición. No entran las preguntas que se repiten dentro de un registro, solo el resumen que usa el indicador. La evaluación con ficha tiene los suyos, por criterio, región y tipo, sin "No aplica" en la base. "Fichas" arma una hoja por categoría de un cruce, como una por región, con sus indicadores frente al total del estudio, en un documento o en un archivo por categoría |
| Entregas, Informes, Página | Página de resultados en un archivo .html, para quien lee y no usa Compás. Se abre sin conexión en una computadora o un teléfono. Se elige el indicador y el cruce, y cada cifra lleva su base, su rango y sus límites. No lleva códigos ni registros, y no carga nada de internet |
| Evaluación con ficha, Informes | Informe consolidado en Word o para imprimir como PDF, con vista previa: resultados por tipo y región, puntaje por sección, criterios incumplidos y con menor puntaje, rango según los datos que faltan y anexo por código, sin nombres. Presentación en PowerPoint y página de resultados que se abre en un navegador sin conexión, las dos con cifras de conjunto, sin códigos ni nombres. Las evaluaciones son las que quedan con los filtros de Resultados. Con periodos, compara a quienes fueron evaluados en los dos: resultado, puntaje y criterios que más cambian. Admite los textos, el color y el logo del equipo |

Reglas del cálculo:

1. Cifra: registros que suman entre registros con dato. Mínimo: los que suman entre todos. Máximo: los que suman más los que están por revisar, entre todos.
2. Se resuelve solo lo que difiere en mayúsculas, tildes, espacios o escritura del código. Lo demás se propone con su motivo y espera una decisión.
3. Una equivalencia vale para su fuente. "Si hay" se propone como "Sí". "No sabe", "no todos" o "sí, pero poca" no se proponen. En la fuente siguiente se propone. También se proponen una abreviatura ("Sta. Rosa"), las mismas palabras en otro orden o con otro género ("Carmen, El", "baja") y una letra distinta ("ierve"), si se parecen a una sola opción. No se propone un texto que nombra dos opciones, que niega o que cambia un número. Un código numérico no se propone, porque cada cuestionario usa los suyos. En una cantidad se proponen "120 litros", "unos 120", "ciento veinte", "2 mil", "1,200" y "ninguno". "2 horas" en una pregunta en minutos se propone como 120, y "3 días" en una de litros no se propone. No se propone un rango ni "2 y medio" o "3 o más". Revisión muestra todas las propuestas en una tabla antes de aceptarlas. Las que se distinguen en una letra o están escritas como aproximadas llegan sin marcar.
4. Dos registros con el mismo código en una medición son un repetido. Si dicen lo mismo se usa el primero. Si difieren en un dato que usa el indicador, quedan por revisar hasta que alguien elija.
5. El efecto de una decisión es la cifra que habría con cada una de las otras respuestas posibles. Se calcula de una en una, no en combinación. Los datos que llegaron igual en una fuente y se decidieron igual cuentan como una sola decisión.
6. Dos mediciones son "no comparables" si la persona marca que la pregunta de una fuente no es equivalente. Quedan "con reservas" si falta confirmarlo o si una fuente no ofrecía alguna opción. También si los datos de una fuente se obtuvieron después de la medición, por recuerdo o con registros de la época: se indica en Fuentes, y el informe y la ficha del expediente lo dicen. La cifra no cambia. Lo que falta confirmar también se resuelve en Comparación, junto a la columna de cada fuente.
7. El rango no incluye el error de muestreo y Compás no estima el efecto causal. El error de muestreo va aparte y solo en los informes: si el equipo declara una selección al azar, llevan intervalos de confianza de 95 %, también en las fichas por categoría (Wilson para porcentajes, t para promedios), con el efecto de diseño y la población que indique (`dominio/medicion/muestra.js`). La app no comprueba que la selección haya sido al azar. Si una fuente trae pesos de muestreo, no hay intervalos, porque la cifra no los usa. El cambio entre la primera y la última medición lleva también su intervalo, con 30 casos o más en cada una. Toma en cuenta los casos que están en ambas: sin casos en común es la fórmula de dos muestras independientes y, si son los mismos, la de datos pareados. No es una estimación del efecto causal.
8. Un indicador es un porcentaje, un promedio, una mediana o una razón de totales. El rango de una mediana va de la que resulta con cada dato que falta en su mínimo a la que resulta con cada uno en su máximo. Una razón se puede expresar en porcentaje. Un porcentaje admite varias condiciones, unidas por "y", por "o" o por "al menos" un número de ellas, y cualquiera admite un límite de la base.
9. Una pregunta que no correspondía hacer no se cumple y tampoco falta. En un promedio, ese registro queda fuera de la base.
10. En un promedio o una razón, el dato que falta va del mínimo al máximo de su variable. En un porcentaje de un total, la parte no pasa del total. De un resumen por integrante se usa lo que ya se sabe: las respuestas que llegaron y cuántos son. Si uno de los dos no existe, el rango no se da.
11. Una fuente entra en un indicador si trae todas sus preguntas, o si otra las completa. Dos fuentes se complementan si comparten al menos un caso y cada una trae una pregunta del indicador que a la otra le falta. A quien está en la base del indicador y no figura en la otra fuente le falta un dato: no suma a la cifra, sí a su rango, y la meta queda por confirmar si ese dato puede cambiarla. Quien solo figura en la fuente que no trae la pregunta de la base queda fuera, porque no se sabe si le corresponde. También queda fuera una fuente que no se complementa con otra, porque no comparte casos, no trae ninguna pregunta del indicador o solo repite casos de otra que ya lo trae todo. Resultados nombra las que no entran y lo que les falta.
12. Un indicador a medio definir no detiene a los demás.
13. Un conteo suma registros y una suma, los valores de una variable (`acumulados`). Los datos que faltan suben el rango y nunca valen cero. Frente a una meta se da qué parte se alcanzó. La meta es del total: al filtrar una parte no se compara con ella.
14. En un registro continuo hay una sola medición, llamada "registro" en los datos. Cada registro va en el periodo de su fecha (`fechaDelRegistro`), que por defecto es la primera fecha que no sea de nacimiento. Los que no tienen fecha cuentan en el total y no en los periodos, y la tarjeta dice cuántos son (`dominio/medicion/tablero.js`).
15. La semana empieza el lunes. Si no se elige un periodo, sale del tiempo que cubren los registros.
16. Con el código automático, un registro toma el identificador de Kobo o, si no hay, el nombre de la fuente y un número. Esos códigos se conservan al actualizar la fuente. Sin un código propio no se detectan repetidos entre fuentes.
17. La fecha del registro es una pregunta del formulario aunque ningún indicador la use, porque ordena los periodos.
18. Una base relacionada añade sus preguntas a cada registro y no añade registros (`dominio/medicion/bases.js`). Cada registro corresponde a un caso de la otra base, y un caso puede tener muchos registros. A un registro cuyo código no aparece le falta el dato: no vale cero y va al rango. Compás propone el código parecido y una persona decide. Lo que llegó no se modifica.
19. Un conteo puede contar cada caso una sola vez, como personas y no asistencias. Un código que no está en su base no se cuenta hasta que alguien lo revise, porque puede ser otra persona o una ya contada, mal escrita. Mientras tanto sube el máximo.
20. Las preguntas de otra base no van al formulario de Kobo. Un indicador que las usa tampoco se calcula dentro del formulario.
13. Una pregunta añadida a mano o traída de Kobo va en el formulario por sí sola (`conserva: true`), aunque ningún indicador la use. Sin esa marca, lo que nadie usa queda fuera del formulario y de la base.
14. Los mismos casos (`dominio/medicion/seguidos.js`): cada caso presente en la primera y la última medición cae en una sola casilla, como "Pasa a cumplir" o "Falta un dato". La cifra solo con esos casos se muestra junto a la de todos, para ver si la diferencia viene de que los casos no son los mismos. Los grupos (`dominio/medicion/grupos.js`) se comparan en la primera medición: cada opción de un cruce, cada número y cada indicador, con su base, la diferencia y la diferencia estandarizada (diferencia entre la raíz del promedio de las varianzas). También se cuentan los casos perdidos por grupo. Describe y no prueba significancia ni efecto causal.
15. "Por revisar" espera a una persona. "Sin dato" es lo que alguien ya decidió que no existe. Los dos amplían el rango.

Reglas del informe (`dominio/medicion/informe.js`):

1. Avance hacia la meta: (última cifra - primera) / (meta - primera). No se calcula si las mediciones no son comparables o si la meta ya se cumplía en la primera.
2. La meta figura como "Alcanzada, por confirmar" si los datos por revisar podrían dejar la cifra por debajo.
3. Cada gráfico lleva la base de cada categoría. Con menos de 5 registros con dato, el informe lo advierte.
4. Un cruce largo se parte en varios gráficos. Ninguna categoría se omite.
5. La tabla de seguimiento da dos cuentas distintas: el porcentaje de la meta (última cifra entre la meta) y el avance hacia la meta (regla 1).
6. Con dos grupos, el informe da la diferencia entre sus cambios y su rango. No afirma su causa.
7. Entre dos mediciones comparables, el informe da el cambio de los casos que están en ambas, sin sus códigos, y la cifra solo con ellos.
8. La versión para imprimir lleva el mismo contenido que el Word. El navegador la guarda como PDF.
7. El anexo del Word muestra las 10 decisiones que más mueven la cifra y la que habría con otra respuesta.
8. Las oraciones con cifras salen de una plantilla fija. El resto lo escribe el equipo. Un archivo recuerda con qué datos y textos se hizo, y pasa a "Desactualizado" si cambian.
9. Con dos o más indicadores, una tabla por cruce los reúne en la última medición (`dominio/medicion/informe-panorama.js`), con las mismas cifras de cada página. El tono separa en tres partes la distancia entre la categoría más baja y la más alta de cada indicador. No lo llevan las categorías con menos de 5 casos ni los indicadores con menos de tres categorías comparables. Con más de cuatro indicadores, o en un cruce con más de 12 categorías, la presentación usa estas tablas en lugar de una lámina por cruce e indicador. Con dos a cuatro, dos cruces de hasta tres categorías comparten lámina. Lo que cada cifra podría cambiar con los datos por completar va en una tabla, también en el resumen.

Reglas del formulario (`dominio/medicion/xlsform.js`):

1. Cada pregunta existe porque la usa un indicador, un cruce o la identificación. La excepción son los datos de control.
2. Los datos de control (`control.js`) son el consentimiento, una pregunta abierta, la fecha, la hora, la ubicación, un recorrido o un área de GPS, una foto, un audio, un video, un archivo, un código de barras, una confirmación o una nota. Van al inicio, junto a una pregunta o al final, y pueden depender de una respuesta anterior. La pregunta de la que dependen entra al formulario aunque ningún indicador la use. En una sección que se muestra como tabla van después de la tabla. Al cargar un archivo, sus columnas no se confunden con las de una pregunta de nombre parecido. Quedan en Kobo: no se cargan en la base ni entran en las cuentas. Con "No" en el consentimiento el formulario termina, y al cargar la exportación ese registro no entra. Fuentes dice cuántos son.
3. Una sección y una pregunta pueden tener varias condiciones, unidas por "y" o por "o". Con "o" basta una, y una respuesta que falta deja la pregunta sin resolver solo si puede cambiarlo. Las dos uniones no se mezclan en una misma condición: la parte que cambia de unión va en un conteo ("al menos 1 de"). Al leer un formulario que las mezcla en dos niveles, Compás añade ese conteo y lo avisa. Lo mismo hace con lo que se niega, como "no marcó Hierve", que pide un conteo de 0. Con más niveles avisa y no inventa una condición. Las secciones no se anidan. Una pregunta no se puede mover antes de otra de la que depende.
4. Una regla de coherencia (`reglas.js`) compara dos números o liga dos respuestas. En Kobo es una restricción de la segunda pregunta. En los datos cargados, dos respuestas que se contradicen no cuentan hasta que se corrige una o se confirma que las dos son correctas. En un porcentaje de un total, la app añade sola la regla de que la parte no pase del total, entre dos preguntas numéricas. Con un resumen de integrantes o una variable calculada no la añade.
5. "Al menos 2 de 4" se resuelve aunque falte un dato, si ese dato no cambia la respuesta. Un conteo, en cambio, necesita todas sus respuestas.
   Un total suma varios números, como los gastos de un hogar. El que no correspondía suma cero, y si falta uno no hay total: se informa entre qué valores quedaría. Un cálculo puede usar otro, como el gasto total entre las personas del hogar, si no sale de él mismo. Una pregunta de opciones entra por los puntos de cada respuesta (`puntos.js`), que la app propone y la persona cambia. El promedio de varias preguntas divide entre las que correspondían. Cada parte de un total o de un promedio puede tener un peso, un número mayor que cero, para armar un índice compuesto. El promedio divide entonces entre los pesos de lo que correspondía. El peso va escrito en el formulario, en la ficha ("0.4 × piso + techo"), en la fórmula de Excel y en el libro de códigos, y se lee de un formulario ajeno.
6. Lo que se pregunta por cada integrante, parcela o compra (`repeticiones.js`) sigue a un número que dice cuántas veces. Puede ser un número o una pregunta de una o de varias opciones. Una pregunta puede hacerse solo a algunos, según otra anterior del mismo integrante: a quien no le correspondía no cumple y suma cero. Una variable lo resume para el registro: cuántos cumplen o cuánto suman. Kobo calcula ese resumen y lo entrega en la fila del registro. La base sigue teniendo una fila por registro, y otra fuente trae el resumen en una columna. Si la fuente trae una fila por integrante (`src/datos/integrantes.js`), Compás calcula el resumen: en la hoja aparte que exporta Kobo, unida por `_parent_index`, en otra hoja con el código, en una sola hoja que repite el código, o al transcribir. Esas respuestas quedan en la fuente y el resumen se vuelve a calcular si cambia la definición. Si llegan menos filas que las declaradas, el resumen queda por revisar. Una respuesta de un integrante que no está en el estándar se decide en Revisión, solo si cambia el resumen. Si el archivo no dice cuántos son, se cuentan sus filas. El expediente las lleva en una hoja aparte y la base cuenta en ella con fórmulas, salvo que el resumen use una pregunta de varias opciones: ahí va el valor. Una edad puede contestarse con la fecha de nacimiento: el formulario la cuenta en años, meses o días cumplidos hasta una fecha del registro, como la de la entrevista, y las condiciones usan la edad. En los datos cargados vale la fecha o la edad ya contada. Un expediente sin códigos no lleva las fechas de nacimiento.
7. El porcentaje de personas es el total de un resumen en el total de otro, sumando todos los registros. No es el promedio de los porcentajes de cada hogar.
8. El español es el idioma principal (`idiomas.js`). Lo que no se tradujo sale en español. Si el español cambia, la traducción queda por revisar. Una hoja de Excel sirve para traducir fuera de la app. El inglés se toma del XLSForm si lo trae ("label::English (en)" o "label::English") o se escribe en Formulario, Idiomas. Un XLSForm sin español guarda sus textos en su idioma y los pone también en el lugar del español, hasta que se escriba.
9. Una opción puede pedir que se especifique (`especificar.js`): el formulario abre "Otro: ¿cuál?" y lo escrito se carga junto a la respuesta, como "Otro: cisterna". Queda por revisar con una propuesta: la opción de la lista que se le parece o, si no hay, dejarla en "Otro". Una decisión vale para el mismo texto en toda la fuente. Si la columna no se reconoce, la respuesta cuenta como "Otro". Una respuesta que falta en la lista se añade desde Revisión: entra al estándar y al formulario, y no cumple ninguna condición hasta que alguien la marque.
10. Una lista puede depender de otra respuesta (`listas.js`), como los distritos de la región elegida. En Kobo es `choice_filter`. En los datos, un distrito que no es de su región es una contradicción y queda por revisar. La lista se pega de dos columnas de una hoja. Con datos cargados, la app propone a cuál corresponde cada opción. Dos opciones de una lista no pueden tener el mismo texto, aunque sean de regiones distintas. Al partir de una hoja, propone la dependencia de un lugar si las filas la muestran: cada lugar en un solo nivel superior y al menos una fila y media por lugar. Si hasta un 10 % no coincide, la ofrece sin marcar.
11. Una exportación de Kobo se reconoce con nombres o con textos, en cualquier idioma del formulario, con los grupos en el encabezado o sin ellos. Las respuestas de varias opciones pueden venir en una columna o en una por opción (`separadas.js`). Lo comprueba `pruebas/ida-y-vuelta.test.mjs` con estudios al azar y una exportación simulada.
12. Una sección puede mostrarse completa en una pantalla (`field-list`, con el estilo `pages` para la versión web). No si contiene algo que se repite. Dos preguntas o más con las mismas respuestas, de hasta siete opciones y sin condición, pueden ir en una tabla (`table-list`), también en el cuestionario en Word. Una lista de más de diez opciones se abre en un menú con buscador. En la lista de envíos cada uno lleva su código (`instance_name`).
13. "No sabe" o "No responde" pueden contar como sin dato, si se marca en la opción. En una pregunta numérica es un código fuera de los límites, como 999, y puede haber otro para "no responde", como 998. No suman ni restan, amplían entre qué valores queda la cifra y nadie tiene que revisarlos. Sin marcarlos, son una respuesta más que no cumple. Cada estudio elige cómo cuentan sus opciones "No sabe" en el panel del estudio (`no-sabe.js`), y antes de aplicarlo se ve qué preguntas y qué cifras cambian. Vale también para las que lleguen después. Una pregunta puede contar distinto del estudio, y si una condición o una regla pide "No sabe", sigue como respuesta. Un estudio que no eligió las cuenta como respuesta. Vale también para lo que se pregunta por cada integrante: si la respuesta que falta puede cambiar el resumen de un hogar, ese resumen queda sin dato, en el formulario y en la base. Lo comprueba `pruebas/integrantes-ida-y-vuelta.test.mjs`. Un hogar que declara cero integrantes tiene un resumen de cero.
14. Una fecha (`fechas.js`) se guarda como un número de días, el mismo que usa Excel, con una primera y una última fecha. No sirve de condición ni de cruce: se usa en un cálculo del tiempo entre dos fechas, en días, o en semanas, meses o años cumplidos. Del 31 de enero al 28 de febrero hay 0 meses. Si la primera es posterior a la segunda, el formulario no deja seguir, y en los datos las dos quedan por revisar. "4/3/19" y "03/25/2019" se proponen y no se aceptan solas: la primera trae el año con dos cifras y la segunda, el mes antes que el día. Si en una columna hay una fecha que solo se entiende con el mes primero, sus demás fechas dudosas, como "03/04/2019", también se proponen y no se aceptan solas.
15. Registros simulados (`simulacro.js`): sin datos todavía, Compás llena cientos de registros posibles con las condiciones, límites, listas y reglas del formulario. Avisa si ninguno cumple un indicador, si ninguno entra en su base, si todos lo cumplen o si nadie llega a una pregunta, y nombra las condiciones que no coinciden. No prueba que algo sea imposible: dice que en los registros simulados no ocurrió. En la prueba de llenado, "Llenar al azar" y "Ver caso que suma" muestran uno. No se guardan ni se descargan, porque no son datos.

"Descargar imagen", en el panel del estudio, da el mapa como PNG para un anexo (`dominio/medicion/dibujo-mapa.js`): las variables con uso y todos los indicadores con sus condiciones y metas, sin cifras.

Lectura de una matriz de indicadores en Excel, Word o copiada (`datos/leer-matriz.js`): busca el encabezado con la columna "Indicador" y toma de cada fila el nombre, el tipo de cuenta según cómo se enuncia, la meta y su sentido. La línea base, la fuente y la fórmula quedan como texto en "Datos de la matriz". Una meta que es un cambio ("aumentar 20 %"), un rango o una cantidad para un porcentaje no se usa y se avisa. Un indicador que pide un número entra como porcentaje, con aviso. Las variables se eligen después en el mapa, donde van primero las que comparten palabras con el nombre del indicador (`dominio/medicion/sugeridas.js`). Con dos o más indicadores sin variables, "Elegir sus variables" los reúne en una ventana, cada uno con su propuesta y las respuestas que cuentan. Solo "Sí" viene marcada.

Lectura de un cuestionario en Word o pegado (`datos/leer-docx.js`, `datos/leer-cuestionario.js`): cada línea se toma como título, pregunta, respuesta, indicación o salto según cómo está escrita. Una lista de respuestas da una pregunta de opciones, y "marque todas" la hace de varias. "¿Cuántos…?", una edad, un monto o las casillas dan un número, con los límites que dice el texto o unos propuestos que se avisan. Las preguntas abiertas y las fechas sueltas entran como datos de control, en su lugar y con sus saltos. "No, pase a la 7", "vaya a la sección III" y "siguiente sección" se convierten en la condición de las preguntas saltadas. Un cuadro con respuestas en las columnas da una pregunta por fila. Un cuadro que se llena por fila da preguntas que se repiten, si antes se pregunta cuántas personas son. El número de cada respuesta puede ir antes, después o empezar en cero. "99 = No sabe, 98 = No responde" junto a un número son sus códigos. Varias etiquetas con espacio en una misma línea son varias preguntas. "¿Acepta participar?" con sí y no es el consentimiento. Se lee la numeración automática de Word, que no está escrita en el archivo, y las tablas con columnas de número, pregunta, respuesta y "pase a". Una columna con la fecha de nacimiento da la edad de cada integrante, contada hasta la fecha de la entrevista. Un texto suelto y un salto que no se entiende se informan. Todo se revisa antes de añadirlo.

Armado del formulario (`dominio/medicion/armar.js` y `formas.js`; pantalla en `constructor/formulario.jsx`, `paleta.jsx`, `tarjeta.jsx`, `cuadro.jsx`, `ajustes.jsx` y `prueba.jsx`):

1. Cada pregunta se escribe donde se verá. Un tipo se pulsa, y va después de la pregunta abierta, o se arrastra a su lugar. Enter añade la opción siguiente y un texto de varias líneas se reparte en opciones o en filas.
2. Los tipos son sí o no, una opción, varias opciones, escala, cuadro, número, puntuación de 0 a 10, estrellas y fecha. Hay cinco escalas listas, con puntos del 1 al 5 que dan su promedio, y siete preguntas de uso común. Todo se puede cambiar.
3. Un cuadro es una sección en una tabla: sus filas comparten las respuestas, y un cambio en ellas llega a todas. No va dentro de otra sección.
4. Una pregunta nueva es obligatoria (`obligatoria: true`, "yes" en la columna required). Las que ya existían no cambian.
5. La presentación (`forma`) no cambia el dato: en una fila, en columnas, menú, barra o estrellas. Solo se ofrecen las que, según la documentación de Kobo, funcionan igual en el teléfono y en la web.
6. Al dejar una pregunta, su columna toma el nombre de su texto y se retiran las opciones y filas en blanco. Lo que ya tiene datos o una definición fijada no cambia de nombre.
7. Una respuesta abierta no entra en ninguna cuenta. Sus respuestas se leen en Resultados, según las reglas que siguen.

Respuestas abiertas (`dominio/medicion/escritas.js`):

1. En cada pregunta abierta se decide si sus respuestas se leen en Resultados. En una pregunta nueva viene marcado. Si su texto parece pedir un nombre, un teléfono u otro dato personal, no se guardan salvo que alguien lo marque. En las que ya existían o vienen de Kobo no está marcado.
2. Al cargar un archivo, la vista previa dice qué respuestas abiertas se guardan. Van en la fila de su registro, tal como llegaron. Las demás columnas del archivo no se guardan.
3. En pantalla y en el expediente se retiran los teléfonos, correos, números de documento, ubicaciones y nombres que se reconocen. Un nombre suelto o en minúsculas puede quedar. En Entregas se revisa lo encontrado antes de descargar.
4. El expediente las lleva en la hoja "respuestas_abiertas", una fila por respuesta. La base para SPSS o Stata no las lleva.
5. Una fuente cargada antes de marcar la pregunta no las trae: se actualiza con su archivo. Actualizar no cambia las decisiones. Al desmarcar o retirar la pregunta, sus respuestas salen del estudio, y se puede deshacer.
6. La transcripción de documentos todavía no las pide.

Respuestas abiertas en los informes (`dominio/medicion/informe-abiertas.js`):

1. Ninguna entra sola. En Entregas, Informes, el equipo elige cuáles salen en el informe, la presentación y la página. El anexo con todas es una casilla aparte y solo va en el informe, en Word o para imprimir.
2. Van sin el código del caso y con los mismos datos personales retirados que en Resultados. Lo que la búsqueda no reconoce se escribe en "Otro nombre o palabra por retirar" (`estudio.retirados`) y sale también de Resultados y del expediente. Se busca como palabra entera, sin distinguir tildes ni mayúsculas.
3. Se guarda una huella de cada respuesta elegida, no su texto. Si la fuente cambia y esa respuesta ya no está, deja de salir y la pantalla lo dice. Nunca sale otra en su lugar.
4. El informe dice cuántas personas respondieron, cuántas respuestas eligió el equipo y que no indican cuántas personas opinan lo mismo.
5. En inglés, cada respuesta elegida se traduce como los demás textos. Las del anexo quedan como se escribieron.
6. Al elegir otra, retirar un texto o pedir el anexo, el informe ya descargado pasa a "Desactualizado".

Hoja "preguntas" del expediente (`dominio/medicion/hoja-preguntas.js`): las respuestas de cada pregunta sin indicador, con fórmulas que leen la hoja "base". Sin indicadores son todos los resultados, y las hojas "calculo", "efecto" y "comparacion" no van. Con pesos de muestreo, la mediana va como valor.

Tablero del expediente (`dominio/medicion/hoja-tablero.js`, `datos/expediente-xlsx.js`): las hojas "tablero" y "periodos" van primero y calculan con fórmulas que leen la hoja "base".

1. Con registro continuo, "periodos" lleva una columna por periodo, el mismo que eligió la app o el equipo. En el tablero se puede pasar a uno más largo. A uno más corto no, porque las columnas ya están puestas.
2. Con varias mediciones, el tablero las compara y no hay hoja "periodos".
3. La meta se escribe en el tablero, y de ahí salen su porcentaje, su estado y la línea de los gráficos.
4. Los gráficos se pueden editar. Llevan los colores, la letra y el logo elegidos en Informes.
5. Van como valor, y el tablero lo dice, la mediana con pesos de muestreo y un conteo sin repetir con demasiados registros. La cifra mínima y la máxima de una suma, un promedio o una razón también son valores: si se resuelve en Excel solo una parte de lo pendiente, "Por confirmar" puede quedar atrasado.
6. Una fecha fuera de las columnas se cuenta en "Sin fecha, solo en el total".
7. Las filas que se añadan debajo de la base no entran. Para sumar registros se carga la fuente en Compás y se descarga otra vez.

Preguntas sin indicador (`dominio/medicion/sin-uso.js`): con tres o más, el mapa ofrece elegir de una vez cuáles son indicador y cuáles cruce. Se propone como cruce un lugar o el sexo. Ningún indicador viene marcado. Una pregunta de opciones pide qué respuestas cuentan y un número da su promedio. Lo que se pregunta por cada integrante da el porcentaje de integrantes, o el promedio por integrante, entre quienes debían responder. Las preguntas de un XLSForm traído se conservan en el formulario aunque nada las use (`conserva: true`), marcadas "Sin indicador". "Elegir cuáles quitar" las muestra juntas para retirarlas o excluirlas. También entran a la base, así que sus valores fuera de lista van a Revisión. Lo que se conserva por cada integrante se pregunta en Kobo y no llega a la base. Con más de 16 variables, Preguntas tiene un buscador por pregunta u opción y contrae todas las secciones a la vez. En un cálculo, el segundo término puede ser un número fijo, por ejemplo litros por semana entre 7.

Respuestas cargadas (`dominio/medicion/en-datos.js`): al elegir una variable en el mapa se ve cuántos registros dan cada respuesta, por medición. Cuentan los registros cuya fuente trae la pregunta, sin los repetidos. Un número con más de diez valores distintos va en siete tramos o menos, de igual ancho.

Estándar de otro estudio (`datos/de-estudio.js`): "Traer preguntas" también toma las preguntas, los cálculos y los indicadores de otro estudio, guardado en el navegador o en un archivo. También trae las equivalencias resueltas, como "hervida" y "hierve", que Revisión propone y no decide. No pasan sus datos, su padrón, sus otras decisiones ni sus metas. Si una variable ya está con el mismo nombre de columna y tiene otro tipo, otras respuestas, otra unidad u otro cálculo, se avisa, no cambia y no se trae lo que depende de ella.

Observaciones (`dominio/medicion/observaciones.js`): avisan de opciones con rangos que comparten un valor o dejan uno fuera, de una pregunta con "y/o" o con dos preguntas, de dos con el mismo texto en una sección, de un "cuánto" sin unidad, de un "cuántas veces" sin periodo y de los límites de 0 a 9999. No impiden descargar el formulario y cada una se puede omitir. No juzgan si una pregunta mide bien el indicador.

Textos propuestos (`dominio/medicion/proponer-texto.js`): un indicador completo y sin nombre ofrece uno, como "Hogares: trata el agua". Una pregunta de sí o no cuyo nombre ya dice la acción, como "Trata el agua", ofrece su enunciado. No se ponen solos. De otros nombres no se propone la pregunta, porque su redacción no se deduce.

Lectura de un XLSForm (`datos/leer-xlsform.js`): entran las preguntas de opciones, los números, las fechas de las que sale un cálculo de tiempo, las operaciones entre dos números, las secciones, las condiciones y lo que se repite según un número. También los indicadores que el formulario ya calcula con 1 y 0, y los conteos de condiciones. Si el cálculo cuenta una respuesta en blanco como que no cumple, se avisa: Compás la deja por revisar. Un cálculo que separa casos entra solo si es el mismo que escribiría Compás. Un promedio o una división no dejan cálculo en el formulario, así que se arman de nuevo. Una negación, un `if` dentro de otro o una condición que nombra otro cálculo se reescriben en su forma directa (`datos/desplegar.js`). Una cuenta larga, como `${vendido} div ${total} * 100`, se parte en operaciones de dos números (`datos/pasos.js`), y contar lo marcado pasa a ser un conteo. Los puntos que el archivo calcula para cada respuesta quedan en sus opciones. Un número agrupado, como la edad, conserva sus tramos para usarlo como cruce. Se aceptan otras formas de escribir columnas, tipos, límites y cálculos que Kobo también acepta (`pruebas/formularios-ajenos.test.mjs`). Las preguntas de calificación de Kobo entran como una sección. Una matriz entra con una pregunta por cada fila y columna, y un orden de preferencia, con una por lugar. Un conteo con condición dentro de lo que se repite, como cuántos tienen menos de 5 años, entra como resumen. También si es parte de una cuenta mayor, como el ingreso de todos entre el número de personas. Un cálculo que solo repite una respuesta o su texto se reconoce y no se añade. Si algo se repite sin un número que diga cuántas veces, se añade esa pregunta. Un formulario con los ocho modelos, integrantes y dos idiomas vuelve igual celda por celda. Los textos, fechas, ubicaciones, fotos y notas entran como datos de control. También la pregunta de consentimiento (`datos/consentimiento.js`): quien respondió que no queda fuera de la base. Una columna que aquí cambia de nombre recuerda el del archivo, para emparejar los datos ya recogidos, y el código admite cualquier texto si su formato no se entiende (`pruebas/ajeno-a-cifra.test.mjs`). Lo que no se puede representar se nombra con su motivo. Un texto puede citar otra respuesta, como "¿Qué edad tiene ${nombre}?" (`dominio/medicion/citas.js`). Si la citada no entra al formulario, en su lugar va su nombre entre corchetes y se avisa, porque Kobo rechaza una cita sin su pregunta. Lo que en el archivo sigue a una sección interna forma otra sección, después de ella. Al mover preguntas o secciones, un cálculo se acomoda después de sus datos. Si el archivo calcula algo solo en algunos casos, por una condición propia o porque exige una respuesta que la cuenta no usa, se avisa, salvo que esas preguntas ya se hagan con la misma condición. En un indicador, la condición con que se abre su cálculo pasa a ser "Solo si". Una fecha de nacimiento por integrante entra si un cálculo del mismo grupo cuenta la edad desde ella.

Límites de esta versión: la ficha del financiador se carga con la plantilla de Excel de la app, no en cualquier formato. Un código sin formato fijo se compara por su texto. Los tramos, opciones y nombres se fijan antes de cargar datos.

Plantilla para responsables (`datos/plantilla.js`): sale del estándar, con listas de respuestas y los códigos del padrón. Quien la llena solo necesita Excel. Al volver, la app reconoce la fuente, su medición y sus columnas. Los avisos de la plantilla no impiden escribir otra cosa: eso llega a Revisión. Una fuente prevista puede abarcar solo una parte de los registros, como una región: su plantilla no la pregunta, trae los códigos que otra fuente ya ubicó ahí y al volver completa ese valor. También puede quedar a cargo de algunos indicadores: su plantilla trae solo el código y las preguntas que esos indicadores necesitan, y Fuentes avisa si ninguna fuente de la medición trae una pregunta. Se descargan juntas en un `.zip` con los mensajes.

Transcripción (`dominio/medicion/transcripcion.js`): los documentos en papel o escaneados se registran en Fuentes con las preguntas del formulario y sus condiciones. Se guarda lo que dice el documento: lo que no encaja en el estándar pasa a Revisión, y lo que está en blanco se marca con la firma de quien transcribe. La imagen o el PDF se ven al lado mientras se transcribe y no se guardan en el estudio. Dos transcripciones de los mismos documentos se cargan como dos fuentes, y sus diferencias salen como registros repetidos.

Fuentes que se completan (`ordenar.js`, `completar`): si dos fuentes de la misma medición traen preguntas distintas de los mismos casos, el registro que se usa toma de la otra las que la suya no trae, y Base dice de dónde sale cada dato. Una pregunta que ambas traen con respuestas distintas sigue en Revisión. Un caso que está en una sola cuenta como sin dato en los indicadores que necesitan las dos, si se sabe que está en su base (regla 11), y Resultados dice cuántos son. El orden de carga no cambia la cifra.

La comparación entre mediciones se ve por grupo o por cualquier cruce. Cada registro cuenta en la categoría que tiene en su propia medición.

Notas (`dominio/medicion/notas.js`): junto a cada indicador se registra lo que dijo un grupo focal, una entrevista o un documento. Cada nota lleva su fuente y dice si explica la cifra, coincide con ella o la contradice. No cambia el cálculo. Sale en la hoja "notas" del expediente, sin los datos personales encontrados.

Hojas desordenadas (`datos/hojas.js`): se leen `.xlsx`, `.ods` y `.csv`. La tabla se busca bajo los títulos, se omiten totales y notas, varias hojas iguales se ofrecen unidas, y un reporte por bloques, con "REGIÓN RIBERA" en una fila sola y sus registros debajo, pasa ese título a una columna, que se llama "Región" si todos los títulos lo dicen. Con dos niveles de encabezado, dos columnas del mismo nombre se distinguen por el de arriba. Una columna se propone por su nombre, por un nombre parecido ("Litros por día" y "Litros al día") o por su contenido, y la persona la confirma. "S/D", "-" y otras formas de anotar que falta el dato se proponen como sin dato y no entran como respuesta al crear el estándar. "N/A" no, porque también dice que la pregunta no corresponde. La medición se propone por el nombre del archivo o su título. Si no la dicen y más de la mitad de los casos ya está cargada con las mismas preguntas, la elige la persona.

Varios archivos a la vez (`modulos/medicion/previa.js` y `lote.jsx`): se leen en orden y se cargan juntos los que no dejan dudas, es decir, plantillas devueltas o columnas con el mismo nombre que en el estándar y con su medición. Los demás dicen por qué y se revisan uno por uno: actualiza una fuente que ya está, columna propuesta por parecido, varias mediciones, filas por integrante o posible dato personal.

Una misma plantilla llenada por muchas personas (`previa.js`, `dominio/medicion/calidad.js`):

- Si varios archivos tienen las mismas columnas y la misma duda, se confirma una sola vez. Lo que se corrige al revisar uno pasa a los demás del lote. Una fuente ya cargada con las mismas columnas para las mismas preguntas vale como confirmación.
- Antes de cargar se ve cuántos datos de cada archivo quedarían por revisar.
- "Kilos cosechados" se propone para "¿Cuántos kilos cosechó este mes?" si es la única columna que se le parece, y una persona lo confirma. Si quedan preguntas sin columna y columnas sin usar, el archivo no figura como listo hasta que alguien lo mire.
- El mismo archivo otra vez, con el mismo nombre y las mismas columnas, actualiza su fuente. Se hace sin mirarlo solo si no se pierde ningún registro ni decisión.
- Si el archivo no trae código, una fila corregida sigue siendo la misma cuando está en su lugar y conserva más de la mitad de sus datos.
- En Revisión, un texto o un espacio en blanco que se repite en varias fuentes de una medición es una sola decisión, que se guarda en cada fuente y se puede separar. Una cifra como 99 se decide por fuente, porque cada cuestionario usa las suyas.
- Las fuentes se ordenan por la parte de sus registros que tiene algo por revisar. Describe los datos y no califica a la persona.
- El cambio en las cifras se muestra después de decidir y cerrado, para que se decida por lo que llegó.
- Una fecha sin año se propone solo si un único año cabe entre los límites de la pregunta.

Reserva de los casos: el expediente sin códigos lleva un número por caso, asignado con la semilla del estudio, y sus filas van por ese número. En el orden del archivo original, la posición diría cuál es cada una. Las plantillas y consultas que se envían llevan una marca del estudio y no la semilla.

Consultas (`datos/consulta.js`): en Revisión se descarga una hoja por fuente con sus datos por revisar. Quien la entregó escribe la respuesta correcta o "No se sabe", y al cargarla entra como decisión con su nombre y comentario. Una respuesta que no está en el estándar sigue por revisar, y lo que ya se decidió en la app no se toca. Las hojas de todas las fuentes se descargan juntas en un .zip, y las respuestas de varias personas se cargan a la vez y se aplican una por una. Lo que ya se decidió no lo cambia una respuesta posterior.

Varias personas revisan sin servidor (`dominio/medicion/unir.js`): cada una trabaja en una copia del estudio y en Inicio se une con "Unir copia". Entran las fuentes, decisiones y casos nuevos. Si dos personas decidieron distinto sobre el mismo dato, o hay dos versiones de una fuente, se elige una. El estándar que vale es el del estudio abierto: lo que la otra copia cambió en él entra como solicitud.

Control de cambios y solicitudes (`dominio/medicion/cambios.js` y `modulos/medicion/cambios.jsx`):

1. Cada cambio en las preguntas, los indicadores, las secciones, las reglas o los ajustes del estudio queda anotado con autor, fecha y hora, y cómo estaba antes. "Volver atrás" devuelve solo ese cambio y también queda anotado.
2. Una solicitud se ve junto a la pregunta o el indicador que toca, con su efecto en las cifras, el formulario y la definición fijada. Las que no tocan a ninguno se ven en el detalle del estudio. Inicio avisa cuántas faltan decidir.
3. Aceptar o rechazar requiere un nombre, y rechazar, un motivo. La decisión viaja en el archivo del estudio: en las demás copias se ofrece aplicar o retirar el cambio.
4. Se compara dato por dato: si dos personas cambiaron cosas distintas del mismo indicador, entran las dos. Si cambiaron lo mismo, se avisa y no se aplica. Dos decisiones opuestas quedan "En desacuerdo" hasta que alguien decida otra vez.
5. El nombre se escribe en cada equipo y no se comprueba, porque no hay cuentas. No sirve como firma. Quien tiene el archivo puede cambiar todo.
6. No se anotan aparte las fuentes cargadas ni las decisiones nuevas de Revisión, que ya llevan su autor. Sí las que se cambian o se retiran, también sobre un código sin encontrar.
7. De una base relacionada se anota su nombre, cómo se une y sus preguntas, sin sus registros. Si vuelve desde la historia o entra por una solicitud, pide su archivo y recuerda sus columnas; unir otra vez la copia también lo trae. "Volver atrás" no quita una base con un archivo cargado: eso se hace en Bases.

Guardado en el navegador (`datos/paquete.js`): las fuentes de 200 registros o más se comprimen y se escriben solo cuando cambian. Con 60 000 registros y siete variables, el estudio pasa de 8.7 MB a 0.3 MB. Si un trabajo guardado no se puede abrir, se conserva para descargarlo. Las evaluaciones con ficha siguen la misma regla: 5000 pasan de unos 4.5 MB a menos de la octava parte. La copia que se descarga va sin comprimir. La lista de Resultados muestra 100 filas y un botón para ver más.

Valor igual en todo el archivo (`fuente.fijos`): cuando un archivo no trae una columna, como la región, quien lo carga indica la opción que vale para todas sus filas. Se propone si el nombre, la hoja o el título nombran una sola opción de un cruce. En el expediente figura como "Igual en todo el archivo", no como un dato que llegó.

Plan de mejora (`dominio/mejoras.js`): en el detalle de cada persona se acuerda qué criterio mejorar, con acción, responsable y plazo. La app ordena los criterios, primero los críticos incumplidos y después los que más suman, y dice qué puntaje quedaría si se cumplen y lo demás sigue igual. Cuando la persona se evalúa de nuevo, el estado de cada mejora sale de su respuesta: cumplida, con avance, sin avance o sin dato. Antes de eso, depende del plazo. Va en el reporte de la persona, en Excel y, sin nombres, en el informe consolidado.

La ficha en Excel (`datos/ficha-hojas.js`): de la ficha sale el formulario para Kobo, con las respuestas obligatorias, los límites de cada número y las secciones que solo ve cada tipo de producción. La ficha también se descarga como tabla, con un criterio por fila, y se abre de nuevo después de cambiarla. Una tabla propia necesita una columna "Criterio". Las respuestas se escriben "Sí = 100; No = 0, incumple", o "De 0 a 50 m; Desde 0 = 0; Desde 5 = 100" si es un número. Los pesos que faltan se reparten por igual y los puntos que faltan se proponen. La ficha también dice cómo se llaman el lugar y el tipo de cada caso, como "Distrito" y "Tipo de escuela", y esos nombres salen en las pantallas, los archivos y el formulario. Nada cambia los puntajes hasta aplicar la ficha. El formulario se convirtió sin avisos con pyxform, el convertidor que usa Kobo, y falta subirlo a una cuenta.

Preguntas de evaluación (`dominio/medicion/evaluacion.js`, en Entregas, Informes): cada una lleva su criterio, los indicadores que la responden y la respuesta del equipo. El plan y la matriz en Excel muestran con qué se responde cada pregunta. El informe pone las cifras bajo cada una, y la presentación y la página de resultados llevan solo las que tienen respuesta. Con el criterio de impacto, el informe aclara que las cifras no estiman el efecto causal.

Ficha para llenar a mano (`cuestionarioDeFicha`, en `datos/ficha-hojas.js`): un Word con los criterios numerados y sus respuestas, uno por tipo. No muestra los puntos ni qué criterio es crítico, para que quien evalúa no responda según el puntaje.

Registro a mano (`modulos/registro-a-mano.jsx`, reglas en `dominio/registros.js`): una evaluación en papel se registra en Archivo con los criterios de su tipo. Lo que quede sin respuesta pasa a Por revisar. Cargar otro archivo no la quita, y se puede corregir o retirar.

Varios informes a la vez: Entregas, Informes descarga los cinco archivos en un .zip y dice cuáles quedaron desactualizados. En la evaluación con ficha se descargan los tres.

Identidad de la institución (`datos/aspecto.js`, panel en `modulos/medicion/aspecto.jsx`): nombre, logo, tres colores y letra. Van en la presentación, el Word, el resumen, la página de resultados, las fichas, el plan, el manual y el reporte por persona. La interfaz de Compás no cambia. El color principal se oscurece si no admite texto blanco. El secundario, que marca la medición anterior, se ajusta hasta tener un contraste de 3 a 1 con el blanco y de 1.8 a 1 con el principal, para distinguirlos también en una impresión en grises. El de acento es solo adorno. Los colores pueden tomarse del logo. La identidad se guarda en un archivo y se abre en otro estudio. Una letra que no esté instalada en el equipo de quien lee se reemplaza por una parecida.

Formato de los informes: la identidad y las partes incluidas se pueden copiar de otro estudio conservado en el navegador o de la evaluación con ficha. Los textos no se copian. "Volver al formato anterior" lo retira.

Hojas que no vienen de Kobo en la evaluación con ficha (`datos/kobo.js`): la tabla se busca bajo los títulos, sin totales, y las hojas con los mismos encabezados se unen. Una columna con otro nombre se propone si es la única que se parece a un dato y no se parece a otro. Las demás las elige una persona, y lo elegido se recuerda para la carga siguiente. Una respuesta escrita de otra forma, como "Cumple" donde la ficha dice "Sí" (`dominio/escrituras.js`), se decide una vez para todas las iguales. El registro no cambia, la decisión se retira en Por revisar, y el informe dice cuántas respuestas se leyeron así. Un criterio sin esa opción sigue por revisar.

Concordancia entre personas (`dominio/concordancia.js`, en Ficha): se carga aparte un archivo con los mismos casos evaluados por dos o más personas. Por criterio da el porcentaje de comparaciones iguales, el alfa de Krippendorff para categorías y los casos en que difieren. Dos números coinciden si caen en el mismo tramo de puntos. Una respuesta vacía no se compara, y dos registros de la misma persona tampoco. La app no dice si una concordancia es suficiente. Si hay una prueba cargada, el informe consolidado la resume junto a la ficha.

Periodos en la evaluación con ficha (`dominio/periodos.js`): el equipo define cada periodo por su fecha de inicio, en Archivo, y termina cuando empieza el siguiente. Una persona tiene una evaluación por periodo, código y tipo. Dos envíos dentro del mismo periodo siguen siendo repetidos. Todos los periodos se calculan con la ficha vigente. El cambio del conjunto usa solo a quienes fueron evaluados en ambos, se informa con su base y no afirma qué lo causó. Si falta un dato, el cambio de una persona es un rango. Un registro sin fecha, o anterior al primer periodo, queda sin periodo y se avisa.

Actualización de una fuente (`dominio/medicion/actualizar.js`): dos filas son la misma si son idénticas o tienen el mismo código. Se conserva la decisión cuyo valor original no cambió. Antes de aplicar se ve cuántos registros entran, cambian y salen.

Datos personales: Entregas busca correos, teléfonos, ubicaciones, números de 8 a 12 cifras, códigos de caso y posibles nombres en los textos que salen (`dominio/medicion/personales.js`). Se retiran del archivo, salvo lo que la persona conserve. La búsqueda es por forma: un nombre suelto o en minúsculas puede pasar.

Estándar desde una hoja (`dominio/medicion/desde-hoja.js`): un estudio nuevo puede partir de un archivo que ya existe. La app propone el identificador, la clase de cada columna, sus respuestas y sus rangos. No marca números de fila, texto libre ni posibles datos personales, y lo que no se marca no entra al estudio. También propone indicadores que la hoja ya permite calcular: el porcentaje que responde "Sí" en cada pregunta de "Sí" y "No", y el promedio de cada número, salvo años, fechas y códigos. El primero viene marcado y la persona elige. Al crear, se cargan los registros y aparece la cifra. Si ninguno se marca, queda un indicador por definir. Con dos columnas de fecha se propone el tiempo entre las que se siguen, y la edad si una es de nacimiento. Se marca solo si ningún registro las trae al revés.

Archivos difíciles (`datos/hojas.js`): se omiten títulos, totales y notas al pie. Una celda combinada hacia abajo vale para sus filas. Las hojas con los mismos encabezados, como una por distrito, se ofrecen unidas, con el nombre de cada hoja como columna. Un archivo con varias mediciones se carga por partes, y la app sigue con la que falta.

Cifras en los textos del equipo (`dominio/citas.js`): "Insertar cifra" escribe `{Nombre del indicador: cierre}` y cada archivo pone ahí la cifra de hoy. Hay también oraciones que se arman con los datos de hoy: la categoría más alta y la más baja, el mayor cambio y la distancia a la meta (`dominio/medicion/oraciones.js`). Dejan fuera las categorías con menos de 5 casos y dicen si los datos que faltan pueden cambiar el orden. Si el indicador cambia de nombre o sale del informe, el archivo dice "Cifra pendiente" y la pantalla avisa. También avisa si un porcentaje escrito a mano no está entre las cifras del informe ni es su complemento. Es una ayuda para revisar: un porcentaje equivocado que coincide con otra cifra no se avisa.

Cifras informadas (`dominio/medicion/informadas.js`, en Entregas): registro de las cifras que ya se comunicaron en un documento. Si después cambian los datos, muestra cuánto se movió cada una y por qué: fuentes retiradas o actualizadas, fuentes nuevas con las decisiones sobre sus valores, las demás decisiones y la definición. Las causas se miden siempre en ese orden y suman la diferencia; con otro orden, cada una podría ser distinta. El registro guarda la definición de ese día y huellas de las fuentes y decisiones, sin respuestas ni códigos. Inicio avisa si cambió el último registro y el expediente los lleva en la hoja "informadas". El informe compara cada cifra con la última vez que se informó: si difiere, lo dice en las limitaciones, y un anexo del Word da el documento, la diferencia y sus causas. El equipo puede quitar el anexo, no el aviso. Después de descargar un informe, sus cifras se pueden registrar desde la misma pantalla.

Efecto de cada fuente (`efectoFuentes`, en Resultados y en la hoja "efecto_fuentes" del expediente): la cifra que daría cada fuente sola y la que quedaría sin ella. Se recalculan solo los casos que esa fuente toca, con las mismas reglas de repetidos y de fuentes que se completan. Una prueba al azar lo compara con el cálculo completo. El Word lleva la misma tabla en la página de cada indicador, y se puede quitar.

Datos fijados (`dominio/medicion/fijados.js`, en Entregas): al fijar los datos de una medición, sus fuentes y decisiones no se pueden cambiar hasta que alguien los abre con su nombre y un motivo. Lo que estaba por revisar queda así y deja de aparecer en Revisión. `cambiarEstudio` rechaza el cambio, venga de la pantalla que venga. La definición no queda protegida: si un cambio en ella mueve una cifra fijada, Inicio lo avisa. La historia va en la hoja "fijados" del expediente. No es una firma ni impide editar el archivo por fuera.

SPSS y Stata (`datos/estadisticos.js`): se leen `.sav`, `.zsav` y `.dta` desde Stata 8 (formatos 113 a 119), con las etiquetas de valores en lugar de los códigos, las fechas como texto y los datos perdidos en blanco. Un perdido con etiqueta, como "No sabe", la conserva. Se ofrecen dos encabezados, las etiquetas de las variables y sus nombres, y se propone el que coincide con el estándar. Se comprobó con archivos escritos por pandas y pyreadstat, no por SPSS ni Stata. Compás no escribe `.dta`.

Base para SPSS (`dominio/medicion/base-estadistica.js`, `datos/sav.js`): Entregas descarga un `.sav` con una fila por registro contado, sin los repetidos apartados. Las respuestas van como números con su etiqueta, una pregunta de varias respuestas ocupa una variable por opción, y cada indicador tiene su variable, con la que el promedio en SPSS da la misma cifra que Compás. Lo que falta, está por revisar o no corresponde queda vacío, sin distinguirlo: el expediente en Excel sí lo distingue. Un texto se corta a 255 bytes. Se comprobó leyéndolo con pyreadstat (ReadStat), no con SPSS ni Stata. La evaluación con ficha tiene la suya (`dominio/base-ficha.js`), con la respuesta y los puntos de cada criterio y sin nombres.

Letra (`datos/aspecto.js`): Arial, Calibri, Cambria, Georgia o Times New Roman en el Word, la presentación y sus gráficos. Son las que ya traen Word y PowerPoint. La página de resultados usa la letra del equipo que la abre.

Tabulados (`dominio/medicion/tabulados.js`): además de las respuestas a cada pregunta, llevan la cifra de cada indicador en las mismas columnas. Se puede añadir un cruce doble, como grupo y región, que parte cada categoría del primero con las del segundo. Sus bases suelen ser pequeñas y se marcan con menos de 5 casos.

Informe con varios indicadores: la página de cada uno lleva sus cifras, sus gráficos, su comentario y sus límites. La comparación entre grupos, el efecto de cada fuente, los pasos de la cuenta y los casos en ambas mediciones van en un anexo por indicador, y su página dice dónde. Con dos a cuatro grupos, la tabla "Cambio por grupo" (`cambioPorGrupo`, en `datos/docx.js`) reúne el cambio de todos los indicadores y, si son dos grupos, la diferencia entre ambos con su rango. Si el equipo declaró una selección al azar y cada grupo tiene 30 casos o más en cada medición, lleva también su intervalo de confianza de 95 % (`intervaloDeDiferencia`, en `muestra.js`), que suma las varianzas de los dos cambios y usa el efecto de diseño declarado. En 12,000 muestras simuladas cubrió el valor verdadero entre 94 y 95 de cada 100 veces. También va en el resumen, la presentación y la página de resultados. No afirma qué causó la diferencia. Con más de cinco, las definiciones van en una sola tabla y, en los cruces de hasta seis categorías, cada indicador ocupa una fila en lugar de una columna. Una limitación que toca a más de la mitad nombra a los demás. Con más de ocho, la presentación da una lámina propia solo a los que tienen comentario. Si el Word numera más de 40 tablas, su lista deja fuera las de los anexos y lo dice.

Repeticiones y redondeo (`dominio/medicion/notas-de-informe.js`): si dos indicadores usan la misma pregunta con las mismas respuestas y la misma base, el Word la muestra una vez y dice en qué parte está. Si alguna base cambia, van las dos. Cuando el cambio que se ve difiere en una décima de la resta de las cifras que se ven, una nota lo explica: el cambio se calcula con las cifras completas.

Mapas y fotos (`dominio/medicion/imagenes.js`): hasta seis por estudio, con título, fuente y lugar (objetivos, trabajo de campo o anexo). Van en el Word, en la página para imprimir y, si el equipo lo marca, en la presentación. La página de resultados y el resumen no las llevan. Al cargarlas se reducen a 1400 px y pierden la fecha y la ubicación que guarda la cámara. Si se reconoce a alguien, confirmar su autorización queda a cargo del equipo.

Evolución por periodo (`dominio/medicion/informe-periodos.js`): en un estudio que solo tiene registros continuos, el informe, la presentación y la página de resultados llevan un gráfico por indicador y una tabla que los reúne, con las cifras del tablero. Un conteo o una suma muestra lo que ya había y lo nuevo de cada periodo. Un porcentaje, un promedio o una razón muestra la cifra de cada periodo. La meta de un conteo o una suma es del total y no se dibuja sobre los grupos. El periodo sale solo o se elige en Formato, y la parte se puede quitar. Con más de 16 periodos, la presentación lleva solo los gráficos. La tabla de seguimiento añade una hoja con todos los periodos.

Portada (`dominio/medicion/portada.js`): versión preliminar o final, entregable, quién lo elaboró y para quién. Todo es opcional. Una versión preliminar se indica también al pie de cada página del Word y de cada lámina. Los informes de la ficha tienen la suya.

Datos por pregunta (`dominio/medicion/completitud.js`): cuántos registros tienen dato en cada pregunta, entre aquellos a los que correspondía, sin los repetidos. Va en un anexo del informe, que se puede quitar, y en el informe de avance, que separa lo que está por revisar de lo que ya se dio por perdido. La app no dice qué porcentaje es suficiente.

Sintaxis (`dominio/medicion/sintaxis.js`, `datos/sintaxis.js`): Entregas descarga un `.zip` con `base.sav`, `indicadores.sps` e `indicadores.R`. Los dos últimos calculan cada indicador desde las respuestas, sin usar la columna que ya trae el resultado, y lo comparan con la cifra de Compás. Un dato que falta deja la condición sin resolver, igual que en la app. Si una fuente solo aporta a un indicador en algunos casos, unidos con otra fuente, esos casos se toman de la columna del indicador. La sintaxis no repite el orden de los datos: parte de la base ya ordenada. Se ejecutó con PSPP y con R (paquete haven) en más de 100 estudios inventados al azar, sin diferencias. No se probó en SPSS. Las pruebas la ejecutan si esos programas están instalados.

Pesos de muestreo: cada fuente puede indicar la columna que los trae, y una elección del estudio dice si las cifras los usan. Está apagada al inicio. Se cambia en Estándar o en Resultados, que muestra la cifra de las dos formas, y es parte de la definición fijada. Con pesos, un porcentaje es la suma de pesos de los que cumplen entre la de los que tienen dato, un promedio es la suma de peso por valor entre la suma de pesos, y la mediana es el valor que reúne la mitad del peso. La base siempre se cuenta sin ponderar. Un registro sin peso no entra en la cifra ni en su rango, y se dice cuántos son. Si dos fuentes traen pesos distintos para el mismo caso, va a Revisión y no entra hasta que alguien elija. Una medición en la que ninguna fuente trae pesos se calcula como si todos valieran lo mismo, y su comparación con otra que sí los usa lleva una reserva. Si dos fuentes de una medición los traen en escalas muy distintas, se avisa y no se corrige. Los informes no dan intervalos de confianza con pesos: hace falta el diseño de la muestra y un programa estadístico. La sintaxis de SPSS y R los usa, salvo en una mediana, y con pesos no se probó en esos programas. Las reglas están en `src/dominio/medicion/pesos.js`. El cálculo se comprobó con cuentas a mano y repitiendo cada registro tantas veces como dice su peso.

Preguntas repartidas (`datos/marcas.js`): si un archivo trae una columna por opción, con 1 y 0, "X" o el nombre de la opción, se juntan en una sola respuesta y la vista previa dice de qué columnas sale. Sin ninguna marca, la respuesta queda en blanco, porque no se sabe si no eligió ninguna o no respondió. Con dos grupos posibles, como "Antes" y "Ahora", no se junta ninguno.

Hojas giradas: si los nombres de las variables están en una columna y cada registro ocupa la suya, se ofrece la hoja con filas y columnas intercambiadas. La original sigue en la lista de hojas.

Hojas por módulo: si un libro trae una hoja por módulo, con preguntas distintas de los mismos casos, se ofrecen unidas por el código, con todos los casos. Si dos hojas traen el mismo dato y no coincide, quedan los dos y pasan a Revisión. No se unen si sus nombres dicen dos mediciones, si una repite códigos o si añade más de un quinto de casos, como un padrón.

Valor escrito solo al inicio de cada grupo (`datos/rellenar.js`): si el lugar o la medición están una sola vez al inicio de cada grupo y el resto queda en blanco, se repiten en su grupo. Fuentes lo muestra en una casilla que se puede quitar. No se hace con una respuesta: ahí un blanco es un dato que falta. Tampoco con una exportación de Kobo, donde cada fila es un envío completo.

Si otra hoja del libro también trae el código y preguntas del estándar, y no se está cargando, Fuentes lo dice con su nombre.

Tablas al costado: si una hoja trae dos o más tablas con los mismos encabezados, una junto a otra, se ofrece la hoja con las tablas una debajo de otra. El título de cada una queda como columna y, si dice la medición, separa las filas por medición. Un encabezado que se repite más abajo no cuenta como registro, y una fila de aclaraciones entre paréntesis bajo el encabezado se omite junto con los totales.

Hoja sin encabezados: si la primera fila se escribe como las de abajo, es un registro. Se le ponen encima "Columna A", "Columna B", y la vista previa avisa que las columnas se propusieron por sus valores.

Filas que no son registros: cuando los códigos tienen una forma común, como "H-001", se omiten el segundo encabezado en otro idioma y las firmas o la leyenda que siguen a una fila en blanco. Una fila con más de la mitad de sus celdas llenas o con un código nunca se omite por esta regla. La casilla para incluirlas está en la vista previa.

Filas ocultas en Excel o LibreOffice, por un filtro o a mano: se cargan con las demás y la vista previa ofrece omitirlas. Si la hoja se armó uniendo varias, solo se avisa.

Una columna por medición (`datos/por-medicion.js`): si una pregunta está dos veces, como "Tratamiento, línea base" y "Tratamiento, cierre", "LB" y "LF", "pre" y "post", con años o con la medición en la fila de arriba, se ofrece la hoja con una fila por caso y medición. Un caso sin ninguna respuesta en una medición no se cuenta en ella. Con años, la medición la elige la persona. También al crear un estudio desde una hoja.

Una hoja por medición: "LB" y "LF", "Línea base 2024" y "Cierre 2026", o dos hojas cualesquiera con casi los mismos códigos, se cargan una a la vez y no se unen por el código. Si el nombre no dice la medición, la elige la persona.

Varias mediciones en un archivo: se propone primero la que falta cargar. Si un código se repite una vez en cada "Año" o "Ronda", la vista previa lo dice y se carga una parte a la vez.

Hojas con una fila por respuesta: si el código se repite, una columna trae la pregunta y otra la respuesta, se ofrece la hoja con una fila por registro. Se reconoce porque la columna de preguntas nombra variables del estándar. Un código escrito solo en la primera fila de su grupo vale para las siguientes. Dos respuestas distintas a la misma pregunta se conservan juntas y pasan a Revisión. Una columna que cambia dentro del registro, como la hora, no se ofrece. Si hay una columna con la medición, cada medición es un registro aparte.

Fallas al dibujar (`modulos/resguardo.jsx`): si una pantalla falla, las demás siguen y se ofrece guardar una copia, deshacer el último cambio o ir a Inicio. Si falla toda la app, el estudio queda en la lista y se abre el de ejemplo. Nada se borra.

Códigos parecidos (`medicion/parecidos.js`): si el código no tiene un formato fijo, como un nombre de escuela, Revisión muestra los que difieren solo en tildes, espacios, signos, ceros a la izquierda o una letra. Con otro número son otro caso. No se unen solos: una persona dice si son el mismo, y queda como corrección del código.

Fecha de la medición: texto libre por medición, que se escribe en Fuentes. Sale junto a la cifra, en la comparación, en los informes y en la ficha del expediente. No cambia ningún cálculo.

Seguimientos: un estudio puede tener línea base, hasta cuatro seguimientos y cierre. El segundo se ofrece cuando el primero ya tiene una fuente cargada o prevista, y así con los demás. En una columna, "Seguimiento 1" y "Seguimiento" son la misma medición.

Fuentes para otra medición: "Repetir en otra medición", en Fuentes previstas, copia lo que se pidió en una medición a otra, con el mismo responsable, los mismos registros e indicadores a su cargo y otra fecha límite. Las que ya existen no se repiten.

Entregas cifradas (`datos/cifrado.js`): si se activa, la página de entrega lleva una llave pública y el archivo que devuelve solo se abre con la privada, que está en el estudio (ECDH P-256 y AES-GCM). El responsable no escribe contraseñas ni puede volver a abrir su archivo. Quien tenga el archivo del estudio sin contraseña tiene también la llave. Si el estudio se pierde, las entregas cifradas no se recuperan. Activarlo no cambia las páginas ya enviadas. No van cifradas la página, las plantillas de Excel ni las consultas.

Página de entrega (`dominio/medicion/encargo.js`, `datos/pagina-entrega.js`, `modulos/medicion/pagina-entrega.jsx`): un archivo .html que se envía al responsable de una fuente prevista en lugar de la plantilla de Excel. Es esta misma app con un estudio reducido dentro. La persona carga su hoja, empareja las columnas, corrige lo que no cumple el estándar y descarga un archivo de entrega. Ese archivo se carga en Fuentes con los demás y, si no contradice nada, varias entregas se unen de una vez. La página no lleva la semilla, el padrón, otras fuentes, otras personas, las metas ni cuánto mueve cada dato el resultado. La entrega solo lleva las columnas emparejadas. Si la persona tiene a su cargo una región y su hoja trae otras, la página lo avisa y permite retirar esos registros. Si su fuente ya llegó por otro medio, la entrega se trata como otra versión de esa fuente. Nada se envía por internet.

Panorama (`dominio/medicion/panorama.js`), dentro de Resultados: una fila por territorio, grupo u otro cruce y una columna por indicador, con la cifra de cada medición o el cambio entre la primera y la última. Cada celda abre su indicador con ese cruce y dice la misma cifra. El tono del fondo solo compara categorías dentro de un indicador, cuando hay tres o más con al menos 5 casos con dato.

Buscador (`dominio/buscar.js`, `modulos/buscador.jsx`): se abre con Ctrl K, ⌘ K o la lupa. Encuentra pantallas, acciones, indicadores, variables, fuentes, registros y personas, sin tildes y por otros nombres. Con una falta de escritura muestra lo más parecido, salvo en los códigos: un código parecido es otro caso. Una acción lleva a su pantalla y no se ejecuta sola.

Varios estudios (`datos/estudios.js`): al crear o abrir otro estudio, el anterior queda en este navegador y se vuelve a abrir desde Estudios. Si no cabe, la app pide guardarlo antes en un archivo. Entregas también avisa qué cambió desde la última copia en un archivo.

Archivo con contraseña (`datos/cifrado.js`): el estudio se comprime y se cifra en el equipo con AES-GCM de 256 bits. La clave sale de la contraseña con PBKDF2, SHA-256 y 600 000 vueltas, con sal y vector nuevos en cada archivo. La contraseña no se guarda ni se puede recuperar. Se pide al abrir el archivo y al unir una copia. La copia del trabajo de la evaluación con ficha también puede llevarla. Las entregas de los responsables y el expediente todavía salen sin cifrar.

Trabajo en curso: los filtros y lo escrito a medias se conservan al cambiar de pantalla (`estado/sesion.js`). Con la app abierta en dos pestañas, ambas muestran lo último que se guardó.

Informes en inglés (`dominio/medicion/idiomas-informe.js`, `textos/traductor.js`, `datos/en-ingles.js`): en Entregas, Informes, se elige español o inglés para el informe, el resumen, la presentación, la página de resultados y la tabla de seguimiento. Las preguntas y respuestas salen de la versión en inglés del formulario, que llega con el XLSForm o se escribe en Estándar, Formulario, Idiomas. Los nombres de los indicadores y los textos del equipo se escriben en "Textos en inglés". Las frases propias del informe están en `textos/ingles.js`. La app no traduce lo que escribe el equipo: lo que falta sale en español y se avisa cuánto es. Si el español cambia después, la traducción queda por revisar. El cálculo es el mismo: se hace sobre el estudio en español, con cada texto entre marcas invisibles, y al final se cambian solo los textos. Una frase nueva en un informe necesita su par en `textos/ingles.js`, y `pruebas/ingles.test.mjs` falla si no lo tiene. Las fichas, los tabulados, el avance, el plan y el manual salen solo en español.

Ayuda: Resultados, Estándar, Fuentes, Revisión y la página de entrega tienen un recorrido (`textos/recorridos.js`). Se ofrece una sola vez, en Resultados y en la página de entrega.

### Uso como programa de escritorio

- Cada pantalla ocupa todo el ancho de la ventana y su barra de título queda fija. Inicio y Entregas usan dos columnas desde 1360 px. Resultados pone la lista de indicadores a la izquierda y el elegido a la derecha desde 1000 px. Todo está en `src/estilos/escritorio.css`.
- El pie muestra si el trabajo está guardado, los registros y la última actualización. A los diez segundos, el aviso con "Deshacer" deja de tapar el contenido y pasa al pie.
- Ctrl (⌘ en Mac) con un número del 1 al 9 abre una pantalla. En un navegador esa combinación cambia de pestaña, así que ahí se usa Alt (⌥). El número de cada pantalla está en `navegacion.js`. F1 ("?" en Mac) muestra la lista de atajos. El menú "Ir" del programa y el buscador muestran las mismas teclas.
- En Mac, la primera fila de la app es la barra de la ventana: lleva sus tres botones, se arrastra desde ahí y el estudio se nombra una sola vez. `precarga.cjs` avisa cuando la ventana está a pantalla completa. En Windows queda la barra del sistema, porque sin ella no se ve el menú.
- Con ratón, los controles miden 32 px y su letra 13 px. Con el dedo siguen en 44 px.
- Un repetido que no suma se nombra aparte en Registros. El pie e Inicio cuentan solo los que suman.
- Quien revisa se propone con el nombre de este equipo cuando el estudio no tiene otro (`useRevisor`).
- El archivo del que se abre un estudio cuenta como su copia.
- Las flechas recorren una lista que lleve `data-flechas`, con el selector de sus elementos. Con un registro abierto pasan al anterior o al siguiente.
- El clic derecho repite acciones que ya están a la vista (`conMenu`, en `src/ui/contextual.jsx`). Dentro de un campo o con texto elegido queda el menú del sistema.
- Un archivo se puede soltar en cualquier lugar de la ventana. Un estudio se abre, y lo demás va a Fuentes con su vista previa, o a la pantalla abierta si lee archivos (`useSoltados`, en `src/ui/soltados.jsx`).
- El programa instalado define `globalThis.compasEscritorio` y `globalThis.compasAbrirArchivo`. Sin ellos la app funciona igual en un navegador.

## Evaluación con ficha

| Pantalla | Tarea |
| --- | --- |
| Resultados | Lista con puntaje y resultado de cada evaluación. Al abrir una se ve la cuenta completa: respuesta, puntos por peso y aporte |
| Por revisar | Respuestas vacías, no reconocidas o fuera de rango, registros repetidos, datos de identificación y posibles repetidos con otro código. Cada uno se corrige o se confirma ahí mismo |
| Regiones | Resultados por región, mediana del puntaje, puntaje por sección y criterios con menor puntaje |
| Ficha | Partes, secciones, criterios, pesos, opciones, criterios críticos y mínimos. Antes de aplicar un cambio muestra qué evaluaciones cambian de resultado. Da el formulario para Kobo. Se descarga y se abre en Excel, con un criterio por fila. También arma un borrador desde un XLSForm |
| Archivo | Carga de Excel o CSV con vista previa de lo que cambia, copia del trabajo y archivos de ejemplo |
| Reporte | Una persona, listo para imprimir. También se descargan todos los de la lista en un solo archivo |

## Uso inmediato

Abrir `publicado/app.html` con doble clic. Funciona sin internet y ya trae los datos de ejemplo.

Para probar una segunda carga en la evaluación con ficha: Archivo, Elegir archivo de Kobo, `ejemplo/exportacion-ejemplo-actualizada.xlsx`. Debe anunciar 4 registros nuevos, 3 con datos distintos, 47 iguales y 41 que dejan de estar, porque el archivo no trae los de 2025.

## Desarrollo

Requiere Node 22.

```bash
npm ci               # instala las dependencias de package-lock.json
npm run construir    # genera publicado/app.html
npm run probar       # las de pantalla usan el archivo construido
npm run revisar      # pantallas en Chromium, en cinco tamaños. Necesita Playwright
npm run ejemplo      # vuelve a generar los datos inventados, el XLSForm y las exportaciones
npm run capturas     # imágenes aproximadas en /tmp/capturas. Necesita python3 con weasyprint y pillow, y pdftoppm
```

Si se cambia algo en `src/`, hay que construir antes de probar. Trabajar en una copia local de la carpeta y no instalar `node_modules` dentro de la carpeta compartida.

## Organización

```
src/
  dominio/medicion/  línea base: estandar.js (modelo y definición), editar.js (cambios), evaluar.js (condiciones en un registro), ordenar.js, indicador.js, xlsform.js y entregas.js
  dominio/       reglas de la ficha, sin interfaz: ficha.js (validación), evaluar.js (puntaje), registros.js (repetidos, correcciones), resumen.js
  datos/         fuentes.js (empareja columnas), ficha-xlsx.js, xlsx.js, csv.js, kobo.js (interpreta la exportación), xlsform.js, almacen.js, descargas.js, resultados-xlsx.js
  estado/        tienda.js: trabajo guardado, avisos y deshacer
  modulos/       una pantalla por archivo; las de línea base, en medicion/. el mapa, la frase y el formulario, en medicion/constructor/. reporte/documento.js genera el reporte como HTML
  ui/            botones, campos, panel, regla de puntaje y recorrido de ayuda
  textos/        formatos, estados y pasos de ayuda
  estilos/       tokens.css tiene todos los colores y medidas
  ejemplo/       ficha.js (editable) y registros.json (generado)
ejemplo/         formulario XLSForm, exportación en Excel y CSV, y exportación actualizada
pruebas/         calculo, archivos y pantallas
scripts/         construir, generar-ejemplo y revisar-navegador
publicado/       app.html, un solo archivo
```

## Lienzo

`src/dominio/lienzo/` calcula y `src/ui/lienzo.jsx` dibuja. No conocen los formularios ni los indicadores.

- `camara.js`: acercar hacia el puntero, encuadrar y llevar un elemento a la vista.
- `trazado.js`: una columna por sección y un carril por pregunta de origen, para que las flechas no pasen por encima de las tarjetas. Una sección se puede mover, y "Reordenar" la devuelve a su lugar.
- `dominio/medicion/grafo-logica.js` convierte las condiciones, listas, cálculos y reglas de un estudio en nodos y flechas. Un cálculo que no decide nada queda fuera y se cuenta aparte.
- `dominio/medicion/tramos.js` reparte el formulario en secciones para probarlo y dice qué falta en cada una.

Una condición solo puede salir de una pregunta anterior: el mapa ofrece las mismas que los ajustes de la pregunta. "Tiene respuesta" y "distinto de" se guardan como las respuestas que las cumplen. Una condición de "está vacía" no se ofrece, porque un dato que falta no es una respuesta.

## Acabado de Preguntas e Indicadores

- Cada pregunta lleva el mismo número en Preguntas, Indicadores, los avisos y la prueba (`numerosDe`, en `dominio/medicion/en-orden.js`). Lo que no está en una sección se nombra por sus números, como "Preguntas 1 a 3".
- En "Indicador nuevo", una escala ofrece el promedio de sus puntos. Compás crea el cálculo que lo sostiene y, si ya hay uno igual, usa ese. Propone marcadas las respuestas que pasan del punto medio (`conPuntaje` y `respuestasAltas`, en `crear-indicador.js`).
- La historia de un elemento empieza cuando se creó. Otro pudo llevar antes el mismo nombre de columna. Si se retiró y volvió, conserva la anterior.
- El aviso de algo que se añade va directo al pie, con "Deshacer", para no tapar lo nuevo.
- Enter en la última opción vacía la quita y lleva el foco al botón que añade la pregunta siguiente. En el nombre de una sección o de un cuadro lleva a su contenido.
- El XLSForm se muestra por hojas, con el número de fila del Excel.

## Controles contra errores de llenado

- `dominio/medicion/propuestas.js` propone controles a partir del texto de cada pregunta, su unidad y lo que usan los indicadores: límites ("días a la semana" no pasa de 7), fechas que no pasan del día del registro, opciones como "Ninguno" que no se combinan, un máximo de respuestas si el texto lo pone, reglas entre una parte y su total, un inicio y su final o un mínimo y su máximo, y respuesta obligatoria en lo que usa un indicador.
- Cada propuesta dice su motivo y se añade o se omite, en la pregunta abierta o en el panel del formulario. Ninguna se aplica sola. Un límite puesto a mano se respeta, salvo que admita algo imposible. No se propone lo que dejaría el estudio con un error.
- Un estudio nuevo lleva una pregunta "Fecha" que ya no admite una fecha posterior al día del registro. Se puede desmarcar.
- "No posterior al día del registro" se comprueba al llenar, con `today()` en Kobo. En los datos que llegan de otra fuente valen la primera y la última fecha, para que el resultado se pueda repetir otro día.
- El máximo de respuestas también se comprueba en los datos que llegan: si hay más, la respuesta queda por revisar.
- Las preguntas obligatorias llevan `required_message`. Si la pregunta tiene un código para "no sabe", el mensaje lo dice, para que nadie invente un número. Cada pregunta admite un mensaje de error propio, que se traduce y se conserva al traer un XLSForm.
- "Probar" muestra los mismos mensajes que lleva el XLSForm (`avisoDeLimite` y `avisoObligatoria`, en `avisos.js`).
- Las frases que reconoce están en español y son pocas. Faltan formatos para texto, como un teléfono o un documento, y el máximo de respuestas en preguntas por integrante.

## Encuesta sencilla con código QR

Para quien no conoce XLSForm ni prepara informes. El ejemplo es la encuesta al público de una obra de teatro (`?ejemplo=teatro`), y nada de esto es un tipo de estudio aparte.

- **Fecha automática** (`auto: true` en la variable fecha). La pone el formulario con el día en que se llena (`today` en XLSForm), no se pregunta ni se cuenta. Un estudio nuevo la trae así. Se cambia en los ajustes de la fecha.
- **Pregunta según la respuesta** (`armar.js`, `preguntaSegun`). Desde una escala, un sí o no, una puntuación o una pregunta de opciones se añade otra que solo se hace con ciertas respuestas. En una escala se separan las dos primeras y las dos últimas. De 0 a 10, hasta 6 y desde 9. En estrellas, hasta 2 y desde 4.
- **Evolución por pregunta** (`evolucion.js`). La cifra de cada semana, mes, trimestre o año, sin indicador: el promedio de una escala o de un número, o el porcentaje de "Sí". Un periodo sin respuestas corta la línea y no vale cero. Una pregunta que separa los resultados no la lleva. En automático se usan semanas hasta 14 semanas. Sale en el tablero, el informe, la presentación y la página.
- **Publicación** (`publicacion.jsx`, `datos/cartel.js`). El enlace de la encuesta, su código QR y un cartel A4 con el color y el logo de la institución. El código se dibuja en el equipo, solo contiene el enlace y no vence. La franja superior muestra el código, el estado y el enlace. Debajo van las respuestas recibidas por semana y el cartel. Si las preguntas cambian después de publicar, lo avisa y ofrece actualizar. Un enlace escrito a mano se usa al confirmarlo.
- **Cuenta de Kobo** (`cuenta-kobo.jsx`, `escritorio/kobo.cjs`). Solo en el programa de escritorio. Crea la encuesta en la cuenta de la institución, permite responder sin usuario, trae el enlace y después las respuestas. Estas pasan por el mismo camino que un archivo, así que se comprueban igual y una actualización conserva las correcciones. En el navegador quedan los pasos a mano.
- **Presentar** (`presentar.jsx`). Las láminas del PowerPoint a pantalla completa, desde Tablero y Entregas. Flechas para pasar y Esc para salir.

## Tableros

Gonzalo pidió el 1 ene 2027 que la app genere un tablero "en automático siempre", y que quien sepa más de datos arme el suyo o su propia presentación.

- **Cuadro** (`dominio/medicion/cuadros.js`). Es la pieza de todo tablero: un dato (los registros, un indicador o una pregunta), qué se cuenta, cómo se separa y con qué forma. La forma se propone según el dato: reparto en barras, tiempo en columnas si se suma y en línea si es un promedio o un porcentaje, y grupos en barras. Solo se ofrecen las que sirven para ese dato.
- **Automático** (`tableros.js`, `automatico`). Se calcula cada vez y no se guarda, así que siempre incluye lo último. Primero van los indicadores. Con menos de tres, los acompañan el número de registros y la cifra que resume cada pregunta: el promedio de una escala o el porcentaje de "Sí". Sin indicadores, la primera escala o puntuación abre el tablero con su evolución, y el número de registros queda en la lista. Muestra hasta 12 preguntas, y las demás están en Resultados.
- **Propio** (`tablero-propio.jsx`, `agregar-cuadro.jsx`). Se guarda en `estudio.tableros` y va en la copia del estudio. Tiene secciones de una a cuatro columnas, o con un cuadro grande y los demás al lado. "Agregar cuadro" pide el dato y muestra sus gráficos ya hechos con las cifras del estudio. Cada cambio se deshace. Las cifras se calculan al abrirlo: nunca quedan congeladas.
- **Presentación propia** (`datos/tablero-pptx.js`). "Presentar" y "Descargar en PowerPoint" usan el mismo tablero. Cada fila de gráficos es una lámina, las cifras solas van juntas hasta ocho, y un texto ocupa la suya. Los gráficos se editan en PowerPoint.

Reglas:

1. El último periodo, o la respuesta más frecuente, va en el color de marca y los demás en uno más claro. En lo acumulado, el color de marca señala lo nuevo de cada periodo.
2. El color separa hasta cuatro grupos. Con más, el cuadro lo dice y pide otra comparación.
3. Con un filtro, la cifra no se compara con la meta, porque la meta es del total.
4. Un cuadro cuyo dato ya no está en el estudio lo dice y no detiene a los demás. Si una pregunta o una respuesta cambia de nombre, sus cuadros la siguen.
5. Un periodo sin respuestas no es un promedio de cero. Un conteo de registros sí es cero.
6. Lo principal va sobre el color de marca, con su cifra en grande, y lo demás en tarjetas blancas. Es la jerarquía de Publicación, que Gonzalo aprobó el 1 ene 2027. Un cuadro que compara grupos, una tabla o un texto se quedan en blanco, para que sus colores se distingan.
7. El cuadro grande tiene una altura máxima: al editar, queda a la vista mientras se recorren los de al lado.
8. Una puntuación dice sobre cuánto: "8.1 de 10 puntos". "Por semana" es lo de cada semana, y lo que se suma se llama "Acumulado por semana".
9. Las notas de un reparto van al pie, para que las barras de una fila empiecen a la misma altura.

Elegido por Claude, sin revisar por Gonzalo: los tableros propios no entran en el control de cambios, igual que el aspecto de los informes. Falta dispersión, mapas y filtros dentro de una presentación, y llevar un tablero propio a la página de resultados o al Excel.

## Versiones, duración y listas

- `dominio/medicion/comparar-formulario.js` compara dos XLSForm por sus hojas. Sirve igual para una versión descargada de Compás y para el archivo que está en Kobo. El estudio guarda las últimas cinco descargas en `descargas`.
- Una pregunta con el mismo texto y tipo, y otra columna, es la misma con otro nombre. Una sección con otro título es la misma si conserva más de la mitad de sus preguntas.
- Dejan de coincidir con los registros ya recogidos una pregunta retirada, otro nombre de columna, otro tipo o una respuesta retirada. La app lo avisa y no lo impide.
- `dominio/medicion/duracion.js` estima cuánto tarda el formulario con 60 registros simulados, que siguen las condiciones. Muestra desde el décimo más breve hasta el más largo. Los tiempos de `RITMO` son supuestos de Compás, sin contrastar con entrevistas reales.
- `dominio/medicion/banco-de-listas.js` trae listas de respuestas. Las que guarda la persona quedan en el equipo (`compas.listas`), no en el estudio, y sirven para otros. Usar una lista copia sus opciones: cambiarla después no altera las preguntas.

## Orden de botones y contenedores

Gonzalo pidió el 1 ene 2027 orden, simetría y márgenes iguales en todos los botones y contenedores, sin botones en mosaico. Estas reglas valen para toda pantalla, también las nuevas. `npm run revisar` las mide (`scripts/orden.mjs`) en cada vista y en los tres tamaños, y falla con el lugar. `ORDEN=solo npm run revisar` corre solo esa medición.

1. El texto de un botón va centrado, con su icono si lo lleva, también en una columna.
2. Un grupo de botones va en una fila. Si no cabe, todo el grupo pasa a una columna de botones del mismo ancho. Nunca queda en varias filas de ancho distinto. Dos botones seguidos en un panel, uno debajo del otro, también forman un grupo y miden lo mismo de ancho.
3. En una fila, los botones, los campos y las tarjetas miden lo mismo de alto.
4. En una lista, las acciones de las filas forman una columna del mismo ancho, pegada al borde derecho.
5. Un contenedor tiene el mismo margen a la izquierda y a la derecha, y todo lo que lleva dentro empieza y termina en esos bordes.
6. La distancia entre las partes de un contenedor es la de su escala, y nunca pasa de 40 px.
7. Una oración que se edita por partes se lee en dos columnas: la palabra que une y la parte que se elige, con todas las partes del mismo ancho.
8. En una pregunta abierta, el texto, la ayuda, la respuesta y el pie comparten sus dos bordes.
9. Los contenedores que se leen juntos forman columnas iguales. Una última fila incompleta deja el espacio libre y no estira sus tarjetas.
10. Lo que se abre o se controla encima de un lienzo tiene su propia franja y no tapa lo dibujado. El contenido se adapta al ancho antes de cortarse.
11. Un texto de apoyo dice una sola cosa y solo si hace falta para decidir. No junta datos sin relación ni explica un término que ya se explicó.
12. Cada pantalla tiene una sola cosa principal, con su cifra grande. Después va el contenido de trabajo, y al final, sin recuadro, lo que se usa de vez en cuando. La franja de color queda para lo primero que hay que atender, y no aparece si no hay nada. En Tablero lleva la cifra principal.

Piezas comunes, que se usan antes de escribir una clase nueva:

| Pieza | Uso |
| --- | --- |
| `.botones` | Grupo de botones. `src/ui/grupos.js` mide si cabe y lo pasa a columna |
| `.botones--iguales` | Acciones del mismo peso en partes iguales de la fila |
| `.botones--parejos` | Los grupos de varias tarjetas vecinas, en las mismas dos columnas iguales |
| `.par` | Dos contenedores iguales, uno junto al otro. Si queda uno, ocupa todo el ancho |
| `.con-acciones` | Lista con una columna de acciones del mismo ancho |
| `.frase` | Oración que se edita por partes |
| `.principal` y `.gran-cifra` | La tarjeta principal de la pantalla y su cifra |
| `.secundaria` y `.secundarias` | Sección sin recuadro, y su rejilla de dos columnas |
| `.sigue` | Franja de color de Inicio, con lo primero por atender |

La medición no dice si una pantalla se ve bien. Antes de mostrarla se mira entera en la ventana de la app, a 1024 y a 1440 px.

## Reglas de pantalla con prueba

`pruebas/criterio.test.mjs` falla si alguna deja de cumplirse.

- El número de preguntas sale solo de `cuantasPreguntas`, en `src/dominio/medicion/control.js`. No cuenta el código automático, los cálculos, las notas ni el consentimiento.
- Un registro con un dato que espera a una persona figura "Por revisar", lo use o no un indicador.
- `useSesion` recuerda filtros, vistas y textos sin guardar también al recargar. Con `false` como tercer argumento no lo hace: es para archivos leídos, que pesan mucho.
- Un filtro con una sola posibilidad no se muestra.
- La letra de cada sistema mide distinto. `LETRA="DejaVu Sans" npm run revisar` repite la revisión con una más ancha.
- En `src/estilos/`, los colores y los tamaños de letra salen de `tokens.css`.

## Reglas del cálculo

1. Cada respuesta vale de 0 a 100 puntos. Un criterio con varias respuestas suma los puntos de las marcadas, hasta 100, y puede tener una opción que no se combina, como "Ninguna". La sección es el promedio ponderado de sus criterios, la parte el de sus secciones y el total el de las partes.
2. Las partes suman 100 %. Dentro de cada parte, las secciones que usa cada tipo de producción también suman 100 %. Con otra suma, la ficha no se puede aplicar y la app dice cuánto falta o sobra.
3. "No aplica" sale del cálculo y su peso se reparte dentro de la sección. Si toda la sección no aplica, se reparte dentro de la parte. Si toda la parte no aplica, no hay puntaje.
4. Una respuesta vacía, no reconocida o fuera de rango no vale cero. Deja la evaluación incompleta y se informa entre qué valores quedaría el puntaje.
5. Un criterio crítico incumplido define el resultado, sin importar el puntaje. Con peso 0, solo alerta.
6. El puntaje se redondea a un decimal y ese número es el que se compara con los mínimos.
7. Hay una evaluación por código y tipo de producción. Si se repite, se usa la de fecha más reciente hasta que alguien elija.

## Decisiones

| Decisión | Motivo |
| --- | --- |
| Corre en el navegador, sin servidor | Los datos de las personas no salen del equipo, no hay cuentas que administrar y no cuesta alojarla |
| Un solo archivo HTML | Se copia, se envía o se abre sin instalar nada. Quien la mantenga no depende de un servicio |
| React con esbuild, sin TypeScript | La ficha es un formulario grande que cambia de forma. Es una librería conocida y con mucha documentación |
| Lector y escritor de Excel propios sobre `fflate` | La versión de SheetJS que está en npm (0.18.5) tiene fallas de seguridad conocidas y las exportaciones de Kobo son simples |
| La ficha es un archivo de datos | Cada región puede tener la suya sin cambiar el programa |
| Los cambios de la ficha quedan en borrador | Un peso a medio escribir no altera los resultados |
| Las correcciones no tocan el registro | El reporte muestra el valor anterior, el nuevo y el motivo, y se pueden retirar |
| Solo se guardan las columnas que usa la ficha | Se conserva el mínimo de datos personales. A cambio, si se añade un criterio hay que volver a cargar el archivo |
| Repetidos con otro código: se avisa y no se unen | Dos personas pueden llamarse igual |
| Compás es para computadora, Mac y PC | Lo decidió Gonzalo el 31 dic 2026. La composición de teléfono que ya existía se conserva, sin más trabajo ni revisión |

El recorrido de ayuda (`ui/ayuda.js`) y `scripts/revisar-navegador.mjs` parten de las piezas generales del criterio de Gonzalo para apps web.

## Comprobado

- Pruebas. En línea base: cifra, rango, propuestas, repetidos, efecto de cada decisión contra el recálculo completo, comparación, expediente y un estudio creado desde cero. En la ficha: cuentas hechas a mano, pesos que no suman 100, criterio crítico incumplido o vacío, "no aplica" en un criterio, una sección y una parte, extremos de rangos y tramos, repetidos, correcciones, 3000 casos al azar, archivos dañados y el recorrido de cada pantalla.
- Se alteró el cálculo a propósito en cuatro lugares y las pruebas lo detectaron.
- Los XLSForm, también con varios idiomas, conteos, datos de control y preguntas por integrante, pasan pyxform y ODK Validate.
- LibreOffice recalcula las fórmulas del expediente en cuatro estudios de prueba, también con conteos y porcentajes de un total, y obtiene las cifras de la app. Al cambiar un valor en la hoja "base", la cifra cambia. Además, en 30 estudios armados al azar se borraron los resultados guardados y las 82 cifras y rangos recalculados coinciden.
- `pruebas/formas.test.mjs` escribe la misma información de formas distintas (columnas en otro orden, mayúsculas, por bloques, una hoja por región, girada, con marcas, con títulos y totales) y comprueba que la cifra sea la misma.
- `pruebas/azar.test.mjs` arma 400 estudios con una semilla fija y compara la cifra con una cuenta aparte, escrita sin el código de la app. También comprueba que, al resolver lo pendiente, la cifra cae en el rango anunciado.
- `npm run revisar` no encuentra fallas en ninguna vista, en 3 tamaños de computadora en Chromium.
- Diecinueve pantallas en WebKitGTK 2.52, que usa el mismo motor que Safari, a 1280 y 390 px: sin errores ni desbordes. Ahí también se descargan todos los informes, se carga un Excel y se añade una imagen. Falta Safari en un equipo de Apple.
- 40 archivos de los ejemplos y 215 de 24 estudios armados al azar (Word, PowerPoint y Excel) pasan sin errores el validador de Microsoft (Open XML SDK, reglas de Microsoft 365). No reemplaza abrirlos en Office.
- El Word y el PowerPoint cumplen el esquema de Office Open XML y se revisaron en imágenes con LibreOffice, que no dibuja la línea entre los puntos del gráfico del Word.
- Las pantallas se revisaron en imágenes de 1440, 1024 y 360 px de ancho, y el reporte en hojas A4.
- 3000 evaluaciones se calculan en cerca de 0.25 segundos.

## Sin comprobar

- **El lienzo con un formulario muy largo o un panel táctil.** Se revisó con 24 preguntas y con ratón y rueda simulados.
- **La duración estimada.** Falta compararla con la hora de inicio y de fin de registros verdaderos.
- **Safari en un equipo de Apple y Windows.** Las pantallas se revisaron en Chromium y diecinueve de ellas en WebKitGTK, con el tamaño de un teléfono simulado.
- **Word y PowerPoint.** Los archivos no se abrieron en los programas de Microsoft.
- **Una cuenta de Kobo.** La exportación es simulada. Falta subir el XLSForm, llenar registros y cargar la exportación verdadera.
- **Publicar en Kobo desde Compás.** Se probó contra un servidor de mentira (`pruebas/kobo-falso.mjs`) hecho con la documentación de Kobo. Falta una cuenta verdadera: crear la encuesta, responderla desde un celular y traer las respuestas. El permiso para responder sin usuario y el cambio de una encuesta ya publicada no están descritos en su documentación pública. Falta ver la clave guardada con el llavero de Mac y de Windows.
- **El cartel impreso.** El código se leyó con un programa, no con la cámara de un teléfono ni en papel.
- **Una ficha real.** Las reglas del cálculo son supuestos razonables hasta contrastarlas con los términos de referencia y una ficha en uso.

## Pendiente, en orden de importancia

1. Abrir la app en Safari y en Windows, y corregir lo que aparezca.
2. Subir `ejemplo/formulario-ejemplo.xlsx` a una cuenta de Kobo de prueba y cargar su exportación.
3. Contrastar las reglas con una ficha real: qué hacer con "no aplica", con las respuestas vacías y con los repetidos.
4. Una ficha distinta por región dentro de la misma evaluación. Hoy cada evaluación tiene una sola ficha. En el mismo navegador puede haber varias evaluaciones, cada una con la suya (`datos/evaluaciones.js`, en Archivo).
5. Grupos repetibles de Kobo en la evaluación con ficha. La carga avisa qué hojas no usa.
6. Protección de datos si se usa con personas reales: contraseña también en las entregas, y borrado al terminar en equipos compartidos.
7. Actualizar solo, cada cierto tiempo, las respuestas de Kobo mientras el tablero está abierto. Hoy se traen con un botón.

Límite conocido: el navegador guarda unos 5 MB, cerca de 7000 registros con la ficha de ejemplo. Si no cabe, la app muestra "Sin guardar" y pide descargar una copia.

## Dudas para Gonzalo

1. ¿Tienes los términos de referencia originales? No aparecieron y las reglas se apoyan en un resumen.
2. ¿Quién usaría la app: el equipo técnico, las personas que evalúan o el comité que decide?
3. ¿Una respuesta vacía debe impedir el puntaje, como ahora, o contar como cero?
4. ¿Una persona con dos tipos de producción recibe dos resultados, como ahora, o uno solo?

## Límites

- No reutilizar texto, tablas ni diseño de propuestas de terceros.
- No usar código, diseño, nombre ni datos de otros proyectos.
- No poner nombres ni logos de instituciones en la app.
- Usar solo datos inventados. No conectar cuentas reales de Kobo sin que Gonzalo lo pida.
- No contactar ni enviar nada a nadie sin consultarlo con Gonzalo.
- La app no afirma que alguien esté certificado o aprobado.

## Programa de Mac y Windows

La carpeta `escritorio/` abre `publicado/app.html` como un programa, con ventana, menú y archivos propios (Electron). No hay una segunda versión de la app: `preparar.mjs` toma el archivo publicado y solo cambia dónde se guarda y las frases que hablan del navegador. `src/modulos/escritorio.jsx` responde al menú y no se monta en un navegador.

- **Guardado**. Cada cambio se escribe en la carpeta de datos del programa, sin el límite de unos 5 MB del navegador. Antes del primer cambio del día se guarda cómo estaba, durante 14 días (Archivo, Abrir un respaldo).
- **Archivos**. Un estudio se guarda como `.compas`, que es el mismo contenido del `.json` anterior. Los dos se abren. Al cerrar se pregunta solo si el archivo elegido quedó atrás. Aunque no se guarde, el cambio sigue en Compás. Si otra persona cambió el archivo, se avisa antes de reemplazarlo. Un archivo con contraseña la conserva.
- **Internet solo para Kobo**. El programa cancela toda conexión de la pantalla. La única salida es `kobo.cjs`, hacia los dos servidores públicos de Kobo y solo cuando la persona pulsa un botón. La clave de la cuenta se guarda cifrada por el sistema, no llega a la pantalla y no entra en el estudio. Si el sistema no puede cifrar, dura hasta cerrar el programa. No busca actualizaciones: una versión nueva se instala encima.
- **Sin firma**. Mac y Windows muestran un aviso la primera vez. Quitarlo requiere cuentas de pago.

```bash
cd escritorio
npm ci && npx install-electron
npm run abrir       # abre el programa
npm run probar      # recorrido completo; en Linux, con xvfb-run
npm run mac         # deja los .zip en escritorio/salida; en Linux necesita rcodesign
npm run windows     # deja el instalador; en Linux necesita wine
```

GitHub repite el recorrido en un Mac y en un Windows, empaqueta, instala y abre un estudio (`escritorio.yml`). No publica los instaladores.
