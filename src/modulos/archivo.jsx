import { Download, FileUp, FolderOpen } from "lucide-react";
import { useRef, useState } from "react";
import { cambiar, trabajoDeEjemplo, useEstado } from "../estado/tienda.js";
import { FORMATO, revisarCopia } from "../datos/almacen.js";
import { interpretar, leerArchivo } from "../datos/kobo.js";
import { comparar, unir } from "../dominio/registros.js";
import FORMULARIO from "../../ejemplo/formulario-ejemplo.xlsx";
import EXPORTACION from "../../ejemplo/exportacion-ejemplo.xlsx";
import EXPORTACION_2025 from "../../ejemplo/exportacion-ejemplo-2025.xlsx";
import ACTUALIZADA from "../../ejemplo/exportacion-ejemplo-actualizada.xlsx";
import { contar, fecha, hoyIso } from "../textos/formatos.js";
import { Boton, Dialogo, Encabezado, cx } from "../ui/piezas.jsx";
import { Periodos } from "./periodo.jsx";
import { bajar } from "./descargas.jsx";

export function Archivo({ calculo, ir }) {
  const { trabajo } = useEstado();
  const [previa, poner] = useState(null); // { nombre, ...interpretar() }
  const [modo, elegirModo] = useState("reemplazar");
  const [error, ponerError] = useState("");
  const [encima, ponerEncima] = useState(false);
  const [confirmar, pedir] = useState(null);
  const entrada = useRef(null), copia = useRef(null);
  const a = trabajo.archivo;

  const abrir = async (f) => {
    ponerError(""); poner(null);
    try {
      poner({ nombre: f.name, ...interpretar(trabajo.ficha, leerArchivo(f.name, new Uint8Array(await f.arrayBuffer()))) });
      elegirModo("reemplazar");
    } catch (e) { ponerError(`${f.name}: ${e.message}. ${trabajo.registros.length ? "Los registros cargados no cambiaron." : ""}`); }
  };
  const aplicar = () => {
    const sumar = modo === "sumar" && !a?.ejemplo;
    const registros = sumar ? unir(trabajo.registros, previa.registros) : previa.registros;
    const hay = new Set(registros.map((r) => r.uuid));
    cambiar((t) => ({ registros, correcciones: t.correcciones.filter((c) => hay.has(c.uuid)), archivo: { nombre: sumar && t.archivo ? `${t.archivo.nombre} + ${previa.nombre}` : previa.nombre, cargado: hoyIso(), ejemplo: false }, ...(t.archivo?.ejemplo && { periodos: [] }) }), `${contar(registros.length, "registro cargado", "registros cargados")}`);
    poner(null);
    ir("resultados");
  };
  const abrirCopia = async (f) => {
    try { const t = revisarCopia(JSON.parse(await f.text())); cambiar(t, "Copia abierta"); ponerError(""); } catch (e) { ponerError(`${f.name}: ${e instanceof SyntaxError ? "el archivo no es una copia de esta app" : e.message}.`); }
  };
  const cambios = previa && comparar(trabajo.registros, previa.registros);

  return (
    <div className="vista">
      <Encabezado titulo="Archivo" />
      <section className="bloque">
        <div className="bloque__titulo"><h2>Registros de Kobo</h2></div>
        {trabajo.registros.length > 0 ? <dl className="datos datos--fila"><div><dt>Archivo cargado</dt><dd>{a.nombre}</dd></div><div><dt>Fecha de carga</dt><dd>{fecha(a.cargado)}</dd></div><div><dt>Registros</dt><dd>{trabajo.registros.length}</dd></div><div><dt>Evaluaciones</dt><dd>{calculo.productores.length}</dd></div></dl> : <p>No hay registros cargados.</p>}
        <div className={cx("soltar", encima && "es-encima")} onDragOver={(e) => { e.preventDefault(); ponerEncima(true); }} onDragLeave={() => ponerEncima(false)} onDrop={(e) => { e.preventDefault(); ponerEncima(false); if (e.dataTransfer.files[0]) abrir(e.dataTransfer.files[0]); }}>
          <input ref={entrada} type="file" accept=".xlsx,.csv,.ods,.sav,.zsav,.dta" hidden aria-label="Archivo exportado de Kobo" onChange={(e) => { if (e.target.files[0]) abrir(e.target.files[0]); e.target.value = ""; }} />
          <Boton tipo={previa ? "borde" : "principal"} icono={FileUp} onClick={() => entrada.current.click()}>Elegir archivo de Kobo</Boton>
          <p>Excel (.xlsx), LibreOffice (.ods), CSV, SPSS (.sav) o Stata (.dta). El archivo se lee en este equipo y no se envía a ningún servidor.</p>
        </div>
        {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
        {previa && (
          <div className="previa" role="region" aria-label="Vista previa de la carga">
            <h3>{previa.nombre}</h3>
            <p>{contar(previa.registros.length, "registro", "registros")} en la hoja "{previa.hoja}".{previa.otrasHojas.length > 0 && ` No se usan las otras hojas: ${previa.otrasHojas.join(", ")}.`}</p>
            {trabajo.registros.length > 0 && !a?.ejemplo && <fieldset className="opciones opciones--fila"><legend>Registros ya cargados</legend>
              <label className="opcion"><input type="radio" name="modo" checked={modo === "reemplazar"} onChange={() => elegirModo("reemplazar")} /><span><b>Reemplazar</b><span>Para una exportación nueva del mismo formulario</span></span></label>
              <label className="opcion"><input type="radio" name="modo" checked={modo === "sumar"} onChange={() => elegirModo("sumar")} /><span><b>Sumar</b><span>Para el archivo de otra región o de otro periodo</span></span></label></fieldset>}
            <ul className="cambios-registros"><li><b>{cambios.nuevos}</b> nuevos</li><li><b>{cambios.cambian}</b> con datos distintos</li><li><b>{cambios.iguales}</b> iguales</li><li><b>{modo === "sumar" ? 0 : cambios.salen}</b> dejan de estar</li></ul>
            {trabajo.correcciones.length > 0 && <p>Las correcciones hechas en la app se mantienen en los registros que siguen en el archivo.</p>}
            {previa.faltan.length > 0 && <div className="aviso aviso--medio"><div><p><b>{contar(previa.faltan.length, "columna de la ficha no está", "columnas de la ficha no están")} en el archivo.</b> Sus respuestas quedarán vacías: {previa.faltan.join(", ")}.</p></div></div>}
            {previa.sinIdentificador && <div className="aviso aviso--medio"><div><p>El archivo no trae la columna _uuid ni _id. Si un registro cambia en Kobo, la app lo tomará como uno nuevo.</p></div></div>}
            <div className="botones"><Boton tipo="principal" onClick={aplicar}>Cargar {contar(previa.registros.length, "registro", "registros")}</Boton><Boton onClick={() => poner(null)}>Cancelar</Boton></div>
          </div>
        )}
      </section>
      {trabajo.registros.length > 0 && <Periodos calculo={calculo} />}
      <section className="bloque">
        <div className="bloque__titulo"><h2>Copia del trabajo</h2><p>Incluye la ficha, los registros, los periodos, los planes de mejora, las correcciones y las decisiones, y también el estudio de línea base. El trabajo se guarda solo en este navegador, así que la copia sirve para pasarlo a otro equipo.</p></div>
        <div className="botones">
          <Boton icono={Download} onClick={() => bajar(`copia-compas-${hoyIso()}.json`, JSON.stringify({ formato: FORMATO, ...trabajo }), "application/json")}>Descargar copia</Boton>
          <input ref={copia} type="file" accept=".json" hidden aria-label="Copia del trabajo" onChange={(e) => { if (e.target.files[0]) abrirCopia(e.target.files[0]); e.target.value = ""; }} />
          <Boton icono={FolderOpen} onClick={() => copia.current.click()}>Abrir copia</Boton>
        </div>
      </section>
      <section className="bloque">
        <div className="bloque__titulo"><h2>Archivos de ejemplo</h2><p>Personas, regiones y criterios inventados.</p></div>
        <ul className="lista">
          {[["Formulario (XLSForm)", "Se puede subir a Kobo para probar la recolección.", "formulario-ejemplo.xlsx", FORMULARIO], ["Exportación", "Los 50 registros de 2026.", "exportacion-ejemplo.xlsx", EXPORTACION], ["Exportación de 2025", "41 registros de un año antes, para probar los periodos.", "exportacion-ejemplo-2025.xlsx", EXPORTACION_2025], ["Exportación actualizada", "Cuatro registros nuevos y tres corregidos, para probar una segunda carga.", "exportacion-ejemplo-actualizada.xlsx", ACTUALIZADA]].map(([t, d, n, b]) => (
            <li key={n} className="lista__fila lista__fila--fija"><b>{t}</b><span>{d}</span><Boton tipo="enlace" onClick={() => bajar(n, b)}>Descargar</Boton></li>))}
        </ul>
        <div className="botones"><Boton onClick={() => pedir("ejemplo")}>Volver a los datos de ejemplo</Boton><Boton onClick={() => pedir("vaciar")}>Borrar registros</Boton></div>
      </section>
      {confirmar && <Dialogo titulo={confirmar === "ejemplo" ? "Volver a los datos de ejemplo" : "Borrar registros"} alCerrar={() => pedir(null)} acciones={<><Boton onClick={() => pedir(null)}>Cancelar</Boton><Boton tipo="peligro" onClick={() => {
        if (confirmar === "ejemplo") cambiar(trabajoDeEjemplo(), "Datos de ejemplo cargados"); else cambiar({ registros: [], correcciones: [], decisiones: { repetidos: {}, homonimos: {} }, periodos: [], mejoras: [], archivo: null, informeFicha: { aspecto: trabajo.informeFicha?.aspecto } }, "Registros borrados");
        pedir(null);
      }}>{confirmar === "ejemplo" ? "Reemplazar todo" : `Borrar ${contar(trabajo.registros.length, "registro", "registros")}`}</Boton></>}>
        <p>{confirmar === "ejemplo" ? `Se reemplazan la ficha, ${contar(trabajo.registros.length, "registro", "registros")} y ${contar(trabajo.correcciones.length, "corrección", "correcciones")}. También se borran los textos, el color y el logo del informe.` : `Se borran de este navegador ${contar(trabajo.registros.length, "registro", "registros")} y ${contar(trabajo.correcciones.length, "corrección", "correcciones")}. También se borran los textos del informe. La ficha, el color y el logo se conservan.`} Los archivos de Kobo no cambian.</p></Dialogo>}
    </div>
  );
}
