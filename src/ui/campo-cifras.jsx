import { useMemo, useRef } from "react";
import { avisosDeCifras, comoCita } from "../dominio/citas.js";
import { Campo } from "./piezas.jsx";

/** Texto del equipo que puede llevar cifras del informe. citas: [{ grupo, nombre, valor }]. Sin citas es un campo de texto común. */
export function CampoConCifras({ rotulo, valor, alCambiar, filas = 3, citas = [], cifras = [], nota }) {
  const caja = useRef(null), avisos = useMemo(() => (valor && citas.length ? avisosDeCifras(valor, citas, cifras) : []), [valor, citas, cifras]), grupos = [...new Set(citas.map((c) => c.grupo))];
  const poner = (nombre) => {
    const t = caja.current, [a, b] = [t.selectionStart ?? valor.length, t.selectionEnd ?? valor.length], x = comoCita(nombre), antes = valor.slice(0, a), junta = antes && !/[\s(]$/.test(antes) ? " " : "";
    alCambiar(antes + junta + x + valor.slice(b)); t.focus(); const fin = a + junta.length + x.length; setTimeout(() => t.setSelectionRange(fin, fin));
  };
  return (
    <div className="campo-cifras">
      <Campo rotulo={rotulo} nota={[nota, ...avisos].filter(Boolean).join(" ") || undefined}><textarea ref={caja} rows={filas} value={valor} onChange={(x) => alCambiar(x.target.value)} /></Campo>
      {citas.length > 0 && <select aria-label={`Insertar cifra u oración en ${rotulo}`} value="" onChange={(x) => poner(x.target.value)}><option value="">Insertar cifra u oración</option>
        {grupos.map((g) => <optgroup key={g} label={g}>{citas.filter((c) => c.grupo === g).map((c) => <option key={c.nombre} value={c.nombre}>{c.oracion ? c.corto : `${c.corto}, ${c.valor}`}</option>)}</optgroup>)}</select>}
    </div>
  );
}
