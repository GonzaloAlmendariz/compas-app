// Valores de referencia de otra fuente, para poner junto a las cifras del informe.
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { enLista, nombreIndicador, nombreMedicion } from "../../dominio/medicion/estandar.js";
import { completos } from "../../dominio/medicion/evaluar.js";
import { medicionesConDatos } from "../../dominio/medicion/indicador.js";
import { nuevaReferencia } from "../../dominio/medicion/referencias.js";
import { numero } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { Boton, Campo, Plegable } from "../../ui/piezas.jsx";

export function Referencias({ estudio: e, personales = {} }) {
  const [abierta, abrir] = useState(""), [retirada, retirar] = useState(null), lista = e.informe?.referencias ?? [], posibles = completos(e), ms = medicionesConDatos(e);
  const guardar = (f) => cambiarEstudio((x) => ({ informe: { ...x.informe, referencias: f(x.informe?.referencias ?? []) } })), poner = (id, y) => guardar((l) => l.map((x) => (x.id === id ? { ...x, ...y } : x)));
  const anadir = () => { const l = nuevaReferencia(lista, posibles[0].id); guardar(() => l); abrir(l.at(-1).id); }, devolver = () => { guardar((l) => [...l.slice(0, retirada.lugar), retirada.x, ...l.slice(retirada.lugar)]); retirar(null); };
  if (!posibles.length) return null;
  return (
    <Plegable clase="informes__textos" titulo="Valores de referencia" estado={Object.keys(personales).some((k) => k.startsWith("referencia:")) ? "Posible dato personal" : lista.length || "Ninguno"}><p className="apagado">Cifras de otra fuente, como una encuesta nacional. El informe las pone junto a las del estudio, con la diferencia.</p>
      {lista.map((x) => { const i = posibles.find((y) => y.id === x.indicador), nombre = i ? nombreIndicador(i) : "Indicador retirado", mal = String(x.valor ?? "").trim() && numero(x.valor) === null; return <details key={x.id} className="matriz" open={abierta === x.id} onToggle={(y) => { if (y.currentTarget.open) abrir(x.id); else if (abierta === x.id) abrir(""); }}>
        <summary>{nombre}<span className="apagado">{[numero(x.valor) === null ? "Sin valor" : `${numero(x.valor)}${i?.tipo === "porcentaje" || i?.pct ? "\u00a0%" : ""}`, x.fuente || "Sin fuente"].join(". ")}</span></summary>
        <div role="group" aria-label={nombre}>
          <Campo rotulo="Indicador"><select value={x.indicador} onChange={(y) => poner(x.id, { indicador: y.target.value })}>{!i && <option value={x.indicador}>Indicador retirado</option>}{posibles.map((y) => <option key={y.id} value={y.id}>{nombreIndicador(y)}</option>)}</select></Campo>
          {ms.length > 1 && <Campo rotulo="Medición"><select value={x.medicion ?? ""} onChange={(y) => poner(x.id, { medicion: y.target.value })}><option value="">La última</option>{ms.map((m) => <option key={m.id} value={m.id}>{nombreMedicion(m.id)}</option>)}</select></Campo>}
          <Campo rotulo="Valor de referencia" nota={mal ? "Escribe solo el número, como 62.5." : undefined}><input inputMode="decimal" value={x.valor ?? ""} onChange={(y) => poner(x.id, { valor: y.target.value })} /></Campo>
          <Campo rotulo="Fuente y año" nota={personales[`referencia:${x.id}`] ? `Posible dato personal: ${enLista(personales[`referencia:${x.id}`])}.` : undefined}><input value={x.fuente ?? ""} onChange={(y) => poner(x.id, { fuente: y.target.value })} /></Campo>
          <div className="botones"><Boton icono={Trash2} onClick={() => { retirar({ x, lugar: lista.indexOf(x) }); guardar((l) => l.filter((y) => y.id !== x.id)); }}>Quitar valor</Boton></div></div></details>; })}
      {retirada && <p className="apagado" role="status">Valor retirado. <Boton tipo="enlace" onClick={devolver}>Deshacer</Boton></p>}
      <div className="botones"><Boton icono={Plus} onClick={anadir}>Añadir valor</Boton></div></Plegable>
  );
}
