// Un cuestionario escrito como texto o en Word, leído como preguntas. Los cuestionarios son inventados.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";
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

const enPapel = (x) => x.preguntas.map(({ variable: v }) => `${v.pregunta} ${v.opciones ? rotulos(v).join("/") : `${v.minimo}-${v.maximo}${v.noSabe === undefined ? "" : ` ns${v.noSabe}`}${v.noResponde === undefined ? "" : ` nr${v.noResponde}`}`}`);
test("cuestionario en papel: el número de cada respuesta puede ir antes, después o empezar en cero", () => {
  const x = leer(`1.1 Sexo   1 Hombre   2 Mujer
1.2 ¿Sabe leer?   Sí 1   No 2 → 1.4
1.3 ¿Qué nivel aprobó?
0. Sin nivel
1. Primaria
2. Secundaria en una institución de la comunidad o en otra a la que se llega caminando cada día
99. No sabe
1.4 ¿De dónde trae el agua?
1 Red pública dentro de la vivienda, compartida con otros hogares ---> Pase a 1.6
2 Pozo
96 Otro (especifique) ______
1.5 ¿Cuántas veces al día?
1 a 2 veces ( )
3 o más veces ( )
1.6 ¿Está de acuerdo?
En desacuerdo 1
De acuerdo 2
NS/NR 9`);
  assert.deepEqual(enPapel(x), ["Sexo Hombre/Mujer", "¿Sabe leer? Sí/No", "¿Qué nivel aprobó? Sin nivel/Primaria/Secundaria en una institución de la comunidad o en otra a la que se llega caminando cada día/No sabe",
    "¿De dónde trae el agua? Red pública dentro de la vivienda, compartida con otros hogares/Pozo/Otro", "¿Cuántas veces al día? 1 a 2 veces/3 o más veces", "¿Está de acuerdo? En desacuerdo/De acuerdo/NS/NR"]);
  assert.deepEqual([x.preguntas[2].variable.si, x.preguntas[4].variable.si.vals], [{ v: "sabe_leer", vals: ["si"] }, ["pozo", "otro"]]); assert.deepEqual([x.control, x.omitidas], [[], []]);
});

test("cuestionario en papel: los códigos de \"No sabe\" y \"No responde\" de un número", () => {
  const x = leer(`1. ¿Qué edad tiene? |__|__| años (98 = No sabe, 99 = No responde)
2. ¿Cuántas hectáreas tiene? ______ ha
Anote 999 si no sabe
3. ¿Cuánto recibió por la venta? S/. ________
No sabe .... 99999
No responde .... 88888
4. ¿Cuántos hijos tiene? |__|__| (99 No sabe)
5. ¿Cuántos días a la semana?
De 0 a 7, o 99 si no se sabe o 98 si no responde
6. ¿Cuántas gallinas tiene?
De 0 a 200, o 99 si no sabe
7. ¿Qué porcentaje vendió? ____ %`);
  assert.deepEqual(enPapel(x), ["¿Qué edad tiene? 0-97 ns98 nr99", "¿Cuántas hectáreas tiene? 0-998 ns999", "¿Cuánto recibió por la venta? 0-88887 ns99999 nr88888", "¿Cuántos hijos tiene? 0-50 ns99", "¿Cuántos días a la semana? 0-7 ns99 nr98", "¿Cuántas gallinas tiene? 0-200", "¿Qué porcentaje vendió? 0-100"]);
  assert.match(x.preguntas[5].avisos[0], /El código 99 también puede ser una respuesta/); assert.deepEqual([x.preguntas[0].variable.unidad, x.preguntas[0].variable.ayuda, x.preguntas[1].variable.unidad], ["años", "", "ha"]);
});

test("cuestionario en papel: etiquetas en una misma línea, consentimiento y fecha de nacimiento por integrante", () => {
  const filas = "\n1\t\t\t\n2\t\t\t\n3\t\t\t", x = leer(`Código: |__|__|
Fecha de visita: ___/___/____   Distrito: ______
Buenos días. ¿Acepta participar en la entrevista?  Sí 1  No 2 (Fin de la encuesta)
1. ¿Cuántas personas viven en el hogar? |__|__|
N°\tNombre\tFecha de nacimiento\tSexo 1=Hombre 2=Mujer${filas}`), [r] = x.repeticiones, fecha = x.preguntas[0].variable;
  assert.equal(x.codigo.pregunta, "Código"); assert.deepEqual(x.control.map((c) => `${c.clase} ${c.pregunta} ${c.al}`), ["texto Distrito tras", "consentimiento Buenos días. ¿Acepta participar en la entrevista? inicio"]);
  assert.deepEqual([fecha.pregunta, fecha.fecha], ["Fecha de visita", true]); assert.deepEqual(r.preguntas.map((p) => [p.pregunta, p.nace ?? null]), [["Sexo", null], ["Fecha de nacimiento", { op: "anos", hasta: fecha.id }]]);
  const e = traerPreguntas(vacio(), x, x.preguntas.map((p) => p.variable.id), false, true, x.control.map((c) => c.id)).estudio; assert.deepEqual(validarEstandar({ ...e, indicadores: [] }).filter((y) => !/indicador/i.test(y.texto)), []);
  // Sin fecha de la entrevista se añade una. Si ya hay una columna con la edad, la fecha de nacimiento no hace falta
  const sin = leer(`1. ¿Cuántas personas viven en el hogar?\nN°\tFecha de nacimiento\tSexo 1=Hombre 2=Mujer${filas}`); assert.equal(sin.preguntas[0].variable.pregunta, "Fecha de la entrevista"); assert.equal(sin.repeticiones[0].preguntas[1].nace.hasta, sin.preguntas[0].variable.id);
  const con = leer(`1. ¿Cuántas personas viven en el hogar?\nN°\tFecha de nacimiento\tEdad${filas}`); assert.equal(con.preguntas.length, 1); assert.deepEqual(con.repeticiones[0].preguntas.map((p) => p.pregunta), ["Edad"]);
});

test("cuestionario en tabla de Word: número, pregunta, respuesta y \"pase a\", con todo en mayúsculas", () => {
  const T = (...f) => ({ tabla: f.map((r) => r.map((c) => c.split("\n").map((t) => ({ t })))) }), x = leerCuestionario([{ t: "CUESTIONARIO DE VIVIENDA" }, T(["DEPARTAMENTO", ""], ["CENTRO POBLADO", "______"]), { t: "SECCIÓN 1. AGUA" },
    T(["N°", "PREGUNTAS Y FILTROS", "CATEGORÍAS Y CÓDIGOS", "PASE A"], ["101", "¿De dónde viene el agua?", "RED PÚBLICA ........ 1\nPOZO ........ 2\nOTRO (ESPECIFIQUE) ____ 6", "1 → 103"], ["102", "¿Cuántos minutos demora?", "MINUTOS |_|_|_|\nNO SABE ...... 998", ""],
      ["103", "¿Trata el agua?", "SÍ ........ 1\nNO ........ 2", "\n→ 105"], ["104", "¿Cómo la trata?\nMARQUE TODAS LAS QUE MENCIONE", "LA HIERVE ... A\nUSA CLORO ... B\nOTRO ... X", ""], ["105", "¿Faltó el agua?", "SÍ\nNO\nNO SABE", "→ 201"]),
    { t: "SECCIÓN 2. HOGAR" }, T(["201", "¿Tiene en su hogar?", "SÍ", "NO"], ["a", "Radio", "1", "2"], ["b", "Televisor", "1", "2"])]);
  assert.deepEqual(enPapel(x), ["¿De dónde viene el agua? Red pública/Pozo/Otro", "¿Cuántos minutos demora? 0-997 ns998", "¿Trata el agua? Sí/No", "¿Cómo la trata? La hierve/Usa cloro/Otro", "¿Faltó el agua? Sí/No/No sabe", "Radio Sí/No", "Televisor Sí/No"]);
  assert.deepEqual(x.preguntas.map((p) => saltosDe(p.variable).map((c) => c.vals.join(" ")).join()), ["", "pozo otro", "", "si", "", "", ""]); assert.equal(x.preguntas[1].variable.unidad, "minutos"); assert.equal(x.preguntas[5].variable.ayuda, "¿Tiene en su hogar?");
  assert.deepEqual(x.preguntas.map((p) => p.avisos.join()), ["", "No decía límites. Se propone de 0 a 997", 'El salto "→ 105" se leyó en la respuesta "No", que está a su altura', "", "Tenía un salto que no se leyó: → 201", "", ""]);
  assert.deepEqual([x.control.map((c) => c.pregunta), x.secciones.map((s) => s.nombre), x.omitidas], [["Departamento", "Centro poblado"], ["Agua", "Hogar"], []]);
});

/** Un .docx con numeración automática: el número no está escrito, lo cuenta Word. listas: { id: [tipo, texto, de qué lista parte] } */
function conNumeracion(parrafos, listas) {
  const w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', bases = [...new Set(Object.values(listas).map((l) => l.slice(0, 2).join("|")))];
  const p = ([t, l]) => `<w:p>${l ? `<w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${l}"/></w:numPr></w:pPr>` : ""}<w:r><w:t>${t}</w:t></w:r></w:p>`, cuerpo = parrafos.map((x) => (Array.isArray(x[0]) ? `<w:tbl><w:tr>${x.map((c) => `<w:tc>${p(c)}</w:tc>`).join("")}</w:tr></w:tbl>` : p(x))).join("");
  const numeracion = `${bases.map((b, k) => `<w:abstractNum w:abstractNumId="${k}"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${b.split("|")[0]}"/><w:lvlText w:val="${b.split("|")[1]}"/></w:lvl></w:abstractNum>`).join("")}${Object.entries(listas).map(([id, l]) => `<w:num w:numId="${id}"><w:abstractNumId w:val="${bases.indexOf(l.slice(0, 2).join("|"))}"/>${l[2] ? '<w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride>' : ""}</w:num>`).join("")}`;
  return zipSync({ "word/document.xml": strToU8(`<w:document ${w}><w:body>${cuerpo}</w:body></w:document>`), "word/numbering.xml": strToU8(`<w:numbering ${w}>${numeracion}</w:numbering>`) });
}
test("salto a una pregunta que no está: se avisa y no esconde las demás", () => {
  const x = leer("¿Tiene riego?\n( ) Sí\n( ) No, pase a la 25\n¿Cuántas hectáreas riega?"); assert.deepEqual(x.preguntas[0].avisos, ['Tenía un salto que no se leyó: "No" pasa a la pregunta 25, que no está']); assert.equal(saltosDe(x.preguntas[1].variable).length, 0);
});
test("cuestionario en Word con numeración automática: los saltos llegan a su pregunta", () => {
  const lineas = leerDocx(conNumeracion([["ENCUESTA DE RIEGO"], ["DATOS GENERALES", 1], ["Sexo", 2], ["Hombre", 3], ["Mujer", 3], ["¿Tiene riego?", 2], ["Sí", 4], ["No (pase a la 5)", 4], ["¿Cuántas hectáreas riega?", 2], ["Tipo de riego", 2], ["Goteo", 5], ["Aspersión", 5],
    ["¿Participa en la junta?", 2], ["Sí", 6], ["No, pase a la sección III", 6], ["ORGANIZACIÓN", 1], ["Cargo que ocupa", 2], ["Presidencia", 7], ["Ninguno", 7], ["PRODUCCIÓN", 1], [["", 2], ["¿Cada cuántos meses vende?"], ["______ meses"]]],
  { 1: ["upperRoman", "%1."], 2: ["decimal", "%1."], 3: ["lowerLetter", "%1)", true], 4: ["decimal", "%1)", true], 5: ["decimal", "%1)", true], 6: ["bullet", "•"], 7: ["lowerLetter", "%1)", true] })), x = leerCuestionario(lineas);
  assert.deepEqual(lineas.slice(0, -1).map((l) => l.numero ?? ""), ["", "I.", "1.", "a)", "b)", "2.", "1)", "2)", "3.", "4.", "1)", "2)", "5.", "", "", "II.", "6.", "a)", "b)", "III."]); assert.equal(lineas.at(-1).tabla[0][0][0].t, "7.");
  assert.deepEqual(enPapel(x), ["Sexo Hombre/Mujer", "¿Tiene riego? Sí/No", "¿Cuántas hectáreas riega? 0-9999", "Tipo de riego Goteo/Aspersión", "¿Participa en la junta? Sí/No", "Cargo que ocupa Presidencia/Ninguno", "¿Cada cuántos meses vende? 0-9999"]);
  assert.deepEqual(x.preguntas.map((p) => saltosDe(p.variable).map((c) => `${c.v} ${c.vals}`).join()), ["", "", "riego si", "riego si", "", "participa_junta si", ""]); assert.deepEqual(x.secciones.map((s) => s.nombre), ["Datos generales", "Organización", "Producción"]);
});
