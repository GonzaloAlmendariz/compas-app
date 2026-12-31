import { ArrowDown, ArrowUp, Check, Download, FileSpreadsheet, FolderOpen, Plus, Printer, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useSesion } from "../estado/sesion.js";
import { avisar, calculo as calcular, cambiar, useEstado } from "../estado/tienda.js";
import { fichasParaLlenar, fichaDesdeTabla, formularioDeFicha, hojasDeLaFicha } from "../datos/ficha-hojas.js";
import { comprimir } from "../datos/comprimir.js";
import { escribirCuestionario } from "../datos/cuestionario-docx.js";
import { leerArchivo } from "../datos/kobo.js";
import { fichaDesdeXlsform, proponerPuntos, repartirPuntos } from "../datos/xlsform.js";
import { escribirXlsx } from "../datos/xlsx.js";
import { camposDe, nombresDe, aplicaA, pareceFicha, validarFicha } from "../dominio/ficha.js";
import { columnasQueFaltan, procesar } from "../dominio/registros.js";
import { impacto } from "../dominio/resumen.js";
import { idDesde, redondear, suma } from "../dominio/util.js";
import { contar, corto, decimal, hoyIso } from "../textos/formatos.js";
import { Boton, Campo, CampoNumero, Encabezado, Panel, cx } from "../ui/piezas.jsx";
import { Concordancia } from "./concordancia.jsx";
import { bajar } from "./descargas.jsx";

/** Cambia el borrador. Los puntajes no se tocan hasta aplicarlo. */
const editar = (f, texto) => cambiar((t) => { const b = structuredClone(t.borrador ?? t.ficha); f(b); return { borrador: JSON.stringify(b) === JSON.stringify(t.ficha) ? null : b }; }, texto);
const seccionDe = (f, id) => f.secciones.find((s) => s.id === id);

export function Ficha() {
  const { trabajo } = useEstado();
  const ficha = trabajo.borrador ?? trabajo.ficha;
  const [tipo, ponerTipo] = useSesion("ficha.tipo", "");
  const [sel, elegir] = useState(null); // { seccion, criterio? }
  const errores = useMemo(() => validarFicha(ficha), [ficha]);
  const archivo = useRef(null), nombre = idDesde(ficha.nombre).replace(/_/g, "-");
  const s = sel && seccionDe(ficha, sel.seccion);
  const c = s && sel.criterio && s.criterios.find((x) => x.id === sel.criterio);
  const conError = (lugar) => errores.some((e) => Object.entries(lugar).every(([k, v]) => e[k] === v));

  const abrir = async (f) => {
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      if (/\.json$/i.test(f.name)) {
        const x = JSON.parse(new TextDecoder().decode(bytes));
        if (!pareceFicha(x)) throw new Error("El archivo no tiene la forma de una ficha");
        cambiar({ borrador: x }, "Ficha abierta. Falta aplicarla");
      } else if (!/\.xlsx$/i.test(f.name) || !leerArchivo(f.name, bytes).some((h) => /^survey$/i.test(h.nombre))) {
        const x = fichaDesdeTabla(leerArchivo(f.name, bytes), trabajo.ficha, f.name.replace(/\.\w+$/, "").replace(/[_-]+/g, " "));
        if (!x) throw new Error("El archivo no es un XLSForm ni una tabla con una columna Criterio. Descarga la ficha para ver el formato");
        cambiar({ borrador: x.ficha }, `Ficha armada con ${contar(suma(x.ficha.secciones, (s) => s.criterios.length), "criterio", "criterios")}${x.avisos.length ? `, ${x.avisos.length} con puntos propuestos` : ""}`);
      } else {
        const { ficha: nueva, omitidas } = fichaDesdeXlsform(bytes, trabajo.ficha);
        cambiar({ borrador: nueva }, `Ficha armada desde el formulario. Los puntos y pesos son una propuesta: revísalos antes de aplicar${omitidas.length ? `. Sin incluir: ${omitidas.join(", ")}` : ""}`);
      }
      elegir(null);
    } catch (e) { avisar(e instanceof SyntaxError ? "El archivo no es una ficha válida" : e.message); }
  };

  const paraLlenar = () => {
    const l = fichasParaLlenar(ficha).map(([t, c]) => [`ficha-para-llenar-${idDesde(t || ficha.nombre)}.docx`, escribirCuestionario(c, { hoy: hoyIso(), aspecto: trabajo.informeFicha?.aspecto, ejemplo: ficha.ejemplo, tipo: `Ficha de evaluación${t && `. ${nombresDe(ficha).tipo}: ${t}`}` })]);
    if (l.length > 1) bajar(`fichas-para-llenar-${nombre}.zip`, comprimir(l), "application/zip"); else bajar(...l[0], "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  };
  return (
    <div className={cx("vista vista--lista vista--ficha", s && "con-panel")}>
      <div className="vista__principal">
        <Encabezado titulo="Ficha" recorrido="ficha">
          <input ref={archivo} type="file" accept=".json,.xlsx,.ods,.csv" hidden aria-label="Archivo de ficha" onChange={(e) => { if (e.target.files[0]) abrir(e.target.files[0]); e.target.value = ""; }} />
          <Boton icono={FolderOpen} onClick={() => archivo.current.click()}>Abrir ficha o XLSForm</Boton>
          <Boton icono={FileSpreadsheet} motivo={errores.length ? "La ficha tiene errores" : ""} onClick={() => bajar(`formulario-${nombre}.xlsx`, escribirXlsx(formularioDeFicha(ficha, hoyIso())))}>Formulario para Kobo</Boton>
          <Boton icono={Printer} motivo={errores.length ? "La ficha tiene errores" : ""} onClick={() => paraLlenar()}>Ficha para llenar a mano</Boton>
          <Boton icono={Download} onClick={() => bajar(`ficha-${nombre}.xlsx`, escribirXlsx(hojasDeLaFicha(ficha)))}>Descargar ficha</Boton>
        </Encabezado>
        <div className="desplaza">
          <div className="ficha__nombre"><Campo rotulo="Nombre de la ficha"><input type="text" value={ficha.nombre} onChange={(e) => editar((f) => { f.nombre = e.target.value; })} /></Campo><p className="apagado">Versión {trabajo.ficha.version}{ficha.ejemplo && ". Los criterios, pesos y mínimos son inventados"}</p></div>

          <section className="grupo" data-ayuda="partes">
            <h2>Partes</h2>
            <div className="partes">{ficha.partes.map((p, i) => (
              <div key={p.id} className="parte"><Campo rotulo="Nombre"><input type="text" value={p.nombre} onChange={(e) => editar((f) => { f.partes[i].nombre = e.target.value; })} /></Campo>
                <Campo rotulo="Peso"><CampoNumero valor={p.peso} unidad="%" alCambiar={(n) => editar((f) => { f.partes[i].peso = n; })} /></Campo></div>
            ))}<Suma total={suma(ficha.partes, (p) => p.peso ?? 0)} /></div>
          </section>

          <section className="grupo" data-ayuda="secciones">
            <div className="grupo__cabeza"><h2>Secciones y criterios</h2>
              {ficha.catalogos.tipo.length > 1 && <div className="segmentado" role="group" aria-label={nombresDe(ficha).tipo}>{[{ valor: "", rotulo: "Todos" }, ...ficha.catalogos.tipo].map((t) => <button key={t.valor} type="button" aria-pressed={tipo === t.valor} onClick={() => ponerTipo(t.valor)}>{t.rotulo}</button>)}</div>}</div>
            {ficha.partes.map((p) => {
              const suyas = ficha.secciones.filter((x) => x.parte === p.id && (!tipo || aplicaA(x, tipo)));
              return (
                <div key={p.id} className="parte-secciones">
                  <h3>{p.nombre}<Sumas ficha={ficha} parte={p} tipo={tipo} /></h3>
                  {suyas.map((x) => (
                    <article key={x.id} className={cx("seccion-ficha", conError({ seccion: x.id }) && "con-error")}>
                      <header><button type="button" className="seccion__nombre" onClick={() => elegir({ seccion: x.id })}>{x.nombre || "Sección sin nombre"}</button>
                        {x.tipos.length > 0 && <span className="etiqueta">Solo {x.tipos.map((t) => ficha.catalogos.tipo.find((k) => k.valor === t)?.rotulo.toLowerCase() ?? t).join(", ")}</span>}
                        <CampoNumero valor={x.peso} unidad="%" aria-label={`Peso de ${x.nombre}`} alCambiar={(n) => editar((f) => { seccionDe(f, x.id).peso = n; })} /></header>
                      <ul>{x.criterios.map((k) => (
                        <li key={k.id}><button type="button" className={cx("criterio", sel?.criterio === k.id && sel.seccion === x.id && "es-actual", conError({ criterio: k.id, seccion: x.id }) && "con-error")} onClick={() => elegir({ seccion: x.id, criterio: k.id })}>
                          <span>{k.texto || "Criterio sin texto"}{k.critico && <span className="etiqueta etiqueta--critico">Crítico</span>}</span>
                          <span className="criterio__peso">{pesoTotal(p, x, k)}</span></button></li>
                      ))}</ul>
                      <Boton tipo="enlace" icono={Plus} onClick={() => { const id = idDesde("criterio", ficha.secciones.flatMap((y) => y.criterios.map((z) => z.id))); editar((f) => { seccionDe(f, x.id).criterios.push({ id, columna: "", texto: "", peso: 1, critico: false, clase: "opciones", opciones: [{ valor: "si", rotulo: "Sí", puntos: 100 }, { valor: "no", rotulo: "No", puntos: 0 }] }); }); elegir({ seccion: x.id, criterio: id }); }}>Añadir criterio</Boton>
                    </article>
                  ))}
                  <Boton icono={Plus} onClick={() => { const id = idDesde("seccion", ficha.secciones.map((y) => y.id)); editar((f) => { f.secciones.push({ id, parte: p.id, nombre: "", peso: 0, tipos: tipo ? [tipo] : [], criterios: [] }); }); elegir({ seccion: id }); }}>Añadir sección</Boton>
                </div>
              );
            })}
          </section>

          <section className="grupo" data-ayuda="niveles">
            <h2>Resultados</h2>
            <div className="niveles">{ficha.niveles.map((n, i) => (
              <div key={n.id} className="nivel"><Campo rotulo="Nombre"><input type="text" value={n.nombre} onChange={(e) => editar((f) => { f.niveles[i].nombre = e.target.value; })} /></Campo>
                <Campo rotulo="Desde"><CampoNumero valor={n.desde} readOnly={i === ficha.niveles.length - 1} alCambiar={(x) => editar((f) => { f.niveles[i].desde = x; })} /></Campo>
                {ficha.niveles.length > 2 && i < ficha.niveles.length - 1 && <button type="button" className="boton boton--icono" aria-label={`Quitar ${n.nombre}`} title="Quitar" onClick={() => editar((f) => { f.niveles.splice(i, 1); }, "Resultado retirado de la ficha")}><Trash2 size={16} aria-hidden /></button>}</div>
            ))}</div>
            {ficha.niveles.length < 4 && <Boton icono={Plus} onClick={() => editar((f) => { const n = f.niveles, a = n.at(-2).desde ?? 0; n.splice(-1, 0, { id: idDesde("nivel", n.map((x) => x.id)), nombre: "", desde: redondear(a / 2, 0) }); })}>Añadir resultado</Boton>}
            <p className="apagado">Un criterio crítico incumplido y una evaluación incompleta tienen su propio resultado, sin importar el puntaje.</p>
          </section>

          <Concordancia ficha={ficha} prueba={trabajo.prueba} columnas={trabajo.columnas} elegir={elegir} />

          <details className="grupo"><summary>Columnas de identificación y listas</summary>
            <div className="rejilla">{[["region", "Nombre del lugar", "Por ejemplo, Distrito"], ["tipo", "Nombre del tipo", "Por ejemplo, Tipo de escuela"]].map(([k, n, nota]) => <Campo key={k} rotulo={n} nota={nota}><input type="text" value={ficha.nombres?.[k] ?? nombresDe(ficha)[k]} onChange={(e) => editar((f) => { f.nombres = { ...f.nombres, [k]: e.target.value }; })} /></Campo>)}</div>
            <div className="rejilla">{camposDe(ficha).map((k) => <Campo key={k.id} rotulo={k.nombre} nota={k.obligatorio ? null : "Opcional"}><input type="text" spellCheck="false" value={ficha.campos[k.id] ?? ""} onChange={(e) => editar((f) => { f.campos[k.id] = e.target.value.trim(); })} /></Campo>)}</div>
            <Lista titulo={nombresDe(ficha).tipo} lista={ficha.catalogos.tipo} alCambiar={(g) => editar((f) => g(f.catalogos.tipo))} />
            <Lista titulo={nombresDe(ficha).region} lista={ficha.catalogos.region} alCambiar={(g) => editar((f) => g(f.catalogos.region))} />
          </details>
        </div>
        <Aplicar trabajo={trabajo} errores={errores} irA={(e) => e.seccion && elegir({ seccion: e.seccion, criterio: e.criterio })} />
      </div>
      {c ? <EditorCriterio key={c.id} ficha={ficha} s={s} c={c} errores={errores.filter((e) => e.criterio === c.id)} cerrar={() => elegir(null)} />
        : s && <EditorSeccion key={s.id} ficha={ficha} s={s} cerrar={() => elegir(null)} />}
    </div>
  );
}

const pesoTotal = (p, s, c) => {
  const base = suma(s.criterios, (x) => x.peso ?? 0);
  return c.peso === 0 ? "Solo alerta" : base && p.peso !== null && s.peso !== null ? `${decimal(((p.peso * s.peso) / 100) * ((c.peso ?? 0) / base), 2)} % del total` : "";
};

function Suma({ total, de }) {
  const bien = Math.abs(total - 100) < 0.005;
  return <span className={cx("suma", bien ? "suma--bien" : "suma--mal")}>{de && `${de}: `}{bien ? "Suman 100 %" : `Suman ${corto(total)} %, ${total < 100 ? "faltan" : "sobran"} ${corto(Math.abs(100 - total))}`}</span>;
}
function Sumas({ ficha, parte, tipo }) {
  const tipos = ficha.catalogos.tipo.filter((t) => !tipo || t.valor === tipo);
  const totales = tipos.map((t) => [t.rotulo, suma(ficha.secciones.filter((s) => s.parte === parte.id && aplicaA(s, t.valor)), (s) => s.peso ?? 0)]);
  if (new Set(totales.map((x) => x[1])).size <= 1) return <Suma total={totales[0]?.[1] ?? 0} />;
  return <span className="sumas">{totales.map(([r, n]) => <Suma key={r} de={r} total={n} />)}</span>;
}

function Lista({ titulo, lista, alCambiar }) {
  return (
    <fieldset className="catalogo"><legend>{titulo}</legend>
      {lista.map((x, i) => <div key={i} className="catalogo__fila"><input type="text" spellCheck="false" aria-label={`${titulo}, valor ${i + 1}`} value={x.valor} placeholder="Valor en Kobo" onChange={(e) => alCambiar((l) => { l[i].valor = e.target.value.trim(); })} /><input type="text" aria-label={`${titulo}, nombre ${i + 1}`} value={x.rotulo} placeholder="Nombre" onChange={(e) => alCambiar((l) => { l[i].rotulo = e.target.value; })} /><button type="button" className="boton boton--icono" aria-label={`Quitar ${x.rotulo}`} title="Quitar" onClick={() => alCambiar((l) => l.splice(i, 1))}><Trash2 size={16} aria-hidden /></button></div>)}
      <Boton tipo="enlace" icono={Plus} onClick={() => alCambiar((l) => l.push({ valor: "", rotulo: "" }))}>Añadir</Boton>
    </fieldset>
  );
}

function EditorSeccion({ ficha, s, cerrar }) {
  const ed = (g) => editar((f) => g(seccionDe(f, s.id)));
  return (
    <Panel id={s.id} titulo="Sección" detalle={contar(s.criterios.length, "criterio", "criterios")} alCerrar={cerrar}
      pie={<Boton icono={Trash2} onClick={() => { editar((f) => { f.secciones = f.secciones.filter((x) => x.id !== s.id); }, `Sección "${s.nombre || "sin nombre"}" retirada de la ficha`); cerrar(); }}>Quitar sección</Boton>}>
      <div className="formulario">
        <Campo rotulo="Nombre"><input type="text" value={s.nombre} onChange={(e) => ed((x) => { x.nombre = e.target.value; })} /></Campo>
        <Campo rotulo="Peso dentro de la parte"><CampoNumero valor={s.peso} unidad="%" alCambiar={(n) => ed((x) => { x.peso = n; })} /></Campo>
        <Campo rotulo="Parte"><select value={s.parte} onChange={(e) => ed((x) => { x.parte = e.target.value; })}>{ficha.partes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></Campo>
        <fieldset className="opciones"><legend>{nombresDe(ficha).tipo}: valores a los que se aplica</legend>{ficha.catalogos.tipo.map((t) => (
          <label key={t.valor} className="casilla"><input type="checkbox" checked={aplicaA(s, t.valor)} onChange={(e) => ed((x) => {
            const todos = ficha.catalogos.tipo.map((k) => k.valor), hoy = new Set(x.tipos.length ? x.tipos : todos);
            if (e.target.checked) hoy.add(t.valor); else hoy.delete(t.valor);
            if (hoy.size) x.tipos = hoy.size === todos.length ? [] : todos.filter((k) => hoy.has(k));
          })} />{t.rotulo}</label>))}</fieldset>
      </div>
    </Panel>
  );
}

function EditorCriterio({ ficha, s, c, errores, cerrar }) {
  const ed = (g) => editar((f) => { const x = seccionDe(f, s.id); g(x.criterios.find((k) => k.id === c.id), x); });
  const i = s.criterios.findIndex((k) => k.id === c.id);
  const mover = (d) => ed((x, sec) => { const [k] = sec.criterios.splice(i, 1); sec.criterios.splice(i + d, 0, k); });
  const num = c.clase === "numero", varias = c.clase === "varias", filas = num ? c.tramos : c.opciones, lista = num ? "tramos" : "opciones";
  return (
    <Panel id={c.id} titulo="Criterio" detalle={s.nombre} alCerrar={cerrar}
      pie={<><button type="button" className="boton boton--icono" aria-label="Subir" title="Subir" disabled={!i} onClick={() => mover(-1)}><ArrowUp size={16} aria-hidden /></button><button type="button" className="boton boton--icono" aria-label="Bajar" title="Bajar" disabled={i === s.criterios.length - 1} onClick={() => mover(1)}><ArrowDown size={16} aria-hidden /></button>
        <Boton icono={Trash2} onClick={() => { ed((x, sec) => { sec.criterios = sec.criterios.filter((k) => k.id !== c.id); }); avisar("Criterio retirado de la ficha. Con Descartar se recupera"); cerrar(); }}>Quitar criterio</Boton></>}>
      <div className="formulario">
        {errores.length > 0 && <ul className="errores-ficha">{errores.map((e) => <li key={e.texto}>{e.texto}</li>)}</ul>}
        <Campo rotulo="Pregunta"><textarea rows={2} value={c.texto} onChange={(e) => ed((x) => { x.texto = e.target.value; })} /></Campo>
        <Campo rotulo="Ayuda para quien evalúa" nota="Va en el formulario de Kobo, en la ficha para llenar a mano y en el manual."><textarea rows={2} value={c.ayuda ?? ""} onChange={(e) => ed((x) => { if (e.target.value) x.ayuda = e.target.value; else delete x.ayuda; })} /></Campo>
        <Campo rotulo="Columna en el archivo de Kobo"><input type="text" spellCheck="false" value={c.columna} onChange={(e) => ed((x) => { x.columna = e.target.value.trim(); })} /></Campo>
        <div className="dos"><Campo rotulo="Peso frente a los demás criterios" nota="Con 0, el criterio solo alerta."><CampoNumero valor={c.peso} alCambiar={(n) => ed((x) => { x.peso = n; })} /></Campo>
          <Campo rotulo="Respuesta"><select value={c.clase} onChange={(e) => ed((x) => {
            const antes = x.clase; x.clase = e.target.value;
            if (x.clase === "numero") { delete x.opciones; Object.assign(x, { minimo: 0, maximo: 10, unidad: "", tramos: [{ desde: 0, puntos: 0 }, { desde: 5, puntos: 100 }] }); }
            else if (x.clase === "varias") { for (const k of ["minimo", "maximo", "unidad", "tramos"]) delete x[k]; x.opciones = repartirPuntos(antes === "opciones" && x.opciones.length > 2 ? x.opciones : [["opcion_1", "Opción 1"], ["opcion_2", "Opción 2"], ["ninguna", "Ninguna"]].map(([valor, rotulo]) => ({ valor, rotulo }))); }
            else if (antes === "varias") x.opciones = proponerPuntos(x.opciones);
            else { for (const k of ["minimo", "maximo", "unidad", "tramos"]) delete x[k]; x.opciones = [{ valor: "si", rotulo: "Sí", puntos: 100 }, { valor: "no", rotulo: "No", puntos: 0 }]; }
          })}><option value="opciones">Una opción</option><option value="varias">Varias opciones</option><option value="numero">Número</option></select></Campo></div>
        <label className="casilla"><input type="checkbox" checked={c.critico} onChange={(e) => ed((x) => { x.critico = e.target.checked; if (!x.critico) for (const o of x[lista]) delete o.falla; })} />Criterio crítico: incumplirlo define el resultado</label>
        {num && <div className="tres"><Campo rotulo="Mínimo"><CampoNumero valor={c.minimo} alCambiar={(n) => ed((x) => { x.minimo = n; if (x.tramos[0]) x.tramos[0].desde = n; })} /></Campo><Campo rotulo="Máximo"><CampoNumero valor={c.maximo} alCambiar={(n) => ed((x) => { x.maximo = n; })} /></Campo><Campo rotulo="Unidad"><input type="text" value={c.unidad} onChange={(e) => ed((x) => { x.unidad = e.target.value; })} /></Campo></div>}
        <table className="puntos"><caption>{num ? "Puntos por tramo" : "Puntos por opción"}</caption>
          <thead><tr><th>{num ? "Desde" : "Valor en Kobo"}</th>{!num && <th>Nombre</th>}<th>Puntos</th>{c.critico && <th>Incumple</th>}{varias && <th>No se combina</th>}<th><span className="oculto">Quitar</span></th></tr></thead>
          <tbody>{filas.map((o, j) => (
            <tr key={j}>
              {num ? <td><CampoNumero aria-label={`Desde, tramo ${j + 1}`} valor={o.desde} readOnly={!j} alCambiar={(n) => ed((x) => { x.tramos[j].desde = n; })} /></td>
                : <><td><input type="text" spellCheck="false" aria-label={`Valor, opción ${j + 1}`} value={o.valor} onChange={(e) => ed((x) => { x.opciones[j].valor = e.target.value.trim(); })} /></td><td><input type="text" aria-label={`Nombre, opción ${j + 1}`} value={o.rotulo} onChange={(e) => ed((x) => { x.opciones[j].rotulo = e.target.value; })} /></td></>}
              <td>{o.noAplica ? <button type="button" className="boton boton--compacto" title="Volver a dar puntos" onClick={() => ed((x) => { delete x.opciones[j].noAplica; x.opciones[j].puntos = 0; })}>Fuera del cálculo</button> : <CampoNumero aria-label={`Puntos, fila ${j + 1}`} valor={o.puntos} alCambiar={(n) => ed((x) => { x[lista][j].puntos = n; })} />}</td>
              {c.critico && <td className="centro">{!o.noAplica && <input type="checkbox" aria-label={`${o.rotulo ?? `Desde ${o.desde}`} incumple`} checked={Boolean(o.falla)} onChange={(e) => ed((x) => { if (e.target.checked) x[lista][j].falla = true; else delete x[lista][j].falla; })} />}</td>}
              {varias && <td className="centro">{!o.noAplica && <input type="checkbox" aria-label={`${o.rotulo} no se combina`} checked={Boolean(o.sola)} onChange={(e) => ed((x) => { if (e.target.checked) x.opciones[j].sola = true; else delete x.opciones[j].sola; })} />}</td>}
              <td><button type="button" className="boton boton--icono" aria-label={`Quitar fila ${j + 1}`} title="Quitar" disabled={filas.length < 2 || (num && !j)} onClick={() => ed((x) => { x[lista].splice(j, 1); })}><Trash2 size={16} aria-hidden /></button></td>
            </tr>
          ))}</tbody></table>
        {varias && <p className="apagado">Se suman los puntos de las opciones marcadas, hasta 100. Juntas suman {corto(suma(c.opciones.filter((o) => !o.noAplica && !o.sola), (o) => Number(o.puntos) || 0))}.</p>}
        <div className="botones"><Boton tipo="enlace" icono={Plus} onClick={() => ed((x) => { if (num) x.tramos.push({ desde: (x.tramos.at(-1).desde ?? 0) + 1, puntos: 100 }); else x.opciones.push({ valor: "", rotulo: "", puntos: 0 }); })}>{num ? "Añadir tramo" : "Añadir opción"}</Boton>
          {!num && !c.opciones.some((o) => o.noAplica) && <Boton tipo="enlace" icono={Plus} onClick={() => ed((x) => { x.opciones.push({ valor: "no_aplica", rotulo: "No aplica", noAplica: true }); })}>Añadir "No aplica"</Boton>}</div>
      </div>
    </Panel>
  );
}

function Aplicar({ trabajo, errores, irA }) {
  const { borrador, ficha } = trabajo;
  const [ver, abrir] = useState(false);
  const efecto = useMemo(() => {
    if (!borrador || errores.length) return null;
    const actual = calcular(trabajo).productores;
    const nuevo = procesar(borrador, trabajo, hoyIso()).productores;
    const columnas = [...new Set(trabajo.registros.flatMap((r) => Object.keys(r.valores)))];
    return { ...impacto(actual, nuevo, ficha, borrador), faltan: trabajo.registros.length ? columnasQueFaltan(borrador, columnas) : [] };
  }, [borrador, errores, trabajo]);
  return (
    <div className={cx("aplicar", !borrador && "oculto")} data-ayuda={borrador ? "aplicar" : undefined}>
      <div className="aplicar__texto" role="status">
        {!borrador ? null
          : errores.length ? <><p><b>{contar(errores.length, "error impide", "errores impiden")} aplicar los cambios</b></p><ul>{errores.slice(0, 3).map((e, i) => <li key={i}>{e.seccion ? <button type="button" className="boton boton--enlace" onClick={() => irA(e)}>{e.texto}</button> : e.texto}</li>)}{errores.length > 3 && <li>y {errores.length - 3} más</li>}</ul></>
            : <><p><b>{efecto.cambios.length ? `${contar(efecto.cambios.length, "evaluación cambia", "evaluaciones cambian")} de resultado` : "Ninguna evaluación cambia de resultado"}</b>, de {efecto.total}. {efecto.puntaje ? `${contar(efecto.puntaje, "cambia", "cambian")} de puntaje.` : ""} {efecto.cambios.length > 0 && <button type="button" className="boton boton--enlace" aria-expanded={ver} onClick={() => abrir(!ver)}>{ver ? "Ocultar" : "Ver cuáles"}</button>}</p>
              {efecto.faltan.length > 0 && <p>Los registros cargados no tienen {efecto.faltan.length === 1 ? "la columna" : "las columnas"} {efecto.faltan.slice(0, 4).join(", ")}{efecto.faltan.length > 4 && ` y ${efecto.faltan.length - 4} más`}. Después de aplicar, vuelve a cargar el archivo de Kobo.</p>}
              {ver && <ul className="aplicar__cambios">{efecto.cambios.map((x) => <li key={x.id}><b>{x.nombre}</b> pasa de "{x.antes}" a "{x.despues}"{x.puntajeAntes !== null && x.puntajeDespues !== null && x.puntajeAntes !== x.puntajeDespues && `, de ${decimal(x.puntajeAntes)} a ${decimal(x.puntajeDespues)}`}</li>)}</ul>}</>}
      </div>
      {borrador && <div className="aplicar__botones">
        <Boton onClick={() => cambiar({ borrador: null }, "Cambios descartados")}>Descartar</Boton>
        <Boton tipo="principal" icono={Check} disabled={errores.length > 0} title={errores.length ? "Hay errores por corregir" : undefined} onClick={() => { abrir(false); cambiar((t) => ({ ficha: { ...t.borrador, version: t.ficha.version + 1 }, borrador: null }), "Cambios aplicados"); }}>Aplicar</Boton>
      </div>}
    </div>
  );
}
