// Un XLSForm con filas borradas, movidas, repetidas o cortadas: se lee lo que se puede, y lo que Compás descarga después es un formulario que Kobo acepta.
import assert from "node:assert/strict";
import { test } from "node:test";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { validarEstandar } from "../src/dominio/medicion/estandar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";

const SURVEY = [["type", "name", "label", "hint", "relevant", "constraint", "calculation", "repeat_count", "appearance", "kobo--matrix_list"],
  ["select_one sn", "acepta", "¿Acepta participar?"], ["begin_group", "todo", "", "", "${acepta} = 'si'"], ["text", "codigo", "Código del hogar"], ["select_one zona or_other", "zona", "¿Dónde vive?"], ["date", "visita", "Fecha de la visita"],
  ["begin_group", "agua", "Agua", "", "", "", "", "", "field-list"], ["select_multiple trata", "trata", "¿Qué hace con el agua?", "En ${zona}"], ["integer", "minutos", "¿Cuántos minutos hierve?", "", "selected(${trata}, 'hierve') and not(selected(${trata}, 'clora'))", ". > 0 and . <= 60 or . = 99"], ["end_group"],
  ["begin_kobomatrix", "uso", "Uso", "", "", "", "", "", "", "zona"], ["select_one sn", "bebe", "¿La bebe?"], ["end_kobomatrix"], ["integer", "personas", "¿Cuántos son?", "", "", ". >= 1 and . <= 20"],
  ["begin_repeat", "gente", "Persona", "", "", "", "", "${personas}"], ["integer", "edad", "Edad", "", "", ". >= 0 and . <= 110"], ["select_one sn", "estudia", "¿Estudia?", "", "${edad} >= 6"], ["end_repeat"],
  ["calculate", "chicos", "Menores de 5", "", "", "", "count(${gente}[${edad} < 5])"], ["calculate", "parte", "Parte", "", "", "", "${gasto} * 100 div ${ingreso}"], ["decimal", "gasto", "Gasto"], ["integer", "ingreso", "Ingreso", "", "(${zona} = 'z1' or ${personas} > 3) and ${gasto} > 0", ". >= ${gasto}"],
  ["calculate", "bien", "Trata bien", "", "", "", "if(selected(${trata}, 'hierve') or selected(${trata}, 'clora'), 1, 0)"], ["note", "gracias", "Gracias, ${zona}"], ["end_group"]].map((f) => Array.from({ length: 10 }, (_, k) => f[k] ?? ""));
const CHOICES = [["list_name", "name", "label"], ["sn", "si", "Sí"], ["sn", "no", "No"], ["zona", "z1", "Ribera"], ["zona", "z2", "Ladera"], ["trata", "hierve", "Hierve"], ["trata", "clora", "Clora"], ["trata", "nada", "Nada"]];

test("un formulario dañado se lee sin caerse, y el que sale no cita ni abre con algo que falta", () => {
  let s = 21; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, n = (k) => Math.floor(r() * k); let leidos = 0;
  for (let k = 0; k < 400; k++) {
    const f = SURVEY.map((x) => [...x]), c = CHOICES.map((x) => [...x]), fila = () => 1 + n(f.length - 1), dice = () => `semilla 21, vuelta ${k}`;
    for (let j = k ? 1 + n(5) : 0; j > 0; j--) { const i = fila(), a = fila(), q = n(10); [() => f.splice(i, 1), () => { [f[i], f[a]] = [f[a], f[i]]; }, () => { f[i][q] = ""; }, () => { f[i][q] = f[a][q]; }, () => { f[i][q] = f[i][q].slice(0, n(f[i][q].length + 1)); }, () => c.splice(1 + n(c.length - 1), 1), () => f.splice(i, 0, [...f[a]])][n(7)](); }
    let x; try { x = leerXlsform([{ nombre: "survey", filas: f }, { nombre: "choices", filas: c }]); } catch (y) { assert.match(y.message, /no tiene preguntas/, dice()); continue; }
    const e = traerPreguntas({ ...estudioVacio(), indicadores: [] }, x, x.preguntas.map((p) => p.variable.id), true, true, x.indicadores.map((i) => i.indicador.id)).estudio, u = { ...e, variables: e.variables.map((v) => (["opciones", "entero"].includes(v.clase) && !v.fecha && !v.resume ? { ...v, cruce: true } : v)) };
    const hojas = xlsform(u, "1"), filas = hojas[0].filas.slice(1), nombres = filas.map((y) => y[1]).filter(Boolean), hay = new Set(nombres), vistos = new Set(); assert.equal(hay.size, nombres.length, dice()); cuestionario(u); leidos++;
    for (const y of filas) { for (const m of y.join(" ").matchAll(/\$\{([^}]+)\}/g)) assert.ok(hay.has(m[1]), `${dice()}: ${y[1]} cita ${m[1]}`); for (const m of String(y[5] ?? "").matchAll(/\$\{([^}]+)\}/g)) assert.ok(vistos.has(m[1]), `${dice()}: ${y[1]} se abre con ${m[1]}, que va después`); vistos.add(y[1]); }
    if (!validarEstandar(u).some((y) => y.texto !== "Falta un indicador")) assert.deepEqual(leerXlsform(hojas).omitidas, [], dice());
  }
  assert.ok(leidos > 380, `${leidos} de 400`);
});
