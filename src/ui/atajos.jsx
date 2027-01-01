// Teclado de la app: ir a una pantalla, recorrer una lista con las flechas y la lista de atajos.
import { useEffect } from "react";
import { Boton, Dialogo } from "./piezas.jsx";

export const MAC = /Mac|iPhone|iPad/.test(navigator.platform ?? "");
// En un navegador, Ctrl con un número cambia de pestaña. Dentro del programa queda libre
const PROGRAMA = Boolean(globalThis.compasEscritorio), MANDO = MAC ? "⌘" : "Ctrl";
export const TECLA_IR = PROGRAMA ? MANDO : MAC ? "⌥" : "Alt";
/** En una Mac, las teclas F son del sistema: la lista se abre con "?" */
export const TECLA_ATAJOS = MAC ? "?" : "F1";
const ESCRIBE = "textarea, select, [contenteditable=true], input:not([type=checkbox], [type=radio], [type=button])";
export const escribiendo = (x) => Boolean(x.target.closest?.(ESCRIBE));
export const hayEncima = () => Boolean(document.querySelector("dialog[open], .globo, .contextual"));

/** El destino al que lleva una combinación, o null. Solo cuenta con una tecla de mando y sin Mayús. */
export function destinoDeTecla(x, destinos) {
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(x.code ?? "")?.[1]; if (!n || x.shiftKey) return null;
  const mando = (x.ctrlKey || x.metaKey) && !x.altKey && !(x.ctrlKey && x.metaKey), alt = x.altKey && !x.ctrlKey && !x.metaKey && !escribiendo(x);
  return mando || alt ? destinos.find((d) => String(d.tecla) === n) ?? null : null;
}

/** Con el foco en un elemento de una lista, las flechas pasan al de al lado. La lista dice cuáles son en data-flechas. */
export function moverConFlechas(x) {
  const paso = { ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity }[x.key];
  if (!paso || x.defaultPrevented || x.altKey || x.ctrlKey || x.metaKey || x.shiftKey || escribiendo(x) || x.target.matches?.("input")) return false;
  const lista = x.target.closest?.("[data-flechas]"); if (!lista) return false;
  const l = [...lista.querySelectorAll(lista.dataset.flechas)].filter((y) => !y.disabled), k = l.findIndex((y) => y === x.target || (y.matches("[data-pendiente]") && y.contains(x.target)));
  if (k < 0) return false;
  const y = l[Math.max(0, Math.min(l.length - 1, k + paso))]; x.preventDefault();
  if (y !== l[k]) { y.focus(); if (lista.dataset.alPasar === "abrir") y.click(); }
  return true;
}

export function useTeclado({ destinos, ir, verAtajos }) {
  useEffect(() => {
    const f = (x) => {
      if (document.querySelector("dialog[open]")) return;
      const d = destinoDeTecla(x, destinos); if (d) { x.preventDefault(); return ir(d.vista, d.elemento); }
      if (x.key === "F1" || (x.key === "?" && !escribiendo(x))) { x.preventDefault(); return verAtajos(); }
      moverConFlechas(x);
    };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  });
}

const GENERALES = [["Buscar", `${MANDO} K`], ["Deshacer", `${MANDO} Z`], ["Lista de atajos", TECLA_ATAJOS], ["Cerrar un panel o un menú", "Esc"]];
const DEL_PROGRAMA = [["Estudio nuevo", `${MANDO} N`], ["Abrir un estudio", `${MANDO} O`], ["Guardar", `${MANDO} S`]];
const LISTAS = [["Pasar al anterior o al siguiente", "↑ ↓"], ["Abrir", "Enter"], ["Acciones del elemento", MAC ? "Clic derecho" : "Clic derecho o Mayús F10"]];
const PREGUNTAS = [["Otra pregunta igual, debajo", `${MANDO} Enter`], ["Subir o bajar la pregunta", `${MAC ? "⌥" : "Alt"} ↑ ↓`], ["Pasar a la respuesta", "Enter"]];
const MAPAS = [["Mover la vista", "↑ ↓ ← →"], ["Acercar o alejar", "+ −"], ["Ver todo", "F"], ["Tamaño real", "0"], ["Contraer o expandir condiciones", "C E"], ["Quitar una condición", MAC ? "⌫" : "Supr"]];
const Grupo = ({ titulo, l }) => <section><h3>{titulo}</h3><dl className="atajos">{l.map(([que, t]) => <div key={que}><dd>{que}</dd><dt><kbd>{t}</kbd></dt></div>)}</dl></section>;
export function ListaDeAtajos({ destinos, conPreguntas, cerrar }) {
  return <Dialogo titulo="Atajos de teclado" clase="dialogo--atajos" alCerrar={cerrar} acciones={<Boton onClick={cerrar}>Cerrar</Boton>}><div className="atajos__grupos">
    <div><Grupo titulo="Pantallas" l={destinos.filter((d) => d.tecla).map((d) => [d.nombre, `${TECLA_IR} ${d.tecla}`])} />{conPreguntas && <Grupo titulo="Mapas" l={MAPAS} />}</div>
    <div><Grupo titulo="General" l={PROGRAMA ? [...DEL_PROGRAMA, ...GENERALES] : GENERALES} /><Grupo titulo="Listas y tablas" l={LISTAS} />{conPreguntas && <Grupo titulo="Preguntas" l={PREGUNTAS} />}</div>
  </div></Dialogo>;
}
