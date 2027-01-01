// Uso de varias variables a la vez: cuáles son indicador y cuáles separan los resultados.
import { ListChecks, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { bloques } from "../../../dominio/medicion/xlsform.js";
import { comoSeResponde } from "./paleta.jsx";
import { nombreSeccion, nombreVariable } from "../../../dominio/medicion/estandar.js";
import { contarSinUso, adentroSinUso, conUso, faltaEnUso, propuestaDe, sinUso } from "../../../dominio/medicion/sin-uso.js";
import { nombreRepeticion } from "../../../dominio/medicion/repeticiones.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { contar } from "../../../textos/formatos.js";
import { CrearIndicador } from "./crear-indicador.jsx";
import { Boton, Dialogo } from "../../../ui/piezas.jsx";

/** Calcular indicadores con las preguntas que ya están. Aparece cuando quedan tres o más sin uno, o siempre si el estudio todavía no tiene ninguno. */
export function VariablesSinUso({ e, orden, elegir, alCrear }) {
  const [abierto, abrir] = useState(false), [uno, crear] = useState(false), ninguno = !e.indicadores.length, adentro = adentroSinUso(e), n = sinUso(e).length + adentro.reduce((s, x) => s + x.preguntas.length, 0);
  if ((ninguno ? !n : n < 3 && !adentro.length) && !abierto && !uno) return null;
  return <div className="sin-uso"><p>{ninguno ? "Los resultados se muestran por pregunta. Un indicador resume una en una sola cifra, como el porcentaje de personas satisfechas, y se puede calcular ahora o al final." : `${contar(n, "pregunta", "preguntas")} sin indicador. ${contarSinUso(e)}`}</p><div className="botones">{ninguno && !alCrear && <Boton tipo="principal" icono={Plus} onClick={() => crear(true)}>Calcular un indicador</Boton>}<Boton icono={ListChecks} onClick={() => abrir(true)}>{ninguno ? "Calcular varios a la vez" : "Elegir indicadores y cruces"}</Boton>{elegir && <Boton icono={Trash2} onClick={elegir}>Elegir cuáles quitar</Boton>}</div>{abierto && <Elegir e={e} cerrar={() => abrir(false)} />}{uno && <CrearIndicador e={e} orden={orden} cerrar={() => crear(false)} alCrear={alCrear} />}</div>;
}

function Elegir({ e, cerrar }) {
  const libres = sinUso(e), adentro = adentroSinUso(e), [usan, poner] = useState(() => [...libres.map(propuestaDe), ...adentro.flatMap((x) => x.preguntas.map((p) => ({ ...propuestaDe(p), cruce: false })))]), de = (id) => usan.find((x) => x.id === id), cambiar = (id, c) => poner(usan.map((x) => (x.id === id ? { ...x, ...c } : x)));
  const i = usan.filter((x) => x.indicador).length, c = usan.filter((x) => x.cruce).length, que = [i && contar(i, "indicador", "indicadores"), c && contar(c, "cruce", "cruces")].filter(Boolean).join(" y ");
  const guardar = () => { cambiarEstudio((x) => conUso(x, usan), `${i + c === 1 ? "Se añadió" : "Se añadieron"} ${que}`); cerrar(); };
  const fila = (v, uno = "") => { const x = de(v.id), nombre = nombreVariable(v); return <li key={v.id}><div><b>{nombre}</b><small>{comoSeResponde(v)}</small></div>
    <label className="casilla"><input type="checkbox" checked={x.indicador} aria-label={`Indicador con ${nombre}`} onChange={(y) => cambiar(v.id, { indicador: y.target.checked, cruce: false })} /><span>Indicador</span></label>
    {v.clase === "opciones" && !uno ? <label className="casilla"><input type="checkbox" checked={x.cruce} aria-label={`Cruce por ${nombre}`} onChange={(y) => cambiar(v.id, { cruce: y.target.checked, indicador: false })} /><span>Cruce</span></label> : <span />}
    {x.indicador && (x.vals ? <fieldset><legend>Respuestas que cuentan</legend>{v.opciones.filter((o) => !o.sinDato).map((o) => <label key={o.valor} className="casilla"><input type="checkbox" checked={x.vals.includes(o.valor)} onChange={(y) => cambiar(v.id, { vals: v.opciones.map((z) => z.valor).filter((z) => (z === o.valor ? y.target.checked : x.vals.includes(z))) })} /><span>{o.rotulo || "Sin texto"}</span></label>)}</fieldset> : <p>Se calcula el promedio{uno && ` por ${uno}`}.</p>)}</li>; };
  return <Dialogo titulo="Indicadores y cruces" alCerrar={cerrar} acciones={<><Boton onClick={cerrar}>Cancelar</Boton><Boton tipo="principal" motivo={faltaEnUso(e, usan)} onClick={guardar}>{que ? `Añadir ${que}` : "Añadir"}</Boton></>}>
    <p>Un cruce separa los resultados, por ejemplo por región. Cada indicador se puede ajustar después en Indicadores.</p>
    <ul className="sin-uso__lista" tabIndex={0} aria-label="Preguntas">{bloques(e, libres).map((b) => (b.seccion ? [<li key={b.seccion.id} className="sin-uso__seccion">{nombreSeccion(b.seccion)}</li>, ...b.variables.map((v) => fila(v))] : b.variables.map((v) => fila(v))))}{adentro.map(({ grupo, preguntas }) => [<li key={grupo.id} className="sin-uso__seccion">Por cada {nombreRepeticion(grupo)}</li>, ...preguntas.map((p) => fila(p, nombreRepeticion(grupo)))])}</ul></Dialogo>;
}
