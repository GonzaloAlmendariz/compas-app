// Un texto que cita otra respuesta, como "¿Qué edad tiene ${nombre}?". Kobo rechaza el formulario si la citada no está.
import assert from "node:assert/strict";
import { test } from "node:test";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { citasSinLugar } from "../src/dominio/medicion/citas.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { renombrar } from "../src/dominio/medicion/editar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";

const encuesta = [["type", "name", "label::Español (es)", "label::Quechua (qu)", "hint", "relevant", "repeat_count", "calculation"],
  ["text", "jefa", "Nombre de la jefa", "Suti"],
  ["integer", "Personas", "¿Cuántas personas viven con ${jefa}?", "¿Hayka runa? ${jefa}"],
  ["begin_repeat", "persona", "Persona", "", "", "", "${Personas}"], ["text", "p_nombre", "Nombre"], ["integer", "p_edad", "¿Qué edad tiene ${p_nombre}?"], ["end_repeat"],
  ["select_one sn", "luz", "¿Tienen luz las ${Personas} personas?", "", "Lo dijo ${ jefa }"],
  ["calculate", "doble", "", "", "", "", "", "position(..)"], ["note", "aviso", "Van ${doble} de ${Personas}"]];
const leido = () => leerXlsform([{ nombre: "survey", filas: encuesta }, { nombre: "choices", filas: [["list_name", "name", "label::Español (es)"], ["sn", "si", "Sí"], ["sn", "no", "No"]] }, { nombre: "settings", filas: [["default_language"], ["Español (es)"]] }]);
const estudio = (conControl) => { const x = leido(), e = { ...estudioVacio(), variables: estudioVacio().variables.filter((v) => v.clase === "codigo"), indicadores: [] }, y = traerPreguntas(e, x, x.preguntas.map((p) => p.variable.id), false, conControl).estudio; return { ...y, variables: y.variables.map((v) => (v.id === "luz" ? { ...v, cruce: true } : v)) }; };
const columna = (e, id, n) => { const h = xlsform(e, "1")[0].filas, j = h[0].findIndex((c) => c === n || c.startsWith(`${n}::`)); return h.find((f) => f[1] === id)?.[j]; };
/** Ninguna cita del archivo queda sin su fila, en ningún idioma. */
const sinPerdidas = (e) => { const [survey, choices] = xlsform(e, "1"), hay = new Set(survey.filas.map((f) => f[1])); for (const f of [...survey.filas, ...choices.filas]) for (const c of f) for (const m of String(c ?? "").matchAll(/\$\{([^}]+)\}/g)) assert.ok(hay.has(m[1]), `${m[1]} en ${f[1]}: ${c}`); };

test("al leer: la cita usa el nombre que la variable tiene aquí, y lo que no entra va entre corchetes con aviso", () => {
  const x = leido(), luz = x.preguntas.find((p) => p.variable.id === "luz"), persona = x.repeticiones[0].preguntas[0];
  assert.equal(luz.variable.pregunta, "¿Tienen luz las ${personas} personas?"); assert.equal(luz.variable.ayuda, "Lo dijo ${jefa}"); assert.deepEqual(luz.avisos, []);
  assert.equal(persona.pregunta, "¿Qué edad tiene [Nombre]?"); // el nombre de cada persona no entra
  const nota = x.control.find((c) => c.clase === "nota"); assert.equal(nota.pregunta, "Van [doble] de ${personas}"); assert.deepEqual(nota.avisos, ["Citaba una respuesta que no entra. En su lugar dice [doble]"]);
});

test("al descargar: ninguna cita queda sin su pregunta, aunque la citada esté sin uso", () => {
  const e = estudio(true); assert.equal(columna(e, "luz", "label"), "¿Tienen luz las [¿Cuántas personas viven con …?] personas?");
  assert.equal(columna(e, "luz", "hint"), "Lo dijo ${jefa}"); sinPerdidas(e); sinPerdidas(estudio(false));
  assert.deepEqual(citasSinLugar(e).map((c) => c.texto), ["¿Tienen luz las … personas?", "Van [doble] de …"]);
  const con = { ...e, variables: e.variables.map((v) => (v.id === "personas" ? { ...v, tramos: [0, 5], cruce: true } : v)) }; // con uso, la cita vuelve
  assert.equal(columna(con, "luz", "label"), "¿Tienen luz las ${personas} personas?"); sinPerdidas(con); assert.deepEqual(citasSinLugar(con), []);
});

test("al descargar: un \"${\" suelto se separa en todos los textos e idiomas", () => {
  const roto = "Paga ${ 20 por ${jefa} y ${", e0 = estudio(true), e = { ...e0, variables: e0.variables.map((v) => (v.id === "luz" ? { ...v, pregunta: roto, ayuda: "${", opciones: v.opciones.map((o) => ({ ...o, rotulo: `${o.rotulo} ${"$"}{x` })), idiomas: { ...v.idiomas, qu: { pregunta: roto, ayuda: "${a" } } } : v)) };
  assert.equal(columna(e, "luz", "label"), "Paga $ { 20 por ${jefa} y $ {");
  assert.equal(xlsform({ ...e, nombre: "Agua ${jefa}" }, "1")[2].filas[1][0], "Agua $ {jefa}"); // un título no puede citar
  for (const h of xlsform(e, "1").slice(0, 2)) for (const f of h.filas) f.forEach((c, j) => { if (!/calculation|relevant|constraint$|repeat_count/.test(h.filas[0][j])) assert.doesNotMatch(String(c ?? "").replace(/\$\{[\w]+\}/g, ""), /\$\{/); });
});

test("renombrar una columna lleva sus citas, y el cuestionario en Word dice el nombre", () => {
  const e = renombrar(estudio(true), "personas", "n_hogar"), luz = e.variables.find((v) => v.id === "luz");
  assert.equal(luz.pregunta, "¿Tienen luz las ${n_hogar} personas?");
  const textos = JSON.stringify(cuestionario(e)); assert.ok(!textos.includes("${")); assert.match(textos, /Lo dijo \[Nombre de la jefa\]/);
});
test("al descargar: citar una pregunta de opciones muestra el texto de su respuesta, no su código, y al leerlo de nuevo la cita vuelve", () => {
  const filas = [["type", "name", "label::Español (es)", "label::Quechua (qu)", "relevant", "repeat_count", "appearance"], ["select_one zona", "zona", "¿Dónde vive?", "¿Maypi?"], ["integer", "n", "¿Cuántos son en ${zona}?", "${zona} ¿Hayka?"],
    ["begin_repeat", "gente", "Persona", "", "", "${n}"], ["select_one zona", "nace", "¿Dónde nació?"], ["select_one sn", "vuelve", "¿Vuelve a ${nace}?"], ["end_repeat"],
    ["begin_group", "t", "Costumbres", "", "", "", "table-list"], ["select_one sn", "lava", "Lava"], ["select_one sn", "barre", "Barre"], ["end_group"], ["select_one sn", "igual", "Dijo ${lava}. ¿Sigue igual?"], ["calculate", "vuelven", "Vuelven"]];
  filas[0].push("calculation"); filas.at(-1)[7] = "count(${gente}[${vuelve} = 'si' and ${nace} = 'z1'])";
  const lee = (survey) => leerXlsform([survey, { nombre: "choices", filas: [["list_name", "name", "label::Español (es)", "label::Quechua (qu)"], ["zona", "z1", "Ribera", "Mayu"], ["zona", "z2", "Ladera", "Qata"], ["sn", "si", "Sí", "Arí"], ["sn", "no", "No", "Mana"]] }]);
  const x = lee({ nombre: "survey", filas }), b = { ...estudioVacio(), variables: estudioVacio().variables.filter((v) => v.clase === "codigo"), indicadores: [] }, y = traerPreguntas(b, x, x.preguntas.map((p) => p.variable.id)).estudio, e = { ...y, variables: y.variables.map((v) => ({ ...v, cruce: v.uso !== "identificacion" })) };
  const [survey] = xlsform(e, "1"), nombres = survey.filas.map((f) => f[1]), calcula = survey.filas[0].indexOf("calculation"), qu = survey.filas[0].findIndex((c) => /^label::Quechua/.test(c));
  assert.equal(columna(e, "n", "label"), "¿Cuántos son en ${zona_texto}?"); assert.equal(survey.filas.find((f) => f[1] === "n")[qu], "${zona_texto} ¿Hayka?");
  assert.equal(survey.filas[nombres.indexOf("zona") + 1][calcula], "jr:choice-name(${zona}, '${zona}')"); assert.equal(nombres[nombres.indexOf("nace") + 1], "nace_texto"); assert.equal(columna(e, "vuelve", "label"), "¿Vuelve a ${nace_texto}?");
  assert.ok(nombres.indexOf("lava_texto") > nombres.indexOf("barre")); sinPerdidas(e);
  const otra = leerXlsform(xlsform(e, "1")); assert.equal(otra.preguntas.find((p) => p.variable.id === "n").variable.pregunta, "¿Cuántos son en ${zona}?"); assert.equal(otra.repeticiones[0].preguntas[1].pregunta, "¿Vuelve a ${nace}?"); assert.deepEqual(otra.omitidas, []);
});
