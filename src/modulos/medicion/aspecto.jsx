import { ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import { colorLegible, esColor, urlDeLogo } from "../../datos/aspecto.js";
import { COLOR } from "../../datos/ooxml.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { Boton, Campo } from "../../ui/piezas.jsx";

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

/** Color y logo que llevan los informes de este estudio. */
export function Aspecto({ aspecto, conLogo }) {
  const entrada = useRef(null), [error, ponerError] = useState(""), propio = esColor(aspecto.color), ajustado = propio && `#${colorLegible(aspecto.color)}`.toLowerCase() !== aspecto.color.toLowerCase();
  const cambiar = (x) => cambiarEstudio((e) => ({ informe: { ...e.informe, aspecto: { ...e.informe?.aspecto, ...x } } }));
  const elegir = async (f) => { ponerError(""); try { cambiar({ logo: await leerLogo(f) }); } catch { ponerError(`${f.name}: no se pudo leer como imagen.`); } };
  return (
    <section className="bloque informes__aspecto">
      <div className="bloque__titulo"><h2>Color y logo</h2></div>
      <Campo rotulo="Color principal" nota={ajustado ? "Se usa un tono más oscuro, para que se lea el texto blanco." : undefined}><input type="color" value={propio ? aspecto.color : `#${COLOR.marca.toLowerCase()}`} onChange={(x) => cambiar({ color: x.target.value })} /></Campo>
      {conLogo && <div className="logo-informe">
        {aspecto.logo && <img src={urlDeLogo(aspecto)} alt="Logo de la organización" />}
        <input ref={entrada} type="file" accept="image/*" hidden aria-label="Archivo del logo" onChange={(x) => { if (x.target.files[0]) elegir(x.target.files[0]); x.target.value = ""; }} />
      </div>}
      <div className="botones">{conLogo && <Boton icono={ImagePlus} onClick={() => entrada.current.click()}>{aspecto.logo ? "Cambiar logo" : "Elegir logo"}</Boton>}
        {conLogo && aspecto.logo && <Boton onClick={() => cambiar({ logo: undefined })}>Quitar logo</Boton>}
        {propio && <Boton onClick={() => cambiar({ color: undefined })}>Usar color de Compás</Boton>}</div>
      {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
    </section>
  );
}
