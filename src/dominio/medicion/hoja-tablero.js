// Hojas "tablero" y "periodos" del expediente: las cifras del tablero de la app, con fórmulas que leen la hoja "base". Funciones puras.
//
// 1. Con un solo registro continuo, la hoja "periodos" lleva una columna por semana, mes, trimestre o año. El periodo se elige en el tablero y solo puede ser el de la app o uno más largo, porque las columnas ya están puestas.
// 2. Con varias mediciones, el tablero compara mediciones y no hay hoja "periodos".
// 3. La meta se escribe una sola vez, en el tablero. Su estado sigue la misma regla que estadoDeMeta().
// 4. Lo que una fórmula no puede repetir en un tiempo razonable va como valor, y el tablero dice cuáles son.
import { mayuscula } from "../util.js";
import { cifraEnTexto, enLista, escalaDe, esPct, fechaDelRegistro, hayMeta, porCondiciones, seAcumula, sinRepetir, unidadDe } from "./estandar.js";
import { fechaEnTexto } from "./fechas.js";
import { calcular, deMedicion, equivalencia } from "./indicador.js";
import { valorDe } from "./evaluar.js";
import { alcanceEnTexto, evolucionDe, pasosPosibles } from "./informe-periodos.js";
import { ESTADO_REGISTRO } from "./ordenar.js";
import { alcanceDeFechas, estadoDeMeta, MESES, parteDeMeta, PASOS, porPeriodo, siguiente } from "./tablero.js";

const letra = (i) => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const texto = (t) => `"${String(t).replace(/"/g, '""')}"`, criterio = (t) => `"=${String(t).replace(/[~*?]/g, "~$&").replace(/"/g, '""')}"`;
const NUMERO = '">-1E+300"', OPERACIONES = 1.5e7; // comparaciones que Excel hace al abrir en un conteo sin repetir
const F = (f, v, estilo) => ({ f, v: v ?? "", estilo }), C = (v, estilo) => ({ v, estilo });
const ESTADOS = (continuo) => ({ alcanzada: "Alcanzada", falta: continuo ? "Por alcanzar" : "No alcanzada", depende: "Por confirmar", "": "" });
const mesDe = (d) => `CHOOSE(MONTH(${d}),${MESES.map(texto).join(",")})`;
/** Según el periodo elegido. Solo lleva los que se pueden elegir. de: { semana, mes, trimestre, anio } */
const segun = (P, pasos, de) => pasos.reduceRight((otra, p) => (otra ? `IF(${P}=${texto(p.nombre)},${de[p.id]},${otra})` : de[p.id]), "");

/**
 * @param donde { col: k → rango de la base, filas: cuántas tiene, medicion, estado, peso: columnas (peso: null sin pesos), de: id → columna, columnaDe y casoDe: indicador → columna de su resultado y de quien se cuenta una vez, calculo: indicador → { cifra, minimo, maximo, conDato, pendientes } filas de la hoja "calculo", metaEnCalculo: indicador → fila, PAPEL }
 * @returns { hojas, metas: [[indicador, celda]] }. Cada gráfico dice de qué celdas lee, y quien escribe el archivo lo dibuja
 */
export function hojasDeTablero(e, orden, ms, inds, vista, donde) {
  const uno = ms.length === 1, m = ms.at(-1), suyos = deMedicion(orden, m.id), v = fechaDelRegistro(e), alcance = uno ? alcanceDeFechas(e, suyos) : null, van = pasosPosibles(alcance);
  const propio = (i) => vista(i).indicador, paso = van.length ? evolucionDe(vista(inds[0]), suyos, propio(inds[0]), alcance)?.paso : "", pasos = paso ? van.filter((p) => PASOS.indexOf(p) >= PASOS.findIndex((x) => x.id === paso)) : [];
  const aspecto = e.informe?.aspecto, conMeta = inds.some(hayMeta), rs = new Map(inds.map((i) => [i, ms.map((x) => calcular(vista(i), orden, x.id))])), conParte = inds.some((i) => parteDeMeta(i, 1) !== null), fijas = new Set();
  const entera = (i, l) => i.tipo === "conteo" && donde.peso === null || (i.tipo !== "promedio" && seAcumula(i) && l.every((x) => x === null || Number.isInteger(x)));

  const cab = ["Indicador", "Unidad", ...(uno ? ["Cifra"] : ms.map((x) => x.nombre)), ...(conMeta ? ["Meta"] : []), ...(conParte ? ["% de la meta"] : []), ...(conMeta ? ["Estado"] : []), "Con dato", "Por revisar o sin dato"], k = (n) => letra(cab.indexOf(n)), ultima = letra(1 + ms.length);
  const filas = [], altos = {}, poner = (f, alto = 15) => { filas.push(f); altos[filas.length] = alto; return filas.length; }, ancho = cab.length;
  const logo = Boolean(aspecto?.logo?.datos); if (logo) poner([], 46); else if (aspecto?.nombre?.trim()) poner([C(aspecto.nombre.trim(), "nota")]);
  poner([C(e.nombre || "Estudio sin nombre", "titulo"), ...Array.from({ length: ancho - 1 }, () => C("", "titulo"))], 34);
  const corte = e.fuentes.map((f) => f.cargada).filter(Boolean).sort().at(-1); poner([C([alcanceEnTexto(alcance), corte && `Última carga: ${corte.split("-").reverse().join("/")}.`].filter(Boolean).join(" "), "nota")]);
  poner([]); const eligen = paso ? poner([C("Periodo", "negrita"), C(PASOS.find((p) => p.id === paso).nombre, "entrada")]) : 0; if (eligen) poner([]);
  const P = `tablero!$B$${eligen}`, primera = poner(cab.map((x, n) => C(x, n < 2 ? "cabeza" : x === "Estado" ? "cabezaEstado" : "cabezaNumero")), 36) + 1, metas = [], fila = new Map(inds.map((i, n) => [i, primera + n]));
  for (const i of inds) {
    const r = fila.get(i), l = rs.get(i), q = donde.calculo(i), de = (x, n) => `calculo!${letra(1 + n)}${q[x]}`, u = l.at(-1), z = ms.length - 1, c = `${ultima}${r}`, M = `${k("Meta")}${r}`, x = propio(i), num = entera(i, l.map((y) => y.cifra)) ? "cuentaFuerte" : "decimalFuerte";
    const si = (y) => (i.sentido === "baja" ? `${y}<=${M}+0.000000001` : `${y}>=${M}-0.000000001`), E = ESTADOS(e.continuo), dice = `IF(${si(c)},${texto(E.alcanzada)},${texto(E.falta)})`, [a, b] = [de("minimo", z), de("maximo", z)];
    if (hayMeta(i)) metas.push([i, `tablero!$${k("Meta")}$${r}`]);
    const parte = parteDeMeta(x, u.cifra);
    poner([C(i.nombre?.trim() || "Indicador sin nombre", "fuerte"), C(unidadDe(vista(i), x) || "", "texto"), ...ms.map((_, n) => F(`IF(${de("cifra", n)}="","",${de("cifra", n)})`, l[n].cifra, num)),
      ...(conMeta ? [hayMeta(i) ? C(i.meta, Number.isInteger(i.meta) ? "entradaNumero" : "entradaDecimal") : C("", "texto")] : []), ...(conParte ? [parteDeMeta(x, 1) === null ? C("", "decimal") : F(`IF(OR(${c}="",N(${M})<=0),"",${c}/${M}*100)`, parte, "decimal")] : []),
      ...(conMeta ? [hayMeta(i) ? F(`IF(OR(${c}="",${M}=""),"",IF(${de("pendientes", z)}=0,${dice},IF(AND(ISNUMBER(${a}),ISNUMBER(${b})),IF(AND((${si(a)})=(${si(c)}),(${si(b)})=(${si(c)})),${dice},${texto(E.depende)}),${texto(E.depende)})))`, E[estadoDeMeta(x, u)], "estado") : C("", "estado")] : []),
      F(de("conDato", z), u.conDato, "cuenta"), F(de("pendientes", z), u.pendientes, "cuenta")]);
  }
  const periodos = paso ? hojaDePeriodos(e, suyos, m, inds, vista, { ...donde, P, pasos, paso, fecha: v, alcance, metas: new Map(metas), entera, fijas, totales: rs }) : null;
  const sinFormula = inds.filter((i) => fijas.has(i)).map((i) => `"${i.nombre}"`);
  poner([C(`Se calcula con la hoja "base". Al cambiar ahí un dato, o aquí ${enLista([conMeta && "una meta", pasos.length > 1 && "el periodo"].filter(Boolean), "o") || "una cifra"}, Excel vuelve a calcular.${sinFormula.length ? ` ${enLista(sinFormula)} no ${sinFormula.length === 1 ? "cambia" : "cambian"}: va${sinFormula.length === 1 ? "" : "n"} como valor.` : ""}`, "nota")]);
  poner([]);
  const graficos = [], saltos = [], anchos = [46, 24, ...cab.slice(2).map((x) => (x === "Estado" ? 16 : x === cab.at(-1) ? 14 : 12))], ALTO = 11, px = anchos.reduce((s, x) => s + x * 7 + 5, 0), escala = Math.min(100, Math.floor((1000 / Math.max(px, 1000)) * 100)), pagina = (680 / escala) * 100; let usado = Object.values(altos).reduce((s, x) => s + x / 0.75, 0);
  const van2 = inds.filter((i) => (paso ? true : !uno && rs.get(i).some((y) => y.cifra !== null)));
  for (let n = 0; n < van2.length; n += 2) {
    const par = van2.slice(n, n + 2), mide = (ALTO + 3) * 20; if (usado + mide > pagina) { saltos.push(filas.length); usado = 0; } usado += mide; const arriba = filas.length, titulo = (i) => `${i.nombre}${esPct(i) ? " (%)" : unidadDe(vista(i), propio(i)) ? ` (${unidadDe(vista(i), propio(i))})` : ""}`, junto = (g) => { const f = []; par.forEach((i, j) => { f[j * 2] = g(i, j); }); return Array.from(f, (y) => y ?? ""); };
    poner(junto((i) => C(titulo(i), "negrita")));
    const dibujos = par.map((i) => (paso ? periodos.grafico(i) : deMediciones(e, i, ms, rs.get(i), vista, { ...donde, entera })));
    poner(junto((_, j) => C(dibujos[j].lee, "nota")));
    par.forEach((i, j) => graficos.push({ ...dibujos[j], nombre: titulo(i), col: j * 2, fila: arriba + 2, ancho: 480, alto: ALTO * 20 - 10 }));
    for (let y = 0; y <= ALTO; y++) poner([]);
  }
  const hoja = { nombre: "tablero", tablero: true, horizontal: true, filas, altos, graficos, logo, anchos, escala, saltos,
    barras: conParte ? [`${k("% de la meta")}${primera}:${k("% de la meta")}${primera + inds.length - 1}`] : [],
    validaciones: pasos.length > 1 ? [{ rango: `B${eligen}`, tipo: "list", uno: texto(pasos.map((p) => p.nombre).join(",")), titulo: "Periodo", ayuda: "Elige cómo se agrupan las fechas.", error: `Elige ${enLista(pasos.map((p) => p.nombre.toLowerCase()), "o")}.` }] : [] };
  return { hojas: [hoja, ...(periodos ? [periodos.hoja] : [])], metas };
}

const escalaCon = (e, i, l, entero) => ({ ...escalaDe(e, i, l), ...(entero && { entero: true }) });
/** La cifra de cada medición, leída de la hoja "calculo". La meta está al final de esa hoja. */
function deMediciones(e, i, ms, l, vista, { calculo, metaEnCalculo, entera }) {
  const w = vista(i), n = letra(ms.length), r = calculo(i).cifra, t = metaEnCalculo(i), unir = equivalencia(w, ms[0].id, ms.at(-1).id).nivel !== "no", meta = hayMeta(i) ? i.meta : null, rango = (f) => `calculo!$B$${f}:$${n}$${f}`;
  return { clase: "evolucion", mediciones: l.map((y, k) => ({ nombre: ms[k].nombre, cifra: y.cifra })), meta, unir, pct: esPct(i), escala: escalaCon(w, w.indicador, [meta, ...l.map((y) => y.cifra)], entera(i, l.map((y) => y.cifra))), lee: [meta !== null && "Línea punteada: la meta.", !unir && "Las mediciones no son comparables entre sí."].filter(Boolean).join(" "),
    celdas: { A: rango(1), B: rango(r), C: rango(t) }, nombres: { B: `calculo!$A$${r}`, C: `calculo!$A$${t}` } };
}

/** La hoja "periodos": una columna por periodo y, en cada indicador, su cifra, lo acumulado, la meta y los casos. */
function hojaDePeriodos(e, suyos, m, inds, vista, { col, de, filas: n, medicion, estado, peso, columnaDe, casoDe, calculo, PAPEL, P, pasos, paso, fecha, alcance, metas, entera, fijas, totales }) {
  const serie = new Map(inds.map((i) => [i, porPeriodo(vista(i), suyos, vista(i).indicador, paso)])), uno = serie.get(inds[0]), N = uno.periodos.length, hojas = [], poner = (f) => { hojas.push(f); return hojas.length; }, L = (j) => letra(2 + j), ult = L(N - 1);
  const cuando = col(de(fecha.id)), med = `${col(medicion)},${criterio(m.nombre)}`, esa = `${col(medicion)}=${texto(m.nombre)}`, vale = `${col(estado)},"<>${ESTADO_REGISTRO.apartado}",${col(estado)},"<>${ESTADO_REGISTRO.unido}"`;
  const extremo = (f) => `${f}(IF(${esa},IF(${col(estado)}<>${texto(ESTADO_REGISTRO.apartado)},IF(${col(estado)}<>${texto(ESTADO_REGISTRO.unido)},IF(ISNUMBER(${cuando}),${cuando})))))`;
  const inicio = (d) => segun(P, pasos, { semana: `${d}-WEEKDAY(${d},2)+1`, mes: `DATE(YEAR(${d}),MONTH(${d}),1)`, trimestre: `DATE(YEAR(${d}),INT((MONTH(${d})-1)/3)*3+1,1)`, anio: `DATE(YEAR(${d}),1,1)` }), sigue = (d) => segun(P, pasos, { semana: `${d}+7`, mes: `EDATE(${d},1)`, trimestre: `EDATE(${d},3)`, anio: `EDATE(${d},12)` });
  const nombre = (d, anio) => segun(P, pasos, { semana: `DAY(${d})&" "&${mesDe(d)}${anio}`, mes: `${mesDe(d)}${anio}`, trimestre: `${mesDe(d)}&" a "&${mesDe(`EDATE(${d},2)`)}${anio}`, anio: `YEAR(${d})&""` });
  const en = (j, f) => `IF(${L(j)}$2="","",${f})`, columnas = (g) => Array.from({ length: N }, (_, j) => g(j)), D = uno.periodos.map((p) => p.desde), anio = (j) => uno.periodos[j].nombre.slice(-4);
  const fechas = suyos.filter((r) => !r.apartado).map((r) => valorDe(e, r, fecha.id)).flatMap((x) => (x.estado === "dato" ? [x.x] : []));
  const corto = (j) => (paso === "anio" || (j && anio(j) === anio(j - 1)) ? uno.periodos[j].corto : `${uno.periodos[j].corto} ${anio(j)}`);
  poner([C("Periodo", "cabeza"), C("Total", "cabezaNumero"), ...columnas((j) => F(en(j, nombre(`${L(j)}$2`, `&" "&YEAR(${L(j)}$2)`)), uno.periodos[j].nombre.replace("semana del ", ""), "cabezaNumero"))]);
  poner([C("Desde", "texto"), { ...F(extremo("MIN"), alcance.desde, "fecha"), matriz: true }, ...columnas((j) => F(j ? `IF(${L(j - 1)}2="","",IF(${sigue(`${L(j - 1)}2`)}>$B$3,"",${sigue(`${L(j - 1)}2`)}))` : inicio("$B$2"), D[j], "fecha"))]);
  poner([C("Hasta", "texto"), { ...F(extremo("MAX"), alcance.hasta, "fecha"), matriz: true }, ...columnas((j) => F(en(j, `${sigue(`${L(j)}2`)}-1`), siguiente(paso, D[j]) - 1, "fecha"))]);
  const R = poner([C(`${mayuscula(e.varios)} registrados`, "texto"), F(`COUNTIFS(${med},${vale})`, suyos.filter((r) => !r.apartado).length, "cuenta"), ...columnas((j) => F(en(j, `COUNTIFS(${med},${vale},${cuando},">="&${L(j)}$2,${cuando},"<="&${L(j)}$3)`), fechas.filter((x) => x >= D[j] && x < siguiente(paso, D[j])).length, "cuenta"))]);
  poner([C("Sin fecha, solo en el total", "texto"), F(`B${R}-SUM(C${R}:${ult}${R})`, uno.sinFecha, "cuenta")]);
  const rotulos = poner([C("Rótulo en los gráficos", "texto"), "", ...columnas((j) => F(en(j, nombre(`${L(j)}$2`, j ? `&IF(YEAR(${L(j)}$2)=YEAR(${L(j - 1)}$2),""," "&YEAR(${L(j)}$2))` : `&" "&YEAR(${L(j)}$2)`)), corto(j), "texto"))]);
  const lugar = new Map(), rango = (r) => `periodos!$C$${r}:$${ult}$${r}`;
  for (const i of inds) {
    const w = vista(i), x = w.indicador, s = serie.get(i).periodos, c = columnaDe(i), acumula = seAcumula(i), q = calculo(i), K = col(c), W = peso === null ? null : col(peso), y = totales.get(i).at(-1), num = entera(i, [y.cifra, ...s.flatMap((p) => [p.propia.cifra, p.acumulada?.cifra ?? null])]) ? "cuenta" : "decimal";
    // De un periodo, o de todo hasta su último día
    const con = (j, todo) => `${todo ? "" : `,${cuando},">="&${L(j)}$2`},${cuando},"<="&${L(j)}$3`, por = (j, todo) => `${todo ? "" : `*(${cuando}>=${L(j)}$2)`}*(${cuando}<=${L(j)}$3)*ISNUMBER(${cuando})`;
    const cuantos = (t, d) => `COUNTIFS(${med},${K},${t}${d})`, papel = (t, d) => cuantos(criterio(PAPEL[t]), d), peso_ = (t, d) => `SUMIFS(${W},${med},${K},${t}${d})`, suma = (z, d) => `SUMIFS(${col(z)},${med}${d})`, pesada = (z, j, todo) => `SUMPRODUCT((${esa})${por(j, todo)},${W},${col(z)})`;
    const conDato = (d) => (porCondiciones(i) ? `${papel("suma", d)}+${papel("no", d)}` : cuantos(NUMERO, d)), faltan = (d) => (porCondiciones(i) ? ["revisar", "dudaSi", "dudaNo"].map((t) => papel(t, d)).join("+") : cuantos(criterio(PAPEL.revisar), d)), si = (hay, f) => `IF(${hay}=0,"",${f})`;
    const fija = sinRepetir(i) ? n * n * N * 2 > OPERACIONES : i.mediana && W !== null; if (fija) fijas.add(i);
    const cifra = (j, todo, valor) => {
      const d = con(j, todo), hay = conDato(d); if (fija) return `IF(${P}=${texto(PASOS.find((p) => p.id === paso).nombre)},${valor ?? '""'},"")`; // con otro periodo, el valor sería de otras fechas
      if (sinRepetir(i)) { const id = col(casoDe(i)), va = `(${esa})*(${K}=${texto(PAPEL.suma)})${por(j, todo)}`; return `IF(${hay}=0,"",SUMPRODUCT(${va}/(COUNTIFS(${med},${K},${criterio(PAPEL.suma)},${id},${id}&""${d})+1-${va})))`; }
      if (porCondiciones(i)) { const a = W ? peso_(criterio(PAPEL.suma), d) : papel("suma", d), b = W ? `(${a}+${peso_(criterio(PAPEL.no), d)})` : `(${hay})`; return si(b, i.tipo === "conteo" ? a : `${a}/${b}*100`); }
      if (i.mediana) return `IF(${hay}=0,"",MEDIAN(IF(${esa},IF(ISNUMBER(${K}),IF(ISNUMBER(${cuando}),IF(${cuando}>=${L(j)}$2,IF(${cuando}<=${L(j)}$3,${K})))))))`;
      const a = W ? pesada(c, j, todo) : suma(c, d), b = i.tipo === "razon" ? (W ? pesada(c + 1, j, todo) : suma(c + 1, d)) : W ? peso_(NUMERO, d) : hay; return si(b, i.tipo === "suma" ? a : `${a}/${b}${esPct(i) ? "*100" : ""}`);
    };
    const fila = (rotulo, total, g, estilo = num) => poner([C(rotulo, "texto"), total === null ? C("", estilo) : { ...total, estilo }, ...columnas((j) => { const [f, z, matriz] = g(j); return { ...F(f, z, estilo), ...(matriz && { matriz }) }; })]);
    poner([]); poner([C(`${i.nombre}${unidadDe(w, x) ? `, ${unidadDe(w, x)}` : ""}`, "fuerte"), C("", "fuerte"), ...columnas(() => C("", "fuerte"))]);
    const A = { cifra: fila(acumula ? "En el periodo" : "Cifra", acumula ? null : F(`IF(calculo!B${q.cifra}="","",calculo!B${q.cifra})`, y.cifra), (j) => [en(j, cifra(j, false, s[j].propia.cifra)), s[j].propia.cifra, i.mediana && !fija]) };
    if (acumula) {
      const B = hojas.length + 1, antes = (j) => (j ? s[j - 1].acumulada.cifra ?? 0 : 0);
      A.antes = fila("Acumulado antes", null, (j) => [en(j, j ? `N(${L(j - 1)}${B + 1})` : "0"), antes(j)]);
      A.total = fila("Acumulado", F(`IF(calculo!B${q.cifra}="","",calculo!B${q.cifra})`, y.cifra), (j) => [en(j, cifra(j, true, s[j].acumulada.cifra)), s[j].acumulada.cifra]);
      if (sinRepetir(i)) A.nuevo = fila("Por primera vez", null, (j) => [en(j, `N(${L(j)}${A.total})-${L(j)}${A.antes}`), (s[j].acumulada.cifra ?? 0) - antes(j)]);
    }
    if (hayMeta(i)) { const r = hojas.length + 1; A.meta = fila("Meta", F(`IF(${metas.get(i)}="","",${metas.get(i)})`, i.meta), () => [`$B$${r}`, i.meta]); }
    fila(`${mayuscula(e.varios)} con dato`, F(`calculo!B${q.conDato}`, y.conDato), (j) => [en(j, conDato(con(j))), s[j].propia.conDato], "cuenta"); fila("Por revisar o sin dato", F(`calculo!B${q.pendientes}`, y.pendientes), (j) => [en(j, faltan(con(j))), s[j].propia.pendientes], "cuenta");
    lugar.set(i, A);
  }
  return {
    hoja: { nombre: "periodos", columnas: 2, horizontal: true, filas: hojas, anchos: [44, 13, ...columnas(() => 13)] },
    /** Los mismos datos y el mismo dibujo que en los informes, leídos de esta hoja. */
    grafico(i) {
      const w = vista(i), x = w.indicador, p = evolucionDe(w, suyos, x, alcance), A = lugar.get(i), meta = hayMeta(i) ? i.meta : null, l = [meta, ...p.serie.flatMap((z) => [p.acumula ? z.total : z.v.cifra])], van = p.apila ? [A.antes, A.nuevo ?? A.cifra, A.total, A.meta] : [p.acumula ? A.total : A.cifra, A.meta], de = (g) => Object.fromEntries(van.flatMap((r, j) => (r ? [[letra(1 + j), g(r)]] : [])));
      return { clase: "periodos", periodos: p, meta, pct: esPct(i), escala: escalaCon(w, x, l, entera(i, l)), lee: [p.apila && `Abajo, lo acumulado antes. Arriba, lo ${sinRepetir(i) ? "que aparece por primera vez" : "del periodo"}.`, meta !== null && "Línea punteada: la meta."].filter(Boolean).join(" "), celdas: { A: rango(rotulos), ...de(rango) }, nombres: de((r) => `periodos!$A$${r}`) };
    },
  };
}
