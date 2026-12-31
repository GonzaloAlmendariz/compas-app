// Genera los productores inventados, el XLSForm y las exportaciones simuladas. Siempre produce los mismos datos.
import { mkdirSync, writeFileSync } from "node:fs";
import { criteriosDe } from "../src/dominio/ficha.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { FICHA_EJEMPLO as F } from "../src/ejemplo/ficha.js";

let semilla = 20261230;
const azar = () => { semilla |= 0; semilla = (semilla + 0x6d2b79f5) | 0; let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const elige = (xs) => xs[Math.floor(azar() * xs.length)];
const uuid = () => "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(azar() * 16).toString(16));

// Apellidos tomados de plantas, para que se note que nadie es real
const NOMBRES = ["Marta", "Julio", "Nélida", "Óscar", "Teresa", "Fermín", "Lidia", "Hugo", "Elvira", "Rufino", "Celia", "Aurelio", "Norma", "Efraín", "Irma", "Saúl", "Delia", "Tomás", "Gladys", "Isidro", "Mirtha", "Abel", "Yolanda", "Percy"];
const PLANTAS = ["Quinual", "Retama", "Molle", "Arrayán", "Totora", "Cantuta", "Aliso", "Tara", "Capulí", "Muña", "Queñua", "Huarango", "Chachacoma", "Colle", "Lúcumo", "Sauco"];
const EVALUADORES = ["Equipo 1", "Equipo 2", "Equipo 3", "Equipo 4"];
const TIPOS = ["agricola", "agricola", "agricola", "pecuaria", "pecuaria", "transformacion"];
const CALIDAD = { cumbre: 0.6, laguna: 0.5, ladera: 0.42, meseta: 0.66, quebrada: 0.46, ribera: 0.56 };

const criterios = criteriosDe(F);
const paraTipo = (tipo) => criterios.filter((c) => !c.seccion.tipos.length || c.seccion.tipos.includes(tipo));

function responder(c, q) {
  if (c.clase === "numero") return azar() < q ? Math.round(c.tramos.at(-1).desde * (1 + azar() * 0.5)) : Math.round(c.tramos.at(-1).desde * azar());
  if (c.critico) return c.opciones.find((o) => !o.falla).valor; // los incumplimientos se colocan a mano
  if (c.opciones.some((o) => o.noAplica) && azar() < 0.15) return "no_aplica";
  const r = azar(), si = c.opciones.find((o) => o.puntos === 100).valor, no = c.opciones.find((o) => o.puntos === 0).valor;
  return r < q ? si : r < q + (1 - q) * 0.7 && c.opciones.some((o) => o.valor === "parcial") ? "parcial" : no;
}

const usados = new Set();
const nombre = () => { for (;;) { const n = `${elige(NOMBRES)} ${elige(PLANTAS)} ${elige(PLANTAS)}`; const [, a, b] = n.split(" "); if (a !== b && !usados.has(n)) { usados.add(n); return n; } } };
let id = 41200;
function registro(n, extra = {}) {
  const region = extra.region ?? F.catalogos.region[n % 6].valor, tipo = extra.tipo ?? TIPOS[Math.floor(n / 6) % 6];
  const q = Math.min(0.97, Math.max(0.15, CALIDAD[region] + (azar() - 0.5) * 0.45));
  const dia = new Date(Date.UTC(2026, 9, 5 + Math.floor(azar() * 54))).toISOString().slice(0, 10);
  return {
    codigo_productor: `PR-${String(n + 1).padStart(3, "0")}`, nombre_productor: nombre(), region, tipo_produccion: tipo, fecha_evaluacion: dia, evaluador: elige(EVALUADORES),
    ...Object.fromEntries(paraTipo(tipo).map((c) => [c.columna, responder(c, q)])),
    _id: ++id, _uuid: uuid(), ...extra,
  };
}

const filas = Array.from({ length: 46 }, (_, i) => registro(i));
const de = (n) => filas[n - 1];
// Criterios críticos incumplidos
const criticos = { 3: "a_plaguicida", 5: "a_plaguicida", 21: "p_hormonas", 33: "t_mezcla", 40: "g_acceso" };
for (const [n, c] of Object.entries(criticos)) {
  if (!(c in de(n))) throw new Error(`PR-${n} no responde ${c}`);
  de(n)[c] = criterios.find((x) => x.columna === c).opciones.find((o) => o.falla).valor;
}
// Respuestas por revisar
de(9).a_franja = "";
de(16).a_abono = "";
de(16).a_envases = "";
de(27).p_registro = "";
de(5).g_croquis = ""; // crítico y además incompleto
de(12).a_franja = 500; // un cero de más
de(23).p_espacio = 350;
de(30).fecha_evaluacion = "2029-10-21";
de(38).codigo_productor = "";
// Repetidos: el mismo código y tipo, con dos envíos
filas.push(registro(6, { nombre_productor: de(7).nombre_productor, fecha_evaluacion: "2026-11-30" }));
filas.push({ ...de(19), _id: ++id, _uuid: uuid(), g_cuaderno: "parcial", fecha_evaluacion: "2026-12-01" });
// Mismo nombre y región con dos códigos
filas.push(registro(46, { nombre_productor: de(14).nombre_productor, region: de(14).region, tipo: de(14).tipo_produccion }));
// Una persona con dos tipos de producción no es un repetido
filas.push(registro(0, { nombre_productor: de(1).nombre_productor, tipo: "pecuaria", tipo_produccion: "pecuaria" }));
for (const f of filas) { delete f.tipo; f._submission_time = `${f.fecha_evaluacion.replace("2029", "2026")}T${String(14 + (f._id % 8)).padStart(2, "0")}:${String(f._id % 60).padStart(2, "0")}:00`; }

const COLUMNAS = [...Object.values(F.campos), ...criterios.map((c) => c.columna)];
const encabezado = ["start", "end", ...COLUMNAS, "_id", "_uuid", "_submission_time", "_validation_status", "_notes", "_status", "_submitted_by", "__version__", "_tags", "_index"];
const exportar = (fs) => [encabezado, ...fs.map((f, i) => encabezado.map((c) => ({ start: f._submission_time, end: f._submission_time, _status: "submitted_via_web", __version__: "vEjemplo1", _index: i + 1 })[c] ?? f[c] ?? ""))];

// XLSForm
const listas = new Map([["region", F.catalogos.region], ["tipo", F.catalogos.tipo]]);
const listaDe = (c) => {
  const v = c.opciones.map((o) => o.valor).join("_");
  const n = { si_no: "si_no", si_parcial_no: "grado", si_parcial_no_no_aplica: "grado_na" }[v];
  listas.set(n, c.opciones);
  return n;
};
const encuesta = [["type", "name", "label", "hint", "required", "relevant", "constraint", "constraint_message", "appearance"],
  ["start", "start"], ["end", "end"],
  ["begin_group", "identificacion", "Identificación"],
  ["text", F.campos.codigo, "Código del productor", "PR, guion y tres números. Ejemplo: PR-001", "yes", "", "regex(., '^PR-[0-9]{3}$')", "Escribe PR, un guion y tres números"],
  ["text", F.campos.nombre, "Nombre del productor", "", "yes"],
  ["select_one region", F.campos.region, "Región", "", "yes"],
  ["select_one tipo", F.campos.tipo, "Tipo de producción", "", "yes"],
  ["date", F.campos.fecha, "Fecha de la evaluación", "", "yes", "", ". <= today()", "La fecha no puede ser futura"],
  ["text", F.campos.evaluador, "Persona que evaluó", "", "yes"],
  ["end_group"]];
for (const s of F.secciones) {
  encuesta.push(["begin_group", s.id, s.nombre, "", "", s.tipos.length ? `\${${F.campos.tipo}} = '${s.tipos[0]}'` : ""]);
  for (const c of s.criterios) encuesta.push(c.clase === "numero"
    ? ["integer", c.columna, c.texto, "", "yes", "", `. >= ${c.minimo} and . <= ${c.maximo}`, `Debe estar entre ${c.minimo} y ${c.maximo}`]
    : [`select_one ${listaDe(c)}`, c.columna, c.texto, "", "yes"]);
  encuesta.push(["end_group"]);
}
const opciones = [["list_name", "name", "label"], ...[...listas].flatMap(([l, xs]) => xs.map((o) => [l, o.valor, o.rotulo]))];
const ajustes = [["form_title", "form_id", "version"], ["Ficha de ejemplo", "ficha_ejemplo", "2026123001"]];

mkdirSync("ejemplo", { recursive: true });
const anchos = [22, 22, 46];
writeFileSync("ejemplo/formulario-ejemplo.xlsx", escribirXlsx([{ nombre: "survey", filas: encuesta, anchos }, { nombre: "choices", filas: opciones, anchos }, { nombre: "settings", filas: ajustes, anchos }]));
writeFileSync("ejemplo/exportacion-ejemplo.xlsx", escribirXlsx([{ nombre: "Ficha de ejemplo", filas: exportar(filas) }]));
const csv = (fs) => "\ufeff" + fs.map((f) => f.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
writeFileSync("ejemplo/exportacion-ejemplo.csv", csv(exportar(filas)));
// Segunda descarga: tres envíos corregidos en Kobo y cuatro nuevos
const nuevas = filas.map((f) => ({ ...f }));
nuevas[8].a_franja = 6; nuevas[11].a_franja = 5; nuevas[29].fecha_evaluacion = "2026-10-21";
for (let i = 47; i < 51; i++) { const r = registro(i); r._submission_time = `${r.fecha_evaluacion}T15:00:00`; nuevas.push(r); }
writeFileSync("ejemplo/exportacion-ejemplo-actualizada.xlsx", escribirXlsx([{ nombre: "Ficha de ejemplo", filas: exportar(nuevas) }]));

const registros = filas.map((f) => ({ uuid: f._uuid, enviado: f._submission_time, valores: Object.fromEntries(COLUMNAS.map((c) => [c, f[c] ?? ""])) }));
writeFileSync("src/ejemplo/registros.json", JSON.stringify(registros).replace(/\},\{"uuid"/g, '},\n{"uuid"') + "\n");
// Periodo anterior: casi las mismas personas un año antes, con respuestas algo peores y sin datos por revisar
const antes = [];
for (let i = 0; i < 46; i++) {
  if (i === 37 || i % 6 === 4) continue; // una no tiene código y otras se evaluaron por primera vez este año
  const f = filas[i], r = { ...f, _id: 30100 + i, _uuid: uuid(), evaluador: elige(EVALUADORES), fecha_evaluacion: `2025-${String(10 + (i % 2)).padStart(2, "0")}-${String(3 + Math.floor(azar() * 25)).padStart(2, "0")}` };
  for (const c of paraTipo(f.tipo_produccion)) if (azar() < 0.3 || f[c.columna] === "" || f[c.columna] > (c.maximo ?? Infinity)) r[c.columna] = responder(c, 0.3);
  antes.push(r);
}
for (let i = 60; i < 63; i++) antes.push(registro(i, { fecha_evaluacion: `2025-11-${i - 40}` })); // ya no están este año
antes[1].g_acceso = criterios.find((x) => x.columna === "g_acceso").opciones.find((o) => o.falla).valor;
for (const f of antes) { delete f.tipo; f._submission_time = `${f.fecha_evaluacion}T15:00:00`; }
writeFileSync("ejemplo/exportacion-ejemplo-2025.xlsx", escribirXlsx([{ nombre: "Ficha de ejemplo", filas: exportar(antes) }]));
writeFileSync("src/ejemplo/registros-2025.json", JSON.stringify(antes.map((f) => ({ uuid: f._uuid, enviado: f._submission_time, valores: Object.fromEntries(COLUMNAS.map((c) => [c, f[c] ?? ""])) }))).replace(/\},\{"uuid"/g, '},\n{"uuid"') + "\n");
// Prueba de la ficha: 12 casos evaluados por dos equipos. En algunos criterios registran distinto con más frecuencia
const prueba = [], DUDA = { g_croquis: 0.45, a_erosion: 0.5, a_rotacion: 0.35, p_registro: 0.4 };
for (let i = 80; i < 92; i++) {
  const uno = registro(i, { evaluador: EVALUADORES[0], codigo_productor: `PB-${String(i - 79).padStart(2, "0")}`, fecha_evaluacion: "2026-09-15" }), dos = { ...uno, evaluador: EVALUADORES[1], _id: ++id, _uuid: uuid() };
  for (const c of paraTipo(uno.tipo_produccion)) if (azar() < (DUDA[c.columna] ?? 0.08)) dos[c.columna] = responder(c, 0.4);
  prueba.push(uno, dos);
}
for (const f of prueba) f._submission_time = "2026-09-15T15:00:00";
writeFileSync("ejemplo/prueba-ejemplo.xlsx", escribirXlsx([{ nombre: "Ficha de ejemplo", filas: exportar(prueba) }]));
console.log(`${antes.length} registros del periodo anterior`);
console.log(`${filas.length} registros de ejemplo, ${nuevas.length} en la segunda descarga`);
