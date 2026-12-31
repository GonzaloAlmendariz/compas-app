import { TIPOS_MUESTRA, muestraDe } from "../../dominio/medicion/muestra.js";
import { cambiarEstudio } from "../../estado/tienda.js";
import { Campo, CampoNumero, Plegable } from "../../ui/piezas.jsx";

/** Cómo se eligieron los casos. Con una selección al azar, los informes llevan intervalos de confianza. */
export function Muestra({ estudio: e }) {
  const x = muestraDe(e), poner = (y) => cambiarEstudio((s) => ({ informe: { ...s.informe, muestra: { ...s.informe?.muestra, ...y } } })), azar = x.tipo === "azar" || x.tipo === "grupos";
  return (
    <Plegable titulo="Selección de los casos" estado={TIPOS_MUESTRA.find((t) => t.id === x.tipo)?.nombre}><fieldset className="casillas" aria-label="Selección de los casos">
      {TIPOS_MUESTRA.map((t) => <label key={t.id} className="casilla"><input type="radio" name="seleccion" checked={x.tipo === t.id} onChange={() => poner({ tipo: t.id })} />{t.nombre}</label>)}</fieldset>
      {azar && x.pesos && <p className="aviso aviso--medio">{x.pesos === "usados" ? "Las cifras usan pesos de muestreo. Su intervalo de confianza se calcula con un programa estadístico: los informes no lo llevan." : "Una fuente trae pesos de muestreo que las cifras no usan. Por eso los informes no llevan intervalos de confianza."}</p>}
      {azar && <>
        {x.tipo === "grupos" && <Campo rotulo="Efecto de diseño" nota={x.efecto === null ? "Sin este dato no se calculan los intervalos. Lo da quien diseñó la muestra." : undefined}><CampoNumero valor={x.efecto} alCambiar={(v) => poner({ efecto: v })} aria-label="Efecto de diseño" /></Campo>}
        <Campo rotulo={`Total de ${e.varios} de la población`} nota="Opcional. El intervalo es más angosto si se registró una buena parte."><CampoNumero valor={x.poblacion} alCambiar={(v) => poner({ poblacion: v })} aria-label={`Total de ${e.varios} de la población`} /></Campo>
      </>}
    </Plegable>
  );
}
