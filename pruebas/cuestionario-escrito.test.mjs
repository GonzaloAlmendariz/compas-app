// Un cuestionario escrito como texto o en Word, leído como preguntas. Los cuestionarios son inventados.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { escribirCuestionario } from "../src/datos/cuestionario-docx.js";
import { leerCuestionario, lineasDeTexto } from "../src/datos/leer-cuestionario.js";
import { leerDocx } from "../src/datos/leer-docx.js";
import { traerPreguntas } from "../src/datos/leer-xlsform.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { MODELOS, conModelo } from "../src/dominio/medicion/modelos.js";
import { saltosDe, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";

globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
const vacio = () => ({ ...estudioVacio(), variables: estudioVacio().variables.slice(0, 1), indicadores: [] });
const leer = (t) => leerCuestionario(lineasDeTexto(t)), de = (x, id) => x.preguntas.find((p) => p.variable.id === id)?.variable, rotulos = (v) => v.opciones.map((o) => o.rotulo);

const HOGARES = `ENCUESTA A HOGARES
Buenos días. Le pedimos unos minutos de su tiempo para conversar sobre el agua que usan.

SECCIÓN A. DATOS DEL HOGAR
1. Código del hogar: |__|__|__|
2. Nombre de la persona: ______________
3. ¿Cuántas personas viven en el hogar? |__|__| personas
4. Sexo de la jefa o jefe del hogar
   a) Mujer
   b) Hombre
SECCIÓN B. AGUA
5. ¿De dónde viene el agua que beben?
   1. Red pública (pase a la 7)
   2. Pozo
   3. Otro (especifique): ________
6. ¿Cuántos minutos toma traer el agua? ____ minutos
7. ¿Qué hacen para tratar el agua? (Marque todas las que correspondan)
   [ ] La hierven
   [ ] Le ponen cloro
8. ¿Está satisfecho con el servicio?  ( ) Sí  ( ) No
9. Edad del entrevistado: ____ años`;

test("cuestionario en texto: secciones, clases, respuestas y saltos", () => {
  const x = leer(HOGARES);
  assert.equal(x.nombre, "Encuesta a hogares"); assert.deepEqual(x.secciones.map((s) => s.nombre), ["Datos del hogar", "Agua"]); assert.equal(x.codigo.pregunta, "Código del hogar");
  assert.deepEqual(x.preguntas.map((p) => p.variable.clase), ["entero", "opciones", "opciones", "entero", "multiple", "opciones", "entero"]);
  const personas = x.preguntas[0].variable; assert.deepEqual([personas.pregunta, personas.minimo, personas.maximo, personas.unidad], ["¿Cuántas personas viven en el hogar?", 0, 50, "personas"]); assert.match(x.preguntas[0].avisos[0], /No decía límites/);
  assert.deepEqual(de(x, "viene_agua_beben").opciones.map((o) => [o.valor, o.rotulo, Boolean(o.especifica)]), [["red_publica", "Red pública", false], ["pozo", "Pozo", false], ["otro", "Otro", true]]);
  assert.deepEqual(de(x, "minutos_toma_traer").si, { v: "viene_agua_beben", vals: ["pozo", "otro"] }); assert.equal(de(x, "tratar_agua").si ?? null, null); // la 6 se salta, la 7 no
  assert.deepEqual(rotulos(de(x, "satisfecho_servicio")), ["Sí", "No"]); assert.deepEqual(x.control.map((c) => [c.clase, c.pregunta]), [["texto", "Nombre de la persona"]]); assert.equal(x.omitidas.length, 1);
});

test("cuestionario en texto: sin números, respuestas sueltas, códigos al final y pregunta en dos líneas", () => {
  const x = leer("¿Tiene huerto?\nSí\nNo\n\n¿Con qué frecuencia riega?\nTodos los días\nUna vez por semana\nNunca\n\n¿Participó en alguna capacitación el año\npasado? Sí / No\n\nObservaciones:");
  assert.deepEqual(x.preguntas.map((p) => rotulos(p.variable)), [["Sí", "No"], ["Todos los días", "Una vez por semana", "Nunca"], ["Sí", "No"]]); assert.equal(x.preguntas[2].variable.pregunta, "¿Participó en alguna capacitación el año pasado?"); assert.equal(x.control[0].pregunta, "Observaciones");
  const y = leer("P1. ¿Trabajó la semana pasada?\nSí ........ 1\nNo ........ 2 → P3\nP2. ¿Cuánto ganó?\nP3. ¿Qué tan de acuerdo está?\n\tNada\tPoco\tMucho\nEl agua es segura\t\t\t\nEl servicio es puntual\t\t\t\nP4. ¿Qué edad tiene?");
  assert.deepEqual(rotulos(y.preguntas[0].variable), ["Sí", "No"]); assert.deepEqual(y.preguntas[1].variable.si, { v: "trabajo_semana_pasada", vals: ["si"] });
  assert.deepEqual(y.preguntas.slice(2, 4).map((p) => [p.variable.pregunta, ...rotulos(p.variable)]), [["El agua es segura", "Nada", "Poco", "Mucho"], ["El servicio es puntual", "Nada", "Poco", "Mucho"]]); assert.equal(y.preguntas[2].variable.si ?? null, null);
});

test("cuestionario en texto: una condición que no se entiende se dice", () => {
  const x = leer("1. ¿Tiene riego?\na) Sí\nb) No\n2. ¿Cuántas horas riega?\nSolo si respondió Sí en la pregunta 1\n3. ¿Cuántos turnos tiene?\nSolo si la parcela es grande");
  assert.deepEqual(x.preguntas[1].variable.si, { v: "riego", vals: ["si"] }); assert.equal(x.preguntas[2].variable.si ?? null, null); assert.ok(x.preguntas[2].avisos.some((a) => /No se pudo leer su condición/.test(a)));
});

test("cuestionario en texto: otras formas de escribir respuestas, saltos y condiciones", () => {
  const x = leer(`I. VIVIENDA
1.1 Sexo: 1. Hombre  2. Mujer
1.2 ¿La vivienda es?
Propia 1
Alquilada 2
1.3 Del 1 al 5, ¿qué tan satisfecho está?
1 2 3 4 5
1.4 ¿Cuánto paga al mes? S/ ______
1.5 ¿Siembra papa? SI ( ) NO ( )
1.6 ¿Pertenece a una organización?
- Sí
- No → Fin
1.7 Si la respuesta es Sí, ¿a cuál?
- Junta de riego
- Otra (especificar)
1.8 ¿Qué servicios tiene? Puede marcar más de una.
☐ Agua
☐ Ninguno`);
  assert.deepEqual(x.preguntas.map((p) => (p.variable.opciones ? rotulos(p.variable).join("/") : p.variable.unidad)), ["Hombre/Mujer", "Propia/Alquilada", "1/2/3/4/5", "S/", "Sí/No", "Sí/No", "Junta de riego/Otra", "Agua/Ninguno"]);
  assert.deepEqual(x.preguntas[6].variable.si, { v: "pertenece_organizacion", vals: ["si"] }); assert.equal(x.preguntas[6].variable.pregunta, "¿A cuál?"); assert.deepEqual(x.preguntas[7].variable.si, { v: "pertenece_organizacion", vals: ["si"] }); assert.ok(x.preguntas[7].variable.opciones[1].sola);
});

test("cuestionario en texto: un cuadro por integrante son preguntas que se repiten", () => {
  const texto = (antes) => `${antes}\nN°\tNombre\tSexo 1=Hombre 2=Mujer\tEdad\t¿Estudia? 1. Sí 2. No\n1\t\t\t\t\n2\t\t\t\t\n3\t\t\t\t\n2. ¿Tiene luz? Sí / No`, x = leer(texto("1. ¿Cuántas personas viven en el hogar?")), [r] = x.repeticiones;
  assert.deepEqual([r.uno, r.varios, r.veces, x.preguntas[0].variable.maximo], ["integrante", "integrantes", "personas_viven_hogar", 50]); assert.deepEqual(r.preguntas.map((p) => [p.pregunta, p.clase, p.opciones?.map((o) => o.rotulo).join("/") ?? p.maximo]), [["Sexo", "opciones", "Hombre/Mujer"], ["Edad", "entero", 110], ["¿Estudia?", "opciones", "Sí/No"]]);
  assert.deepEqual(x.omitidas.map((o) => o.nombre), ["Nombre"]); assert.equal(x.preguntas.length, 2); // la 2 sigue siendo una pregunta
  const e = traerPreguntas(vacio(), x, x.preguntas.map((p) => p.variable.id), false, true, []).estudio; assert.equal(e.repeticiones[0].preguntas.length, 3);
  const p = leer("1. ¿Cuántas parcelas tiene?\nN°\tHectáreas\t¿Qué siembra? (marque todas) 1. Papa 2. Maíz 3. Nada\n1\t\t\n2\t\t\n3\t\t").repeticiones[0]; assert.deepEqual([p.uno, ...p.preguntas.map((y) => `${y.clase} ${(y.opciones ?? []).map((o) => o.rotulo + (o.sola ? "*" : "")).join("/")}`)], ["parcela", "entero ", "multiple Papa/Maíz/Nada*"]);
  const sin = leer(texto("1. Nombre de la comunidad:")); assert.equal(sin.repeticiones.length, 0); assert.match(sin.omitidas[0].motivo, /cuántas filas/);
});

test("cuestionario en Word: el que escribe la app vuelve con las mismas preguntas", () => {
  for (const [nombre, e] of [["ejemplo", ESTUDIO_EJEMPLO], ...MODELOS.map((m) => [m.id, { ...vacio(), ...conModelo(vacio(), m.id).cambio }])]) {
    const c = cuestionario(e), x = leerCuestionario(leerDocx(escribirCuestionario(c, { hoy: "2026-12-31" }))), van = e.variables.filter((v) => v.pregunta && ["opciones", "multiple", "entero"].includes(v.clase) && JSON.stringify(c).includes(JSON.stringify(v.pregunta).slice(1, -1)));
    for (const v of van) { const y = x.preguntas.find((p) => p.variable.pregunta === v.pregunta)?.variable; assert.ok(y, `${nombre}: falta "${v.pregunta}"`); assert.equal(y.clase, v.clase, `${nombre}: ${v.pregunta}`); if (v.opciones) assert.deepEqual(rotulos(y), v.opciones.map((o) => o.rotulo), nombre); else assert.deepEqual([y.minimo, y.maximo], [v.minimo, v.maximo], `${nombre}: ${v.pregunta}`); assert.equal(Boolean(y.si), Boolean(v.si), `${nombre}: condición de "${v.pregunta}"`); }
  }
});

test("cuestionario leído: entra al estándar sin errores", () => {
  const x = leer(HOGARES), r = traerPreguntas(estudioVacio(), x, x.preguntas.map((p) => p.variable.id), true, true, []);
  assert.equal(r.nuevas, 7); assert.deepEqual(validarEstandar({ ...r.estudio, indicadores: [] }).filter((y) => !/indicador/i.test(y.texto)), []);
});

test("salto a una sección: se saltan sus preguntas de en medio, y una sección que no está se avisa", () => {
  const r = leerCuestionario(lineasDeTexto(`SECCIÓN I. VIVIENDA
1. ¿Tiene agua en la casa?
a) Sí
b) No (pase a la sección III)
SECCIÓN II. AGUA
2. ¿Trata el agua? Sí / No → siguiente sección
3. ¿Cómo la trata?
( ) Hierve
( ) Clora
SECCIÓN III. SALUD
4. ¿Hubo diarrea? 1. Sí 2. No, vaya al módulo 9
5. ¿Cuántos días?`)), si = r.preguntas.map((p) => saltosDe(p.variable).map((c) => `${c.v}=${c.vals}`).join(" y "));
  assert.deepEqual(si, ["", "agua_casa=si", "agua_casa=si y trata_agua=si", "", ""]);
  assert.deepEqual(r.preguntas[3].avisos, ['Tenía un salto que no se leyó: "No" pasa a la sección 9, que no está']);
  assert.deepEqual(r.secciones.map((s) => Object.keys(s)), Array(3).fill(["id", "nombre", "si"]));
});

test("fechas de un cuestionario: con su espacio de día, mes y año no son un número, y con límites son una variable", () => {
  const x = leerCuestionario(lineasDeTexto(`1. ¿Qué día nació el niño? |__|__| / |__|__| / |__|__|__|__|
2. ¿Cuándo llegó?
dd/mm/aaaa
3. ¿Qué día lo atendieron?
|__|__| / |__|__| / |__|__|
Del 1 ene 2024 al 31/12/2026
4. ¿Cuántos hijos tiene? |__|__|
5. Fecha de llegada: __/__/__`));
  assert.deepEqual(x.control.map((c) => [c.pregunta, c.clase]), [["¿Qué día nació el niño?", "fecha"], ["¿Cuándo llegó?", "fecha"], ["Fecha de llegada", "fecha"]]);
  assert.deepEqual(x.preguntas.map((p) => [p.variable.fecha, p.variable.minimo]), [[true, 45292], [undefined, 0]]);
});
