import { useEffect, useMemo } from "react";
import { cifrasDe, queCambiaron } from "../../dominio/medicion/calidad.js";
import { cifraEnTexto, medicionAparte, nombreIndicador } from "../../dominio/medicion/estandar.js";
import { useSesion } from "../../estado/sesion.js";
import { contar } from "../../textos/formatos.js";

/** Las cifras como estaban al abrir Revisión con estas fuentes y estos indicadores. */
export function useCifrasDeAntes(e, orden) {
  const [antes, poner] = useSesion("decisiones.cifras", null), huella = JSON.stringify([e.semilla, e.fuentes.map((f) => [f.id, f.cargada, f.filas.length, f.medicion]), e.indicadores]);
  useEffect(() => { if (antes?.huella !== huella) poner({ huella, cifras: cifrasDe(e, orden) }); }, [huella]);
  return antes?.huella === huella ? antes.cifras : null;
}
/** Qué cifras cambiaron. Va cerrado: quien revisa decide por lo que llegó y no por cómo queda el resultado. */
export function CambioDeCifras({ e, orden, antes, titulo = "Cifras que cambiaron con esta revisión", abierto }) {
  const l = useMemo(() => (antes ? queCambiaron(antes, cifrasDe(e, orden)) : []), [e, orden, antes]); if (!l.length) return null;
  const de = (x) => e.indicadores.find((i) => i.id === x.id), texto = (i, c) => (c.cifra === null ? "Sin dato" : cifraEnTexto(i, c.cifra)), entre = (i, c) => (c.minimo === null || c.maximo === null || c.minimo === c.maximo ? "" : `Entre ${cifraEnTexto(i, c.minimo)} y ${cifraEnTexto(i, c.maximo)}`);
  return <details className="bloque consultas" open={abierto || undefined}><summary>{titulo} <span className="apagado">{contar(l.length, "cifra", "cifras")}</span></summary>
    <table className="tabla tabla--apila"><thead><tr><th scope="col">Indicador</th><th scope="col">Antes</th><th scope="col">Ahora</th></tr></thead><tbody>
      {l.map(({ antes: a, ahora: b }) => { const i = de(b); return <tr key={`${b.id}|${b.medicion}`}><td><b>{nombreIndicador(i)}</b><small>{medicionAparte(b.medicion)}</small></td>{[["Antes", a], ["Ahora", b]].map(([t, c]) => <td key={t} data-r={t}>{texto(i, c)}<small>{entre(i, c)}</small></td>)}</tr>; })}
    </tbody></table></details>;
}
