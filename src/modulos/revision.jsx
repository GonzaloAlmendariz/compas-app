import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { cambiar, useEstado } from "../estado/tienda.js";
import { rechazo } from "../dominio/registros.js";
import { limpio } from "../dominio/util.js";
import { PROBLEMA, grupoDe } from "../textos/estados.js";
import { fecha, hoyIso } from "../textos/formatos.js";
import { textoProblema } from "../textos/problemas.js";
import { Boton, Campo, CampoNumero, Encabezado, Panel, Vacio, cx } from "../ui/piezas.jsx";

const ordenados = (abiertos) => [...abiertos].sort((a, b) => PROBLEMA[grupoDe(a)].orden - PROBLEMA[grupoDe(b)].orden);

export function Revision({ calculo, elemento, ir }) {
  const { trabajo } = useEstado();
  const lista = ordenados(calculo.abiertos);
  // La dirección puede traer el identificador de una persona: se abre su primer dato por revisar
  const de = (e) => (e && lista.find((p) => p.productor === e || p.opciones?.some((o) => o.uuid === e))?.id) || null;
  const [actual, elegir] = useState(() => de(elemento));
  useEffect(() => { if (elemento) elegir(de(elemento)); }, [elemento]);
  const i = lista.findIndex((p) => p.id === actual);
  const abierto = lista[i];
  const persona = (p) => calculo.productores.find((x) => x.id === p.productor);
  const cerrar = () => { elegir(null); if (elemento) ir("revision"); };
  const resolver = (cambio, texto) => {
    const siguiente = lista[i + 1] ?? lista[i - 1];
    cambiar(cambio, texto);
    elegir(siguiente?.id ?? null);
  };
  const grupos = Object.keys(PROBLEMA).map((g) => [g, lista.filter((p) => grupoDe(p) === g)]).filter(([, l]) => l.length);
  const hechas = trabajo.correcciones;
  const confirmadas = calculo.problemas.filter((p) => p.resuelto);

  return (
    <div className={cx("vista vista--lista", abierto && "con-panel")}>
      <div className="vista__principal">
        <Encabezado titulo="Por revisar" />
        <div className="desplaza">
          {!lista.length && <Vacio titulo={calculo.productores.length ? "No queda ningún dato por revisar." : "Todavía no hay registros cargados."} />}
          {grupos.map(([g, l]) => (
            <section key={g} className="grupo">
              <h2>{PROBLEMA[g].titulo} <span className="apagado">{l.length}</span></h2>
              <ul className="lista">{l.map((p) => {
                const x = persona(p);
                return <li key={p.id}><button type="button" className={cx("lista__fila", p.id === actual && "es-actual")} aria-current={p.id === actual || undefined} onClick={() => elegir(p.id)}><b>{x?.nombre || "Sin nombre"}<span>{x?.codigo || "Sin código"}</span></b><span>{textoProblema(p)}</span></button></li>;
              })}</ul>
            </section>
          ))}
          {hechas.length + confirmadas.length > 0 && (
            <details className="grupo historial"><summary>Resueltos <span className="apagado">{hechas.length + confirmadas.length}</span></summary>
              <ul className="lista">
                {hechas.map((c) => <li key={c.uuid + c.columna} className="lista__fila lista__fila--fija"><b>{c.nombre || "Sin nombre"}<span>{fecha(c.fecha)}</span></b><span>{c.pregunta}: de "{c.antes || "vacío"}" a "{c.rotulo}". {c.motivo}</span>
                  <Boton tipo="enlace" onClick={() => cambiar((t) => ({ correcciones: t.correcciones.filter((k) => k !== c) }), "Corrección retirada")}>Retirar</Boton></li>)}
                {confirmadas.map((p) => <li key={p.id} className="lista__fila lista__fila--fija"><b>{persona(p)?.nombre}<span>{persona(p)?.codigo}</span></b><span>{p.tipo === "homonimo" ? "Confirmado: son personas distintas" : `Registro elegido: ${fecha(p.opciones.find((o) => o.uuid === p.usado)?.fecha) || "sin fecha"}`}</span>
                  <Boton tipo="enlace" onClick={() => cambiar((t) => { const d = structuredClone(t.decisiones); if (p.tipo === "homonimo") delete d.homonimos[p.par]; else delete d.repetidos[p.decidido]; return { decisiones: d }; }, "Decisión retirada")}>Retirar</Boton></li>)}
              </ul></details>
          )}
        </div>
      </div>
      {abierto && (
        <Panel key={abierto.id} id={abierto.id} titulo={persona(abierto)?.nombre || "Sin nombre"} detalle={`${i + 1} de ${lista.length}`} alCerrar={cerrar}>
          {abierto.tipo === "repetido" ? <Repetido p={abierto} resolver={resolver} ficha={trabajo.ficha} />
            : abierto.tipo === "homonimo" ? <Homonimo p={abierto} resolver={resolver} ficha={trabajo.ficha} />
              : abierto.tipo === "sinBase" ? <p>{abierto.texto}. Revisa las respuestas en Kobo o los criterios de la ficha.</p>
                : <Correccion p={abierto} persona={persona(abierto)} resolver={resolver} ficha={trabajo.ficha} />}
        </Panel>
      )}
    </div>
  );
}

function Correccion({ p, persona, resolver, ficha }) {
  const [valor, poner] = useState("");
  const [motivo, ponerMotivo] = useState("");
  const [tocado, tocar] = useState(false);
  const error = tocado ? rechazo(ficha, p, valor, hoyIso()) : "";
  const c = p.criterio;
  const catalogo = p.campo === "tipo" || p.campo === "region" ? ficha.catalogos[p.campo] : null;
  const opciones = c?.clase === "opciones" ? c.opciones : catalogo?.length ? catalogo : null;
  const enviar = (ev) => {
    ev.preventDefault();
    tocar(true);
    if (rechazo(ficha, p, valor, hoyIso()) || !limpio(motivo)) return;
    const nueva = { uuid: persona.uuid, columna: p.columna, antes: limpio(persona.valores[p.columna]), valor, rotulo: opciones?.find((o) => o.valor === valor)?.rotulo ?? String(valor), motivo: limpio(motivo), fecha: hoyIso(), nombre: persona.nombre || (p.campo === "nombre" ? String(valor) : ""), pregunta: c?.texto ?? p.texto };
    resolver((t) => ({ correcciones: [...t.correcciones.filter((k) => !(k.uuid === nueva.uuid && k.columna === nueva.columna)), nueva] }), "Dato corregido");
  };
  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <p className="pregunta">{c?.texto ?? p.texto}</p>
      {p.seccion && <p className="apagado">{p.seccion.nombre}</p>}
      <dl className="datos"><div><dt>Valor en Kobo</dt><dd>{limpio(persona.valores[p.columna]) || "Vacío"}</dd></div>{c?.clase === "numero" && <div><dt>Rango permitido</dt><dd>{c.minimo} a {c.maximo} {c.unidad}</dd></div>}</dl>
      <Campo rotulo="Valor corregido" error={error}>{(a) => opciones
        ? <select {...a} value={valor} onChange={(e) => poner(e.target.value)}><option value="">Elegir</option>{opciones.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select>
        : c?.clase === "numero" ? <CampoNumero {...a} valor={null} unidad={c.unidad} alCambiar={(n) => poner(n ?? "")} onBlur={() => valor !== "" && tocar(true)} />
          : <input {...a} type={p.campo === "fecha" ? "date" : "text"} value={valor} onChange={(e) => poner(e.target.value)} />}</Campo>
      <Campo rotulo="Motivo" error={tocado && !limpio(motivo) ? "Falta el motivo" : ""} nota="Aparece en el reporte junto al valor anterior.">{(a) => <input {...a} type="text" value={motivo} onChange={(e) => ponerMotivo(e.target.value)} />}</Campo>
      <Boton tipo="principal" type="submit" icono={Check}>Guardar corrección</Boton>
      <p className="apagado">El archivo de Kobo no cambia. Si el dato se corrige allá, basta con cargar la exportación nueva.</p>
    </form>
  );
}

function Repetido({ p, resolver, ficha }) {
  const [elegido, elegir] = useState(p.usado);
  // Solo se muestran las columnas que difieren
  const difieren = Object.keys(p.opciones[0].valores).filter((c) => new Set(p.opciones.map((o) => limpio(o.valores[c]))).size > 1);
  const criterios = ficha.secciones.flatMap((s) => s.criterios);
  const titulo = (c) => criterios.find((x) => x.columna === c)?.texto ?? { [ficha.campos.fecha]: "Fecha", [ficha.campos.evaluador]: "Persona que evaluó", [ficha.campos.nombre]: "Nombre", [ficha.campos.region]: "Región" }[c] ?? c;
  const ver = (c, v) => (c === ficha.campos.fecha ? fecha(v) || v : criterios.find((x) => x.columna === c)?.opciones?.find((o) => o.valor === v)?.rotulo ?? v) || "Vacío";
  return (
    <form className="formulario" onSubmit={(e) => { e.preventDefault(); resolver((t) => ({ decisiones: { ...t.decisiones, repetidos: { ...t.decisiones.repetidos, [p.grupo]: elegido } } }), "Registro elegido"); }}>
      <p className="pregunta">Hay {p.opciones.length} registros con el código {p.opciones[0].codigo}</p>
      <p className="apagado">Solo uno entra en los resultados. Se propone el de fecha más reciente.</p>
      <fieldset className="opciones"><legend>Registro que se usa</legend>{p.opciones.map((o) => (
        <label key={o.uuid} className="opcion"><input type="radio" name="registro" checked={elegido === o.uuid} onChange={() => elegir(o.uuid)} /><span><b>{fecha(o.fecha) || "Sin fecha"}</b><span>{o.evaluador}{o.uuid === p.propuesto && ", el más reciente"}</span></span></label>
      ))}</fieldset>
      <div className="tabla-caja tabla-caja--libre"><table className="tabla tabla--comparar"><caption>Datos que difieren</caption><thead><tr><th>Dato</th>{p.opciones.map((o) => <th key={o.uuid}>{fecha(o.fecha)}</th>)}</tr></thead>
        <tbody>{difieren.map((c) => <tr key={c}><td>{titulo(c)}</td>{p.opciones.map((o) => <td key={o.uuid}>{ver(c, limpio(o.valores[c]))}</td>)}</tr>)}</tbody></table></div>
      <Boton tipo="principal" type="submit" icono={Check}>Usar este registro</Boton>
    </form>
  );
}

function Homonimo({ p, resolver, ficha }) {
  const [codigo, elegir] = useState("");
  return (
    <form className="formulario" onSubmit={(e) => {
      e.preventDefault();
      if (codigo === "distintas") return resolver((t) => ({ decisiones: { ...t.decisiones, homonimos: { ...t.decisiones.homonimos, [p.par]: "distintas" } } }), "Confirmado como personas distintas");
      const fecha = hoyIso();
      const nuevas = p.opciones.filter((o) => o.codigo !== codigo).map((o) => ({ uuid: o.uuid, columna: ficha.campos.codigo, antes: o.codigo, valor: codigo, rotulo: codigo, motivo: "Es la misma persona con dos códigos", fecha, nombre: o.nombre, pregunta: "Código del productor" }));
      resolver((t) => ({ correcciones: [...t.correcciones.filter((k) => !nuevas.some((n) => n.uuid === k.uuid && n.columna === k.columna)), ...nuevas] }), "Códigos unidos");
    }}>
      <p className="pregunta">El mismo nombre y región con códigos distintos</p>
      <fieldset className="opciones"><legend>Decisión</legend>
        <label className="opcion"><input type="radio" name="d" checked={codigo === "distintas"} onChange={() => elegir("distintas")} /><span><b>Son personas distintas</b><span>Cada una conserva su código</span></span></label>
        {[...new Map(p.opciones.filter((o) => o.codigo).map((o) => [o.codigo, o])).values()].map((o) => <label key={o.codigo} className="opcion"><input type="radio" name="d" checked={codigo === o.codigo} onChange={() => elegir(o.codigo)} /><span><b>Es la misma persona, con el código {o.codigo}</b><span>Evaluación del {fecha(o.fecha) || "día sin fecha"}, {o.tipo.toLowerCase()}</span></span></label>)}
      </fieldset>
      <Boton tipo="principal" type="submit" icono={Check} motivo={codigo ? "" : "Falta elegir una opción"}>Guardar decisión</Boton>
    </form>
  );
}
