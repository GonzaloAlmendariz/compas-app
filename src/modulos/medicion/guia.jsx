// La guía para comenzar un estudio: qué se registra, el primer indicador y una prueba con su cifra, antes de crear nada.
import { ArrowLeft, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { admite, cuenta as enPalabras, enFormulario, esPct, metaEnTexto } from "../../dominio/medicion/estandar.js";
import { aSerie, deSerie } from "../../dominio/medicion/fechas.js";
import { casosEnTexto } from "../../dominio/medicion/indicador.js";
import { CUENTAS, borradorNuevo, cifraDePrueba, conPrimerIndicador, faltaEnBorrador, nombrePropuesto, plural, unidadDicha, variosDe } from "../../dominio/medicion/primer-indicador.js";
import { useSesion } from "../../estado/sesion.js";
import { contar, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo, CampoNumero, cx } from "../../ui/piezas.jsx";
import { conUnidad } from "../../ui/rango.jsx";
import { Telefono } from "./constructor/formulario.jsx";

export function Guia({ base, crear, ir }) {
  const [b, ponerBorrador] = useSesion("guia.borrador", borradorNuevo()), [nuevo] = useState(base), hoy = hoyIso(), falta = faltaEnBorrador(b), poner = (c) => ponerBorrador({ ...b, ...c });
  const e = useMemo(() => conPrimerIndicador(nuevo, b, hoy), [nuevo, b, hoy]), varios = variosDe(b) || "registros", opcion = (k, c) => poner({ opciones: b.opciones.map((o, j) => (j === k ? { ...o, ...c } : o)) });
  return (
    <div className="guia-nuevo">
      <header className="guia-nuevo__titulo"><Boton tipo="plano" icono={ArrowLeft} onClick={() => ir("estudios")}>Estudios</Boton><h1>Estudio nuevo</h1></header>
      <div className="guia-nuevo__campos">
        <section className="bloque" aria-labelledby="guia-registro"><div className="bloque__titulo"><h2 id="guia-registro">Registro</h2><p>Lo que ocupa una fila: un taller, un hogar, una visita.</p></div>
          <div className="rejilla rejilla--dos"><Campo rotulo="Registro, en singular"><input type="text" autoFocus placeholder="taller" value={b.uno} onChange={(x) => poner({ uno: x.target.value })} /></Campo>
            <Campo rotulo="En plural"><input type="text" placeholder="talleres" value={b.varios ?? plural(b.uno)} onChange={(x) => poner({ varios: x.target.value })} /></Campo></div>
          <Campo rotulo="Nombre del estudio (opcional)"><input type="text" value={b.estudio} onChange={(x) => poner({ estudio: x.target.value })} /></Campo></section>
        <section className="bloque" aria-labelledby="guia-indicador"><div className="bloque__titulo"><h2 id="guia-indicador">Primer indicador</h2></div>
          <fieldset className="cuentas"><legend className="campo__rotulo">Cálculo</legend>{CUENTAS.map((c) => <label key={c.id} className={cx("cuenta-opcion", b.cuenta === c.id && "es-elegida")}><input type="radio" name="guia-cuenta" checked={b.cuenta === c.id} onChange={() => poner({ cuenta: c.id })} /><span><b>{c.nombre}</b><small>{c.de(varios)}</small></span></label>)}</fieldset>
          {b.cuenta !== "conteo" && <Campo rotulo="Pregunta"><input type="text" placeholder={b.cuenta === "porcentaje" ? "¿Se entregó la lista firmada?" : "¿Cuántas personas asistieron?"} value={b.pregunta} onChange={(x) => poner({ pregunta: x.target.value })} /></Campo>}
          {b.cuenta === "porcentaje" && <fieldset className="respuestas"><legend className="campo__rotulo">Respuestas</legend>{b.opciones.map((o, k) => <div key={k} className="respuesta-fila"><input type="text" aria-label={`Respuesta ${k + 1}`} value={o.rotulo} onChange={(x) => opcion(k, { rotulo: x.target.value })} /><label className="casilla"><input type="checkbox" checked={o.suma} onChange={(x) => opcion(k, { suma: x.target.checked })} /><span>Cumple</span></label><Boton tipo="icono" aria-label={`Quitar la respuesta ${k + 1}`} title={b.opciones.length < 3 ? "Hacen falta dos respuestas" : "Quitar"} disabled={b.opciones.length < 3} onClick={() => poner({ opciones: b.opciones.filter((_, j) => j !== k) })}><X size={16} aria-hidden /></Boton></div>)}<div><Boton icono={Plus} className="boton--compacto" onClick={() => poner({ opciones: [...b.opciones, { rotulo: "", suma: false }] })}>Respuesta</Boton></div></fieldset>}
          {(b.cuenta === "suma" || b.cuenta === "promedio") && <div className="rejilla rejilla--tres"><Campo rotulo="Unidad"><input type="text" placeholder="personas" value={b.unidad ?? unidadDicha(b.pregunta)} onChange={(x) => poner({ unidad: x.target.value })} /></Campo><Campo rotulo="Mínimo admitido"><CampoNumero valor={b.minimo} alCambiar={(n) => poner({ minimo: n })} /></Campo><Campo rotulo="Máximo admitido"><CampoNumero valor={b.maximo} alCambiar={(n) => poner({ maximo: n })} /></Campo></div>}
          <div className="rejilla rejilla--nombre"><Campo rotulo="Nombre del indicador"><input type="text" placeholder={nombrePropuesto(b)} value={b.nombre} onChange={(x) => poner({ nombre: x.target.value })} /></Campo><Campo rotulo="Meta (opcional)"><CampoNumero valor={b.meta} alCambiar={(n) => poner({ meta: n })} unidad={b.cuenta === "porcentaje" ? "%" : undefined} /></Campo></div></section>
        <footer className="guia-nuevo__pie"><Boton tipo="principal" motivo={falta} onClick={() => crear(e, "inicio")}>Crear estudio</Boton><Boton tipo="enlace" onClick={() => crear(nuevo, "estandar")}>Crear en blanco</Boton></footer>
      </div>
      <Prueba key={JSON.stringify([e?.variables, e?.indicadores[0].tipo])} e={e} hoy={hoy} falta={falta} />
    </div>
  );
}

/** Los registros de esta prueba no se guardan. Cambiar la pregunta o el cálculo la vacía. */
function Prueba({ e, hoy, falta }) {
  const vacio = { fecha: aSerie(hoy) }, [r, poner] = useState(vacio), [filas, sumar] = useState([]);
  if (!e) return <aside className="prueba prueba--vacia" aria-label="Prueba"><h2>Prueba</h2><p>{falta}. Aquí aparece el formulario para probarlo.</p></aside>;
  const preguntas = enFormulario(e), libre = preguntas.find((v) => v.id !== "fecha" && v.clase !== "codigo"), x = r[libre?.id], fecha = preguntas.find((v) => v.id === "fecha");
  const motivo = r.fecha === undefined ? "Falta la fecha" : !admite(fecha, r.fecha) ? "La fecha está fuera de lo admitido" : libre && (x === undefined || x === null) ? "Falta responder" : typeof x === "number" && !admite(libre, x) ? "El formulario no admite ese número" : "";
  const p = filas.length ? cifraDePrueba(e, filas, hoy) : null, i = e.indicadores[0], w = { ...e, indicador: i };
  return <aside className="prueba" aria-label="Prueba">
    <div className="bloque__titulo"><h2>Prueba</h2><p>El formulario y la cifra que resulta. Estos registros no se guardan.</p></div>
    <Telefono e={e} preguntas={preguntas} r={r} poner={poner} />
    <div className="botones"><Boton icono={Plus} motivo={motivo} onClick={() => { sumar([...filas, { ...r, fecha: deSerie(r.fecha) }]); poner(vacio); }}>Registrar {e.uno}</Boton>{filas.length > 0 && <Boton tipo="enlace" onClick={() => sumar([])}>Vaciar</Boton>}</div>
    <div className="prueba__cifra" role="status"><h3>{i.nombre}</h3>{p ? <><b>{conUnidad(p.vista, p.vista.indicador, p.cuenta.cifra)}</b><small>{esPct(i) || i.tipo === "promedio" ? `${casosEnTexto(e, i, p.cuenta)}${esPct(i) ? ` ${e.varios}` : ""}` : contar(filas.length, "registro de prueba", "registros de prueba")}</small></> : <><b className="apagado">Sin registros</b><small>{enPalabras(w, i)}</small></>}{i.meta !== null && <small>Meta: {metaEnTexto(w, i)}</small>}</div>
  </aside>;
}
