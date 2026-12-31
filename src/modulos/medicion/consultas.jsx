import { Download, FileUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { hojasDeConsulta, leerConsulta, porConsultar } from "../../datos/consulta.js";
import { leerArchivo } from "../../datos/kobo.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { nombreMedicion, nombreVariable } from "../../dominio/medicion/estandar.js";
import { mostrar } from "../../dominio/medicion/ordenar.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";

const MOTIVO = "Respuesta de quien entregó la fuente";

/** Los datos por revisar de cada fuente, en una hoja para quien la entregó. */
export function Consultas({ e, orden, rev }) {
  const [leida, poner] = useState(null), [error, ponerError] = useState(""), entrada = useRef(null);
  const fuentes = e.fuentes.map((f) => ({ f, n: porConsultar(e, rev, f).length, de: (e.pedidos ?? []).find((p) => p.fuente === f.id)?.responsable ?? "" })).filter((x) => x.n);
  const abrir = async (a) => {
    poner(null); ponerError("");
    try {
      const r = leerConsulta(e, orden, leerArchivo(a.name, new Uint8Array(await a.arrayBuffer())));
      if (!r) throw new Error("El archivo no es una consulta de Compás");
      if (r.deOtro) throw new Error("La consulta es de otro estudio");
      if (!r.fuente) throw new Error("La fuente de esa consulta ya no está en el estudio");
      poner({ ...r, archivo: a.name });
    } catch (x) { ponerError(`${a.name}: ${x.message}.`); }
  };
  return (
    <details className="bloque consultas" open={leida || error ? true : undefined}><summary>Consultas a las fuentes <span className="apagado">{contar(fuentes.length, "fuente", "fuentes")} con datos por revisar</span></summary>
      <p className="apagado">Cada hoja lleva los datos por revisar de una fuente. Las respuestas vuelven como decisiones con el nombre de quien respondió. Los repetidos y las contradicciones se resuelven aquí.</p>
      <ul className="lista">{fuentes.map(({ f, n, de }) => <li key={f.id} className="lista__fila lista__fila--fija"><b>{f.nombre}<span>{[nombreMedicion(f.medicion), de].filter(Boolean).join(", ")}</span></b><span className="apagado">{contar(n, "dato", "datos")}</span>
        <Boton icono={Download} className="boton--compacto" aria-label={`Descargar la consulta de ${f.nombre}`} onClick={() => bajar(`consulta-${idDesde(f.nombre)}-${hoyIso()}.xlsx`, escribirXlsx(hojasDeConsulta(e, rev, f, de)))}>Consulta</Boton></li>)}</ul>
      <div className="botones"><input ref={entrada} type="file" accept=".xlsx" hidden aria-label="Respuestas de una consulta" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0]); x.target.value = ""; }} /><Boton icono={FileUp} onClick={() => entrada.current.click()}>Cargar respuestas</Boton></div>
      {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
      {leida && <Respuestas key={leida.archivo} r={leida} cerrar={() => poner(null)} />}
    </details>
  );
}

function Respuestas({ r, cerrar }) {
  const [persona, poner] = useState(r.persona), caja = useRef(null), n = r.respuestas.length;
  useEffect(() => { caja.current.focus({ preventScroll: true }); caja.current.scrollIntoView?.({ block: "nearest" }); }, []);
  const aplicar = () => {
    cambiarEstudio((x) => ({ valores: { ...x.valores, ...Object.fromEntries(r.respuestas.map((y) => [y.lectura.clave, { valor: y.valor, autor: persona.trim(), fecha: hoyIso(), motivo: y.comentario || MOTIVO }])) } }), `${contar(n, "respuesta aplicada", "respuestas aplicadas")} en "${r.fuente.nombre}"`);
    cerrar();
  };
  return (
    <div className="previa" ref={caja} tabIndex={-1} role="region" aria-label="Respuestas de la consulta">
      <h3>{r.archivo}</h3>
      <dl className="pares"><div><dt>Fuente</dt><dd>{r.fuente.nombre}</dd></div><div><dt>Respuestas</dt><dd><b>{n}</b></dd></div><div><dt>Sin responder</dt><dd><b>{r.blancas}</b></dd></div>{r.pasadas > 0 && <div><dt>Ya resueltas o con otro dato</dt><dd><b>{r.pasadas}</b></dd></div>}{r.fallas.length > 0 && <div><dt>No se reconocen</dt><dd><b>{r.fallas.length}</b></dd></div>}</dl>
      {r.fallas.length > 0 && <ul className="aviso aviso--medio aviso--lista">{r.fallas.slice(0, 10).map((x) => <li key={x.n}>Fila {x.n}, {nombreVariable(x.lectura.variable)}: "{x.texto}". Sigue por revisar.</li>)}{r.fallas.length > 10 && <li>y {r.fallas.length - 10} más</li>}</ul>}
      {n > 0 && <table className="tabla tabla--apila"><thead><tr><th scope="col">Dato</th><th scope="col">Respuesta</th><th scope="col">Comentario</th></tr></thead><tbody>
        {r.respuestas.slice(0, 50).map((x) => <tr key={x.lectura.clave}><td><b>{x.lectura.crudo ? `"${x.lectura.crudo}"` : "En blanco"}</b><small>{nombreVariable(x.lectura.variable)}, {x.lectura.registros.length > 1 ? contar(x.lectura.registros.length, "registro", "registros") : x.lectura.registros[0].codigo ?? `registro ${x.lectura.registros[0].fila + 1}`}</small></td><td data-r="Respuesta">{x.valor === null ? "Sin dato" : mostrar(x.lectura.variable, x.valor)}</td><td data-r="Comentario">{x.comentario || <span className="apagado">Sin comentario</span>}</td></tr>)}</tbody></table>}
      {n > 50 && <p className="apagado">y {n - 50} más</p>}
      <div className="rejilla rejilla--justa"><Campo rotulo="Persona que respondió"><input type="text" value={persona} onChange={(x) => poner(x.target.value)} /></Campo></div>
      <div className="botones"><Boton tipo="principal" motivo={!n ? "No hay respuestas para aplicar" : !persona.trim() ? "Falta la persona que respondió" : ""} onClick={aplicar}>Aplicar {contar(n, "respuesta", "respuestas")}</Boton><Boton onClick={cerrar}>Cancelar</Boton></div>
    </div>
  );
}
