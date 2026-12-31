// Mapas y fotos que el equipo pone en el informe. Funciones puras.
//
// estudio.informe.imagenes = [{ id, titulo, fuente, lugar, lamina, datos, ancho, alto }]. datos: JPEG en base64, ya reducido.
import { idDesde, limpio } from "../util.js";

export const LUGARES_IMAGEN = [{ id: "objetivos", nombre: "Objetivos y alcance" }, { id: "campo", nombre: "Muestra y trabajo de campo" }, { id: "anexo", nombre: "Anexo" }];
export const TOPE_IMAGENES = 6; // el estudio se guarda en el navegador, que tiene poco espacio
const FORMA = /^[A-Za-z0-9+/]+={0,2}$/;
/** Las que se pueden mostrar, en su orden. Una sin título lleva el pendiente a la vista. */
export const imagenesDelEquipo = (e) => (Array.isArray(e.informe?.imagenes) ? e.informe.imagenes : []).filter((x) => typeof x?.datos === "string" && FORMA.test(x.datos) && x.ancho > 0 && x.alto > 0).slice(0, TOPE_IMAGENES)
  .map((x) => ({ id: String(x.id), titulo: limpio(x.titulo), fuente: limpio(x.fuente), lugar: LUGARES_IMAGEN.some((l) => l.id === x.lugar) ? x.lugar : "anexo", lamina: Boolean(x.lamina), datos: x.datos, ancho: x.ancho, alto: x.alto }));
export const nuevaImagen = (l, x) => [...l, { id: idDesde("imagen", l.map((y) => y.id)), titulo: "", fuente: "", lugar: "objetivos", lamina: false, ...x }];
export const enLugar = (M, lugar) => (M.imagenes ?? []).filter((x) => x.lugar === lugar);
export const tituloDeImagen = (x) => x.titulo || "[Pendiente: título de la imagen]", fuenteDeImagen = (x) => (x.fuente ? `Fuente: ${x.fuente.replace(/\.$/, "")}.` : "");
/** Lo que identifica a una imagen en la constancia de un informe, sin guardarla otra vez. */
export const huellaDeImagen = (x) => [x.titulo, x.fuente, x.lugar, x.lamina, x.datos.length, x.datos.slice(-40)].join("|");
