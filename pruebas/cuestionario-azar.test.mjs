// Cuestionarios inventados al azar, escritos con muchas combinaciones de numeración, casillas, códigos y saltos. Deben leerse iguales.
import assert from "node:assert/strict";
import { test } from "node:test";
import { leerCuestionario, lineasDeTexto } from "../src/datos/leer-cuestionario.js";
import { saltosDe } from "../src/dominio/medicion/estandar.js";

const ELEGIR = ["¿De dónde viene el agua que toma?", "¿Tiene riego en su parcela?", "¿Qué cultivo siembra más?", "¿Quién decide qué se siembra?", "Estado civil", "Material del piso de la vivienda", "¿Participa en alguna organización?", "¿Con qué cocina los alimentos?", "Tipo de vivienda"];
const CONTAR = ["¿Cuántas personas viven en el hogar?", "¿Cuántos años estudió?", "Edad del jefe o jefa del hogar", "Número de cuartos para dormir", "Ingreso mensual del hogar", "¿Cuánto tiempo demora en llegar a la posta?"];
const LISTAS = [["Sí", "No"], ["Sí", "No", "No sabe"], ["Red pública", "Pozo", "Río o acequia", "Camión cisterna"], ["Papa", "Maíz", "Quinua", "Otro"], ["Muy satisfecho", "Satisfecho", "Nada satisfecho"], ["Tierra", "Cemento", "Madera pulida o parquet", "Otro"], ["Leña", "Gas", "No cocina"]];
const TITULOS = ["DATOS GENERALES", "VIVIENDA Y SERVICIOS", "PRODUCCIÓN"], NUMEROS = ["1. ", "1.- ", "1) ", "P1. ", "1 ", ""], RESPUESTAS = ["( ) x", "[ ] x", "a) x", "1. x", "1) x", "1 x", "x ..... 1", "x 1", "- x", "x", "x ( )", "(1) x", "☐ x"], SALTOS = [" (pase a la #)", " → #", " (Pasar a #)", " Pase a la pregunta #", " >> #"];

function inventar(semilla) {
  let z = semilla * 7919; const r = () => (z = (z * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, de = (l) => l[Math.floor(r() * l.length)], mezcla = (l) => l.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const num = de(NUMEROS), salto = de(SALTOS), linea = r() < 0.2, seccion = r() < 0.4 ? de(["SECCIÓN A. ", "I. ", "MÓDULO 1: "]) : null, blanco = r() < 0.6; let op = de(RESPUESTAS);
  if ((op === "x" && (!blanco || !num)) || op === num.replace(/\s$/, " x")) op = "( ) x"; // sin ninguna señal no se distingue una pregunta de una respuesta
  const preguntas = mezcla([...mezcla(ELEGIR).slice(0, 2 + Math.floor(r() * 5)).map((t) => ({ t, o: de(LISTAS), varias: r() < 0.15 })), ...mezcla(CONTAR).slice(0, 1 + Math.floor(r() * 3)).map((t) => ({ t, codigos: r() < 0.3 }))]), L = ["CUESTIONARIO DE HOGARES", ""];
  preguntas.forEach((q, k) => {
    if (seccion && k % 3 === 0 && k < 9) L.push("", seccion.replace("A", "ABC"[k / 3]).replace(/^I/, ["I", "II", "III"][k / 3]).replace("1", k / 3 + 1) + TITULOS[k / 3], "");
    const junto = q.o && linea && !/^(?:1 x|x|- x|x \( \))$/.test(op), t = num.replace("1", k + 1) + q.t + (!/\?$/.test(q.t) && (!q.o || junto || r() < 0.5) ? ":" : "") + (q.varias ? " (Marque todas las que correspondan)" : "");
    if (!q.o) L.push(`${t} ${de(["|__|__|", "_____", "|_|_|"])}${q.codigos ? " (98 = No sabe, 99 = No responde)" : ""}`);
    else {
      if (num && !q.varias && !junto && k < preguntas.length - 2 && r() < 0.4) q.salta = [Math.floor(r() * q.o.length), k + 2 + Math.floor(r() * (preguntas.length - k - 2))];
      const o = q.o.map((x, j) => op.replace(/^a/, "abcd"[j]).replace("1", j + 1).replace("x", x) + (q.salta?.[0] === j ? salto.replace("#", q.salta[1] + 1) : ""));
      if (junto) L.push(...(r() < 0.5 ? [`${t}  ${o.join("  ")}`] : [t, o.join("   ")])); else L.push(t, ...o.map((x) => `  ${x}`));
    }
    if (blanco) L.push("");
  });
  return { texto: L.join("\n"), preguntas, secciones: seccion ? Math.min(3, Math.ceil(preguntas.length / 3)) : 0 };
}

test("cuestionarios al azar: 1 200 escritos de formas distintas se leen con sus preguntas, respuestas, códigos y saltos", () => {
  for (let s = 1; s <= 1200; s++) {
    const { texto, preguntas, secciones } = inventar(s), x = leerCuestionario(lineasDeTexto(texto)), sale = (v) => [v.pregunta.replace(/:$/, ""), v.clase, v.opciones?.map((o) => o.rotulo).join("/") ?? [v.noSabe ?? "", v.noResponde ?? ""].join("/"), saltosDe(v).map((c) => x.preguntas.findIndex((p) => p.variable.id === c.v)).sort().join()];
    const espera = preguntas.map((q, k) => [q.t, !q.o ? "entero" : q.varias ? "multiple" : "opciones", q.o?.join("/") ?? (q.codigos ? "98/99" : "/"), preguntas.map((a, i) => (a.salta && i < k && k < a.salta[1] ? i : -1)).filter((i) => i >= 0).sort().join()]);
    assert.deepEqual([x.preguntas.map((p) => sale(p.variable)), x.control.map((c) => c.pregunta), x.omitidas, x.secciones.length], [espera, [], [], secciones], `Semilla ${s}\n${texto}`);
  }
});
