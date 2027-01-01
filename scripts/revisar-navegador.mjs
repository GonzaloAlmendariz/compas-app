// Revisión en un navegador real con Playwright: desborde, texto cortado, contraste, tamaños, recorridos y consola.
// npm run revisar                         revisa publicado/app.html en todas sus pantallas
// npm run revisar -- "#ficha >> text=Partes"   revisa solo esas. Lo que sigue a ">>" se pulsa antes de medir
// Necesita Playwright con Chromium, instalado en el proyecto o en el equipo (npm i -g playwright).
import { availableParallelism } from "node:os";
import { escribirLectura } from "../src/datos/lectura-html.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { CUESTIONARIO_LARGO } from "../pruebas/cuestionario-largo.mjs";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { paginaDeEntrega } from "../src/datos/pagina-entrega.js";
import { medirOrden } from "./orden.mjs";
import { paraPagina } from "../src/dominio/medicion/encargo.js";
const { chromium } = (() => { try { return createRequire(import.meta.url)("playwright"); } catch { return createRequire(`${execSync("npm root -g").toString().trim()}/x.js`)("playwright"); } })(); // falta revisar con webkit, el motor de Safari
const TODAS = [
  "#estudios >> archivos Código;Comunidad;Sexo;Cosecha (kg);Riego/P-01;Los Molles;Hombre;1200;Sí/P-02;Quilla;Mujer;800;No/P-03;Los Molles;Mujer;500;Sí/P-04;Quilla;Hombre;300;Sí|Cód. productor;Género;Localidad;Cosecha en toneladas;Tiene riego;Sacos de abono;Hijos;Hijas/P-11;H;Vista Baja;1.5;si;4;1;0/P-12;M;Quilla;0.7;no;3;2;2/P-13;M;Vista Baja;2;si;4;0;1/P-14;H;Vista Baja;0.25;si;5;1;1",
  "#estudios >> archivos Código;Comunidad;Sexo;Cosecha (kg);Riego/P-01;Los Molles;Hombre;1200;Sí/P-02;Quilla;Mujer;800;No/P-03;Los Molles;Mujer;500;Sí/P-04;Quilla;Hombre;300;Sí|Cód. productor;Género;Localidad;Cosecha en toneladas;Tiene riego;Sacos de abono;Hijos;Hijas/P-11;H;Vista Baja;1.5;si;4;1;0/P-12;M;Quilla;0.7;no;3;2;2/P-13;M;Vista Baja;2;si;4;0;1/P-14;H;Vista Baja;0.25;si;5;1;1 >> [aria-label^='Ajustar Cosecha']",
  "#estudios >> archivos Código;Comunidad;Sexo;Cosecha (kg);Riego/P-01;Los Molles;Hombre;1200;Sí/P-02;Quilla;Mujer;800;No/P-03;Los Molles;Mujer;500;Sí/P-04;Quilla;Hombre;300;Sí|Cód. productor;Género;Localidad;Cosecha en toneladas;Tiene riego;Sacos de abono;Hijos;Hijas/P-11;H;Vista Baja;1.5;si;4;1;0/P-12;M;Quilla;0.7;no;3;2;2/P-13;M;Vista Baja;2;si;4;0;1/P-14;H;Vista Baja;0.25;si;5;1;1 >> [aria-label^='Ajustar Hijos'] >> .dialogo--ajuste select >> .dialogo--ajuste select => suma",
  "#estudios >> archivos Código;Comunidad;Sexo;Cosecha (kg);Riego/P-01;Los Molles;Hombre;1200;Sí/P-02;Quilla;Mujer;800;No/P-03;Los Molles;Mujer;500;Sí/P-04;Quilla;Hombre;300;Sí|Cód. productor;Género;Localidad;Cosecha en toneladas;Tiene riego;Sacos de abono;Hijos;Hijas/P-11;H;Vista Baja;1.5;si;4;1;0/P-12;M;Quilla;0.7;no;3;2;2/P-13;M;Vista Baja;2;si;4;0;1/P-14;H;Vista Baja;0.25;si;5;1;1 >> [placeholder='hogar'] => productor >> [placeholder='hogares'] => productores >> .integrar > .botones .boton--principal",
  "#estudios >> archivos Código;Comunidad;Sexo;Cosecha (kg);Riego/P-01;Los Molles;Hombre;1200;Sí/P-02;Quilla;Mujer;800;No/P-03;Los Molles;Mujer;500;Sí/P-04;Quilla;Hombre;300;Sí|Cód. productor;Género;Localidad;Cosecha en toneladas;Tiene riego;Sacos de abono;Hijos;Hijas/P-11;H;Vista Baja;1.5;si;4;1;0/P-12;M;Quilla;0.7;no;3;2;2/P-13;M;Vista Baja;2;si;4;0;1/P-14;H;Vista Baja;0.25;si;5;1;1 >> [placeholder='hogar'] => productor >> [placeholder='hogares'] => productores >> .integrar > .botones .boton--principal >> text=Registros >> .fila__nombre",
  "?ejemplo=teatro#tablero",
  "?ejemplo=teatro#tablero >> text=Presentar",
  "?ejemplo=teatro#publicacion",
  "#publicacion",
  "?ejemplo=teatro#publicacion >> text=Cambiar enlace",
  "?ejemplo=teatro#publicacion >> text=Identidad",
  "?ejemplo=teatro#entregas-informes >> .segmentado button:has-text(\"Presentación\")",
  "?ejemplo=talleres#inicio",
  "?ejemplo=talleres#tablero",
  "?ejemplo=talleres#tablero >> .tablero__barra .segmentado button:last-child",
  "?ejemplo=talleres#tablero >> .filtro:nth-child(1) select => semana",
  "?ejemplo=talleres#tablero >> .filtro:nth-child(1) select => distrito",
  "?ejemplo=talleres#tablero >> .filtro:nth-child(1) select => distrito >> .tablero__barra .segmentado button:last-child",
  "?ejemplo=talleres#tablero >> .tarjeta h2 button",
  "?ejemplo=talleres#estandar",
  "?ejemplo=talleres#estandar-formulario",
  "?ejemplo=talleres#fuentes",
  "?largo#estandar-formulario >> text=Condiciones >> [data-soltar='v:nivel'] button >> .panel-l [aria-label^='Respuesta de']",
  "?largo#estandar-formulario >> text=Probar >> text=Responder esta sección >> button:has-text(\"Siguiente\") >> .llenado__ocultas summary",
  "?largo#estandar-formulario >> text=Todas obligatorias >> text=Probar >> button:has-text(\"Siguiente\")",
  "?largo#estandar-formulario >> text=Probar >> text=Llenar al azar >> .recorre button:has-text(\"Todo\") >> text=Revisar obligatorias",
  "?largo#estandar-formulario >> .detalle [aria-label^='Duración estimada']",
  "?largo#estandar-formulario >> .preg:has(.vista-r--numero) .preg__titulo >> .preg--abierta textarea => ¿Cuántos días a la semana cocina?",
  "?largo#estandar-formulario >> .preg:has(.vista-r--numero) .preg__titulo >> .preg--abierta textarea => ¿Cuántos días a la semana cocina? >> [aria-label='Cerrar los ajustes']",
  "?largo#estandar-formulario >> .segmentado button:has-text(\"XLSForm\") >> text=Cambios",
  "?largo#estandar-formulario >> text=XLSForm >> button:has-text(\"Descargar XLSForm\") >> button:has-text(\"Armar\") >> text=Todas obligatorias >> .detalle dd button:has-text(\"cambio\")",
  "?largo#estandar-formulario >> text=¿Cuál es su sexo? >> [aria-label^='Opciones como lista'] >> .lista-opciones select => b:meses >> text=Guardar para otros estudios",
  "?largo#estandar-formulario >> text=Condiciones",
  "?largo#estandar-formulario >> text=Condiciones >> [data-soltar='v:asiste'] button",
  "?largo#estandar-formulario >> text=Condiciones >> .grupo-l__titulo >> [aria-label='Ver todo']",
  "?largo#estandar-formulario >> text=Condiciones >> arrastrar [data-soltar='v:edad'] .hilo => [data-soltar='v:nivel']",
  "?largo#estandar-formulario >> text=Condiciones >> arrastrar [data-soltar='v:edad'] .hilo => [data-soltar='v:nivel'] >> .globo--condicion input => 18 >> .globo--condicion .boton--principal >> [data-soltar='v:nivel'] button",
  "?largo#estandar-formulario >> text=Condiciones >> .marco-l__fin button",
  "?largo#estandar-formulario >> text=Condiciones >> .marco-l__barra input[type=search] => trabaj",
  "?largo#estandar-formulario >> text=Condiciones >> .marco-l__barra >> text=Lista",
  "?ejemplo=satisfaccion#estandar-formulario >> text=Condiciones",
  "?largo#estandar",
  "?largo#estandar >> .nodo--variable button",
  "?ejemplo=talleres#decisiones",
  "?ejemplo=talleres#fuentes >> archivos Fecha del taller;Distrito;Tema;N° de asistentes;Mujeres;Lista de asistencia/5 de agosto;Los Moles;abono;20;10;x/2026-08-06;Quilla;Riego;;10;Sí|Fecha del taller;Distrito;Tema;N° de asistentes;Mujeres;Lista de asistencia/5 de agosto;Los Moles;abono;20;10;x/2026-08-07;Quilla;Riego;;10;Sí",
  "?ejemplo=talleres#fuentes >> archivos Fecha del taller;Distrito;Tema;N° de asistentes;Mujeres;Lista de asistencia/5 de agosto;Los Moles;abono;20;10;x/2026-08-06;Quilla;Riego;;10;Sí|Fecha del taller;Distrito;Tema;N° de asistentes;Mujeres;Lista de asistencia/5 de agosto;Los Moles;abono;20;10;x/2026-08-07;Quilla;Riego;;10;Sí >> text=Confirmar en 2 archivos",
  "?ejemplo=talleres#fuentes >> archivos Fecha del taller;Distrito;Tema;N° de asistentes;Mujeres;Lista de asistencia/5 de agosto;Los Moles;abono;20;10;x/2026-08-06;Quilla;Riego;;10;Sí|Fecha del taller;Distrito;Tema;N° de asistentes;Mujeres;Lista de asistencia/5 de agosto;Los Moles;abono;20;10;x/2026-08-07;Quilla;Riego;;10;Sí >> text=Confirmar en 2 archivos >> text=Cargar 2 archivos",
  "#decisiones >> elegir Fuente=kobo",
  "?ejemplo=talleres#base",
  "?ejemplo=talleres#indicador",
  "?ejemplo=talleres#indicador-panorama",
  "?ejemplo=talleres#entregas",
  "?ejemplo=talleres#entregas-informes",
  "?ejemplo=satisfaccion#inicio",
  "?ejemplo=satisfaccion#tablero",
  "?ejemplo=satisfaccion#tablero >> .filtro:nth-child(1) select => sede",
  "?ejemplo=satisfaccion#tablero >> text=Calcular un indicador",
  "?ejemplo=satisfaccion#indicador",
  "?ejemplo=satisfaccion#indicador >> text=Ver las 16 respuestas",
  "?ejemplo=satisfaccion#indicador >> .escrita input => espera",
  "?ejemplo=satisfaccion#estandar-formulario >> .preg--control .preg__titulo",
  "?ejemplo=satisfaccion#indicador >> .filtro:nth-child(1) select => sede",
  "?ejemplo=satisfaccion#estandar-formulario",
  "?ejemplo=satisfaccion#estandar-formulario >> text=Calcular un indicador",
  "?ejemplo=satisfaccion#estandar-formulario >> text=Calcular varios a la vez",
  "?ejemplo=satisfaccion#estandar",
  "?ejemplo=satisfaccion#fuentes",
  "?ejemplo=satisfaccion#decisiones",
  "?ejemplo=satisfaccion#entregas",
  "?ejemplo=satisfaccion#entregas-informes",
  "?ejemplo=satisfaccion#entregas-informes >> .plegable summary:has-text('Preguntas incluidas') >> .matriz summary:has-text('Comentarios por pregunta')",
  "?ejemplo=satisfaccion#entregas-informes >> summary:has-text('Respuestas abiertas') >> text=Ver las 16 respuestas >> .casillas--textos label:has-text('Todo bien') >> text=Anexo con todas",
  "?ejemplo=satisfaccion#entregas-informes >> text=Resumen",
  "?ejemplo=satisfaccion#entregas-informes >> text=Presentación",
  "?ejemplo=satisfaccion#entregas-informes >> .segmentado >> text=Página",
  "?ejemplo=satisfaccion#entregas-informes >> .segmentado >> text=Inglés",
  "?ejemplo=talleres#indicador-preguntas",
  "?ejemplo=asistencias#bases",
  "?ejemplo=asistencias#bases >> archivo Código de persona;Horas de capacitación/P-001;12/P-002;8/P-003;20",
  "?ejemplo=asistencias#decisiones",
  "?ejemplo=asistencias#tablero",
  "?ejemplo=asistencias#base",
  "?ejemplo=asistencias#estandar",
  "?ejemplo=asistencias#estandar >> .mapa__indicadores .nodo__titulo",
  "?ejemplo=satisfaccion#estandar >> .mapa__nuevo .boton--principal",
  "?ejemplo=satisfaccion#estandar >> .mapa__nuevo .boton--principal >> .crear__preguntas button:has-text(\"Satisfacción\") >> .crear label:has-text(\"Muy satisfecho\")",
  "?ejemplo=satisfaccion#estandar >> .mapa__nuevo .boton--principal >> .crear__preguntas button:has-text(\"Satisfacción\") >> .crear label:has-text(\"Promedio de puntos\") >> .crear .boton--principal",
  "?largo#estandar >> .mapa__nuevo .boton--principal",
  "#estandar-formulario >> text=XLSForm >> text=choices",
  "?ejemplo=satisfaccion#estandar >> .mapa__nuevo .boton--principal >> .crear__preguntas button:has-text(\"Minutos\") >> .crear label:has-text(\"Porcentaje según\")",
  "#estandar >> .mapa__nuevo .boton--principal >> .crear__preguntas button:has-text(\"Tamaño del\") >> .crear label:has-text(\"Total por cada\")",
  "#estandar >> .mas-ajustes summary",
  "#estandar >> .mapa__indicadores .nodo__titulo >> .mas-ajustes summary",
  "?ejemplo=asistencias#estandar >> .mapa__indicadores .nodo__titulo >> [aria-label^='Qué se cuenta']",
  "?ejemplo=asistencias#estandar >> .mapa__variables button:has-text(\"Comunidad\")",
  "?ejemplo=asistencias#estandar >> .mapa__variables button:has-text(\"Código de persona\")",
  "?ejemplo=asistencias#estandar-formulario",
  "?ejemplo=asistencias#entregas-informes",
  "?ejemplo=talleres#bases",
  "?ejemplo=talleres#bases >> archivo Distrito;Población;Tipo/Quilla;5200;Rural/Loma;3100;Urbano",
  "#bases",
  "?ejemplo=talleres#estudios-nuevo >> dialog footer button:last-child",
  "?ejemplo=talleres#estudios-nuevo >> dialog footer button:last-child >> text=Inicio",
  "?ejemplo=talleres#entregas-informes >> text=Periodo de la evolución",
  "?ejemplo=talleres#entregas-informes >> text=Presentación",
  "?ejemplo=talleres#entregas-informes >> text=Seguimiento",
  "#tablero",
  "#tablero >> .tablero__barra .segmentado button:last-child",
  "",
  "#inicio",
  "#inicio >> .abre-buscador",
  "#base >> .abre-buscador >> .buscador input => ver",
  "#base >> .abre-buscador >> .buscador input => resutlados",
  "#base >> .abre-buscador >> .buscador input => zzz",
  "?ejemplo=talleres#inicio", "?ejemplo=talleres#indicador >> .indicadores li:nth-child(3) button", "?ejemplo=talleres#entregas",
  "?ejemplo=talleres#base >> .pie__atajos",
  "?ejemplo=talleres#base >> .fila__nombre >> tecla ArrowDown",
  "?ejemplo=talleres#base >> derecho .fila",
  "?ejemplo=talleres#tablero >> derecho .tarjeta",
  "?ejemplo=talleres#estandar >> derecho .nodo--indicador",
  "?ejemplo=talleres#estandar-formulario >> derecho .preg",
  "?ejemplo=talleres#fuentes >> derecho .bloque--fuente",
  "#indicador-cierre",
  "#indicador-cierre >> .indicadores li:last-child button",
  "#indicador-comparacion",
  "#indicador-panorama",
  "#indicador-panorama >> text=Cambio",
  "#indicador-comparacion >> .tabla--elegir tbody tr:last-child button",
  "#estandar",
  "#estandar >> .nodo__titulo",
  "#estandar >> [data-soltar='v:h_minutos'] .nodo__cuerpo",
  "#estandar >> .nodo--indicador .toma .ranura",
  "#estandar >> [data-soltar='v:h_recipiente'] .puerto",
  "#estandar >> .mapa__nuevo button",
  "#estandar >> .mapa__nuevo button >> text=Al menos un número",
  "#estandar >> [aria-label='Ver todo'] >> .mapa__variables :text(\"Litros al día\") >> .en-datos summary", "#estandar >> .superficie__zoom button:last-child >> .mapa__variables :text(\"Tratamiento del agua\") >> .en-datos summary",
  "#estandar >> .nodo--indicador .ranura:has-text(\"3 o más\") >> select[aria-label=\"Comparación\"] => más de",
  "#estandar >> .mapa__nuevo button >> .menu button:has-text(\"Escala de varias\") >> [aria-label='Contraer secciones'] >> .mapa__indicadores .nodo__titulo",
  "#estandar >> .mapa__plegar",
  "#estandar >> .nodo__titulo >> .editor label:has-text(\"Meta\") input => 75 >> .cambios__historia > summary >> .cambios__lista summary",
  "#estandar >> .nodo__titulo >> .editor label:has-text(\"Meta\") input => 75 >> .cambios__historia > summary >> .cambios__lista summary >> text=Pasar a solicitud",
  "#estandar >> .nodo__titulo >> .editor label:has-text(\"Meta\") input => 75 >> .cambios__historia > summary >> .cambios__lista summary >> text=Pasar a solicitud >> .cambios__lista label:has-text(\"Tu nombre\") input => Elena Rivas >> .cambios__lista textarea => La meta se revisa >> text=Crear solicitud",
  "#estandar >> .nodo__titulo >> .editor label:has-text(\"Meta\") input => 75 >> .cambios__historia > summary >> .cambios__lista summary >> text=Pasar a solicitud >> .cambios__lista label:has-text(\"Tu nombre\") input => Elena Rivas >> .cambios__lista textarea => La meta se revisa >> text=Crear solicitud >> .cambio--solicitud button:has-text(\"Rechazar\")",
  "#estandar >> .nodo__titulo >> .editor label:has-text(\"Meta\") input => 75 >> .cambios__historia > summary >> .cambios__lista summary >> text=Pasar a solicitud >> .cambios__lista label:has-text(\"Tu nombre\") input => Elena Rivas >> .cambios__lista textarea => La meta se revisa >> text=Crear solicitud >> tecla Escape",
  "#estandar >> .nodo__titulo >> .editor label:has-text(\"Meta\") input => 75 >> .cambios__historia > summary >> .cambios__lista summary >> text=Pasar a solicitud >> .cambios__lista label:has-text(\"Tu nombre\") input => Elena Rivas >> .cambios__lista textarea => La meta se revisa >> text=Crear solicitud >> tecla Escape >> nav a[href=\"#inicio\"]",
  "#estandar >> .mapa__nuevo button >> .menu button:has-text(\"Plazo entre\") >> tecla Escape >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> text=Probar >> .recorre button:has-text(\"Todo\") >> .telefono input[type=date] => 2026-03-01",
  "#estandar >> .mapa__acciones button >> .menu button:has-text(\"Fecha\")",
  "#estandar >> .mapa__acciones button >> .menu button:has-text(\"Fecha\") >> label:has-text(\"Nombre de la variable\") input => Inicio >> tecla Escape >> .mapa__acciones button >> .menu button:has-text(\"Fecha\") >> label:has-text(\"Nombre de la variable\") input => Entrega >> tecla Escape >> .mapa__acciones button >> .menu button:has-text(\"Tiempo\")",
  "#estandar >> .mapa__acciones button >> .menu button:has-text(\"Fecha\") >> label:has-text(\"Nombre de la variable\") input => Inicio >> tecla Escape >> .mapa__acciones button >> .menu button:has-text(\"Fecha\") >> label:has-text(\"Nombre de la variable\") input => Entrega >> tecla Escape >> .mapa__acciones button >> .menu button:has-text(\"Tiempo\") >> tecla Escape >> .lateral nav :is(a, button):has-text(\"Preguntas\")",
  "#estudios-nuevo >> dialog footer button:last-child >> .lateral nav :is(a, button):has-text(\"Indicadores\") >> .inicio-mapa li button >> button.cambia-estudio >> button:has-text(\"Crear estudio\") >> dialog footer button:last-child >> button:has-text(\"Traer preguntas\")",
  "#estudios-nuevo >> dialog footer button:last-child >> .lateral nav :is(a, button):has-text(\"Indicadores\") >> .inicio-mapa li button >> button.cambia-estudio >> button:has-text(\"Crear estudio\") >> dialog footer button:last-child >> button:has-text(\"Traer preguntas\") >> button:has-text(\"Usar su estándar\")",
  "#estandar >> .mapa__nuevo button >> .menu button:has-text(\"Escala de varias\") >> .editor .ranura--mas >> .globo input[type=search] => personas",
  "#estandar-formulario >> text=¿Cuántas personas >> text=Preguntar por cada uno >> .repite .ranura",
  "#estandar-formulario >> .preg__titulo:has-text(\"Cuántas personas\") >> .preg--abierta .preg__escribir => ¿Cuántas personas viven con ${jefa}?",
  "#estandar >> .mapa__nuevo button >> text=Porcentaje de personas >> tecla Escape >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> .preg__titulo:has-text(\"Cuántas personas viven\") >> .repite > .botones .ranura >> .globo :text(\"Varias opciones\") >> .repite__pregunta:last-child .casillas input",
  "#estandar >> .mapa__nuevo button >> text=Porcentaje de personas >> tecla Escape >> nav a:has-text(\"Fuentes\") >> button:has-text(\"Transcri\") >> text=Empezar >> input[aria-label=\"Tamaño del hogar\"] => 3",
  "#estandar >> .mapa__nuevo button >> text=Porcentaje de personas >> tecla Escape >> nav a:has-text(\"Fuentes\") >> archivo codigo;Edad;Asiste a la escuela/H-801;8;Sí/H-801;9;a veces/H-801;40;No/H-802;10;Sí >> label:has-text(\"Medición de la fuente\") ~ select, label:has-text(\"Medición de la fuente\") select => base",
  "#fuentes >> archivo encuesta seguimiento/Código;Región;Tratamiento del agua;Factor de expansión/H-810;Altura;Ninguno;80,5/H-811;Ribera;Hierve;93,5/H-812;Altura;Hierve;107/H-813;Ribera;Clora;/H-814;Altura;Hierve;134",
  "#fuentes >> archivo encuesta seguimiento/Código;Región;Tratamiento del agua;Factor de expansión/H-810;Altura;Ninguno;80,5/H-811;Ribera;Hierve;93,5/H-812;Altura;Hierve;107/H-813;Ribera;Clora;/H-814;Altura;Hierve;134 >> .previa button:has-text(\"Cargar en\")",
  "#fuentes >> archivo encuesta seguimiento/Código;Región;Tratamiento del agua;Factor de expansión/H-810;Altura;Ninguno;80,5/H-811;Ribera;Hierve;93,5/H-812;Altura;Hierve;107/H-813;Ribera;Clora;/H-814;Altura;Hierve;134 >> .previa button:has-text(\"Cargar en\") >> nav a:has-text(\"Resultados\") >> text=Seguimiento >> .pesos button:has-text(\"Con pesos\")",
  "#fuentes >> archivo encuesta seguimiento/Código;Región;Tratamiento del agua;Factor de expansión/H-810;Altura;Ninguno;80,5/H-811;Ribera;Hierve;93,5/H-812;Altura;Hierve;107/H-813;Ribera;Clora;/H-814;Altura;Hierve;134 >> .previa button:has-text(\"Cargar en\") >> nav a:has-text(\"Indicadores\") >> text=Definición",
  "#estandar-formulario",
  "#estandar-formulario >> .seccion .preg__titulo",
  "#estandar-formulario >> .planilla__fin .ranura >> .globo .pieza:has-text(\"Sección\") >> .detalle .ranura",
  "#estandar-formulario >> .planilla__fin .ranura >> .globo .pieza:has-text(\"Varias opciones\")",
  "#estandar-formulario >> .planilla__fin .ranura >> .globo .pieza:has-text(\"Cuadro\")",
  "#estandar-formulario >> .planilla__fin .ranura >> .globo .pieza:has-text(\"Escala\") >> .opciones-e .ranura",
  "#estandar-formulario >> .planilla__fin .ranura >> .globo .pieza:has-text(\"Estrellas\")",
  "#estandar-formulario >> .seccion .preg__titulo >> .entre--visto .ranura",
  "#estandar-formulario >> text=Compacta",
  "#estandar-formulario >> .regla .ranura",
  "#estandar >> [data-soltar='v:h_recipiente'] .nodo__cuerpo >> text=Editar como lista",
  "#estandar-formulario >> .planilla__fin .ranura >> .globo .tipos__plegar:has-text(\"Cálculos\") >> .globo .pieza:has-text(\"Conteo\") >> .detalle .ranura",
  "#estandar-formulario >> .planilla__fin .ranura >> .globo .tipos__plegar:has-text(\"Datos del registro\")",
  "#estandar-formulario >> .planilla__fin .ranura >> .globo .tipos__plegar:has-text(\"Datos del registro\") >> .globo .pieza:has-text(\"Consentimiento\")",
  "#estandar-formulario >> text=Probar >> text=Revisar obligatorias >> text=Llenar al azar",
  "?ejemplo=satisfaccion#estandar-formulario >> text=Todas obligatorias >> text=Probar >> text=Revisar obligatorias",
  "#estandar >> [data-soltar='v:h_litros'] .nodo__cuerpo >> .mas-ajustes summary >> label:has-text(\"Código si no se sabe\") input => 999 >> label:has-text(\"Código si no responde\") input => 998",
  "#estandar >> text=Hogares que hierven el agua 3 >> .editor [aria-label*=Hierve] >> .globo label:has-text(\"Clora\") >> .globo label:has-text(\"Hierve\")",
  "#estandar-formulario >> .planilla__fin .ranura >> .globo .pieza:has-text(\"Respuesta abierta\") >> [aria-label^=Lugar]",
  "#estandar-formulario >> .planilla__fin .ranura >> .globo .tipos__plegar:has-text(\"Datos del registro\") >> .globo .pieza:has-text(\"Hora\")",
  "#estandar-formulario >> .seccion__plegar",
  "#estandar-formulario >> .seccion__escribir",
  "#estandar-formulario >> .preg__titulo:has-text(\"cuántos litros\") >> .campo:has-text(\"Mínimo\") input => 0 >> .campo:has-text(\"Máximo\") input => 9999 >> .detalle__cerrar >> .observa summary",
  "#estandar-formulario >> text=XLSForm",
  "#estandar-formulario >> text=Traer preguntas",
  "#estudios-nuevo >> dialog footer button:last-child >> .lateral nav :is(a, button):has-text(\"Indicadores\") >> text=Traer indicadores",
  "#estudios-nuevo >> dialog footer button:last-child >> .lateral nav :is(a, button):has-text(\"Indicadores\") >> text=Traer indicadores >> dialog textarea => Resultado\tIndicador\tMeta 2027\tFuente\nR1\tPorcentaje de productores que riegan con goteo\t80%\tEncuesta\nR1\tNúmero de productores capacitados\t500\tListas >> dialog footer button:last-child",
  "#estudios-nuevo >> dialog footer button:last-child >> .lateral nav :is(a, button):has-text(\"Indicadores\") >> text=Traer indicadores >> dialog textarea => Resultado\tIndicador\tMeta 2027\tFuente\nR1\tPorcentaje de productores que riegan con goteo\t80%\tEncuesta\nR1\tNúmero de productores capacitados\t500\tListas >> dialog footer button:last-child >> dialog footer button:last-child >> .nodo__titulo",
  "#estudios-nuevo >> dialog footer button:last-child >> .lateral nav :is(a, button):has-text(\"Indicadores\") >> text=Traer indicadores >> dialog textarea => Indicador\tMeta\nPorcentaje de productores que riegan con goteo\t80% >> dialog footer button:last-child >> dialog footer button:last-child >> text=Traer preguntas >> dialog textarea => 1. ¿Tiene riego por goteo? Sí / No\n2. ¿Vende su cosecha? Sí / No\n3. ¿Recibió crédito? Sí / No\n4. ¿Cuántas hectáreas tiene?\n5. ¿Tiene título? Sí / No\n6. ¿Está asociado? Sí / No >> dialog footer button:last-child >> .leidas .botones .boton--principal >> .nodo--indicador .ranura",
  "#estudios-nuevo >> dialog footer button:last-child >> .lateral nav :is(a, button):has-text(\"Indicadores\") >> text=Traer indicadores >> dialog textarea => Indicador\tMeta\nPorcentaje de productores que riegan con goteo\t80%\nPorcentaje de productores con crédito\t50%\nRazón de cosecha por hectárea\t3 >> dialog footer button:last-child >> dialog footer button:last-child >> text=Traer preguntas >> dialog textarea => 1. ¿Tiene riego por goteo? Sí / No\n2. ¿Vende su cosecha? Sí / No\n3. ¿Recibió crédito? Sí / No\n4. ¿Cuántas hectáreas tiene?\n5. ¿Tiene título? Sí / No\n6. ¿Está asociado? Sí / No >> dialog footer button:last-child >> .leidas .botones .boton--principal >> text=Elegir sus variables",
  "#estandar >> .nodo--indicador:nth-of-type(4) .nodo__titulo >> [aria-label^='Tipo de cuenta'] >> .globo button:has-text('Mediana')",
  "#estandar-formulario >> text=Elegir varias",
  "#estandar-formulario >> text=Traer preguntas >> dialog textarea => 1. ¿Tiene riego por goteo? Sí / No / No sabe\n2. ¿Vende su cosecha? Sí / No\n3. ¿Recibió crédito? Sí / No\n4. ¿Cuántas hectáreas tiene? >> dialog footer button:last-child >> .leidas .boton--principal >> text=Elegir cuáles quitar >> .lote__fila",
  "#estandar-formulario >> text=Elegir varias >> .lote__todas >> text=Añadir respuesta >> .nueva button[type=submit] >> text=Indicadores >> .mas-ajustes summary >> .no-sabe label:last-of-type",
  "#estandar-formulario >> text=Elegir varias >> .lote__seccion >> .lote .ranura:nth-of-type(2)",
  "#estudios-nuevo >> dialog footer button:last-child >> text=Traer preguntas >> dialog textarea => 1. ¿Cuántas personas viven en el hogar?\nN°\tEdad\t¿Estudia? 1. Sí 2. No\n1\t\t\n2\t\t\n3\t\t >> dialog footer button:last-child >> .leidas .botones .boton--principal >> .sin-uso button:last-child >> .sin-uso__lista li:last-child label",
  "#estandar >> .nodo--variable:has-text(\"Litros por persona\") button >> .editor .frase > span:last-child .ranura >> text=Usar un número fijo",
  "#estudios-nuevo >> dialog footer button:last-child >> text=Traer preguntas >> dialog textarea => SECCIÓN A. AGUA\n1. ¿Usó la fuente 1? Sí / No\n2. ¿Usó la fuente 2? Sí / No\n3. ¿Usó la fuente 3? Sí / No\n4. ¿Usó la fuente 4? Sí / No\n5. ¿Usó la fuente 5? Sí / No\n6. ¿Usó la fuente 6? Sí / No\n7. ¿Usó la fuente 7? Sí / No\n8. ¿Usó la fuente 8? Sí / No\n9. ¿Usó la fuente 9? Sí / No\nSECCIÓN B. LUZ\n10. ¿Pagó el recibo 10? Sí / No\n11. ¿Pagó el recibo 11? Sí / No\n12. ¿Pagó el recibo 12? Sí / No\n13. ¿Pagó el recibo 13? Sí / No\n14. ¿Pagó el recibo 14? Sí / No\n15. ¿Pagó el recibo 15? Sí / No\n16. ¿Pagó el recibo 16? Sí / No\n17. ¿Pagó el recibo 17? Sí / No\n18. ¿Pagó el recibo 18? Sí / No >> dialog footer button:last-child >> .leidas .botones .boton--principal >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> .planilla__barra [title='Contraer secciones']",
  "#estudios-nuevo >> dialog footer button:last-child >> text=Traer preguntas >> dialog textarea => SECCIÓN A. AGUA\n1. ¿Usó la fuente 1? Sí / No\n2. ¿Usó la fuente 2? Sí / No\n3. ¿Usó la fuente 3? Sí / No\n4. ¿Usó la fuente 4? Sí / No\n5. ¿Usó la fuente 5? Sí / No\n6. ¿Usó la fuente 6? Sí / No\n7. ¿Usó la fuente 7? Sí / No\n8. ¿Usó la fuente 8? Sí / No\n9. ¿Usó la fuente 9? Sí / No\nSECCIÓN B. LUZ\n10. ¿Pagó el recibo 10? Sí / No\n11. ¿Pagó el recibo 11? Sí / No\n12. ¿Pagó el recibo 12? Sí / No\n13. ¿Pagó el recibo 13? Sí / No\n14. ¿Pagó el recibo 14? Sí / No\n15. ¿Pagó el recibo 15? Sí / No\n16. ¿Pagó el recibo 16? Sí / No\n17. ¿Pagó el recibo 17? Sí / No\n18. ¿Pagó el recibo 18? Sí / No >> dialog footer button:last-child >> .leidas .botones .boton--principal >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> input[aria-label='Buscar en las preguntas'] => recibo >> .preg__titulo",
  "#estudios-nuevo >> dialog footer button:last-child >> text=Traer preguntas >> dialog textarea => 1. ¿Tiene luz? Sí / No (pase a la 3)\n2. ¿Cuántas horas al día?\n3. ¿De dónde viene el agua?\na) Red\nb) Pozo\nSolo si llueve >> dialog footer button:last-child",
  "#estudios-nuevo >> dialog footer button:last-child >> text=Traer preguntas >> dialog textarea => 1. ¿Tiene luz? Sí / No\n2. ¿Cuántas horas al día?\n3. ¿De dónde viene el agua?\na) Red\nb) Pozo >> dialog footer button:last-child >> .leidas .botones .boton--principal >> .sin-uso button:last-child >> .sin-uso__lista li:last-child label",
  "#estandar-formulario >> text=Idiomas >> .idiomas__barra select => qu",
  "#estandar >> .mapa__acciones button >> .menu button:has-text(\"Total\") >> .definicion__mas .ranura >> .menu button:has-text(\"Litros al\") >> .definicion__mas .ranura >> .menu button:has-text(\"Tamaño del\")",
  "#estandar >> .mapa__variables button:has-text(\"Minutos de hervor\") >> .frase .ranura--mas >> .menu button:has-text(\"Según Región\") >> .ranura--union >> .menu button:has-text(\"al menos una\") >> .ranura--union",
  "#estandar >> .mapa__acciones button >> .menu button:has-text(\"Total\") >> .definicion__mas .ranura >> .menu button:has-text(\"Recipiente\") >> .escala-puntos summary",
  "#estandar >> .mapa__nuevo button >> .menu button:has-text(\"Escala de varias\") >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> text=Probar >> .recorre button:has-text(\"Todo\") >> .telefono__tabla input",
  "#estandar >> .mapa__acciones button >> .menu button:has-text(\"Total\") >> .definicion__mas .ranura >> .menu button:has-text(\"Recipiente\") >> .definicion__mas .ranura >> .menu button:has-text(\"Tratamiento del agua\") >> .escala-puntos summary",
  "#estandar-padron",
  "#fuentes",
  "#indicador-cierre >> text=Añadir nota",
  "#fuentes >> text=Añadir fuente prevista",
  "#fuentes >> text=Transcribir documentos",
  "#fuentes >> text=Transcribir documentos >> text=Empezar",
  "#decisiones >> .historial summary",
  "#decisiones >> .consultas summary",
  "#decisiones >> text=Revisar 5 propuestas",
  "#entregas >> text=Descargar expediente",
  "#base",
  "#base-kobo:0",
  "#base-kobo:0 >> [aria-label^=Corregir]",
  "#entregas",
  "#entregas-informes",
  "#entregas-informes >> text=Resumen",
  "#entregas-informes >> text=Selección de los casos >> text=Al azar, por conglomerados o estratos",
  "#entregas-informes >> .plegable summary:has-text('Preguntas de evaluación') >> text=Añadir pregunta",
  "#entregas-informes >> .plegable summary:has-text('Valores de referencia') >> text=Añadir valor",
  "#entregas-informes >> .plegable summary:has-text('Tabla de recomendaciones') >> text=Añadir recomendación",
  "#entregas-informes >> .plegable summary:has-text('Mapas y fotos')",
  "#entregas-informes >> text=Partes incluidas >> text=Indicadores incluidos >> text=Informes descargados >> .plegable summary:has-text('Identidad de la institución')",
  "#entregas-informes >> text=Fichas",
  "#entregas-informes >> text=Avance",
  "#entregas-informes >> text=Plan >> .matriz summary",
  "#entregas-informes >> text=Manual",
  "#entregas-informes >> text=Presentación",
  "#entregas-informes >> text=Seguimiento",
  "#entregas-informes >> text=Tabulados",
  "#entregas-informes >> .segmentado >> text=Página",
  "#entregas-informes >> .plegable summary:has-text('Portada')",
  "#entregas-informes >> text=Descargar informe",
  "#entregas-informes >> .segmentado >> text=Inglés",
  "#entregas-informes >> text=Presentación >> .segmentado >> text=Inglés",
  "#resultados",
  "#informes",
  "#informes >> text=Presentación",
  "#informes >> .segmentado >> text=Página",
  "#informes >> .segmentado >> text=Manual",
  "#informes >> .segmentado >> text=Tabulados",
  "#resultados >> text=Descargar resultados",
  "#resultados >> tbody .fila__nombre",
  "#resultados >> text=Fermín Queñua Capulí >> .historia summary",
  "#resultados >> text=Fermín Queñua Capulí >> text=Añadir mejora",
  "#revision",
  "#regiones",
  "#ficha",
  "#ficha >> archivo Sección;Peso de la sección;Criterio;Respuestas/Local;60;Tiene agua todo el día;Sí = 100, No = 0/Local;;Tiene baños separados;Siempre | A veces | Nunca/Gestión;30;Alumnos por aula;De 0 a 60",
  "#archivo",
  "#ficha >> archivo2 codigo_productor;tipo_produccion;evaluador;g_cuaderno;g_croquis;g_reuniones/P-1;agricola;Equipo 1;si;si;6/P-1;agricola;Equipo 2;si;no;5/P-2;pecuaria;Equipo 1;no;parcial;1/P-2;pecuaria;Equipo 2;no;parcial;3 >> .concordancia summary",
  "#archivo >> text=Registrar una evaluación >> elegir Tipo de producción=agricola",
  "#archivo >> archivo Listado de visitas/Cód.;Nombre;Región;Tipo;Fecha;Cuaderno;Mapa/Z-1;Ana;Cumbre;Agrícola;2026-10-05;Cumple;Cumple/Z-2;Luz;Cumbre;Agrícola;2026-10-06;Cumple;No",
  "#archivo >> archivo Listado de visitas/Cód.;Nombre;Región;Tipo;Fecha;Cuaderno;Mapa/Z-1;Ana;Cumbre;Agrícola;2026-10-05;Cumple;Cumple/Z-2;Luz;Cumbre;Agrícola;2026-10-06;Cumple;No >> text=Cargar 2 registros >> nav a:has-text(\"Por revisar\")",
  "#fuentes >> archivos código;tratamiento;litros;integrantes;región/H-801;Hervida;40;4;Ribera|código;tratamiento/H-802;No|a;b/1;2",
  "#estudios",
  "?sin=1",
  "#estudios-nuevo",
  "#estudios-nuevo >> dialog footer button:last-child >> .planilla button:has-text(\"Añadir pregunta\") >> .globo .pieza:has-text(\"Escala\") >> .preg--abierta .preg__escribir => ¿Cómo califica la atención? >> tecla Escape >> text=Probar >> text=Llenar al azar >> button:has-text(\"Registrar registro\")",
  "#estudios-nuevo >> dialog footer button:last-child >> .lateral nav :is(a, button):has-text(\"Indicadores\") >> .inicio-mapa li:nth-child(5) button >> tecla Escape >> nav a:has-text(\"Fuentes\") >> button:has-text(\"Transcri\") >> text=Empezar >> .transcribir__fila select => Otra fuente",
  "#estudios-nuevo >> dialog footer button:last-child >> .lateral nav :is(a, button):has-text(\"Indicadores\") >> .inicio-mapa li:nth-child(5) button >> tecla Escape >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> text=Probar >> .telefono label:has-text(\"Otra fuente\")",
  "#estandar >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> .preg__titulo:has-text(\"cuántos litros\") >> .preg__titulo:has-text(\"Dónde guardan\") >> .mas-ajustes summary >> label:has-text(\"Lista según\") select => h_region >> text=Editar como lista",
  "#estudios >> archivo Código;Tiene agua;Alumnos/E-1;Sí;20/E-2;No;31/E-3;Sí;42 >> .previa input[placeholder=escuelas], .previa input[placeholder=hogares] => escuelas",
  "#estudios >> archivo Código;Fecha de solicitud;Fecha de atención;Fecha de nacimiento/E-1;2026-03-02;2026-03-05;1990-05-01/E-2;2026-03-10;2026-03-20;2001-12-31/E-3;2026-04-01;2026-03-01;1984-02-29 >> .casillas input",
  "#estudios >> archivo Código;Región;Distrito;Tiene agua/E-1;Norte;Loma;Sí/E-2;Sur;Playa;No/E-3;Norte;Loma;Sí/E-4;Norte;Risco;Sí/E-5;Norte;Risco;Sí/E-6;Sur;Playa;Sí >> .casillas >> text=Distrito según",
  "#decisiones >> .lectura:has(option[value='+nueva']) select => +nueva",
  "#estandar >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> .seccion__escribir >> text=Todas sus preguntas en una pantalla >> .segmentado >> text=XLSForm",
  "#estandar >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> .preg__titulo:has-text(\"Dónde guardan\") >> text=Añadir opción >> input[aria-label^=\"Opción 3 de\"] => No sabe >> .casillas input",
  "#estandar >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> .preg__titulo:has-text(\"Cuántos minutos\") >> .mas-ajustes summary >> .campo:has-text(\"Código si no se sabe\") input => 15",
  "#estandar >> .mapa__nuevo button >> text=Porcentaje de personas >> tecla Escape >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> .preg__titulo:has-text(\"Cuántas personas viven\") >> .repite__pregunta .reactivo__texto >> .repite__pregunta .campo:has-text(\"Código si no se sabe\") input => 999",
  "#estandar >> .mapa__nuevo button >> text=Porcentaje de personas >> tecla Escape >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> .preg__titulo:has-text(\"Cuántas personas viven\") >> text=Probar >> .telefono input[aria-label^=\"¿Cuántas personas\"] => 2 >> .telefono input[aria-label$=\"cumplidos?, 1\"] => 8 >> text=Armar >> .repite__pregunta:last-child .reactivo__texto >> .repite__pregunta:last-child .frase .ranura",
  "#estandar >> .mapa__nuevo button >> text=Porcentaje de personas >> tecla Escape >> .lateral nav :is(a, button):has-text(\"Preguntas\") >> .preg__titulo:has-text(\"Cuántas personas viven\") >> .repite__pregunta .reactivo__texto >> label:has-text(\"Se contesta con la fecha\") >> text=Probar >> .telefono input[aria-label^=\"¿Cuántas personas\"] => 1 >> .telefono input[aria-label$=\"nacimiento?, 1\"] => 2016-05-11 >> text=Armar >> .repite__pregunta .reactivo__texto >> .repite__pregunta .frase .ranura",
  "#inicio >> text=Con contraseña",
  "#archivo >> [aria-label=\"Descargar con contraseña\"]",
  "#entregas >> [aria-label=\"Fijar los datos de línea base\"]",
  "#entregas >> [aria-label=\"Fijar los datos de línea base\"] >> section[aria-label=\"Datos por medición\"] form input => Ana Prueba >> section[aria-label=\"Datos por medición\"] form button[type=submit] >> [aria-label=\"Abrir los datos de línea base\"]",
  "#entregas >> [aria-label=\"Fijar los datos de línea base\"] >> section[aria-label=\"Datos por medición\"] form input => Ana Prueba >> section[aria-label=\"Datos por medición\"] form button[type=submit] >> nav a:has-text(\"Revisión\")",
  "#estudios-nuevo >> dialog footer button:last-child",
  "#estudios-nuevo >> dialog footer button:last-child >> .lateral nav :is(a, button):has-text(\"Indicadores\") >> [aria-label^=\"Nuevo indicador\"] >> text=En blanco >> .nodo .ranura",
  "#entregas",
  "#fuentes >> text=Página de entrega",
  "#fuentes >> text=Página de entrega >> text=Cifrar el archivo",
  "#fuentes >> text=Repetir en otra medición",
  "#entregas >> text=Registrar cifras de hoy",
  "entrega.html",
  "entrega.html >> archivo Cód. hogar;Jefe de hogar;Región;Agua que toman;Recipiente;Miembros/H-001;Luz;Rivera;hervida;Con tapa;5/H-002;Leo;Ladera;cloro;con tpa;3 pers.",
  "entrega.html >> archivo Cód. hogar;Jefe de hogar;Región;Agua que toman;Recipiente;Miembros/H-001;Luz;Rivera;hervida;Con tapa;5/H-002;Leo;Ladera;cloro;con tpa;3 pers. >> text=Usar este archivo",
  "entrega.html >> archivo Cód. hogar;Jefe de hogar;Región;Agua que toman;Recipiente;Miembros/H-001;Luz;Rivera;hervida;Con tapa;5/H-002;Leo;Ladera;cloro;con tpa;3 pers. >> text=Usar este archivo >> nav a:has-text(\"Revisión\")",
];
const app = readFileSync(new URL("../publicado/app.html", import.meta.url), "utf8");
const entre = (a, b, hasta = app.indexOf(b, app.indexOf(a))) => app.slice(app.indexOf(a) + a.length, hasta), js = entre('<script id="programa">', "", app.lastIndexOf("</script>")), css = entre('<style id="estilos">', "</style>");
/** La página de entrega que recibiría el responsable de la última fuente prevista del ejemplo. */
const entrega = paginaDeEntrega(paraPagina(ESTUDIO_EJEMPLO, null, ESTUDIO_EJEMPLO.pedidos.at(-1), false), { js, css });
const servidor = createServer((q, r) => { r.setHeader("content-type", "text/html; charset=utf-8"); r.end(q.url.startsWith("/entrega.html") ? entrega : app); }).listen(0, "127.0.0.1");
await new Promise((ok) => servidor.once("listening", ok));
const base = `http://127.0.0.1:${servidor.address().port}/`, rutas = process.argv.length > 2 ? process.argv.slice(2) : TODAS;
/** Sin otra indicación, cada vista abre el ejemplo de línea base y cierre. "?ejemplo=talleres" abre el de registro continuo. */
const desde = (r) => (r.startsWith("#") || !r ? `?ejemplo=agua${r}` : r);
const HIBRIDA = false; // Compás es para computadora, Mac y PC. Con true se revisa además en teléfono y tableta
const TAMANOS = [[1024, 600], [1440, 900], [1920, 1080], ...(HIBRIDA ? [[360, 780, "dedo"], [820, 1180, "dedo"]] : [])];
// Dos pantallas a la vez por tamaño, si el equipo tiene al menos cuatro núcleos
const CARRILES = availableParallelism() > 3 ? 2 : 1;
const VETADAS = ["Cotejo", "campaña", "certificado", "certificada", "aprobado", "aprobada"]; // variantes del glosario y términos del código que no van en pantalla

function medir() {
  const fallas = [];
  const falla = (regla, el, extra = "") => fallas.push(`${regla}: ${el ? `<${el.localName}> "${String(el.textContent.trim() || el.ariaLabel || el.className).replace(/\s+/g, " ").slice(0, 40)}"` : ""} ${extra}`.trim());
  const raiz = document.querySelector("dialog[open], [aria-modal=true]") ?? document.body;
  const todos = [...raiz.querySelectorAll("*")].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getClientRects().length);
  const lienzo = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  const rgb = (c) => { // cualquier formato de color de CSS
    lienzo.clearRect(0, 0, 1, 1); lienzo.fillStyle = c; lienzo.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = lienzo.getImageData(0, 0, 1, 1).data;
    return { c: [r, g, b], a: a / 255 };
  };
  const luz = (c) => c.map((x) => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
  const fondo = (e) => {
    const capas = [];
    for (; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.backgroundImage !== "none") return null;
      const f = rgb(s.backgroundColor);
      if (f.a) capas.push(f);
      if (f.a === 1) break;
    }
    return capas.reverse().reduce((b, f) => b.map((x, i) => f.c[i] * f.a + x * (1 - f.a)), [255, 255, 255]);
  };
  const dedo = matchMedia("(pointer: coarse)").matches;
  const sobra = document.documentElement.scrollWidth - document.documentElement.clientWidth, titulos = todos.filter((e) => e.tagName === "H1").length;
  if (sobra > 1) falla("Desborde horizontal", null, `${sobra} px`);
  const m = document.querySelector("main"), corre = m ? m.scrollWidth - m.clientWidth : 0; // la página puede desplazarse dentro de main
  if (corre > 1) falla("Desborde horizontal", null, `${corre} px dentro de main`);
  if (titulos !== 1 && raiz === document.body) falla("Un solo H1", null, `hay ${titulos}`);
  for (const e of document.querySelectorAll("dialog[open], [aria-modal=true], :popover-open")) {
    const r = e.getBoundingClientRect(), fuera = Math.round(Math.max(-r.left, -r.top, r.right - innerWidth, r.bottom - innerHeight));
    if (r.height && fuera > 1) falla("Sale de la ventana", e, `${fuera} px`);
  }
  for (const e of document.querySelectorAll(".lamina p")) if (e.textContent.trim() && e.getBoundingClientRect().width < 1) { falla("Texto de una lámina sin ancho", e); break; }
  for (const e of todos) {
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    const oculto = r.width < 2 || r.height < 2 || /inset\((50|100)%/.test(s.clipPath); // solo para lectores de pantalla
    const texto = !oculto && !e.closest("[aria-hidden=true], math") && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
    const control = e.matches("button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=switch], [role=tab]");
    if (!oculto && !control && !e.title && !e.matches(".superficie") && ["hidden", "clip"].includes(s.overflowX) && e.scrollWidth > e.clientWidth + 1) falla(texto ? "Texto cortado" : "Contenido recortado", e, `${e.scrollWidth - e.clientWidth} px`);
    if (texto) {
      if (parseFloat(s.fontSize) < 12) falla("Texto menor de 12 px", e, s.fontSize);
      const f = fondo(e), t = rgb(s.color);
      if (f && !e.closest(":disabled")) {
        const [x, y] = [luz(t.c.map((v, i) => v * t.a + f[i] * (1 - t.a))), luz(f)].sort((a, b) => b - a), k = (x + 0.05) / (y + 0.05);
        if (k < (parseFloat(s.fontSize) >= 24 ? 3 : 4.5)) falla("Contraste bajo", e, k.toFixed(1));
      }
    }
    const fuera = e.localName === "button" && !oculto ? Math.round(Math.max(0, ...[...e.children].map((h) => h.getBoundingClientRect()).filter((h) => h.height > 1).flatMap((h) => [r.top - h.top, h.bottom - r.bottom]))) : 0;
    if (fuera > 1) falla("Contenido que se sale del botón", e, `${fuera} px`);
    if (!control || oculto) continue;
    const nombre = [e.textContent, e.ariaLabel, e.getAttribute("aria-labelledby"), e.title].some((x) => x?.trim()) || e.labels?.length || e.querySelector("img[alt]:not([alt=''])");
    if (!nombre) falla("Control sin nombre", e, e.outerHTML.slice(0, 60));
    if (e.matches(":disabled") && !e.title && !e.getAttribute("aria-describedby")) falla("Deshabilitado sin motivo", e);
    const caja = (e.matches("input") && e.closest("label")?.getBoundingClientRect()) || r, area = getComputedStyle(e, "::after"); // su rótulo o un ::after amplían la zona que responde
    const escala = e.closest(".superficie__mundo") ? e.closest(".superficie__mundo").getBoundingClientRect().width : 1; // en el lienzo, la persona elige la escala: se mide a tamaño real
    const [w, h] = ["width", "height"].map((d) => Math.round(Math.max(r[d] / escala, caja[d] / escala, area.position === "absolute" ? parseFloat(area[d]) || 0 : 0)));
    if (s.display !== "inline" && Math.min(w, h) < (dedo ? 44 : 24)) falla("Control pequeño", e, `${w}x${h}`);
    if (dedo && e.matches("select, textarea, input") && !/checkbox|radio|range|color|button|submit/.test(e.type) && parseFloat(s.fontSize) < 16) falla("Campo con letra menor de 16 px", e, s.fontSize);
  }
  return [...new Set(fallas)];
}

// Espera 3 segundos como máximo
const asentar = (pagina) => pagina.waitForFunction(() => document.querySelector("h1") && !document.querySelector("[aria-busy=true]")
  && !document.getAnimations().some((a) => a.playState === "running" && a.effect?.getComputedTiming().endTime < Infinity), null, { timeout: 3000 }).catch(() => {});

async function revisarRecorrido(pagina) { // cada paso encuentra su elemento y el globo cabe sin taparlo
  const boton = pagina.locator("[data-recorrido]:visible").first(), pie = pagina.locator(".recorrido footer span"), fallas = [];
  if (!(await boton.count()) || (await boton.evaluate((e) => e.closest("[inert]") || document.querySelector("dialog[open], .globo")))) return fallas; // con un globo abierto, el fondo no responde
  const previstos = Number(await boton.getAttribute("data-pasos"));
  await boton.click({ timeout: 1000 }).catch(() => fallas.push('El botón "?" no responde'));
  const vistos = Number((await pie.innerText({ timeout: 1000 }).catch(() => "0")).match(/\d+$/)[0]);
  if (vistos < previstos) fallas.push(`Recorrido incompleto: ${vistos} de ${previstos} pasos`);
  await asentar(pagina);
  if (vistos) fallas.push(...(await pagina.evaluate(medir)));
  for (let i = 1; i <= vistos; i++) {
    await asentar(pagina);
    const [fuera, tapa] = await pagina.evaluate(() => {
      const [g, f] = [".recorrido__globo", ".recorrido__foco"].map((s) => document.querySelector(s).getBoundingClientRect());
      const cruce = Math.max(0, Math.min(g.right, f.right) - Math.max(g.left, f.left)) * Math.max(0, Math.min(g.bottom, f.bottom) - Math.max(g.top, f.top));
      return [g.left < 0 || g.top < 0 || g.right > innerWidth || g.bottom > innerHeight, cruce > f.width * f.height / 2];
    });
    if (fuera || tapa) fallas.push(`Recorrido, paso ${i}: el texto ${fuera ? "sale de la ventana" : "tapa lo que señala"}`);
    await pagina.locator('.recorrido [data-ir="1"]').click();
  }
  return fallas;
}

const navegador = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] }); // la barra de desplazamiento ocupa espacio, como en Chrome para Windows
const salida = await Promise.all(TAMANOS.map(async ([width, height, tactil]) => {
  const movil = tactil === "dedo", lineas = [];
  const cola = [...rutas.entries()], recorrer = async () => { for (let x; (x = cola.shift());) await revisarVista(...x); };
  const revisarVista = async (orden, ruta) => {
    // Cada vista empieza con el navegador vacío: lo que guarda una no cambia lo que encuentra la siguiente
    const contexto = await navegador.newContext({ viewport: { width, height }, hasTouch: movil, isMobile: movil, reducedMotion: "reduce" });
    if (ruta.startsWith("?largo")) await contexto.addInitScript((t) => { if (!localStorage.getItem("compas.trabajo")) localStorage.setItem("compas.trabajo", t); }, JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: CUESTIONARIO_LARGO }));
    const pagina = await contexto.newPage(), errores = [];
    pagina.on("pageerror", (e) => errores.push(`Error en consola: ${e.message}`));
    pagina.on("console", (m) => m.type() === "error" && errores.push(`Error en consola: ${m.text()}`));
    const [direccion, ...pulsar] = ruta.split(" >> "), fallas = [];
    await pagina.goto(base + desde(direccion));
    await pagina.waitForLoadState("load"); // la app es un solo archivo, sin peticiones que esperar
    if (process.env.LETRA) await pagina.addStyleTag({ content: `:root { --letra: "${process.env.LETRA}" !important; }` }); // LETRA="DejaVu Sans" mide con una letra ancha: la de cada sistema es distinta
    await asentar(pagina);
    for (const p of pulsar) {
      if (p.startsWith("elegir ")) { const [rotulo, valor] = p.slice(7).split("="); await pagina.locator("label, .campo").filter({ hasText: rotulo }).locator("select").first().selectOption(valor, { timeout: 2000 }).catch(() => fallas.push(`No se pudo elegir ${rotulo}`)); await asentar(pagina); continue; }
      if (p.startsWith("archivos ")) { await pagina.locator("input[type=file]").first().setInputFiles(p.slice(9).split("|").map((x, k) => ({ name: pulsar.length && ruta.startsWith("#estudios") ? `zona ${k + 1}.csv` : `lista ${k + 1} cierre.csv`, mimeType: "text/csv", buffer: Buffer.from(x.replaceAll("/", "\n")) }))); await asentar(pagina); continue; } // varios archivos, separados por "|"
      if (/^archivo2? /.test(p)) { await pagina.locator("input[type=file]").nth(p[7] === "2" ? 1 : 0).setInputFiles({ name: "lista.csv", mimeType: "text/csv", buffer: Buffer.from(p.replace(/^\S+ /, "").replaceAll("/", "\n")) }); await pagina.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await asentar(pagina); continue; } // los colores de un botón que cambia de tipo tardan un cuadro. Un archivo de una hoja, con las filas separadas por "/"
      if (p.startsWith("arrastrar ")) { // de un elemento a otro, como al unir dos preguntas en el lienzo
        const [a, b] = await Promise.all(p.slice(10).split(" => ").map((x) => pagina.locator(x).first().boundingBox({ timeout: 2000 }).catch(() => null))); if (!a || !b) { fallas.push(`No se pudo arrastrar ${p}`); continue; }
        await pagina.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await pagina.mouse.down(); await pagina.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 }); await pagina.mouse.up(); await asentar(pagina); continue;
      }
      if (p.startsWith("derecho ")) { await pagina.locator(p.slice(8)).first().click({ button: "right", timeout: 2000 }).catch(() => fallas.push(`No se pudo pulsar ${p}`)); await asentar(pagina); continue; }
      if (p.startsWith("tecla ")) { await pagina.keyboard.press(p.slice(6)); await asentar(pagina); continue; }
      const [lugar, opcion] = p.split(" => "), en = pagina.locator(lugar).first(); // "select => valor" elige en una lista y en un campo escribe
      if (p.startsWith("nav a") && !(await en.count())) { await pagina.locator(".inferior button").click({ timeout: 2000 }).catch(() => {}); await asentar(pagina); } // en el teléfono, lo que no es diario está en "Más"
      // El lienzo no se desplaza como una página: lo que queda fuera se trae con el foco, igual que al pasar con Tab
      if (await en.evaluate((x) => { const c = x.closest(".superficie"); if (!c) return false; const r = x.getBoundingClientRect(), v = c.getBoundingClientRect(), y = Math.min(v.bottom, innerHeight); if (r.left >= v.left && r.right <= v.right && r.top >= v.top && r.bottom <= y) return false; (x.closest("button, a, input, select") ?? x.querySelector("button, input") ?? x.closest(".nodo, .ficha-l")?.querySelector("button"))?.focus({ focusVisible: true }); return true; }, null, { timeout: 2000 }).catch(() => false)) await asentar(pagina);
      await (opcion ? en.selectOption(opcion, { timeout: 2000 }).catch(() => en.fill(opcion, { timeout: 2000 })) : en.click({ timeout: 2000 })).catch(() => fallas.push(`No se pudo pulsar ${p}`));
      await asentar(pagina);
    }
    fallas.push(...(process.env.ORDEN === "solo" ? [] : await pagina.evaluate(medir)), ...(await pagina.evaluate(medirOrden)));
    if (await pagina.evaluate(() => document.documentElement.scrollHeight > innerHeight + 1 && Boolean(document.querySelector(".pie")))) fallas.push("La ventana se desplaza además de la pantalla");
    const texto = await pagina.locator("body").innerText();
    fallas.push(...VETADAS.filter((v) => new RegExp(`(?<!\\p{L})${v}(?!\\p{L})`, "iu").test(texto)).map((v) => `Término vetado: "${v}"`));
    fallas.push(...(await revisarRecorrido(pagina)), ...errores);
    lineas.push([orden, fallas.map((f) => `${width} ${ruta}  ${f}`)]);
    await contexto.close();
  };
  await Promise.all(Array.from({ length: CARRILES }, recorrer));
  return lineas.sort((a, b) => a[0] - b[0]).flatMap((x) => x[1]);
}));
/** La barra superior se compacta por tramos. Se prueba cada ancho, porque un tamaño de muestra no ve los límites entre tramos. */
async function revisarBarra() {
  const pagina = await navegador.newPage(), fallas = [];
  for (const ruta of ["#inicio", "#resultados"]) {
    await pagina.goto("about:blank"); await pagina.goto(base + desde(ruta)); await pagina.waitForSelector("h1");
    for (let width = 330; width <= 1500; width += 10) {
      await pagina.setViewportSize({ width, height: 700 });
      // La app cambia de composición cuando recibe el aviso del nuevo ancho: medir antes mezcla las dos
      await pagina.waitForFunction((q) => Boolean(document.querySelector(".lateral")) !== matchMedia(q).matches, "(max-width: 760px)", { timeout: 3000 });
      const sobra = await pagina.evaluate(() => Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, ...[...document.querySelectorAll(".cabecera :is(b, span), .lateral a > span, .inferior span")].map((e) => (e.getBoundingClientRect().height > 1.7 * parseFloat(getComputedStyle(e).fontSize) * 1.2 ? 99 : 0))));
      if (sobra > 1) fallas.push(`${width} ${ruta}  Barra superior: ${sobra === 99 ? "un rótulo se parte en dos" : `sobran ${sobra} px`}`);
    }
  }
  return fallas;
}
/** La página de resultados se abre fuera de la app, en ventanas de cualquier ancho. Nada sale de la ventana, salvo una tabla ancha dentro de su marco. */
async function revisarPagina() {
  const pagina = await navegador.newPage(), fallas = [], e = structuredClone(ESTUDIO_EJEMPLO);
  await pagina.setContent(escribirLectura(informe(e, ordenar(e), "2026-12-31"), "2026-12-31"));
  for (let width = 320; width <= 1300; width += 20) {
    await pagina.setViewportSize({ width, height: 900 });
    const sobra = await pagina.evaluate(() => Math.round(Math.max(...[...document.querySelectorAll("main *")].filter((x) => x.getClientRects().length && !x.closest(".tabla")).map((x) => x.getBoundingClientRect().right)) - (document.documentElement.clientWidth - 16)));
    if (sobra > 1) fallas.push(`${width} Página de resultados: sobran ${sobra} px`);
  }
  return fallas;
}
const barra = process.argv.length > 2 ? [] : [...(await revisarBarra()), ...(await revisarPagina())];
await navegador.close();
servidor.close();
const lineas = [...salida.flat(), ...barra];
console.log(lineas.join("\n") || `Sin fallas en ${rutas.length} vistas y ${TAMANOS.length} tamaños`);
process.exitCode = lineas.length ? 1 : 0;
