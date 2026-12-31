import { useMemo } from "react";
import { revisarEstudio } from "../../datos/almacen.js";
import { TIPO_ENTREGA_CIFRADA, descifrarCon } from "../../datos/cifrado.js";
import { leerEntrega, unirEntregas } from "../../dominio/medicion/encargo.js";
import { enLista } from "../../dominio/medicion/estandar.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar } from "../../textos/formatos.js";
import { Boton } from "../../ui/piezas.jsx";
import { Union } from "./union.jsx";

/** Lee los archivos de entrega que devolvieron los responsables. Cada uno queda con su contenido o con su error. */
export async function leerEntregas(e, archivos) {
  return Promise.all(archivos.map(async (a) => {
    let c;
    try { c = JSON.parse(await a.text()); if (c?.tipo === TIPO_ENTREGA_CIFRADA) c = await descifrarCon(e.llaves ?? [], c); } catch (x) { return { archivo: a.name, error: x instanceof SyntaxError ? "No es una entrega de Compás" : x.message }; }
    try { const x = leerEntrega(e, c); if (x.error) return { archivo: a.name, error: x.error }; return { archivo: a.name, ...x, otra: revisarEstudio(x.otra) }; }
    catch { return { archivo: a.name, error: "La entrega está incompleta" }; }
  }));
}
const nombreDe = (x) => x.otra.fuentes[0].nombre, cuantos = (x) => x.otra.fuentes[0].filas.length;

/** Las que no piden ninguna elección se unen juntas. Las demás se ven una por una. */
export function Recibidas({ e, entregas, poner }) {
  const malas = entregas.filter((x) => x.error), buenas = entregas.filter((x) => !x.error), r = useMemo(() => unirEntregas(e, buenas), [e, entregas]), juntas = r.unidas.length > 1 ? r.unidas.map((k) => buenas[k]) : [], una = buenas.find((x) => !juntas.includes(x));
  const unir = () => { cambiarEstudio(r.cambio, `${contar(juntas.length, "entrega unida", "entregas unidas")}, ${contar(juntas.reduce((n, x) => n + cuantos(x), 0), "registro", "registros")}`); poner(entregas.filter((x) => !juntas.includes(x))); };
  return (
    <>
      {malas.length > 0 && <div className="aviso aviso--critico-suave" role="alert"><div>{malas.map((x) => <p key={x.archivo}>{x.archivo}: {x.error.charAt(0).toLowerCase() + x.error.slice(1)}.</p>)}</div></div>}
      {juntas.length > 0 && <div className="previa" role="region" aria-label="Entregas listas"><h3>{juntas.length} entregas listas</h3><p>{enLista(juntas.map((x) => `"${nombreDe(x)}", ${contar(cuantos(x), "registro", "registros")}`))}.</p>
        <div className="botones"><Boton tipo="principal" onClick={unir}>Unir {juntas.length} entregas</Boton><Boton onClick={() => poner([])}>Cancelar</Boton></div></div>}
      {!juntas.length && una && <Union key={una.archivo} e={e} que="entrega" archivo={una.archivo} otra={una.otra} distinto={una.cambio} detalle={`"${nombreDe(una)}", ${contar(cuantos(una), "registro", "registros")}${una.pedido?.responsable ? `, de ${una.pedido.responsable}` : ""}.`} cerrar={() => poner(entregas.filter((x) => x !== una))} />}
    </>
  );
}
