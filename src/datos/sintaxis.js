// Escribe la sintaxis de SPSS (.sps) y el código de R (.R) que calculan otra vez cada indicador y lo comparan con la cifra de Compás.
// Se comprobaron con PSPP y con R. Las dos leen base.sav, que va en la misma carpeta.
import { calculoEn } from "../dominio/medicion/sintaxis.js";

export const NOMBRE_BASE = "base.sav";
const cifra = (x) => String(Number(x.toFixed(10))), llano = (t) => String(t).replace(/\s+/g, " ").trim();
/** Parte una línea larga en los espacios. SPSS corta las de más de 256 caracteres. Ninguna empieza con un signo de cuenta: un asterisco al inicio se lee como comentario. */
const partir = (t, sangria = "    ", max = 110) => { const out = []; let l = ""; for (const p of t.split(/ (?![*+/-] )/)) { if (l && (l + p).length > max) { out.push(l.trimEnd()); l = sangria; } l += `${p} `; } return [...out, l.trimEnd()].join("\n"); };

const omitidos = (S) => (S.omitidos.length ? `No se calculan aquí, porque cuentan sin repetir o usan escalas, totales o fechas${S.pesada ? ", o son una mediana con pesos, que cada programa define a su manera" : ""}: ${S.omitidos.join(", ")}. Su valor en cada registro sí está en la base` : "");

export function escribirSps(e, orden, opciones) {
  const S = calculoEn(e, orden, "spss", opciones), nota = (t) => partir(`* ${llano(t).replace(/\.+$/, "")}.`, "  "), texto = (t) => `'${llano(t).replaceAll("'", "''")}'`;
  let libre = "calculo"; while (S.base.variables.some((v) => v.nombre.toLowerCase().startsWith(libre))) libre += "_"; // para no escribir encima de una pregunta
  const condiciones = (i) => i.tipo === "porcentaje" || i.tipo === "conteo", uno = (i) => (i.tipo === "conteo" ? 1 : 100);
  const bloques = S.indicadores.map((i, k) => {
    const x = `${libre}${k + 1}`, d = `tabla${k + 1}`, c = i.cond.map((_, j) => `${x}_c${j + 1}`), razon = i.tipo === "razon";
    const pasos = condiciones(i) && i.une === "minimo" && i.cond.length
      ? [...i.cond.map((q, j) => `COMPUTE ${c[j]} = (${q}).`), `COMPUTE ${x}_si = SUM(${["0", ...c].join(", ")}).`, `COMPUTE ${x}_falta = NMISS(${c.join(", ")}).`, `COMPUTE ${x} = $SYSMIS.`, `IF ((${i.base}) AND ${x}_si >= ${i.cuantas}) ${x} = ${uno(i)}.`, `IF ((${i.base}) AND ${x}_si + ${x}_falta < ${i.cuantas}) ${x} = 0.`]
      : condiciones(i) ? [`COMPUTE ${x} = $SYSMIS.`, `IF (${i.base}) ${x} = ${uno(i)} * (${i.suma}).`]
        : [`COMPUTE ${x} = $SYSMIS.`, `IF (${i.base}) ${x} = ${i.num}.`, ...(razon ? [`COMPUTE ${x}_d = $SYSMIS.`, `IF (${i.base}) ${x}_d = ${i.den}.`, `IF MISSING(${x}_d) ${x} = $SYSMIS.`, `IF MISSING(${x}) ${x}_d = $SYSMIS.`] : [])];
    return [nota(`Indicador: ${i.nombre}`), nota(i.cuenta), ...pasos.map((p) => partir(p)), "EXECUTE.", `DATASET DECLARE ${d}.`,
      partir(`AGGREGATE OUTFILE=${d} /BREAK=medicion ${razon ? `/arriba=SUM(${x}) /abajo=SUM(${x}_d)` : `/cifra=${["conteo", "suma"].includes(i.tipo) ? "SUM" : i.mediana ? "MEDIAN" : "MEAN"}(${x})`} /casos=${S.pesada ? "NU" : "N"}(${x}).`), `DATASET ACTIVATE ${d}.`, ...(razon ? [`COMPUTE cifra = ${i.por} * arriba / abajo.`] : []),
      ...i.mediciones.map((m) => `IF (medicion = ${m.k}) compas = ${cifra(m.cifra)}.`), "COMPUTE diferencia = cifra - compas.", "FORMATS cifra compas diferencia (F12.4).", "EXECUTE.", `TITLE ${texto(llano(i.nombre).slice(0, 60))}.`, "LIST medicion cifra casos compas diferencia.", "DATASET ACTIVATE estudio.", ""].join("\n");
  });
  return `\ufeff${[nota(`${S.estudio}${S.ejemplo ? ". Datos inventados" : ""}`), nota("Calcula otra vez cada indicador desde las respuestas y lo compara con la cifra de Compás. La diferencia debe ser cero"), ...(omitidos(S) ? [nota(omitidos(S))] : []), nota("Antes de ejecutar, abre esta sintaxis desde la carpeta donde está la base o escribe la ruta completa en la línea siguiente"),
    `GET FILE='${NOMBRE_BASE}'.`, "DATASET NAME estudio.", ...(S.pesada ? [nota("Las cifras usan pesos de muestreo. Los casos se cuentan sin peso"), "WEIGHT BY peso_muestral."] : []), "", ...bloques].join("\n")}`;
}

export function escribirR(e, orden, opciones) {
  const S = calculoEn(e, orden, "r", opciones), nota = (t) => partir(`# ${llano(t)}`, "# "), texto = (t) => JSON.stringify(llano(t));
  const bloques = S.indicadores.map((i) => {
    const razon = i.tipo === "razon", condiciones = i.tipo === "porcentaje" || i.tipo === "conteo", uno = i.tipo === "conteo" ? 1 : 100, total = ["conteo", "suma"].includes(i.tipo), con = (x) => (x === "TRUE" ? "rep(TRUE, nrow(b))" : partir(`with(b, ${x})`, "    ")); // sin condiciones, un valor por cada fila
    return ["", nota(`Indicador: ${i.nombre}`), nota(i.cuenta), `entra <- ${con(i.base)}`,
      ...(!condiciones ? [`x <- ${con(i.num)}`, ...(razon ? [`d <- ${con(i.den)}`] : [])] : i.une === "minimo" && i.cond.length ? [`x <- ${uno} * al_menos(${i.cuantas}, list(`, i.cond.map((q) => `  ${con(q)}`).join(",\n"), "))"] : [`x <- ${uno} * ${con(i.suma)}`]),
      partir(`anotar(${texto(i.nombre)}, entra, x, ${razon ? `d, ${i.por}, mean` : `NULL, 1, ${total ? "sum" : i.mediana ? "median" : "mean"}`}, c(${i.mediciones.map((m) => `"${m.k}" = ${cifra(m.cifra)}`).join(", ")}))`)].join("\n");
  });
  return `${[nota(`${S.estudio}${S.ejemplo ? ". Datos inventados." : ""}`), nota("Calcula otra vez cada indicador desde las respuestas y lo compara con la cifra de Compás. La diferencia debe ser cero."), ...(omitidos(S) ? [nota(`${omitidos(S)}.`)] : []), nota("Necesita el paquete haven: install.packages(\"haven\"). La base debe estar en la carpeta de trabajo."), "",
    `leida <- haven::read_sav("${NOMBRE_BASE}")`, "b <- as.data.frame(lapply(leida, function(x) if (is.character(x)) as.character(x) else as.numeric(x)))", 'mediciones <- names(sort(attr(leida$medicion, "labels")))', "resultado <- NULL", "",
    ...(S.pesada ? [nota("Las cifras usan pesos de muestreo. Los casos se cuentan sin peso.")] : []), nota("Un dato que falta no es falso: la condición queda sin resolver"), "es <- function(x, valores) ifelse(is.na(x), NA, x %in% valores)", "cociente <- function(a, b) { x <- a / b; x[is.infinite(x) | is.nan(x)] <- NA; x }",
    "al_menos <- function(n, l) {", "  m <- do.call(cbind, l)", "  si <- rowSums(m, na.rm = TRUE)", "  falta <- rowSums(is.na(m))", "  ifelse(si >= n, TRUE, ifelse(si + falta < n, FALSE, NA))", "}",
    "anotar <- function(indicador, entra, x, d, por, resumen, compas) {", "  for (k in names(compas)) {", `    va <- which(entra & b$medicion == as.numeric(k) & !is.na(x) & (if (is.null(d)) TRUE else !is.na(d))${S.pesada ? " & !is.na(b$peso_muestral)" : ""})`, S.pesada ? "    w <- b$peso_muestral[va]\n    cifra <- if (identical(resumen, sum)) sum(w * x[va]) else if (is.null(d)) sum(w * x[va]) / sum(w) else por * sum(w * x[va]) / sum(w * d[va])" : "    cifra <- if (is.null(d)) resumen(x[va]) else por * sum(x[va]) / sum(d[va])",
    "    resultado <<- rbind(resultado, data.frame(indicador, medicion = mediciones[as.numeric(k)], cifra = round(cifra, 4),", "      casos = length(va), compas = round(compas[[k]], 4), diferencia = round(cifra - compas[[k]], 4)))", "  }", "}",
    ...bloques, "", "print(resultado, row.names = FALSE)"].join("\n")}\n`;
}
