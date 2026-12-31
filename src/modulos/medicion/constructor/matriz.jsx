// Indicadores de una matriz que ya existe, en Excel, en Word o copiada: se revisan en una lista y entran al mapa por definir.
import { FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { leerArchivo } from "../../../datos/kobo.js";
import { leerDocx } from "../../../datos/leer-docx.js";
import { filasDeTexto, filasDeWord, leerMatriz } from "../../../datos/leer-matriz.js";
import { conMatriz } from "../../../dominio/medicion/editar.js";
import { TIPOS, conTipo, enLista, metaEnTexto } from "../../../dominio/medicion/estandar.js";
import { clave } from "../../../dominio/util.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { contar } from "../../../textos/formatos.js";
import { Boton, Dialogo } from "../../../ui/piezas.jsx";

const SIN_COLUMNA = "No se encontró una columna con el título \"Indicador\"";
export function TraerIndicadores({ e, alCerrar }) {
  const entrada = useRef(null), [texto, escribir] = useState(""), [leido, poner] = useState(null), [error, avisar] = useState(""), [elegidos, elegir] = useState([]);
  const ya = new Set(e.indicadores.map((i) => clave(i.nombre)));
  const revisar = (m) => { if (!m?.indicadores.length) return avisar(m ? "La matriz no tiene indicadores debajo de su encabezado." : `${SIN_COLUMNA}.`); avisar(""); poner(m); elegir(m.indicadores.map((_, k) => k).filter((k) => !ya.has(clave(m.indicadores[k].nombre)))); };
  const abrir = async (f) => { try { const b = new Uint8Array(await f.arrayBuffer()); revisar(leerMatriz(/\.docx?$/i.test(f.name) ? filasDeWord(leerDocx(b)) : leerArchivo(f.name, b).map((h) => h.filas))); } catch (x) { avisar(`${f.name}: ${x.message}.`); } };
  const nombreDe = (i) => TIPOS.find((t) => t.id === i.tipo).nombre, lista = leido?.indicadores ?? [];
  const van = conMatriz(e, elegidos.map((k) => lista[k])), guardar = () => { cambiarEstudio(() => van, elegidos.length === 1 ? "1 indicador añadido" : `${elegidos.length} indicadores añadidos`); alCerrar(); };
  if (!leido) return <Dialogo titulo="Traer indicadores" alCerrar={alCerrar} acciones={<><Boton onClick={alCerrar}>Cancelar</Boton><Boton tipo="principal" motivo={texto.trim() ? "" : "Falta pegar la matriz"} onClick={() => revisar(leerMatriz([filasDeTexto(texto)]))}>Revisar indicadores</Boton></>}>
    <input ref={entrada} type="file" accept=".xlsx,.docx,.ods,.csv" hidden aria-label="Matriz de indicadores" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0]); x.target.value = ""; }} />
    <div className="traer"><Boton icono={FileUp} onClick={() => entrada.current.click()}>Abrir archivo</Boton><span className="apagado">Matriz o marco lógico en Excel (.xlsx) o Word (.docx)</span></div>
    <label className="campo"><span>Tabla copiada</span><textarea rows={8} value={texto} onChange={(x) => escribir(x.target.value)} placeholder={"Indicador\tMeta\nPorcentaje de hogares con agua segura\t80 %"} /></label>
    {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}</Dialogo>;
  return <Dialogo titulo="Traer indicadores" alCerrar={alCerrar} acciones={<><Boton onClick={() => poner(null)}>Volver</Boton><Boton tipo="principal" motivo={elegidos.length ? "" : "Falta elegir un indicador"} onClick={guardar}>{elegidos.length ? `Añadir ${contar(elegidos.length, "indicador", "indicadores")}` : "Añadir indicadores"}</Boton></>}>
    <div className="leidas"><p className="apagado">Entran con su nombre, su tipo y su meta. Las variables de cada uno se eligen en el mapa.{van.uno && van.uno !== e.uno && ` Cada registro se llamará "${van.uno}".`}{leido.varias && ` De las metas por periodo se toma "${leido.varias}".`}</p>
      <ul className="leidas__lista">{lista.map((i, k) => <li key={k}><label className="casilla"><input type="checkbox" checked={elegidos.includes(k)} onChange={(x) => elegir(x.target.checked ? [...elegidos, k].sort((a, b) => a - b) : elegidos.filter((y) => y !== k))} /><span>{i.nombre}<small>{nombreDe(i)}. {i.meta === null ? "Sin meta" : `Meta: ${metaEnTexto(e, conTipo(i, i.tipo))}`}</small>{i.definicion && <small>{i.definicion}</small>}{ya.has(clave(i.nombre)) && <small className="tono--medio">Ya hay un indicador con este nombre.</small>}{i.avisos.map((a) => <small key={a} className="tono--medio">{a}.</small>)}</span></label></li>)}</ul>
      {leido.omitidas.length > 0 && <p className="apagado">{contar(leido.omitidas.length, "fila repetida no entra", "filas repetidas no entran")}: {enLista(leido.omitidas.map((o) => `"${o.nombre}"`))}.</p>}</div></Dialogo>;
}
