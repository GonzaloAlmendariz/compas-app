// Archivos que se sueltan en cualquier lugar de la ventana. La pantalla abierta los recibe si sabe leerlos. Si no, se abre la que carga archivos.
import { FileUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TIPO_CIFRADO, TIPO_ESTUDIO } from "../datos/cifrado.js";

const reciben = {}; let esperan = null;
/** La pantalla que lee archivos se anota aquí mientras está abierta. que: "fuente" o "estudio". */
export function useSoltados(abrir, que = "fuente") {
  const ultimo = useRef(abrir); ultimo.current = abrir;
  useEffect(() => {
    const f = (l) => ultimo.current(l); reciben[que] = f;
    if (esperan?.que === que) { const { l } = esperan; esperan = null; f(l); }
    return () => { if (reciben[que] === f) delete reciben[que]; };
  }, []);
}
/** Un archivo de estudio dice qué es en sus primeras letras. Una entrega también es .json y se carga como fuente.
    Con contraseña no se sabe qué hay dentro: vale el caso que está abierto, estudio o evaluación con ficha. */
export const esDeEstudio = async (f, enFicha = false) => {
  if (/\.compas$/i.test(f.name)) return true; if (!/\.json$/i.test(f.name)) return false;
  const inicio = await f.slice(0, 300).text(); return [TIPO_ESTUDIO, ...(enFicha ? [] : [TIPO_CIFRADO])].some((t) => inicio.includes(`"${t}"`));
};

const trae = (x) => [...(x.dataTransfer?.types ?? [])].includes("Files");
/** @param ir abre la pantalla que recibe "fuente" o "estudio" */
export function Soltados({ ir, texto, enFicha }) {
  const [encima, poner] = useState(false), hacer = useRef(ir), ficha = useRef(enFicha); hacer.current = ir; ficha.current = enFicha;
  useEffect(() => {
    let hondo = 0; const fin = () => { hondo = 0; poner(false); };
    const entra = (x) => { if (!trae(x) || document.querySelector("dialog[open]")) return; hondo += 1; poner(true); }, sale = (x) => { if (trae(x) && (hondo = Math.max(0, hondo - 1)) === 0) poner(false); };
    const sobre = (x) => { if (trae(x)) x.preventDefault(); }; // sin esto, la ventana abriría el archivo y se perdería la pantalla
    const suelta = async (x) => {
      const propio = x.defaultPrevented; fin(); if (!trae(x)) return; x.preventDefault(); if (propio || document.querySelector("dialog[open]")) return;
      const l = [...x.dataTransfer.files]; if (!l.length) return;
      const que = l.length === 1 && await esDeEstudio(l[0], ficha.current) ? "estudio" : "fuente";
      if (que === "estudio" && globalThis.compasAbrirArchivo) return globalThis.compasAbrirArchivo(l[0]);
      if (reciben[que]) reciben[que](l); else { esperan = { que, l }; hacer.current(que); }
    };
    addEventListener("dragenter", entra); addEventListener("dragleave", sale); addEventListener("dragover", sobre); addEventListener("drop", suelta);
    return () => { removeEventListener("dragenter", entra); removeEventListener("dragleave", sale); removeEventListener("dragover", sobre); removeEventListener("drop", suelta); };
  }, []);
  return encima ? <div className="soltar-aqui" aria-hidden><p><FileUp size={20} />{texto}</p></div> : null;
}
