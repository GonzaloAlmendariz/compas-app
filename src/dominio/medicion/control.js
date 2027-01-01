// Datos de control del formulario: identifican o verifican cada registro. Funciones puras.
//
// estudio.control = [{ id, clase, pregunta, ayuda, al: "inicio" | "antes" | "tras" | "final", de: variable si va antes o después de ella, si, ademas, abren, obligatorio, opciones, guarda: si sus respuestas entran a la base (escritas.js) }]
//   Va en la sección de la pregunta que tiene al lado. Con una condición, se pide solo a algunos: "¿Por qué no trata el agua?"
// enArchivo: cómo se llama, él o una de sus opciones, en el XLSForm del que vino. Los datos ya recogidos traen ese nombre.
// Quedan en Kobo. No son variables: no entran en ninguna cuenta y no se cargan en la base.
// "consentimiento" abre el resto del formulario. Un registro que responde "No" no se carga.
import { clave, enIdiomas, idDesde, limpio } from "../util.js";
import { sinPreguntar, bastaUna, codigosSinDato, completa, conOpciones, conSaltos, dependeDe, enFormulario, esFecha, preguntasDe, saltosDe, variableDe } from "./estandar.js";

export const CONTROLES = {
  consentimiento: { nombre: "Consentimiento", detalle: "Con \"No\", el formulario termina", tipo: "select_one", pregunta: "¿Acepta participar en el estudio?" },
  texto: { nombre: "Texto", detalle: "Respuesta abierta, observaciones o nombre de quien registra", tipo: "text", pregunta: "" },
  fecha: { nombre: "Fecha", tipo: "date", pregunta: "Fecha de la visita" },
  hora: { nombre: "Hora", tipo: "time", pregunta: "" },
  ubicacion: { nombre: "Ubicación", detalle: "Punto de GPS", tipo: "geopoint", pregunta: "Ubicación" },
  recorrido: { nombre: "Recorrido", detalle: "Línea de GPS, como un camino o un canal", tipo: "geotrace", pregunta: "" },
  area: { nombre: "Área", detalle: "Contorno de GPS, como una parcela", tipo: "geoshape", pregunta: "" },
  foto: { nombre: "Foto", tipo: "image", pregunta: "" },
  audio: { nombre: "Audio", tipo: "audio", pregunta: "" },
  video: { nombre: "Video", tipo: "video", pregunta: "" },
  archivo: { nombre: "Archivo", tipo: "file", pregunta: "" },
  barras: { nombre: "Código de barras", detalle: "También un código QR", tipo: "barcode", pregunta: "" },
  confirmacion: { nombre: "Confirmación", detalle: "Una casilla que marca quien registra", tipo: "acknowledge", pregunta: "" },
  nota: { nombre: "Nota", detalle: "Un texto que se lee, sin respuesta", tipo: "note", pregunta: "" },
};
export const controlesDe = (e, al) => (e.control ?? []).filter((c) => !al || c.al === al);
/** Las preguntas que responde una persona: sin el código ni la fecha automáticos, los cálculos, los totales, las notas ni el consentimiento. Es el único conteo de preguntas de la app. */
export const cuantasPreguntas = (e) => enFormulario(e).filter((v) => v.clase !== "calculada" && !v.resume && !sinPreguntar(v)).length + controlesDe(e).filter((c) => !["nota", "consentimiento"].includes(c.clase)).length;
export const consentimientoDe = (e) => controlesDe(e, "inicio").find((c) => c.clase === "consentimiento") ?? null;
export function controlNuevo(e, clase) {
  const usados = [...controlesDe(e), ...e.variables, ...e.indicadores].map((x) => x.id);
  return { id: idDesde(clase, usados), clase, pregunta: CONTROLES[clase].pregunta, ayuda: "", al: clase === "foto" || clase === "ubicacion" ? "final" : "inicio", obligatorio: clase === "consentimiento", ...(clase === "consentimiento" && { opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] }) };
}
/** Lo que no se escribe: lo toma el teléfono. */
export const TOMA_EL_TELEFONO = new Set(["ubicacion", "recorrido", "area", "foto", "audio", "video", "archivo", "barras"]);
/** Las que se preguntan en el formulario, que son las que pueden tener un dato de control al lado. */
export const conLugar = (e) => preguntasDe(e).filter((v) => !v.resume && !sinPreguntar(v));
/** Dónde queda: { al, de }. Si la pregunta de su lado no está entre las que van, junto a la más cercana de su sección. Si no hay, al inicio cuando ninguna va antes, o al final. @param todas las preguntas en orden @param van las que entran */
export function lugarDe(c, todas, van) {
  if (c.al !== "antes" && c.al !== "tras") return { al: c.al };
  const v = todas.find((x) => x.id === c.de); if (!v) return { al: "final" };
  if (van.has(v.id)) return { al: c.al, de: v.id };
  const l = todas.filter((x) => (x.seccion ?? null) === (v.seccion ?? null)), k = l.indexOf(v), antes = l.slice(0, k).findLast((x) => van.has(x.id)), sigue = l.slice(k + 1).find((x) => van.has(x.id));
  if (antes || sigue) return antes ? { al: "tras", de: antes.id } : { al: "antes", de: sigue.id };
  return !saltosDe(c).length && !todas.slice(0, todas.indexOf(v)).some((x) => van.has(x.id) && x.clase !== "codigo") ? { al: "inicio" } : { al: "final" };
}
/** Los datos de control en el lugar en que quedan: enSuLugar(e)("tras", "edad"). */
export function enSuLugar(e, preguntas = conLugar(e)) {
  const van = new Set(preguntas.map((v) => v.id)), l = controlesDe(e).map((c) => [c, lugarDe(c, e.variables, van)]);
  return (al, de) => l.filter(([, x]) => x.al === al && x.de === de).map(([c]) => c);
}
/** Preguntas y cálculos que pueden abrir un dato de control: lo que ya se conoce cuando se pide. Un cálculo se conoce al contestar la última pregunta de la que sale. */
export function saltosDeControl(e, c) {
  const l = e.variables.filter((v) => v.clase !== "codigo" && !esFecha(v)), x = lugarDe(c, e.variables, new Set(e.variables.map((v) => v.id))); if (x.al === "inicio") return []; if (x.al === "final") return l;
  const k = e.variables.findIndex((v) => v.id === x.de), lugar = (v, vistos = []) => { const de = vistos.includes(v) ? [] : dependeDe(e, v); return de.length ? Math.max(...de.map((id) => (variableDe(e, id) ? lugar(variableDe(e, id), [...vistos, v]) : Infinity))) : e.variables.indexOf(v); };
  return l.filter((v) => (x.al === "tras" ? lugar(v) <= k : lugar(v) < k));
}
/** Lee en orden lo que trae un formulario y dice junto a qué pregunta va cada dato de control. @param orden [{ v: variable } | { c: control, seccion: id }] @param secciones con sus condiciones. Devuelve los datos de control. */
export function ubicar(orden, secciones) {
  const de = (id) => secciones.find((s) => s.id === id), abierta = (id) => !saltosDe(de(id)).length;
  const n = (x) => x?.v.seccion ?? null, sirve = (x) => x.v && x.v.clase !== "calculada" && !x.v.resume;
  return orden.flatMap(({ c: suyo, seccion = null }, k) => {
    if (!suyo) return []; let c = suyo;
    if (!abierta(seccion) && !orden.some((x) => sirve(x) && n(x) === seccion)) { // su sección no tiene preguntas y no entra: su condición pasa al dato
      const [a, b] = [saltosDe(de(seccion)), saltosDe(c)], sola = !b.length || !a.length;
      c = sola ? conSaltos(c, a, bastaUna(de(seccion))) : bastaUna(c) || bastaUna(de(seccion)) ? { ...c, avisos: [...(c.avisos ?? []), "No se pudo leer la condición de su sección"] } : conSaltos(c, [...a, ...b]);
    }
    const antes = orden.slice(0, k).findLast(sirve), sigue = orden.slice(k + 1).find(sirve); if (c.clase === "consentimiento" || (!antes && !(seccion && n(sigue) === seccion))) return [{ ...c, al: "inicio" }];
    if (!sigue && seccion === null) return [{ ...c, al: "final" }];
    if (n(antes) === seccion) return [{ ...c, al: "tras", de: antes.v.id }]; if (sigue && n(sigue) === seccion) return [{ ...c, al: "antes", de: sigue.v.id }];
    if (abierta(n(antes))) return [{ ...c, al: "tras", de: antes.v.id }]; if (!sigue) return [{ ...c, al: "final" }]; if (abierta(n(sigue))) return [{ ...c, al: "antes", de: sigue.v.id }];
    return [{ ...c, al: "tras", de: antes.v.id, avisos: [...(c.avisos ?? []), "Queda en la sección anterior y se pide cuando ella se abre"] }];
  });
}
/** Mueve uno un lugar: pasa a otro dato de control o a la pregunta que tiene al lado. Devuelve la lista, o null si no puede. */
export function moverControl(e, id, paso) {
  const lugar = enSuLugar(e), orden = [...lugar("inicio"), ...conLugar(e).flatMap((v) => [...lugar("antes", v.id), v, ...lugar("tras", v.id)]), ...lugar("final")], c = controlesDe(e).find((x) => x.id === id), k = orden.indexOf(c), o = orden[k + paso], es = (x) => controlesDe(e).includes(x), donde = (x) => lugarDe(x, e.variables, new Set(conLugar(e).map((v) => v.id)));
  const mio = donde(c), borde = paso > 0 ? "final" : "inicio", con = (l) => { const { al: _, de: __, ...y } = c; return { ...y, ...l }; };
  if (c.clase === "consentimiento" && paso > 0 && (!o || !es(o) || donde(o).al !== "inicio")) return null; // va antes de las preguntas
  if (!o) return mio.al === borde ? null : [...controlesDe(e).filter((x) => x !== c), con({ al: borde })];
  if (!es(o)) { const l = paso > 0 ? { al: "tras", de: o.id } : { al: "antes", de: o.id }, y = con(l), van = new Set(saltosDeControl(e, y).map((v) => v.id)); return saltosDe(y).every((s) => van.has(s.v)) ? (paso > 0 ? [y, ...controlesDe(e).filter((x) => x !== c)] : [...controlesDe(e).filter((x) => x !== c), y]) : null; }
  const d = donde(o), junto = d.al === mio.al && d.de === mio.de; if (o.clase === "consentimiento") return null;
  const l = controlesDe(e).filter((x) => x !== c), j = l.indexOf(o); return l.toSpliced(junto ? (paso > 0 ? j + 1 : j) : paso > 0 ? j : j + 1, 0, con(junto ? mio : d));
}

/** Filas del XLSForm: { antes, despues, junto(al, variable), opciones }. Con consentimiento, lo que sigue va en un grupo que solo se abre con "Sí". @param abre expresión de sus condiciones. con: también la de su sección, si va fuera de ella */
export function filasDeControl(e, usados, abre = () => "") {
  const nombre = new Map(), fila = (c, fuera = false) => [CONTROLES[c.clase].tipo === "select_one" ? `select_one ${nombre.get(c)}_op` : CONTROLES[c.clase].tipo, nombre.get(c), limpio(c.pregunta), limpio(c.ayuda), c.obligatorio && c.clase !== "nota" ? "yes" : "", abre(c, fuera), "", "", ""];
  for (const c of controlesDe(e)) { const n = usados.includes(c.id) ? idDesde(c.id, usados) : c.id; usados.push(n); nombre.set(c, n); }
  const si = consentimientoDe(e), lugar = enSuLugar(e), inicio = lugar("inicio"), k = inicio.indexOf(si), grupo = si && idDesde("con consentimiento", usados);
  if (grupo) usados.push(grupo);
  return { antes: [...inicio.slice(0, si ? k + 1 : 0).map((c) => fila(c)), ...(si ? [["begin_group", grupo, "", "", "", `\${${nombre.get(si)}} = 'si'`, "", "", ""]] : []), ...inicio.slice(si ? k + 1 : 0).map((c) => fila(c))],
    despues: lugar("final").map((c) => fila(c)), junto: (al, de, fuera) => lugar(al, de).map((c) => fila(c, fuera)), cierre: si ? [["end_group", "", "", "", "", "", "", "", ""]] : [], opciones: controlesDe(e).flatMap((c) => (c.opciones ?? []).map((o) => [`${nombre.get(c)}_op`, o.valor, limpio(o.rotulo)])) };
}

const encabezado = (t) => clave(limpio(t).split("/").at(-1));
const enGrupo = (e, t, n) => { if (t === n) return true; if (!n || !t.endsWith(`/${n}`)) return false; const antes = t.slice(0, -n.length - 1); // "Riego/Otro" es una opción de "Riego", no la pregunta "Otro" de un grupo
  return !(e.variables ?? []).some((v) => conOpciones(v) && [v.id, v.enArchivo ?? "", v.nombre, ...enIdiomas(v, "pregunta")].map(clave).some((x) => x && (antes === x || antes.endsWith(`/${x}`)))); };
/** Columnas de un archivo que son datos de control, por su nombre o su pregunta: Map(índice → control). */
export const columnasDeControl = (e, cab) => new Map(cab.map((t, j) => [j, controlesDe(e).find((c) => limpio(t) && (encabezado(t) === clave(c.id) || (c.enArchivo && encabezado(t) === clave(c.enArchivo)) || enIdiomas(c, "pregunta").some((x) => enGrupo(e, clave(t).replace(/ \(columna [a-z]+\)$/, ""), clave(x)))))]).filter(([, c]) => c));
/** Filas de datos en que la persona no aceptó participar: Set de índices, sin contar el encabezado. */
export function sinConsentimiento(e, filas) {
  const c = consentimientoDe(e), j = c && [...columnasDeControl(e, filas[0] ?? [])].find(([, x]) => x === c)?.[0], no = c?.opciones.find((o) => o.valor === "no");
  if (j === undefined || j === null) return new Set();
  const dice = new Set([no.valor, no.enArchivo, no.rotulo, ...Object.values(no.idiomas ?? {}).map((x) => x.rotulo?.texto)].filter(Boolean).map(clave));
  return new Set(filas.slice(1).flatMap((f, k) => (dice.has(clave(f[j])) ? [k] : [])));
}
export function erroresDeControl(e) {
  const van = new Set(enFormulario(e).map((v) => v.id));
  return controlesDe(e).flatMap((c) => {
    const n = `"${limpio(c.pregunta) || CONTROLES[c.clase].nombre}"`, l = saltosDe(c); if (!limpio(c.pregunta)) return [`Falta el texto de "${CONTROLES[c.clase].nombre}", en datos de control`];
    const antes = new Set(saltosDeControl(e, { ...c, ...lugarDe(c, e.variables, van) }).map((v) => v.id));
    return l.some((s) => !completa(s) || !variableDe(e, s.v)) ? [`Falta la respuesta que abre ${n}`] : l.some((s) => !antes.has(s.v)) ? [`${n} depende de una pregunta que va después`] : l.some((s) => s.vals?.some((x) => codigosSinDato(variableDe(e, s.v)).includes(x))) ? [`La condición de ${n} usa una respuesta que cuenta como sin dato`] : [];
  });
}
