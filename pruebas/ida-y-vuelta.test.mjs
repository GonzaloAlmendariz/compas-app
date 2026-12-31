// Del formulario a la base: estudios al azar, llenados como en el campo y exportados con las formas que ofrece Kobo. Cada respuesta debe volver igual, sin elegir columnas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { juntarSeparadas, juntarSinEstandar } from "../src/datos/separadas.js";
import { conMarcas } from "../src/datos/marcas.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { campoDe, laQuePide } from "../src/dominio/medicion/especificar.js";
import { textosDe } from "../src/dominio/medicion/idiomas.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { alCargar, leerPrevia } from "../src/modulos/medicion/previa.js";
import { evaluar } from "./xpath.mjs";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;

const azar = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
// Listas con las trampas de una encuesta de verdad: una opción contiene a otra, llevan comas, barras, "y" o números, o dicen "No sabe"
const LISTAS = [["Sí", "No"], ["Sí", "No", "No sabe"], ["Río", "Río Seco", "Valle"], ["Red pública", "Pozo", "Pozo, río o acequia"], ["De 1 a 3", "De 4 a 6", "7 o más"], ["Bueno", "Regular", "Muy bueno"], ["Hierve", "Hierve y cloro", "Cloro"], ["1", "2", "3"], ["Maíz/papa", "Papa", "Maíz"], ["Ninguno", "Uno", "Más de uno"], ["Nunca", "A veces", "Siempre"], ["Techo: calamina", "Techo: teja"]];
const TEMAS = ["Agua", "Agua en casa", "Tiempo al agua", "Región", "Región de origen", "Personas", "Personas mayores", "Techo", "Techo del baño", "Cultivo", "Cultivos vendidos", "Visitas", "Riego", "Riego por goteo", "Edad", "Edad del jefe", "Casa/lote", "Lote"];
function estudio(r) {
  const n = (a, b) => a + Math.floor(r() * (b - a + 1)), de = (l) => l[n(0, l.length - 1)], temas = [...TEMAS].sort(() => r() - 0.5), secciones = r() < 0.6 ? [{ id: "s1", nombre: "Datos del hogar" }] : [];
  const variables = [{ id: "codigo", clase: "codigo", uso: "identificacion", nombre: "Código", pregunta: "Código del hogar", ayuda: "", prefijo: r() < 0.5 ? "H" : "", cifras: 0 }];
  for (let k = 0; k < 7; k++) {
    const clase = de(["opciones", "opciones", "multiple", "entero"]), nombre = temas[k], lista = de(LISTAS), v = { id: `p_${k}`, clase, nombre, pregunta: r() < 0.5 ? `¿${nombre}?` : `${k + 1}. ${nombre}: marque lo que corresponda`, ayuda: "", ...(clase === "entero" ? { minimo: 0, maximo: 99, unidad: "", tramos: [0], ...(r() < 0.4 && { decimales: true }) } : { cruce: clase === "opciones", opciones: lista.map((rotulo, i) => ({ valor: r() < 0.5 ? `op${i}` : String(i + 1), rotulo })) }), ...(k > 2 && secciones.length && { seccion: "s1" }) };
    if (v.opciones && new Set(v.opciones.map((o) => o.valor)).size < v.opciones.length) v.opciones.forEach((o, i) => { o.valor = `op${i}`; });
    if (v.opciones && r() < 0.3) v.opciones.push({ valor: "otro", rotulo: "Otro", especifica: true });
    if (r() < 0.25) { if (v.opciones) v.opciones.push({ valor: "88", rotulo: "No responde", sinDato: true, ...(clase === "multiple" && { sola: true }) }); else v.noSabe = 999; }
    const antes = variables.filter((x) => x.clase === "opciones"); if (antes.length && r() < 0.3) { const p = de(antes); v.si = { v: p.id, vals: [p.opciones[0].valor] }; }
    if (v.clase === "opciones" && antes.length && r() < 0.3) { const p = de(antes); v.segun = p.id; v.opciones = v.opciones.map((o) => (o.especifica ? o : { ...o, de: de(p.opciones).valor })); }
    variables.push(v);
  }
  variables.push({ id: "p_f", clase: "entero", fecha: true, nombre: "Fecha de la visita", pregunta: "¿Qué día fue la visita?", ayuda: "", minimo: "2025-01-01", maximo: "2026-12-31", unidad: "", tramos: [], ...(variables[1].clase === "opciones" && r() < 0.5 && { si: { v: variables[1].id, vals: [variables[1].opciones[0].valor] } }) });
  const cond = (v) => (v.fecha ? { id: `c_${v.id}`, v: v.id, op: ">=", n: "2026-01-01" } : v.opciones ? { id: `c_${v.id}`, v: v.id, vals: [v.opciones[0].valor] } : { id: `c_${v.id}`, v: v.id, op: ">=", n: 3 }), i = { origen: "", meta: null, tipo: "porcentaje", une: "todas", base: [], num: null, den: null };
  const e = { ...estudioVacio("azar"), nombre: "Azar", uno: "hogar", varios: "hogares", variables, secciones, indicadores: variables.slice(1).map((v, k) => ({ ...i, id: `i_${k + 1}`, nombre: `Indicador ${k + 1}`, cond: [cond(v)] })) };
  // Preguntas abiertas entre las demás, con textos que se parecen a los de una pregunta que sí se carga
  const abierta = (k, al, v) => ({ id: `abierta_${k}`, clase: "texto", pregunta: de([v.nombre, `${v.nombre}, observaciones`, `¿Por qué ${v.nombre.toLowerCase()}?`, "Otro"]), ayuda: "", al, ...(al !== "final" && { de: v.id }), obligatorio: false, ...(v.clase === "opciones" && al !== "antes" && r() < 0.5 && { si: { v: v.id, vals: [v.opciones[0].valor] } }) });
  if (r() < 0.5) e.control = [0, 1, 2].map((k) => abierta(k, de(["antes", "tras", "final"]), de(variables.slice(1))));
  if (r() < 0.7) return e;
  // Traducido por completo a un idioma inventado, donde ninguna palabra coincide con el español
  const x = { ...e, idiomas: [{ codigo: "qu", nombre: "Quechua" }] }; return textosDe(x).reduce((y, t) => textosDe(y).find((z) => z.id === t.id).poner(y, "qu", alOtro(t.texto)), x);
}
const alOtro = (t) => t.replace(/\[[^\]]+\]|\p{L}+/gu, (w) => (w[0] === "[" ? w : `${[...w].reverse().join("")}q`));
/** Filas del formulario con sus columnas en un mismo lugar: tipo, nombre, texto, -, -, condición y texto en el otro idioma. */
const preguntas = (e) => { const [cab, ...filas] = xlsform(e, "1")[0].filas, c = (n) => cab.findIndex((t) => t.startsWith(n)); return filas.map((f) => [f[0], f[1], f[2], "", "", f[c("relevant")], f[c("label::Quechua")] ?? ""]); };
/** Una persona llena el formulario. Devuelve lo que guarda Kobo, por nombre. */
function llenar(e, survey, r, k) {
  const x = {}, leer = (n) => x[n] ?? "", abre = [true];
  for (const f of survey) {
    const ve = abre.at(-1) && (!f[5] || evaluar(f[5], leer)); if (f[0] === "begin_group") { abre.push(Boolean(ve)); continue; } if (f[0] === "end_group") { abre.pop(); continue; }
    const v = e.variables.find((y) => y.id === f[1]); if (!ve) continue; if (f[0] === "text" && !v) { x[f[1]] = ["cisterna", "Del vecino"][Math.floor(r() * 2)]; continue; } if (!v) continue;
    if (v.clase === "codigo") { x[v.id] = `${v.prefijo ? `${v.prefijo}-` : ""}${100 + k}`; continue; }
    const ops = v.opciones?.filter((o) => !v.segun || !o.de || o.de === x[v.segun]); if (ops && !ops.length) continue;
    if (v.fecha) { x[v.id] = new Date(Date.UTC(2025, 0, 1 + Math.floor(r() * 730))).toISOString().slice(0, 10); continue; }
    if (v.clase === "entero") x[v.id] = v.noSabe && r() < 0.2 ? "999" : v.decimales ? String(Math.floor(r() * 990) / 10) : String(Math.floor(r() * 99)); else if (v.clase === "opciones") x[v.id] = ops[Math.floor(r() * ops.length)].valor;
    else { const l = ops.filter(() => r() < 0.5); x[v.id] = (l.some((o) => o.sola) ? l.filter((o) => o.sola) : l.length ? l : [ops[0]]).map((o) => o.valor).join(" "); }
  }
  return x;
}
/** Las formas de exportar de Kobo: con nombres o con textos, con grupos en el encabezado o sin ellos, y las respuestas de varias opciones juntas, en columnas aparte o de las dos formas. */
function exportar(e, survey, llenos, { textos, grupos, varias }) {
  const L = e.idiomas?.length ? 6 : 2, dice = (o) => (L > 2 ? o.idiomas.qu.rotulo.texto : o.rotulo);
  const col = [], grupo = []; let j = 0;
  for (const f of survey) {
    if (f[0] === "begin_group") { grupo.push(textos ? f[L] : f[1]); continue; } if (f[0] === "end_group") { grupo.pop(); continue; } if (/^(note|start|end)$/.test(f[0]) && f[0] === "note") continue;
    const v = e.variables.find((y) => y.id === f[1]), t = [...(grupos ? grupo : []), textos ? f[L] || f[1] : f[1]].join("/"), rot = (y) => (textos && v?.opciones ? v.opciones.filter((o) => o.valor === y).map(dice)[0] ?? y : y), num = (y) => (v?.fecha && y ? (textos ? y : grupos ? y.split("-").reverse().join("/") : `${y}T00:00:00`) : v?.clase === "entero" && y ? Number(y) : y ?? "");
    if (v?.clase !== "multiple" || varias !== "aparte") col.push([t, (x) => (v?.clase === "multiple" ? (x[f[1]] ?? "").split(" ").filter(Boolean).map(rot).join(" ") : num(rot(x[f[1]])))]);
    if (v?.clase === "multiple" && varias !== "juntas") for (const o of v.opciones) col.push([`${t}/${textos ? dice(o) : o.valor}`, (x) => (x[f[1]] === undefined ? "" : x[f[1]].split(" ").includes(o.valor) ? 1 : 0)]);
  }
  return [["start", "end", ...col.map((c) => c[0]), "__version__", "meta/instanceName", "_id", "_uuid", "_submission_time", "_index"], ...llenos.map((x) => ["2026-05-01T10:00:00", "2026-05-01T10:20:00", ...col.map((c) => c[1](x)), "v7", x.codigo, 5000 + ++j, `u${j}-${j * 7}`, "2026-05-01T10:30:00", j])];
}
const FORMAS = [false, true].flatMap((textos) => [false, true].flatMap((grupos) => ["juntas", "aparte", "ambas"].map((varias) => ({ textos, grupos, varias }))));
test("ida y vuelta: lo respondido vuelve igual desde cada forma de exportar de Kobo, en 60 estudios al azar", async () => {
  const fallas = [];
  for (let s = Number(process.env.DESDE ?? 1); s <= Number(process.env.CASOS ?? 60); s++) {
    const r = azar(s * 104729), e = estudio(r), survey = preguntas(e), forma = FORMAS[s % FORMAS.length], llenos = Array.from({ length: s % 5 ? 14 : 1 + s % 4 }, (_, k) => llenar(e, survey, r, k));
    const bytes = escribirXlsx([{ nombre: "Azar", filas: exportar(e, survey, llenos, forma) }]), previa = await leerPrevia(e, { name: "Azar.xlsx", arrayBuffer: async () => Uint8Array.from(bytes).buffer }), con = { ...e, ...alCargar(e, { ...previa, medicion: "base" }, "2026-05-02").cambio }, o = ordenar(con);
    if (s % 200 === 0) await new Promise((q) => setTimeout(q)); // deja liberar la memoria
    for (const x of llenos) {
      const y = o.registros.find((z) => z.codigo === x.codigo); if (!y) { fallas.push([s, forma, "sin registro", x.codigo]); continue; }
      for (const v of e.variables.slice(1)) {
        const espera = x[v.id] === undefined || x[v.id] === (v.opciones ? "88" : "999") ? null : v.fecha ? Date.parse(x[v.id]) / 864e5 + 25569 : v.clase === "entero" ? Number(x[v.id]) : x[v.id], pide = laQuePide(v) && x[campoDe(e, v)] && espera?.split?.(" ").includes("otro"); if (pide) { const t = x[campoDe(e, v)], l = [...o.lecturas.values()].find((z) => z.variable.id === v.id && z.registros.some((q) => q.codigo === x.codigo)); if (!l?.crudo.endsWith(`: ${t}`)) fallas.push([s, forma, "otro", v.pregunta, t, l?.crudo]); continue; }
        if (espera === null && x[v.id] !== undefined && y.claves[v.id] !== undefined) fallas.push([s, forma, "quedó por revisar", v.pregunta, x[v.id]]);
        const hay = y.valores[v.id] ?? null; if (hay !== espera) fallas.push([s, forma, v.clase, v.pregunta, v.opciones?.map((z) => `${z.valor}=${z.rotulo}`).join("|"), espera, hay, previa.columnas[v.id]]);
      }
    }
  }
  if (process.env.VER) for (const f of fallas.filter((x, i) => fallas.findIndex((y) => y[0] === x[0] && y[3] === x[3]) === i).slice(0, 25)) console.log(JSON.stringify(f));
  assert.equal(fallas.length, 0, JSON.stringify(fallas[0]));
});

test("columnas por opción: se juntan antes de la primera, y no si una celda no dice si se marcó", () => {
  const v = { id: "techo", clase: "multiple", nombre: "Techo", pregunta: "¿De qué es el techo?", opciones: [{ valor: "a", rotulo: "Teja" }, { valor: "b", rotulo: "Paja" }, { valor: "c", rotulo: "Calamina" }] }, e = { variables: [v] };
  const f = (...filas) => juntarSeparadas(e, { nombre: "h", filas: [["Código", "Techo.Teja", "Techo.Paja", "Edad"], ...filas] }).filas;
  assert.deepEqual(f(["1", "Sí", "x", 4], ["2", "No", "Paja", 5], ["3", "", "", 6]), [["Código", "¿De qué es el techo?", "Techo.Teja", "Techo.Paja", "Edad"], ["1", "a b", "Sí", "x", 4], ["2", "b", "No", "Paja", 5], ["3", "", "", "", 6]]);
  assert.equal(f(["1", "Sí", "tal vez", 4])[0].length, 4);
});
test("columnas por opción sin estándar: una pregunta con sus textos, también dentro de un grupo y con barras en la opción", () => {
  const f = (cab, ...filas) => juntarSinEstandar({ filas: [cab, ...filas] }).filas;
  assert.deepEqual(f(["Código", "datos/Techo/Teja", "datos/Techo/Paja o ichu", "datos/Riego"], ["1", 1, 1, 1], ["2", 0, 1, 0]), [["Código", "datos/Techo", "datos/Riego"], ["1", "Teja; Paja o ichu", 1], ["2", "Paja o ichu", 0]]);
  assert.deepEqual(f(["Cultivo", "Cultivo/Maíz/papa", "Cultivo/Papa"], ["Papa", 0, 1], ["Maíz/papa", 1, 0]), [["Cultivo"], ["Papa"], ["Maíz/papa"]]);
  assert.deepEqual(f(["datos/personas", "datos/visitas"], [3, 1], [1, 0])[0], ["datos/personas", "datos/visitas"]);
});
test("columnas por opción: al juntar una pregunta, los títulos de arriba siguen con sus columnas", () => {
  const op = (...l) => l.map((r) => ({ valor: r.toLowerCase(), rotulo: r })), p = (id, clase, opciones) => ({ id, clase, nombre: id, pregunta: id, ayuda: "", opciones }), v = estudioVacio("x"), e = { ...v, variables: [v.variables[0], p("Agua", "multiple", op("Red", "Pozo")), p("Limpia", "opciones", op("Hierve", "Clora")), p("Cocina", "opciones", op("Hierve", "Clora"))] };
  const j = juntarSeparadas(e, { arriba: ["", "", "", "Limpia", "", "Cocina", ""], filas: [["codigo", "Agua/Red", "Agua/Pozo", "Hierve", "Clora", "Hierve", "Clora"], ["001", "1", "0", "x", "", "", "x"], ["002", "0", "1", "", "x", "x", ""]] });
  assert.deepEqual(j.arriba, ["", "", "", "", "Limpia", "", "Cocina", ""]); const [cab, ...filas] = conMarcas(e, j, j.arriba).filas, k = ["Limpia", "Cocina"].map((t) => cab.indexOf(t)); assert.deepEqual(filas.map((f) => k.map((c) => f[c])), [["Hierve", "Clora"], ["Clora", "Hierve"]]);
});
