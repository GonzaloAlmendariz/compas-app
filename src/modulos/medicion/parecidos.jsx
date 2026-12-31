import { medicionAparte } from "../../dominio/medicion/estandar.js";
import { unirCodigos } from "../../dominio/medicion/parecidos.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { contar } from "../../textos/formatos.js";
import { Boton } from "../../ui/piezas.jsx";

const donde = (l) => [...new Set(l.map((r) => [r.fuente.nombre, medicionAparte(r.medicion).toLowerCase()].filter(Boolean).join(", ")))].join(". ");
/** Casos que parecen el mismo con el código escrito de otra forma. Mientras no se decida, cuentan como casos distintos. */
export function Parecidos({ l, e, firma, conPersona, seguir }) {
  if (!l.length) return null;
  const iguales = l.filter((g) => g.exacto); // una letra distinta se decide caso por caso
  const son = (g) => { seguir(); cambiarEstudio((x) => unirCodigos(x, g, firma("")), g.length === 1 ? `${g[0].otros.map((c) => `"${c}"`).join(", ")} pasa a "${g[0].queda}"` : `${contar(g.length, "caso unido", "casos unidos")}`); };
  const no = (g) => { seguir(); cambiarEstudio((x) => ({ distintos: [...(x.distintos ?? []), g.clave] }), `"${g.queda}" y ${g.otros.map((c) => `"${c}"`).join(", ")} quedan como casos distintos`); };
  return <section className="grupo" aria-label="Códigos parecidos"><div className="grupo__cabeza"><h2>Códigos parecidos <span className="apagado">{l.length}</span></h2>{iguales.length > 1 && <Boton onClick={conPersona(() => son(iguales))}>Unir {iguales.length} que solo cambian en signos o tildes</Boton>}</div>
    <p className="apagado">Mientras no se decida, cuentan como {e.varios || "registros"} distintos.</p>
    <ul className="lista">{l.map((g) => <li key={g.clave} className="lista__fila lista__fila--fija parecidos" data-pendiente tabIndex={-1}>
      <div>{g.casos.map((c, i) => <p key={c.codigo}><b>{c.codigo}</b> <span className="apagado">{donde(c.registros)}{i === 0 && ". Es el que queda"}</span></p>)}</div>
      <div className="botones botones--fila"><Boton data-accion className="boton--compacto" aria-label={`Es el mismo caso: ${g.queda}`} onClick={conPersona(() => son([g]))}>Es el mismo caso</Boton><Boton className="boton--compacto" aria-label={`Son distintos: ${g.queda}`} onClick={() => no(g)}>Son distintos</Boton></div></li>)}</ul></section>;
}
