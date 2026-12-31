// La ficha describe cómo se evalúa. Es un objeto de datos: se edita en pantalla, se guarda y se descarga.
//
// ficha = {
//   nombre, version, ejemplo,
//   campos:    { codigo, nombre, region, tipo, fecha, evaluador }   columna del archivo para cada dato
//   catalogos: { region: [{ valor, rotulo }], tipo: [{ valor, rotulo }] }
//   partes:    [{ id, nombre, peso }]                               los pesos suman 100
//   secciones: [{ id, parte, nombre, peso, tipos: [], criterios }]  suman 100 en cada parte y tipo; tipos vacío = todos
//   criterio:  { id, columna, texto, ayuda, peso, critico, clase: "opciones", opciones: [{ valor, rotulo, puntos, noAplica, falla }] }
//              clase: "varias", con las mismas opciones y sola: true en la que no se combina con otras. Suma los puntos de las marcadas, hasta 100
//              { id, columna, texto, peso, critico, clase: "numero", minimo, maximo, unidad, tramos: [{ desde, puntos, falla }] }
//   niveles:   [{ id, nombre, desde }]                              de mayor a menor; el último empieza en 0
// }
import { clave, limpio, redondear, suma } from "./util.js";

export const CAMPOS = [
  { id: "codigo", nombre: "Código", obligatorio: true },
  { id: "nombre", nombre: "Nombre", obligatorio: true },
  { id: "region", nombre: "Región", obligatorio: true },
  { id: "tipo", nombre: "Tipo", obligatorio: true },
  { id: "fecha", nombre: "Fecha de la evaluación", obligatorio: true },
  { id: "evaluador", nombre: "Persona que evaluó", obligatorio: false },
];

/** Cómo llama la ficha al lugar y al tipo de cada evaluado: "Distrito", "Tipo de escuela". */
export const nombresDe = (ficha) => ({ region: limpio(ficha.nombres?.region) || "Región", tipo: limpio(ficha.nombres?.tipo) || "Tipo" });
/** Un nombre dentro de una frase: "Región" pasa a "región" y una sigla queda igual. */
export const enFrase = (t) => (/^\p{Lu}\p{Lu}/u.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
/** Los datos de identificación con los nombres de la ficha. */
export const camposDe = (ficha) => CAMPOS.map((c) => ({ ...c, nombre: nombresDe(ficha)[c.id] ?? c.nombre }));

export const aplicaA = (seccion, tipo) => !seccion.tipos?.length || seccion.tipos.includes(tipo);

/** Todos los criterios con la sección a la que pertenecen. */
export const criteriosDe = (ficha) => ficha.secciones.flatMap((s) => s.criterios.map((c) => ({ ...c, seccion: s })));

/** Un criterio con varias respuestas, con la forma de una pregunta de selección múltiple. "No aplica" tampoco se combina. */
export const conSolas = (c) => ({ ...c, clase: "multiple", opciones: c.opciones.map((o) => (o.noAplica ? { ...o, sola: true } : o)) });

const cien = (total) => Math.abs(total - 100) < 0.005;
const falta = (total) => {
  const d = redondear(100 - total, 2);
  return d > 0 ? `Faltan ${d}` : `Sobran ${-d}`;
};

/**
 * Errores que impiden calcular. Cada uno lleva el lugar (parte, sección o criterio) para señalarlo en pantalla.
 * Una lista vacía significa que la ficha se puede usar.
 */
export function validarFicha(ficha) {
  const errores = [];
  const e = (texto, lugar = {}) => errores.push({ texto, ...lugar });
  const pesoMalo = (p) => typeof p !== "number" || !Number.isFinite(p) || p < 0;

  for (const c of camposDe(ficha))
    if (c.obligatorio && !limpio(ficha.campos?.[c.id])) e(`Falta indicar la columna de "${c.nombre}"`, { campo: c.id });

  if (!ficha.partes?.length) e("La ficha no tiene partes");
  for (const p of ficha.partes ?? []) if (pesoMalo(p.peso)) e(`El peso de "${p.nombre}" no es un número válido`, { parte: p.id });
  const total = suma(ficha.partes ?? [], (p) => Number(p.peso) || 0);
  if (ficha.partes?.length && !cien(total)) e(`Las partes suman ${redondear(total, 2)} %. ${falta(total)} puntos`, { partes: true });

  const tipos = ficha.catalogos?.tipo?.map((t) => t.valor) ?? [];
  if (!tipos.length) e(`Falta la lista de "${nombresDe(ficha).tipo}"`, { catalogo: "tipo" });
  for (const p of ficha.partes ?? []) {
    const suyas = ficha.secciones.filter((s) => s.parte === p.id);
    const vistos = new Set(); // si todos los tipos suman lo mismo, el error se dice una sola vez
    for (const t of tipos) {
      const usa = suyas.filter((s) => aplicaA(s, t));
      const rotulo = ficha.catalogos.tipo.find((x) => x.valor === t).rotulo;
      const firma = usa.map((s) => s.id).join();
      if (vistos.has(firma)) continue;
      vistos.add(firma);
      const comun = usa.every((s) => !s.tipos?.length);
      const de = comun ? `"${p.nombre}"` : `"${p.nombre}", ${rotulo.toLowerCase()}`;
      if (!usa.length) { e(`"${p.nombre}" no tiene secciones para ${rotulo.toLowerCase()}`, { parte: p.id }); continue; }
      const st = suma(usa, (s) => Number(s.peso) || 0);
      if (!cien(st)) e(`Las secciones de ${de} suman ${redondear(st, 2)} %. ${falta(st)} puntos`, { parte: p.id, tipo: comun ? null : t });
    }
  }

  const columnas = new Map();
  for (const s of ficha.secciones ?? []) {
    if (pesoMalo(s.peso)) e(`El peso de "${s.nombre}" no es un número válido`, { seccion: s.id });
    if (!limpio(s.nombre)) e("Hay una sección sin nombre", { seccion: s.id });
    if (!s.criterios.length) e(`"${s.nombre}" no tiene criterios`, { seccion: s.id });
    else if (suma(s.criterios, (c) => Number(c.peso) || 0) <= 0) e(`En "${s.nombre}" ningún criterio tiene peso`, { seccion: s.id });
    for (const c of s.criterios) {
      const lugar = { seccion: s.id, criterio: c.id };
      const n = `"${limpio(c.texto) || c.columna || "Criterio sin texto"}"`;
      if (!limpio(c.texto)) e("Hay un criterio sin texto", lugar);
      if (!limpio(c.columna)) e(`${n} no tiene columna en el archivo`, lugar);
      else if (columnas.has(clave(c.columna))) e(`${n} usa la misma columna que "${columnas.get(clave(c.columna))}"`, lugar);
      else columnas.set(clave(c.columna), c.texto);
      if (pesoMalo(c.peso)) e(`El peso de ${n} no es un número válido`, lugar);
      const filas = c.clase === "numero" ? c.tramos ?? [] : c.opciones ?? [];
      if (!filas.length) e(`${n} no tiene ${c.clase === "numero" ? "tramos" : "opciones"}`, lugar);
      if (filas.some((o) => !o.noAplica && (pesoMalo(o.puntos) || o.puntos > 100))) e(`${n} tiene puntos fuera de 0 a 100`, lugar);
      if (c.critico && !filas.some((o) => o.falla)) e(`${n} es crítico y no indica qué respuesta lo incumple`, lugar);
      if (c.clase === "numero") {
        if (pesoMalo(c.minimo) || pesoMalo(c.maximo) || c.minimo >= c.maximo) e(`${n} necesita un mínimo menor que el máximo`, lugar);
        else if (filas.length) {
          if (filas[0].desde !== c.minimo) e(`El primer tramo de ${n} debe empezar en ${c.minimo}`, lugar);
          if (filas.some((t, i) => i && !(t.desde > filas[i - 1].desde))) e(`Los tramos de ${n} deben ir de menor a mayor`, lugar);
        }
      } else {
        const v = (c.opciones ?? []).map((o) => clave(o.valor));
        if (v.some((x) => !x)) e(`${n} tiene una opción sin valor`, lugar);
        if (c.clase === "varias" && v.some((x) => /\s/.test(x))) e(`${n} admite varias respuestas y tiene un valor con espacios`, lugar);
        if (new Set(v).size !== v.length) e(`${n} tiene dos opciones con el mismo valor`, lugar);
      }
    }
  }

  const niveles = ficha.niveles ?? [];
  if (niveles.length < 2) e("Hacen falta al menos dos resultados", { niveles: true });
  else {
    if (niveles.at(-1).desde !== 0) e("El último resultado debe empezar en 0", { niveles: true });
    if (niveles.some((n, i) => i && !(n.desde < niveles[i - 1].desde))) e("Los puntajes mínimos deben ir de mayor a menor", { niveles: true });
    if (niveles.some((n) => pesoMalo(n.desde) || n.desde > 100)) e("Los puntajes mínimos van de 0 a 100", { niveles: true });
    if (niveles.some((n) => !limpio(n.nombre))) e("Hay un resultado sin nombre", { niveles: true });
  }
  return errores;
}

/** Forma mínima que debe tener un archivo de ficha antes de validarlo. */
export const pareceFicha = (x) =>
  Boolean(x && typeof x === "object" && Array.isArray(x.partes) && Array.isArray(x.secciones) && Array.isArray(x.niveles) && x.campos && x.catalogos
    && x.secciones.every((s) => s && Array.isArray(s.criterios)));

const CONTINUA = /^(m|m²|m2|km|cm|ha|kg|g|t|l|lt|litros|metros|kilos|hectareas|%|horas|soles)$/;
/** Si un criterio con número admite decimales: por su unidad o por sus límites. */
export const conDecimales = (c) => CONTINUA.test(clave(c.unidad)) || [c.minimo, c.maximo, ...c.tramos.map((t) => t.desde)].some((n) => !Number.isInteger(n));
