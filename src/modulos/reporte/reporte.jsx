import { ArrowLeft, Download, Printer } from "lucide-react";
import { useEstado } from "../../estado/tienda.js";
import { enVisor } from "../../datos/descargas.js";
import { hoyIso } from "../../textos/formatos.js";
import { Boton, Encabezado, Vacio } from "../../ui/piezas.jsx";
import { bajarReportes } from "../descargas.jsx";
import { cuerpo } from "./documento.js";

export function Reporte({ calculo, elemento, ir }) {
  const { trabajo: { ficha, informeFicha } } = useEstado();
  const p = calculo.productores.find((x) => x.id === elemento);
  if (!p) return <div className="vista"><Encabezado titulo="Reporte" /><Vacio titulo="Esta evaluación ya no está en los registros cargados."><Boton onClick={() => ir("resultados")}>Ver resultados</Boton></Vacio></div>;
  return (
    <div className="vista vista--reporte">
      <Encabezado titulo="Reporte">
        <Boton icono={ArrowLeft} onClick={() => ir("resultados", p.id)}>Volver al cálculo</Boton>
        <Boton tipo={enVisor() ? "principal" : "borde"} icono={Download} onClick={() => bajarReportes([p], `reporte-${(p.codigo || p.id).toLowerCase()}.html`)}>{enVisor() ? "Descargar para imprimir" : "Descargar"}</Boton>
        {!enVisor() && <Boton tipo="principal" icono={Printer} onClick={() => globalThis.print()}>Imprimir</Boton>}
      </Encabezado>
      {/* cuerpo() escapa todo lo que viene de los datos */}
      <div className="hoja" dangerouslySetInnerHTML={{ __html: cuerpo(p, ficha, hoyIso(), informeFicha?.aspecto) }} />
    </div>
  );
}
