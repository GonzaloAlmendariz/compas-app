// Dos versiones de un formulario, comparadas por sus hojas XLSForm: sirve igual para lo que se descargó antes y para un archivo que ya está en Kobo. Funciones puras.
import { clave, limpio } from "../util.js";

const TIPOS = { select_one: "Una opción", select_multiple: "Varias opciones", integer: "Número entero", decimal: "Número con decimales", range: "Número en una barra", text: "Texto", date: "Fecha", time: "Hora", datetime: "Fecha y hora", calculate: "Cálculo", note: "Nota", geopoint: "Ubicación", image: "Foto", audio: "Audio", video: "Video", file: "Archivo", barcode: "Código de barras", acknowledge: "Confirmación", rank: "Orden de preferencia" };
const DEL_EQUIPO = new Set(["start", "end", "today", "deviceid", "username", "phonenumber", "audit", "hidden", "xml-external"]);
/** Una fórmula sin lo que no la cambia: espacios y clase de comillas. */
const formula = (x) => limpio(x).replaceAll('"', "'").replace(/\s*([=<>!+*()|,-]+)\s*/g, "$1");
const pide = (x) => /^(yes|true|true\(\)|si|sí|1)$/i.test(limpio(x)), abre = (t) => /^begin[ _](group|repeat)$/.exec(t), cierra = (t) => /^end[ _](group|repeat)$/.test(t);

const ES = { "=": "es", "!=": "no es", ">": "es mayor que", ">=": "es mayor o igual que", "<": "es menor que", "<=": "es menor o igual que" };
/** Una condición de XLSForm dicha con sus preguntas y respuestas, o null si usa algo que no se sabe decir. */
export function enPalabras(x, forma) {
  const de = new Map(forma.map((p) => [p.id, p])), dice = [], pon = (id, op, v) => { const p = de.get(id); if (!p) return "@"; const o = p.opciones?.find((y) => y.valor === v); dice.push(v === "" ? `"${p.texto || id}" ${op === "=" ? "está sin responder" : "tiene respuesta"}` : `"${p.texto || id}" ${ES[op]} ${o?.rotulo || v}`); return `#${dice.length - 1}#`; };
  const t = formula(x).replace(/\$\{([^}]+)\}!='' and (?=\$\{\1\}[<>=])/g, "").replace(/not\(selected\(\$\{([^}]+)\},'([^']*)'\)\)/g, (_, id, v) => pon(id, "!=", v)).replace(/selected\(\$\{([^}]+)\},'([^']*)'\)/g, (_, id, v) => pon(id, "=", v)).replace(/\$\{([^}]+)\}(!=|>=|<=|=|>|<)(?:'([^']*)'|(-?\d+(?:\.\d+)?))/g, (_, id, op, v, n) => pon(id, op, v ?? n));
  if (!dice.length || !/^(?:#\d+#|[()\s]|\band\b|\bor\b)+$/.test(t)) return null;
  return limpio(t.replace(/\band\b/g, " y ").replace(/\bor\b/g, " o ").replace(/\s*\((#\d+#)\)/g, " $1")).replace(/\( +/g, "(").replace(/ +\)/g, ")").replace(/#(\d+)#/g, (_, k) => dice[k]);
}

/** Las filas de una hoja como objetos. La columna de un texto es la del primer idioma. */
function filasDe(hojas, nombre) {
  const h = hojas.find((x) => clave(x.nombre) === nombre); if (!h?.filas?.length) return [];
  const cabeza = h.filas[0].map((x) => limpio(x)), de = (k) => { const i = cabeza.findIndex((c) => clave(c) === k); return i >= 0 ? i : cabeza.findIndex((c) => clave(c.split(/::?/)[0]) === k); };
  const lugar = Object.fromEntries(["type", "name", "label", "hint", "required", "relevant", "constraint", "constraint_message", "calculation", "choice_filter", "list_name", "form_title", "version"].map((k) => [k, de(k)]));
  return h.filas.slice(1).map((f) => ({ ...Object.fromEntries(Object.entries(lugar).map(([k, i]) => [k, i < 0 ? "" : limpio(f[i] ?? "")])), columnas: Object.fromEntries(cabeza.map((c, i) => [c, limpio(f[i] ?? "")])) }));
}
/** Un XLSForm como lista de preguntas y secciones, en su orden. Lanza un error si no lo es. */
export function formaDeHojas(hojas) {
  const survey = filasDe(hojas, "survey"); if (!survey.some((f) => f.type && f.name)) throw new Error("no es un XLSForm: falta la hoja survey con sus preguntas");
  const listas = new Map(); for (const f of filasDe(hojas, "choices")) if (f.list_name && f.name) listas.set(f.list_name, [...(listas.get(f.list_name) ?? []), { valor: f.name, rotulo: f.label, columnas: f.columnas }]);
  const out = [], dentro = [];
  for (const f of survey) {
    const t = clave(f.type).replace(/^select one /, "select_one ").replace(/^select multiple /, "select_multiple "), grupo = abre(t);
    if (cierra(t)) { dentro.pop(); continue; }
    if (!t || DEL_EQUIPO.has(t.split(" ")[0])) continue;
    const [tipo] = t.split(" "), lista = limpio(f.type).split(/\s+/).at(-1), comun = { id: f.name, texto: f.label, seccion: dentro.at(-1)?.id ?? "", condicion: formula(f.relevant) };
    if (grupo) { const g = { ...comun, clase: grupo[1] === "repeat" ? "repeticion" : "seccion" }; out.push(g); dentro.push(g); continue; }
    if (f.name) out.push({ ...comun, clase: "pregunta", tipo, ayuda: f.hint, obligatoria: pide(f.required), restriccion: formula(f.constraint), mensaje: f.constraint_message, calculo: formula(f.calculation), filtro: formula(f.choice_filter), opciones: /^(select|rank)/.test(tipo) ? listas.get(lista) ?? [] : [] });
  }
  return out;
}

/** Cuántos hay que mover para pasar de un orden al otro: todos menos la mayor serie que ya está en orden. */
function movidos(a, b) {
  const lugar = new Map(b.map((x, k) => [x, k])), colas = []; for (const x of a) { const n = lugar.get(x); let k = colas.findIndex((y) => y >= n); if (k < 0) k = colas.length; colas[k] = n; } return a.length - colas.length;
}
/** De qué depende cada respuesta en una lista según otra: las columnas de choices que su filtro compara con una pregunta. [{ columna, de: id }] */
const ligas = (x) => [...(x.filtro ?? "").matchAll(/([\p{L}_][\p{L}\p{N}_.-]*)=\$\{([^}]+)\}/gu)].map(([, columna, de]) => ({ columna, de }));
const nombra = (t) => TIPOS[t] ?? t;
/** Lo que cambió en una pregunta: [{ que, antes?, ahora?, datos? }]. datos: con registros ya recogidos, la columna deja de coincidir. */
function cambiosDe(a, b, nombreSeccion, frase, respuestaDe) {
  const out = [], si = (que, x, y, mas) => { if (x !== y) out.push({ que, antes: x, ahora: y, ...mas }); };
  if (a.id !== b.id && a.clase !== "seccion") out.push({ que: "Columna", antes: a.id, ahora: b.id, datos: true });
  si("Texto", a.texto, b.texto); if (a.clase === "pregunta" && b.clase === "pregunta") {
    si("Tipo", nombra(a.tipo), nombra(b.tipo), { datos: true }); si("Ayuda", a.ayuda, b.ayuda); si("Obligatoria", a.obligatoria ? "Sí" : "No", b.obligatoria ? "Sí" : "No");
    const de = (l) => new Map(l.map((o) => [o.valor, o.rotulo])), x = de(a.opciones), y = de(b.opciones), quita = a.opciones.filter((o) => !y.has(o.valor)), pone = b.opciones.filter((o) => !x.has(o.valor)), dice = (l) => l.map((o) => o.rotulo || o.valor).join(", ");
    if (a.opciones.length && b.opciones.length) {
      if (quita.length) out.push({ que: "Respuestas retiradas", antes: dice(quita), datos: true }); if (pone.length) out.push({ que: "Respuestas nuevas", ahora: dice(pone) });
      for (const o of b.opciones) if (x.has(o.valor)) si("Respuesta", x.get(o.valor), o.rotulo);
      if (a.filtro && b.filtro) for (const o of b.opciones) { const antes = a.opciones.find((y) => y.valor === o.valor), con = (k, p, y) => ligas(p).map((l) => respuestaDe(k, l.de, y.columnas[l.columna] ?? "")).filter(Boolean).join(", ") || "cualquier respuesta"; if (antes) si(`"${o.rotulo || o.valor}" aparece con`, con(0, a, antes), con(1, b, o)); }
    }
    if (a.restriccion !== b.restriccion) out.push({ que: "Validación", codigo: true, antes: a.restriccion, ahora: b.restriccion });
    else si("Mensaje de error", a.mensaje, b.mensaje); // si cambió lo que se admite, su mensaje cambia con ello
    if (a.calculo !== b.calculo) out.push({ que: "Cálculo", codigo: true, antes: a.calculo, ahora: b.calculo });
    if (a.filtro !== b.filtro) out.push({ que: "Lista según otra respuesta", codigo: true, antes: a.filtro, ahora: b.filtro });
  }
  if (a.condicion !== b.condicion) { const x = a.condicion && frase(0, a.condicion), y = b.condicion && frase(1, b.condicion), dicho = x !== null && y !== null; out.push({ que: "Condición", codigo: !dicho, antes: dicho ? x : a.condicion, ahora: dicho ? y : b.condicion }); }
  const s = [nombreSeccion(0, a.seccion), nombreSeccion(1, b.seccion)]; si("Sección", s[0], s[1]);
  return out;
}
/**
 * @param antes, ahora hojas de cada versión
 * @returns { nuevas, retiradas, cambian: [{ de, a, cambios }], movidas, datos, total }. datos: cuántas dejan de coincidir con los registros ya recogidos
 */
export function compararFormularios(antes, ahora) {
  const A = formaDeHojas(antes), B = formaDeHojas(ahora), enB = new Map(B.map((x) => [x.id, x])), enA = new Map(A.map((x) => [x.id, x])), par = new Map();
  let retiradas = A.filter((x) => !enB.has(x.id)), nuevas = B.filter((x) => !enA.has(x.id));
  // Con el mismo texto y el mismo tipo, y sin otra igual, es la misma pregunta con otro nombre de columna
  const firma = (x) => `${x.clase} ${x.tipo ?? ""} ${clave(x.texto)}`, unica = (l, f) => l.filter((x) => firma(x) === f).length === 1;
  for (const x of retiradas) if (x.texto && unica(retiradas, firma(x)) && unica(nuevas, firma(x))) par.set(x.id, nuevas.find((y) => firma(y) === firma(x)));
  // Una sección toma su nombre de su título. Si cambia, es la misma cuando conserva la mayor parte de sus preguntas
  const deDentro = (l, g) => l.filter((x) => x.clase === "pregunta" && x.seccion === g.id).map((x) => x.id), tomadas = new Set([...par.values()].map((x) => x.id));
  for (const g of retiradas.filter((x) => x.clase !== "pregunta" && !par.has(x.id))) { const suyas = deDentro(A, g), h = nuevas.find((y) => y.clase === g.clase && !tomadas.has(y.id) && deDentro(B, y).filter((id) => suyas.includes(id)).length * 2 > suyas.length); if (h) { par.set(g.id, h); tomadas.add(h.id); } }
  retiradas = retiradas.filter((x) => !par.has(x.id)); const juntas = new Set(par.values()); nuevas = nuevas.filter((x) => !juntas.has(x));
  const llega = (id) => par.get(id)?.id ?? id, rotulo = (k, id) => { if (!id) return "Sin sección"; const s = (k ? enB : enA).get(id); return s?.texto || id; };
  const pares = A.map((x) => [x, par.get(x.id) ?? enB.get(x.id)]).filter(([, y]) => y);
  // Una sección que solo cambió de título no cuenta como cambio en cada una de sus preguntas
  const nombre = (k, id) => (k === 0 && id && enB.has(llega(id)) ? rotulo(1, llega(id)) : rotulo(k, id));
  // Las fórmulas de antes, con los nombres de columna de ahora: cambiar un nombre no cambia las que lo usan
  const hoy = (x) => x?.replace(/\$\{([^}]+)\}/g, (_, id) => `\${${llega(id)}}`), alDia = (x) => ({ ...x, condicion: hoy(x.condicion), restriccion: hoy(x.restriccion), calculo: hoy(x.calculo), filtro: hoy(x.filtro) }), Ahoy = A.map((x) => ({ ...x, id: llega(x.id) }));
  const cambian = pares.map(([de, a]) => ({ de, a, cambios: cambiosDe(alDia(de), a, nombre, (k, x) => enPalabras(x, k ? B : Ahoy), (k, id, valor) => (k ? B : Ahoy).find((x) => x.id === id)?.opciones?.find((o) => o.valor === valor)?.rotulo || valor) })).filter((x) => x.cambios.length).sort((x, y) => B.indexOf(x.a) - B.indexOf(y.a));
  const movidas = movidos(pares.map(([, y]) => y.id), B.filter((y) => pares.some(([, z]) => z === y)).map((y) => y.id)), pregunta = (x) => x.clase !== "seccion";
  return { nuevas, retiradas, cambian, movidas, datos: retiradas.filter((x) => pregunta(x) && x.tipo !== "note").length + cambian.filter((x) => pregunta(x.a) && x.cambios.some((c) => c.datos)).length, total: nuevas.length + retiradas.length + cambian.length + movidas };
}

const GUARDADAS = 5, sinVersion = (hojas) => JSON.stringify(hojas.map((h) => (h.nombre === "settings" ? [] : h.filas)));
/** Guarda la versión que se descarga, para compararla después. La misma otra vez solo cambia su fecha. Quedan las últimas cinco. */
export function conDescarga(e, hojas, fecha) {
  const l = e.descargas ?? [], igual = l.length && sinVersion(l.at(-1).hojas) === sinVersion(hojas), sola = hojas.map(({ nombre, filas }) => ({ nombre, filas }));
  return { descargas: [...(igual ? l.slice(0, -1) : l), { fecha, hojas: sola }].slice(-GUARDADAS) };
}
