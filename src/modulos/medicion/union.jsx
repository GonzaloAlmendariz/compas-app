import { useEffect, useMemo, useRef, useState } from "react";
import { nombreVariable, medicionEnFrase } from "../../dominio/medicion/estandar.js";
import { repeticionesDe } from "../../dominio/medicion/repeticiones.js";
import { mostrar } from "../../dominio/medicion/ordenar.js";
import { unirCopia } from "../../dominio/medicion/unir.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha } from "../../textos/formatos.js";
import { Boton } from "../../ui/piezas.jsx";

const TANDA = 40;

/** Lo que trae otra copia del mismo estudio. Lo nuevo se agrega y, en lo que difiere, la persona elige. */
/** que: "copia" o "entrega", el archivo de un responsable. */
export function Union({ e, archivo, otra, cerrar, que = "copia", detalle, distinto }) {
  const [elegidas, elegir] = useState({}), [cuantas, ver] = useState(TANDA), caja = useRef(null), r = useMemo(() => unirCopia(e, otra, elegidas), [e, otra, elegidas]), { resumen: x, diferencias } = r;
  useEffect(() => { caja.current.focus({ preventScroll: true }); caja.current.scrollIntoView?.({ block: "nearest" }); }, [archivo]);
  const nada = !x.fuentes.length && !x.decisiones && !x.casos && !x.notas && !x.informadas && !x.solicitudes && !x.respuestas && !diferencias.length, todas = (cual) => elegir(cual === "otra" ? Object.fromEntries(diferencias.map((d) => [d.id, "otra"])) : {});
  const unir = () => { cambiarEstudio(r.cambio, `"${archivo}" unida`); cerrar(); };
  return (
    <div className="previa" ref={caja} tabIndex={-1} role="region" aria-label={`${que === "copia" ? "Copia" : "Entrega"} para unir`}>
      <h3>{archivo}</h3>{detalle && <p>{detalle}</p>}
      {(r.estandar || distinto) && <p className="aviso aviso--medio">{que === "copia" ? x.solicitudes ? "La copia cambió el estándar. Nada se aplica al unir: cada cambio entra como solicitud." : "El estándar de la copia es distinto. Se mantiene el del estudio abierto." : "Las preguntas cambiaron después de enviar la página. Las que ya no están no se leen y las nuevas quedan sin dato."}</p>}
      <dl className="pares"><div><dt>Fuentes nuevas</dt><dd><b>{x.fuentes.length}</b>{x.fuentes.length > 0 && ` ${x.fuentes.join(", ")}`}</dd></div><div><dt>Decisiones nuevas</dt><dd><b>{x.decisiones}</b></dd></div><div><dt>Decisiones iguales</dt><dd><b>{x.iguales}</b></dd></div><div><dt>Casos nuevos en el padrón</dt><dd><b>{x.casos}</b></dd></div>{x.notas > 0 && <div><dt>Notas nuevas</dt><dd><b>{x.notas}</b></dd></div>}{x.informadas > 0 && <div><dt>Cifras informadas, registros nuevos</dt><dd><b>{x.informadas}</b></dd></div>}{x.solicitudes > 0 && <div><dt>Solicitudes nuevas</dt><dd><b>{x.solicitudes}</b></dd></div>}{x.respuestas > 0 && <div><dt>Solicitudes ya decididas</dt><dd><b>{x.respuestas}</b></dd></div>}<div><dt>Diferencias</dt><dd><b>{diferencias.length}</b></dd></div></dl>
      {diferencias.length > 0 && <><div className="bloque__titulo bloque__titulo--accion"><h4>Diferencias</h4>{diferencias.length > 1 && <div className="botones"><Boton className="boton--compacto" onClick={() => todas("esta")}>Conservar todas las de este estudio</Boton><Boton className="boton--compacto" onClick={() => todas("otra")}>Usar todas las de la copia</Boton></div>}</div>
        <ul className="union-lista">{diferencias.slice(0, cuantas).map((d) => { const [titulo, detalle, aqui, alla] = textos(e, d); return (
          <li key={d.id}><fieldset><legend><b>{titulo}</b><small>{detalle}</small></legend><div className="opciones opciones--fila">
            {[["esta", "Este estudio", aqui], ["otra", `La ${que}`, alla]].map(([k, donde, [valor, quien]]) => <label key={k} className="opcion"><input type="radio" name={d.id} checked={(elegidas[d.id] ?? "esta") === k} onChange={() => elegir({ ...elegidas, [d.id]: k })} /><span><b>{valor}</b><span>{donde}{quien && `. ${quien}`}</span></span></label>)}
          </div></fieldset></li>); })}</ul>
        {diferencias.length > cuantas && <div className="botones"><Boton onClick={() => ver(cuantas + TANDA)}>Mostrar {Math.min(TANDA, diferencias.length - cuantas)} más</Boton></div>}</>}
      <div className="botones"><Boton tipo="principal" motivo={nada ? `La ${que} no trae nada nuevo` : ""} onClick={unir}>Unir</Boton><Boton onClick={cerrar}>Cancelar</Boton></div>
    </div>
  );
}

const firma = (d) => `${d.autor}, ${fecha(d.fecha)}${d.motivo ? `: ${d.motivo}` : ""}`;
/** [título, detalle, [valor, quién] aquí, [valor, quién] en la copia] */
function textos(e, d) {
  if (d.tipo === "fuente") return [d.nombre, "Otra versión de la fuente. La que elijas lleva sus decisiones", ...[d.aqui, d.alla].map((f) => [`${f.archivo}, ${contar(f.filas.length, "registro", "registros")}`, `Cargada el ${fecha(f.cargada)}`])];
  if (d.tipo === "repetido") { const [m, codigo] = d.clave.split("|"); return [codigo, `Registro que se usa en ${medicionEnFrase(m)}`, ...[d.aqui, d.alla].map((x) => [e.fuentes.find((f) => f.id === x.registro.slice(0, x.registro.lastIndexOf(":")))?.nombre ?? "Otra fuente", firma(x)])]; }
  const [id, fuente, resto] = d.clave.split("|"), v = [...e.variables, ...repeticionesDe(e).flatMap((r) => r.preguntas)].find((x) => x.id === id), [nFila, nDentro] = resto.slice(1).split("."), f = e.fuentes.find((x) => x.id === fuente), llego = resto.startsWith("=") ? resto.slice(1) : nDentro === undefined ? f?.filas[Number(nFila)]?.[id] : Object.values(f?.filas[Number(nFila)] ?? {}).find((x) => Array.isArray(x) && x[nDentro]?.[id] !== undefined)?.[nDentro][id];
  return [`${nombreVariable(v)}: ${llego ? `"${llego}"` : "en blanco"}`, `${f?.nombre ?? "Fuente nueva"}${resto.startsWith("=") ? "" : `, registro ${Number(nFila) + 1}`}`, ...[d.aqui, d.alla].map((x) => [x.valor === null ? "Sin dato" : mostrar(v, x.valor), firma(x)])];
}
