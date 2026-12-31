// La pregunta de consentimiento de un formulario ajeno: la que abre el resto y no es un dato del estudio.
import { V, partir, pelar } from "./expresiones.js";
import { clave } from "../dominio/util.js";

export const PIDE = /consent|(^|[^a-z])(acept[ao]|desea|quiere|autoriza|dispuest[oa]|acuerdo)([^a-z]|$).*particip|particip.*(^|[^a-z])(acept|autoriz|entrevista|encuesta|estudio)/, SI = /^(si|yes|acept[ao]|de acuerdo|autorizo)([^a-z]|$)/, NO = /^(no|rechaz[ao])([^a-z]|$)/;
const nombra = (t, n) => new RegExp(V.replace("([^}\\s]+)", n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).test(t ?? "");
/** { fila, si, no } o null. Es la primera de dos respuestas, sí y no, que lo pide y de la que depende algo. */
export function consentimientoEn(filas, listas, texto) {
  let dentro = 0;
  for (const f of filas) {
    if (/^begin[ _]repeat/i.test(f.type)) dentro++; else if (/^end[ _]repeat/i.test(f.type)) dentro--;
    const l = !dentro && /^select_one\s/i.test(f.type) && listas[f.type.split(/\s+/)[1]]; if (l?.length !== 2 || !PIDE.test(clave(`${f.name} ${texto(f)}`))) continue;
    const si = l.find((o) => SI.test(clave(o.rotulo))), no = l.find((o) => NO.test(clave(o.rotulo)));
    if (si && no && filas.some((x) => nombra(x.relevant, f.name))) return { fila: f, si, no };
  }
  return null;
}
/** Una condición sin la parte que pide haber aceptado: ya la cumple todo lo que sigue al consentimiento. */
export function sinConsentir(t, nombre, si, no) {
  const v = nombre.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), dato = (x) => `['"]?${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}['"]?`, es = `\\$\\{\\s*${v}\\s*\\}`;
  const dice = new RegExp(`^(?:${es}\\s*=\\s*${dato(si)}|${es}\\s*!=\\s*${dato(no)}|selected\\s*\\(\\s*${es}\\s*,\\s*${dato(si)}\\s*\\))$`, "i"), p = partir(pelar(t), "and"), l = p.filter((x) => !dice.test(x));
  return l.length === p.length ? t : l.map((x) => (l.length > 1 && partir(x, "or").length > 1 ? `(${x})` : x)).join(" and ");
}
