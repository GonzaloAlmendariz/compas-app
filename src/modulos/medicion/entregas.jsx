import { RetirarTexto } from "./abiertas-informe.jsx";
import { porResolver } from "../../dominio/medicion/ordenar.js";
import { Download } from "lucide-react";
import { useMemo, useState } from "react";
import { escribirSav } from "../../datos/sav.js";
import { comprimir } from "../../datos/comprimir.js";
import { escribirR, escribirSps, NOMBRE_BASE } from "../../datos/sintaxis.js";
import { escribirExpediente } from "../../datos/expediente-xlsx.js";
import { escribirXlsx } from "../../datos/xlsx.js";
import { cuantasPreguntas } from "../../dominio/medicion/control.js";
import { enLista, identificacion, validarEstandar } from "../../dominio/medicion/estandar.js";
import { completos } from "../../dominio/medicion/evaluar.js";
import { xlsform } from "../../dominio/medicion/xlsform.js";
import { baseEstadistica } from "../../dominio/medicion/base-estadistica.js";
import { cambiosDesdeEntrega, claveDeCasos, expediente, registrarEntrega } from "../../dominio/medicion/entregas.js";
import { CLASES, conservar, hallazgos } from "../../dominio/medicion/personales.js";
import { idDesde } from "../../dominio/util.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar, fecha, hoyIso } from "../../textos/formatos.js";
import { Boton, Encabezado, Resultado } from "../../ui/piezas.jsx";
import { Segmentado } from "../../ui/segmentado.jsx";
import { bajar } from "../descargas.jsx";
import { Fijados } from "./fijados.jsx";
import { Informadas } from "./informadas.jsx";
import { Informes } from "./informes.jsx";

const PARTES = [{ id: "archivos", nombre: "Archivos" }, { id: "informes", nombre: "Informes" }];

export function Entregas({ elemento, ...p }) {
  const parte = elemento === "informes" ? elemento : "archivos", e = p.estudio;
  return (
    <div className="vista">
      <Encabezado titulo="Entregas" recorrido={parte === "informes" && completos(e).length ? "informes" : undefined}><Segmentado rotulo="Parte de las entregas" opciones={PARTES} valor={parte} alElegir={(x) => p.ir("entregas", x === "archivos" ? "" : x)} /></Encabezado>
      {parte === "informes" ? <Informes {...p} /> : <Archivos {...p} />}
    </div>
  );
}

function Archivos({ estudio: e, orden, rev, ir }) {
  const [conCodigos, poner] = useState(false);
  const nombre = idDesde(e.nombre), vacio = orden.registros.length ? "" : "Todavía no hay fuentes cargadas", pendientes = porResolver(rev);
  const sinIndicador = completos(e).length ? "" : e.indicadores.length ? "Falta completar un indicador" : "Falta definir un indicador";
  const cambios = cambiosDesdeEntrega(e), datos = useMemo(() => hallazgos(e, orden, { sinCodigos: !conCodigos }), [e, orden, conCodigos]);
  const sintaxis = () => { const o = { sinCodigos: !conCodigos }; bajar(`sintaxis-${nombre}-${hoyIso()}.zip`, comprimir([[NOMBRE_BASE, escribirSav(baseEstadistica(e, orden, o), { titulo: e.nombre })], ["indicadores.sps", escribirSps(e, orden, o)], ["indicadores.R", escribirR(e, orden, o)]]), "application/zip"); };
  const claves = () => [{ nombre: "clave", anchos: [16, 24], filas: [["caso", identificacion(e).id], ...[...claveDeCasos(e, orden, e.semilla)].filter(([c]) => !c.startsWith("?")).map(([c, n]) => [n, c]).sort((a, b) => (a[0] < b[0] ? -1 : 1))] }];
  return (
    <>
      <section className="bloque principal">
        <div className="bloque__titulo"><h2>Expediente y base de datos</h2></div>
        {pendientes > 0 && <div className="aviso aviso--medio"><div><p>{pendientes === 1 ? "Queda 1 dato" : `Quedan ${pendientes} datos`} por revisar. {completos(e).length ? "El expediente los señala y muestra el rango de la cifra." : "El expediente los señala."}</p><Boton tipo="enlace" onClick={() => ir("decisiones")}>Ver Revisión</Boton></div></div>}
        <label className="casilla"><input type="checkbox" checked={conCodigos} onChange={(x) => poner(x.target.checked)} />Incluir el código de cada {e.uno}</label>
        <p className="apagado">{conCodigos ? "Quien tenga el padrón podrá saber de quién es cada respuesta." : "Cada caso lleva un número asignado al azar. La clave se descarga aparte."}</p>
        {!vacio && <Personales estudio={e} datos={datos} />}
        <ul className="lista archivos con-acciones">
          <li className="lista__fila"><b>Expediente en Excel</b><span>{completos(e).length ? 'Tablero con gráficos y metas, cálculo con fórmulas, ficha, base, libro de códigos, decisiones y efecto de cada una, con la identidad de los informes. Si se cambia un valor en la hoja "base", Excel vuelve a calcular el tablero.' : 'Ficha, resultados de cada pregunta con fórmulas, base, libro de códigos y decisiones. Si se cambia un valor en la hoja "base", Excel vuelve a calcular los resultados.'}</span><Boton tipo="principal" icono={Download} motivo={vacio} onClick={() => { bajar(`expediente-${nombre}-${hoyIso()}.xlsx`, escribirExpediente(expediente(e, orden, { sinCodigos: !conCodigos, semilla: e.semilla }), e.informe?.aspecto)); cambiarEstudio((x) => ({ entrega: registrarEntrega(x, hoyIso()) })); }}>Descargar expediente</Boton></li>
          {!vacio && <>
            <li className="lista__fila"><b>Base para SPSS</b><span>También se abre en Stata y R. {completos(e).length ? `Números con sus etiquetas y el resultado de cada ${e.uno} en los indicadores, sin los repetidos apartados.` : "Números con sus etiquetas, sin los repetidos apartados."}</span><Boton icono={Download} onClick={() => bajar(`base-${nombre}-${hoyIso()}.sav`, escribirSav(baseEstadistica(e, orden, { sinCodigos: !conCodigos }), { titulo: e.nombre }), "application/x-spss-sav")}>Descargar base para SPSS</Boton></li>
            <li className="lista__fila"><b>Sintaxis para SPSS y R</b><span>La base y dos archivos que calculan cada indicador desde las respuestas y lo comparan con la cifra de Compás.</span><Boton icono={Download} motivo={sinIndicador} onClick={sintaxis}>Descargar sintaxis</Boton></li>
            <li className="lista__fila"><b>Clave de casos</b><span>El código que corresponde a cada número asignado al azar. Se guarda aparte de la base.</span><Boton icono={Download} onClick={() => bajar(`clave-de-casos-${nombre}.xlsx`, escribirXlsx(claves()))}>Descargar clave de casos</Boton></li>
          </>}
        </ul>
        {e.entrega && <div className="vigencia"><Resultado r={cambios.length ? { tono: "medio", nombre: "Desactualizado" } : { tono: "bien", nombre: "Vigente" }} /><p>Último expediente: {fecha(e.entrega.fecha)}.{cambios.length > 0 && ` Después ${cambios.length > 1 || cambios[0].startsWith("las") ? "cambiaron" : "cambió"} ${enLista(cambios)}.`}</p></div>}
      </section>
      <Fijados e={e} orden={orden} />
      <div className="secundarias"><Informadas e={e} orden={orden} vacio={vacio || sinIndicador} />
      <section className="bloque secundaria">
        <div className="bloque__titulo bloque__titulo--accion"><div><h2>Formulario de Kobo</h2><p>XLSForm con {contar(cuantasPreguntas(e), "pregunta", "preguntas")}, listo para importar en Kobo.</p></div>
        <div className="botones"><Boton icono={Download} motivo={validarEstandar(e)[0]?.texto} onClick={() => bajar(`formulario-${nombre}.xlsx`, escribirXlsx(xlsform(e, hoyIso().replaceAll("-", ""))))}>Descargar XLSForm</Boton></div></div>
      </section></div>
    </>
  );
}

/** Lo que parece un dato personal en los textos que salen. Todo se retira, salvo lo que se desmarca. */
function Personales({ estudio, datos }) {
  const [todos, ver] = useState(false), quedan = datos.filter((x) => x.conservar).length, visibles = todos ? datos : datos.slice(0, 8);
  return (
    <div className="personales" role="region" aria-label="Datos personales">
      <h3>Datos personales</h3>
      <p className="apagado">{datos.length ? `${contar(datos.length, "posible dato personal", "posibles datos personales")} en nombres de fuentes, valores originales, motivos y respuestas abiertas. ${quedan ? `${contar(datos.length - quedan, "se retira", "se retiran")} y ${contar(quedan, "queda", "quedan")} en el archivo.` : "Lo marcado se retira de los archivos y el estudio no cambia."}` : "No se encontraron correos, teléfonos, ubicaciones, números largos ni nombres en los textos que salen."} Un nombre suelto o en minúsculas puede pasar.</p>
      {datos.length > 0 && <ul className="lista">{visibles.map((x) => <li key={x.texto} className="lista__fila lista__fila--fija personales__fila"><label className="casilla"><input type="checkbox" checked={!x.conservar} aria-label={`Retirar ${x.texto}`} onChange={(y) => { const si = !y.target.checked; cambiarEstudio((s) => conservar(s, x.texto, si), si ? `"${x.texto}" queda en el archivo` : `"${x.texto}" se retira`); }} /><b>{x.texto}</b></label><span>{CLASES[x.clase]}</span><span className="apagado">{x.lugares.join(", ")}{x.veces > 1 && `, ${x.veces} veces`}</span></li>)}</ul>}
      {datos.length > 8 && <Boton tipo="enlace" onClick={() => ver(!todos)}>{todos ? "Mostrar los primeros ocho" : `Mostrar los ${datos.length}`}</Boton>}
      <RetirarTexto estudio={estudio} vistos={datos.filter((x) => x.clase === "equipo").map((x) => x.texto)} />
    </div>
  );
}
