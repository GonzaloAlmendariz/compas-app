// Mapas y fotos del equipo: título, fuente y lugar de cada una en el informe.
import { ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { urlDeImagen } from "../../datos/aspecto.js";
import { LUGARES_IMAGEN, TOPE_IMAGENES, nuevaImagen } from "../../dominio/medicion/imagenes.js";
import { enLista } from "../../dominio/medicion/estandar.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { leerFoto } from "../../ui/leer-foto.js";
import { Boton, Campo, Plegable } from "../../ui/piezas.jsx";

export function Imagenes({ estudio: e, personales = {} }) {
  const entrada = useRef(null), [abierta, abrir] = useState(""), [retirada, retirar] = useState(null), [error, ponerError] = useState(""), lista = e.informe?.imagenes ?? [], aviso = (x) => personales[`imagen:${x.id}`], sin = lista.filter((x) => !x.titulo?.trim()).length, llena = lista.length >= TOPE_IMAGENES;
  const guardar = (f) => cambiarEstudio((x) => ({ informe: { ...x.informe, imagenes: f(x.informe?.imagenes ?? []) } })), poner = (id, y) => guardar((l) => l.map((x) => (x.id === id ? { ...x, ...y } : x)));
  const elegir = async (f) => { ponerError(""); try { const x = await leerFoto(f); let id; guardar((l) => { const n = nuevaImagen(l, x); id = n.at(-1).id; return n; }); abrir(id); } catch { ponerError(`${f.name}: no se pudo leer como imagen.`); } };
  return (
    <Plegable clase="informes__textos" titulo="Mapas y fotos" estado={lista.some(aviso) ? "Posible dato personal" : sin ? `${sin} sin título` : lista.length || "Ninguna"}><p className="apagado">Si en una foto se reconoce a una persona, confirma antes que autorizó su uso. Se quitan la fecha y la ubicación que guarda la cámara.</p>
      {lista.map((x, k) => { const nombre = `Imagen ${k + 1}`; return <details key={x.id} className="matriz" open={abierta === x.id} onToggle={(y) => { if (y.currentTarget.open) abrir(x.id); else if (abierta === x.id) abrir(""); }}>
        <summary>{x.titulo?.trim() || nombre}<span className="apagado">{LUGARES_IMAGEN.find((l) => l.id === x.lugar)?.nombre ?? "Anexo"}</span></summary>
        <div role="group" aria-label={nombre}>
          <img className="informes__foto" src={urlDeImagen(x)} alt={x.titulo?.trim() || nombre} />
          <Campo rotulo="Título" nota={aviso(x) ? `Posible dato personal: ${enLista(aviso(x))}.` : undefined}><input value={x.titulo ?? ""} placeholder="Ubicación de las comunidades" onChange={(y) => poner(x.id, { titulo: y.target.value })} /></Campo>
          <Campo rotulo="Fuente de la imagen"><input value={x.fuente ?? ""} placeholder="Elaboración propia" onChange={(y) => poner(x.id, { fuente: y.target.value })} /></Campo>
          <Campo rotulo="Lugar en el informe"><select value={x.lugar} onChange={(y) => poner(x.id, { lugar: y.target.value })}>{LUGARES_IMAGEN.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}</select></Campo>
          <label className="casilla"><input type="checkbox" checked={Boolean(x.lamina)} onChange={(y) => poner(x.id, { lamina: y.target.checked })} />También en la presentación</label>
          <div className="botones"><Boton icono={Trash2} onClick={() => { retirar({ x, lugar: k }); guardar((l) => l.filter((y) => y.id !== x.id)); }}>Quitar imagen</Boton></div></div></details>; })}
      {retirada && !llena && <p className="apagado" role="status">Imagen retirada. <Boton tipo="enlace" onClick={() => { guardar((l) => [...l.slice(0, retirada.lugar), retirada.x, ...l.slice(retirada.lugar)]); retirar(null); }}>Deshacer</Boton></p>}
      <input ref={entrada} type="file" accept="image/*" hidden aria-label="Archivo de la imagen" onChange={(x) => { if (x.target.files[0]) elegir(x.target.files[0]); x.target.value = ""; }} />
      <div className="botones"><Boton icono={ImagePlus} motivo={llena ? `Hasta ${TOPE_IMAGENES} imágenes por informe` : undefined} onClick={() => entrada.current.click()}>Añadir imagen</Boton></div>
      {error && <p className="aviso aviso--critico-suave" role="alert">{error}</p>}</Plegable>
  );
}
