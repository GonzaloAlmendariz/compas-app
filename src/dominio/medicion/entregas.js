// Hojas del expediente que se entrega. La base puede ir sin el código de cada caso.
import { claveSuelto } from "./sueltos.js";
import { clave, limpio, redondear } from "../util.js";
import { hayMeta, MEDICIONES, periodoDe, esFecha, esTiempo, OBTENCION, reconstruida, cambiosDesdeFijada, conFijo, cifraEnTexto, seAcumula, conOpciones, condicionesDe, enLista, esConteo, esTotal, esPct, porCondiciones, respuesta, conIndicador, cuenta, enRegistro, sinRepetir, enunciado, identificacion, metaEnTexto, nombreIndicador, nombreMedicion, nombreVariable, pesoDe, reglaDe, unidadDe, usoDe, variableDe, trae, fijosEnTexto } from "./estandar.js";
import { TIEMPO_EN_TEXTO } from "./fechas.js";
import { PASOS, seguidos } from "./seguidos.js";
import { parecido, perdidos, quienesSiguen } from "./grupos.js";
import { aportaRegistro, origenDe, completos, entra, papel, suma, valorDe } from "./evaluar.js";
import { basesDe, ordenadas, uniones } from "./bases.js";
import { avance, calcular, contraFijada, efectoFuentes, efectos, equivalencia, gruposDe, loQueFalta, medicionesConDatos, noAportan, sinSuPareja } from "./indicador.js";
import { hojasDeTablero } from "./hoja-tablero.js";
import { hojaDePreguntas } from "./hoja-preguntas.js";
import { hojaDeEscritas } from "./escritas.js";
import { hojaDeFijados } from "./fijados.js";
import { hojaDeInformadas } from "./informadas.js";
import { hojaDeNotas } from "./notas.js";
import { pesador, ponderada, SIN_PESO, tienePesos } from "./pesos.js";
import { retirador } from "./personales.js";
import { enRegla, reglaEnTexto, vigentes } from "./reglas.js";
import { interior, nombreRepeticion, repeticionesDe, resumenEnTexto } from "./repeticiones.js";
import { ESTADO_REGISTRO, estadoRegistro, mostrar, respuestasDeAdentro, resumenDeFila, revision } from "./ordenar.js";

const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

const letra = (i) => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
/** Criterio exacto para COUNTIFS: sin comodines ni operadores. */
const criterio = (t) => `"=${String(t).replace(/[~*?]/g, "~$&").replace(/"/g, '""')}"`;

/** Orden que no depende del código ni de la fila, a partir de una semilla propia del estudio. */
const mezcla = (texto) => { let a = 0x811c9dc5; for (let i = 0; i < texto.length; i++) a = Math.imul(a ^ texto.charCodeAt(i), 0x01000193); a ^= a >>> 15; a = Math.imul(a, 0x2c1b3c6d); a ^= a >>> 12; return a >>> 0; };

/** Marca del estudio para los archivos que van a otras personas. No lleva la semilla: con ella y los códigos se podría saber qué número recibió cada caso. */
export const sello = (e) => (e.sello ? e.sello : e.semilla ? `s${mezcla(`sello ${e.semilla}`).toString(36)}${mezcla(`${e.semilla} sello`).toString(36)}` : limpio(e.nombre));
/** Si un archivo devuelto es de este estudio. Los que salieron antes llevaban la semilla. */
export const esDelEstudio = (e, dice) => dice === sello(e) || dice === limpio(e.semilla || e.nombre);

/** Con qué se escribe el código de otra base: tal cual o, sin códigos, con un número que solo sirve para ver que es el mismo. */
export function clavesDeEnlace(e, orden, v, oculta) {
  if (!oculta) return (c) => c ?? "";
  const b = basesDe(e).find((x) => x.liga === v.id), suyos = (b && ordenadas(e).find((x) => x.base.id === b.id)?.orden.registros) ?? [], semilla = `${e.semilla} ${v.id}`, l = [...new Set([...suyos.map((r) => r.codigo), ...orden.registros.map((r) => r.valores[v.id])].filter(Boolean))].sort((x, y) => mezcla(semilla + x) - mezcla(semilla + y) || (x < y ? -1 : 1));
  const n = new Map(l.map((c, k) => [c, `${(b?.id ?? v.id).slice(0, 12)}-${String(k + 1).padStart(Math.max(3, String(l.length).length), "0")}`])); return (c) => (c ? n.get(c) ?? "" : "");
}

/** Cómo se escribe en el libro el código que une una base. Si es el del propio registro, lleva el mismo número de caso que la hoja base. */
function escribeLiga(e, orden, v, oculta, casos) {
  const otro = clavesDeEnlace(e, orden, v, oculta); if (!oculta || v !== identificacion(e)) return otro;
  const de = new Map([...casos].map(([c, n]) => [clave(c), n])); return (c) => (c ? de.get(clave(c)) ?? otro(c) : "");
}
/** Número de caso para cada código. El mismo caso conserva su número en todas las mediciones. */
export function claveDeCasos(e, orden, semilla) {
  const casos = [...new Set([...e.padron.map((x) => x.codigo), ...orden.registros.map((r) => r.codigo ?? `?${r.id}`)])].sort((a, b) => mezcla(semilla + a) - mezcla(semilla + b) || (a < b ? -1 : 1));
  const cifras = Math.max(3, String(casos.length).length);
  return new Map(casos.map((c, i) => [c, `C-${String(i + 1).padStart(cifras, "0")}`]));
}

// Lo que hace un registro en un porcentaje. Las fórmulas del libro cuentan estos textos
const PAPEL = { suma: "Suma", no: "No suma", fuera: "Fuera de la base", revisar: "Falta un dato", dudaSi: "Falta un dato, sumaría", dudaNo: "Falta un dato, no sumaría" }, NO_CORRESPONDE = "No corresponde";
const texto = (t) => `"${String(t).replace(/"/g, '""')}"`;

const marca = (v, c, x) => { const t = v.opciones.filter((o) => c.vals.includes(o.valor)).map((o) => (v.clase === "multiple" ? `ISNUMBER(FIND(${texto(`; ${o.rotulo};`)},"; "&${x}&";"))` : `${x}=${texto(o.rotulo)}`)); return `${v.clase === "multiple" && c.todas ? "AND" : "OR"}(${t.join(",")})`; };
const condicionX = (e, c, celda) => { if (c.o) return `MAX(${c.o.map((y) => condicionX(e, y, celda)).join(",")})`; const x = celda(c.v), v = variableDe(e, c.v); return `IF(${x}=${texto(NO_CORRESPONDE)},0,IF(${x}="",0.5,IF(${conOpciones(v) ? marca(v, c, x) : `${x}${c.op}${c.n}`},1,0)))`; };
/** La suma o el promedio. SUM pasa por alto los textos: lo que no correspondía no suma. */
function totalEnHoja(e, v, celdas) {
  const no = texto(NO_CORRESPONDE), t = v.suman.map((id, k) => { const x = variableDe(e, id), c = celdas[k]; const w = pesoDe(v, id); if (!conOpciones(x)) return w === 1 ? c : `${w}*SUM(${c})`; const l = x.opciones.filter((o) => typeof o.puntos === "number" && !o.sinDato).map((o) => `IF(${marca(x, { vals: [o.valor] }, c)},${o.puntos},0)`); return w === 1 ? l.join("+") : `${w}*(${l.join("+")})`; }), s = `SUM(${t.join(",")})`;
  return v.media ? `${s}/(${celdas.map((c, k) => `IF(${c}=${no},0,${pesoDe(v, v.suman[k])})`).join("+")})` : s;
}
/** Fórmulas de una fila de la base. celda(variable) da la dirección. Una condición vale 1, 0 o 0.5 si falta el dato: "y" es el mínimo y "o", el máximo. */
function formulas(e, i, celda, sinQuien) {
  const cond = (c) => condicionX(e, c, celda);
  const base = i.base.length ? `MIN(${i.base.map(cond).join(",")})` : "1";
  if (porCondiciones(i)) {
    const c = i.cond.map(cond), todos = !c.length, junta = `${i.une === "alguna" ? "MAX" : "MIN"}(${c.join(",")})`, cuantas = (signo) => c.map((x) => `(${x}${signo})`).join("+");
    const [si, no] = todos ? ["TRUE", "FALSE"] : i.une === "minimo" ? [`${cuantas("=1")}>=${i.cuantas}`, `${cuantas(">0")}<${i.cuantas}`] : [`${junta}=1`, `${junta}=0`];
    const papel = `IF(${si},${sinRepetir(i) ? `IF(${sinQuien(i.distintos)},${texto(PAPEL.revisar)},${texto(PAPEL.suma)})` : texto(PAPEL.suma)},IF(${no},${texto(PAPEL.no)},${texto(PAPEL.revisar)}))`;
    return [!i.base.length ? papel : `IF(${base}=0,${texto(PAPEL.fuera)},IF(${base}=0.5,IF(${si},${texto(PAPEL.dudaSi)},IF(${no},${texto(PAPEL.dudaNo)},${texto(PAPEL.revisar)})),${papel}))`];
  }
  const usa = [i.num, ...(i.tipo === "razon" ? [i.den] : [])].map(celda), o = (t) => `OR(${usa.map((x) => `${x}=${texto(t)}`).join(",")})`;
  return usa.map((x) => `IF(${i.base.length ? `OR(${base}=0,${o(NO_CORRESPONDE)})` : o(NO_CORRESPONDE)},${texto(PAPEL.fuera)},IF(${i.base.length ? `OR(${base}=0.5,${o("")})` : o("")},${texto(PAPEL.revisar)},${x}))`);
}
/** El mismo resultado, calculado aquí, para que la hoja lo muestre sin recalcular. */
function valores(e, i, r) {
  const p = papel(e, r, i);
  if (p === "valor") return [i.num, ...(i.tipo === "razon" ? [i.den] : [])].map((id) => valorDe(e, r, id).x);
  const s = porCondiciones(i) && p === "revisar" && entra(e, r, i) === null ? suma(e, r, i) : null, t = s === null ? PAPEL[p] : s ? PAPEL.dudaSi : PAPEL.dudaNo;
  return i.tipo === "razon" ? [t, t] : [t];
}
const columnasDe = (i) => (i.tipo === "razon" ? [i.id, `${i.id}_divisor`] : [i.id]);

/** Una hoja por grupo repetido, con una fila por integrante de los registros que se cuentan. [{ grupo, nombre, preguntas, filas }] */
function hojasDeAdentro(e, registros, codigo, T, oculta) { // sin códigos tampoco va una fecha de nacimiento: serviría para reconocer a la persona
  const suyos = registros.filter((r) => !r.apartado && r.codigo).flatMap((r) => [r, ...new Set(Object.values(r.aportes ?? {}))].flatMap((o) => respuestasDeAdentro(e, o).map((t) => ({ r, t }))));
  return repeticionesDe(e).flatMap((g) => {
    const l = suyos.filter((x) => x.t.grupo === g); if (!l.length) return [];
    const preguntas = g.preguntas.filter((p) => l.some((x) => x.t.preguntas.includes(p))), de = (x, f, p) => f[x.t.preguntas.indexOf(p)];
    return [{ grupo: g, nombre: `por_${g.id}`.slice(0, 31), preguntas, filas: [["caso", "medicion", nombreRepeticion(g), ...preguntas.map((p) => p.id), ...preguntas.map((p) => `original_${p.id}`)],
      ...l.flatMap((x) => x.t.filas.map((f, k) => [codigo(x.r), nombreMedicion(x.r.medicion), k + 1, ...preguntas.map((p) => { const y = de(x, f, p); return !y ? "" : y.estado === "noCorresponde" ? NO_CORRESPONDE : p.clase === "entero" && y.texto !== "" && Number.isFinite(Number(y.texto)) ? Number(y.texto) : y.texto; }), ...preguntas.map((p) => (p.nace && oculta ? "" : T(de(x, f, p)?.crudo ?? "")))]))] }];
  });
}
/** El resumen de un registro, contado o sumado en la hoja de sus integrantes. Con varias opciones por condición, una cuenta por combinación. */
function resumenX(e, v, h, k) {
  const n = h.filas.length, col = (j) => `${h.nombre}!$${letra(j)}$2:$${letra(j)}$${n}`, de = (id) => col(3 + h.preguntas.findIndex((p) => p.id === id)), suyo = `${col(0)},$A${k + 2},${col(1)},$B${k + 2}`;
  if (v.resume.que === "suma") return `SUMIFS(${de(v.resume.de)},${suyo})`;
  const d = interior(h.grupo), partes = v.resume.si.map((c) => (c.vals ? variableDe(d, c.v).opciones.filter((o) => c.vals.includes(o.valor)).map((o) => `${de(c.v)},${criterio(o.rotulo)}`) : [`${de(c.v)},"${c.op}${c.n}"`]));
  return partes.reduce((l, p) => l.flatMap((x) => p.map((y) => `${x},${y}`)), [suyo]).map((x) => `COUNTIFS(${x})`).join("+");
}

/** Una hoja por base relacionada, con una fila por caso. El código es el mismo que lleva la hoja base, para poder unirlas. */
function hojasDeBases(e, orden, T, oculta, casos) {
  return ordenadas(e).map(({ base: b, orden: o, variables: vs }) => {
    const v = variableDe(e, b.liga), codigo = v.clase === "codigo" ? escribeLiga(e, orden, v, oculta, casos) : (c) => c, filas = o.registros.filter((r) => !r.apartado).map((r) => [codigo(r.codigo) || "Sin código", ...vs.map((x) => { const y = r.valores[x.id] ?? null; return esFecha(x) ? { v: y ?? "", estilo: "fecha" } : x.clase === "entero" ? y ?? "" : mostrar(x, y, "; "); }), T(r.fuente.nombre), ...vs.map((x) => T(r.crudo[x.id] ?? ""))]);
    if (oculta) filas.sort((x, y) => (x[0] < y[0] ? -1 : 1)); // el orden del archivo original diría cuál es cada caso
    return { nombre: `con_${b.id}`.slice(0, 31), filas: [[v === identificacion(e) ? "caso" : b.liga, ...vs.map((x) => x.id), "fuente", ...vs.map((x) => `original_${x.id}`)], ...filas] };
  });
}
/** @param opciones { sinCodigos, semilla } */
export function expediente(e, orden, { sinCodigos = true, semilla = "" } = {}) {
  const id = identificacion(e), ms = medicionesConDatos(e), { varios } = e, casos = claveDeCasos(e, orden, semilla), rev = revision(e, orden), inds = completos(e), vista = (i) => conIndicador(e, i.id);
  const codigo = (r) => (sinCodigos ? casos.get(r.codigo ?? `?${r.id}`) : r.codigo ?? "");
  const T = retirador(e, orden, sinCodigos ? casos : null); // todo texto que llegó de afuera o escribió una persona pasa por aquí
  const f = e.fijada, usan = enRegistro(e).filter((v) => v !== id), preguntas = usan.filter((v) => v.clase !== "calculada" && !v.base), enlaces = new Map(usan.filter((v) => v.clase === "codigo").map((v) => [v.id, clavesDeEnlace(e, orden, v, sinCodigos)])), confirmados = (b) => [...new Set(orden.registros.filter((r) => r.relacion?.[b.id] === null && r.valores[b.liga] && e.sueltos?.[claveSuelto(b, r.valores[b.liga])]).map((r) => r.valores[b.liga]))], hayGrupo = e.padron.some((x) => x.grupo);

  const ficha = [["Campo", "Contenido"], ["Estudio", e.nombre], ["Registro", e.uno], ["Cruces", usan.filter((v) => v.cruce).map(nombreVariable).concat(hayGrupo ? ["Grupo"] : []).join(", ") || "Ninguno"],
    ["Constancia de la definición", f ? `${f.fecha}, ${f.autor}, ${f.conDatos ? "con datos ya cargados" : "antes de cargar datos"}` : "No se fijó"],
    ...MEDICIONES.filter((m) => periodoDe(e, m.id)).map((m) => [`Fecha, ${m.nombre.toLowerCase()}`, T(periodoDe(e, m.id))]),
    ...e.fuentes.map((x) => [`Fuente, ${nombreMedicion(x.medicion).toLowerCase()}`, `${T(x.nombre)}: ${x.filas.length} registros, cargada el ${x.cargada}${fijosEnTexto(e, x).map((y) => `. ${y}, igual en todo el archivo`).join("")}${reconstruida(x) ? `. ${OBTENCION.find(([o]) => o === x.origen)[1]}` : ""}${x.pesos ? `. Trae pesos de muestreo en "${x.pesos}", que ${e.ponderar && tienePesos(x) ? "se usan en las cifras" : "no se usan"}` : ""}`]),
    ...basesDe(e).flatMap((b) => { const u = uniones(e, orden).find((x) => x.base.id === b.id); return [[`Base relacionada, ${T(b.nombre)}`, `${u.casos} ${T(b.varios)}, por ${nombreVariable(variableDe(e, b.liga))}. ${u.unidos} de ${u.registros} ${varios} encuentran su ${T(b.uno)}`], ...b.fuentes.map((x) => [`Fuente, ${T(b.nombre)}`, `${T(x.nombre)}: ${x.filas.length} registros, cargada el ${x.cargada}`])]; }),
    ...inds.flatMap((i) => {
      const w = vista(i), t = (x) => cifraEnTexto(i, x), cambios = cambiosDesdeFijada(w);
      return [["", ""], ["Indicador", nombreIndicador(i)], ["Origen de la definición", i.origen], ["Cuenta", cuenta(w)], ["Unidad", i.tipo === "porcentaje" ? `Porcentaje de ${varios}` : i.tipo === "conteo" ? `Número de ${unidadDe(e, i)}${sinRepetir(i) ? ", sin repetir" : ""}` : esPct(i) ? "Porcentaje" : unidadDe(e, i) || "Sin unidad"], ["Meta", metaEnTexto(e, i) || "Sin meta"],
        ...(cambios.length ? [["Cambios desde que se fijó", cambios.join(", ")]] : []),
        ...ms.flatMap((m) => {
          const r = calcular(w, orden, m.id), c = contraFijada(w, m.id), sin = noAportan(w, orden, m.id), solos = sinSuPareja(w, orden, m.id);
          const cuantos = r.pesada ? `con pesos de muestreo, ${r.conDato} ${varios} con dato${r.sinPeso ? ` y ${r.sinPeso} sin peso, que no entran` : ""}` : sinRepetir(i) ? `sin repetir, en ${r.conDato} ${varios} con dato` : i.tipo === "porcentaje" ? `${r.si} de ${r.conDato} ${varios} con dato` : `${r.conDato} ${varios} con dato`;
          return [[m.nombre, r.total ? `${t(r.cifra)}, ${cuantos}${r.pendientes ? `. Con ${loQueFalta(r)}, ${r.minimo === null || r.maximo === null ? "la cifra no se puede acotar" : `${seAcumula(i) ? "el total" : "la cifra"} quedaría entre ${t(r.minimo)} y ${t(r.maximo)}`}` : ""}` : "Sin datos"],
            ...(solos.length ? [[`${m.nombre}, sin registro en la otra fuente`, `${solos.map((x) => `${T(x.fuente.nombre)}: ${x.registros}, sin ${x.faltan.map(nombreVariable).join(", ")}`).join(". ")}. Cuentan en el rango como sin dato`]] : []),
            ...(sin.length ? [[`${m.nombre}, fuentes que no entran`, sin.map((x) => `${T(x.fuente.nombre)}: no trae ${x.faltan.map(nombreVariable).join(", ")}`).join(". ")]] : []), ...(c ? [[`${m.nombre}, con la definición fijada`, t(c.cifra)]] : [])];
        })];
    })];

  // Las fórmulas leen la hoja base: si allí cambia una respuesta, Excel vuelve a calcular cada columna y la cifra
  const pesan = ms.some((m) => ponderada(e, m.id)), peso = pesador(e), cab = ["caso", "medicion", ...(hayGrupo ? ["grupo"] : []), ...usan.map((v) => v.id), ...inds.flatMap(columnasDe), "fuente", "estado", ...(pesan ? ["peso_muestral"] : []), ...preguntas.map((v) => `original_${v.id}`)], antes = hayGrupo ? 3 : 2;
  const L = (k) => letra(k), colVar = (v) => antes + usan.findIndex((x) => x.id === v), colInd = (i) => antes + usan.length + inds.slice(0, inds.indexOf(i)).reduce((n, x) => n + columnasDe(x).length, 0); // por posición: un nombre de un estudio anterior puede repetirse
  // Sin códigos, las filas van por número de caso: en el orden del archivo original, la posición diría cuál es cada una
  const filas = sinCodigos ? orden.registros.map((r) => [r, codigo(r)]).sort(([a, x], [b, y]) => ms.findIndex((m) => m.id === a.medicion) - ms.findIndex((m) => m.id === b.medicion) || (x < y ? -1 : x > y ? 1 : 0)).map(([r]) => r) : orden.registros;
  const adentro = hojasDeAdentro(e, filas, codigo, T, sinCodigos), conCuenta = (h) => h.filas.length * orden.registros.length < 2e7; // con más filas, Excel tardaría demasiado en abrir: va el valor
  const base = [cab, ...filas.map((r, k) => {
    const celda = (v) => `$${v === id.id ? "A" : L(colVar(v))}${k + 2}`;
    const dato = (v) => { if (r.apartado) return r.valores[v.id] ?? null; const d = valorDe(e, r, v.id); return d.estado === "no" ? NO_CORRESPONDE : d.estado === "dato" ? d.x : null; };
    return [codigo(r), nombreMedicion(r.medicion), ...(hayGrupo ? [r.grupo ?? ""] : []),
      ...usan.map((v) => { const x = dato(v), h = v.resume && !r.apartado && r.codigo && typeof x === "number" && adentro.find((y) => y.grupo.id === v.resume.grupo);
        if (h && conCuenta(h) && !v.resume.si?.some((c) => variableDe(interior(h.grupo), c.v).clase === "multiple") && resumenDeFila(e, v, origenDe(r, v.id))?.valor === x) return { f: resumenX(e, v, h, k), v: x }; // si cambia la respuesta de un integrante, Excel vuelve a contar
        if (enlaces.has(v.id)) return enlaces.get(v.id)(x);
        if (v.clase !== "calculada") return x === NO_CORRESPONDE ? x : esFecha(v) ? { v: x ?? "", estilo: "fecha" } : v.clase === "entero" ? x ?? "" : mostrar(v, x, "; ");
        const [a, b] = esConteo(v) || esTotal(v) ? [] : [celda(v.a), conFijo(v) ? v.b : celda(v.b)], op = { div: "/", por: "*", mas: "+", menos: "-" }[v.op], cuentan = esConteo(v) && v.cuentan.map((c) => condicionX(e, c, celda));
        const abre = condicionesDe(e, v).map((c) => condicionX(e, c, celda)), f = cuentan ? `IF(OR(${cuentan.map((x) => `${x}=0.5`).join(",")}),"",${cuentan.join("+")})` : esTotal(v) ? ((l) => `IF(OR(${l.map((x) => `${x}=""`).join(",")}),"",IF(AND(${l.map((x) => `${x}=${texto(NO_CORRESPONDE)}`).join(",")}),${texto(NO_CORRESPONDE)},${totalEnHoja(e, v, l)}))`)(v.suman.map(celda)) : esTiempo(v) ? `IF(OR(${a}=${texto(NO_CORRESPONDE)},${b}=${texto(NO_CORRESPONDE)}),${texto(NO_CORRESPONDE)},IF(OR(${a}="",${b}="",${b}<${a}),"",${v.op === "dias" ? `${b}-${a}` : v.op === "semanas" ? `INT((${b}-${a})/7)` : `DATEDIF(${a},${b},"${v.op === "meses" ? "m" : "y"}")`}))` : conFijo(v) ? `IF(${a}=${texto(NO_CORRESPONDE)},${texto(NO_CORRESPONDE)},IF(${a}="","",${a}${op}${b}))` : `IF(OR(${a}=${texto(NO_CORRESPONDE)},${b}=${texto(NO_CORRESPONDE)}),${texto(NO_CORRESPONDE)},IF(OR(${a}="",${b}=""${v.op === "div" ? `,${b}=0` : ""}),"",${a}${op}${b}))`;
        return { f: abre.length ? `IF(MIN(${abre.join(",")})=0,${texto(NO_CORRESPONDE)},IF(MIN(${abre.join(",")})<1,"",${f}))` : f, v: x ?? "" }; }),
      ...inds.flatMap((i) => { const n = columnasDe(i); if (r.apartado) return n.map(() => (r.unido ? "Unido" : "Repetido")); if (!aportaRegistro(e, r, i)) return n.map(() => "La fuente no lo trae"); if (peso(r) === null && !sinRepetir(i)) return n.map(() => SIN_PESO); if (!r.codigo) return n.map(() => PAPEL.revisar);
        // en un conteo sin repetir, un código que no está en su base queda en duda, salvo que alguien lo haya confirmado
        const sinQuien = (liga) => { const x = celda(liga), b = basesDe(e).find((y) => y.liga === liga); if (!b || variableDe(e, liga).clase !== "codigo") return `${x}=""`; const hoja = `con_${b.id}`.slice(0, 31), van = confirmados(b); return `OR(${x}="",${van.length ? "AND(" : ""}COUNTIF('${hoja}'!$A:$A,${x})=0${van.map((c) => `,${x}<>${texto(escribeLiga(e, orden, variableDe(e, b.liga), sinCodigos, casos)(c))}`).join("")}${van.length ? ")" : ""})`; };
        const v = valores(e, i, r); return formulas(e, i, celda, sinQuien).map((x, j) => ({ f: x, v: v[j] })); }),
      [r, ...new Set(r.apartado ? [] : Object.values(r.aportes ?? {}))].map((x) => T(x.fuente.nombre)).join(" y "), ESTADO_REGISTRO[estadoRegistro(r)], ...(pesan ? [peso(r) ?? ""] : []), ...preguntas.map((v) => { if (sinCodigos && enlaces.has(v.id)) return ""; const o = r.apartado ? r : origenDe(r, v.id); return !o.fuente.columnas[v.id] && trae(o.fuente, v.id) ? "Igual en todo el archivo" : T(o.crudo[v.id]); })];
  })];

  const puntuadas = new Set(usan.filter(esTotal).flatMap((v) => v.suman).filter((x) => conOpciones(variableDe(e, x))));
  const libro = [["Variable", "Pregunta", "Valores", "Uso"], ["caso", sinCodigos ? "Número asignado para la entrega" : id.pregunta, sinCodigos ? "C, guion y número" : reglaDe(id), "Identificación"], ["medicion", "", e.continuo ? nombreMedicion("registro") : "Línea base, Seguimiento, Cierre", e.continuo ? "Un solo registro, sin mediciones separadas" : "Comparación"], ...(hayGrupo ? [["grupo", "Asignado en el padrón", [...new Set(e.padron.map((x) => x.grupo).filter(Boolean))].join(", "), "Comparación"]] : []),
    ...usan.map((v) => [v.id, enunciado(e, v), `${v.opciones ? `${v.clase === "multiple" ? "Una o varias, separadas por punto y coma: " : ""}${v.opciones.map((o) => `${o.rotulo}${puntuadas.has(v.id) && typeof o.puntos === "number" ? ` (${o.puntos})` : ""}`).join(", ")}${puntuadas.has(v.id) ? ". Entre paréntesis, los puntos" : ""}` : esConteo(v) ? `Cuántas se cumplen: ${v.cuentan.map((c) => `${nombreVariable(variableDe(e, c.v))}, ${respuesta(e, c)}`).join("; ")}` : esTotal(v) ? `${v.media ? "Promedio" : "Suma"} de ${enLista(v.suman.map((x) => `${nombreVariable(variableDe(e, x))}${pesoDe(v, x) === 1 ? "" : ` (peso ${pesoDe(v, x)})`}`))}` : esTiempo(v) ? `${mayuscula(TIEMPO_EN_TEXTO[v.op])} de ${nombreVariable(variableDe(e, v.a))} a ${nombreVariable(variableDe(e, v.b))}` : v.clase === "calculada" ? `${nombreVariable(variableDe(e, v.a))} ${{ div: "entre", por: "por", mas: "más", menos: "menos" }[v.op]} ${conFijo(v) ? v.b : nombreVariable(variableDe(e, v.b))}` : reglaDe(v)}${condicionesDe(e, v).length ? `. ${NO_CORRESPONDE} si no se debía preguntar` : ""}`, usoDe(e, v)]),
    ...inds.flatMap((i) => columnasDe(i).map((c, k) => [c, nombreIndicador(i), i.tipo === "porcentaje" ? Object.values(PAPEL).join(", ") : `${k ? "Valor del divisor" : "Valor que entra a la cuenta"}, ${PAPEL.fuera} o ${PAPEL.revisar}`, "Resultado del registro en el indicador"])),
    ["fuente", "", "", "Origen del registro"], ["estado", "", Object.values(ESTADO_REGISTRO).join(", "), "Solo suma lo que está en el estándar"], ...(pesan ? [["peso_muestral", "Peso de muestreo", "Cuánto pesa el registro en las cifras. Vacío si la fuente no lo trae: ese registro no entra", "Cálculo"]] : []), ["original_", "", "Valor como llegó. Los datos personales retirados se señalan entre corchetes", "Verificación"]];

  for (const h of adentro) libro.push(["", "", "", ""], ...h.preguntas.map((p) => [p.id, enunciado(e, p), p.opciones ? p.opciones.map((o) => o.rotulo).join(", ") : reglaDe(p), `Hoja ${h.nombre}, una fila por ${nombreRepeticion(h.grupo)}`]), ...usan.filter((v) => v.resume?.grupo === h.grupo.id).map((v) => [v.id, resumenEnTexto(e, v), "", "Se calcula con esa hoja si la fuente trae a cada uno"]));
  if (vigentes(e).length) libro.push(["", "", "", ""], ...vigentes(e).map((r) => [enRegla(r).join(", "), "Regla de coherencia", reglaEnTexto(e, r), "Un registro que no la cumple queda por revisar"]));
  const decisiones = [["Tipo", "Fuente", "Variable", "Como llegó", "En el estándar", "Registros", "Autor", "Fecha", "Motivo"],
    ...[...rev.resueltas, ...rev.pendientes].map((l) => { const oculto = sinCodigos && (l.variable === id || l.variable.clase === "codigo"); return ["Valor", T(l.fuente.nombre), l.variable.id, oculto ? "Código retirado" : sinCodigos && l.variable.nace ? "Fecha de nacimiento retirada" : T(l.crudo) || "En blanco", l.decision ? (l.decision.valor === null ? "Sin dato" : oculto ? "Código corregido" : mostrar(l.variable, l.decision.valor)) : "Por revisar", l.registros.length, l.decision?.autor ?? "", l.decision?.fecha ?? "", oculto ? "" : T(l.decision?.motivo)]; }),
    ...[...rev.elegidos, ...rev.repetidos].map((x) => ["Repetido", x.registros.map((r) => T(r.fuente.nombre)).join(", "), "caso", codigo(x.registros[0]), x.decision ? `Se usa el de ${T(x.registros.find((r) => r.id === x.decision.registro).fuente.nombre)}` : "Por revisar", x.registros.length, x.decision?.autor ?? "", x.decision?.fecha ?? "", T(x.decision?.motivo)]),
    ...[...rev.revisados, ...rev.sueltos].map((x) => ["Sin encontrar", T(x.base.nombre), x.base.liga, sinCodigos && variableDe(e, x.base.liga).clase === "codigo" ? "Código retirado" : T(x.codigo), x.decision ? "No está en la base" : "Por revisar", x.registros.length, x.decision?.autor ?? "", x.decision?.fecha ?? "", T(x.decision?.motivo)]),
    ...[...rev.mantenidas, ...rev.contradicciones].map((x) => ["Coherencia", T(x.registro.fuente.nombre), enRegla(x.regla).join(", "), `${codigo(x.registro)}: ${enRegla(x.regla).map((v) => mostrar(variableDe(e, v), x.registro.valores[v])).join(" y ")}`, x.decision ? "Las dos respuestas son correctas" : "Por revisar", 1, x.decision?.autor ?? "", x.decision?.fecha ?? "", T(x.decision?.motivo)])];

  const n = base.length, col = (k) => { const l = L(k); return `base!$${l}$2:$${l}$${n}`; }, calculo = [["Paso", ...ms.map((m) => m.nombre)]], desde = new Map(); // en qué fila empieza cada indicador
  for (const i of inds) {
    const rs = ms.map((m) => calcular(vista(i), orden, m.id)), fila = (rotulo, g) => { calculo.push([rotulo, ...ms.map((m, k) => g(m, letra(k + 1), rs[k]))]); return calculo.length; }, k = colInd(i);
    const cuantos = (m, t, c = k) => `COUNTIFS(${col(1)},${criterio(m.nombre)},${col(c)},${t})`, F = (formula, v) => ({ f: formula, v });
    calculo.push([""], [nombreIndicador(i)]); desde.set(i, calculo.length);
    // Con pesos, la cifra sale de sumas de pesos y no de la cuenta de casos, que va antes
    const kp = antes + usan.length + inds.reduce((s, x) => s + columnasDe(x).length, 0) + 2, pesos = (m, t, c = k) => `SUMIFS(${col(kp)},${col(1)},${criterio(m.nombre)},${col(c)},${t})`, porPeso = (m, c) => `SUMPRODUCT(--(${col(1)}=${texto(m.nombre)}),${col(kp)},${col(c)})`;
    if (sinRepetir(i)) { // cada caso suma uno repartido entre sus filas
      const c = i.distintos === id.id ? 0 : colVar(i.distintos), cuantas = rs.map((r, j) => base.slice(1).filter((x) => x[1] === ms[j].nombre && x[k]?.v === PAPEL.suma).length), mismo = `COUNTIFS(${col(1)},${col(1)},${col(k)},${col(k)},${col(c)},${col(c)}&"")`;
      const s = fila(`${varios} que suman`, (m) => F(cuantos(m, criterio(PAPEL.suma)), cuantas[ms.indexOf(m)]));
      fila(`${varios} con dato`, (m, _, r) => F(["suma", "no"].map((t) => cuantos(m, criterio(PAPEL[t]))).join("+"), r.conDato)); fila(`${varios} por revisar o sin dato`, (m, _, r) => F(["revisar", "dudaSi", "dudaNo"].map((t) => cuantos(m, criterio(PAPEL[t]))).join("+"), r.pendientes));
      fila(`Cifra, en ${unidadDe(e, i)}, sin repetir`, (m, l, r) => (n > 2500 || r.cifra === null ? r.cifra ?? "" : F(`IF(${l}${s}=0,"",SUMPRODUCT((${col(1)}=${texto(m.nombre)})*(${col(k)}=${texto(PAPEL.suma)})/${mismo}))`, r.cifra))); fila("Cifra mínima", (_, l, r) => r.minimo ?? ""); fila("Cifra máxima", (_, l, r) => r.maximo ?? "");
      continue;
    }
    if (pesan && porCondiciones(i)) {
      const w = (m, t) => pesos(m, criterio(PAPEL[t])), n = (m, t) => cuantos(m, criterio(PAPEL[t]));
      fila(`${varios} con dato, sin ponderar`, (m, _, r) => F(`${n(m, "suma")}+${n(m, "no")}`, r.conDato)); fila(`${varios} por revisar o sin dato`, (m, _, r) => F(["revisar", "dudaSi", "dudaNo"].map((t) => n(m, t)).join("+"), r.pendientes));
      const s = fila("Suma de pesos de los que cumplen", (m, _, r) => F(w(m, "suma"), r.pesada?.si ?? r.si)), d = fila("Suma de pesos de los que tienen dato", (m, _, r) => F(`${w(m, "suma")}+${w(m, "no")}`, r.pesada?.conDato ?? r.conDato));
      if (i.tipo === "conteo") {
        fila(`Cifra, en ${varios}`, (_, c, r) => F(`IF(${c}${d}=0,"",${c}${s})`, r.cifra)); fila("Cifra mínima", (_, c, r) => F(`${c}${s}`, r.minimo)); fila("Cifra máxima", (m, c, r) => F(`${c}${s}+${w(m, "revisar")}+${w(m, "dudaSi")}`, r.maximo));
        continue;
      }
      fila("Cifra, en porcentaje", (_, c, r) => F(`IF(${c}${d}=0,"",${c}${s}/${c}${d}*100)`, r.cifra));
      fila("Cifra mínima", (m, c, r) => { const z = `(${c}${d}+${w(m, "revisar")}+${w(m, "dudaNo")})`; return F(`IF(${z}=0,"",${c}${s}/${z}*100)`, r.minimo); });
      fila("Cifra máxima", (m, c, r) => { const x = `${w(m, "revisar")}+${w(m, "dudaSi")}`; return F(`IF(${c}${d}+${x}=0,"",(${c}${s}+${x})/(${c}${d}+${x})*100)`, r.maximo); });
      continue;
    }
    if (pesan && !i.mediana) {
      const casos = '">-1E+300"'; fila(`${varios} con dato, sin ponderar`, (m, _, r) => F(cuantos(m, casos), r.conDato)); fila(`${varios} por revisar o sin dato`, (m, _, r) => F(cuantos(m, criterio(PAPEL.revisar)), r.pendientes));
      const a = fila(`Suma de peso por ${nombreVariable(variableDe(e, i.num))}`, (m, _, r) => F(porPeso(m, k), r.totales?.[0] ?? 0)), d = fila(i.tipo === "razon" ? `Suma de peso por ${nombreVariable(variableDe(e, i.den))}` : "Suma de pesos de los que tienen dato", (m, _, r) => F(i.tipo === "razon" ? porPeso(m, k + 1) : pesos(m, casos), r.totales?.[1] ?? 0));
      fila(`Cifra${esPct(i) ? ", en porcentaje" : unidadDe(e, i) ? `, en ${unidadDe(e, i)}` : ""}`, (_, c, r) => F(i.tipo === "suma" ? `IF(${c}${d}=0,"",${c}${a})` : `IF(${c}${d}=0,"",${c}${a}/${c}${d}${esPct(i) ? "*100" : ""})`, r.cifra));
      fila("Cifra mínima", (_, c, r) => r.minimo ?? "No se puede acotar"); fila("Cifra máxima", (_, c, r) => r.maximo ?? "No se puede acotar");
      continue;
    }
    if (porCondiciones(i)) {
      const w = (m, t) => cuantos(m, criterio(PAPEL[t])), s = fila(`${varios} que suman`, (m, _, r) => F(w(m, "suma"), r.si)), d = fila(`${varios} con dato`, (m, _, r) => F(`${w(m, "suma")}+${w(m, "no")}`, r.conDato)), p = fila(`${varios} por revisar o sin dato`, (m, _, r) => F(["revisar", "dudaSi", "dudaNo"].map((t) => w(m, t)).join("+"), r.pendientes));
      if (i.tipo === "conteo") {
        fila(`Cifra, en ${varios}`, (_, c, r) => F(`IF(${c}${d}=0,"",${c}${s})`, r.cifra)); fila("Cifra mínima", (_, c, r) => F(`${c}${s}`, r.minimo)); fila("Cifra máxima", (m, c, r) => F(`${c}${s}+${c}${p}-${w(m, "dudaNo")}`, r.maximo));
        continue;
      }
      fila("Cifra, en porcentaje", (_, c, r) => F(`IF(${c}${d}=0,"",${c}${s}/${c}${d}*100)`, r.cifra));
      fila("Cifra mínima", (m, c, r) => F(`IF(${c}${d}+${c}${p}-${w(m, "dudaSi")}=0,"",${c}${s}/(${c}${d}+${c}${p}-${w(m, "dudaSi")})*100)`, r.minimo));
      fila("Cifra máxima", (m, c, r) => F(`IF(${c}${d}+${c}${p}-${w(m, "dudaNo")}=0,"",(${c}${s}+${c}${p}-${w(m, "dudaNo")})/(${c}${d}+${c}${p}-${w(m, "dudaNo")})*100)`, r.maximo));
    } else if (i.mediana) {
      const h = fila(`${varios} con dato`, (m, _, r) => F(cuantos(m, '">-1E+300"'), r.conDato)); fila(`${varios} por revisar o sin dato`, (m, _, r) => F(cuantos(m, criterio(PAPEL.revisar)), r.pendientes));
      fila(`Cifra, mediana${pesan ? " con pesos de muestreo" : ""}${unidadDe(e, i) ? ` en ${unidadDe(e, i)}` : ""}`, (m, c, r) => (pesan ? r.cifra ?? "" : { ...F(`IF(${c}${h}=0,"",MEDIAN(IF(${col(1)}=${texto(m.nombre)},IF(ISNUMBER(${col(k)}),${col(k)}))))`, r.cifra), matriz: true }));
      fila("Cifra mínima", (_, c, r) => r.minimo ?? "No se puede acotar"); fila("Cifra máxima", (_, c, r) => r.maximo ?? "No se puede acotar");
    } else {
      const total = (m, c) => `SUMIFS(${col(c)},${col(1)},${criterio(m.nombre)})`, a = fila(`Total de ${nombreVariable(variableDe(e, i.num))}`, (m, _, r) => F(total(m, k), r.totales?.[0] ?? 0));
      const d = i.tipo === "razon" ? fila(`Total de ${nombreVariable(variableDe(e, i.den))}`, (m, _, r) => F(total(m, k + 1), r.totales?.[1] ?? 0)) : 0, h = fila(`${varios} con dato`, (m, _, r) => F(cuantos(m, '">-1E+300"'), r.conDato));
      fila(`${varios} por revisar o sin dato`, (m, _, r) => F(cuantos(m, criterio(PAPEL.revisar)), r.pendientes));
      fila(`Cifra${esPct(i) ? ", en porcentaje" : unidadDe(e, i) ? `, en ${unidadDe(e, i)}` : ""}`, (_, c, r) => F(i.tipo === "suma" ? `IF(${c}${h}=0,"",${c}${a})` : `IF(${c}${d || h}=0,"",${c}${a}/${c}${d || h}${esPct(i) ? "*100" : ""})`, r.cifra));
      fila("Cifra mínima", (_, c, r) => r.minimo ?? "No se puede acotar"); fila("Cifra máxima", (_, c, r) => r.maximo ?? "No se puede acotar");
    }
  }

  // El tablero lee de aquí. Con varias mediciones, sus metas van además al final, para la línea de los gráficos
  const hasta = (i) => desde.get(inds[inds.indexOf(i) + 1]) ?? calculo.length, filaDe = (i, como) => calculo.findIndex((f, r) => r >= desde.get(i) && r < hasta(i) && como.test(f[0])) + 1, // sin unidad, el rótulo es solo "Cifra"
    lugares = new Map(inds.map((i) => [i, { cifra: filaDe(i, /^Cifra(, |$)/), minimo: filaDe(i, /^Cifra mínima/), maximo: filaDe(i, /^Cifra máxima/), conDato: filaDe(i, / con dato(, sin ponderar)?$/), pendientes: filaDe(i, / por revisar o sin dato$/) }])), conMeta = inds.filter(hayMeta), enMetas = calculo.length + 3;
  const panel = inds.length && ms.length ? hojasDeTablero(e, orden, ms, inds, vista, { col, filas: n, medicion: 1, estado: cab.indexOf("estado"), peso: pesan ? cab.indexOf("peso_muestral") : null, de: colVar, columnaDe: colInd, casoDe: (i) => (i.distintos === id.id ? 0 : colVar(i.distintos)), calculo: (i) => lugares.get(i), metaEnCalculo: (i) => enMetas + conMeta.indexOf(i), PAPEL }) : null;
  if (panel && ms.length > 1 && conMeta.length) calculo.push([""], ["Metas, desde el tablero"], ...panel.metas.map(([i, c]) => [nombreIndicador(i), ...ms.map(() => ({ f: `IF(${c}="","",${c})`, v: i.meta }))]));

  const efecto = [["Indicador", "Medición", "Decisión", "Fuente", "Valor elegido", "Registros", "Cifra", "Cifra con otra respuesta, mínima", "Cifra con otra respuesta, máxima"],
    ...inds.flatMap((i) => ms.flatMap((m) => { const w = vista(i), r = calcular(w, orden, m.id); return efectos(w, orden, m.id).map((x) => [nombreIndicador(i), m.nombre, x.tipo === "repetido" && sinCodigos ? `${codigo(orden.grupos.get(x.clave)[0])}, repetido` : T(x.nombre), T(x.fuente), T(x.elegido), x.registros, redondear(r.cifra, 4), x.minimo === null ? "" : redondear(x.minimo, 4), x.maximo === null ? "" : redondear(x.maximo, 4)]); }))];

  const deFuentes = inds.flatMap((i) => ms.flatMap((m) => efectoFuentes(vista(i), orden, m.id).map((x) => [nombreIndicador(i), m.nombre, T(x.fuente.nombre), x.propia.conDato, x.propia.cifra === null ? "" : redondear(x.propia.cifra, 4), x.sin.cifra === null ? "" : redondear(x.sin.cifra, 4), x.mueve === null ? "" : redondear(x.mueve, 4)])));
  const solas = hojaDePreguntas(e, orden, ms, { col, medicion: 1, estado: cab.indexOf("estado"), peso: pesan ? cab.indexOf("peso_muestral") : null, de: colVar, noCorresponde: NO_CORRESPONDE }); // sin indicadores, son todos los resultados
  const hojas = [...(panel?.hojas ?? []), { nombre: "ficha", filas: ficha, anchos: [38, 90], ajustar: true, horizontal: true }, ...(inds.length ? [{ nombre: "calculo", filas: calculo, anchos: [44, 18, 18, 18] }] : []), ...(solas ? [solas] : []), { nombre: "base", filas: base, columnas: 1, horizontal: true }, ...adentro.map(({ nombre, filas }) => ({ nombre, filas })), ...hojasDeBases(e, orden, T, sinCodigos, casos), { nombre: "libro", filas: libro, anchos: [24, 48, 60, 44], ajustar: true, horizontal: true }, { nombre: "decisiones", filas: decisiones, anchos: [12, 30, 20, 24, 24, 12, 22, 14, 44], ajustar: true, horizontal: true }, ...(inds.length ? [{ nombre: "efecto", filas: efecto, anchos: [44, 16, 24, 30, 30, 12, 12, 32, 32], horizontal: true }] : [])];
  if (deFuentes.length) hojas.push({ nombre: "efecto_fuentes", anchos: [44, 16, 34, 16, 20, 22, 26], filas: [["Indicador", "Medición", "Fuente", `${varios} con dato`, "Cifra de la fuente sola", "Cifra sin la fuente", "Cuánto mueve la cifra"], ...deFuentes] });
  if (e.padron.length) hojas.push({ nombre: "avance", anchos: [18, 14, 14, 14, 20], filas: [["Medición", "Previstos", "Recibidos", "Faltan", "Fuera del padrón"], ...ms.map((m) => { const a = avance(e, orden, m.id); return [m.nombre, a.previstos, a.recibidos, a.faltan.length, a.fuera.length]; })] });
  if (ms.length > 1 && inds.length) hojas.push({ nombre: "comparacion", anchos: [44, 30, 100], filas: [["Indicador", `${ms[0].nombre} y ${ms.at(-1).nombre.toLowerCase()}`, "Observación"], ...inds.flatMap((i) => { const q = equivalencia(vista(i), ms[0].id, ms.at(-1).id); return [[nombreIndicador(i), { comparable: "Comparable", reservas: "Comparable con reservas", no: "No comparable" }[q.nivel]], ...q.razones.map((r) => ["", "", T(r.texto)])]; })] });
  // Los mismos casos: cuántos cambian y la cifra que darían solo ellos
  const g = gruposDe(e).length > 1 ? gruposDe(e) : [], a = ms[0], b = ms.at(-1), mismos = ms.length < 2 ? [] : inds.flatMap((i) => {
    const w = vista(i), s = equivalencia(w, a.id, b.id).nivel === "no" ? null : seguidos(w, orden, a.id, b.id); if (!s) return [];
    const cifra = (m, c) => [nombreIndicador(i), `Cifra en ${m.nombre.toLowerCase()}`, ...g.map(() => ""), c.cifra === null ? "" : redondear(c.cifra, 4)];
    return [...s.casillas.map((k) => [nombreIndicador(i), PASOS[k], ...g.map((x) => s.grupos.find((f) => f.nombre === x)?.casos[k].length ?? 0), s.total.casos[k].length]), cifra(a, s.mismos.antes), cifra(b, s.mismos.despues)];
  });
  if (mismos.length) hojas.push({ nombre: "mismos", anchos: [44, 44, 18, 18, 18], filas: [["Indicador", `${varios.charAt(0).toUpperCase()}${varios.slice(1)} en ambas mediciones`, ...g, "Total"], ...mismos] });
  // Los grupos al inicio y los casos que no llegaron a la última medición
  const quedan = ms.length > 1 ? quienesSiguen(orden, a.id, b.id) : null, unos = a && parecido(e, orden, a.id), otros = quedan && parecido(e, orden, a.id, quedan), num = (x) => (x === null ? "" : redondear(x, 4));
  if (unos) hojas.push({ nombre: "grupos", anchos: [44, 24, 34, ...unos.grupos.flatMap(() => [22, 12]), 14, 26], filas: [["Característica", "Categoría", "Casos", ...unos.grupos.flatMap((x) => [T(x.nombre), "Con dato"]), ...(unos.grupos.length === 2 ? ["Diferencia", "Diferencia estandarizada"] : [])],
    ...[[`${a.nombre}, todos`, unos], ...(otros && quedan.size && b ? [[`${a.nombre}, los que siguen en ${b.nombre.toLowerCase()}`, otros]] : [])].flatMap(([cuales, p]) => p.filas.map((x) => [x.nombre, x.categoria || (x.pct ? "" : `Promedio${x.unidad ? `, en ${x.unidad}` : ""}`), cuales, ...x.celdas.flatMap((c) => [num(c.cifra), c.n]), ...(p.grupos.length === 2 ? [num(x.diferencia), num(x.estandarizada)] : [])]))] });
  if (quedan) { const p = perdidos(e, orden, a.id, b.id), deSu = (c) => codigo(orden.registros.find((r) => r.codigo === c && r.medicion === a.id && !r.apartado)); hojas.push({ nombre: "perdidos", anchos: [24, 14, 14, 14, 20, 60], filas: [["Grupo", a.nombre, `Siguen en ${b.nombre.toLowerCase()}`, "Perdidos", "Porcentaje perdido", "Casos perdidos"], ...[...p.grupos, p.total].map((f) => [T(f.nombre), f.antes, f.siguen, f.codigos.length, num(f.tasa), f.codigos.map(deSu).join(", ")])] }); }
  const escritas = hojaDeEscritas(e, orden, filas, codigo, (r) => nombreMedicion(r.medicion), T); if (escritas) hojas.push({ ...escritas, ajustar: true, horizontal: true });
  const notas = hojaDeNotas(e, T); if (notas) hojas.push(notas);
  const informadas = hojaDeInformadas(e, orden, T); if (informadas) hojas.push(informadas);
  const fijados = hojaDeFijados(e, T); if (fijados) hojas.push(fijados);
  return hojas.map((h) => ({ ...h, cabeza: true }));
}

/** Partes del estudio de las que depende el expediente, cada una con una huella corta. */
const partes = (e) => {
  const { nombre, uno, varios, indicadores, variables, secciones, padron, fijada, fuentes, valores, repetidos, conservados, retirados, reglas, mantenidos, repeticiones, notas, ponderar } = e;
  return Object.fromEntries(Object.entries({ "el estándar": [nombre, uno, varios, indicadores, variables, fijada, ...(secciones?.length ? [secciones] : []), ...(reglas?.length ? [reglas] : []), ...(repeticiones?.length ? [repeticiones] : []), ...(ponderar ? ["pesos"] : [])], "el padrón": padron, "las fuentes": fuentes, "las decisiones": [valores, repetidos, ...(conservados?.length ? [conservados] : []), ...(retirados?.length ? [retirados] : []), ...(Object.keys(mantenidos ?? {}).length ? [mantenidos] : [])], ...((notas?.length || e.entrega?.partes?.["las notas"] || e.copia?.partes?.["las notas"]) && { "las notas": notas ?? [] }), ...((e.bases?.length || e.entrega?.partes?.["las bases relacionadas"] || e.copia?.partes?.["las bases relacionadas"]) && { "las bases relacionadas": [e.bases ?? [], e.sueltos ?? {}] }) }).map(([k, x]) => [k, mezcla(JSON.stringify(x))]));
};
/** Constancia de un expediente descargado, para saber después si sigue vigente. */
export const registrarEntrega = (e, fecha) => ({ fecha, partes: partes(e) });
const distintas = (ahora, constancia) => (constancia ? Object.keys(ahora).filter((k) => ahora[k] !== constancia.partes?.[k]) : []);
/** Qué cambió desde el último expediente. Lista vacía si nada. */
export const cambiosDesdeEntrega = (e) => distintas(partes(e), e.entrega);

// La copia del estudio en un archivo lleva además lo que no entra al expediente
const partesDeCopia = (e) => ({ ...partes(e), ...((e.fecha !== undefined || e.copia?.partes?.["la fecha del registro"]) && { "la fecha del registro": mezcla(JSON.stringify([e.fecha])) }), "las fuentes previstas": mezcla(JSON.stringify(e.pedidos ?? [])), "los textos del informe": mezcla(JSON.stringify(e.informe?.textos ?? {}) + [e.informe?.comentarios, e.informe?.matriz, e.informe?.evaluacion, e.informe?.referencias, e.informe?.recomendaciones, e.informe?.abiertas].map((x) => (x ? JSON.stringify(x) : "")).join("")), ...((e.informadas?.length || e.copia?.partes?.["las cifras informadas"]) && { "las cifras informadas": mezcla(JSON.stringify((e.informadas ?? []).map((x) => [x.id, x.fecha, x.documento]))) }), ...((e.fijados || e.copia?.partes?.["los datos fijados"]) && { "los datos fijados": mezcla(JSON.stringify(e.fijados ?? {})) }), ...((e.llaves || e.copia?.partes?.["la llave de las entregas cifradas"]) && { "la llave de las entregas cifradas": mezcla(JSON.stringify((e.llaves ?? []).map((x) => x.id))) }) });
export const registrarCopia = (e, fecha) => ({ fecha, partes: partesDeCopia(e) });
export const cambiosDesdeCopia = (e) => distintas(partesDeCopia(e), e.copia);
