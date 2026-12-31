// Detalle del cálculo, como un recibo: respuesta, puntos por peso y aporte.
import { corto, decimal } from "../textos/formatos.js";
import { RESPUESTA } from "../textos/estados.js";
import { cx } from "../ui/piezas.jsx";

function Criterio({ x, corregido, escrito }) {
  const c = x.criterio;
  const abierto = x.estado !== "ok" && x.estado !== "noAplica";
  return (
    <li className={cx("cuenta__criterio", x.falla && "es-critico", abierto && "es-abierto")}>
      <div>
        <p>{c.texto}</p>
        <p className="cuenta__respuesta">
          {x.estado === "ok" ? x.respuesta : RESPUESTA[x.estado]}{(x.estado === "noReconocido" || x.estado === "fueraDeRango") && `: ${x.crudo}`}
          {x.falla && <b> Criterio crítico incumplido</b>}{corregido && <em> Corregido en la app</em>}{escrito && <em> En el archivo: "{escrito}"</em>}
        </p>
      </div>
      <span className="cuenta__operacion">{x.estado === "ok" ? (c.peso ? `${corto(x.puntos)} × ${decimal(x.peso, 2)} %` : "Solo alerta") : x.estado === "noAplica" ? "Fuera del cálculo" : `Pesa ${decimal(x.peso, 2)} %`}</span>
      <span className="cuenta__aporte">{x.estado === "ok" && c.peso ? decimal(x.aporte, 2) : ""}</span>
    </li>
  );
}

export function Calculo({ productor }) {
  const { evaluacion: e, correcciones } = productor;
  const corregidas = new Set(correcciones.map((c) => c.columna));
  return (
    <div className="cuenta">
      {e.partes.map((p) => (
        <section key={p.parte.id}>
          <h3><span>{p.parte.nombre}</span><span className="cuenta__total">{p.pendiente ? `${decimal(p.aporte, 2)} a ${decimal(p.aporte + p.pendiente, 2)}` : decimal(p.aporte, 2)} de {corto(p.peso)}</span></h3>
          {p.secciones.map((s) => (
            <details key={s.seccion.id} open>
              <summary><span>{s.seccion.nombre}</span><span className="cuenta__total">{s.peso ? `${decimal(s.aporte, 2)} de ${decimal(s.peso, 2)}` : "No aplica"}</span></summary>
              <ul>{s.criterios.map((x) => <Criterio key={x.criterio.id} x={x} corregido={corregidas.has(x.criterio.columna)} escrito={productor.escritos?.[x.criterio.columna]} />)}</ul>
            </details>
          ))}
        </section>
      ))}
      {e.minimo !== null && <p className="cuenta__suma"><span>Puntaje</span><span>{e.puntaje === null ? `${decimal(e.minimo)} a ${decimal(e.maximo)}` : decimal(e.puntaje)} de 100</span></p>}
    </div>
  );
}
