// Base del estudio para un programa estadístico: una fila por registro contado, números en lugar de textos y etiquetas para leerlos. Funciones puras.
//
// No lleva los valores originales, las decisiones ni las fórmulas: para eso está el expediente. Un registro apartado por repetido no entra.
// Una pregunta de varias respuestas ocupa una variable por opción, con 1 si se eligió. Lo que falta o no corresponde queda vacío.
import { esConteo, enFormulario, enunciado, identificacion, MEDICIONES, nombreIndicador, nombreVariable, unidadDe } from "./estandar.js";
import { claveDeCasos } from "./entregas.js";
import { aportaRegistro, completos, papel, valorDe } from "./evaluar.js";
import { gruposDe } from "./indicador.js";
import { retirador } from "./personales.js";

const SI_NO = [[0, "No"], [1, "Sí"]], RESERVADOS = new Set("all and by eq ge gt le lt ne not or to with if in using byte int long float double".split(" "));
/** Nombres que aceptan SPSS, Stata y R: empiezan con letra, hasta 32 caracteres y sin repetirse, tampoco en mayúsculas. */
function nombrador() {
  const usados = new Set();
  return (texto) => {
    const s = String(texto).normalize("NFD").replace(/[^\w]+/g, "_").replace(/_+$/, ""), base = (/^[a-z]/i.test(s) && !RESERVADOS.has(s.toLowerCase()) ? s : `v_${s}`).slice(0, 32); let n = base;
    for (let k = 2; usados.has(n.toLowerCase()); k++) n = `${base.slice(0, 31 - String(k).length)}_${k}`;
    usados.add(n.toLowerCase()); return n;
  };
}

/** @returns { variables: [{ nombre, etiqueta, tipo: "numero" | "texto", medida: "nominal" | "escala", decimales, valores: [[número, rótulo]] }], filas: [[valor o null]] } */
export function baseEstadistica(e, orden, { sinCodigos = true } = {}) {
  const id = identificacion(e), casos = claveDeCasos(e, orden, e.semilla), T = retirador(e, orden, sinCodigos ? casos : null), nombrar = nombrador(), columnas = [], caso = (r) => (sinCodigos ? casos.get(r.codigo ?? `?${r.id}`) : r.codigo ?? "");
  const poner = (nombre, etiqueta, valor, mas = {}) => columnas.push({ nombre: nombrar(nombre), etiqueta, tipo: "numero", medida: "nominal", decimales: 0, valores: [], ...mas, valor }), lista = (l) => l.map((t, k) => [k + 1, t]), lugar = (l, x) => { const k = l.indexOf(x); return k < 0 ? null : k + 1; };
  const vivos = orden.registros.filter((r) => !r.apartado), ms = MEDICIONES.filter((m) => vivos.some((r) => r.medicion === m.id)), grupos = gruposDe(e), fuentes = [...new Set(vivos.map((r) => r.fuente))];
  poner("caso", sinCodigos ? "Número asignado al caso" : id.pregunta, caso, { tipo: "texto" });
  poner("medicion", "Medición", (r) => lugar(ms.map((m) => m.id), r.medicion), { valores: lista(ms.map((m) => m.nombre)) });
  if (grupos.length) poner("grupo", "Grupo asignado en el padrón", (r) => lugar(grupos, r.grupo), { valores: lista(grupos) });
  for (const v of enFormulario(e)) {
    if (v === id) continue;
    const de = (r) => { const d = valorDe(e, r, v.id); return d.estado === "dato" ? d.x : null; }, texto = v.clase === "calculada" && !esConteo(v) ? `${nombreVariable(v)}, calculada` : enunciado(e, v);
    if (v.clase === "multiple") for (const o of v.opciones) poner(`${v.id}_${o.valor}`, `${o.rotulo}. ${texto}`, (r) => { const x = de(r); return x === null ? null : Number(x.split(" ").includes(o.valor)); }, { valores: SI_NO });
    else if (v.opciones) poner(v.id, texto, (r) => lugar(v.opciones.map((o) => o.valor), de(r)), { valores: lista(v.opciones.map((o) => o.rotulo)) });
    else poner(v.id, texto, de, { medida: "escala", decimales: v.decimales || (v.clase === "calculada" && !esConteo(v)) ? 2 : 0 });
  }
  for (const i of completos(e)) {
    const que = (r) => (r.codigo && aportaRegistro(e, r, i) ? papel(e, r, i) : "revisar"), nombre = nombreIndicador(i), entra = (v) => (r) => (que(r) === "valor" ? valorDe(e, r, v).x : null), unidad = i.tipo === "promedio" ? unidadDe(e, i) : "";
    if (i.tipo === "porcentaje") poner(i.id, `Indicador: ${nombre}`, (r) => ({ suma: 1, no: 0 })[que(r)] ?? null, { valores: [[0, "No cumple"], [1, "Cumple"]] });
    else { poner(i.id, `Indicador: ${nombre}${i.tipo === "razon" ? ", parte de arriba de la división" : unidad ? `, en ${unidad}` : ""}`, entra(i.num), { medida: "escala", decimales: 2 }); if (i.tipo === "razon") poner(`${i.id}_divisor`, `Indicador: ${nombre}, divisor`, entra(i.den), { medida: "escala", decimales: 2 }); }
  }
  poner("fuente", "Fuente del registro", (r) => lugar(fuentes, r.fuente), { valores: lista(fuentes.map((f) => T(f.nombre))) });
  // Sin códigos, las filas van por número de caso: en el orden del archivo original, la posición diría cuál es cada una
  const orden_ = new Map(ms.map((m, k) => [m.id, k])), filas = [...vivos].sort((a, b) => orden_.get(a.medicion) - orden_.get(b.medicion) || (caso(a) < caso(b) ? -1 : caso(a) > caso(b) ? 1 : 0));
  return { variables: columnas.map(({ valor, ...c }) => c), filas: filas.map((r) => columnas.map((c) => c.valor(r))) };
}
