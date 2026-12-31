// Cifra de un indicador en su escala. La usan Resultados y el constructor.
import { cifraEnTexto, esPct, metaEnTexto, unidadDe } from "../dominio/medicion/estandar.js";
import { cx } from "./piezas.jsx";

const lado = (x) => (x > 84 ? "a-la-izquierda" : x < 12 ? "a-la-derecha" : "");
export const hayMeta = (m) => m !== null && m !== undefined;
/** Cifra con su unidad: "70.0 %" o "12.6 litros". */
export const conUnidad = (e, i, x) => (x === null || i.tipo === "razon" || esPct(i) || !unidadDe(e, i) ? cifraEnTexto(i, x) : `${cifraEnTexto(i, x)} ${i.tipo === "conteo" && Math.abs(x) === 1 ? e.uno : unidadDe(e, i)}`);
/** Barra con la cifra, el tramo que dejan los datos por revisar y la meta, en la escala del indicador. */
export function Rango({ e, c, i, escala, grande }) {
  if (c.cifra === null) return <div className="rango" />;
  const { meta } = i, en = (x) => Math.max(0, Math.min(100, (100 * (x - escala.minimo)) / (escala.maximo - escala.minimo))), acota = c.minimo !== null && c.maximo !== null, t = (x) => cifraEnTexto(i, x);
  const firme = en(acota ? c.minimo : c.cifra);
  return (
    <div className={cx("rango", grande && "rango--grande")} role="img" aria-label={`${t(c.cifra)}${acota ? `. Con lo que falta quedaría entre ${t(c.minimo)} y ${t(c.maximo)}` : ""}${hayMeta(meta) ? `. Meta: ${metaEnTexto(e, i)}` : ""}`}>
      <div className="rango__pista"><i className="rango__firme" style={{ width: `${firme}%` }} />{c.pendientes > 0 && acota && <i className="rango__abierto" style={{ width: `${en(c.maximo) - firme}%` }} />}</div>
      <b className="rango__cifra" style={{ left: `${en(c.cifra)}%` }}>{grande && <span className={lado(en(c.cifra))}>Cifra</span>}</b>
      {hayMeta(meta) && <b className="rango__meta" style={{ left: `${en(meta)}%` }}>{grande && <span className={lado(en(meta))}>Meta {metaEnTexto(e, i)}</span>}</b>}
      {grande && <div className="rango__fin" aria-hidden><span>{!hayMeta(meta) || en(meta) > 14 ? escala.minimo : ""}</span><span>{!hayMeta(meta) || en(meta) < 86 ? escala.maximo : ""}</span></div>}
    </div>
  );
}

