import { FORMATOS } from "./tablas.js";
import { Check, CircleAlert, Download, FileCheck2, FileUp, TriangleAlert, Undo2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cifrarPara, sePuedeCifrar } from "../../datos/cifrado.js";
import { hojasDePlantilla } from "../../datos/plantilla.js";
import { corteDeMedicion } from "../../datos/hojas.js";
import { medicionDicha } from "../../datos/momentos.js";
import { actualizarFuente } from "../../dominio/medicion/actualizar.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { entregaDe, huella } from "../../dominio/medicion/encargo.js";
import { MEDICIONES, enLista, enunciado, nombreVariable, reglaConCodigos, medicionAparte } from "../../dominio/medicion/estandar.js";
import { porResolver, revision } from "../../dominio/medicion/ordenar.js";
import { fueraDeParte, parteEnTexto, preguntasDelPedido } from "../../dominio/medicion/pedidos.js";
import { idDesde } from "../../dominio/util.js";
import { useSesion } from "../../estado/sesion.js";
import { cambiarEstudio, cerrarAviso, deshacer, ordenDe, useEstado } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Nombre } from "../../ui/nombre.jsx";
import { Boton, Encabezado, Resultado } from "../../ui/piezas.jsx";
import { bajar } from "../descargas.jsx";
import { Decisiones } from "./decisiones.jsx";
import { Previa, useReemplazo } from "./fuentes.jsx";
import { alCargar, conParte, conParteDe, dePedido, leerPrevia } from "./previa.js";

const PARTES = [{ id: "archivo", nombre: "Entrega", icono: FileUp }, { id: "revision", nombre: "Revisión", icono: TriangleAlert }];

/** Lo que ve el responsable de una fuente: qué se le pide, su archivo, lo que no cumple el estándar y el archivo que devuelve. */
export function PaginaDeEntrega({ encargo }) {
  const { trabajo, guardado, aviso } = useEstado(), e = trabajo.estudio, { orden } = ordenDe(e), rev = useMemo(() => revision(e, orden), [orden]), n = porResolver(rev), [parte, ir] = useSesion("entrega.parte", "archivo");
  useEffect(() => { if (!aviso || aviso.deshacer) return; const t = setTimeout(cerrarAviso, 6000); return () => clearTimeout(t); }, [aviso]);
  return (
    <div className="app app--entrega">
      <header className="cabecera"><span className="marca"><Nombre /></span>
        <nav aria-label="Principal">{PARTES.map((p) => <a key={p.id} href={`#${p.id}`} aria-current={parte === p.id ? "page" : undefined} onClick={(x) => { x.preventDefault(); ir(p.id); document.querySelector("main")?.scrollTo?.(0, 0); }}><p.icono size={18} aria-hidden /><span>{p.nombre}</span>{p.id === "revision" && n > 0 && <b className="contador" aria-label={`${n} pendientes`}>{n}</b>}</a>)}</nav>
        <p className="guardado guardado--solo" role="status">{guardado === "si" ? <><Check size={16} aria-hidden /><span>Guardado</span></> : <span className="guardado--no"><CircleAlert size={14} aria-hidden />Sin guardar</span>}</p>
      </header>
      <main>{parte === "revision" ? <Decisiones externo estudio={e} orden={orden} rev={rev} ir={() => ir("archivo")} /> : <Entrega e={e} orden={orden} n={n} encargo={encargo} revisar={() => ir("revision")} />}</main>
      {aviso && <div className="emergente" role="status" key={aviso.id}><p>{aviso.texto}</p>{aviso.deshacer && <button type="button" className="boton boton--emergente" onClick={deshacer}><Undo2 size={16} aria-hidden />Deshacer</button>}<button type="button" className="boton boton--emergente" aria-label="Cerrar el aviso" onClick={cerrarAviso}><X size={16} aria-hidden /></button></div>}
    </div>
  );
}

function Entrega({ e, orden, n, encargo, revisar }) {
  const p = e.pedidos[0], f = e.fuentes[0], [previa, poner] = useState(null), [error, ponerError] = useState(""), entrada = useRef(null), { reemplazo, actualizar } = useReemplazo(e, previa, () => poner(null));
  const suya = (x) => medicionDicha(x) === p.medicion;
  const abrir = async (a) => {
    ponerError(""); poner(null);
    try {
      let x = await leerPrevia(e, a, f?.id); if (!f && x.reemplaza) x = { ...x, reemplaza: undefined };
      // Un archivo con varias mediciones trae también las que no le tocan
      const c = !f && (corteDeMedicion(x.hoja.partes, MEDICIONES) ?? x.corte), valor = c && x.hoja.partes.find((y) => y.columna === c.columna)?.valores.find(suya); if (valor) x = conParte(e, x, { columna: c.columna, valor });
      poner(f ? x : conParteDe(p, { ...x, ...dePedido(p), propuesto: "" }));
    } catch (x) { ponerError(`${a.name}: ${x.message}.`); }
  };
  // La fuente toma el identificador del encargo: así la siguiente entrega se reconoce como otra versión de la misma
  const cargar = () => { const { f: g } = alCargar(e, previa, hoyIso()); cambiarEstudio({ fuentes: [{ ...g, id: p.id }], pedidos: [{ ...p, fuente: p.id }], bajada: undefined }, `${contar(g.filas.length, "registro leído", "registros leídos")}`); poner(null); };
  const fuera = f ? fueraDeParte(orden, p, f) : [], quitarFuera = () => {
    const filas = new Set(fuera.map((r) => r.fila)), { fuentes, valores, repetidos, mantenidos } = actualizarFuente(e, f, { ...f, filas: f.filas.filter((_, i) => !filas.has(i)) });
    cambiarEstudio({ fuentes, valores, repetidos, mantenidos }, `${contar(fuera.length, "registro retirado", "registros retirados")} de la entrega`);
  };
  const version = useMemo(() => huella(entregaDe(e, "")), [e.fuentes, e.valores, e.repetidos, e.mantenidos]), vigente = e.bajada?.version === version;
  const cifra = encargo.llave && sePuedeCifrar(); // sin esa función del navegador se entrega sin cifrar y se dice
  const bajarla = async () => { const x = entregaDe(e, encargo.estandar); if ((await bajar(`entrega-${idDesde(p.nombre)}-${p.medicion}.json`, JSON.stringify(cifra ? await cifrarPara(encargo.llave, x) : x), "application/json")) === "listo") cambiarEstudio({ bajada: { fecha: hoyIso(), version } }); };
  return (
    <div className="vista">
      <Encabezado titulo={p.nombre} detalle={[e.nombre, medicionAparte(p.medicion).toLowerCase()].filter(Boolean).join(", ")} recorrido="entrega" ofrecer />
      <section className="bloque" aria-label="Archivo" data-ayuda="archivo">
        <div className="bloque__titulo"><h2>Archivo</h2><p>{[p.responsable && `Responsable: ${p.responsable}`, parteEnTexto(e, p), p.limite && `Fecha límite: ${fecha(p.limite)}`].filter(Boolean).join(". ")}{(p.responsable || p.parte || p.limite) && "."}</p></div>
        {f && !previa && <p><b>{f.archivo}</b>, {contar(f.filas.length, "registro", "registros")}</p>}
        {!previa && fuera.length > 0 && <div className="aviso aviso--medio"><div><p>{contar(fuera.length, "registro no es", "registros no son")} de {parteEnTexto(e, p)}, que es lo que se te pide.</p>{fuera.length < f.filas.length && <Boton tipo="enlace" onClick={quitarFuera}>Retirar {fuera.length === 1 ? "ese registro" : `esos ${fuera.length} registros`} de la entrega</Boton>}</div></div>}
        {!previa && <div className="soltar" onDragOver={(x) => x.preventDefault()} onDrop={(x) => { x.preventDefault(); if (x.dataTransfer.files[0]) abrir(x.dataTransfer.files[0]); }}>
          <input ref={entrada} type="file" accept={FORMATOS} hidden aria-label="Archivo con los datos" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0]); x.target.value = ""; }} />
          <Boton tipo={f ? "borde" : "principal"} icono={FileUp} onClick={() => entrada.current.click()}>{f ? "Cargar otra versión" : "Elegir archivo"}</Boton>
          <p>Tu hoja de Excel, LibreOffice, CSV, SPSS o Stata, con sus propios encabezados. El archivo se lee en este equipo y no se envía a ningún servidor.</p></div>}
        {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
        {previa && <Previa externo e={e} previa={previa} poner={poner} cargar={cargar} reemplazo={reemplazo} actualizar={actualizar} pedidos={[]} cancelar={() => poner(null)} />}
      </section>
      <section className="bloque" aria-label="Devolución" data-ayuda="devolver">
        <div className="bloque__titulo"><h2>Devolución</h2><p>El archivo de entrega lleva solo las columnas emparejadas y tus correcciones. Las demás columnas de tu hoja no se incluyen.{cifra ? " El archivo va cifrado y solo se abre en el estudio de quien te lo pidió." : encargo.llave ? " Este navegador no puede cifrarlo: envíalo por un medio seguro." : ""}</p></div>
        {n > 0 && <div className="aviso aviso--medio"><div><p>{n === 1 ? "Queda 1 dato" : `Quedan ${n} datos`} por revisar. Si no conoces la respuesta, puedes entregar así.</p><Boton tipo="enlace" onClick={revisar}>Revisar</Boton></div></div>}
        <div className="botones"><Boton tipo="principal" icono={Download} motivo={f ? "" : "Falta cargar el archivo"} onClick={bajarla}>Descargar entrega</Boton></div>
        {e.bajada && f && <div className="vigencia"><Resultado r={vigente ? { tono: "bien", nombre: "Entrega descargada" } : { tono: "medio", nombre: "Entrega desactualizada" }} /><p>{vigente ? "Envía ese archivo a quien te pidió la información." : "Hiciste cambios después de descargarla. Descárgala otra vez."}</p></div>}
      </section>
      <section className="bloque" aria-label="Datos que se piden" data-ayuda="pide">
        <div className="bloque__titulo bloque__titulo--accion"><div><h2>Datos que se piden</h2><p>Una fila por {e.uno || "registro"}.</p></div>{!f && <Boton icono={FileCheck2} onClick={() => bajar(`plantilla-${idDesde(p.nombre)}-${p.medicion}.xlsx`, escribirXlsx(hojasDePlantilla(e, p, encargo.casos)))}>Descargar plantilla de Excel</Boton>}</div>
        <table className="tabla tabla--apila"><thead><tr><th scope="col">Dato</th><th scope="col">Pregunta</th><th scope="col">Respuesta</th></tr></thead><tbody>
          {preguntasDelPedido(e, p).map((v) => <tr key={v.id}><td><b>{nombreVariable(v)}</b></td><td data-r="Pregunta">{enunciado(e, v)}{v.ayuda && <small>{v.ayuda}</small>}</td><td data-r="Respuesta">{v.opciones ? enLista(v.opciones.map((o) => o.rotulo)).replace(/ y ([^,]*)$/, " o $1") : reglaConCodigos(v)}</td></tr>)}</tbody></table>
      </section>
    </div>
  );
}
