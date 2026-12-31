// Una evaluación que se llenó en papel o que no pasó por Kobo. Se registra con las mismas respuestas de la ficha.
import { PencilLine, Trash2 } from "lucide-react";
import { useRef } from "react";
import { conSolas, nombresDe } from "../dominio/ficha.js";
import { registroAMano, revisarAMano, seccionesPara } from "../dominio/registros.js";
import { clave, fechaIso, limpio } from "../dominio/util.js";
import { useSesion } from "../estado/sesion.js";
import { cambiar, useEstado } from "../estado/tienda.js";
import { contar, fecha, hoyIso } from "../textos/formatos.js";
import { Boton, Campo } from "../ui/piezas.jsx";
import { Varias } from "../ui/varias.jsx";

const nuevoId = () => globalThis.crypto?.randomUUID?.() ?? `mano-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const Lista = ({ de, ...p }) => <select {...p}><option value="">Elegir</option>{de.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select>;

export function RegistroAMano() {
  const { trabajo: { ficha, registros, archivo, periodos } } = useEstado(), [visto, poner] = useSesion("registro.mano", null, true), form = useRef(null), hoy = hoyIso(), N = nombresDe(ficha), K = ficha.campos, { region = [], tipo: tipos } = ficha.catalogos;
  const d = visto?.id && !registros.some((r) => r.uuid === visto.id) ? null : visto; // la evaluación que se corregía ya no está
  const manuales = registros.filter((r) => r.manual), nuevo = () => ({ id: null, datos: { [K.fecha]: hoy, ...(tipos.length === 1 && { [K.tipo]: tipos[0].valor }), ...(K.evaluador && { [K.evaluador]: limpio(d?.datos[K.evaluador]) }) } });
  const enfocar = () => setTimeout(() => form.current?.querySelector("input")?.focus(), 0), datos = d?.datos ?? {}, v = (c) => datos[c] ?? "", dar = (c) => (x) => poner({ ...d, datos: { ...datos, [c]: x.target.value } });
  const { falta, avisos, sin, repetida } = revisarAMano(ficha, datos, archivo?.ejemplo ? [] : registros.filter((r) => r.uuid !== d?.id), hoy), tipo = tipos.find((t) => clave(t.valor) === clave(v(K.tipo)))?.valor;
  const guardar = () => {
    const x = registroAMano(ficha, datos, d.id ?? nuevoId(), new Date().toISOString().slice(0, 19)), otros = archivo?.ejemplo ? [] : registros;
    cambiar((t) => ({ registros: d.id ? otros.map((r) => (r.uuid === d.id ? x : r)) : [...otros, x], ...(!d.id && { archivo: archivo && !archivo.ejemplo ? archivo : { nombre: "Registro a mano", cargado: hoy, ejemplo: false } }), ...(d.id && { correcciones: t.correcciones.filter((c) => c.uuid !== d.id || limpio(x.valores[c.columna]) === limpio(registros.find((y) => y.uuid === d.id)?.valores[c.columna])) }), ...(archivo?.ejemplo && { correcciones: [], decisiones: { repetidos: {}, homonimos: {} }, periodos: [], mejoras: [] }) }), `${limpio(v(K.codigo))} ${d.id ? "corregido" : "registrado"}`);
    poner(nuevo()); enfocar(); form.current?.scrollIntoView?.({ block: "nearest" });
  };
  const quitar = (r) => cambiar((t) => ({ registros: t.registros.filter((x) => x.uuid !== r.uuid), correcciones: t.correcciones.filter((c) => c.uuid !== r.uuid) }), `${r.valores[K.codigo]} retirado`);
  const fila = (c, titulo, campo, nota) => <div key={c} className="transcribir__fila transcribir__fila--dos" role="group" aria-label={titulo}><div><b>{titulo}</b>{nota && <small>{nota}</small>}</div><div>{campo}{avisos[c] && <small className="tono--medio">{avisos[c]}</small>}</div></div>;
  return (
    <section className="bloque" aria-label="Registro a mano">
      <div className="bloque__titulo"><h2>Registro a mano</h2><p>Para una evaluación llenada en papel. Lleva los mismos criterios de la ficha y se mantiene al cargar otro archivo.</p></div>
      {!d ? <div className="botones"><Boton icono={PencilLine} onClick={() => { poner(nuevo()); enfocar(); }}>Registrar una evaluación</Boton></div> : (
        <form ref={form} className="columna" aria-label="Evaluación" onSubmit={(x) => { x.preventDefault(); if (!falta) guardar(); }}>
          {archivo?.ejemplo && <p className="apagado">La primera evaluación reemplaza los datos de ejemplo. Se puede deshacer.</p>}
          <div className="rejilla rejilla--justa">
            <Campo rotulo="Código"><input type="text" autoComplete="off" value={v(K.codigo)} onChange={dar(K.codigo)} /></Campo>
            <Campo rotulo="Nombre"><input type="text" autoComplete="off" value={v(K.nombre)} onChange={dar(K.nombre)} /></Campo>
            <Campo rotulo={N.region}>{region.length ? <Lista de={region} value={v(K.region)} onChange={dar(K.region)} /> : <input type="text" value={v(K.region)} onChange={dar(K.region)} />}</Campo>
            {tipos.length > 1 && <Campo rotulo={N.tipo}><Lista de={tipos} value={v(K.tipo)} onChange={dar(K.tipo)} /></Campo>}
            <Campo rotulo="Fecha de la evaluación" nota={avisos[K.fecha]}><input type="date" max={hoy} value={v(K.fecha)} onChange={dar(K.fecha)} /></Campo>
            {K.evaluador && <Campo rotulo="Persona que evaluó"><input type="text" value={v(K.evaluador)} onChange={dar(K.evaluador)} /></Campo>}
          </div>
          {repetida && <p className="aviso aviso--medio">Ya hay una evaluación de ese código y tipo{periodos?.length > 0 && " en el mismo periodo"}. Si guardas esta, pasa a Por revisar como repetida.</p>}
          {tipo ? seccionesPara(ficha, tipo).map((s) => <div key={s.id}><h3 className="transcribir__seccion">{s.nombre}</h3>
            {s.criterios.map((c) => fila(c.columna, c.texto, c.clase === "numero" ? <input type="text" inputMode="decimal" autoComplete="off" aria-label={c.texto} value={v(c.columna)} onChange={dar(c.columna)} /> : c.clase === "varias" ? <Varias v={conSolas(c)} valor={v(c.columna)} alCambiar={(y) => poner({ ...d, datos: { ...datos, [c.columna]: y } })} /> : <Lista de={c.opciones} aria-label={c.texto} value={v(c.columna)} onChange={dar(c.columna)} />, c.clase === "numero" && `De ${c.minimo} a ${c.maximo}${c.unidad ? ` ${c.unidad}` : ""}`))}</div>) : <p className="apagado">Los criterios aparecen al elegir: {N.tipo}.</p>}
          {tipo && sin.length > 0 && <p className="apagado">{sin.length === 1 ? "1 criterio sin respuesta pasará" : `${sin.length} criterios sin respuesta pasarán`} a Por revisar.</p>}
          <div className="botones"><Boton type="submit" tipo="principal" motivo={falta}>{d.id ? "Guardar corrección" : "Guardar y seguir"}</Boton><Boton onClick={() => poner(null)}>Cerrar</Boton></div>
        </form>)}
      {manuales.length > 0 && <><h3>{contar(manuales.length, "evaluación registrada", "evaluaciones registradas")} a mano</h3>
        <ul className="lista">{[...manuales].reverse().slice(0, 50).map((r) => { const c = limpio(r.valores[K.codigo]); return <li key={r.uuid} className="lista__fila lista__fila--fija"><b>{c}</b><span>{fecha(fechaIso(r.valores[K.fecha])) || "Sin fecha"}</span><div className="botones botones--fila"><Boton tipo="icono" aria-label={`Corregir ${c}`} title="Corregir" onClick={() => { poner({ id: r.uuid, datos: r.valores }); enfocar(); }}><PencilLine size={16} aria-hidden /></Boton><Boton tipo="icono" aria-label={`Quitar ${c}`} title="Quitar la evaluación" onClick={() => quitar(r)}><Trash2 size={16} aria-hidden /></Boton></div></li>; })}</ul>{manuales.length > 50 && <p className="apagado">Se muestran las últimas 50. Todas están en Resultados.</p>}</>}
    </section>
  );
}
