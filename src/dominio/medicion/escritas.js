// Respuestas abiertas: lo que cada persona escribió con sus palabras. Se leen y se buscan, y no entran en ninguna cuenta. Funciones puras.
//
// 1. Se guardan solo las que el estudio pide guardar. Las demás se quedan en Kobo, como los otros datos de control.
// 2. Una pregunta que parece pedir un nombre, un teléfono u otro dato personal no se guarda, salvo que alguien lo confirme.
// 3. Van con su registro, en la fila de la fuente, tal como llegaron. Se muestran y se entregan sin los datos personales que se reconocen. Un nombre suelto puede pasar, y la pantalla lo dice.
import { clave, limpio } from "../util.js";
import { columnasDeControl, controlesDe } from "./control.js";
import { categoria } from "./ordenar.js";
import { retirador } from "./personales.js";

/** Lugar de una respuesta abierta en la fila de una fuente. No se confunde con una variable: ningún nombre de columna lleva "#". */
export const celdaEscrita = (id) => `#texto:${id}`;
const PERSONAL = /\b(nombres?|apellidos?|telefonos?|celular(es)?|whatsapp|correos?|e-?mail|direccion|domicilio|dni|cedula|pasaporte|documento de identidad|numero de documento)\b/;
/** Si el texto de la pregunta parece pedir un dato personal. */
export const pideDatoPersonal = (c) => PERSONAL.test(clave(c.pregunta));
/** Si sus respuestas se guardan. guarda: true si se propuso, "si" si alguien lo confirmó aunque parezca pedir un dato personal. */
export const seGuarda = (c) => c.clase === "texto" && (c.guarda === "si" || (Boolean(c.guarda) && !pideDatoPersonal(c)));
/** El cambio que guarda o deja de guardar sus respuestas. */
export const guardar = (c, si) => ({ guarda: si ? (pideDatoPersonal(c) ? "si" : true) : undefined });
export const escritasDe = (e) => controlesDe(e).filter(seGuarda);
/** Columnas de un archivo que traen respuestas abiertas que se guardan: Map(id → índice). Si dos dicen lo mismo, la primera. */
export function columnasEscritas(e, cab, ocupadas = new Set()) {
  const out = new Map(); for (const [j, c] of columnasDeControl(e, cab)) if (seGuarda(c) && !out.has(c.id) && !ocupadas.has(j)) out.set(c.id, j);
  return out;
}

/** Lo que escribió un registro. Si su fuente no trae la pregunta, lo de la fuente con que se completa. */
export function escrito(r, id) { for (const o of [r, ...Object.values(r.aportes ?? {})]) { const t = limpio(o.crudo[celdaEscrita(id)]); if (t) return t; } return ""; }

/**
 * @param opciones filtro: { id, nombre } un cruce y una de sus categorías
 * @returns [{ c, pregunta, registros: los que la traen, con: cuántos escribieron, textos: [{ id, codigo, texto }], retirados: textos con algo retirado, faltan: [nombre de una fuente cargada sin ella] }]
 */
export function respuestasEscritas(e, orden, m, { filtro = null } = {}) {
  const l = escritasDe(e); if (!l.length) return [];
  const quitar = retirador(e, orden, null), vivos = orden.registros.filter((r) => r.medicion === m && !r.apartado && (!filtro || categoria(e, r, filtro.id) === filtro.nombre)), fuentes = e.fuentes.filter((f) => f.medicion === m && !f.transcripcion), laTrae = (f, c) => Boolean(f.escritas?.[c.id]);
  return l.map((c) => {
    const textos = vivos.map((r) => ({ id: r.id, codigo: r.codigo ?? "", crudo: escrito(r, c.id) })).filter((x) => x.crudo).map(({ crudo, ...x }) => ({ ...x, texto: quitar(crudo), cambia: quitar(crudo) !== crudo }));
    return { c, pregunta: limpio(c.pregunta) || "Respuesta abierta", registros: vivos.filter((r) => [r, ...Object.values(r.aportes ?? {})].some((o) => laTrae(o.fuente, c))).length, con: textos.length, textos: textos.map(({ cambia, ...x }) => x), retirados: textos.filter((x) => x.cambia).length, faltan: fuentes.filter((f) => !laTrae(f, c)).map((f) => f.nombre) };
  });
}
/** Las que contienen todas las palabras buscadas, sin distinguir tildes ni mayúsculas. */
export const buscarEscritas = (textos, que) => { const l = clave(que).split(" ").filter(Boolean); return l.length ? textos.filter((x) => { const t = clave(x.texto); return l.every((p) => t.includes(p)); }) : textos; };

/** Hoja del expediente, o null. filas: registros en el orden de la hoja base. codigo: cómo se escribe su caso. T: retira los datos personales. */
export function hojaDeEscritas(e, filas, codigo, medicion, T) {
  const l = escritasDe(e).flatMap((c) => filas.filter((r) => !r.apartado).map((r) => [codigo(r), medicion(r), limpio(c.pregunta), T(escrito(r, c.id))])).filter((x) => x[3]);
  return l.length ? { nombre: "respuestas_abiertas", anchos: [14, 16, 50, 100], filas: [["caso", "medicion", "pregunta", "respuesta"], ...l] } : null;
}
