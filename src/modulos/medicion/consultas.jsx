import { Download, Eye, FileUp } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { comprimir } from "../../datos/comprimir.js";
import { hojasDeConsulta, leerConsulta, porConsultar } from "../../datos/consulta.js";
import { leerArchivo } from "../../datos/kobo.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { nombreVariable, medicionAparte } from "../../dominio/medicion/estandar.js";
import { enPantalla } from "../../dominio/medicion/ordenar.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, hoyIso } from "../../textos/formatos.js";
import { Boton, Campo } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";

const MOTIVO = "Respuesta de quien entregó la fuente";

/** Los datos por revisar de cada fuente, en una hoja para quien la entregó. */
export function Consultas({ e, orden, rev, l: todas, ver, una }) {
  const [leidas, poner] = useState([]), leida = useMemo(() => leidas.length > 0 && { ...leerConsulta(e, orden, leidas[0].hojas), archivo: leidas[0].archivo }, [e, orden, leidas]), [errores, ponerErrores] = useState([]), entrada = useRef(null);
  const filas = todas.map((x) => ({ ...x, f: x.fuente, n: porConsultar(e, rev, x.fuente).length, de: x.responsable })), fuentes = filas.filter((x) => x.n), peor = filas.length > 1 && filas[0];
  const archivo = ({ f, de }) => [`consulta-${idDesde(f.nombre)}-${hoyIso()}.xlsx`, escribirXlsx(hojasDeConsulta(e, rev, f, de))];
  const leer = async (a) => {
    const hojas = leerArchivo(a.name, new Uint8Array(await a.arrayBuffer())), r = leerConsulta(e, orden, hojas);
    if (!r) throw new Error("El archivo no es una consulta de Compás");
    if (r.deOtro) throw new Error("La consulta es de otro estudio");
    if (!r.fuente) throw new Error("La fuente de esa consulta ya no está en el estudio");
    return { archivo: a.name, hojas };
  };
  // Las respuestas de varias personas se cargan juntas y se aplican una por una
  const abrir = async (archivos) => {
    const l = await Promise.all(archivos.map((a) => leer(a).catch((x) => ({ error: `${a.name}: ${x.message}.` }))));
    ponerErrores(l.filter((x) => x.error).map((x) => x.error)); poner(l.filter((x) => !x.error));
  };
  return (
    <details className="bloque consultas" open={leida || errores.length ? true : undefined}><summary>Consultas a las fuentes <span className="apagado">{contar(filas.length, "fuente", "fuentes")} con datos por revisar{peor && `. La que más trae: ${peor.f.nombre}, en ${peor.conDudas} de ${contar(peor.registros, "registro", "registros")}`}</span></summary>
      <p className="apagado">Cada hoja lleva los datos por revisar de una fuente. Las respuestas vuelven como decisiones con el nombre de quien respondió. Los repetidos y las contradicciones se resuelven aquí.</p>
      <table className="tabla tabla--apila"><thead><tr><th scope="col">Fuente</th><th scope="col">Registros con algo por revisar</th><th scope="col" className="num">Datos</th><th scope="col">Sobre todo en</th><th scope="col"><span className="oculto">Acciones</span></th></tr></thead><tbody>
        {filas.map(({ f, n, de, registros, conDudas, datos, sobre }) => <tr key={f.id} className={f === una ? "es-actual" : undefined}><td><b>{f.nombre}</b><small>{[medicionAparte(f.medicion), de].filter(Boolean).join(", ")}</small></td>
          <td data-r="Registros con algo por revisar">{conDudas} de {registros}</td><td data-r="Datos" className="num">{datos}</td><td data-r="Sobre todo en">{sobre ? `${nombreVariable(sobre.variable)}, ${sobre.registros}` : ""}</td>
          <td><span className="pareja">{filas.length > 1 && <Boton icono={Eye} className="boton--compacto" aria-label={f === una ? "Ver todas las fuentes" : `Ver solo ${f.nombre}`} onClick={() => ver(f === una ? "" : f.id)}>{f === una ? "Ver todas" : "Ver"}</Boton>}{n > 0 && <Boton icono={Download} className="boton--compacto" aria-label={`Descargar la consulta de ${f.nombre}`} onClick={() => bajar(...archivo({ f, de }))}>Consulta</Boton>}</span></td></tr>)}</tbody></table>
      <div className="botones"><input ref={entrada} type="file" accept=".xlsx" multiple hidden aria-label="Respuestas de una consulta" onChange={(x) => { const l = [...x.target.files]; if (l.length) abrir(l); x.target.value = ""; }} /><Boton icono={FileUp} onClick={() => entrada.current.click()}>Cargar respuestas</Boton>{fuentes.length > 1 && <Boton icono={Download} onClick={() => bajar(`consultas-${hoyIso()}.zip`, comprimir(fuentes.map(archivo)), "application/zip")}>Descargar {fuentes.length} consultas</Boton>}</div>
      {errores.length > 0 && <div className="aviso aviso--critico-suave" role="alert"><div>{errores.map((x) => <p key={x}>{x}</p>)}</div></div>}
      {leida && <Respuestas key={leida.archivo} r={leida} quedan={leidas.length - 1} cerrar={() => poner(leidas.slice(1))} />}
    </details>
  );
}

function Respuestas({ r, quedan, cerrar }) {
  const [persona, poner] = useState(r.persona), caja = useRef(null), n = r.respuestas.length;
  useEffect(() => { caja.current.focus({ preventScroll: true }); caja.current.scrollIntoView?.({ block: "nearest" }); }, []);
  const aplicar = () => {
    cambiarEstudio((x) => ({ valores: { ...x.valores, ...Object.fromEntries(r.respuestas.map((y) => [y.lectura.clave, { valor: y.valor, autor: persona.trim(), fecha: hoyIso(), motivo: y.comentario || MOTIVO }])) } }), `${contar(n, "respuesta aplicada", "respuestas aplicadas")} en "${r.fuente.nombre}"`);
    cerrar();
  };
  return (
    <div className="previa" ref={caja} tabIndex={-1} role="region" aria-label="Respuestas de la consulta">
      <h3>{r.archivo}</h3>{quedan > 0 && <p className="apagado">{quedan === 1 ? "Después queda 1 archivo." : `Después quedan ${quedan} archivos.`}</p>}
      <dl className="pares"><div><dt>Fuente</dt><dd>{r.fuente.nombre}</dd></div><div><dt>Respuestas</dt><dd><b>{n}</b></dd></div><div><dt>Sin responder</dt><dd><b>{r.blancas}</b></dd></div>{r.pasadas > 0 && <div><dt>Ya resueltas o con otro dato</dt><dd><b>{r.pasadas}</b></dd></div>}{r.fallas.length > 0 && <div><dt>No se reconocen</dt><dd><b>{r.fallas.length}</b></dd></div>}</dl>
      {r.fallas.length > 0 && <ul className="aviso aviso--medio aviso--lista">{r.fallas.slice(0, 10).map((x) => <li key={x.n}>Fila {x.n}, {nombreVariable(x.lectura.variable)}: "{x.texto}". Sigue por revisar.</li>)}{r.fallas.length > 10 && <li>y {r.fallas.length - 10} más</li>}</ul>}
      {n > 0 && <table className="tabla tabla--apila"><thead><tr><th scope="col">Dato</th><th scope="col">Respuesta</th><th scope="col">Comentario</th></tr></thead><tbody>
        {r.respuestas.slice(0, 50).map((x) => <tr key={x.lectura.clave}><td><b>{x.lectura.crudo ? `"${x.lectura.crudo}"` : "En blanco"}</b><small>{nombreVariable(x.lectura.variable)}, {x.lectura.registros.length > 1 ? contar(x.lectura.registros.length, "registro", "registros") : x.lectura.registros[0].codigo ?? `registro ${x.lectura.registros[0].fila + 1}`}</small></td><td data-r="Respuesta">{x.valor === null ? "Sin dato" : enPantalla(x.lectura.variable, x.valor)}</td><td data-r="Comentario">{x.comentario || <span className="apagado">Sin comentario</span>}</td></tr>)}</tbody></table>}
      {n > 50 && <p className="apagado">y {n - 50} más</p>}
      <div className="rejilla rejilla--justa"><Campo rotulo="Persona que respondió"><input type="text" value={persona} onChange={(x) => poner(x.target.value)} /></Campo></div>
      <div className="botones"><Boton tipo="principal" motivo={!n ? "No hay respuestas para aplicar" : !persona.trim() ? "Falta la persona que respondió" : ""} onClick={aplicar}>Aplicar {contar(n, "respuesta", "respuestas")}</Boton><Boton onClick={cerrar}>Cancelar</Boton></div>
    </div>
  );
}
