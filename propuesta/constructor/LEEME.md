# Constructor de indicadores y formularios, opciones

Prototipo para elegir cómo se relacionan las variables y se arman los indicadores. Tres vistas (Mapa, Frase y Matriz) muestran y cambian el mismo estudio inventado. El formulario es común a las tres. No está integrado en la app.

- `modelo.js`: variables, relaciones, indicadores, cálculo y XLSForm, sin interfaz. Se prueba en `pruebas/constructor-propuesta.test.mjs`.
- `vistas.jsx`, `partes.jsx`, `formulario.jsx`, `piezas.jsx`, `main.jsx`: interfaz.
- `node scripts/construir-constructor.mjs` genera `propuesta/constructor.html`.

## Reglas del cálculo

1. Un indicador es un porcentaje, un promedio o una razón de totales. Puede tener varias condiciones, unidas por "y" o por "o", y un límite de la base.
2. Con "y", si una condición ya no se cumple, el registro no suma aunque falte el dato de otra. Con "o", si una ya se cumple, suma.
3. Una pregunta que no correspondía no es un dato que falta: su condición no se cumple.
4. Un dato que falta se informa con el rango en que quedaría la cifra. En un promedio, va del mínimo al máximo de la variable. Si no se sabe si un registro entra a la base de un promedio o de una razón, el rango no se calcula.
5. Una variable sin uso queda fuera del formulario.
6. Cada porcentaje sale en el XLSForm como una fila `calculate` que da 1, 0 o vacío en cada registro, y otra `_base` si tiene límite. El porcentaje entre registros lo calcula Compás.

## Fuera del prototipo

Secciones, opción múltiple, preguntas repetidas, listas de opciones compartidas, restricciones con mensaje propio, lectura de un XLSForm existente, meta, varias mediciones y definición fijada.
