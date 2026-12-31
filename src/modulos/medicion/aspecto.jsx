import { ImagePlus, Undo2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { colorLegible, esColor, letraDe, LETRAS, urlDeLogo } from "../../datos/aspecto.js";
import { formatosUsados } from "../../datos/estudios.js";
import { cambiar as trocar, cambiarEstudio, useEstado } from "../../estado/tienda.js";
import { COLOR } from "../../datos/ooxml.js";
import { Boton, Campo, Plegable } from "../../ui/piezas.jsx";

const MAXIMO = 600; // px del lado mayor: se ve bien impreso y ocupa poco en el estudio
/** Lee una imagen del equipo y la guarda como PNG reducido. */
async function leerLogo(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const w = img.naturalWidth || MAXIMO, h = img.naturalHeight || MAXIMO, k = Math.min(1, MAXIMO / Math.max(w, h)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return { datos: c.toDataURL("image/png").split(",")[1], ancho: c.width, alto: c.height };
  } finally { URL.revokeObjectURL(url); }
}

/** Copia el color, el logo y las partes incluidas de otro informe ya hecho en este navegador. */
function OtroFormato({ deFicha }) {
  const { trabajo } = useEstado(), propio = deFicha ? trabajo.informeFicha : trabajo.estudio.informe, l = useMemo(() => formatosUsados(trabajo, propio), [trabajo.estudio, trabajo.informeFicha, deFicha]);
  // "Deshacer" conserva los informes, para no perder textos: aquí se guarda el formato que había
  const [previo, recordar] = useState(null), actual = { aspecto: propio?.aspecto, fuera: propio?.fuera }, poner = ({ aspecto, fuera }) => (deFicha ? trocar((t) => ({ informeFicha: { ...t.informeFicha, aspecto } })) : cambiarEstudio((x) => ({ informe: { ...x.informe, aspecto, fuera } })));
  return <>{l.length > 0 && <Campo rotulo="Usar el formato de otro informe" nota={deFicha ? "Copia el color, el logo y la letra." : "Copia el color, el logo, la letra y las partes incluidas. Los textos no cambian."}><select value="" onChange={(x) => { recordar(previo ?? actual); poner(l[x.target.value]); }}><option value="" disabled>Elegir</option>{l.map((f, i) => <option key={i} value={i}>{f.nombre}</option>)}</select></Campo>}
    {previo && <div className="botones"><Boton icono={Undo2} onClick={() => { poner(previo); recordar(null); }}>Volver al formato anterior</Boton></div>}</>;
}

/** Color y logo que llevan los informes. alCambiar recibe solo lo que cambia. */
export function Aspecto({ aspecto, conLogo, alCambiar: cambiar, deFicha = false }) {
  const entrada = useRef(null), [error, ponerError] = useState(""), propio = esColor(aspecto.color), ajustado = propio && `#${colorLegible(aspecto.color)}`.toLowerCase() !== aspecto.color.toLowerCase();
  const elegir = async (f) => { ponerError(""); try { cambiar({ logo: await leerLogo(f) }); } catch { ponerError(`${f.name}: no se pudo leer como imagen.`); } };
  return (
    <Plegable clase="informes__aspecto" titulo={conLogo ? "Color, logo y letra" : "Color"} estado={propio || (conLogo && (aspecto.logo || letraDe(aspecto) !== LETRAS[0])) ? "De la organización" : "De Compás"}>
      {deFicha && <p className="apagado">También van en el reporte de cada persona.</p>}
      <Campo rotulo="Color principal" nota={ajustado ? "Se usa un tono más oscuro, para que se lea el texto blanco." : undefined}><input type="color" value={propio ? aspecto.color : `#${COLOR.marca.toLowerCase()}`} onChange={(x) => cambiar({ color: x.target.value })} /></Campo>
      {conLogo && <Campo rotulo="Letra" nota={deFicha ? "En los archivos de Word y PowerPoint." : undefined}><select value={letraDe(aspecto)} onChange={(x) => cambiar({ letra: x.target.value === LETRAS[0] ? undefined : x.target.value })}>{LETRAS.map((l) => <option key={l}>{l}</option>)}</select></Campo>}
      {conLogo && <div className="logo-informe">
        {aspecto.logo && <img src={urlDeLogo(aspecto)} alt="Logo de la organización" />}
        <input ref={entrada} type="file" accept="image/*" hidden aria-label="Archivo del logo" onChange={(x) => { if (x.target.files[0]) elegir(x.target.files[0]); x.target.value = ""; }} />
      </div>}
      <div className="botones">{conLogo && <Boton icono={ImagePlus} onClick={() => entrada.current.click()}>{aspecto.logo ? "Cambiar logo" : "Elegir logo"}</Boton>}
        {conLogo && aspecto.logo && <Boton onClick={() => cambiar({ logo: undefined })}>Quitar logo</Boton>}
        {propio && <Boton onClick={() => cambiar({ color: undefined })}>Usar color de Compás</Boton>}</div>
      <OtroFormato deFicha={deFicha} />
      {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
    </Plegable>
  );
}
