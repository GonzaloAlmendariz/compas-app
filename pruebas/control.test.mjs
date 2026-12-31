// Datos de control: consentimiento, fecha, ubicación y notas. Van al formulario y no a la base.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { armarFuente, emparejar } from "../src/datos/fuentes.js";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { controlNuevo, controlesDe, enSuLugar, moverControl, sinConsentimiento } from "../src/dominio/medicion/control.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { leerCuestionario, lineasDeTexto } from "../src/datos/leer-cuestionario.js";
import { renombrar, retirarVariable } from "../src/dominio/medicion/editar.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { validarEstandar } from "../src/dominio/medicion/estandar.js";
import { enIdioma, textosDe } from "../src/dominio/medicion/idiomas.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { huertos } from "./huertos.mjs";

const con = (...clases) => clases.reduce((e, c) => ({ ...e, control: [...controlesDe(e), controlNuevo(e, c)] }), huertos());
test("control: con consentimiento, el resto del formulario va en un grupo que se abre con Sí", () => {
  const e = con("consentimiento", "fecha", "ubicacion"), [s, c] = xlsform(e, "1");
  assert.deepEqual(s.filas.slice(3).map((f) => `${f[0]} ${f[1]}`.trim()), ["select_one consentimiento_op consentimiento", "begin_group con_consentimiento", "date fecha", "text codigo", "integer parcelas", "begin_group s_riego", "select_multiple riego_op riego", "end_group", "geopoint ubicacion", "calculate i_1", "end_group"]);
  assert.equal(s.filas[4][5], "${consentimiento} = 'si'"); assert.deepEqual(c.filas.slice(1, 3), [["consentimiento_op", "si", "Sí"], ["consentimiento_op", "no", "No"]]);
  assert.deepEqual(validarEstandar({ ...e, control: [controlNuevo(e, "nota")] }).map((x) => x.texto), ['Falta el texto de "Nota", en datos de control']);
});
test("control: quien no acepta no se carga, y sus columnas no se confunden con otras", () => {
  const e = con("consentimiento", "fecha"), hoja = { nombre: "h", filas: [["fecha", "con_consentimiento/consentimiento", "codigo", "parcelas", "riego"], ["2026-12-01", "si", "001", "3", "goteo"], ["2026-12-01", "No", "002", "", ""], ["2026-12-02", "", "003", "2", "zanja"]] };
  assert.deepEqual([...sinConsentimiento(e, hoja.filas)], [1]); const p = emparejar(e, hoja); assert.deepEqual([p.codigo.columna, p.parcelas.columna, p.riego.columna], [2, 3, 4]);
  const f = armarFuente(e, { hoja, columnas: Object.fromEntries(Object.entries(p).map(([k, x]) => [k, x.columna])), nombre: "Campo", archivo: "c.xlsx", medicion: "base", pregunta: "igual", cargada: "2026-12-31" });
  assert.deepEqual([f.filas.map((x) => x.codigo), f.sinConsentimiento, Object.keys(f.columnas).sort()], [["001", "003"], 1, ["codigo", "parcelas", "riego"]]);
  assert.equal(armarFuente(huertos(), { hoja, columnas: { codigo: 2 }, nombre: "x", archivo: "", medicion: "base", pregunta: "igual", cargada: "" }).filas.length, 3);
});
test("control: orden, idiomas, ficha y cuestionario", () => {
  const e = { ...con("consentimiento", "fecha", "foto", "texto"), idiomas: [{ codigo: "qu", nombre: "Quechua" }] }, ids = (l) => l.map((c) => `${c.id}:${c.al}`).join(" ");
  assert.equal(ids(moverControl(e, "texto", 1)), "texto:tras consentimiento:inicio fecha:inicio foto:final"); assert.equal(moverControl(con("consentimiento"), "consentimiento", 1), null);
  const t = textosDe(e).find((x) => x.id === "fecha/pregunta"), qu = enIdioma(t.poner(e, "qu", "QU fecha"), "qu"); assert.equal(qu.control[1].pregunta, "QU fecha");
  const f = fichaDesdeHojas(hojasDeFicha(con("consentimiento", "fecha"))); assert.deepEqual(f.control, con("consentimiento", "fecha").control);
  const c = cuestionario(con("consentimiento", "foto", "ubicacion")); assert.deepEqual([c.inicio.map((x) => x.clase), c.final.map((x) => x.clase)], [["consentimiento"], ["ubicacion"]]);
});
test("control: un XLSForm existente conserva sus preguntas de texto, fecha y ubicación", () => {
  const hojas = [{ nombre: "survey", filas: [["type", "name", "label", "required", "relevant"], ["date", "visita", "Fecha de visita", "yes", ""], ["integer", "personas", "¿Cuántas personas?", "", ""], ["text", "obs", "Observaciones", "", "${personas} > 5"], ["audio", "voz", "Grabación", "", ""]] }, { nombre: "choices", filas: [["list_name", "name", "label"]] }];
  const l = leerXlsform(hojas); assert.deepEqual([l.control.map((c) => [c.id, c.clase, c.al, c.obligatorio, c.avisos.length]), l.omitidas.map((o) => o.nombre)], [[["visita", "fecha", "inicio", true, 0], ["obs", "texto", "final", false, 0], ["voz", "audio", "final", false, 0]], []]);
  const r = traerPreguntas(huertos(), l, ["personas"], false, true).estudio; assert.deepEqual(r.control[0], { id: "visita", pregunta: "Fecha de visita", ayuda: "", clase: "fecha", al: "inicio", obligatorio: true }); assert.equal(traerPreguntas(huertos(), l, ["personas"]).estudio.control, undefined);
});

const una = (id, pregunta, ...rotulos) => ({ id, clase: "opciones", nombre: pregunta, pregunta, ayuda: "", opciones: rotulos.map((rotulo) => ({ valor: rotulo.toLowerCase(), rotulo })) });
const agua = () => { const v0 = estudioVacio("agua"); return { ...v0, nombre: "Agua", variables: [{ ...v0.variables[0], id: "codigo", pregunta: "Código" }, { ...una("trata", "¿Trata el agua?", "Si", "No"), seccion: "s_agua" }, { ...una("origen", "¿De dónde la toma?", "Red", "Pozo"), seccion: "s_agua" }, una("zona", "Zona", "Norte", "Sur")], secciones: [{ id: "s_agua", nombre: "Agua" }],
  indicadores: [{ id: "i_1", nombre: "Trata", tipo: "porcentaje", une: "todas", cond: [{ id: "a", v: "origen", vals: ["red"] }, { id: "b", v: "zona", vals: ["sur"] }], base: [], num: null, den: null, origen: "", meta: null }],
  control: [{ id: "por_que", clase: "texto", pregunta: "¿Por qué no la trata?", ayuda: "", al: "tras", de: "trata", obligatorio: false, si: { v: "trata", vals: ["no"] } }, { id: "hora_visita", clase: "hora", pregunta: "Hora", ayuda: "", al: "antes", de: "zona", obligatorio: true }, { id: "pozo", clase: "area", pregunta: "Contorno del pozo", ayuda: "", al: "final", obligatorio: false, si: { v: "origen", vals: ["pozo"] } }] }; };
const filasDe = (e) => xlsform(e, "1")[0].filas.slice(3).filter((f) => f[0] !== "calculate").map((f) => [f[0].split(" ")[0], f[1], f[5]].filter(Boolean).join(" "));
test("control: una pregunta abierta va en su lugar y con su condición, y la que decide entra al formulario", () => {
  const e = agua(); assert.deepEqual(validarEstandar(e), []);
  // "trata" no la usa ningún indicador: entra porque abre "por_que"
  assert.deepEqual(filasDe(e), ["text codigo", "begin_group s_agua", "select_one trata", "text por_que ${trata} = 'no'", "select_one origen", "end_group", "time hora_visita", "select_one zona", "geoshape pozo ${origen} = 'pozo'"]);
  const tabla = { ...e, variables: e.variables.map((v) => (v.seccion ? { ...v, opciones: e.variables[1].opciones } : v)), secciones: [{ id: "s_agua", nombre: "Agua", pantalla: true, tabla: true, si: null }], control: e.control.slice(0, 1), indicadores: [{ ...e.indicadores[0], cond: [{ id: "a", v: "origen", vals: ["si"] }] }] };
  assert.deepEqual(filasDe(tabla).slice(-2), ["end_group", "text por_que ${trata} = 'no'"]); // una tabla no admite un texto dentro
  const c = cuestionario(e), [codigo, seccion, zona] = c.bloques; assert.deepEqual([seccion.preguntas[0].tras, zona.preguntas[0].antes[0].texto, c.final], [[{ clase: "texto", texto: "¿Por qué no la trata?", ayuda: "", cuando: 'Solo si la respuesta 2 es "No"', opciones: undefined }], "Hora", []]); assert.equal(codigo.preguntas.length, 1);
});
test("control: al retirar o renombrar una pregunta, su dato de control queda junto a la más cercana de su sección", () => {
  const e = agua(), de = (x) => x.control.map((c) => `${c.al} ${c.de ?? ""} ${c.si?.v ?? ""}`.trim());
  assert.deepEqual(de(retirarVariable(e, "trata")), ["antes origen", "antes zona", "final  origen"]); assert.deepEqual(de(renombrar(e, "trata", "hierve")), ["tras hierve hierve", "antes zona", "final  origen"]);
  assert.deepEqual(de(retirarVariable(e, "zona")).slice(1, 2), ["tras codigo"]);
  assert.match(validarEstandar({ ...e, control: [{ ...e.control[0], al: "antes" }] }).map((x) => x.texto).join(), /"¿Por qué no la trata\?" depende de una pregunta que va después/);
});
test("control: moverlo pasa de una pregunta a otra y respeta su condición", () => {
  const e = agua(), va = (id, paso) => { const c = moverControl(e, id, paso)?.find((x) => x.id === id); return c ? `${c.al} ${c.de ?? ""}`.trim() : null; };
  assert.deepEqual([va("por_que", -1), va("por_que", 1), va("hora_visita", -1), va("hora_visita", 1), va("pozo", -1), va("pozo", 1)], [null, "tras origen", "antes origen", "tras zona", "antes zona", null]);
});
test("control: el formulario y la ficha se leen de nuevo con cada dato en su lugar", () => {
  const e = agua(), l = leerXlsform(xlsform(e, "1")); assert.deepEqual([l.control.flatMap((c) => c.avisos), l.omitidas], [[], []]);
  const r = traerPreguntas({ ...estudioVacio("x"), nombre: "Agua" }, l, ["trata", "origen", "zona"], true, true).estudio; assert.deepEqual(filasDe({ ...r, indicadores: e.indicadores }), filasDe(e));
  assert.deepEqual(fichaDesdeHojas(hojasDeFicha(e)).control, e.control);
  const p = traerPreguntas(estudioVacio("x"), l, ["zona"], false, true); assert.deepEqual([p.sinControl.map((c) => c.id), p.estudio.control.map((c) => [c.id, c.al, c.de])], [["por_que", "pozo"], [["hora_visita", "antes", "zona"]]]); // sin lo que decide su condición, no entra
});
test("control: un cuestionario escrito deja las preguntas abiertas donde estaban, con sus saltos", () => {
  const x = leerCuestionario(lineasDeTexto(["AGUA", "1. ¿Trata el agua?", "( ) Sí (pase a la 3)", "( ) No", "2. ¿Por qué no la trata? ________", "3. ¿Cuántos litros usa? (de 1 a 90)", "4. ¿Qué mejoraría? ________", "Solo si la respuesta 3 es 50 o más"].join("\n")));
  assert.deepEqual(x.control.map((c) => [c.pregunta, c.al, c.de ?? null, c.si?.vals ?? c.si?.n ?? null]), [["¿Por qué no la trata?", "tras", x.preguntas[0].variable.id, ["no"]], ["¿Qué mejoraría?", "tras", x.preguntas[1].variable.id, 50]]);
});
test("control: puede depender de un cálculo ya conocido, aunque el cálculo esté más abajo en la lista", () => {
  const num = (id) => ({ id, clase: "entero", nombre: id, pregunta: id, ayuda: "", minimo: 0, maximo: 9, unidad: "", tramos: [0] }), nota = (al, de) => ({ id: "nota", clase: "nota", pregunta: "Gasta mucho", ayuda: "", al, de, obligatorio: false, si: { v: "suma", op: ">", n: 9 } });
  const e = { ...agua(), variables: [agua().variables[0], num("a"), num("b"), num("c"), { id: "suma", clase: "calculada", nombre: "Suma", pregunta: "", op: "mas", a: "a", b: "b", unidad: "" }], secciones: [], indicadores: [{ ...agua().indicadores[0], tipo: "promedio", cond: [], num: "suma" }, { ...agua().indicadores[0], id: "i_2", nombre: "C", tipo: "promedio", cond: [], num: "c" }] }, mal = (al, de) => validarEstandar({ ...e, control: [nota(al, de)] }).length;
  assert.deepEqual([mal("tras", "b"), mal("antes", "c"), mal("tras", "a"), mal("antes", "b"), mal("final")], [0, 0, 1, 1, 0]);
});
test("control: un saludo escrito antes del consentimiento sigue antes", () => {
  const l = leerXlsform([{ nombre: "survey", filas: [["type", "name", "label", "relevant"], ["note", "saludo", "Buenos días", ""], ["select_one sn", "acepta", "¿Acepta participar en la encuesta?", ""], ["begin_group", "todo", "", "${acepta} = 'si'"], ["select_one sn", "agua", "¿Tiene agua?", ""], ["end_group", "", "", ""]] }, { nombre: "choices", filas: [["list_name", "name", "label"], ["sn", "si", "Sí"], ["sn", "no", "No"]] }]);
  assert.deepEqual(l.control.map((c) => [c.id, c.al]), [["saludo", "inicio"], ["acepta", "inicio"]]);
});
test("control: si su sección no entra al formulario, va al inicio o al final según lo que se pregunta antes", () => {
  const e = agua(), [codigo, trata, origen, zona] = e.variables;
  // Sin "trata" ni "origen" en uso, en su sección no queda ninguna
  const usa = (id) => ({ ...e, indicadores: [{ ...e.indicadores[0], cond: [{ id: "a", v: id, vals: ["sur"] }] }] }), en = (...orden) => { const x = { ...usa("zona"), variables: orden, control: [{ ...e.control[0], si: undefined, de: "trata" }] }; return ["inicio", "final"].filter((d) => enSuLugar(x)(d).length); };
  assert.deepEqual([en(codigo, trata, origen, zona), en(codigo, zona, trata, origen)], [["inicio"], ["final"]]);
});
