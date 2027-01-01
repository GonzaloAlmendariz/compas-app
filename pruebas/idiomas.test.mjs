// El formulario en varios idiomas: XLSForm con una columna por idioma, hoja para traducir y lectura de respuestas en otro idioma.
import assert from "node:assert/strict";
import { test } from "node:test";
import { revisarEstudio } from "../src/datos/almacen.js";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { cambiosDesdeFijada, fijar, variableDe } from "../src/dominio/medicion/estandar.js";
import { avance, enIdioma, hojaDeTextos, retirarIdioma, textosDe, traduccion, traerTextos } from "../src/dominio/medicion/idiomas.js";
import { leer } from "../src/dominio/medicion/ordenar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { huertos } from "./huertos.mjs";

const QU = { codigo: "qu", nombre: "Quechua" };
/** huertos con "¿Cuántas parcelas?" y dos opciones de riego en otro idioma. Los textos son marcas, no quechua real. */
function bilingue() {
  let e = { ...huertos(), idiomas: [QU] };
  for (const [id, t] of [["parcelas/pregunta", "QU parcelas"], ["riego/goteo", "QU goteo"], ["riego/zanja", "QU zanja"], ["s1/seccion", "QU riego"]]) e = textosDe(e).find((x) => x.id === id).poner(e, "qu", t);
  return e;
}

test("idiomas: los textos salen en el orden del formulario y se sabe cuántos faltan", () => {
  // Código, parcelas, sección, riego y sus 4 opciones. "minutos" no se usa y no se traduce
  const e = bilingue(); assert.deepEqual(textosDe(e).map((t) => t.id), ["codigo/pregunta", "parcelas/pregunta", "s1/seccion", "riego/pregunta", "riego/goteo", "riego/zanja", "riego/aspersion", "riego/ninguna", "codigo/formato", "avisos/entero", "avisos/sola", "avisos/obligatoria"]);
  assert.deepEqual(avance(e, "qu"), { total: 12, faltan: 8, revisar: 0 });
  // Si cambia el español, la traducción queda por revisar. Repetirla la da por buena
  const x = { ...e, variables: e.variables.map((v) => (v.id === "parcelas" ? { ...v, pregunta: "¿Cuántas parcelas cultivan?" } : v)) }, t = textosDe(x)[1];
  assert.deepEqual([traduccion(t, "qu"), avance(x, "qu").revisar], [{ texto: "QU parcelas", estado: "revisar" }, 1]);
  assert.equal(avance(t.poner(x, "qu", "QU parcelas"), "qu").revisar, 0);
});
test("idiomas: el XLSForm lleva una columna por idioma y lo que falta va en español", () => {
  const e = bilingue(), [s, c, a] = xlsform(e, "1"), [s1] = xlsform({ ...e, idiomas: undefined }, "1"), col = (h, n) => h.filas[0].indexOf(n), qu = col(s, "label::Quechua (qu)"), es = col(s, "label::Español (es)");
  const fila = (n) => s.filas.find((f) => f[1] === n);
  assert.deepEqual([fila("parcelas")[es], fila("parcelas")[qu], fila("riego")[qu]], ["¿Cuántas parcelas?", "QU parcelas", "¿Cómo riegan?"]);
  assert.equal(s.filas.find((f) => f[0] === "begin_group")[qu], "QU riego");
  assert.deepEqual(c.filas.slice(0, 3), [["list_name", "name", "label::Español (es)", "label::Quechua (qu)"], ["riego_op", "goteo", "Goteo", "QU goteo"], ["riego_op", "zanja", "Zanja", "QU zanja"]]);
  assert.deepEqual([a.filas[0].at(-1), a.filas[1].at(-1)], ["default_language", "Español (es)"]);
  // Fuera de los textos, las filas son las mismas que en un solo idioma
  const sin = (h) => h.filas.slice(1).map((f) => ["name", "relevant", "constraint", "calculation"].map((n) => f[col(h, n)])); assert.deepEqual(sin(s), sin(s1)); assert.deepEqual(s1.filas[0].filter((x) => x.includes("::")), []);
});
test("idiomas: el XLSForm bilingüe se lee con sus traducciones", () => {
  const l = leerXlsform(xlsform(bilingue(), "1")); assert.deepEqual(l.idiomas, [QU]);
  const vacio = { ...huertos(), variables: huertos().variables.slice(0, 1), secciones: [], indicadores: [], fuentes: [] }, r = traerPreguntas(vacio, l, l.preguntas.map((p) => p.variable.id)).estudio;
  const v = variableDe(enIdioma(r, "qu"), "riego"); assert.deepEqual([r.idiomas, variableDe(r, "parcelas").pregunta, variableDe(enIdioma(r, "qu"), "parcelas").pregunta, v.opciones[0].rotulo, enIdioma(r, "qu").secciones[0].nombre], [[QU], "¿Cuántas parcelas?", "QU parcelas", "QU goteo", "QU riego"]);
});
test("idiomas: la hoja de traducción va y vuelve", () => {
  const e = { ...huertos(), idiomas: [QU] }, filas = hojaDeTextos(e).filas; assert.deepEqual(filas[0], ["Elemento", "Lugar", "Español (es)", "Quechua (qu)"]);
  const llenas = filas.map((f) => [...f]); llenas[2][3] = "QU parcelas"; llenas.push(["retirada/pregunta", "", "¿Algo?", "QU algo"]);
  const r = traerTextos(e, llenas); assert.deepEqual([r.puestos, r.sinLugar, avance(r.estudio, "qu").faltan], [1, 1, 11]);
  // El español de la hoja ya no es el del estudio: entra y queda por revisar
  llenas[2][2] = "¿Cuántas parcelas tiene?"; assert.deepEqual(avance(traerTextos(e, llenas).estudio, "qu"), { total: 12, faltan: 11, revisar: 1 });
  assert.throws(() => traerTextos(e, [["Elemento", "Español (es)"]]), /una por idioma/);
  const b = bilingue(), f = fichaDesdeHojas(hojasDeFicha(b)); assert.deepEqual([f.idiomas, avance(f, "qu")], [[QU], avance(b, "qu")]);
});
test("idiomas: traducir no cambia la definición y una respuesta en otro idioma se reconoce", () => {
  const e = bilingue(), v = variableDe(e, "riego"); assert.deepEqual([leer(v, "QU zanja"), leer(v, "qu goteo; Zanja")], [{ valor: "zanja" }, { valor: "goteo zanja" }]);
  const antes = fijar({ ...huertos(), idiomas: [QU] }, "Ana", "2026-12-31"), t = textosDe(antes).find((x) => x.id === "riego/goteo"); assert.deepEqual(cambiosDesdeFijada(t.poner(antes, "qu", "QU goteo")), []);
  const sin = retirarIdioma(e, "qu"); assert.deepEqual([sin.idiomas, JSON.stringify(sin.variables)], [[], JSON.stringify(huertos().variables)]);
  assert.doesNotThrow(() => revisarEstudio(e)); assert.throws(() => revisarEstudio({ ...e, idiomas: [{}] }), /idioma incompleto/);
});
test("idiomas: los avisos de límites se traducen una vez y conservan sus partes", () => {
  let e = bilingue(); const poner = (id, t) => { e = textosDe(e).find((x) => x.id === id).poner(e, "qu", t); };
  poner("avisos/entero", "QU de [mínimo] hasta [máximo]"); poner("codigo/formato", "QU formato");
  const aviso = () => { const [s] = xlsform(e, "1"), j = s.filas[0].indexOf("constraint_message::Quechua (qu)"); return ["parcelas", "codigo"].map((n) => s.filas.find((f) => f[1] === n)[j]); }, v = variableDe(e, "parcelas");
  assert.deepEqual(aviso(), [`QU de ${v.minimo} hasta ${v.maximo}`, "QU formato"]); assert.equal(avance(e, "qu").faltan, 6);
  // Sin una de sus partes la persona no sabría el límite: sale en español
  poner("avisos/entero", "QU hasta [máximo]"); assert.match(aviso()[0], /^Escribe un número entero de/); assert.equal(traduccion(textosDe(e).find((x) => x.id === "avisos/entero"), "qu").estado, "incompleta");
  assert.deepEqual(avance(fichaDesdeHojas(hojasDeFicha(e)), "qu"), avance(e, "qu")); assert.doesNotThrow(() => revisarEstudio(e)); assert.ok(!JSON.stringify(retirarIdioma(e, "qu")).includes("QU"));
});
