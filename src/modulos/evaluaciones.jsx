import { ESTE } from "../textos/lugar.js";
import { FilePlus2, Trash2 } from "lucide-react";
import { useState } from "react";
import { conservarEvaluacion, deEvaluacion, listarEvaluaciones, quitarEvaluacion, traerEvaluacion } from "../datos/evaluaciones.js";
import { olvidarSesion } from "../estado/sesion.js";
import { avisar, cambiar, filtrar, trabajoDeEjemplo } from "../estado/tienda.js";
import { contar, fecha } from "../textos/formatos.js";
import { Boton, Dialogo } from "../ui/piezas.jsx";

const nuevoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** La evaluación abierta y las demás de este navegador. Cada una lleva su ficha y sus registros. */
export function Evaluaciones({ trabajo: t }) {
  const [otras, listar] = useState(listarEvaluaciones), [confirmar, pedir] = useState(null), [error, ponerError] = useState(""), ejemplo = Boolean(t.archivo?.ejemplo && t.ficha.ejemplo && t.ficha.version === 1 && !t.borrador), visibles = otras.filter((x) => x.id !== t.evaluacion);
  // El ejemplo se puede volver a abrir siempre. Las demás se conservan antes de abrir otra
  const pasarA = (x, texto, sinConservar) => {
    const id = t.evaluacion ?? nuevoId();
    if (!ejemplo && !sinConservar && !conservarEvaluacion(t, id, new Date().toISOString())) return pedir({ lleno: true, x, texto });
    olvidarSesion(); filtrar({ texto: "", region: "", tipo: "", resultado: "", periodo: "" }); cambiar(x, texto); pedir(null); ponerError(""); listar(listarEvaluaciones());
  };
  const crear = () => pasarA(deEvaluacion({ ficha: { ...t.ficha, version: 1, ejemplo: false }, evaluacion: nuevoId(), informeFicha: t.informeFicha?.aspecto && { aspecto: t.informeFicha.aspecto } }), "Evaluación creada con la misma ficha");
  const abrir = (x) => { try { pasarA(traerEvaluacion(x.id), `"${x.nombre}" abierta`); } catch { ponerError(`"${x.nombre}" no se puede leer.`); } };
  return (
    <section className="bloque" aria-label="Evaluaciones">
      <div className="bloque__titulo"><h2>Evaluaciones en {ESTE}</h2><p>Cada una lleva su ficha, sus registros y sus decisiones. Abierta: {t.ficha.nombre || "Sin nombre"}, {contar(t.registros.length, "registro", "registros")}.</p></div>
      <div className="botones"><Boton icono={FilePlus2} onClick={crear}>Crear con la misma ficha</Boton>{!ejemplo && <Boton onClick={() => pasarA({ ...deEvaluacion({}), ...trabajoDeEjemplo() }, "Ejemplo abierto")}>Abrir el ejemplo</Boton>}</div>
      {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
      {visibles.length > 0 && <ul className="lista">{visibles.map((x) => <li key={x.id} className="lista__fila lista__fila--fija"><b>{x.nombre || "Sin nombre"}{x.archivo && <span>{x.archivo}</span>}</b><span className="apagado">{contar(x.registros, "registro", "registros")}, {fecha(x.fecha)}</span><div className="botones botones--fila"><Boton className="boton--compacto" aria-label={`Abrir ${x.nombre}`} onClick={() => abrir(x)}>Abrir</Boton><Boton tipo="icono" aria-label={`Borrar ${x.nombre}`} title={`Borrar de ${ESTE}`} onClick={() => pedir({ borrar: x })}><Trash2 size={16} aria-hidden /></Boton></div></li>)}</ul>}
      {confirmar?.borrar && <Dialogo titulo={`Borrar "${confirmar.borrar.nombre}"`} alCerrar={() => pedir(null)} acciones={<><Boton onClick={() => pedir(null)}>Cancelar</Boton><Boton tipo="peligro" onClick={() => { quitarEvaluacion(confirmar.borrar.id); listar(listarEvaluaciones()); pedir(null); avisar(`"${confirmar.borrar.nombre}" borrada`); }}>Borrar evaluación</Boton></>}>
        <p>Se borra de {ESTE} con su ficha y {contar(confirmar.borrar.registros, "registro", "registros")}. No se puede deshacer.</p></Dialogo>}
      {confirmar?.lleno && <Dialogo titulo="Sin espacio en el navegador" alCerrar={() => pedir(null)} acciones={<><Boton onClick={() => pedir(null)}>Cancelar</Boton><Boton tipo="peligro" onClick={() => pasarA(confirmar.x, confirmar.texto, true)}>Reemplazar</Boton></>}>
        <p>"{t.ficha.nombre}" no cabe junto a las demás. Al reemplazarla deja de estar en {ESTE}. Antes, descarga una copia del trabajo.</p></Dialogo>}
    </section>
  );
}
