// Las preguntas que un informe muestra por sí solas: cuáles van y qué comenta el equipo de cada una.
import { crucesDePreguntas } from "../../datos/pptx.js";
import { claveDePregunta, posiblesEnInforme, preguntasEnInforme } from "../../dominio/medicion/informe-preguntas.js";
import { enLista, nombreVariable } from "../../dominio/medicion/estandar.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { CampoConCifras } from "../../ui/campo-cifras.jsx";
import { Plegable } from "../../ui/piezas.jsx";

/** m: informe vigente. sola: el estudio no tiene indicadores y el informe necesita al menos una pregunta */
export function PreguntasDelInforme({ estudio: e, m, archivo, sola, citas, cifras, personales }) {
  const posibles = posiblesEnInforme(e), van = new Set(preguntasEnInforme(e).map((v) => v.id)); if (!posibles.length) return null;
  const incluir = (id, si) => cambiarEstudio((x) => { const { sinPreguntas = [], ...resto } = x.informe ?? {}, l = si ? sinPreguntas.filter((y) => y !== id) : [...sinPreguntas, id]; return { informe: { ...resto, ...(l.length && { sinPreguntas: l }) } }; });
  const comentar = (id, t) => cambiarEstudio((x) => ({ informe: { ...x.informe, comentarios: { ...x.informe?.comentarios, [claveDePregunta(id)]: t } } })), ultima = (id) => sola && van.size === 1 && van.has(id);
  return <Plegable clase="informes__textos" titulo={sola ? "Preguntas incluidas" : "Preguntas sin indicador"} estado={`${van.size} de ${posibles.length}`}>
    <fieldset className="casillas" aria-label="Preguntas incluidas">{posibles.map((v) => <label key={v.id} className="casilla"><input type="checkbox" checked={van.has(v.id)} disabled={ultima(v.id)} title={ultima(v.id) ? "El informe necesita al menos una pregunta" : undefined} onChange={(x) => incluir(v.id, x.target.checked)} />{nombreVariable(v)}</label>)}</fieldset>
    {archivo === "presentacion" && m.solas.some((q) => q.grupos.length) && !crucesDePreguntas(m) && <p className="apagado">Son demasiadas láminas por cruce. La presentación lleva el total de cada pregunta y el informe en Word, los cruces.</p>}
    {archivo !== "resumen" && van.size > 0 && <details className="matriz"><summary>Comentarios por pregunta<span className="apagado">Opcionales</span></summary><div>{posibles.filter((v) => van.has(v.id)).map((v) => { const clave = `comentario:${claveDePregunta(v.id)}`; return <CampoConCifras key={v.id} rotulo={nombreVariable(v)} citas={citas} cifras={cifras} nota={personales[clave] ? `Posible dato personal: ${enLista(personales[clave])}.` : ""} valor={e.informe?.comentarios?.[claveDePregunta(v.id)] ?? ""} alCambiar={(t) => comentar(v.id, t)} />; })}</div></details>}
  </Plegable>;
}
