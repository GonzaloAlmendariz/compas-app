// Arma una ficha en borrador a partir de un formulario de Kobo (XLSForm).
// Cada grupo con preguntas de una opción, de varias o numéricas pasa a ser una sección. Los puntos se proponen y la persona los confirma.
import { clave, idDesde, limpio, redondear } from "../dominio/util.js";
import { leerXlsx } from "./xlsx.js";

const tabla = (hoja) => {
  const [cab = [], ...filas] = hoja?.filas ?? [];
  const nombres = cab.map((c) => clave(c));
  return filas.map((f) => Object.fromEntries(nombres.map((n, i) => [n, limpio(f[i])]))).filter((f) => Object.values(f).some(Boolean));
};
const rotulo = (f) => f.label || Object.entries(f).find(([k, v]) => k.startsWith("label") && v)?.[1] || f.name;

const CONOCIDAS = [[/^(si|siempre|cumple|bueno|completo)$/, 100], [/^(parcial|parcialmente|a_veces|regular|en_proceso|incompleto)$/, 50], [/^(no|nunca|no_cumple|malo|ninguno)$/, 0]];
const NO_APLICA = /^(no_aplica|na|n_a|no_corresponde)$/;

export function proponerPuntos(opciones) {
  const con = opciones.map((o) => ({ ...o, noAplica: NO_APLICA.test(clave(o.valor).replace(/[ -]/g, "_")) }));
  const usan = con.filter((o) => !o.noAplica);
  const conocidas = usan.map((o) => CONOCIDAS.find(([r]) => r.test(clave(o.valor).replace(/[ -]/g, "_")))?.[1]);
  const todas = conocidas.every((x) => x !== undefined);
  usan.forEach((o, i) => { o.puntos = todas ? conocidas[i] : usan.length === 1 ? 100 : redondear(100 - (100 * i) / (usan.length - 1), 0); });
  return con.map((o) => (o.noAplica ? { valor: o.valor, rotulo: o.rotulo, noAplica: true } : { valor: o.valor, rotulo: o.rotulo, puntos: o.puntos }));
}

const NINGUNA = /^(ningun[oa]?|no|nada)(_|$)/;
/** Con varias respuestas, las opciones se reparten los 100 puntos. "Ninguna" vale 0 y no se combina. */
export function repartirPuntos(opciones) {
  const k = (o) => clave(o.valor).replace(/[ -]/g, "_"), suman = opciones.filter((o) => !NO_APLICA.test(k(o)) && !NINGUNA.test(k(o))), p = repartir(suman.length || 1);
  return opciones.map(({ valor, rotulo }) => { const i = suman.findIndex((o) => o.valor === valor); return NO_APLICA.test(k({ valor })) ? { valor, rotulo, noAplica: true } : i < 0 ? { valor, rotulo, puntos: 0, sola: true } : { valor, rotulo, puntos: p[i] }; });
}

/** Pesos enteros que suman 100. */
export const repartir = (n) => Array.from({ length: n }, (_, i) => Math.floor(100 / n) + (i < 100 % n ? 1 : 0));

export function fichaDesdeXlsform(bytes, base) {
  const hojas = Object.fromEntries(leerXlsx(bytes).map((h) => [clave(h.nombre), h]));
  if (!hojas.survey || !hojas.choices) throw new Error("El archivo no es un XLSForm: faltan las hojas survey y choices");
  const listas = {};
  for (const c of tabla(hojas.choices)) {
    const l = c.list_name || c["list name"];
    if (l && c.name) (listas[l] ??= []).push({ valor: c.name, rotulo: rotulo(c) });
  }
  const preguntas = [], pila = [];
  for (const f of tabla(hojas.survey)) {
    const tipo = clave(f.type).replace(/\s+/g, " ");
    if (/^begin[_ ]group/.test(tipo)) pila.push(f);
    else if (/^end[_ ]group/.test(tipo)) pila.pop();
    else if (f.name) preguntas.push({ ...f, clase: tipo.split(" ")[0], lista: limpio(f.type).split(/\s+/)[1], grupo: pila.at(-1) });
  }
  const campos = {};
  const buscar = { codigo: /codigo|code/, nombre: /nombre|name/, region: /region/, tipo: /tipo/, fecha: /fecha|date/, evaluador: /evaluador|inspector|encuestador/ };
  for (const [c, r] of Object.entries(buscar)) campos[c] = preguntas.find((p) => p.name === base?.campos?.[c])?.name ?? preguntas.find((p) => r.test(clave(p.name)) && !Object.values(campos).includes(p.name))?.name ?? "";
  const catalogo = (c) => listas[preguntas.find((p) => p.name === campos[c])?.lista] ?? [];
  const usadas = new Set(Object.values(campos));
  const parte = base?.partes?.length ? base.partes.map((p) => ({ ...p })) : [{ id: "general", nombre: "Evaluación", peso: 100 }];
  const secciones = [], ids = [];
  const omitidas = [];
  for (const p of preguntas) {
    if (usadas.has(p.name)) continue;
    const deLista = (p.clase === "select_one" || p.clase === "select_multiple") && listas[p.lista]?.length > 1;
    const numerica = p.clase === "integer" || p.clase === "decimal" || p.clase === "range";
    if (!deLista && !numerica) { if (p.clase === "select_multiple") omitidas.push(rotulo(p)); continue; }
    const gid = p.grupo?.name ?? "sin_grupo";
    let s = secciones.find((x) => x.grupo === gid);
    if (!s) {
      const suyos = [...(p.grupo?.relevant ?? "").matchAll(new RegExp(`\\$\\{${campos.tipo}\\}\\s*=\\s*['"]([^'"]+)['"]`, "g"))].map((m) => m[1]), condicion = suyos.length > 0;
      s = { id: idDesde(gid, ids), grupo: gid, parte: condicion && parte[1] ? parte[1].id : parte[0].id, nombre: p.grupo ? rotulo(p.grupo) : "Preguntas sin grupo", peso: 0, tipos: suyos, criterios: [] };
      ids.push(s.id);
      secciones.push(s);
    }
    const pista = p.hint || Object.entries(p).find(([k, v]) => k.startsWith("hint") && v)?.[1] || "", u = numerica ? /^(.*?)\s*(?<![^.\s])En ((?!el |la |los |las |un |una )\S+(?: \S+)?)\.?$/.exec(pista) : null, ayuda = limpio(u ? u[1] : pista); // "En metros", al final, es la unidad
    const c = { id: p.name, columna: p.name, texto: rotulo(p), ...(ayuda && { ayuda }), peso: 1, critico: false };
    if (deLista) s.criterios.push({ ...c, ...(p.clase === "select_one" ? { clase: "opciones", opciones: proponerPuntos(listas[p.lista]) } : { clase: "varias", opciones: repartirPuntos(listas[p.lista]) }) });
    else {
      const lim = [...(p.constraint ?? "").matchAll(/\.\s*(>=|<=)\s*(\d+(?:\.\d+)?)/g)];
      const minimo = Number(lim.find((m) => m[1] === ">=")?.[2] ?? 0), maximo = Number(lim.find((m) => m[1] === "<=")?.[2] ?? 100);
      s.criterios.push({ ...c, clase: "numero", minimo, maximo, unidad: u?.[2] ?? "", tramos: [{ desde: minimo, puntos: 0 }, { desde: (minimo + maximo) / 2, puntos: 100 }] });
    }
  }
  if (!secciones.length) throw new Error("El formulario no tiene preguntas con opciones ni numéricas para evaluar");
  // Peso parejo entre las secciones que comparten parte y tipo
  const tipos = catalogo("tipo");
  for (const p of parte) {
    const grupos = Object.groupBy ? Object.groupBy(secciones.filter((s) => s.parte === p.id), (s) => s.tipos.join()) : secciones.filter((s) => s.parte === p.id).reduce((a, s) => ({ ...a, [s.tipos.join()]: [...(a[s.tipos.join()] ?? []), s] }), {});
    for (const g of Object.values(grupos)) repartir(g.length).forEach((w, i) => { g[i].peso = w; });
  }
  const usadasPartes = parte.filter((p) => secciones.some((s) => s.parte === p.id));
  if (usadasPartes.length !== parte.length) repartir(usadasPartes.length).forEach((w, i) => { usadasPartes[i].peso = w; });
  const ajustes = tabla(hojas.settings)[0] ?? {};
  return {
    ficha: {
      nombre: ajustes.form_title || "Ficha nueva", version: 1,
      campos, catalogos: { region: catalogo("region"), tipo: tipos.length ? tipos : [{ valor: "unico", rotulo: "Único" }] },
      partes: usadasPartes, secciones: secciones.map(({ grupo, ...s }) => s),
      niveles: base?.niveles?.map((n) => ({ ...n })) ?? [{ id: "alcanza", nombre: "Alcanza el mínimo", desde: 70 }, { id: "no_alcanza", nombre: "No alcanza el mínimo", desde: 0 }],
    },
    omitidas,
  };
}
