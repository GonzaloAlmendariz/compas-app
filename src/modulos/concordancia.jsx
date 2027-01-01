// Prueba de la ficha: un archivo con los mismos casos evaluados por varias personas. No entra en los resultados de la evaluación.
import { FORMATOS } from "./medicion/tablas.js";
import { Download, FileUp, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { escribirXlsx } from "../datos/xlsx.js";
import { interpretar, leerArchivo } from "../datos/kobo.js";
import { concordancia, hojasDeConcordancia } from "../dominio/concordancia.js";
import { cambiar } from "../estado/tienda.js";
import { contar, decimal, fecha, hoyIso } from "../textos/formatos.js";
import { Boton } from "../ui/piezas.jsx";
import { bajar } from "./descargas.jsx";

const TANDA = 8;
export function Concordancia({ ficha, prueba, columnas, elegir }) {
  const entrada = useRef(null), [error, ponerError] = useState(""), [todas, verTodas] = useState(false), c = useMemo(() => prueba && concordancia(ficha, prueba.registros), [ficha, prueba]);
  const abrir = async (f) => {
    try {
      const { registros } = interpretar(ficha, leerArchivo(f.name, new Uint8Array(await f.arrayBuffer())), { guardadas: columnas });
      if (!concordancia(ficha, registros).casos) throw new Error("ningún código aparece con dos personas distintas. Cada caso debe tener un registro por persona, con el mismo código");
      ponerError(""); verTodas(false); cambiar({ prueba: { archivo: f.name, cargado: hoyIso(), registros } }, "Prueba cargada");
    } catch (e) { ponerError(`${f.name}: ${e.message}.`); }
  };
  return (
    <section className="grupo">
      <div className="grupo__cabeza"><h2>Concordancia entre personas</h2>
        <div className="botones"><input ref={entrada} type="file" accept={FORMATOS} hidden aria-label="Archivo de la prueba" onChange={(e) => { if (e.target.files[0]) abrir(e.target.files[0]); e.target.value = ""; }} />
          <Boton icono={FileUp} onClick={() => entrada.current.click()}>{prueba ? "Cambiar archivo" : "Cargar prueba"}</Boton>
          {c?.casos > 0 && <Boton icono={Download} onClick={() => bajar(`concordancia-${hoyIso()}.xlsx`, escribirXlsx(hojasDeConcordancia(c)))}>Descargar Excel</Boton>}
          {prueba && <button type="button" className="boton boton--icono" aria-label="Retirar la prueba" title="Retirar la prueba" onClick={() => cambiar({ prueba: null }, "Prueba retirada")}><Trash2 size={16} aria-hidden /></button>}</div></div>
      <p className="apagado">{prueba ? `${prueba.archivo}, cargado el ${fecha(prueba.cargado)}. Sus registros no entran en los resultados.` : "Dos o más personas evalúan los mismos casos, con el mismo código y el mismo formulario. El archivo se carga aparte y no entra en los resultados."}</p>
      {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
      {c && (c.casos ? <>
        <dl className="datos datos--fila"><div><dt>Casos comparados</dt><dd>{c.casos}</dd></div><div><dt>Respuestas iguales</dt><dd>{decimal(c.total.porcentaje)} % <small>({c.total.coinciden} de {c.total.pares})</small></dd></div>
          {c.resultado.pares > 0 && <div><dt>Resultados iguales</dt><dd>{c.resultado.coinciden} de {c.resultado.pares}</dd></div>}{c.puntaje && <div><dt>Diferencia media del puntaje</dt><dd>{decimal(c.puntaje.media)} <small>(mayor: {decimal(c.puntaje.mayor)})</small></dd></div>}</dl>
        <table className="tabla concordancia"><caption>Criterios, del que menos coincide al que más</caption><thead><tr><th scope="col">Criterio</th><th scope="col">Coinciden</th><th scope="col">Alfa</th></tr></thead>
          <tbody>{(todas ? c.criterios : c.criterios.slice(0, TANDA)).map((x) => (
            <tr key={x.criterio.id}><td><button type="button" className="boton boton--enlace" onClick={() => elegir({ seccion: x.seccion.id, criterio: x.criterio.id })}>{x.criterio.texto}</button>{!x.criterio.ayuda && x.casos.length > 0 && <p className="apagado">Sin ayuda para quien evalúa</p>}
              {x.casos.length > 0 && <details><summary>{contar(x.casos.length, "caso con respuestas distintas", "casos con respuestas distintas")}</summary><ul>{x.casos.map((g) => <li key={g.codigo}><b>{g.codigo}</b> {g.respuestas.map((r) => `${r.quien}: ${r.respuesta}`).join(". ")}</li>)}</ul></details>}</td>
              <td>{decimal(x.porcentaje)} %<span className="apagado">{x.coinciden} de {x.pares}</span></td><td>{x.alfa === null ? <span className="apagado">Sin variación</span> : x.alfa.toFixed(2)}</td></tr>))}</tbody></table>
        {c.criterios.length > TANDA && <Boton tipo="enlace" onClick={() => verTodas(!todas)}>{todas ? "Ver menos" : `Ver los ${c.criterios.length} criterios`}</Boton>}
        <p className="apagado">El alfa de Krippendorff descuenta las coincidencias que habría por azar: 1 es coincidencia total y 0, la que daría el azar. Los números coinciden si caen en el mismo tramo de puntos.{c.solos > 0 && ` ${contar(c.solos, "caso tiene", "casos tienen")} un solo registro y no se ${c.solos === 1 ? "compara" : "comparan"}.`}{c.mismaPersona > 0 && ` ${contar(c.mismaPersona, "caso fue evaluado", "casos fueron evaluados")} por la misma persona y no se ${c.mismaPersona === 1 ? "compara" : "comparan"}.`}{c.sinPersona && " Hay registros sin la persona que evaluó: se toman como de personas distintas."}</p>
      </> : <p>Con la ficha actual, ningún caso se puede comparar.</p>)}
    </section>
  );
}
