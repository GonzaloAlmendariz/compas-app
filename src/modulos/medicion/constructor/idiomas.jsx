// Textos del formulario en otros idiomas: una fila por texto, con el español a la vista. También van y vuelven en una hoja de Excel.
import { Download, FileUp, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { leerArchivo } from "../../../datos/kobo.js";
import { escribirXlsx } from "../../../datos/xlsx.js";
import { LENGUAS, avance, hojaDeTextos, idiomasDe, retirarIdioma, textosDe, traduccion, traerTextos } from "../../../dominio/medicion/idiomas.js";
import { partesPerdidas } from "../../../dominio/medicion/avisos.js";
import { clave, idDesde, limpio } from "../../../dominio/util.js";
import { useSesion } from "../../../estado/sesion.js";
import { cambiarEstudio } from "../../../estado/tienda.js";
import { contar } from "../../../textos/formatos.js";
import { Boton, Campo } from "../../../ui/piezas.jsx";
import { bajar } from "../../descargas.jsx";

/** Lista para elegir el idioma en que se ve algo. No aparece si el formulario va solo en español. */
export const VerEnIdioma = ({ e, valor, alElegir, rotulo = "Idioma" }) => (idiomasDe(e).length ? <select aria-label={rotulo} value={valor} onChange={(x) => alElegir(x.target.value)}><option value="">Español</option>{idiomasDe(e).map((l) => <option key={l.codigo} value={l.codigo}>{l.nombre}</option>)}</select> : null);

export function Idiomas({ e }) {
  const ls = idiomasDe(e), [cual, elegir] = useSesion("formulario.idioma", ""), l = ls.find((x) => x.codigo === cual) ?? ls[0], entrada = useRef(null), [aviso, avisar] = useState(null), textos = l ? textosDe(e) : [], a = l && avance(e, l.codigo);
  const abrir = async (f) => {
    try { const hojas = leerArchivo(f.name, new Uint8Array(await f.arrayBuffer())), r = traerTextos(e, (hojas.find((h) => clave(h.nombre) === "traducciones") ?? hojas[0]).filas);
      cambiarEstudio(() => r.estudio, contar(r.puestos, "texto traducido", "textos traducidos")); avisar(r.sinLugar ? { texto: `${contar(r.sinLugar, "fila es", "filas son")} de textos que ya no están en el formulario y no ${r.sinLugar === 1 ? "entró" : "entraron"}.` } : null);
    } catch (x) { avisar({ texto: `${f.name}: ${x.message}.`, mal: true }); }
  };
  return <div className="idiomas">
    <div className="idiomas__barra">{ls.length > 1 && <VerElegido ls={ls} l={l} elegir={elegir} />}<Anadir ls={ls} alAnadir={(x) => { cambiarEstudio((y) => ({ idiomas: [...idiomasDe(y), x] }), `${x.nombre} añadido`); elegir(x.codigo); }} />
      {l && <><Boton icono={Download} onClick={() => bajar(`traducciones-${idDesde(e.nombre)}.xlsx`, escribirXlsx([hojaDeTextos(e)]))}>Descargar hoja</Boton>
        <input ref={entrada} type="file" accept=".xlsx,.csv" hidden aria-label="Hoja con traducciones" onChange={(x) => { if (x.target.files[0]) abrir(x.target.files[0]); x.target.value = ""; }} /><Boton icono={FileUp} onClick={() => entrada.current.click()}>Cargar hoja</Boton></>}</div>
    {aviso && <div className={`aviso ${aviso.mal ? "aviso--critico-suave" : "aviso--medio"}`} role="alert"><p>{aviso.texto}</p></div>}
    {!l ? <p className="apagado">El formulario está solo en español. Al añadir otro idioma, quien encuesta elige en Kobo cuál ve. Los resultados no cambian.</p> : <>
      <div className="linea"><h3>{l.nombre}</h3><p className="apagado">{a.faltan + a.revisar === 0 ? `${contar(a.total, "texto traducido", "textos traducidos")}` : [a.faltan && `${a.faltan} de ${a.total} sin traducir, ${a.faltan === 1 ? "sale" : "salen"} en español`, a.revisar && `${a.revisar} por revisar`].filter(Boolean).join(". ")}</p>
        <Boton tipo="icono" title={`Retirar ${l.nombre}`} aria-label={`Retirar ${l.nombre}`} onClick={() => cambiarEstudio((x) => retirarIdioma(x, l.codigo), `${l.nombre} retirado`)}><Trash2 size={16} aria-hidden /></Boton></div>
      <ol className="idiomas__textos">{textos.map((t) => <Texto key={`${l.codigo}/${t.id}`} t={t} l={l} />)}</ol></>}
  </div>;
}
const VerElegido = ({ ls, l, elegir }) => <Campo rotulo="Idioma"><select value={l.codigo} onChange={(x) => elegir(x.target.value)}>{ls.map((x) => <option key={x.codigo} value={x.codigo}>{x.nombre}</option>)}</select></Campo>;

const OTRO = "otro";
function Anadir({ ls, alAnadir }) {
  const [otro, escribir] = useState(null), libres = LENGUAS.filter((x) => !ls.some((y) => y.codigo === x.codigo));
  if (otro) {
    const codigo = otro.codigo.trim().toLowerCase(), motivo = !limpio(otro.nombre) ? "Falta el nombre" : !/^[a-z]{2,3}$/.test(codigo) ? "El código tiene dos o tres letras" : codigo === "es" || ls.some((x) => x.codigo === codigo) ? "Ese idioma ya está" : "";
    return <form className="idiomas__otro" onSubmit={(x) => { x.preventDefault(); if (!motivo) { alAnadir({ codigo, nombre: limpio(otro.nombre) }); escribir(null); } }}><Campo rotulo="Idioma"><input type="text" autoFocus value={otro.nombre} onChange={(x) => escribir({ ...otro, nombre: x.target.value })} /></Campo><Campo rotulo="Código ISO"><input type="text" className="codigo" value={otro.codigo} maxLength={3} onChange={(x) => escribir({ ...otro, codigo: x.target.value })} /></Campo><Boton type="submit" motivo={motivo}>Añadir</Boton><Boton tipo="enlace" onClick={() => escribir(null)}>Cancelar</Boton></form>;
  }
  return <Campo rotulo="Añadir idioma"><select value="" onChange={(x) => { const c = x.target.value; if (c === OTRO) escribir({ nombre: "", codigo: "" }); else if (c) alAnadir(libres.find((y) => y.codigo === c)); }}><option value="">Elegir</option>{libres.map((x) => <option key={x.codigo} value={x.codigo}>{x.nombre}</option>)}<option value={OTRO}>Otro idioma</option></select></Campo>;
}

function Texto({ t, l }) {
  const x = traduccion(t, l.codigo), id = `traduccion-${t.id}`, poner = (texto) => cambiarEstudio((e) => t.poner(e, l.codigo, texto), "", id);
  return <li><label htmlFor={id}><small>{t.lugar}</small>{t.texto}</label>
    <div><textarea id={id} rows={t.texto.length > 46 ? 2 : 1} lang={l.codigo} value={x.texto} placeholder="Sin traducir" onChange={(y) => poner(y.target.value.replace(/\n/g, " "))} />
      {x.estado === "incompleta" && <p className="falta">Falta {partesPerdidas(t.texto, x.texto).join(" y ")}. Sale en español.</p>}
      {x.estado === "revisar" && <p className="falta">El texto en español cambió. <Boton tipo="enlace" onClick={() => poner(x.texto)}>Sigue valiendo</Boton></p>}</div></li>;
}
