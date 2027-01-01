import { Download, FolderOpen, ImagePlus, Palette, Undo2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { colorLegible, coloresDeImagen, escribirIdentidad, esColor, esLetra, leerIdentidad, letraDe, LETRAS, PALETA, paletaDesde, secundarioLegible, textoDelLogo, tieneIdentidad, urlDeLogo } from "../../datos/aspecto.js";
import { formatosUsados } from "../../datos/estudios.js";
import { cambiar as trocar, cambiarEstudio, useEstado } from "../../estado/tienda.js";
import { COLOR } from "../../datos/ooxml.js";
import { idDesde } from "../../dominio/util.js";
import { bajar } from "../descargas.jsx";
import { Boton, Campo, Plegable } from "../../ui/piezas.jsx";

const MAXIMO = 600; // px del lado mayor: se ve bien impreso y ocupa poco en el estudio
/** Lee una imagen del equipo y la guarda como PNG reducido. */
async function leerLogo(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const w = img.naturalWidth || MAXIMO, h = img.naturalHeight || MAXIMO, k = Math.min(1, MAXIMO / Math.max(w, h)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const x = c.getContext("2d"); x.drawImage(img, 0, 0, c.width, c.height);
    return { datos: c.toDataURL("image/png").split(",")[1], ancho: c.width, alto: c.height, colores: coloresDeImagen(x.getImageData(0, 0, c.width, c.height).data) };
  } finally { URL.revokeObjectURL(url); }
}

/** Copia la identidad y las partes incluidas de otro informe ya hecho en este navegador. */
function OtroFormato({ deFicha }) {
  const { trabajo } = useEstado(), propio = deFicha ? trabajo.informeFicha : trabajo.estudio.informe, l = useMemo(() => formatosUsados(trabajo, propio), [trabajo.estudio, trabajo.informeFicha, deFicha]);
  // "Deshacer" conserva los informes, para no perder textos: aquí se guarda el formato que había
  const [previo, recordar] = useState(null), actual = { aspecto: propio?.aspecto, fuera: propio?.fuera }, poner = ({ aspecto, fuera }) => (deFicha ? trocar((t) => ({ informeFicha: { ...t.informeFicha, aspecto } })) : cambiarEstudio((x) => ({ informe: { ...x.informe, aspecto, fuera } })));
  return <>{l.length > 0 && <Campo rotulo="Usar el formato de otro informe" nota={deFicha ? "Copia la identidad." : "Copia la identidad y las partes incluidas. Los textos no cambian."}><select value="" onChange={(x) => { recordar(previo ?? actual); poner(l[x.target.value]); }}><option value="" disabled>Elegir</option>{l.map((f, i) => <option key={i} value={i}>{f.nombre}</option>)}</select></Campo>}
    {previo && <div className="botones botones--parejos"><Boton icono={Undo2} onClick={() => { poner(previo); recordar(null); }}>Volver al formato anterior</Boton></div>}</>;
}

const SEGURO = /^#?[0-9a-f]{6}$/i;
/** Un color de la paleta: se elige en la muestra o se escribe su código, que es como lo da un manual de marca. */
function ColorDeMarca({ rotulo, uso, valor, inicial, ajuste, alCambiar }) {
  const [escrito, escribir] = useState(null), visto = escrito ?? valor ?? "", mal = escrito !== null && escrito.trim() !== "" && !SEGURO.test(escrito.trim());
  const poner = (t) => { const x = t.trim(); escribir(SEGURO.test(x) || !x ? null : t); if (SEGURO.test(x)) alCambiar(`#${x.replace("#", "").toLowerCase()}`); else if (!x) alCambiar(undefined); };
  return <Campo rotulo={rotulo} error={mal ? "Un código de color tiene seis cifras o letras de la A a la F, como #0A7D4F." : undefined} nota={[uso, ajuste].filter(Boolean).join(". ")}>
    <span className="paleta__color"><input type="color" aria-label={`Muestra de ${rotulo.toLowerCase()}`} value={valor ?? inicial} onChange={(x) => { escribir(null); alCambiar(x.target.value); }} /><input type="text" aria-label={`Código de ${rotulo.toLowerCase()}`} value={visto} placeholder={valor ? "" : "Sin elegir"} spellCheck={false} onChange={(x) => poner(x.target.value)} /></span></Campo>;
}

/** Nombre, logo, paleta y letra de la institución que entrega los informes. alCambiar recibe solo lo que cambia. */
export function Aspecto({ aspecto: a, conLogo, alCambiar: cambiar, deFicha = false }) {
  const entrada = useRef(null), guardada = useRef(null), [error, ponerError] = useState(""), [otraLetra, pedirLetra] = useState(!LETRAS.includes(letraDe(a))), principal = esColor(a.color) ? colorLegible(a.color) : COLOR.marca;
  const elegir = async (f) => { ponerError(""); try { cambiar({ logo: await leerLogo(f) }); } catch { ponerError(`${f.name}: no se pudo leer como imagen.`); } };
  const abrir = async (f) => { ponerError(""); try { const x = leerIdentidad(await f.text()); cambiar({ ...Object.fromEntries(Object.keys(a).map((k) => [k, undefined])), ...x }); pedirLetra(!LETRAS.includes(letraDe(x))); } catch (x) { ponerError(`${f.name}: ${x.message.toLowerCase()}.`); } };
  const cambia = (de, h) => esColor(de) && `#${h}`.toLowerCase() !== de.toLowerCase();
  const ajustes = { color: cambia(a.color, principal) && "Se usa un tono más oscuro, para que se lea el texto blanco", color2: esColor(a.color2) && cambia(a.color2, secundarioLegible(a.color2, principal)) && "Se ajusta el tono, para que se vea sobre blanco y no se confunda con el principal" };
  const del = a.logo?.colores ?? [], propia = tieneIdentidad(conLogo ? a : { color: a.color, color2: a.color2 });
  return (
    <Plegable clase="informes__aspecto" titulo={conLogo ? "Identidad de la institución" : "Colores"} estado={propia ? "Propia" : "De Compás"}>
      {deFicha && <p className="apagado">También va en el reporte de cada persona.</p>}
      {conLogo && <Campo rotulo="Nombre de la institución" nota={a.logo ? "Con logo, el nombre no se repite en la portada." : "Va en la portada."}><input type="text" value={a.nombre ?? ""} onChange={(x) => cambiar({ nombre: x.target.value || undefined })} /></Campo>}
      {conLogo && <div className="logo-informe">
        {a.logo && <img src={urlDeLogo(a)} alt={textoDelLogo(a)} />}
        <input ref={entrada} type="file" accept="image/*" hidden aria-label="Archivo del logo" onChange={(x) => { if (x.target.files[0]) elegir(x.target.files[0]); x.target.value = ""; }} />
      </div>}
      {conLogo && <div className="botones botones--parejos"><Boton icono={ImagePlus} onClick={() => entrada.current.click()}>{a.logo ? "Cambiar logo" : "Elegir logo"}</Boton>{a.logo && <Boton onClick={() => cambiar({ logo: undefined })}>Quitar logo</Boton>}</div>}
      {conLogo && del.length > 0 && <div><p className="campo__rotulo">Colores del logo</p><ul className="colores-logo">{del.map((c) => <li key={c} style={{ background: c }} title={c} aria-label={c} />)}<li className="colores-logo__usar"><Boton icono={Palette} onClick={() => cambiar(paletaDesde(del))}>Usar en la paleta</Boton></li></ul></div>}
      <div className="paleta">{PALETA.filter(([id]) => conLogo || id !== "color3").map(([id, rotulo, uso]) => <ColorDeMarca key={id} rotulo={rotulo} uso={uso} valor={esColor(a[id]) ? a[id] : undefined} inicial={{ color: `#${COLOR.marca.toLowerCase()}`, color2: `#${COLOR.base.toLowerCase()}`, color3: "#ffffff" }[id]} ajuste={ajustes[id]} alCambiar={(x) => cambiar({ [id]: x })} />)}</div>
      {PALETA.some(([id]) => esColor(a[id])) && <div className="botones botones--parejos"><Boton onClick={() => cambiar({ color: undefined, color2: undefined, color3: undefined })}>Usar colores de Compás</Boton></div>}
      {conLogo && <Campo rotulo="Letra" nota={deFicha ? "En los archivos de Word y PowerPoint." : undefined}><select value={otraLetra ? "" : letraDe(a)} onChange={(x) => { const l = x.target.value; pedirLetra(!l); cambiar({ letra: !l || l === LETRAS[0] ? undefined : l }); }}>{LETRAS.map((l) => <option key={l}>{l}</option>)}<option value="">Otra</option></select></Campo>}
      {conLogo && otraLetra && <Campo rotulo="Nombre de la letra" error={a.letra && !esLetra(a.letra) ? "Usa solo letras, números, espacios y guiones." : undefined} nota="Quien no la tenga instalada verá una parecida."><input type="text" value={a.letra ?? ""} onChange={(x) => cambiar({ letra: x.target.value || undefined })} /></Campo>}
      <OtroFormato deFicha={deFicha} />
      {conLogo && <div className="botones botones--parejos"><Boton icono={FolderOpen} onClick={() => guardada.current.click()}>Abrir identidad</Boton>{propia && <Boton icono={Download} onClick={() => bajar(`identidad-${idDesde(a.nombre || "institucion")}.json`, escribirIdentidad(a), "application/json")}>Guardar identidad</Boton>}
        <input ref={guardada} type="file" accept=".json" hidden aria-label="Archivo de identidad" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0]); x.target.value = ""; }} /></div>}
      {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}
    </Plegable>
  );
}
