import { Plus, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { conIndicador, esPct, medicionAparte } from "../../dominio/medicion/estandar.js";
import { cambio, contraste, faltaEnInforme, informadasDe, quitarInforme, registrarCifras } from "../../dominio/medicion/informadas.js";
import { useSesion } from "../../estado/sesion.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Resultado } from "../../ui/piezas.jsx";
import { conUnidad } from "../../ui/rango.jsx";

const signo = (x) => `${x > 0 ? "+" : x < 0 ? "\u2212" : ""}${Math.abs(x).toFixed(1)}`;

/** Lo que ya se comunicó a otras personas y cuánto se movió desde entonces. */
export function Informadas({ e, orden, vacio }) {
  const [nuevo, poner] = useSesion("entregas.informada", null), l = useMemo(() => informadasDe(e).map((x) => ({ x, r: contraste(e, orden, x) })).reverse(), [e, orden]), falta = nuevo && faltaEnInforme(nuevo);
  const guardar = () => { cambiarEstudio((s) => ({ ...registrarCifras(s, orden, { ...nuevo, fecha: hoyIso() }), ...(s.revisor.trim() ? {} : { revisor: nuevo.autor.trim() }) }), "Cifras registradas"); poner(null); };
  return (
    <section className="bloque secundaria" aria-label="Cifras informadas">
      <div className="bloque__titulo bloque__titulo--accion"><div><h2>Cifras informadas</h2><p>Registro de las cifras que ya se comunicaron. Si los datos cambian después, se ve cuánto se movió cada una y por qué.</p></div>
        {!nuevo && <Boton icono={Plus} motivo={vacio} onClick={() => poner({ documento: "", autor: e.revisor })}>Registrar cifras de hoy</Boton>}</div>
      {nuevo && <form className="notas__nueva" aria-label="Datos del registro" onSubmit={(x) => { x.preventDefault(); if (!falta) guardar(); }}>
        <div className="rejilla rejilla--justa"><Campo rotulo="Documento o destinatario" nota="Por ejemplo, informe de avance"><input type="text" autoFocus value={nuevo.documento} onChange={(x) => poner({ ...nuevo, documento: x.target.value })} /></Campo>
          <Campo rotulo="Persona que registra"><input type="text" value={nuevo.autor} onChange={(x) => poner({ ...nuevo, autor: x.target.value })} /></Campo></div>
        <div className="botones"><Boton type="submit" tipo="principal" motivo={falta}>Registrar</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div>
      </form>}
      {l.map(({ x, r }, k) => <Registro key={x.id} e={e} x={x} r={r} abierto={k === 0 && r.cambiaron > 0} />)}
    </section>
  );
}

function Registro({ e, x, r, abierto }) {
  const filas = r.filas.filter(cambio), iguales = r.filas.length - filas.length;
  const texto = (c, y) => { const w = conIndicador(e, c.indicador); return e.indicadores.some((i) => i.id === c.indicador) ? conUnidad(w, w.indicador, y) : y.toFixed(1); }, puntos = (c) => (e.indicadores.some((i) => i.id === c.indicador && esPct(i)) ? " puntos" : "");
  const quitar = <Boton tipo="icono" aria-label={`Retirar el registro de ${x.documento}`} title="Retirar el registro" onClick={() => cambiarEstudio((s) => quitarInforme(s, x.id), `Registro retirado: ${x.documento}`)}><Trash2 size={16} aria-hidden /></Boton>;
  return (
    <article className="informada" aria-label={x.documento}>
      <div className="informada__titulo"><div><h3>{x.documento}</h3><p>{fecha(x.fecha)}, {x.autor}. {contar(r.filas.length, "cifra", "cifras")}</p></div>
        <Resultado r={r.cambiaron ? { tono: "medio", nombre: r.cambiaron === 1 ? "Cambió 1 cifra" : `Cambiaron ${r.cambiaron} cifras` } : { tono: "bien", nombre: "Sin cambios" }} />{quitar}</div>
      {filas.length > 0 && <details open={abierto || undefined}><summary>Diferencias</summary>
        <table className="tabla tabla--apila tabla--informadas"><thead><tr><th scope="col">Indicador</th><th scope="col" className="num">Informada</th><th scope="col" className="num">Actual</th><th scope="col">Causas del cambio</th></tr></thead>
          <tbody>{filas.map((c) => <tr key={`${c.indicador} ${c.medicion}`}><td><b>{c.nombre}</b><small>{medicionAparte(c.medicion)}</small></td><td className="num" data-r="Informada">{texto(c, c.cifra)}</td>
            <td className="num" data-r="Actual">{c.hoy === null ? "No se calcula" : <><b>{texto(c, c.hoy)}</b><small>{signo(c.cambio)}{puntos(c)}</small></>}</td>
            <td data-r="Causas"><ul>{c.causas.map((y) => <li key={y.texto}>{y.texto}{y.mueve !== null && <b> {signo(y.mueve)}</b>}</li>)}</ul></td></tr>)}</tbody></table>
        {iguales > 0 && <p className="apagado">{iguales === 1 ? "La otra cifra no cambió." : `Las otras ${iguales} cifras no cambiaron.`}</p>}
      </details>}
    </article>
  );
}
