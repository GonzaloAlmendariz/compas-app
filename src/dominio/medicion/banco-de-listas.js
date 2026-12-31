// Listas de respuestas de uso común. Al usarlas se copian a la pregunta, donde se editan como cualquier otra. Las escalas con puntos están en armar.js.
import { clave, limpio } from "../util.js";
import { ESCALAS } from "./armar.js";

const DEPARTAMENTOS = "Amazonas, Áncash, Apurímac, Arequipa, Ayacucho, Cajamarca, Callao, Cusco, Huancavelica, Huánuco, Ica, Junín, La Libertad, Lambayeque, Lima, Loreto, Madre de Dios, Moquegua, Pasco, Piura, Puno, San Martín, Tacna, Tumbes, Ucayali";
const l = (id, nombre, grupo, textos) => ({ id, nombre, grupo, rotulos: textos.split(", ") });
export const LISTAS = [
  l("sino", "Sí o no", "Respuestas", "Sí, No"), l("sino_ns", "Sí, no o no sabe", "Respuestas", "Sí, No, No sabe"),
  ...ESCALAS.map((x) => ({ id: x.id, nombre: x.nombre, grupo: "Escalas", rotulos: x.respuestas })),
  l("acuerdo4", "Acuerdo, sin punto medio", "Escalas", "Totalmente en desacuerdo, En desacuerdo, De acuerdo, Totalmente de acuerdo"),
  l("probabilidad", "Probabilidad", "Escalas", "Nada probable, Poco probable, Algo probable, Probable, Muy probable"), l("dificultad", "Dificultad", "Escalas", "Muy difícil, Difícil, Ni fácil ni difícil, Fácil, Muy fácil"),
  l("dias", "Días de la semana", "Tiempo y lugar", "Lunes, Martes, Miércoles, Jueves, Viernes, Sábado, Domingo"), l("meses", "Meses", "Tiempo y lugar", "Enero, Febrero, Marzo, Abril, Mayo, Junio, Julio, Agosto, Septiembre, Octubre, Noviembre, Diciembre"),
  l("veces", "Cada cuánto", "Tiempo y lugar", "Todos los días, Varias veces por semana, Una vez por semana, Una o dos veces al mes, Con menos frecuencia, Nunca"),
  l("departamentos", "Departamentos del Perú y Callao", "Tiempo y lugar", DEPARTAMENTOS),
];
/** Lo que se guarda de una lista propia. null si le falta el nombre o tiene menos de dos respuestas distintas. */
export function listaPropia(nombre, rotulos) {
  const vistas = new Set(), r = rotulos.map(limpio).filter((x) => { const k = clave(x); if (!k || vistas.has(k)) return false; vistas.add(k); return true; }); return limpio(nombre) && r.length > 1 ? { nombre: limpio(nombre), rotulos: r } : null;
}
/** Añade una lista a las guardadas, por orden alfabético. Con el mismo nombre la reemplaza. */
export const conLista = (guardadas, x) => [...guardadas.filter((y) => clave(y.nombre) !== clave(x.nombre)), x].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
