Copia este mensaje en una sesión nueva de Claude Code, abierta en la carpeta del prototipo.

---

Continúa el prototipo de esta carpeta. Se llama Cotejo (nombre provisional): lee registros exportados de Kobo, calcula el puntaje de cada productor según una ficha editable, marca alertas y datos por revisar, y arma un reporte por persona. Corre en el navegador, sin servidor.

Antes de cambiar algo:

1. Lee `LEEME.md` completo. Tiene las reglas del cálculo, las decisiones y sus motivos, lo que falta y los límites.
2. Ejecuta `npm ci`, `npm run construir` y `npm run probar`. Deben pasar 48 pruebas.
3. Abre `publicado/app.html` en un navegador real y recorre las cinco pantallas y un reporte. La primera versión no se probó así.

Empieza por el punto 1 de "Pendiente": revisar la app en Chrome, en computadora (1440 × 900 y 1024 × 600) y en tamaño de celular (360 × 780), con `scripts/revisar-navegador.mjs`. Corrige lo que encuentres y muéstrame capturas. Después pregúntame cuál es el siguiente punto.

Reglas:

- El cálculo está en `src/dominio/` y no conoce la interfaz. Todo cambio ahí lleva su prueba con una cuenta hecha a mano.
- Los colores y medidas salen de `src/estilos/tokens.css`.
- Los textos van en español, simples y sin emojis. Si están disponibles, usa los skills criterio-app-web y criterio-redaccion.
- Usa solo personas inventadas. Respeta la sección "Límites" de `LEEME.md`: nada de otros proyectos, de propuestas de terceros ni de nombres o logos de instituciones.
- No envíes nada a nadie ni conectes cuentas de Kobo sin preguntarme.
- La app calcula y una persona decide. Ningún texto dice que alguien está certificado o aprobado.
