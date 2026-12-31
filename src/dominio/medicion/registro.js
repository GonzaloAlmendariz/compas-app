// De qué trata cada registro, según el título de un cuestionario o la pregunta de su código. Función pura.
import { clave, plural } from "../util.js";

const UNIDADES = ["hogar", "vivienda", "familia", "productor", "productora", "agricultor", "agricultora", "beneficiario", "beneficiaria", "participante", "usuario", "usuaria", "escuela", "colegio", "institución educativa", "estudiante", "docente", "director", "directora", "madre", "niño", "niña", "adolescente", "joven", "paciente", "trabajador", "trabajadora", "empresa", "negocio", "organización", "asociación", "cooperativa", "comunidad", "parcela", "finca", "taller", "establecimiento de salud", "puesto de salud", "municipalidad", "comerciante", "artesano", "artesana", "emprendedor", "emprendedora"];
const POR_PALABRA = (u) => u.split(" ").map((p) => (/^(?:de|salud)$/.test(p) ? p : plural(p))).join(" ");
/** { uno, varios } de la primera unidad que nombra alguno de los textos, en orden, o null. "Productores y productoras" da la primera. */
export function registroEn(...textos) {
  for (const t of textos) {
    const k = ` ${clave(t).replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ")} `, hay = UNIDADES.flatMap((uno) => { const varios = POR_PALABRA(uno), en = [uno, varios].map((x) => k.indexOf(` ${clave(x)} `)).filter((n) => n >= 0); return en.length ? [{ uno, varios, en: Math.min(...en) }] : []; }).sort((a, b) => a.en - b.en)[0];
    if (hay) return { uno: hay.uno, varios: hay.varios };
  }
  return null;
}
