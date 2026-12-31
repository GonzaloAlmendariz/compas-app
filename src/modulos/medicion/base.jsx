import { Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useSesion } from "../../estado/sesion.js";
import { nombreMedicion, nombreVariable, preguntasDe } from "../../dominio/medicion/estandar.js";
import { valorDe } from "../../dominio/medicion/evaluar.js";
import { ESTADO_REGISTRO, estadoRegistro, mostrar } from "../../dominio/medicion/ordenar.js";
import { medicionesConDatos } from "../../dominio/medicion/indicador.js";
import { clave, limpio } from "../../dominio/util.js";
import { contar } from "../../textos/formatos.js";
import { Boton, DePersona, Encabezado, Resultado, Vacio } from "../../ui/piezas.jsx";

const TONO = { estandar: "bien", revisar: "medio", apartado: "incompleto" }, TANDA = 70;

export function Base({ estudio: e, orden, ir }) {
  const [filtro, poner] = useSesion("base.filtros", { texto: "", medicion: "", fuente: "", estado: "" }, true), [cuantas, ver] = useState(TANDA);
  const texto = clave(useDeferredValue(filtro.texto)), vars = preguntasDe(e).filter((v) => v.clase !== "codigo");
  const filas = orden.registros.filter((r) => (!filtro.medicion || r.medicion === filtro.medicion) && (!filtro.fuente || r.fuente.id === filtro.fuente) && (!filtro.estado || estadoRegistro(r) === filtro.estado)
    && (!texto || clave([r.codigo, ...Object.values(r.crudo), ...vars.map((v) => mostrar(v, r.valores[v.id]))].join(" ")).includes(texto)));
  const cambiar = (c) => { poner({ ...filtro, ...c }); ver(TANDA); };
  const lista = (campo, rotulo, todos, ops) => <select aria-label={rotulo} value={filtro[campo]} onChange={(x) => cambiar({ [campo]: x.target.value })}><option value="">{todos}</option>{ops.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>;
  return (
    <div className="vista vista--lista"><div className="vista__principal">
      <Encabezado titulo="Base" detalle={contar(filas.length, "registro", "registros")} />
      <div className="barra">
        <label className="buscar"><Search size={16} aria-hidden /><input type="search" aria-label="Buscar en la base" placeholder="Código o valor" value={filtro.texto} onChange={(x) => cambiar({ texto: x.target.value })} /></label>
        {lista("medicion", "Medición", "Medición", medicionesConDatos(e).map((m) => [m.id, m.nombre]))}
        {lista("fuente", "Fuente", "Fuente", e.fuentes.map((f) => [f.id, f.nombre]))}
        {lista("estado", "Estado", "Estado", Object.entries(ESTADO_REGISTRO))}
      </div>
      {!orden.registros.length ? <Vacio titulo="Todavía no hay registros."><Boton onClick={() => ir("fuentes")}>Cargar una fuente</Boton></Vacio>
        : !filas.length ? <Vacio titulo="Ningún registro cumple los filtros."><Boton onClick={() => cambiar({ texto: "", medicion: "", fuente: "", estado: "" })}>Quitar filtros</Boton></Vacio>
          : <div className="tabla-caja" tabIndex={0} role="region" aria-label="Registros"><table className="tabla tabla--apila tabla--base"><thead><tr><th scope="col">Código</th>{vars.map((v) => <th key={v.id} scope="col">{nombreVariable(v)}</th>)}<th scope="col">Fuente</th><th scope="col">Estado</th></tr></thead><tbody>
            {filas.slice(0, cuantas).map((r) => <tr key={r.id}><td><b>{r.codigo ?? "Sin código"}</b>{r.grupo && <small>{r.grupo}</small>}</td>
              {vars.map((v) => <td key={v.id} data-r={nombreVariable(v)}><Valor v={v} r={r} noVa={Boolean(v.si) && valorDe(e, r, v.id).estado === "no"} decision={e.valores[r.claves[v.id]]} /></td>)}
              <td data-r="Fuente">{r.fuente.nombre}<small>{nombreMedicion(r.medicion)}</small></td><td data-r="Estado"><Resultado r={{ tono: TONO[estadoRegistro(r)], nombre: ESTADO_REGISTRO[estadoRegistro(r)] }} /></td></tr>)}
          </tbody></table>{filas.length > cuantas && <div className="botones mas"><Boton onClick={() => ver(cuantas + TANDA)}>Mostrar {Math.min(TANDA, filas.length - cuantas)} más</Boton></div>}</div>}
    </div></div>
  );
}

function Valor({ v, r, decision, noVa }) {
  const crudo = limpio(r.crudo[v.id]), final = mostrar(v, r.valores[v.id]);
  if (noVa) return <><span className="apagado">No corresponde</span>{crudo && <small>Llegó como "{crudo}"</small>}</>;
  if (!final) return <><span className="apagado">{decision ? "Sin dato" : r.fuente.columnas[v.id] ? "Por revisar" : "No lo trae la fuente"}</span>{crudo && <small>Llegó como "{crudo}"</small>}</>;
  return <>{decision ? <DePersona title={`${decision.autor}: ${decision.motivo}`}>{final}</DePersona> : final}{clave(crudo) !== clave(final) && clave(crudo) !== clave(r.valores[v.id]) && <small>Llegó como "{crudo}"</small>}</>;
}
