// La presentación a pantalla completa, con las mismas láminas del archivo de PowerPoint.
import { ChevronLeft, ChevronRight, Presentation, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { laminasDe } from "../../datos/pptx.js";
import { idiomaDelInforme, paraInforme } from "../../dominio/medicion/idiomas-informe.js";
import { conTextos, informe, partesFuera } from "../../dominio/medicion/informe.js";
import { ordenar } from "../../dominio/medicion/ordenar.js";
import { hoyIso } from "../../textos/formatos.js";
import { Boton, cx } from "../../ui/piezas.jsx";
import { EnIngles } from "./ingles.jsx";
import { Lamina } from "./vista-informe.jsx";

function Pantalla({ estudio: e, orden, propia, cerrar }) {
  const marco = useRef(null), [k, poner] = useState(0), [quieto, aquietar] = useState(false);
  const { M, traducir, hechas } = useMemo(() => { if (propia) { const x = propia(hoyIso()); return { M: x.M, hechas: x.laminas }; } const en = idiomaDelInforme(e) === "en", P = en && paraInforme(e), x = P ? P.estudio : e, hoy = hoyIso(); return { M: conTextos(informe(x, P ? ordenar(x) : orden, hoy, partesFuera(e, "presentacion")), x), traducir: P ? P.traducir : undefined }; }, [e, orden]);
  const laminas = useMemo(() => hechas ?? laminasDe(M, hoyIso()), [M, hechas]), n = laminas.length, ir = (d) => poner((x) => Math.max(0, Math.min(n - 1, x + d)));
  useEffect(() => {
    const d = marco.current; d.showModal(); d.focus(); /* sin un botón resaltado sobre la lámina */ let completa = false; d.requestFullscreen?.().then(() => { completa = true; }).catch(() => {}); // si no se permite, ocupa la ventana
    const f = () => { if (completa && !document.fullscreenElement) cerrar(); }; document.addEventListener("fullscreenchange", f);
    return () => { document.removeEventListener("fullscreenchange", f); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); d.close(); };
  }, []);
  // Los controles se retiran a los tres segundos sin mover el cursor ni usar el teclado
  useEffect(() => { const d = marco.current; let t; const f = () => { aquietar(false); clearTimeout(t); t = setTimeout(() => aquietar(true), 3000); }; f(); for (const x of ["pointermove", "pointerdown", "keydown"]) d.addEventListener(x, f); return () => { clearTimeout(t); for (const x of ["pointermove", "pointerdown", "keydown"]) d.removeEventListener(x, f); }; }, []);
  const tecla = (x) => { const d = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Home: -n, End: n }[x.key] ?? (x.key === " " && x.target.tagName !== "BUTTON" ? 1 : 0); if (d) { x.preventDefault(); ir(d); } };
  return <dialog ref={marco} tabIndex={-1} className={cx("presentar", quieto && "presentar--quieto")} aria-label="Presentación" onKeyDown={tecla} onCancel={(x) => { x.preventDefault(); cerrar(); }}>
    <div className="presentar__lamina" onClick={() => ir(1)}><EnIngles key={k} traducir={traducir}><Lamina m={M} piezas={laminas[k]} n={k + 1} /></EnIngles></div>
    <div className="presentar__controles"><button type="button" aria-label="Lámina anterior" title="Lámina anterior" aria-disabled={!k} onClick={() => ir(-1)}><ChevronLeft size={20} aria-hidden /></button><span aria-live="polite">{k + 1} de {n}</span><button type="button" aria-label="Lámina siguiente" title="Lámina siguiente" aria-disabled={k === n - 1} onClick={() => ir(1)}><ChevronRight size={20} aria-hidden /></button><button type="button" aria-label="Terminar la presentación" title="Terminar (Esc)" onClick={cerrar}><X size={20} aria-hidden /></button></div>
  </dialog>;
}
/** Botón que presenta los resultados del estudio. tipo: el del botón. propia(hoy): otras láminas, como las de un tablero propio, { M, laminas }. */
export function Presentar({ estudio, orden, tipo, propia }) {
  const [abierta, abrir] = useState(false);
  return <><Boton tipo={tipo} icono={Presentation} onClick={() => abrir(true)}>Presentar</Boton>{abierta && <Pantalla estudio={estudio} orden={orden} propia={propia} cerrar={() => abrir(false)} />}</>;
}
