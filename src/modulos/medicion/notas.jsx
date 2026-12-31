import { PencilLine, Plus, Trash2 } from "lucide-react";
import { nombreIndicador, nombreMedicion } from "../../dominio/medicion/estandar.js";
import { RELACION, faltaEnNota, guardarNota, notasDe, quitarNota } from "../../dominio/medicion/notas.js";
import { useSesion } from "../../estado/sesion.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo } from "../../ui/piezas.jsx";

/** Lo que dijeron personas o documentos sobre la cifra de un indicador. No la cambia y lleva siempre su fuente. */
export function Notas({ e, m }) {
  const i = e.indicador, l = notasDe(e, i.id, m), [nota, poner] = useSesion("resultados.nota", null), abierta = nota?.indicador === i.id && nota.medicion === m ? nota : null, falta = abierta && faltaEnNota(abierta);
  const guardar = () => { cambiarEstudio((s) => ({ ...guardarNota(s, { ...abierta, fecha: hoyIso() }), ...(s.revisor.trim() ? {} : { revisor: abierta.autor.trim() }) }), abierta.id ? "Nota corregida" : "Nota agregada"); poner(null); }, poneN = (c) => poner({ ...abierta, ...c });
  return (
    <section className="bloque" aria-label="Notas del indicador">
      <div className="bloque__titulo bloque__titulo--accion"><h2>Notas</h2>{!abierta && <Boton icono={Plus} onClick={() => poner({ indicador: i.id, medicion: m, relacion: "explica", texto: "", fuente: "", autor: e.revisor })}>Agregar nota</Boton>}</div>
      {!l.length && !abierta && <p className="apagado">Entrevistas, grupos focales, observación o documentos que ayudan a leer esta cifra.</p>}
      {l.length > 0 && <ul className="notas">{l.map((n) => n.id === abierta?.id ? null : <li key={n.id}><small className={n.relacion === "contradice" ? "tono--medio" : undefined}>{RELACION[n.relacion]}</small><blockquote>{n.texto}</blockquote>
        <div className="notas__pie"><small>{n.fuente}. Registró {n.autor}, {fecha(n.fecha)}</small><div className="botones botones--fila"><Boton tipo="icono" aria-label={`Corregir la nota de ${n.fuente}`} title="Corregir la nota" onClick={() => poner({ ...n })}><PencilLine size={16} aria-hidden /></Boton><Boton tipo="icono" aria-label={`Quitar la nota de ${n.fuente}`} title="Quitar la nota" onClick={() => cambiarEstudio((s) => quitarNota(s, n.id), "Nota retirada")}><Trash2 size={16} aria-hidden /></Boton></div></div></li>)}</ul>}
      {abierta && <form className="notas__nueva" aria-label="Datos de la nota" onSubmit={(x) => { x.preventDefault(); if (!falta) guardar(); }}>
        <Campo rotulo="Nota" nota={`Sobre "${nombreIndicador(i)}", ${nombreMedicion(m).toLowerCase()}. Sin nombres de las personas entrevistadas`}><textarea rows={3} autoFocus value={abierta.texto} onChange={(x) => poneN({ texto: x.target.value })} /></Campo>
        <div className="rejilla rejilla--justa"><Campo rotulo="Fuente de la nota" nota="Por ejemplo, grupo focal con 8 personas"><input type="text" value={abierta.fuente} onChange={(x) => poneN({ fuente: x.target.value })} /></Campo>
          <Campo rotulo="Relación con la cifra"><select value={abierta.relacion} onChange={(x) => poneN({ relacion: x.target.value })}>{Object.entries(RELACION).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Campo>
          <Campo rotulo="Persona que la registra"><input type="text" value={abierta.autor} onChange={(x) => poneN({ autor: x.target.value })} /></Campo></div>
        <div className="botones"><Boton type="submit" tipo="principal" motivo={falta}>{abierta.id ? "Guardar nota" : "Agregar"}</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div>
      </form>}
    </section>
  );
}
