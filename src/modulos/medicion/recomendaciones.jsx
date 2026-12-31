// Recomendaciones en tabla, con las cifras que sustentan cada una.
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { enLista, nombreIndicador } from "../../dominio/medicion/estandar.js";
import { completos } from "../../dominio/medicion/evaluar.js";
import { nuevaRecomendacion, PRIORIDADES } from "../../dominio/medicion/recomendaciones.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { Boton, Campo, Plegable } from "../../ui/piezas.jsx";

export function Recomendaciones({ estudio: e, personales = {} }) {
  const [abierta, abrir] = useState(""), [retirada, retirar] = useState(null), lista = e.informe?.recomendaciones ?? [], posibles = completos(e), aviso = (x) => personales[`recomendacion:${x.id}`];
  const guardar = (f) => cambiarEstudio((x) => ({ informe: { ...x.informe, recomendaciones: f(x.informe?.recomendaciones ?? []) } })), poner = (id, y) => guardar((l) => l.map((x) => (x.id === id ? { ...x, ...y } : x)));
  const anadir = () => { const l = nuevaRecomendacion(lista); guardar(() => l); abrir(l.at(-1).id); }, devolver = () => { guardar((l) => [...l.slice(0, retirada.lugar), retirada.x, ...l.slice(retirada.lugar)]); retirar(null); };
  const sin = lista.filter((x) => x.texto?.trim() && !(x.indicadores ?? []).some((id) => posibles.some((i) => i.id === id))).length;
  return (
    <Plegable clase="informes__textos" titulo="Tabla de recomendaciones" estado={lista.some(aviso) ? "Posible dato personal" : lista.length ? (sin ? `${sin} sin indicador` : lista.length) : "Ninguna"}><p className="apagado">El informe las ordena por prioridad y pone la cifra vigente de los indicadores que las sustentan.</p>
      {lista.map((x, k) => { const van = x.indicadores ?? [], nombre = `Recomendación ${k + 1}`; return <details key={x.id} className="matriz" open={abierta === x.id} onToggle={(y) => { if (y.currentTarget.open) abrir(x.id); else if (abierta === x.id) abrir(""); }}>
        <summary>{x.texto?.trim() || nombre}<span className="apagado">{[x.prioridad ? `Prioridad ${x.prioridad.toLowerCase()}` : "Sin prioridad", x.dirigida || "Sin destinatario"].join(". ")}</span></summary>
        <div role="group" aria-label={nombre}>
          <Campo rotulo="Recomendación" nota={aviso(x) ? `Posible dato personal: ${enLista(aviso(x))}.` : undefined}><textarea rows={3} value={x.texto ?? ""} onChange={(y) => poner(x.id, { texto: y.target.value })} /></Campo>
          <Campo rotulo="Dirigida a"><input value={x.dirigida ?? ""} onChange={(y) => poner(x.id, { dirigida: y.target.value })} /></Campo>
          <Campo rotulo="Prioridad"><select value={x.prioridad ?? ""} onChange={(y) => poner(x.id, { prioridad: y.target.value })}><option value="">Sin prioridad</option>{PRIORIDADES.map((p) => <option key={p}>{p}</option>)}</select></Campo>
          <Campo rotulo="Plazo"><input value={x.plazo ?? ""} onChange={(y) => poner(x.id, { plazo: y.target.value })} /></Campo>
          {posibles.length > 0 && <fieldset className="casillas"><legend>Indicadores que la sustentan</legend>{posibles.map((i) => <label key={i.id} className="casilla"><input type="checkbox" checked={van.includes(i.id)} onChange={(y) => poner(x.id, { indicadores: y.target.checked ? [...van, i.id] : van.filter((z) => z !== i.id) })} />{nombreIndicador(i)}</label>)}</fieldset>}
          <div className="botones"><Boton icono={Trash2} onClick={() => { retirar({ x, lugar: lista.indexOf(x) }); guardar((l) => l.filter((y) => y.id !== x.id)); }}>Quitar recomendación</Boton></div></div></details>; })}
      {retirada && <p className="apagado" role="status">Recomendación retirada. <Boton tipo="enlace" onClick={devolver}>Deshacer</Boton></p>}
      <div className="botones"><Boton icono={Plus} onClick={anadir}>Añadir recomendación</Boton></div></Plegable>
  );
}
