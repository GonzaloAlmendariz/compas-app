import { Download, FilePlus2, FolderOpen } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { revisarEstudio } from "../../datos/almacen.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { enLista, identificacion, preguntasDe, validarEstandar } from "../../dominio/medicion/estandar.js";
import { xlsform } from "../../dominio/medicion/xlsform.js";
import { cambiosDesdeEntrega, claveDeCasos, expediente, registrarEntrega } from "../../dominio/medicion/entregas.js";
import { CLASES, conservar, hallazgos } from "../../dominio/medicion/personales.js";
import { idDesde } from "../../dominio/util.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../../ejemplo/estudio.js";
import { olvidarSesion } from "../../estado/sesion.js";
import { cambiar, cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Dialogo, Encabezado, Resultado } from "../../ui/piezas.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";
import { bajar } from "../descargas.jsx";
import { Informes } from "./informes.jsx";

const TIPO = "compas-estudio", semilla = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("");

const PARTES = [{ id: "archivos", nombre: "Archivos" }, { id: "informes", nombre: "Informes" }];

export function Entregas({ elemento, ...p }) {
  const parte = elemento === "informes" ? elemento : "archivos", e = p.estudio;
  return (
    <div className="vista">
      <Encabezado titulo="Entregas" detalle={e.nombre}><Segmentado rotulo="Parte de las entregas" opciones={PARTES} valor={parte} alElegir={(x) => p.ir("entregas", x === "archivos" ? "" : x)} /></Encabezado>
      {parte === "informes" ? <Informes {...p} /> : <Archivos {...p} />}
    </div>
  );
}

function Archivos({ estudio: e, orden, rev, ir }) {
  const [conCodigos, poner] = useState(false), [confirmar, pedir] = useState(null), [error, ponerError] = useState(""), entrada = useRef(null);
  const nombre = idDesde(e.nombre), vacio = orden.registros.length ? "" : "Todavía no hay fuentes cargadas", pendientes = rev.pendientes.length + rev.repetidos.length;
  const cambios = cambiosDesdeEntrega(e), datos = useMemo(() => hallazgos(e, orden, { sinCodigos: !conCodigos }), [e, orden, conCodigos]);
  const claves = () => [{ nombre: "clave", anchos: [16, 24], filas: [["caso", identificacion(e).id], ...[...claveDeCasos(e, orden, e.semilla)].filter(([c]) => !c.startsWith("?")).map(([c, n]) => [n, c]).sort((a, b) => (a[0] < b[0] ? -1 : 1))] }];
  const abrir = async (f) => {
    ponerError("");
    try { const x = JSON.parse(await f.text()); if (x.tipo !== TIPO) throw new Error("El archivo no es un estudio de Compás"); const estudio = revisarEstudio(x.estudio); pedir({ titulo: "Abrir estudio", accion: `Abrir "${estudio.nombre}"`, estudio, texto: "Estudio abierto" }); }
    catch (x) { ponerError(`${f.name}: ${x instanceof SyntaxError ? "el archivo no es un estudio de Compás" : x.message}.`); }
  };
  return (
    <>
      <section className="bloque">
        <div className="bloque__titulo"><h2>Expediente en Excel</h2><p>Ficha, base, libro de códigos, decisiones, efecto de cada una y cálculo con fórmulas. Si se cambia un valor en la hoja "base", Excel vuelve a calcular la cifra.</p></div>
        {pendientes > 0 && <div className="aviso aviso--medio"><div><p>{pendientes === 1 ? "Queda 1 dato" : `Quedan ${pendientes} datos`} por revisar. El expediente los señala y muestra el rango de la cifra.</p><Boton tipo="enlace" onClick={() => ir("decisiones")}>Ver Revisión</Boton></div></div>}
        <label className="casilla"><input type="checkbox" checked={conCodigos} onChange={(x) => poner(x.target.checked)} />Incluir el código de cada {e.uno}</label>
        <p className="apagado">{conCodigos ? "Quien tenga el padrón podrá saber de quién es cada respuesta." : "Cada caso lleva un número asignado al azar. La clave se descarga aparte."}</p>
        {!vacio && <Personales datos={datos} />}
        <div className="botones"><Boton tipo="principal" icono={Download} motivo={vacio} onClick={() => { bajar(`expediente-${nombre}-${hoyIso()}.xlsx`, escribirXlsx(expediente(e, orden, { sinCodigos: !conCodigos, semilla: e.semilla }))); cambiarEstudio((x) => ({ entrega: registrarEntrega(x, hoyIso()) })); }}>Descargar expediente</Boton>
          {!vacio && <Boton onClick={() => bajar(`clave-de-casos-${nombre}.xlsx`, escribirXlsx(claves()))}>Descargar clave de casos</Boton>}</div>
        {e.entrega && <div className="vigencia"><Resultado r={cambios.length ? { tono: "medio", nombre: "Desactualizado" } : { tono: "bien", nombre: "Vigente" }} /><p>Último expediente: {fecha(e.entrega.fecha)}.{cambios.length > 0 && ` Después ${cambios.length > 1 || cambios[0].startsWith("las") ? "cambiaron" : "cambió"} ${enLista(cambios)}.`}</p></div>}
      </section>
      <section className="bloque">
        <div className="bloque__titulo"><h2>Formulario de Kobo</h2><p>XLSForm con {contar(preguntasDe(e).length, "pregunta", "preguntas")}, listo para importar en Kobo.</p></div>
        <div className="botones"><Boton icono={Download} motivo={validarEstandar(e)[0]?.texto} onClick={() => bajar(`formulario-${nombre}.xlsx`, escribirXlsx(xlsform(e, hoyIso().replaceAll("-", ""))))}>Descargar XLSForm</Boton></div>
      </section>
      <section className="bloque">
        <div className="bloque__titulo"><h2>Estudio</h2><p>Un archivo con el estándar, las fuentes y las decisiones, para continuar en otro equipo. El trabajo se guarda solo en este navegador. El archivo incluye los códigos de los casos.</p></div>
        <div className="botones">
          <Boton icono={Download} onClick={() => bajar(`estudio-${nombre}-${hoyIso()}.json`, JSON.stringify({ tipo: TIPO, formato: 1, estudio: e }), "application/json")}>Guardar estudio</Boton>
          <input ref={entrada} type="file" accept=".json" hidden aria-label="Archivo de un estudio" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0]); x.target.value = ""; }} />
          <Boton icono={FolderOpen} onClick={() => entrada.current.click()}>Abrir estudio</Boton>
          <Boton icono={FilePlus2} onClick={() => pedir({ titulo: "Crear estudio", accion: "Crear estudio", estudio: estudioVacio(semilla()), texto: "Estudio creado", ir: "estandar" })}>Crear estudio</Boton>
          {!e.ejemplo && <Boton onClick={() => pedir({ titulo: "Volver al ejemplo", accion: "Abrir el ejemplo", estudio: structuredClone(ESTUDIO_EJEMPLO), texto: "Ejemplo abierto" })}>Volver al ejemplo</Boton>}
        </div>
        {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
      </section>
      {confirmar && <Dialogo titulo={confirmar.titulo} alCerrar={() => pedir(null)} acciones={<><Boton onClick={() => pedir(null)}>Cancelar</Boton><Boton tipo="principal" onClick={() => { olvidarSesion(); cambiar({ estudio: confirmar.estudio }, confirmar.texto); if (confirmar.ir) ir(confirmar.ir); pedir(null); }}>{confirmar.accion}</Boton></>}>
        <p>Reemplaza a "{e.nombre}", con {contar(e.fuentes.length, "fuente", "fuentes")} y {contar(Object.keys(e.valores).length + Object.keys(e.repetidos).length, "decisión", "decisiones")}.{!e.ejemplo && " Guarda antes el estudio actual si lo necesitas."}</p></Dialogo>}
    </>
  );
}

/** Lo que parece un dato personal en los textos que salen. Todo se retira, salvo lo que se desmarca. */
function Personales({ datos }) {
  const [todos, ver] = useState(false), quedan = datos.filter((x) => x.conservar).length, visibles = todos ? datos : datos.slice(0, 8);
  return (
    <div className="personales" role="region" aria-label="Datos personales">
      <h3>Datos personales</h3>
      <p className="apagado">{datos.length ? `${contar(datos.length, "posible dato personal", "posibles datos personales")} en nombres de fuentes, valores originales y motivos. ${quedan ? `${contar(datos.length - quedan, "se retira", "se retiran")} y ${contar(quedan, "queda", "quedan")} en el archivo.` : "Lo marcado se retira del archivo y el estudio no cambia."}` : "No se encontraron correos, teléfonos, ubicaciones, números largos ni nombres en los textos que salen."} Un nombre suelto o en minúsculas puede pasar.</p>
      {datos.length > 0 && <ul className="lista">{visibles.map((x) => <li key={x.texto} className="lista__fila lista__fila--fija personales__fila"><label className="casilla"><input type="checkbox" checked={!x.conservar} aria-label={`Retirar ${x.texto}`} onChange={(y) => { const si = !y.target.checked; cambiarEstudio((s) => conservar(s, x.texto, si), si ? `"${x.texto}" queda en el archivo` : `"${x.texto}" se retira`); }} /><b>{x.texto}</b></label><span>{CLASES[x.clase]}</span><span className="apagado">{x.lugares.join(", ")}{x.veces > 1 && `, ${x.veces} veces`}</span></li>)}</ul>}
      {datos.length > 8 && <Boton tipo="enlace" onClick={() => ver(!todos)}>{todos ? "Mostrar los primeros ocho" : `Mostrar los ${datos.length}`}</Boton>}
    </div>
  );
}
