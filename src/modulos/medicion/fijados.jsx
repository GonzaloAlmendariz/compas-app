import { Lock, LockOpen } from "lucide-react";
import { CONTINUO, MEDICIONES, nombreMedicion } from "../../dominio/medicion/estandar.js";
import { abrir, faltaParaAbrir, faltaParaFijar, fijadaEn, fijar, historiaDe } from "../../dominio/medicion/fijados.js";
import { useSesion } from "../../estado/sesion.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, Resultado } from "../../ui/piezas.jsx";

const paso = (p) => `${p.accion === "fijar" ? "Fijados" : "Abiertos"} el ${fecha(p.fecha)} por ${p.autor}${p.motivo ? `. Motivo: ${p.motivo}` : ""}`;

/** Los datos de cada medición, abiertos o fijados. */
export function Fijados({ e, orden }) {
  const [form, poner] = useSesion("entregas.fijar", null), filas = MEDICIONES.map((m) => ({ m, n: orden.registros.filter((r) => r.fuente.medicion === m.id).length })).filter((x) => x.n || historiaDe(e, x.m.id).length);
  if (!filas.some((x) => x.m.id !== CONTINUO)) return null; // un registro continuo no se cierra
  const abre = form && fijadaEn(e, form.m), falta = form && (abre ? faltaParaAbrir(form) : faltaParaFijar(form)), nombre = form && nombreMedicion(form.m).toLowerCase();
  const guardar = () => { const x = { ...form, fecha: hoyIso() }; cambiarEstudio((s) => ({ ...(abre ? abrir(s, form.m, x) : fijar(s, orden, form.m, x)), ...(s.revisor.trim() ? {} : { revisor: form.autor.trim() }) }), abre ? `Datos de ${nombre} abiertos` : `Datos de ${nombre} fijados`); poner(null); };
  return (
    <section className="bloque" aria-label="Datos por medición">
      <div className="bloque__titulo"><h2>Datos por medición</h2><p>Al fijar los datos de una medición, sus fuentes y decisiones no se pueden cambiar mientras se trabaja en la siguiente. Se abren otra vez con un motivo, y el expediente lo informa.</p></div>
      <ul className="lista">{filas.map(({ m, n }) => { const f = fijadaEn(e, m.id), h = historiaDe(e, m.id); return (
        <li key={m.id} className="lista__fila lista__fila--fija fijados__fila"><b>{m.nombre}<span>{contar(n, "registro", "registros")}{f?.pendientes > 0 && `, ${f.pendientes === 1 ? "1 dato quedó" : `${f.pendientes} datos quedaron`} por revisar`}</span></b>
          <div><Resultado r={f ? { tono: "bien", nombre: "Fijados" } : { tono: "incompleto", nombre: "Abiertos" }} />{h.length > 0 && <p>{paso(h.at(-1))}</p>}{h.length > 1 && <details><summary>Historial</summary><ul>{h.slice(0, -1).reverse().map((p, i) => <li key={i}>{paso(p)}</li>)}</ul></details>}</div>
          {form?.m !== m.id && <Boton icono={f ? LockOpen : Lock} className="boton--compacto" aria-label={`${f ? "Abrir" : "Fijar"} los datos de ${m.nombre.toLowerCase()}`} onClick={() => poner({ m: m.id, autor: e.revisor, motivo: "" })}>{f ? "Abrir datos" : "Fijar datos"}</Boton>}</li>); })}</ul>
      {form && <form className="notas__nueva" aria-label={`${abre ? "Abrir" : "Fijar"} los datos de ${nombre}`} onSubmit={(x) => { x.preventDefault(); if (!falta) guardar(); }}>
        <h3>{abre ? "Abrir" : "Fijar"} los datos de {nombre}</h3>
        <div className="rejilla rejilla--justa"><Campo rotulo="Persona responsable"><input type="text" autoFocus={!form.autor} value={form.autor} onChange={(x) => poner({ ...form, autor: x.target.value })} /></Campo>
          {abre && <Campo rotulo="Motivo" nota="Por ejemplo, llegó una fuente atrasada"><input type="text" autoFocus={Boolean(form.autor)} value={form.motivo} onChange={(x) => poner({ ...form, motivo: x.target.value })} /></Campo>}</div>
        <div className="botones"><Boton type="submit" tipo="principal" motivo={falta}>{abre ? "Abrir datos" : "Fijar datos"}</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div>
      </form>}
    </section>
  );
}
