// La guía para comenzar un estudio: las preguntas, los indicadores que se quieran calcular con ellas y una prueba, antes de crear nada.
import { ArrowLeft, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { CUENTAS, TIPOS, agregarIndicador, agregarPregunta, borradorNuevo, cambiarIndicador, cambiarPregunta, cambiarTipo, estudioDesde, faltaEnBorrador, indicadorDe, juntoCon, nombrePropuesto, plural, quitarOpcion, quitarPregunta, resultadosDePrueba, sirvenPara, unidadDicha } from "../../dominio/medicion/comienzo.js";
import { admite, enFormulario, esAuto, esPct, metaEnTexto } from "../../dominio/medicion/estandar.js";
import { aSerie, deSerie } from "../../dominio/medicion/fechas.js";
import { casosEnTexto } from "../../dominio/medicion/indicador.js";
import { useSesion } from "../../estado/sesion.js";
import { contar, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, CampoNumero } from "../../ui/piezas.jsx";
import { conUnidad } from "../../ui/rango.jsx";
import { Telefono } from "./constructor/formulario.jsx";
import { RepartoDe } from "./reparto.jsx";

const alEntrar = (f) => (x) => { if (x.key === "Enter") { x.preventDefault(); f(); } };

export function Guia({ base, crear, ir }) {
  const [b, poner] = useSesion("guia.preguntas", borradorNuevo()), [nuevo] = useState(base), [enfocar, alAnadir] = useState(null), hoy = hoyIso(), falta = faltaEnBorrador(b), e = useMemo(() => estudioDesde(nuevo, b, hoy), [nuevo, b, hoy]);
  const sumar = (tras) => { const x = agregarPregunta(b, tras); poner(x.b); alAnadir(`p${x.id}`); };
  return (
    <div className="guia-nuevo">
      <header className="guia-nuevo__titulo"><Boton tipo="plano" icono={ArrowLeft} onClick={() => ir("estudios")}>Estudios</Boton><h1>Estudio nuevo</h1></header>
      <div className="guia-nuevo__campos">
        <section className="bloque" aria-label="Datos del estudio"><div className="rejilla rejilla--tres">
          <Campo rotulo="Nombre del estudio"><input type="text" autoFocus placeholder="Satisfacción con el servicio" value={b.estudio} onChange={(x) => poner({ ...b, estudio: x.target.value })} /></Campo>
          <Campo rotulo="Se llena una vez por cada"><input type="text" placeholder="persona" value={b.uno} onChange={(x) => poner({ ...b, uno: x.target.value })} /></Campo>
          <Campo rotulo="En plural"><input type="text" placeholder="personas" value={b.varios ?? plural(b.uno)} onChange={(x) => poner({ ...b, varios: x.target.value })} /></Campo></div></section>
        <section className="bloque" aria-labelledby="guia-preguntas"><div className="bloque__titulo"><h2 id="guia-preguntas">Preguntas</h2></div>
          {b.preguntas.length > 0 && <ol className="guia-lista">{b.preguntas.map((p, k) => <Pregunta key={p.id} b={b} p={p} n={k + 1} poner={poner} foco={enfocar === `p${p.id}`} sigue={() => sumar(p.id)} />)}</ol>}
          <div><Boton icono={Plus} onClick={() => sumar()}>Agregar pregunta</Boton></div></section>
        <section className="bloque" aria-labelledby="guia-indicadores"><div className="bloque__titulo"><h2 id="guia-indicadores">Indicadores (opcional)</h2><p>Cifras que se calculan con las respuestas, como un porcentaje o un promedio. También se pueden definir después.</p></div>
          {b.indicadores.length > 0 && <ul className="guia-lista">{b.indicadores.map((i, k) => <Indicador key={i.id} b={b} i={i} n={k + 1} poner={poner} />)}</ul>}
          <div><Boton icono={Plus} onClick={() => poner(agregarIndicador(b))}>Agregar indicador</Boton></div></section>
        <footer className="guia-nuevo__pie"><Boton tipo="principal" motivo={falta} onClick={() => crear(e, "inicio")}>Crear estudio</Boton><Boton tipo="enlace" onClick={() => crear(nuevo, "estandar")}>Crear en blanco</Boton></footer>
      </div>
      <Prueba key={JSON.stringify(e?.variables.filter((v) => v.clase !== "calculada").map((v) => [v.id, v.clase, v.opciones?.map((o) => o.valor)]))} e={e} hoy={hoy} falta={falta} />
    </div>
  );
}

function Pregunta({ b, p, n, poner, foco, sigue }) {
  const cambia = (c) => poner(cambiarPregunta(b, p.id, c)), opcion = (k, t) => cambia({ opciones: p.opciones.with(k, t) }), [nueva, enfocar] = useState(-1), otra = () => { enfocar(p.opciones.length); cambia({ opciones: [...p.opciones, ""] }); };
  return <li className="guia-pregunta">
    <div className="guia-pregunta__fila"><b aria-hidden>{n}</b><input type="text" aria-label={`Pregunta ${n}`} placeholder={n === 1 ? "¿Cómo califica la atención que recibió?" : ""} autoFocus={foco} value={p.texto} onChange={(x) => cambia({ texto: x.target.value })} onKeyDown={alEntrar(sigue)} />
      <select aria-label={`Tipo de respuesta de la pregunta ${n}`} value={p.tipo} onChange={(x) => poner(cambiarTipo(b, p.id, x.target.value))}>{TIPOS.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select>
      <Boton tipo="icono" aria-label={`Quitar la pregunta ${n}`} title="Quitar" onClick={() => poner(quitarPregunta(b, p.id))}><X size={16} aria-hidden /></Boton></div>
    {["una", "varias", "escala"].includes(p.tipo) && <div className="guia-opciones" role="group" aria-label={`Respuestas de la pregunta ${n}`}>{p.opciones.map((o, k) => <div key={k} className="guia-opcion">{p.tipo === "escala" && <i title={`Vale ${k + 1}`}>{k + 1}</i>}<input type="text" aria-label={`Respuesta ${k + 1} de la pregunta ${n}`} placeholder={`Respuesta ${k + 1}`} autoFocus={k === nueva} value={o} onChange={(x) => opcion(k, x.target.value)} onKeyDown={alEntrar(otra)} />{p.opciones.length > 2 && <Boton tipo="icono" aria-label={`Quitar la respuesta ${k + 1} de la pregunta ${n}`} title="Quitar" onClick={() => poner(quitarOpcion(b, p.id, k))}><X size={14} aria-hidden /></Boton>}</div>)}<Boton tipo="plano" icono={Plus} className="boton--compacto" onClick={otra}>Respuesta</Boton></div>}
    {p.tipo === "numero" && <div className="guia-pregunta__numero rejilla rejilla--tres"><Campo rotulo="Unidad"><input type="text" placeholder="años" value={p.unidad ?? unidadDicha(p.texto)} onChange={(x) => cambia({ unidad: x.target.value })} /></Campo><Campo rotulo="Mínimo admitido"><CampoNumero valor={p.minimo} alCambiar={(x) => cambia({ minimo: x })} /></Campo><Campo rotulo="Máximo admitido"><CampoNumero valor={p.maximo} alCambiar={(x) => cambia({ maximo: x })} /></Campo></div>}
  </li>;
}

function Indicador({ b, i, n, poner }) {
  const cambia = (c) => poner(cambiarIndicador(b, i.id, c)), p = b.preguntas.find((x) => x.id === i.de), sirven = i.tipo === "conteo" ? [] : sirvenPara(b, i.tipo), otras = juntoCon(b, i), nombre = (x) => `${b.preguntas.indexOf(x) + 1}. ${x.texto}`;
  const marcas = (rotulo, l, de) => <fieldset className="guia-marcas"><legend className="campo__rotulo">{rotulo}</legend>{l.map(([id, texto]) => <label key={id} className="casilla"><input type="checkbox" checked={i[de].includes(id)} onChange={(x) => cambia({ [de]: x.target.checked ? [...i[de], id].sort((y, z) => y - z) : i[de].filter((y) => y !== id) })} /><span>{texto}</span></label>)}</fieldset>;
  return <li className="guia-indicador" aria-label={`Indicador ${n}`}>
    <div className="guia-indicador__fila"><Campo rotulo="Cálculo"><select value={i.tipo} onChange={(x) => cambia(indicadorDe(b, x.target.value, i.de))}>{CUENTAS.map((c) => <option key={c.id} value={c.id} disabled={c.id !== "conteo" && !sirvenPara(b, c.id).length}>{c.nombre}</option>)}</select></Campo>
      {i.tipo !== "conteo" && <Campo rotulo="Pregunta"><select value={i.de ?? ""} onChange={(x) => cambia(indicadorDe(b, i.tipo, Number(x.target.value)))}>{sirven.map((x) => <option key={x.id} value={x.id}>{nombre(x)}</option>)}</select></Campo>}
      <Boton tipo="icono" aria-label={`Quitar el indicador ${n}`} title="Quitar" onClick={() => poner({ ...b, indicadores: b.indicadores.filter((x) => x.id !== i.id) })}><X size={16} aria-hidden /></Boton></div>
    {i.tipo === "porcentaje" && p && marcas("Respuestas que cuentan", p.opciones.map((o, k) => [k, o]).filter(([, o]) => o.trim()), "valen")}
    {otras.length > 0 && marcas("Promediar junto con", otras.map((x) => [x.id, nombre(x)]), "con")}
    <div className="rejilla rejilla--nombre"><Campo rotulo="Nombre"><input type="text" placeholder={nombrePropuesto(b, i)} value={i.nombre} onChange={(x) => cambia({ nombre: x.target.value })} /></Campo><Campo rotulo="Meta (opcional)"><CampoNumero valor={i.meta} alCambiar={(x) => cambia({ meta: x })} unidad={i.tipo === "porcentaje" ? "%" : undefined} /></Campo></div>
  </li>;
}

/** Los registros de esta prueba no se guardan. Cambiar las preguntas la vacía. */
function Prueba({ e, hoy, falta }) {
  const vacio = { fecha: aSerie(hoy) }, [r, poner] = useState(vacio), [filas, sumar] = useState([]);
  if (!e) return <aside className="prueba prueba--vacia" aria-label="Prueba"><h2>Prueba</h2><p>{falta}. Aquí aparece el formulario para probarlo.</p></aside>;
  const preguntas = enFormulario(e), faltan = preguntas.filter((v) => v.clase !== "calculada" && !esAuto(v) && (r[v.id] === undefined || r[v.id] === null || r[v.id] === "")), mal = preguntas.find((v) => typeof r[v.id] === "number" && !admite(v, r[v.id]));
  const motivo = mal ? (mal.id === "fecha" ? "La fecha está fuera de lo admitido" : `"${mal.nombre || mal.pregunta}" no admite ese número`) : faltan.length ? `${faltan.length === 1 ? "Falta" : "Faltan"} ${contar(faltan.length, "respuesta", "respuestas")}` : "", x = filas.length ? resultadosDePrueba(e, filas, hoy) : null;
  const puntos = (i) => { const c = e.variables.find((v) => v.id === i.num && v.suman); return c && e.variables.find((v) => v.id === c.suman[0]).opciones.length; };
  return <aside className="prueba" aria-label="Prueba">
    <div className="bloque__titulo"><h2>Prueba</h2><p>Llénalo y mira el resultado. Estos registros no se guardan.</p></div>
    <Telefono key={filas.length} e={e} preguntas={preguntas} r={r} poner={poner} />
    <div className="botones"><Boton icono={Plus} motivo={motivo} onClick={() => { sumar([...filas, { ...r, fecha: deSerie(r.fecha) }]); poner(vacio); }}>Registrar {e.uno}</Boton>{filas.length > 0 && <Boton tipo="enlace" onClick={() => sumar([])}>Vaciar</Boton>}</div>
    {x && <div className="prueba__resultados" role="status"><p className="apagado">{contar(filas.length, "registro de prueba", "registros de prueba")}</p>
      {x.indicadores.map(({ vista, cuenta }) => { const i = vista.indicador; return <div key={i.id} className="prueba__cifra"><h3>{i.nombre}</h3><b>{conUnidad(vista, i, cuenta.cifra)}</b>{(esPct(i) || i.tipo === "promedio") && <small>{casosEnTexto(e, i, cuenta)}{esPct(i) ? ` ${e.varios}` : ""}{puntos(i) ? `, en una escala de 1 a ${puntos(i)}` : ""}</small>}{i.meta !== null && <small>Meta: {metaEnTexto(vista, i)}</small>}</div>; })}
      {x.preguntas.map((q) => <div key={q.id} className="prueba__cifra"><h3>{q.pregunta}</h3><RepartoDe q={q} breve /></div>)}
    </div>}
  </aside>;
}
