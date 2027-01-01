import { FORMATOS } from "./medicion/tablas.js";
import { ESTE } from "../textos/lugar.js";
import { useSoltados } from "../ui/soltados.jsx";
import { Download, FileUp, FolderOpen, LockKeyhole } from "lucide-react";
import { useRef, useState } from "react";
import { cambiar, trabajoDeEjemplo, useEstado } from "../estado/tienda.js";
import { FORMATO, revisarCopia } from "../datos/almacen.js";
import { deEvaluacion } from "../datos/evaluaciones.js";
import { TIPO_CIFRADO, cifrar, descifrar, sePuedeCifrar } from "../datos/cifrado.js";
import { interpretar, leerArchivo } from "../datos/kobo.js";
import { comparar, unir } from "../dominio/registros.js";
import FORMULARIO from "../../ejemplo/formulario-ejemplo.xlsx";
import EXPORTACION from "../../ejemplo/exportacion-ejemplo.xlsx";
import EXPORTACION_2025 from "../../ejemplo/exportacion-ejemplo-2025.xlsx";
import PRUEBA from "../../ejemplo/prueba-ejemplo.xlsx";
import ACTUALIZADA from "../../ejemplo/exportacion-ejemplo-actualizada.xlsx";
import { contar, fecha, hoyIso } from "../textos/formatos.js";
import { Clave } from "../ui/clave.jsx";
import { Boton, Campo, Dialogo, Encabezado, cx } from "../ui/piezas.jsx";
import { Evaluaciones } from "./evaluaciones.jsx";
import { Periodos } from "./periodo.jsx";
import { RegistroAMano } from "./registro-a-mano.jsx";
import { bajar } from "./descargas.jsx";

/** Los encabezados que no se llaman como en la ficha se recuerdan y se proponen en la carga siguiente. */
const recordar = (guardadas = {}, columnas) => columnas.reduce((o, c) => (c.encabezado && c.por !== "nombre" ? { ...o, [c.columna]: [c.encabezado, ...(o[c.columna] ?? []).filter((x) => x !== c.encabezado)] } : o), guardadas);

const POR = { parecido: "Se propone por su nombre", guardada: "Igual que en una carga anterior" };
/** Los datos de la ficha que el archivo no trae con su nombre, cada uno con la columna que le corresponde. */
function Columnas({ previa, alElegir }) {
  const l = previa.columnas.filter((c) => c.por !== "nombre").sort((a, b) => !a.por - !b.por), usados = new Set(previa.columnas.map((c) => c.encabezado)), faltan = previa.faltan.length, sueltas = previa.encabezados.filter((h) => !usados.has(h));
  if (!l.length) return null;
  const visibles = sueltas.length ? l : l.filter((c) => c.por), sinLugar = sueltas.length ? [] : l.filter((c) => !c.por); // sin columnas libres no hay nada que elegir
  return (
    <div className="columnas-archivo">
      <h4>Columnas con otro nombre o sin encontrar</h4>
      <p>{contar(previa.columnas.length - l.length, "columna se reconoció", "columnas se reconocieron")} por su nombre.{faltan > 0 && ` ${contar(faltan, "dato de la ficha no tiene", "datos de la ficha no tienen")} columna y ${faltan === 1 ? "quedará vacío" : "quedarán vacíos"}.`}{sueltas.length > 0 && ` Columnas del archivo sin usar: ${sueltas.slice(0, 12).join(", ")}${sueltas.length > 12 ? ` y ${sueltas.length - 12} más` : ""}.`}{sinLugar.length > 0 && ` Sin columna: ${sinLugar.map((c) => c.nombre).join(" ")}`}</p>
      <ul className="columnas-archivo__lista">{visibles.map((c) => (
        <li key={c.columna}><Campo rotulo={c.nombre} nota={POR[c.por]}><select value={c.encabezado} onChange={(x) => alElegir(c.columna, x.target.value)}><option value="">Sin columna en el archivo</option>{previa.encabezados.filter((h) => h === c.encabezado || !usados.has(h)).map((h) => <option key={h} value={h}>{h}</option>)}</select></Campo></li>))}</ul>
    </div>
  );
}

export function Archivo({ calculo, ir }) {
  const { trabajo } = useEstado();
  const [previa, poner] = useState(null); // { nombre, hojas, elegidas, ...interpretar() }
  const [modo, elegirModo] = useState("reemplazar");
  const [error, ponerError] = useState("");
  const [encima, ponerEncima] = useState(false);
  const [confirmar, pedir] = useState(null), [protegida, conClave] = useState(null);
  const entrada = useRef(null), copia = useRef(null);
  const a = trabajo.archivo;

  const abrir = async (f) => {
    ponerError(""); poner(null);
    try {
      const hojas = leerArchivo(f.name, new Uint8Array(await f.arrayBuffer()));
      poner({ nombre: f.name, hojas, ...interpretar(trabajo.ficha, hojas, { guardadas: trabajo.columnas, porElegir: true }) });
      elegirModo("reemplazar");
    } catch (e) { ponerError(`${f.name}: ${e.message}. ${trabajo.registros.length ? "Los registros cargados no cambiaron." : ""}`); }
  };
  const elegirColumna = (columna, encabezado) => { const elegidas = { ...previa.elegidas, [columna]: encabezado }; poner({ ...previa, elegidas, ...interpretar(trabajo.ficha, previa.hojas, { elegidas, guardadas: trabajo.columnas }) }); };
  const manuales = a?.ejemplo ? [] : trabajo.registros.filter((r) => r.manual), aplicar = () => {
    const sumar = modo === "sumar" && !a?.ejemplo;
    const registros = unir(sumar ? trabajo.registros : manuales, previa.registros);
    const hay = new Set(registros.map((r) => r.uuid));
    cambiar((t) => ({ registros, correcciones: t.correcciones.filter((c) => hay.has(c.uuid)), archivo: { nombre: sumar && t.archivo ? `${t.archivo.nombre} + ${previa.nombre}` : previa.nombre, cargado: hoyIso(), ejemplo: false }, columnas: recordar(t.columnas, previa.columnas), ...(t.archivo?.ejemplo && { periodos: [] }) }), `${contar(registros.length, "registro cargado", "registros cargados")}`);
    poner(null);
    ir("resultados");
  };
  const abrirCopia = async (f) => {
    try {
      const x = JSON.parse(await f.text());
      if (x?.tipo === TIPO_CIFRADO) { ponerError(""); return conClave({ archivo: f.name, cifrado: x }); }
      cambiar({ ...deEvaluacion({}), ...revisarCopia(x) }, "Copia abierta"); ponerError("");
    } catch (e) { ponerError(`${f.name}: ${e instanceof SyntaxError ? "el archivo no es una copia de esta app" : e.message}.`); }
  };
  useSoltados(([f]) => { (/\.json$/i.test(f.name) ? abrirCopia : abrir)(f); });
  const sobre = () => ({ formato: FORMATO, ...trabajo });
  const guardarConClave = async (clave) => { if ((await bajar(`copia-compas-${hoyIso()}-con-contrasena.json`, JSON.stringify(await cifrar(sobre(), clave)), "application/json")) === "listo") conClave(null); };
  const abrirConClave = async (clave) => { const t = revisarCopia(await descifrar(protegida.cifrado, clave)); conClave(null); cambiar({ ...deEvaluacion({}), ...t }, "Copia abierta"); };
  const cambios = previa && comparar(trabajo.registros, previa.registros);

  return (
    <div className="vista">
      <Encabezado titulo="Archivo" />
      <section className="bloque principal">
                <div className={cx("soltar principal__cabeza", encima && "es-encima")} onDragOver={(e) => { e.preventDefault(); ponerEncima(true); }} onDragLeave={() => ponerEncima(false)} onDrop={(e) => { e.preventDefault(); ponerEncima(false); if (e.dataTransfer.files[0]) abrir(e.dataTransfer.files[0]); }}>
          <input ref={entrada} type="file" accept={FORMATOS} hidden aria-label="Archivo exportado de Kobo" onChange={(e) => { if (e.target.files[0]) abrir(e.target.files[0]); e.target.value = ""; }} />
          <div>{trabajo.registros.length > 0 ? <><p className="gran-cifra"><b>{calculo.productores.length}</b>{" "}<span>{calculo.productores.length === 1 ? "evaluación" : "evaluaciones"} en {contar(trabajo.registros.length, "registro", "registros")}</span></p><p className="principal__nota">{a.nombre}, {fecha(a.cargado)}</p></> : <><h2>Registros de la evaluación</h2><p className="principal__nota">No hay registros cargados. Sirve un archivo de Kobo, Excel, CSV, LibreOffice, SPSS o Stata, que se lee en este equipo.</p></>}</div>
          <div className="botones"><Boton tipo={previa ? "borde" : "principal"} icono={FileUp} title="Kobo, Excel, CSV, LibreOffice, SPSS o Stata" onClick={() => entrada.current.click()}>Elegir archivo</Boton></div>
        </div>
        {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
        {previa && (
          <div className="previa" role="region" aria-label="Vista previa de la carga">
            <h3>{previa.nombre}</h3>
            <p>{contar(previa.registros.length, "registro", "registros")} en la hoja "{previa.hoja}".{previa.otrasHojas.length > 0 && ` No se usan las otras hojas: ${previa.otrasHojas.join(", ")}.`}{previa.totales > 0 && ` Se ${previa.totales === 1 ? "omite 1 fila" : `omiten ${previa.totales} filas`} de totales o notas.`}</p>
            {trabajo.registros.length > 0 && !a?.ejemplo && <fieldset className="opciones opciones--fila"><legend>Registros ya cargados</legend>
              <label className="opcion"><input type="radio" name="modo" checked={modo === "reemplazar"} onChange={() => elegirModo("reemplazar")} /><span><b>Reemplazar</b><span>Para una exportación nueva del mismo formulario</span></span></label>
              <label className="opcion"><input type="radio" name="modo" checked={modo === "sumar"} onChange={() => elegirModo("sumar")} /><span><b>Sumar</b><span>Para el archivo de otro lugar o de otro periodo</span></span></label></fieldset>}
            <ul className="cambios-registros"><li><b>{cambios.nuevos}</b> nuevos</li><li><b>{cambios.cambian}</b> con datos distintos</li><li><b>{cambios.iguales}</b> iguales</li><li><b>{modo === "sumar" ? 0 : cambios.salen}</b> dejan de estar</li></ul>
            {manuales.length > 0 && <p>{manuales.length === 1 ? "La evaluación registrada a mano se mantiene" : `Las ${manuales.length} evaluaciones registradas a mano se mantienen`}.</p>}
            {trabajo.correcciones.length > 0 && <p>Las correcciones hechas en la app se mantienen en los registros que siguen en el archivo.</p>}
            <Columnas previa={previa} alElegir={elegirColumna} />
            {previa.sinIdentificador && <div className="aviso aviso--medio"><div><p>El archivo no trae la columna _uuid ni _id. Si un registro cambia en Kobo, la app lo tomará como uno nuevo.</p></div></div>}
            <div className="botones"><Boton tipo="principal" motivo={previa.sinCriterios ? "Falta elegir la columna de al menos un criterio" : ""} onClick={aplicar}>Cargar {contar(previa.registros.length, "registro", "registros")}</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div>
          </div>
        )}
      </section>
      {trabajo.registros.length > 0 && <Periodos calculo={calculo} />}
      <div className="secundarias"><RegistroAMano />
      <Evaluaciones trabajo={trabajo} />
      <section className="bloque secundaria es-ancha">
        <div className="bloque__titulo"><h2>Copia del trabajo</h2><p>El trabajo está únicamente en {ESTE}. La copia lo respalda completo en un archivo, junto con el estudio abierto.</p></div>
        <div className="botones botones--iguales">
          <Boton icono={Download} onClick={() => bajar(`copia-compas-${hoyIso()}.json`, JSON.stringify(sobre()), "application/json")}>Descargar copia</Boton>
          <Boton icono={LockKeyhole} motivo={sePuedeCifrar() ? "" : "Este navegador no puede cifrar desde esta página"} aria-label="Descargar con contraseña" onClick={() => conClave({})}>Con contraseña</Boton>
          <input ref={copia} type="file" accept=".json,.compas" hidden aria-label="Copia del trabajo" onChange={(e) => { if (e.target.files[0]) abrirCopia(e.target.files[0]); e.target.value = ""; }} />
          <Boton icono={FolderOpen} onClick={() => copia.current.click()}>Abrir copia</Boton>
          {protegida && <Clave nuevo={!protegida.cifrado} titulo={protegida.archivo ?? "Descargar con contraseña"} que="Esta copia está protegida" cerrar={() => conClave(null)} aceptar={protegida.cifrado ? abrirConClave : guardarConClave} />}
        </div>
      </section>
      <section className="bloque secundaria es-ancha">
        <div className="bloque__titulo"><h2>Archivos de ejemplo</h2><p>Personas, regiones y criterios inventados.</p></div>
        <ul className="lista">
          {[["Formulario (XLSForm)", "Se puede subir a Kobo para probar la recolección.", "formulario-ejemplo.xlsx", FORMULARIO], ["Exportación", "Los 50 registros de 2026.", "exportacion-ejemplo.xlsx", EXPORTACION], ["Exportación de 2025", "41 registros de un año antes, para probar los periodos.", "exportacion-ejemplo-2025.xlsx", EXPORTACION_2025], ["Prueba de la ficha", "12 casos evaluados por dos personas. Se carga en Ficha, Concordancia entre personas.", "prueba-ejemplo.xlsx", PRUEBA], ["Exportación actualizada", "Cuatro registros nuevos y tres corregidos, para probar una segunda carga.", "exportacion-ejemplo-actualizada.xlsx", ACTUALIZADA]].map(([t, d, n, b]) => (
            <li key={n} className="lista__fila lista__fila--fija"><b>{t}</b><span>{d}</span><Boton tipo="enlace" onClick={() => bajar(n, b)}>Descargar</Boton></li>))}
        </ul>
        <div className="botones"><Boton onClick={() => pedir("ejemplo")}>Volver a los datos de ejemplo</Boton><Boton onClick={() => pedir("vaciar")}>Borrar registros</Boton></div>
      </section></div>
      {confirmar && <Dialogo titulo={confirmar === "ejemplo" ? "Volver a los datos de ejemplo" : "Borrar registros"} alCerrar={() => pedir(null)} acciones={<><Boton onClick={() => pedir(null)}>Cancelar</Boton><Boton tipo="peligro" onClick={() => {
        if (confirmar === "ejemplo") cambiar(trabajoDeEjemplo(), "Datos de ejemplo cargados"); else cambiar({ registros: [], correcciones: [], decisiones: { repetidos: {}, homonimos: {} }, periodos: [], mejoras: [], columnas: {}, archivo: null, informeFicha: { aspecto: trabajo.informeFicha?.aspecto } }, "Registros borrados");
        pedir(null);
      }}>{confirmar === "ejemplo" ? "Reemplazar todo" : `Borrar ${contar(trabajo.registros.length, "registro", "registros")}`}</Boton></>}>
        <p>{confirmar === "ejemplo" ? `Se reemplazan la ficha, ${contar(trabajo.registros.length, "registro", "registros")} y ${contar(trabajo.correcciones.length, "corrección", "correcciones")}. También se borran los textos, el color y el logo del informe.` : `Se borran de ${ESTE} ${contar(trabajo.registros.length, "registro", "registros")} y ${contar(trabajo.correcciones.length, "corrección", "correcciones")}. También se borran los textos del informe. La ficha, el color y el logo se conservan.`} Los archivos de Kobo no cambian.</p></Dialogo>}
    </div>
  );
}
