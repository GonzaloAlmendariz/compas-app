import { ClipboardList, Redo2, Rows3, Share2, TextCursorInput, Undo2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { idDesde } from "../../src/dominio/util.js";
import { EJEMPLO } from "./ejemplo.js";
import { Formulario } from "./formulario.jsx";
import { conectar, posiblesSaltos, variable } from "./modelo.js";
import { EditorIndicador, EditorVariable } from "./partes.jsx";
import { Boton, Segmentado } from "./piezas.jsx";
import { Mapa, Matriz, VistaFrase } from "./vistas.jsx";
import { Nombre } from "./nombre.jsx";

const VISTAS = [{ id: "mapa", nombre: "Mapa", icono: Share2 }, { id: "frase", nombre: "Frase", icono: TextCursorInput }, { id: "matriz", nombre: "Matriz", icono: Rows3 }];
const RUTAS = [...VISTAS.map((v) => v.id), "formulario"], CLAVE = "compas-constructor-1", leerRuta = () => (RUTAS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "mapa");
const guardado = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) ?? EJEMPLO; } catch { return EJEMPLO; } };

function App() {
  const [h, ponerH] = useState(() => ({ antes: [], e: guardado(), luego: [], junto: null })), [ruta, irA] = useState(leerRuta), [sel, elegirSel] = useState(null), [abrir, ponerAbrir] = useState(null), [aviso, ponerAviso] = useState(null), [hoja, verHoja] = useState(false), ultima = useRef("mapa");
  const e = h.e;
  useEffect(() => { const f = () => irA(leerRuta()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  useEffect(() => { try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch { /* sin almacenamiento, el trabajo dura lo que la pestaña */ } }, [e]);
  useEffect(() => { if (ruta !== "formulario") ultima.current = ruta; document.title = `${ruta === "formulario" ? "Formulario" : VISTAS.find((v) => v.id === ruta).nombre}, constructor de Compás`; }, [ruta]);
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => ponerAviso(null), 10000); return () => clearTimeout(t); }, [aviso]);
  const ir = (r) => { if (r === ruta) return; if (r === "formulario" && sel?.tipo === "i") elegirSel(null); verHoja(false); location.hash = r; irA(r); };
  // Lo que se escribe seguido en un mismo campo se deshace de una vez
  const cambiar = useCallback((f, texto, junto = null) => { ponerH((x) => { const n = f(x.e); return n === x.e ? x : { antes: junto && x.junto === junto ? x.antes : [...x.antes.slice(-60), x.e], e: n, luego: [], junto }; }); if (texto) ponerAviso({ texto, deshacer: true }); }, []);
  const deshacer = () => { ponerAviso(null); ponerH((x) => (x.antes.length ? { antes: x.antes.slice(0, -1), e: x.antes.at(-1), luego: [x.e, ...x.luego], junto: null } : x)); };
  const rehacer = () => ponerH((x) => (x.luego.length ? { antes: [...x.antes, x.e], e: x.luego[0], luego: x.luego.slice(1), junto: null } : x));
  useEffect(() => {
    const f = (k) => { if (k.key === "Escape" && !k.defaultPrevented) { verHoja(false); return; } if (!(k.metaKey || k.ctrlKey) || k.key.toLowerCase() !== "z") return; k.preventDefault(); k.shiftKey ? rehacer() : deshacer(); };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  }, []);
  const elegir = (s, sinHoja) => { elegirSel(s); verHoja(Boolean(s) && !sinHoja); };
  const enIndicador = (id, f, texto, junto) => cambiar((x) => ({ ...x, indicadores: x.indicadores.map((i) => (i.id === id ? f(i) : i)) }), texto, junto);
  const avisar = (texto) => ponerAviso({ texto });
  const a = {
    abrir, yaAbierta: useCallback(() => ponerAbrir(null), []), elegir, cambiar, avisar,
    indicador: (id, c, junto) => enIndicador(id, (i) => ({ ...i, ...c }), "", junto),
    condicion: (id, en, c) => enIndicador(id, (i) => ({ ...i, [en]: i[en].map((x) => (x.id === c.id ? c : x)) }), "", `c:${c.id}`),
    quitar: (id, en, c) => enIndicador(id, (i) => ({ ...i, [en]: i[en].filter((x) => x.id !== c) }), "Variable quitada del indicador"),
    variable: (id, c, junto) => cambiar((x) => ({ ...x, variables: x.variables.map((v) => (v.id === id ? { ...v, ...c } : v)) }), "", junto),
    conectar: (v, id, lugar, donde) => { const r = conectar(e, e.indicadores.find((i) => i.id === id), v, lugar); if (r.motivo) return avisar(`${r.motivo}.`); enIndicador(id, () => r.indicador); if (donde !== "mapa") elegir({ tipo: "i", id }, true); else elegirSel(null); if (r.condicion) ponerAbrir(`${donde}:${r.condicion}`); },
    /** Soltar una variable sobre otra: la segunda se pregunta según la primera. */
    saltar: (destino, origen) => { const o = variable(e, origen); if (o.clase !== "opciones") return avisar(`Solo una pregunta de una opción puede abrir otra. "${o.nombre}" no lo es.`); if (!posiblesSaltos(e, destino).includes(o)) return avisar(`"${o.nombre}" va después en el formulario y no puede decidir si se hace una pregunta anterior.`); cambiar((x) => ({ ...x, variables: x.variables.map((v) => (v.id === destino ? { ...v, si: { v: origen, vals: v.si?.v === origen ? v.si.vals : [] } } : v)) }), `"${variable(e, destino).nombre}" depende de "${o.nombre}". Falta elegir la respuesta`); elegir({ tipo: "v", id: destino }); },
    nuevoIndicador: () => { const id = idDesde("i_indicador", e.indicadores.map((i) => i.id)); cambiar((x) => ({ ...x, indicadores: [...x.indicadores, { id, nombre: "", tipo: "porcentaje", une: "todas", cond: [], base: [], num: null, den: null }] })); elegir({ tipo: "i", id }, ruta !== "mapa"); },
    retirarIndicador: (i) => { elegir(null); cambiar((x) => ({ ...x, indicadores: x.indicadores.filter((y) => y.id !== i.id) }), `"${i.nombre || "Indicador sin nombre"}" retirado`); },
    nuevaVariable: (clase) => {
      const n = e.variables.filter((v) => v.clase === "entero");
      if (clase === "calculada" && !n.length) return avisar("Una variable calculada necesita al menos una pregunta numérica.");
      const id = idDesde("h_variable", e.variables.map((v) => v.id)), base = { id, nombre: "Variable nueva", clase, pregunta: "", ayuda: "" };
      cambiar((x) => ({ ...x, variables: [...x.variables, clase === "opciones" ? { ...base, opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] } : clase === "entero" ? { ...base, minimo: 0, maximo: 100, unidad: "" } : { ...base, a: n[0].id, op: "div", b: (n[1] ?? n[0]).id, unidad: "" }] }));
      elegir({ tipo: "v", id });
    },
  };
  const i = sel?.tipo === "i" && e.indicadores.find((x) => x.id === sel.id), v = sel?.tipo === "v" && variable(e, sel.id), actual = i || v ? sel : null;
  const enForm = ruta === "formulario", conPanel = !enForm && (ruta !== "frase" || v), Vista = { mapa: Mapa, frase: VistaFrase, matriz: Matriz, formulario: Formulario }[ruta];
  return <>
    <header className="cabecera"><span className="cabecera__marca"><Nombre /></span><h1>Constructor</h1>
      <Segmentado rotulo="Parte del constructor" opciones={[{ id: "x", nombre: "Indicadores", icono: Share2 }, { id: "formulario", nombre: "Formulario", icono: ClipboardList }]} valor={enForm ? "formulario" : "x"} alElegir={(x) => ir(x === "x" ? ultima.current : x)} />
      <div className="cabecera__fin"><Boton tipo="icono" aria-label="Deshacer" motivo={h.antes.length ? "" : "No hay cambios que deshacer"} onClick={deshacer}><Undo2 size={18} aria-hidden /></Boton><Boton tipo="icono" aria-label="Rehacer" motivo={h.luego.length ? "" : "No hay cambios que rehacer"} onClick={rehacer}><Redo2 size={18} aria-hidden /></Boton></div></header>
    <div className="comparacion"><span>{enForm ? "El formulario es el mismo en las tres opciones" : "Opciones para comparar"}</span>{!enForm && <Segmentado rotulo="Opción" opciones={VISTAS} valor={ruta} alElegir={ir} />}<small>Datos inventados</small><Boton tipo="enlace" onClick={() => { elegir(null); cambiar(() => EJEMPLO, "Ejemplo restaurado"); }}>Restaurar ejemplo</Boton></div>
    <main className={conPanel ? "con-panel" : ""}>
      <Vista e={e} sel={actual} acciones={a} />
      {conPanel && <aside className={`panel ${hoja && actual ? "panel--abierto" : ""}`} aria-label="Detalle"><button type="button" className="boton boton--icono panel__cerrar" aria-label="Cerrar detalle" onClick={() => verHoja(false)}><X size={18} aria-hidden /></button>
        {i ? <EditorIndicador key={i.id} e={e} i={i} acciones={a} /> : v ? <EditorVariable key={v.id} e={e} v={v} acciones={a} /> : <Leyenda ruta={ruta} />}</aside>}
    </main>
    <div className="avisos" role="status">{aviso && <div className="aviso"><span>{aviso.texto}</span>{aviso.deshacer && <button type="button" onClick={deshacer}>Deshacer</button>}</div>}</div>
  </>;
}
function Leyenda({ ruta }) {
  return <div className="editor leyenda"><h2>{ruta === "mapa" ? "Lectura del mapa" : "Lectura de la matriz"}</h2>
    {ruta === "mapa" ? <dl><div><dt><svg viewBox="0 0 40 12" aria-hidden><path d="M2 6H38" /></svg></dt><dd>La variable suma al indicador o se calcula en él</dd></div><div><dt><svg viewBox="0 0 40 12" aria-hidden><path className="base" d="M2 6H38" /></svg></dt><dd>La variable limita la base del indicador</dd></div><div><dt><svg viewBox="0 0 40 12" aria-hidden><path className="interna" d="M2 6H38" /></svg></dt><dd>Una variable depende de otra: por una condición o por un cálculo</dd></div></dl> : null}
    <p>{ruta === "mapa" ? "Arrastra el punto de una variable hasta un indicador para unirlos. Sobre otra variable, define cuándo se pregunta." : "Cada fila es una pregunta y cada columna, un indicador. Pulsa una celda para definir qué hace la variable en él."}</p><p>Elige un indicador para ver su cuenta y su resultado.</p></div>;
}
createRoot(document.getElementById("app")).render(<App />);
