// Cuestionario en Word para imprimir, revisar con otras personas o llenar a mano y transcribir después con el mismo formulario.
import { fecha } from "../textos/formatos.js";
import { documento, h2, p, r, tabla } from "./docx.js";
import { COLOR as C } from "./ooxml.js";

const CAJA = "\u2610", REDONDA = "\u25CB", casillas = (n) => `|${"__|".repeat(Math.min(n, 12))}`, chico = (t, x) => p(r(t, { c: C.tinta2, s: 9, ...x }), { despues: 0 });
function respuestaDe(q) {
  if (q.opciones) return q.opciones.map((o) => p(r(`${q.clase === "multiple" ? CAJA : REDONDA}  `, { s: 12 }) + r(o.rotulo, { s: 10 }) + (o.especifica ? r(":  ______________________________", { c: C.tinta2, s: 10 }) : "") + (o.sola ? r("  (no se combina)", { c: C.tinta2, s: 9 }) : ""), { despues: 20 })).join("");
  if (q.clase === "codigo") return p(r(q.cifras ? `${q.prefijo ? `${q.prefijo} - ` : ""}${casillas(q.cifras)}` : "______________________", { s: 12 }), { despues: 0 });
  if (q.fecha) return p(r("|__|__| / |__|__| / |__|__|__|__|", { s: 12 }) + r("  día, mes y año", { s: 10 }), { despues: 20 }) + chico(q.regla);
  return p(r(`${casillas(q.cifras)}${q.decimales ? " , |__|" : ""}`, { s: 12 }) + r(q.unidad ? `  ${q.unidad}` : "", { s: 10 }), { despues: 20 }) + chico(q.regla);
}
const pregunta = (q) => [p(r(`${q.n}`, { b: 1, c: C.marca, s: 11 }), { despues: 0 }), (q.cuando ? chico(`${q.cuando}.`, { i: 1 }) : "") + p(r(q.texto, { b: 1, s: 10.5 }), { despues: q.ayuda || q.clase === "multiple" ? 20 : 0 }) + (q.clase === "multiple" ? chico(q.tope ? `Marca hasta ${q.tope} respuestas.` : "Marca todas las que correspondan.") : "") + (q.ayuda ? chico(q.ayuda) : ""), respuestaDe(q)];

// Una fila por cada integrante, parcela o compra. Ocho filas alcanzan en la mayoría de casos; si faltan, se usa otra hoja
const FILAS = 8, repetida = (x) => { const n = Math.min(x.columnas.length, 5), ancho = Math.floor(8800 / n), numero = r("N.º", { b: 1, s: 9.5 });
  return Array.from({ length: Math.ceil(x.columnas.length / n) }, (_, k) => x.columnas.slice(k * n, k * n + n)).map((cs) => p(r(`Por cada ${x.uno}, una fila. Si no alcanzan, continúa en otra hoja.`, { c: C.tinta2, s: 9 }), { antes: 100, despues: 40, junto: 1 }) + tabla([838, ...cs.map(() => ancho)], [[p(numero, { despues: 0 }), ...cs.map((c) => p(r(c.texto, { b: 1, s: 9.5 }), { despues: 20 }) + (c.cuando ? chico(`${c.cuando}.`) : "") + (c.opciones ? chico(c.opciones.map((o, j) => `${j + 1}. ${o}`).join("  ")) + (c.varias ? chico("Anota todos los que correspondan.") : "") : c.fecha ? chico("Día, mes y año") : c.nota ? chico(c.nota) : ""))], ...Array.from({ length: FILAS }, (_, j) => [p(r(String(j + 1), { s: 10 }), { despues: 0 }), ...cs.map((c) => p(r(c.fecha ? "__ /__ /____" : casillas(c.varias ? Math.min(c.opciones.length, 4) : c.opciones ? String(c.opciones.length).length : c.cifras), { s: 12 }), { despues: 0 }))])], { alto: 60 })).join(""); };
// Preguntas con las mismas respuestas: una fila por pregunta y una columna por respuesta
const enTabla = (qs) => { const ops = qs[0].opciones, ancho = Math.floor(5000 / ops.length), centro = (x) => p(x, { despues: 0, lado: "center" }); return [...new Set(qs.map((q) => q.ayuda).filter(Boolean))].map((t) => chico(t)).join("") + tabla([560, 9078 - ancho * ops.length, ...ops.map(() => ancho)], [[p("", { despues: 0 }), p("", { despues: 0 }), ...ops.map((o) => centro(r(o.rotulo, { b: 1, s: 9 })))], ...qs.map((q) => [p(r(`${q.n}`, { b: 1, c: C.marca, s: 11 }), { despues: 0 }), p(r(q.texto, { b: 1, s: 10.5 }), { despues: 0 }), ...ops.map(() => centro(r(REDONDA, { s: 13 })))])], { alto: 80 }); };
/** Las preguntas de un bloque, cortadas donde va una tabla. */
const cuerpoDe = (qs) => { const out = []; let l = []; const cerrar = () => { if (l.length) out.push(tabla([560, 5278, 3800], l.map(pregunta), { alto: 110 })); l = []; }; const datos = (cs) => { if (cs?.length) { cerrar(); out.push(p("", { despues: 40 }), ...cs.map(control)); } };
  for (const q of qs) { datos(q.antes); l.push(q); if (q.repite?.length) { cerrar(); out.push(...q.repite.map(repetida), p("", { despues: 60 })); } datos(q.tras); } cerrar(); return out.join(""); };

// Datos de control en papel: una línea por dato. La foto no va, porque se toma con el teléfono
const LINEA = { texto: ": ______________________________", fecha: ": |__|__| / |__|__| / |__|__|", hora: ": |__|__| : |__|__|", barras: ": ______________________________", ubicacion: ". Latitud: ______________  Longitud: ______________" };
const control = (c) => (c.cuando ? chico(`${c.cuando}.`, { i: 1 }) : "") + p((c.clase === "confirmacion" ? r(`${CAJA}  `, { s: 12 }) : "") + r(c.texto, { b: c.clase === "nota" ? 0 : 1, s: 10.5 }) + r(LINEA[c.clase] ?? "", { s: 10.5 }) + (c.opciones ? r(`   ${c.opciones.map((o) => `${REDONDA} ${o}`).join("    ")}`, { s: 10.5 }) : ""), { despues: c.opciones ? 20 : 100 }) + (c.opciones ? p(r(`Con "${c.opciones[1]}", el cuestionario termina aquí.`, { c: C.tinta2, s: 9 }), { despues: 120 }) : "") + (c.ayuda ? chico(c.ayuda) : "");

/** @param c lo que da cuestionario() @param x { hoy, aspecto, ejemplo, tipo: lo que va sobre el título } */
export function escribirCuestionario(c, { hoy, aspecto = {}, ejemplo = false, tipo = "Cuestionario" }) {
  const cuerpo = [p(r(tipo, { c: C.marca, b: 1, s: 11 }), { despues: 40 }), p(r(c.titulo, { b: 1, s: 20 }), { despues: 60 }), p(r(`Versión del ${fecha(hoy)}`, { c: C.tinta2, s: 9.5 }), { despues: 160 }),
    tabla([5638, 4000], [[p(r("Persona que registra: ______________________", { s: 10 }), { despues: 0 }), p([...c.inicio, ...c.final, ...c.bloques.flatMap((b) => b.preguntas.flatMap((q) => [...(q.antes ?? []), ...(q.tras ?? [])]))].some((x) => x.clase === "fecha") ? "" : r("Fecha: |__|__| / |__|__| / |__|__|", { s: 10 }), { despues: 0 })]], { lineas: 0 }), ...(c.inicio.length ? [p("", { despues: 60 }), ...c.inicio.map(control)] : []),
    ...c.bloques.flatMap((b) => [b.seccion ? p(r(b.seccion, { s: 13 }), { estilo: "Ttulo1" }) : p("", { despues: 60 }), b.cuando ? p(r(`${b.cuando}.`, { i: 1, c: C.tinta2, s: 10 }), { junto: 1 }) : "", b.tabla ? enTabla(b.preguntas) + b.preguntas.flatMap((q) => [...(q.antes ?? []), ...(q.tras ?? [])]).map((c) => control(c)).join("") : cuerpoDe(b.preguntas)]),
    ...(c.final.length ? [p("", { despues: 60 }), ...c.final.map(control)] : []),
    ...(c.comprobaciones.length ? [h2("Comprobaciones antes de terminar"), ...c.comprobaciones.map((t) => p(r(t, { s: 10 }), { lista: 1, despues: 60 }))] : [])].join("");
  return documento({ estudio: c.titulo, tipo, ejemplo, aspecto }, cuerpo, []);
}
