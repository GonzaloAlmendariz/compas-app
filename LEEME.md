# Cotejo

Prototipo de una app que evalúa productores a partir de registros de Kobo. "Cotejo" es un nombre provisional.

Kobo recoge las respuestas. Cotejo lee el archivo exportado, calcula un puntaje según una ficha que se edita en pantalla, marca alertas y datos por revisar, y arma un reporte por persona. La app calcula y una persona decide: ningún texto afirma que alguien esté certificado.

Construido el 30 de diciembre de 2026. Todas las personas, regiones y criterios son inventados.

## Qué hace

| Pantalla | Tarea |
| --- | --- |
| Resultados | Lista con puntaje y resultado de cada evaluación. Al abrir una se ve la cuenta completa: respuesta, puntos por peso y aporte |
| Por revisar | Respuestas vacías, no reconocidas o fuera de rango, registros repetidos, datos de identificación y posibles repetidos con otro código. Cada uno se corrige o se confirma ahí mismo |
| Regiones | Resultados por región, mediana del puntaje y criterios con menor puntaje |
| Ficha | Partes, secciones, criterios, pesos, opciones, criterios críticos y mínimos. Antes de aplicar un cambio muestra qué evaluaciones cambian de resultado. También arma un borrador desde un XLSForm |
| Archivo | Carga de Excel o CSV con vista previa de lo que cambia, copia del trabajo y archivos de ejemplo |
| Reporte | Una persona, listo para imprimir. También se descargan todos los de la lista en un solo archivo |

## Uso inmediato

Abrir `publicado/app.html` con doble clic. Funciona sin internet y ya trae los datos de ejemplo.

Para probar una segunda carga: Archivo, Elegir archivo de Kobo, `ejemplo/exportacion-ejemplo-actualizada.xlsx`. Debe anunciar 4 registros nuevos, 3 con datos distintos y 47 iguales.

## Desarrollo

Requiere Node 22.

```bash
npm ci               # instala las dependencias de package-lock.json
npm run construir    # genera publicado/app.html
npm run probar       # 48 pruebas; las de pantalla usan el archivo construido
npm run ejemplo      # vuelve a generar los datos inventados, el XLSForm y las exportaciones
npm run capturas     # imágenes aproximadas en /tmp/capturas. Necesita python3 con weasyprint y pillow, y pdftoppm
```

Si se cambia algo en `src/`, hay que construir antes de probar. Trabajar en una copia local de la carpeta y no instalar `node_modules` dentro de la carpeta compartida.

## Organización

```
src/
  dominio/       reglas sin interfaz: ficha.js (validación), evaluar.js (puntaje), registros.js (repetidos, correcciones), resumen.js
  datos/         xlsx.js, csv.js, kobo.js (interpreta la exportación), xlsform.js, almacen.js, descargas.js, resultados-xlsx.js
  estado/        tienda.js: trabajo guardado, avisos y deshacer
  modulos/       una pantalla por archivo. reporte/documento.js genera el reporte como HTML
  ui/            botones, campos, panel, regla de puntaje y recorrido de ayuda
  textos/        formatos, estados y pasos de ayuda
  estilos/       tokens.css tiene todos los colores y medidas
  ejemplo/       ficha.js (editable) y registros.json (generado)
ejemplo/         formulario XLSForm, exportación en Excel y CSV, y exportación actualizada
pruebas/         calculo, archivos y pantallas
scripts/         construir, generar-ejemplo y revisar-navegador
publicado/       app.html, un solo archivo
```

## Reglas del cálculo

1. Cada respuesta vale de 0 a 100 puntos. La sección es el promedio ponderado de sus criterios, la parte el de sus secciones y el total el de las partes.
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
| Tema claro y dos composiciones, computadora y teléfono | Configurar y cargar es trabajo de computadora. Consultar un resultado se hace también en el teléfono |

El recorrido de ayuda (`ui/ayuda.js`) y `scripts/revisar-navegador.mjs` parten de las piezas generales del criterio de Gonzalo para apps web.

## Comprobado

- 48 pruebas: cuentas hechas a mano, pesos que no suman 100, criterio crítico incumplido o vacío, "no aplica" en un criterio, una sección y una parte, extremos de rangos y tramos, repetidos, correcciones, 3000 casos al azar, archivos dañados y el recorrido de cada pantalla.
- Se alteró el cálculo a propósito en cuatro lugares y las pruebas lo detectaron.
- El XLSForm pasa pyxform y ODK Validate.
- Las pantallas se revisaron en imágenes de 1440, 1024 y 360 px de ancho, y el reporte en hojas A4.
- 3000 evaluaciones se calculan en cerca de 0.25 segundos.

## Sin comprobar

- **Un navegador real.** Las pantallas se ejecutaron en jsdom y se dibujaron con WeasyPrint, que es una aproximación. Faltan Chrome, Safari, Windows y un teléfono real, el arrastre de archivos, el foco del teclado, la impresión y las descargas.
- **Una cuenta de Kobo.** La exportación es simulada. Falta subir el XLSForm, llenar registros y cargar la exportación verdadera.
- **Una ficha real.** Las reglas del cálculo son supuestos razonables hasta contrastarlas con los términos de referencia y una ficha en uso.

## Pendiente, en orden de importancia

1. Abrir la app en Chrome y en un teléfono, correr `scripts/revisar-navegador.mjs` y corregir lo que aparezca.
2. Subir `ejemplo/formulario-ejemplo.xlsx` a una cuenta de Kobo de prueba y cargar su exportación.
3. Contrastar las reglas con una ficha real: qué hacer con "no aplica", con las respuestas vacías y con los repetidos.
4. Guardar varias fichas y elegir una por región. Hoy hay una sola ficha activa, y las demás se abren desde su archivo.
5. Historial de una persona entre años. Hoy dos evaluaciones del mismo código y tipo se tratan como repetidas.
6. Preguntas de opción múltiple y grupos repetibles de Kobo. Hoy se omiten: la conversión de XLSForm avisa cuáles, y la carga avisa qué hojas no usa.
7. Protección de datos si se usa con personas reales: clave para la copia descargada y borrado al terminar en equipos compartidos.
8. Conexión directa con la API de Kobo. Exige guardar una clave y probablemente un servidor, así que conviene decidirla al final.

Límite conocido: el navegador guarda unos 5 MB, cerca de 7000 registros con la ficha de ejemplo. Si no cabe, la app muestra "Sin guardar" y pide descargar una copia.

## Dudas para Gonzalo

1. ¿Tienes los términos de referencia originales? No aparecieron y las reglas se apoyan en un resumen.
2. ¿Quién usaría la app: el equipo técnico, las personas que evalúan o el comité que decide?
3. ¿Una respuesta vacía debe impedir el puntaje, como ahora, o contar como cero?
4. ¿Una persona con dos tipos de producción recibe dos resultados, como ahora, o uno solo?
5. ¿Qué nombre definitivo tendría?

## Límites

- No reutilizar texto, tablas ni diseño de propuestas de terceros.
- No usar código, diseño, nombre ni datos de otros proyectos.
- No poner nombres ni logos de instituciones en la app.
- Usar solo datos inventados. No conectar cuentas reales de Kobo sin que Gonzalo lo pida.
- No contactar ni enviar nada a nadie sin consultarlo con Gonzalo.
- La app no afirma que alguien esté certificado o aprobado.
